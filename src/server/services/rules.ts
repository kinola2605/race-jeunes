import "server-only";
import { assertAdmin, audit, db, UserError, type Actor } from "./common";
import { checkPublishable, checkRules } from "@/rules/markdown";
import { RULES_TEMPLATE } from "@/rules/template";

/**
 * Spec 025 — règlement du club : un seul règlement (C-2501), un brouillon unique, des versions publiées
 * numérotées en ajout seul. Rôle vérifié ici, côté serveur, pour chaque écriture (constitution VI).
 */

export type RulesVersionView = { version: number; content: string; publishedAt: Date; publishedByPseudo: string };
export type RulesDraftView = { content: string; basedOn: number | null; updatedAt: Date; updatedByPseudo: string };

const DRAFT_ID = "club";

/** Dernière version publiée, ou null tant que rien n'est publié (FR-2513). */
export async function publishedRules(): Promise<RulesVersionView | null> {
  return db.rulesVersion.findFirst({
    orderBy: { version: "desc" },
    select: { version: true, content: true, publishedAt: true, publishedByPseudo: true },
  });
}

/** Historique, de la plus récente à la plus ancienne (FR-2503). */
export async function rulesVersions(): Promise<Omit<RulesVersionView, "content">[]> {
  return db.rulesVersion.findMany({
    orderBy: { version: "desc" },
    select: { version: true, publishedAt: true, publishedByPseudo: true },
  });
}

export async function rulesVersion(version: number): Promise<RulesVersionView | null> {
  if (!Number.isInteger(version) || version < 1) return null;
  return db.rulesVersion.findUnique({
    where: { version },
    select: { version: true, content: true, publishedAt: true, publishedByPseudo: true },
  });
}

export async function rulesDraft(): Promise<RulesDraftView | null> {
  return db.rulesDraft.findUnique({
    where: { id: DRAFT_ID },
    select: { content: true, basedOn: true, updatedAt: true, updatedByPseudo: true },
  });
}

function firstError(errors: string[]): void {
  if (errors.length) throw new UserError(errors.join(" "));
}

async function writeDraft(actor: Actor, content: string, basedOn?: number | null): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.rulesDraft.upsert({
      where: { id: DRAFT_ID },
      create: { id: DRAFT_ID, content, basedOn: basedOn ?? null, updatedByPseudo: actor.pseudo },
      update: { content, updatedByPseudo: actor.pseudo, ...(basedOn !== undefined ? { basedOn } : {}) },
    });
    await audit(tx, actor, "Règlement", "Brouillon enregistré", "Règlement", { caracteres: Array.from(content).length });
  });
}

/** FR-2503 : enregistre le brouillon sans le publier (contrôles de syntaxe et de longueur). */
export async function saveRulesDraft(actor: Actor, content: string): Promise<void> {
  assertAdmin(actor);
  firstError(checkRules(content));
  await writeDraft(actor, content);
}

/** FR-2504 : brouillon prérempli avec le modèle, seulement s'il n'existe encore rien. */
export async function startFromTemplate(actor: Actor): Promise<void> {
  assertAdmin(actor);
  const [draft, published] = await Promise.all([rulesDraft(), publishedRules()]);
  if (draft || published) throw new UserError("Un règlement existe déjà : le modèle n'est proposé qu'à la première rédaction.");
  await writeDraft(actor, RULES_TEMPLATE, null);
}

/**
 * FR-2503, FR-2505 : publie le texte soumis. Il est d'abord enregistré comme brouillon (un refus ne perd
 * rien), puis contrôlé : repères restants, contenu minimal. La version est numérotée dans la transaction.
 */
export async function publishRules(actor: Actor, content: string): Promise<number> {
  assertAdmin(actor);
  firstError(checkRules(content));
  await writeDraft(actor, content);
  firstError(checkPublishable(content));
  return db.$transaction(async (tx) => {
    const last = await tx.rulesVersion.findFirst({ orderBy: { version: "desc" }, select: { version: true } });
    const version = (last?.version ?? 0) + 1;
    await tx.rulesVersion.create({
      data: { version, content, publishedById: actor.id === "system" ? null : actor.id, publishedByPseudo: actor.pseudo },
    });
    await tx.rulesDraft.deleteMany({ where: { id: DRAFT_ID } });
    await audit(tx, actor, "Règlement", `Version ${version} publiée`, "Règlement", { version });
    return version;
  });
}

/** FR-2503, FR-2506 : abandon du brouillon (la version publiée reste en vigueur). */
export async function discardRulesDraft(actor: Actor): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const { count } = await tx.rulesDraft.deleteMany({ where: { id: DRAFT_ID } });
    if (!count) throw new UserError("Aucun brouillon à abandonner.");
    await audit(tx, actor, "Règlement", "Brouillon abandonné", "Règlement");
  });
}

/** FR-2503 : une version précédente sert de point de départ (remplace le brouillon éventuel). */
export async function draftFromVersion(actor: Actor, version: number): Promise<void> {
  assertAdmin(actor);
  const source = await rulesVersion(version);
  if (!source) throw new UserError("Version introuvable.");
  await db.$transaction(async (tx) => {
    await tx.rulesDraft.upsert({
      where: { id: DRAFT_ID },
      create: { id: DRAFT_ID, content: source.content, basedOn: version, updatedByPseudo: actor.pseudo },
      update: { content: source.content, basedOn: version, updatedByPseudo: actor.pseudo },
    });
    await audit(tx, actor, "Règlement", `Brouillon repris de la version ${version}`, "Règlement", { version });
  });
}

/** FR-2512 : la version lue ne recule jamais. */
export async function markRulesSeen(userId: string, version: number): Promise<void> {
  await db.user.updateMany({
    where: { id: userId, OR: [{ rulesSeenVersion: null }, { rulesSeenVersion: { lt: version } }] },
    data: { rulesSeenVersion: version },
  });
}

/** FR-2512 : vrai si une version plus récente que la dernière lue est publiée. */
export async function rulesUpdatedFor(userId: string): Promise<boolean> {
  const [latest, user] = await Promise.all([
    db.rulesVersion.findFirst({ orderBy: { version: "desc" }, select: { version: true } }),
    db.user.findUnique({ where: { id: userId }, select: { rulesSeenVersion: true } }),
  ]);
  if (!latest || !user) return false;
  return (user.rulesSeenVersion ?? 0) < latest.version;
}

/** Vrai si un règlement est publié (lien de la page de connexion, FR-2513). */
export async function hasPublishedRules(): Promise<boolean> {
  return (await db.rulesVersion.count()) > 0;
}
