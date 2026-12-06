import { rungOf, type Ranking } from "./ladder";
import { formatGap, type GapKey, type RuleSet } from "./rules";

export type MatchResult = "WIN" | "LOSS";
export type MatchKind = "NORMAL" | "WALKOVER" | "RETIREMENT";

export interface MatchInput {
  playerRanking: Ranking;
  opponentRanking: Ranking;
  result: MatchResult;
  kind: MatchKind;
}

export interface BreakdownLine {
  label: string;
  value: string;
}

export interface MatchPoints {
  points: number;
  /** Échelon adversaire − échelon joueur (positif : adversaire mieux classé). */
  gap: number;
  isPerf: boolean;
  rule: "gap" | "override" | "walkover";
  capped: boolean;
  breakdown: BreakdownLine[];
}

function effectiveRung(rules: RuleSet, ranking: Ranking): number {
  return ranking === "NC" && rules.unrankedAs === "40" ? rungOf("40") : rungOf(ranking);
}

function clampGap(gap: number): GapKey {
  return Math.max(-4, Math.min(4, gap)) as GapKey;
}

/** Points d'un match du point de vue d'un joueur, selon un barème. Fonction pure. */
export function computeMatchPoints(rules: RuleSet, input: MatchInput): MatchPoints {
  const gap = effectiveRung(rules, input.opponentRanking) - effectiveRung(rules, input.playerRanking);
  const win = input.result === "WIN";
  const breakdown: BreakdownLine[] = [
    { label: "Classement du joueur", value: input.playerRanking },
    { label: "Classement de l'adversaire", value: input.opponentRanking },
    { label: "Écart", value: formatGap(gap) + (gap > 0 && win && input.kind !== "WALKOVER" ? " (perf)" : "") },
  ];

  if (input.kind === "WALKOVER") {
    const points = win ? rules.walkoverWin : 0;
    breakdown.push({ label: win ? "Victoire par forfait" : "Défaite par forfait", value: `${points} pts` });
    return { points, gap, isPerf: false, rule: "walkover", capped: false, breakdown };
  }

  const table = win ? rules.overrides.win : rules.overrides.loss;
  const override = table[`${input.playerRanking}|${input.opponentRanking}`];
  let base: number;
  let rule: MatchPoints["rule"];
  if (override !== undefined) {
    base = override;
    rule = "override";
    breakdown.push({
      label: `${win ? "Victoire" : "Défaite"} ${input.playerRanking} contre ${input.opponentRanking} (table complète)`,
      value: `${base} pts`,
    });
  } else {
    const key = clampGap(gap);
    base = (win ? rules.win.byGap : rules.loss.byGap)[`${key}`];
    rule = "gap";
    breakdown.push({ label: `${win ? "Victoire" : "Défaite"} écart ${formatGap(key)}`, value: `${base} pts` });
  }

  let points = base;
  let capped = false;
  if (rules.capPerMatch !== null && points > rules.capPerMatch) {
    points = rules.capPerMatch;
    capped = true;
  }
  breakdown.push({
    label: rules.capPerMatch === null ? "Plafond par match" : `Plafond ${rules.capPerMatch} pts / match`,
    value: rules.capPerMatch === null ? "aucun" : capped ? "atteint" : "non atteint",
  });

  return { points, gap, isPerf: win && gap > 0, rule, capped, breakdown };
}

export interface ScoredEntry {
  playerId: string;
  points: number;
  isPerf: boolean;
  result: MatchResult;
  /** forfait : la victoire ne compte pas pour le bonus tournoi (FR-603) */
  walkover?: boolean;
  /** nom du tournoi tel que saisi, null hors tournoi (FR-600) */
  tournament?: string | null;
  /** match marqué « Finale » (spec 022, FR-2200) */
  final?: boolean;
  /** instant de validation (ms) : départage les finales en double, la première validée compte (FR-2203) */
  validatedAt?: number;
}

export interface TournamentBonus {
  /** nom affiché (première graphie rencontrée) */
  name: string;
  wins: number;
  points: number;
}

/** Finale retenue pour un joueur dans un tournoi (spec 022). */
export interface RetainedFinal {
  /** nom affiché (graphie du match retenu) */
  name: string;
  won: boolean;
  walkover: boolean;
}

export interface TitleBonus {
  name: string;
  /** true : titre ; false : finale perdue */
  won: boolean;
  points: number;
}

export interface Standing {
  playerId: string;
  matchPoints: number;
  /** assiduité + tournois + titres */
  bonus: number;
  assiduityBonus: number;
  tournamentBonus: number;
  tournaments: TournamentBonus[];
  /** spec 022 : bonus titre et finales qui l'ont rapporté */
  titleBonus: number;
  titles: TitleBonus[];
  /** titres de la saison (finales gagnées retenues), que la règle soit active ou non (FR-2207) */
  titleCount: number;
  points: number;
  matches: number;
  wins: number;
  losses: number;
  perfs: number;
}

/** Clé de regroupement d'un tournoi : casse, accents et espaces ignorés (FR-601). */
export function tournamentKey(name: string | null | undefined): string | null {
  const key = (name ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return key === "" ? null : key;
}

/** Bonus d'un tournoi selon le nombre de victoires (FR-602). */
export function tournamentBonusFor(rules: RuleSet, wins: number): number {
  const t = rules.tournament;
  if (!t || wins < t.fromWins) return 0;
  return (wins - t.fromWins + 1) * t.points;
}

/** Bonus d'une finale retenue (FR-2202, C-2205) : le titre compte même par forfait, pas la finale perdue par forfait. */
export function titleBonusFor(rules: RuleSet, final: { won: boolean; walkover: boolean }): number {
  const t = rules.title;
  if (!t) return 0;
  if (final.won) return t.points;
  return final.walkover ? 0 : t.finalistPoints;
}

const displayName = (name: string) => name.trim().replace(/\s+/g, " ");

/**
 * Finales retenues par joueur puis par tournoi (FR-2203) : une seule par tournoi, la première validée
 * (à défaut d'instant de validation, la première reçue).
 */
export function retainedFinals(entries: readonly ScoredEntry[]): Map<string, Map<string, RetainedFinal>> {
  const finals = entries
    .map((entry, index) => ({ entry, index, key: entry.final ? tournamentKey(entry.tournament) : null }))
    .filter((f) => f.key !== null)
    .sort((x, y) => (x.entry.validatedAt ?? 0) - (y.entry.validatedAt ?? 0) || x.index - y.index);
  const byPlayer = new Map<string, Map<string, RetainedFinal>>();
  for (const { entry, key } of finals) {
    const mine = byPlayer.get(entry.playerId) ?? new Map<string, RetainedFinal>();
    byPlayer.set(entry.playerId, mine);
    if (mine.has(key!)) continue;
    mine.set(key!, { name: displayName(entry.tournament!), won: entry.result === "WIN", walkover: entry.walkover === true });
  }
  return byPlayer;
}

export interface FinalMatch {
  matchId: string;
  /** joueurs du club concernés par le match */
  playerIds: readonly string[];
  tournament: string | null;
}

export interface FinalConflict {
  playerId: string;
  tournament: string;
  matchIds: string[];
}

/** Joueurs ayant plusieurs matchs « Finale » dans un même tournoi (FR-2203), dans l'ordre reçu. */
export function finalConflicts(finals: readonly FinalMatch[]): FinalConflict[] {
  const groups = new Map<string, FinalConflict>();
  for (const f of finals) {
    const key = tournamentKey(f.tournament);
    if (!key) continue;
    for (const playerId of f.playerIds) {
      const id = `${playerId}|${key}`;
      const g = groups.get(id) ?? { playerId, tournament: displayName(f.tournament!), matchIds: [] };
      g.matchIds.push(f.matchId);
      groups.set(id, g);
    }
  }
  return [...groups.values()].filter((g) => g.matchIds.length > 1);
}

/** Agrège les points des matchs validés par joueur et ajoute les bonus d'assiduité et de tournoi. */
export function aggregate(rules: RuleSet, playerIds: readonly string[], entries: readonly ScoredEntry[]): Standing[] {
  const byPlayer = new Map<string, Standing>();
  const tournamentWins = new Map<string, Map<string, { name: string; wins: number }>>();
  for (const id of playerIds) {
    byPlayer.set(id, {
      playerId: id,
      matchPoints: 0,
      bonus: 0,
      assiduityBonus: 0,
      tournamentBonus: 0,
      tournaments: [],
      titleBonus: 0,
      titles: [],
      titleCount: 0,
      points: 0,
      matches: 0,
      wins: 0,
      losses: 0,
      perfs: 0,
    });
    tournamentWins.set(id, new Map());
  }
  for (const entry of entries) {
    const row = byPlayer.get(entry.playerId);
    if (!row) continue;
    row.matchPoints += entry.points;
    row.matches += 1;
    if (entry.result === "WIN") row.wins += 1;
    else row.losses += 1;
    if (entry.isPerf) row.perfs += 1;
    const key = tournamentKey(entry.tournament);
    if (key && entry.result === "WIN" && !entry.walkover) {
      const byKey = tournamentWins.get(entry.playerId)!;
      const t = byKey.get(key) ?? { name: displayName(entry.tournament!), wins: 0 };
      t.wins += 1;
      byKey.set(key, t);
    }
  }
  const finals = retainedFinals(entries);
  for (const row of byPlayer.values()) {
    const mine = [...(finals.get(row.playerId)?.values() ?? [])];
    row.titleCount = mine.filter((f) => f.won).length;
    row.titles = mine
      .map((f) => ({ name: f.name, won: f.won, points: titleBonusFor(rules, f) }))
      .filter((t) => t.points > 0)
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "fr"));
    row.titleBonus = row.titles.reduce((sum, t) => sum + t.points, 0);
    row.assiduityBonus = rules.assiduity ? Math.floor(row.matches / rules.assiduity.every) * rules.assiduity.points : 0;
    row.tournaments = [...tournamentWins.get(row.playerId)!.values()]
      .map((t) => ({ ...t, points: tournamentBonusFor(rules, t.wins) }))
      .filter((t) => t.points > 0)
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "fr"));
    row.tournamentBonus = row.tournaments.reduce((sum, t) => sum + t.points, 0);
    row.bonus = row.assiduityBonus + row.tournamentBonus + row.titleBonus;
    row.points = row.matchPoints + row.bonus;
  }
  return [...byPlayer.values()];
}

export interface RankedStanding extends Standing {
  rank: number;
}

/**
 * Trie par points, perfs puis victoires (décroissants) ; égalité parfaite = même rang (1, 1, 3).
 * `nameOf` ne sert qu'à stabiliser l'ordre d'affichage des ex æquo.
 */
export function rankStandings(rows: readonly Standing[], nameOf: (id: string) => string = (id) => id): RankedStanding[] {
  const sorted = [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.perfs - a.perfs ||
      b.wins - a.wins ||
      nameOf(a.playerId).localeCompare(nameOf(b.playerId), "fr", { sensitivity: "base" }),
  );
  const ranked: RankedStanding[] = [];
  sorted.forEach((row, index) => {
    const prev = ranked[index - 1];
    const tied = prev !== undefined && prev.points === row.points && prev.perfs === row.perfs && prev.wins === row.wins;
    ranked.push({ ...row, rank: tied ? prev.rank : index + 1 });
  });
  return ranked;
}
