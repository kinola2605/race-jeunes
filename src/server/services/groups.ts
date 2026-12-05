import "server-only";
import type { GroupVisibility } from "@prisma/client";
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
  return groups.map((g) => ({ id: g.id, name: g.name, position: g.position, members: g._count.members }));
}

/** Saisons qui ont des groupes, pour pré-remplir la création d'une saison (FR-1905). */
export async function seasonsWithGroups() {
  const seasons = await db.season.findMany({
    where: { groups: { some: {} } },
    orderBy: { createdAt: "desc" },
    select: { slug: true, title: true, groups: { orderBy: { position: "asc" }, select: { name: true } } },
  });
  return seasons.map((s) => ({ slug: s.slug, title: s.title, groups: s.groups.map((g) => g.name) }));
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

/** FR-1901 */
export async function createGroup(actor: Actor, seasonId: string, rawName: string): Promise<string> {
  assertAdmin(actor);
  const name = cleanGroupName(rawName);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const count = await tx.seasonGroup.count({ where: { seasonId } });
    if (count >= MAX_GROUPS) throw new UserError(`${MAX_GROUPS} groupes au plus par saison.`);
    await assertNameFree(tx, seasonId, name);
    await tx.seasonGroup.create({ data: { seasonId, name, nameKey: groupNameKey(name), position: count } });
    await audit(tx, actor, "Groupe", "Groupe créé", season.slug, { groupe: name });
    return name;
  });
}

/** FR-1901 */
export async function renameGroup(actor: Actor, seasonId: string, groupId: string, rawName: string): Promise<string> {
  assertAdmin(actor);
  const name = cleanGroupName(rawName);
  return db.$transaction(async (tx) => {
    const season = await writableSeason(tx, seasonId);
    const group = await groupOfSeason(tx, seasonId, groupId);
    if (group.name === name) return name;
    await assertNameFree(tx, seasonId, name, groupId);
    await tx.seasonGroup.update({ where: { id: groupId }, data: { name, nameKey: groupNameKey(name) } });
    await audit(tx, actor, "Groupe", "Groupe renommé", season.slug, { avant: group.name, apres: name });
    return name;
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
