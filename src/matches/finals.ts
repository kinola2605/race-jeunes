/**
 * Spec 022, FR-2203 — finales en double : pour un même joueur, plusieurs matchs du même tournoi (FR-601) marqués
 * « Finale », en attente ou validés. Le calcul ne retient que la première validée ; l'anomalie est signalée à l'admin.
 * Logique pure (aucune dépendance à la base ni au framework).
 */
import { tournamentKey } from "@/scoring";

export interface FinalCandidate {
  id: string;
  status: string;
  final: boolean;
  tournament: string | null;
  playerA: { id: string; pseudo: string };
  playerB: { id: string; pseudo: string } | null;
}

export interface FinalConflict {
  pseudo: string;
  /** nom du tournoi, première graphie rencontrée */
  tournament: string;
  matchIds: string[];
}

/** Finales en double par joueur et par tournoi, parmi les matchs en attente ou validés. */
export function finalConflicts(matches: readonly FinalCandidate[]): FinalConflict[] {
  const groups = new Map<string, FinalConflict>();
  for (const m of matches) {
    const key = tournamentKey(m.tournament);
    if (!m.final || !key || (m.status !== "PENDING" && m.status !== "VALIDATED")) continue;
    for (const p of [m.playerA, m.playerB]) {
      if (!p) continue;
      const k = `${p.id}|${key}`;
      const g = groups.get(k) ?? { pseudo: p.pseudo, tournament: m.tournament!.trim().replace(/\s+/g, " "), matchIds: [] };
      g.matchIds.push(m.id);
      groups.set(k, g);
    }
  }
  return [...groups.values()]
    .filter((g) => g.matchIds.length > 1)
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr") || a.tournament.localeCompare(b.tournament, "fr"));
}
