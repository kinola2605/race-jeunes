import "server-only";
import type { GroupLabel, GroupVisibility } from "@prisma/client";
import { autoGroupColor, groupColorLabel, resolveGroupColor, shownGroupColor } from "@/groups/colors";
import { CATEGORY_TEMPLATE, groupLabelName, mergeTemplate } from "@/groups/labels";
import { MAX_GROUPS, cleanGroupName, groupNameKey, validateGroupName } from "@/groups/groups";
import { UserError, assertAdmin, audit, db, type Actor, type Tx } from "./common";
import { assertWritable } from "./seasons";

/** Spec 019 — groupes d'une saison, dans l'ordre, avec leur nombre d'engagés. */
export async function listGroups(seasonId: string) {
  const groups = await db.seasonGroup.findMany({
    where: { seasonId },
    orderBy: { position: "asc" },
    include: { _count: { select: { members: true } } },
  });
  return groups.map((g) => ({ id: g.id, name: g.name, color: shownGroupColor(g.color), position: g.position, members: g._count.members }));
}

/** Saisons qui ont des groupes, pour pré-remplir la création d'une saison (FR-1905). */
export async function seasonsWithGroups() {
  const seasons = await db.season.findMany({
    where: { groups: { some: {} } },
    orderBy: { createdAt: "desc" },
    select: { slug: true, title: true, groups: { orderBy: { position: "asc" }, select: { name: true, color: true } } },
  });
  // spec 021, FR-2103 : les couleurs sont reprises avec les noms
  return seasons.map((s) => ({ slug: s.slug, title: s.title, groups: s.groups.map((g) => ({ name: g.name, color: shownGroupColor(g.color) })) }));
}

async function writableSeason(tx: Tx, seasonId: string) {
  const season = await tx.season.findUniqueOrThrow({ where: { id: seasonId } });
  assertWritable(season);
  return season;
}

async function groupOfSeason(tx: Tx, seasonId: string, groupId: string) {
  const group = await tx.seasonGroup.findUnique({ where: { id: groupId } });
  if (!group || group.seasonId !== seasonId) throw new UserError("Groupe introuvable dans cette saison.");
  return group;
}

async function assertNameFree(tx: Tx, seasonId: string, name: string, exceptId?: string) {
  const err = validateGroupName(name);
  if (err) throw new UserError(err);
  const taken = await tx.seasonGroup.findFirst({ where: { seasonId, nameKey: groupNameKey(name), ...(exceptId ? { id: { not: exceptId } } : {}) } });
  if (taken) throw new UserError(`Le groupe « ${taken.name} » existe déjà dans la saison.`);
}

/** Renumérote les positions de 0 à n-1 dans l'ordre donné. */
async function renumber(tx: Tx, ids: string[]) {
  for (const [i, id] of ids.entries()) await tx.seasonGroup.update({ where: { id }, data: { position: i } });
}

/** FR-1901 ; spec 021, FR-2101, FR-2102 : `colorChoice` absent = couleur automatique. */
export async function createGroup(actor: Actor, seasonId: string, rawName: string, colorChoice?: string | null): Promise<string> {
  assertAdmin(actor);
  const name = cleanGroupName(rawName);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const existing = await tx.seasonGroup.findMany({ where: { seasonId }, select: { color: true } });
    if (existing.length >= MAX_GROUPS) throw new UserError(`${MAX_GROUPS} groupes au plus par saison.`);
    await assertNameFree(tx, seasonId, name);
    const color = resolveGroupColor(colorChoice, name, existing.map((g) => g.color));
    if (!color.ok) throw new UserError(color.error);
    await tx.seasonGroup.create({ data: { seasonId, name, nameKey: groupNameKey(name), position: existing.length, color: color.color } });
    await audit(tx, actor, "Groupe", "Groupe créé", season.slug, { groupe: name, couleur: groupColorLabel(color.color) });
    return name;
  });
}

/**
 * FR-1901 ; spec 021, FR-2101 : renomme un groupe et change sa couleur (`colorChoice` absent = couleur inchangée ;
 * renommer ne recalcule jamais la couleur, C-03). Un événement de journal par changement. Renvoie le nom et ce qui a
 * changé.
 */
export async function updateGroup(
  actor: Actor,
  seasonId: string,
  groupId: string,
  rawName: string,
  colorChoice?: string | null,
): Promise<{ name: string; renamed: boolean; recolored: boolean }> {
  assertAdmin(actor);
  const name = cleanGroupName(rawName);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const group = await groupOfSeason(tx, seasonId, groupId);
    const renamed = group.name !== name;
    if (renamed) await assertNameFree(tx, seasonId, name, groupId);
    const before = shownGroupColor(group.color);
    let after = before;
    if (colorChoice !== undefined && colorChoice !== null && colorChoice !== "") {
      const r = resolveGroupColor(colorChoice, name, []);
      if (!r.ok) throw new UserError(r.error);
      after = r.color;
    }
    const recolored = after !== before;
    if (!renamed && !recolored) return { name, renamed, recolored };
    await tx.seasonGroup.update({ where: { id: groupId }, data: { name, nameKey: groupNameKey(name), color: after } });
    if (renamed) await audit(tx, actor, "Groupe", "Groupe renommé", season.slug, { avant: group.name, apres: name });
    if (recolored) await audit(tx, actor, "Groupe", "Couleur du groupe modifiée", season.slug, { groupe: name, avant: groupColorLabel(before), apres: groupColorLabel(after) });
    return { name, renamed, recolored };
  });
}

/** FR-1901 : monte ou descend un groupe d'un cran. */
export async function moveGroup(actor: Actor, seasonId: string, groupId: string, direction: "up" | "down"): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const group = await groupOfSeason(tx, seasonId, groupId);
    const ids = (await tx.seasonGroup.findMany({ where: { seasonId }, orderBy: { position: "asc" }, select: { id: true } })).map((g) => g.id);
    const i = ids.indexOf(groupId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    await renumber(tx, ids);
    await audit(tx, actor, "Groupe", "Ordre des groupes modifié", season.slug, { groupe: group.name, position: j + 1 });
  });
}

/** FR-1902 : les membres deviennent « Sans groupe » (clé étrangère ON DELETE SET NULL). */
export async function deleteGroup(actor: Actor, seasonId: string, groupId: string): Promise<{ name: string; members: number }> {
  assertAdmin(actor);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const group = await groupOfSeason(tx, seasonId, groupId);
    const members = await tx.enrollment.count({ where: { groupId } });
    await tx.seasonGroup.delete({ where: { id: groupId } });
    const rest = (await tx.seasonGroup.findMany({ where: { seasonId }, orderBy: { position: "asc" }, select: { id: true } })).map((g) => g.id);
    await renumber(tx, rest);
    await audit(tx, actor, "Groupe", "Groupe supprimé", season.slug, { groupe: group.name, membres: members });
    return { name: group.name, members };
  });
}

/**
 * FR-1911, FR-1914, FR-1915 : place des engagés dans un groupe (null = « Sans groupe »). Seuls les engagements qui
 * changent sont écrits ; un seul événement de journal par lot. Points et matchs ne sont pas touchés.
 */
export async function assignGroup(actor: Actor, seasonId: string, userIds: string[], groupId: string | null): Promise<number> {
  assertAdmin(actor);
  if (userIds.length === 0) throw new UserError("Sélectionnez au moins un engagé.");
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const group = groupId ? await groupOfSeason(tx, seasonId, groupId) : null;
    const enrollments = await tx.enrollment.findMany({
      where: { seasonId, userId: { in: userIds } },
      include: { user: { select: { pseudo: true } }, group: { select: { name: true } } },
    });
    const changing = enrollments.filter((e) => e.groupId !== groupId);
    if (changing.length === 0) return 0;
    await tx.enrollment.updateMany({ where: { id: { in: changing.map((e) => e.id) } }, data: { groupId } });
    await audit(tx, actor, "Groupe", "Joueurs placés dans un groupe", season.slug, {
      groupe: group?.name ?? "Sans groupe",
      avant: Object.fromEntries(changing.map((e) => [e.user.pseudo, e.group?.name ?? "Sans groupe"])),
    });
    return changing.length;
  });
}

/** FR-1924 : ce que les joueurs voient des groupes. */
export async function updateGroupVisibility(actor: Actor, seasonId: string, value: GroupVisibility): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    if (season.groupVisibility === value) return;
    await tx.season.update({ where: { id: seasonId }, data: { groupVisibility: value } });
    await audit(tx, actor, "Groupe", "Visibilité des groupes modifiée", season.slug, { visibilite: value === "OWN" ? "leur groupe seulement" : "tous les groupes" });
  });
}

/** Spec 023, FR-2321, FR-2323 : mot qui désigne les groupes de la saison (« Groupe » ou « Catégorie »). */
export async function updateGroupLabel(actor: Actor, seasonId: string, value: GroupLabel): Promise<boolean> {
  assertAdmin(actor);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    if (season.groupLabel === value) return false;
    await tx.season.update({ where: { id: seasonId }, data: { groupLabel: value } });
    await audit(tx, actor, "Groupe", "Libellé des groupes modifié", season.slug, { avant: groupLabelName(season.groupLabel), apres: groupLabelName(value) });
    return true;
  });
}

/**
 * Spec 023, FR-2320 et cas limite : ajoute à une saison existante les catégories du modèle « Catégories jeunes » qui
 * lui manquent (sans doublon de nom, dans la limite de `MAX_GROUPS`), avec une couleur automatique. Renvoie les noms
 * ajoutés.
 */
export async function addCategoryTemplate(actor: Actor, seasonId: string): Promise<string[]> {
  assertAdmin(actor);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const existing = await tx.seasonGroup.findMany({ where: { seasonId }, orderBy: { position: "asc" }, select: { name: true, color: true } });
    if (existing.length >= MAX_GROUPS) throw new UserError(`${MAX_GROUPS} groupes au plus par saison.`);
    const { added } = mergeTemplate(existing.map((g) => g.name), CATEGORY_TEMPLATE);
    if (added.length === 0) return [];
    const used: (string | null)[] = existing.map((g) => g.color);
    for (const [i, name] of added.entries()) {
      const color = autoGroupColor(name, used);
      used.push(color);
      await tx.seasonGroup.create({ data: { seasonId, name, nameKey: groupNameKey(name), position: existing.length + i, color } });
    }
    await audit(tx, actor, "Groupe", "Catégories jeunes ajoutées", season.slug, { groupes: added });
    // une saison sans groupe qui reçoit le modèle parle désormais de catégories (réglable ensuite, FR-2321)
    if (existing.length === 0 && season.groupLabel !== "CATEGORY") {
      await tx.season.update({ where: { id: seasonId }, data: { groupLabel: "CATEGORY" } });
      await audit(tx, actor, "Groupe", "Libellé des groupes modifié", season.slug, { avant: groupLabelName(season.groupLabel), apres: groupLabelName("CATEGORY") });
    }
    return added;
  });
}
