import "server-only";
import { GENERAL_TAB, NO_GROUP_TAB, groupRanks, teamStandings } from "@/groups/groups";
import {
  MATCH_TYPE_LABEL,
  aggregate,
  emptyRuleSet,
  overWeeklyCap,
  rankStandings,
  tournamentKey,
  type RankedStanding,
  type RuleSet,
  type ScoredEntry,
} from "@/scoring";
import { db } from "./common";
import { latestPublished, scoredEntryOf } from "./scoring";

export interface StandingRow extends RankedStanding {
  pseudo: string;
  /** spec 007 */
  avatar: string | null;
  startingRanking: string;
  currentRanking: string | null;
  tags: string[];
  disabled: boolean;
  /** spec 019 : groupe de l'engagé dans la saison (null = sans groupe) */
  groupId: string | null;
  groupName: string | null;
  /** spec 021 : couleur du groupe (null = sans couleur ou sans groupe) */
  groupColor: string | null;
}

/** Calcule le classement d'une saison à partir des points enregistrés (FR-120). */
export async function seasonStandings(seasonId: string, rulesOverride?: RuleSet, entriesOverride?: ScoredEntry[]): Promise<StandingRow[]> {
  const enrollments = await db.enrollment.findMany({
    where: { seasonId },
    include: { user: { include: { tags: { include: { tag: true } } } }, group: { select: { name: true, color: true } } },
  });
  const rules = rulesOverride ?? (await latestPublished(db, seasonId))?.parsed ?? emptyRuleSet();
  const entries: ScoredEntry[] =
    entriesOverride ??
    (
      await db.pointsEntry.findMany({
        where: { match: { seasonId, status: "VALIDATED" } },
        select: {
          userId: true,
          points: true,
          isPerf: true,
          won: true,
          match: { select: { kind: true, tournament: true, final: true, validatedAt: true, type: true, playedOn: true } },
        },
      })
    ).map((e) => scoredEntryOf(e, e.match));

  const byId = new Map(enrollments.map((e) => [e.userId, e]));
  const rows = aggregate(
    rules,
    enrollments.map((e) => e.userId),
    entries,
  );
  return rankStandings(rows, (id) => byId.get(id)?.user.pseudo ?? id).map((r) => {
    const e = byId.get(r.playerId)!;
    return {
      ...r,
      pseudo: e.user.pseudo,
      avatar: e.user.avatar,
      startingRanking: e.startingRanking,
      currentRanking: e.user.ranking,
      tags: e.user.tags.map((t) => t.tag.name),
      disabled: e.user.status === "DISABLED",
      groupId: e.groupId,
      groupName: e.group?.name ?? null,
      groupColor: e.group?.color ?? null,
    };
  });
}

export interface GroupStandingRow extends StandingRow {
  /** rang dans le groupe de l'engagé (FR-1921) */
  groupRank: number;
}

/**
 * Spec 019 : classement de la saison avec le rang de chacun dans son groupe, les groupes dans l'ordre et le nombre
 * d'engagés par groupe (clé null = sans groupe). Un seul calcul du classement.
 */
export async function groupStandings(seasonId: string) {
  const [all, groups] = await Promise.all([
    seasonStandings(seasonId),
    db.seasonGroup.findMany({ where: { seasonId }, orderBy: { position: "asc" }, select: { id: true, name: true, color: true } }),
  ]);
  const ranks = groupRanks(all, (r) => r.groupId);
  const rows: GroupStandingRow[] = all.map((r) => ({ ...r, groupRank: ranks.get(r.playerId) ?? r.rank }));
  const counts = new Map<string | null, number>();
  for (const r of rows) counts.set(r.groupId, (counts.get(r.groupId) ?? 0) + 1);
  // FR-1940 : classement des équipes, calculé à partir du même classement
  return { rows, groups, counts, teams: teamStandings(rows, groups) };
}

/** Lignes d'une puce de groupe, avec le rang à afficher : rang du groupe, ou rang général pour « Général ». */
export function rowsOfTab(rows: readonly GroupStandingRow[], tab: string | null): (GroupStandingRow & { shownRank: number })[] {
  if (tab === null || tab === GENERAL_TAB) return rows.map((r) => ({ ...r, shownRank: r.rank }));
  const groupId = tab === NO_GROUP_TAB ? null : tab;
  return rows
    .filter((r) => r.groupId === groupId)
    .map((r) => ({ ...r, shownRank: r.groupRank }))
    .sort((a, b) => a.groupRank - b.groupRank || a.rank - b.rank);
}

/**
 * Résumé par type de règle pour le détail agrégé d'un joueur (FR-122). Spec 027 : les matchs libres et d'entraînement
 * forment leurs propres lignes (avec le poids, FR-2709) ; ceux au-delà du plafond hebdomadaire sont regroupés à 0.
 */
export async function playerBreakdown(seasonId: string, userId: string) {
  const [entries, published] = await Promise.all([
    db.pointsEntry.findMany({
      where: { userId, match: { seasonId, status: "VALIDATED" } },
      include: { ruleSet: { select: { version: true } }, match: { select: { type: true, playedOn: true, validatedAt: true } } },
    }),
    latestPublished(db, seasonId),
  ]);
  const items = entries.map((e) => ({ e, type: e.match.type, playedOn: e.match.playedOn.toISOString().slice(0, 10), order: e.match.validatedAt?.getTime() }));
  const beyond = published ? overWeeklyCap(published.parsed, items) : new Set<(typeof items)[number]>();
  const groups = new Map<string, { label: string; count: number; points: number }>();
  for (const item of items) {
    const { e } = item;
    const lines = e.breakdown as { label: string; value: string }[];
    const ruleLine = lines.find((l) => /^(Victoire|Défaite)/.test(l.label));
    const weightLine = lines.find((l) => l.label.includes(" × "));
    const base = ruleLine?.label ?? "Autre";
    const label = beyond.has(item)
      ? `${MATCH_TYPE_LABEL[e.match.type]} au-delà du plafond de la semaine`
      : e.match.type !== "COMPETITION"
        ? `${base} · ${weightLine ? weightLine.label.replace(/^.*: \d+ × /, `${MATCH_TYPE_LABEL[e.match.type]} `) : MATCH_TYPE_LABEL[e.match.type]}`
        : base;
    const g = groups.get(label) ?? { label, count: 0, points: 0 };
    g.count += 1;
    g.points += beyond.has(item) ? 0 : e.points;
    groups.set(label, g);
  }
  return [...groups.values()].sort((a, b) => b.points - a.points);
}

/**
 * Spec 022, FR-2207 : nombre de titres d'un joueur par saison (finales gagnées retenues : une par tournoi, la première
 * validée), sans calculer tout le classement.
 */
export async function titlesOfPlayer(userId: string, seasonIds: readonly string[]): Promise<Map<string, number>> {
  const finals = await db.match.findMany({
    where: { seasonId: { in: [...seasonIds] }, status: "VALIDATED", final: true, OR: [{ playerAId: userId }, { playerBId: userId }] },
    select: { seasonId: true, tournament: true, winner: true, playerAId: true, validatedAt: true },
    orderBy: [{ validatedAt: "asc" }, { id: "asc" }],
  });
  const first = new Map<string, (typeof finals)[number]>();
  for (const f of finals) {
    const key = tournamentKey(f.tournament);
    if (key && !first.has(`${f.seasonId}|${key}`)) first.set(`${f.seasonId}|${key}`, f);
  }
  const counts = new Map<string, number>();
  for (const f of first.values()) {
    if ((f.winner === "A") === (f.playerAId === userId)) counts.set(f.seasonId, (counts.get(f.seasonId) ?? 0) + 1);
  }
  return counts;
}
