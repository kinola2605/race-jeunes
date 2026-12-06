import "server-only";
import { finalConflicts, retainedFinals, type FinalConflict } from "@/scoring";
import { UserError, assertAdmin, audit, db, type Actor } from "./common";
import { FINAL_WITHOUT_TOURNAMENT } from "./matches";
import { assertWritable } from "./seasons";

/** Spec 022, FR-2209 : l'admin corrige la case « Finale » d'un match en attente, avant de le valider. */
export async function setMatchFinal(actor: Actor, matchId: string, final: boolean): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const m = await tx.match.findUnique({ where: { id: matchId }, include: { season: true, playerA: true, playerB: true } });
    if (!m) throw new UserError("Match introuvable.");
    assertWritable(m.season);
    if (m.status !== "PENDING") throw new UserError("Seul un match en attente se corrige : annulez le match validé et ressaisissez-le.");
    if (final && !m.tournament) throw new UserError(FINAL_WITHOUT_TOURNAMENT);
    if (m.isFinal === final) return;
    await tx.match.update({ where: { id: matchId }, data: { isFinal: final } });
    await audit(tx, actor, "Match", "Finale corrigée", `${m.playerA.pseudo} vs ${m.playerB?.pseudo ?? "Ext. " + m.externalLabel}`, {
      season: m.season.slug,
      tournament: m.tournament,
      final: final ? "oui" : "non",
    });
  });
}

export interface FinalAnomaly extends FinalConflict {
  pseudo: string;
  seasonTitle: string;
  /** finales validées du groupe : à partir de deux, une seule compte (FR-2203) */
  validated: number;
}

/**
 * FR-2203 : joueurs ayant plusieurs finales (en attente ou validées) dans un même tournoi, dans les saisons
 * ouvertes (ou la saison donnée). Sert au tableau de bord et à la file de validation.
 */
export async function finalAnomalies(seasonId?: string): Promise<FinalAnomaly[]> {
  const finals = await db.match.findMany({
    where: {
      isFinal: true,
      tournament: { not: null },
      status: { in: ["PENDING", "VALIDATED"] },
      ...(seasonId ? { seasonId } : { season: { status: "OPEN" } }),
    },
    select: {
      id: true,
      seasonId: true,
      status: true,
      tournament: true,
      playerAId: true,
      playerBId: true,
      playerA: { select: { id: true, pseudo: true } },
      playerB: { select: { id: true, pseudo: true } },
      season: { select: { title: true } },
    },
    orderBy: [{ validatedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  const bySeason = new Map<string, typeof finals>();
  for (const f of finals) bySeason.set(f.seasonId, [...(bySeason.get(f.seasonId) ?? []), f]);
  const pseudo = new Map(finals.flatMap((f) => [f.playerA, ...(f.playerB ? [f.playerB] : [])]).map((p) => [p.id, p.pseudo]));
  const anomalies: FinalAnomaly[] = [];
  for (const list of bySeason.values()) {
    const status = new Map(list.map((f) => [f.id, f.status]));
    const conflicts = finalConflicts(
      list.map((f) => ({ matchId: f.id, playerIds: [f.playerAId, ...(f.playerBId ? [f.playerBId] : [])], tournament: f.tournament })),
    );
    for (const c of conflicts)
      anomalies.push({
        ...c,
        pseudo: pseudo.get(c.playerId) ?? "?",
        seasonTitle: list[0]!.season.title,
        validated: c.matchIds.filter((id) => status.get(id) === "VALIDATED").length,
      });
  }
  return anomalies.sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr") || a.tournament.localeCompare(b.tournament, "fr"));
}

/** FR-2207 : nombre de titres d'un joueur, saison par saison (finales gagnées retenues, matchs validés). */
export async function titlesOfPlayer(userId: string, seasonIds: readonly string[]): Promise<Map<string, number>> {
  const rows = await db.pointsEntry.findMany({
    where: { userId, match: { seasonId: { in: [...seasonIds] }, status: "VALIDATED", isFinal: true } },
    select: { won: true, match: { select: { seasonId: true, kind: true, tournament: true, validatedAt: true } } },
  });
  const counts = new Map<string, number>(seasonIds.map((id) => [id, 0]));
  for (const seasonId of seasonIds) {
    const finals = retainedFinals(
      rows
        .filter((r) => r.match.seasonId === seasonId)
        .map((r) => ({
          playerId: userId,
          points: 0,
          isPerf: false,
          result: r.won ? ("WIN" as const) : ("LOSS" as const),
          walkover: r.match.kind === "WALKOVER",
          tournament: r.match.tournament,
          final: true,
          validatedAt: r.match.validatedAt?.getTime(),
        })),
    );
    counts.set(seasonId, [...(finals.get(userId)?.values() ?? [])].filter((f) => f.won).length);
  }
  return counts;
}
