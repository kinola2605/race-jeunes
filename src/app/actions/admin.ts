"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { GroupVisibility, RankingMode, RankingVisibility } from "@prisma/client";
import { requireAdmin } from "@/server/auth/session";
import { createPlayer, importPlayersCsv, resetPassword, setAccountStatus, updatePlayer, type ImportReport } from "@/server/services/accounts";
import { enrollPlayers, setStartingRanking, unenroll } from "@/server/services/enrollments";
import { addCategoryTemplate, assignGroup, createGroup, deleteGroup, moveGroup, updateGroup, updateGroupLabel, updateGroupVisibility } from "@/server/services/groups";
import { safeReturnQuery } from "@/listing";
import {
  createSeason,
  discardDraft,
  previewImpact,
  publishDraft,
  recalculateWithPublished,
  saveDraft,
  transitionSeason,
  updateSeasonTitle,
  updateValidationSettings,
  type Impact,
} from "@/server/services/seasons";
import { validateRuleSet } from "@/scoring";
import { db } from "@/server/db";
import { attempt, run, str } from "./util";

// ---------------------------------------------------------------- comptes

export type HandoverState =
  | { error?: string; handover?: { pseudo: string; password: string; context: "creation" | "reset" } }
  | undefined;

/** FR-020/021 : le mot de passe ne transite que dans la réponse de l'action, jamais dans l'URL ni en base. */
export async function createPlayerAction(_prev: HandoverState, fd: FormData): Promise<HandoverState> {
  const admin = await requireAdmin();
  const r = await attempt(() =>
    createPlayer(admin, {
      pseudo: str(fd, "pseudo"),
      ranking: str(fd, "ranking"),
      tags: fd.getAll("tags").filter((t): t is string => typeof t === "string").concat(str(fd, "newTag") ? [str(fd, "newTag")] : []),
      enrollSeasonId: str(fd, "enrollSeasonId") || null,
    }),
  );
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/joueurs");
  return { handover: { pseudo: r.data.pseudo, password: r.data.password, context: "creation" } };
}

export async function resetPasswordAction(_prev: HandoverState, fd: FormData): Promise<HandoverState> {
  const admin = await requireAdmin();
  const r = await attempt(() => resetPassword(admin, str(fd, "userId")));
  if (!r.ok) return { error: r.error };
  return { handover: { pseudo: r.data.pseudo, password: r.data.password, context: "reset" } };
}

export async function setStatusAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "userId");
  const status = str(fd, "status") === "DISABLED" ? "DISABLED" : "ACTIVE";
  await run(`/admin/joueurs/${id}?onglet=compte`, async () => {
    await setAccountStatus(admin, id, status);
    return status === "DISABLED" ? "Compte désactivé : ses sessions sont coupées." : "Compte réactivé.";
  });
}

export async function updatePlayerAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "userId");
  await run(`/admin/joueurs/${id}`, async () => {
    await updatePlayer(admin, id, {
      pseudo: str(fd, "pseudo"),
      ranking: str(fd, "ranking"),
      tags: fd.getAll("tags").filter((t): t is string => typeof t === "string").concat(str(fd, "newTag") ? [str(fd, "newTag")] : []),
    });
    return "Modifications enregistrées.";
  });
}

export type ImportState = { error?: string; report?: ImportReport } | undefined;

export async function importCsvAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const admin = await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choisissez un fichier CSV." };
  if (file.size > 200_000) return { error: "Fichier trop volumineux (200 Ko maximum)." };
  const text = await file.text();
  const r = await attempt(() =>
    importPlayersCsv(admin, text, {
      onExisting: str(fd, "onExisting") === "update" ? "update" : "ignore",
      enrollSeasonId: str(fd, "enrollSeasonId") || null,
    }),
  );
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/joueurs");
  return { report: r.data };
}

// ---------------------------------------------------------------- saisons

export type CreateSeasonState =
  | {
      error: string;
      /** saisie réaffichée après une erreur (spec 019, critère 11) */
      values: Record<string, string>;
      groups: string[];
      /** spec 021 : couleur choisie pour chaque ligne de groupe, dans le même ordre */
      groupColors: string[];
    }
  | undefined;

/** FR-040 ; spec 019, FR-1904 et FR-1905 : la saison et ses groupes sont créés ensemble. */
export async function createSeasonAction(_prev: CreateSeasonState, fd: FormData): Promise<CreateSeasonState> {
  const admin = await requireAdmin();
  const groups = fd.getAll("group").filter((v): v is string => typeof v === "string");
  const groupColors = fd.getAll("groupColor").filter((v): v is string => typeof v === "string");
  const r = await attempt(() =>
    createSeason(admin, {
      slug: str(fd, "slug"),
      title: str(fd, "title"),
      startsOn: str(fd, "startsOn") || null,
      endsOn: str(fd, "endsOn") || null,
      rankingMode: (str(fd, "rankingMode") === "EVOLVING" ? "EVOLVING" : "FROZEN") as RankingMode,
      visibility: (["ALL", "ENROLLED", "SELF"].includes(str(fd, "visibility")) ? str(fd, "visibility") : "ALL") as RankingVisibility,
      copyFromRuleSetId: str(fd, "bareme") === "copy" ? str(fd, "copyFromRuleSetId") || null : null,
      groups,
      groupColors,
      groupVisibility: (str(fd, "groupVisibility") === "OWN" ? "OWN" : "ALL") as GroupVisibility,
      groupLabel: str(fd, "groupLabel") === "CATEGORY" ? "CATEGORY" : "GROUP",
      groupsCopiedFrom: str(fd, "groupsCopiedFrom") || null,
      validationMode: str(fd, "validationMode") === "AUTOMATIC" ? "AUTOMATIC" : "MANUAL",
      opponentConfirmation: str(fd, "opponentConfirmation") === "on",
    }),
  );
  if (!r.ok) {
    const keys = ["title", "slug", "startsOn", "endsOn", "rankingMode", "visibility", "bareme", "copyFromRuleSetId", "groupVisibility", "groupLabel", "groupsCopiedFrom", "validationMode", "opponentConfirmation"];
    return { error: r.error, values: Object.fromEntries(keys.map((k) => [k, str(fd, k)])), groups, groupColors };
  }
  redirect(`/admin/saisons/${r.data.slug}?ok=${encodeURIComponent("Saison créée en brouillon.")}`);
}

export async function seasonTransitionAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = str(fd, "seasonId");
  const to = str(fd, "to") as "OPEN" | "CLOSED" | "ARCHIVED" | "REOPEN";
  const season = await db.season.findUniqueOrThrow({ where: { id } });
  const labels = { OPEN: "Saison ouverte.", CLOSED: "Saison clôturée.", ARCHIVED: "Saison archivée.", REOPEN: "Saison rouverte." };
  await run(`/admin/saisons/${season.slug}`, async () => {
    await transitionSeason(admin, id, to, str(fd, "confirmSlug"));
    revalidatePath("/", "layout");
    return labels[to];
  });
}

/** Spec 024, FR-2400 : réglage « Validation des matchs déclarés » de la page de la saison. */
export async function validationSettingsAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(`/admin/saisons/${season.slug}#validation`, async () => {
    const automatic = str(fd, "validationMode") === "AUTOMATIC";
    const changes = await updateValidationSettings(admin, season.id, {
      mode: automatic ? "AUTOMATIC" : "MANUAL",
      // option conservée même en manuel : elle reprend effet si la saison repasse en automatique
      opponentConfirmation: str(fd, "opponentConfirmation") === "on",
    });
    revalidatePath("/", "layout");
    return changes.length > 0 ? changes.join(" · ") + "." : "Réglage inchangé.";
  });
}

export async function seasonTitleAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(`/admin/saisons/${season.slug}`, async () => {
    await updateSeasonTitle(admin, season.id, str(fd, "title"));
    return "Titre enregistré.";
  });
}

// ---------------------------------------------------------------- barèmes

export type DraftState = { error?: string; ok?: string; warnings?: string[]; impact?: Impact } | undefined;

export async function saveDraftAction(_prev: DraftState, fd: FormData): Promise<DraftState> {
  const admin = await requireAdmin();
  let rules: unknown;
  try {
    rules = JSON.parse(str(fd, "rules"));
  } catch {
    return { error: "Barème illisible." };
  }
  const r = await attempt(() => saveDraft(admin, str(fd, "seasonId"), rules));
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin/saisons", "layout");
  return { ok: "Brouillon enregistré.", warnings: r.data.warnings };
}

/** FR-065 : aperçu sans écriture. */
export async function impactAction(_prev: DraftState, fd: FormData): Promise<DraftState> {
  await requireAdmin();
  let rules: unknown;
  try {
    rules = JSON.parse(str(fd, "rules"));
  } catch {
    return { error: "Barème illisible." };
  }
  const v = validateRuleSet(rules);
  if (!v.ok) return { error: "Barème invalide : " + v.errors.join(" ; ") };
  return { impact: await previewImpact(str(fd, "seasonId"), v.rules), warnings: v.warnings };
}

export async function publishAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  const recalc = str(fd, "recalculate") === "yes";
  await run(`/admin/saisons/${season.slug}/bareme`, async () => {
    await publishDraft(admin, season.id, recalc);
    revalidatePath("/", "layout");
    return recalc ? "Version publiée et matchs recalculés." : "Version publiée pour les prochains matchs validés.";
  });
}

export async function recalcAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(`/admin/saisons/${season.slug}/bareme`, async () => {
    await recalculateWithPublished(admin, season.id);
    revalidatePath("/", "layout");
    return "Recalcul appliqué avec la version publiée.";
  });
}

export async function discardDraftAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(`/admin/saisons/${season.slug}/bareme`, async () => {
    await discardDraft(admin, season.id);
    return "Brouillon abandonné.";
  });
}

// ---------------------------------------------------------------- engagements

/** Spec 020, FR-2050 : retour sur les listes d'engagements avec leurs filtres, tris et pages (jamais une adresse libre). */
function engagements(fd: FormData, slug: string): string {
  return `/admin/saisons/${slug}/engagements${safeReturnQuery(str(fd, "retour"))}`;
}

export async function enrollAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  const ids = fd.getAll("userId").filter((v): v is string => typeof v === "string");
  await run(engagements(fd, season.slug), async () => {
    const n = await enrollPlayers(admin, season.id, ids, str(fd, "groupId") || null);
    revalidatePath("/", "layout");
    return `${n} joueur${n > 1 ? "s" : ""} engagé${n > 1 ? "s" : ""}.`;
  });
}

export async function unenrollAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(engagements(fd, season.slug), async () => {
    await unenroll(admin, season.id, str(fd, "userId"));
    return "Engagement retiré.";
  });
}

export async function startingRankingAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(engagements(fd, season.slug), async () => {
    await setStartingRanking(admin, season.id, str(fd, "userId"), str(fd, "ranking"));
    return "Classement de départ modifié.";
  });
}

// ---------------------------------------------------------------- groupes (spec 019)

async function seasonOf(fd: FormData) {
  return db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
}

/** Retour vers la page d'origine du formulaire (saison, engagements ou fiche joueur), jamais une adresse libre. */
function backTo(fd: FormData, slug: string): string {
  const back = str(fd, "back");
  if (back === "engagements") return engagements(fd, slug);
  if (back === "joueur") return `/admin/joueurs/${encodeURIComponent(str(fd, "playerId"))}?onglet=saisons`;
  return `/admin/saisons/${slug}#groupes`;
}

/** FR-1901 ; spec 021 : couleur choisie, ou automatique. */
export async function createGroupAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    const name = await createGroup(admin, season.id, str(fd, "name"), str(fd, "color") || null);
    revalidatePath("/", "layout");
    return `Groupe « ${name} » créé.`;
  });
}

/** FR-1901 ; spec 021, FR-2101 : nom et couleur d'un groupe, enregistrés ensemble. */
export async function updateGroupAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    const { name, renamed, recolored } = await updateGroup(admin, season.id, str(fd, "groupId"), str(fd, "name"), str(fd, "color") || null);
    revalidatePath("/", "layout");
    if (renamed && recolored) return `Groupe « ${name} » renommé et recoloré.`;
    if (renamed) return `Groupe renommé en « ${name} ».`;
    if (recolored) return `Couleur du groupe « ${name} » modifiée.`;
    return "Aucun changement.";
  });
}

export async function moveGroupAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    await moveGroup(admin, season.id, str(fd, "groupId"), str(fd, "direction") === "up" ? "up" : "down");
    revalidatePath("/", "layout");
    return "Ordre des groupes modifié.";
  });
}

/** FR-1902 */
export async function deleteGroupAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    const { name, members } = await deleteGroup(admin, season.id, str(fd, "groupId"));
    revalidatePath("/", "layout");
    return `Groupe « ${name} » supprimé${members > 0 ? ` : ${members} joueur${members > 1 ? "s" : ""} sans groupe` : ""}.`;
  });
}

/** FR-1911, FR-1914 : `groupId` vide = « Sans groupe ». */
export async function assignGroupAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  const ids = fd.getAll("userId").filter((v): v is string => typeof v === "string");
  await run(backTo(fd, season.slug), async () => {
    const n = await assignGroup(admin, season.id, ids, str(fd, "groupId") || null);
    revalidatePath("/", "layout");
    return n === 0 ? "Aucun changement." : `${n} joueur${n > 1 ? "s" : ""} placé${n > 1 ? "s" : ""}.`;
  });
}

/** FR-1924 ; spec 023, FR-2321 et FR-2323 : le libellé « Groupe » ou « Catégorie » est enregistré avec la visibilité. */
export async function groupVisibilityAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    await updateGroupVisibility(admin, season.id, str(fd, "groupVisibility") === "OWN" ? "OWN" : "ALL");
    const label = str(fd, "groupLabel");
    const relabeled = label ? await updateGroupLabel(admin, season.id, label === "CATEGORY" ? "CATEGORY" : "GROUP") : false;
    revalidatePath("/", "layout");
    return relabeled ? `Réglages enregistrés : les groupes s'appellent « ${label === "CATEGORY" ? "Catégorie" : "Groupe"} ».` : "Visibilité des groupes enregistrée.";
  });
}

/** Spec 023, FR-2320 : catégories du modèle « Catégories jeunes » ajoutées à une saison existante. */
export async function addCategoryTemplateAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await seasonOf(fd);
  await run(backTo(fd, season.slug), async () => {
    const added = await addCategoryTemplate(admin, season.id);
    revalidatePath("/", "layout");
    return added.length === 0 ? "Toutes les catégories du modèle existent déjà." : `Catégories ajoutées : ${added.join(", ")}.`;
  });
}
