import "server-only";
import { finalConflicts } from "@/matches/finals";
import type { Prisma } from "@prisma/client";
import { choiceFilter, dateFilter, paginate, textFilter, type ListState } from "@/listing";
import { parisDayRange } from "@/listing/dates";
import { assertAdmin, db, type Actor } from "./common";
import { findDuplicates, matchesOfSeason, pendingMatches } from "./matches";

/**
 * Spec 024, FR-2408 : matchs de la saison validés automatiquement depuis le dernier contrôle de cet admin
 * (null quand la saison n'est pas en validation automatique et n'a rien à contrôler).
 */
export async function autoValidatedSince(adminId: string, seasonId: string | null): Promise<number | null> {
  if (!seasonId) return null;
  const [season, admin] = await Promise.all([
    db.season.findUnique({ where: { id: seasonId }, select: { validationMode: true } }),
    db.user.findUnique({ where: { id: adminId }, select: { autoValidatedSeenAt: true } }),
  ]);
  const since = admin?.autoValidatedSeenAt;
  const count = await db.match.count({
    where: { seasonId, status: "VALIDATED", autoValidated: true, ...(since ? { validatedAt: { gt: since } } : {}) },
  });
  return season?.validationMode === "AUTOMATIC" || count > 0 ? count : null;
}

/** Spec 024, FR-2408 : « Marquer comme vus » remet le compteur de cet admin à zéro. */
export async function markAutoValidatedSeen(actor: Actor): Promise<void> {
  assertAdmin(actor);
  await db.user.update({ where: { id: actor.id }, data: { autoValidatedSeenAt: new Date() } });
}

/** FR-140 */
export async function adminDashboard(seasonId: string | null) {
  const pending = await pendingMatches(seasonId ?? undefined);
  const all = seasonId ? await matchesOfSeason(seasonId) : pending;
  const duplicates = findDuplicates(pending, all);
  const externalNc = pending.filter((m) => m.externalLabel && m.externalRanking === "NC");
  const temporary = await db.user.findMany({
    where: { role: "PLAYER", status: "ACTIVE", mustChangePassword: true },
    orderBy: { updatedAt: "asc" },
    select: { id: true, pseudo: true, updatedAt: true, passwordChangedAt: true },
  });
  let withoutMatch: { pseudo: string; startingRanking: string }[] = [];
  let enrolledCount = 0;
  // spec 019, FR-1935 : engagés sans groupe d'une saison ouverte qui a des groupes
  let ungrouped = 0;
  if (seasonId) {
    const [enrollments, season] = await Promise.all([
      db.enrollment.findMany({ where: { seasonId }, include: { user: true } }),
      db.season.findUnique({
        where: { id: seasonId },
        select: { status: true, _count: { select: { groups: true } } },
      }),
    ]);
    enrolledCount = enrollments.length;
    if (season?.status === "OPEN" && season._count.groups > 0)
      ungrouped = enrollments.filter((e) => !e.groupId).length;
    const played = new Set(
      all
        .filter((m) => m.status === "VALIDATED")
        .flatMap((m) => [m.playerAId, ...(m.playerBId ? [m.playerBId] : [])]),
    );
    withoutMatch = enrollments
      .filter((e) => !played.has(e.userId))
      .map((e) => ({ pseudo: e.user.pseudo, startingRanking: e.startingRanking }))
      .sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr"));
  }
  // spec 022, FR-2203 : finales en double dans la saison (en attente ou validées)
  const doubleFinals = seasonId ? finalConflicts(all) : [];
  return { pending, duplicates, externalNc, temporary, withoutMatch, enrolledCount, ungrouped, doubleFinals };
}

/** E13 — journal filtré, trié et paginé en base (spec 020, FR-2062) ; sans `page`, toutes les lignes (export). */
export async function auditEntries(state: ListState, opts: { paginate?: boolean } = {}) {
  const and: Prisma.AuditLogWhereInput[] = [];
  const types = choiceFilter(state, "type");
  if (types) and.push({ type: { in: [...types] } });
  const dates = dateFilter(state, "date");
  if (dates) and.push({ at: parisDayRange(dates) });
  const text = (key: string, field: "actorPseudo" | "action" | "target") => {
    const v = textFilter(state, key);
    if (v) and.push({ [field]: { contains: v, mode: "insensitive" } });
  };
  text("auteur", "actorPseudo");
  text("action", "action");
  text("cible", "target");
  const where: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {};
  const field =
    ({ date: "at", auteur: "actorPseudo", type: "type" } as const)[
      state.sort.key as "date" | "auteur" | "type"
    ] ?? "at";
  const orderBy: Prisma.AuditLogOrderByWithRelationInput[] = [
    { [field]: state.sort.dir },
    { id: state.sort.dir },
  ];
  const [total, unfiltered] = await Promise.all([
    db.auditLog.count({ where }),
    and.length ? db.auditLog.count() : null,
  ]);
  const page = paginate(total, state.page, state.size);
  const all = opts.paginate === false;
  const rows = await db.auditLog.findMany({ where, orderBy, skip: all ? 0 : page.skip, take: all ? 50_000 : page.size });

  return { rows, page, unfiltered: unfiltered ?? total };
}
