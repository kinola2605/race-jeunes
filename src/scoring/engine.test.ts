import { describe, expect, it } from "vitest";
import {
  PRESET_2025,
  PRESET_2026,
  aggregate,
  tournamentBonusFor,
  titleBonusFor,
  tournamentKey,
  computeMatchPoints,
  emptyRuleSet,
  rankStandings,
  overWeeklyCap,
  weekOf,
  matchTypeRule,
  DEFAULT_MATCH_TYPES,
  type ScoredEntry,
  type MatchInput,
  type RuleSet,
  type Standing,
} from "./index";

const win = (playerRanking: MatchInput["playerRanking"], opponentRanking: MatchInput["opponentRanking"]): MatchInput => ({
  playerRanking,
  opponentRanking,
  result: "WIN",
  kind: "NORMAL",
});
const loss = (playerRanking: MatchInput["playerRanking"], opponentRanking: MatchInput["opponentRanking"]): MatchInput => ({
  playerRanking,
  opponentRanking,
  result: "LOSS",
  kind: "NORMAL",
});

describe("computeMatchPoints — barème 2026 (spec US5, exemples)", () => {
  it.each([
    // [cas, entrée, points, écart, perf]
    ["30/2 bat 30/1 : perf +1 (spec US5.1)", win("30/2", "30/1"), 20, 1, true],
    ["30/2 bat 30/2 : égalité", win("30/2", "30/2"), 10, 0, false],
    ["30/2 bat 30/3 : écart −1", win("30/2", "30/3"), 6, -1, false],
    ["30/2 bat 30/4 : écart −2", win("30/2", "30/4"), 4, -2, false],
    ["30/2 bat 30/5 : écart −3", win("30/2", "30/5"), 2, -3, false],
    ["15/1 bat 40 : écart très négatif borné à −4", win("15/1", "40"), 2, -11, false],
    ["30/2 bat 30 : perf +2", win("30/2", "30"), 30, 2, true],
    ["30/2 bat 15/5 : perf +3", win("30/2", "15/5"), 40, 3, true],
    ["40 bat 15/2 : perf bornée à +4", win("40", "15/2"), 50, 10, true],
    ["30/2 perd contre 30/1 : défaite contre mieux classé", loss("30/2", "30/1"), 2, 1, false],
    ["30/2 perd contre 30/2 : défaite à égalité", loss("30/2", "30/2"), 1, 0, false],
    ["30/2 perd contre 30/3 : défaite contre moins bien classé", loss("30/2", "30/3"), 0, -1, false],
    ["NC traité comme 40 : 40 bat NC = égalité", win("40", "NC"), 10, 0, false],
    ["NC traité comme 40 : NC bat 30/5 = perf +1", win("NC", "30/5"), 20, 1, true],
  ])("%s", (_label, input, points, gap, isPerf) => {
    const r = computeMatchPoints(PRESET_2026, input);
    expect(r.points).toBe(points);
    expect(r.gap).toBe(gap);
    expect(r.isPerf).toBe(isPerf);
    expect(r.rule).toBe("gap");
  });

  it("indique « non atteint » quand le plafond n'est pas atteint", () => {
    const r = computeMatchPoints(PRESET_2026, win("30/2", "30/1"));
    expect(r.capped).toBe(false);
    expect(r.breakdown.at(-1)).toEqual({ label: "Plafond 60 pts / match", value: "non atteint" });
    expect(r.breakdown[2]).toEqual({ label: "Écart", value: "+1 (perf)" });
  });
});

describe("computeMatchPoints — barème 2025 (indépendance des saisons)", () => {
  it.each([
    ["30/2 bat 30/1 : perf +1", win("30/2", "30/1"), 15, 1, true],
    ["30/2 bat 30/2 : égalité", win("30/2", "30/2"), 8, 0, false],
    ["30/2 perd contre 30/1", loss("30/2", "30/1"), 1, 1, false],
    ["30/2 perd contre 30/2", loss("30/2", "30/2"), 0, 0, false],
    ["NC échelon propre : NC bat 40 = perf +1", win("NC", "40"), 15, 1, true],
    ["NC échelon propre : 40 bat NC = écart −1", win("40", "NC"), 5, -1, false],
  ])("%s", (_label, input, points, gap, isPerf) => {
    const r = computeMatchPoints(PRESET_2025, input);
    expect(r).toMatchObject({ points, gap, isPerf });
  });

  it("le même match rapporte des points différents selon le barème de la saison", () => {
    const match = win("30/2", "30/1");
    expect(computeMatchPoints(PRESET_2026, match).points).toBe(20);
    expect(computeMatchPoints(PRESET_2025, match).points).toBe(15);
  });

  it("sans plafond, la ligne de détail l'indique", () => {
    const r = computeMatchPoints(PRESET_2025, win("40", "15/1"));
    expect(r.points).toBe(45);
    expect(r.breakdown.at(-1)).toEqual({ label: "Plafond par match", value: "aucun" });
  });
});

describe("cas particuliers", () => {
  it("forfait gagné : points fixes, jamais une perf", () => {
    const r = computeMatchPoints(PRESET_2025, { ...win("30/2", "15/1"), kind: "WALKOVER" });
    expect(r).toMatchObject({ points: 3, isPerf: false, rule: "walkover" });
    expect(r.breakdown.at(-1)).toEqual({ label: "Victoire par forfait", value: "3 pts" });
    expect(r.breakdown[2]?.value).toBe("+4 ou plus");
  });

  it("forfait perdu : 0 point", () => {
    const r = computeMatchPoints(PRESET_2025, { ...loss("30/2", "15/1"), kind: "WALKOVER" });
    expect(r).toMatchObject({ points: 0, rule: "walkover" });
    expect(r.breakdown.at(-1)?.label).toBe("Défaite par forfait");
  });

  it("abandon : compté comme une victoire normale", () => {
    const r = computeMatchPoints(PRESET_2026, { ...win("30/2", "30/1"), kind: "RETIREMENT" });
    expect(r).toMatchObject({ points: 20, isPerf: true });
  });

  it("surcharge par couple (table complète) prioritaire sur l'écart, victoire et défaite", () => {
    const rules: RuleSet = {
      ...PRESET_2026,
      overrides: { win: { "30/2|30/1": 25 }, loss: { "30/2|30/1": 3 } },
    };
    expect(computeMatchPoints(rules, win("30/2", "30/1"))).toMatchObject({ points: 25, rule: "override" });
    expect(computeMatchPoints(rules, loss("30/2", "30/1"))).toMatchObject({ points: 3, rule: "override" });
    expect(computeMatchPoints(rules, win("30/3", "30/2")).rule).toBe("gap");
  });

  it("plafond par match appliqué", () => {
    const rules: RuleSet = { ...PRESET_2026, capPerMatch: 35 };
    const r = computeMatchPoints(rules, win("40", "15/2"));
    expect(r).toMatchObject({ points: 35, capped: true });
    expect(r.breakdown.at(-1)?.value).toBe("atteint");
  });

  it("barème vide : 0 point partout", () => {
    expect(computeMatchPoints(emptyRuleSet(), win("30/2", "30/1")).points).toBe(0);
  });
});

describe("aggregate", () => {
  const entries = [
    { playerId: "a", points: 20, isPerf: true, result: "WIN" as const },
    { playerId: "a", points: 2, isPerf: false, result: "LOSS" as const },
    { playerId: "b", points: 10, isPerf: false, result: "WIN" as const },
    { playerId: "inconnu", points: 99, isPerf: true, result: "WIN" as const },
  ];

  it("cumule points, victoires, défaites et perfs ; ignore les non-engagés", () => {
    const rows = aggregate(PRESET_2025, ["a", "b", "c"], entries);
    expect(rows).toEqual([
      { playerId: "a", assiduityBonus: 0, tournamentBonus: 0, tournaments: [], titleBonus: 0, titles: [], titleCount: 0, matchPoints: 22, bonus: 0, points: 22, matches: 2, wins: 1, losses: 1, perfs: 1, overCap: 0 },
      { playerId: "b", assiduityBonus: 0, tournamentBonus: 0, tournaments: [], titleBonus: 0, titles: [], titleCount: 0, matchPoints: 10, bonus: 0, points: 10, matches: 1, wins: 1, losses: 0, perfs: 0, overCap: 0 },
      { playerId: "c", assiduityBonus: 0, tournamentBonus: 0, tournaments: [], titleBonus: 0, titles: [], titleCount: 0, matchPoints: 0, bonus: 0, points: 0, matches: 0, wins: 0, losses: 0, perfs: 0, overCap: 0 },
    ]);
  });

  it("ajoute le bonus d'assiduité (+5 tous les 5 matchs, barème 2026)", () => {
    const many = Array.from({ length: 11 }, () => ({ playerId: "a", points: 1, isPerf: false, result: "WIN" as const }));
    const [row] = aggregate(PRESET_2026, ["a"], many);
    expect(row).toMatchObject({ matchPoints: 11, bonus: 10, assiduityBonus: 10, tournamentBonus: 0, points: 21 });
  });
});

describe("bonus tournoi (spec 006)", () => {
  const rules = { ...PRESET_2025, tournament: { fromWins: 2, points: 10 } };
  const win = (tournament: string | null, extra: Partial<{ walkover: boolean; playerId: string }> = {}) => ({
    playerId: "a",
    points: 1,
    isPerf: false,
    result: "WIN" as const,
    tournament,
    ...extra,
  });

  it("FR-602 : (victoires − N + 1) × P à partir de N victoires", () => {
    expect(tournamentBonusFor(rules, 1)).toBe(0);
    expect(tournamentBonusFor(rules, 2)).toBe(10);
    expect(tournamentBonusFor(rules, 4)).toBe(30);
    expect(tournamentBonusFor(PRESET_2025, 5)).toBe(0);
  });

  it("FR-601 : casse, accents et espaces ignorés ; FR-604 : ajouté aux points", () => {
    const [row] = aggregate(rules, ["a"], [win("TMC Pâques"), win("tmc  paques "), win("TMC PAQUES"), win("Open d'hiver")]);
    expect(row).toMatchObject({ matchPoints: 4, tournamentBonus: 20, bonus: 20, points: 24 });
    expect(row?.tournaments).toEqual([{ name: "TMC Pâques", wins: 3, points: 20 }]);
  });

  it("trie les tournois par bonus décroissant, puis par nom", () => {
    const [row] = aggregate(rules, ["a"], [win("Ouest"), win("Ouest"), win("Est"), win("Est"), win("Nord"), win("Nord"), win("Nord")]);
    expect(row?.tournaments.map((t) => t.name)).toEqual(["Nord", "Est", "Ouest"]);
  });

  it("FR-603 : forfaits, défaites et matchs hors tournoi ne comptent pas", () => {
    const [row] = aggregate(rules, ["a"], [
      win("TMC"),
      win("TMC", { walkover: true }),
      { ...win("TMC"), result: "LOSS" as const },
      win(null),
      win("   "),
    ]);
    expect(row?.tournamentBonus).toBe(0);
  });

  it("cumule avec le bonus d'assiduité et sépare les joueurs", () => {
    const both = { ...rules, assiduity: { every: 2, points: 5 } };
    const rows = aggregate(both, ["a", "b"], [win("T"), win("T"), win("T", { playerId: "b" })]);
    expect(rows[0]).toMatchObject({ assiduityBonus: 5, tournamentBonus: 10, bonus: 15, points: 17 });
    expect(rows[1]).toMatchObject({ bonus: 0, points: 1 });
  });

  it("tournamentKey", () => {
    expect(tournamentKey("  Été  Club ")).toBe("ete club");
    expect(tournamentKey("")).toBeNull();
    expect(tournamentKey(null)).toBeNull();
  });
});

describe("bonus titre de tournoi (spec 022)", () => {
  const rules = { ...PRESET_2025, title: { win: 50, final: 20 } };
  const final = (
    tournament: string | null,
    extra: Partial<{ walkover: boolean; playerId: string; result: "WIN" | "LOSS"; order: number; final: boolean }> = {},
  ) => ({ playerId: "a", points: 1, isPerf: false, result: "WIN" as const, tournament, final: true, ...extra });

  it("FR-2201 : T points pour un titre, F pour une finale perdue, en plus des autres bonus (FR-2205)", () => {
    const both = { ...rules, tournament: { fromWins: 2, points: 10 } };
    const rows = aggregate(both, ["a", "b"], [
      { ...final("TMC des Tilleuls"), final: false },
      final("TMC des Tilleuls"),
      final("TMC des Tilleuls", { playerId: "b", result: "LOSS" }),
    ]);
    expect(rows[0]).toMatchObject({ matchPoints: 2, tournamentBonus: 10, titleBonus: 50, titleCount: 1, bonus: 60, points: 62 });
    expect(rows[0]?.titles).toEqual([{ name: "TMC des Tilleuls", won: true, points: 50 }]);
    expect(rows[1]).toMatchObject({ titleBonus: 20, titleCount: 0, bonus: 20 });
    expect(rows[1]?.titles).toEqual([{ name: "TMC des Tilleuls", won: false, points: 20 }]);
  });

  it("FR-2202 : une finale gagnée par forfait donne le titre, une finale perdue par forfait ne donne rien", () => {
    const rows = aggregate(rules, ["a", "b"], [final("Open", { walkover: true }), final("Open", { playerId: "b", result: "LOSS", walkover: true })]);
    expect(rows[0]).toMatchObject({ titleBonus: 50, titleCount: 1 });
    expect(rows[1]).toMatchObject({ titleBonus: 0, titles: [] });
  });

  it("FR-2203 : une seule finale par joueur et par tournoi, la première validée", () => {
    const [row] = aggregate(rules, ["a"], [
      final("tmc  paques", { result: "LOSS", order: 2 }),
      final("TMC Pâques", { order: 1 }),
      final("Open", { order: 3 }),
    ]);
    expect(row).toMatchObject({ titleBonus: 100, titleCount: 2 });
    expect(row?.titles.map((t) => [t.name, t.won])).toEqual([
      ["Open", true],
      ["TMC Pâques", true],
    ]);
  });

  it("à date de validation égale, l'ordre des matchs départage", () => {
    const [row] = aggregate(rules, ["a"], [final("Open", { order: 5 }), final("Open", { result: "LOSS", order: 5 })]);
    expect(row?.titles).toEqual([{ name: "Open", won: true, points: 50 }]);
  });

  it("une finale sans nom de tournoi est ignorée", () => {
    const [row] = aggregate(rules, ["a"], [final(null), final("  ")]);
    expect(row).toMatchObject({ titleBonus: 0, titleCount: 0, titles: [] });
  });

  it("règle désactivée : aucun bonus, mais les titres restent comptés (FR-2207, critère 5)", () => {
    const [row] = aggregate(PRESET_2025, ["a"], [final("Open"), final("Été", { result: "LOSS" })]);
    expect(row).toMatchObject({ titleBonus: 0, bonus: 0, titleCount: 1 });
    expect(row?.titles).toEqual([
      { name: "Open", won: true, points: 0 },
      { name: "Été", won: false, points: 0 },
    ]);
  });

  it("titleBonusFor", () => {
    expect(titleBonusFor(rules, true)).toBe(50);
    expect(titleBonusFor(rules, false)).toBe(20);
    expect(titleBonusFor(PRESET_2025, true)).toBe(0);
  });
});

describe("rankStandings (spec FR-120, US6.1)", () => {
  const s = (playerId: string, points: number, perfs = 0, wins = 0): Standing => ({
    playerId,
    points,
    perfs,
    wins,
    matchPoints: points,
    bonus: 0,
    assiduityBonus: 0,
    tournamentBonus: 0,
    tournaments: [],
    titleBonus: 0,
    titles: [],
    titleCount: 0,
    matches: wins,
    losses: 0,
    overCap: 0,
  });

  it("trie par points, puis perfs, puis victoires", () => {
    const ranked = rankStandings([s("c", 10, 0, 1), s("a", 20), s("b", 10, 1, 0), s("d", 10, 0, 2)]);
    expect(ranked.map((r) => [r.playerId, r.rank])).toEqual([
      ["a", 1],
      ["b", 2],
      ["d", 3],
      ["c", 4],
    ]);
  });

  it("égalité parfaite : même rang, rang suivant sauté (1, 1, 3)", () => {
    const names: Record<string, string> = { x: "Zèbre", y: "Abeille", z: "Mouche" };
    const ranked = rankStandings([s("x", 10), s("y", 10), s("z", 5)], (id) => names[id] ?? id);
    expect(ranked.map((r) => [r.playerId, r.rank])).toEqual([
      ["y", 1],
      ["x", 1],
      ["z", 3],
    ]);
  });

  it("fonctionne avec la fonction de nom par défaut", () => {
    expect(rankStandings([s("b", 1), s("a", 1)]).map((r) => r.playerId)).toEqual(["a", "b"]);
  });
});

describe("matchs libres et d'entraînement (spec 027)", () => {
  const rules: RuleSet = { ...PRESET_2026, matchTypes: { free: { weight: 100, countsForGoal: true }, training: { weight: 50, countsForGoal: true, weeklyCap: 2 } } };

  it("FR-2703 : critère 1 — un entraînement à 50 % rapporte la moitié, arrondie (FR-2709 : détail du poids)", () => {
    const r = computeMatchPoints(rules, { ...win("30/2", "30"), type: "TRAINING" });
    expect(r).toMatchObject({ points: 15, weight: 50, isPerf: true });
    expect(r.breakdown).toContainEqual({ label: "Entraînement : 30 × 50 %", value: "15 pts" });
    expect(computeMatchPoints({ ...rules, matchTypes: { ...rules.matchTypes!, training: { ...rules.matchTypes!.training, weight: 33 } } }, { ...win("30/2", "30/1"), type: "TRAINING" }).points).toBe(7);
  });

  it("critère 2 : un match libre à 100 % rapporte autant qu'une compétition ; la compétition n'a pas de ligne de poids", () => {
    const free = computeMatchPoints(rules, { ...win("30/2", "30/1"), type: "FREE" });
    const comp = computeMatchPoints(rules, win("30/2", "30/1"));
    expect(free.points).toBe(comp.points);
    expect(free.breakdown).toContainEqual({ label: "Match libre : 20 × 100 %", value: "20 pts" });
    expect(comp.breakdown.some((l) => l.label.includes("×"))).toBe(false);
    expect(comp.weight).toBe(100);
  });

  it("FR-2704 : un poids de 0 % ne rapporte rien ; § 6 : le plafond par match s'applique après le poids", () => {
    const zero = { ...rules, matchTypes: { ...rules.matchTypes!, free: { weight: 0, countsForGoal: true } } };
    expect(computeMatchPoints(zero, { ...win("30/2", "15/5"), type: "FREE" }).points).toBe(0);
    const capped = { ...rules, capPerMatch: 18 };
    expect(computeMatchPoints(capped, { ...win("30/2", "15/5"), type: "TRAINING" })).toMatchObject({ points: 18, capped: true });
    expect(computeMatchPoints(capped, { ...win("30/2", "30"), type: "TRAINING" })).toMatchObject({ points: 15, capped: false });
  });

  it("FR-2703 : la victoire par forfait est aussi pondérée", () => {
    const wo = { ...PRESET_2025, matchTypes: { free: { weight: 50, countsForGoal: true }, training: { weight: 50, countsForGoal: true, weeklyCap: null } } };
    expect(computeMatchPoints(wo, { ...win("30/2", "30"), kind: "WALKOVER", type: "FREE" }).points).toBe(2);
  });

  it("FR-2710 : un barème antérieur se lit 100 % partout, sans plafond, tout compte", () => {
    const old: RuleSet = { ...PRESET_2026, matchTypes: null };
    expect(matchTypeRule(old, "TRAINING")).toEqual({ weight: 100, countsForGoal: true, weeklyCap: null });
    expect(matchTypeRule(rules, "FREE")).toEqual({ weight: 100, countsForGoal: true, weeklyCap: null });
    expect(matchTypeRule(rules, undefined).weight).toBe(100);
    expect(computeMatchPoints(old, { ...win("30/2", "30"), type: "TRAINING" }).points).toBe(30);
    expect(emptyRuleSet().matchTypes).toEqual(DEFAULT_MATCH_TYPES);
  });

  it("weekOf : semaines du lundi au dimanche", () => {
    expect(weekOf("2027-01-04")).toBe("2027-01-04"); // lundi
    expect(weekOf("2027-01-10")).toBe("2027-01-04"); // dimanche
    expect(weekOf("2027-01-11")).toBe("2027-01-11");
    expect(weekOf("2027-01-01")).toBe("2026-12-28"); // vendredi, semaine à cheval sur l'année
  });

  const t = (playedOn: string, order: number, extra: Partial<ScoredEntry> = {}): ScoredEntry => ({
    playerId: "a",
    points: 10,
    isPerf: false,
    result: "WIN",
    type: "TRAINING",
    playedOn,
    order,
    ...extra,
  });

  it("FR-2705, critère 3 : au-delà de 2 entraînements la même semaine, le 3e est à 0 point", () => {
    const entries = [t("2027-01-06", 3), t("2027-01-05", 2), t("2027-01-05", 1), t("2027-01-12", 4)];
    const [row] = aggregate(rules, ["a"], entries);
    expect(row).toMatchObject({ matchPoints: 30, overCap: 1, matches: 4 });
    expect([...overWeeklyCap(rules, entries)]).toEqual([entries[0]]);
  });

  it("FR-2705 : à date égale, l'ordre de validation départage ; sans ordre, l'ordre de la liste", () => {
    const entries = [t("2027-01-05", 9), t("2027-01-05", 1), t("2027-01-05", 5)];
    expect([...overWeeklyCap(rules, entries)]).toEqual([entries[0]]);
    const noOrder = [t("2027-01-05", 0, { order: undefined }), t("2027-01-05", 0, { order: undefined }), t("2027-01-05", 0, { order: undefined })];
    expect([...overWeeklyCap(rules, noOrder)]).toEqual([noOrder[2]]);
    const sameOrder = [t("2027-01-05", 7), t("2027-01-05", 7), t("2027-01-05", 7)];
    expect([...overWeeklyCap(rules, sameOrder)]).toEqual([sameOrder[2]]);
  });

  it("C-2703 : le plafond ne porte que sur l'entraînement, par joueur (cas limite : adversaire du club)", () => {
    const entries = [t("2027-01-05", 1), t("2027-01-05", 2), t("2027-01-05", 3, { type: "FREE" }), t("2027-01-05", 4, { type: undefined }), t("2027-01-05", 5, { playerId: "b" }), t("2027-01-06", 6, { playerId: "b" })];
    const rows = aggregate(rules, ["a", "b"], entries);
    expect(rows.map((r) => [r.playerId, r.matchPoints, r.overCap])).toEqual([
      ["a", 40, 0],
      ["b", 20, 0],
    ]);
    expect(overWeeklyCap(rules, [t("", 1), t("", 2), t("", 3)]).size).toBe(0);
  });

  it("FR-2706 : l'assiduité ne compte que les types cochés", () => {
    const noTraining: RuleSet = { ...rules, assiduity: { every: 2, points: 5 }, matchTypes: { ...rules.matchTypes!, training: { weight: 50, countsForGoal: false, weeklyCap: null } } };
    const entries = [t("2027-01-05", 1), t("2027-01-06", 2), t("2027-01-07", 3, { type: "FREE" }), t("2027-01-08", 4, { type: "COMPETITION" })];
    expect(aggregate(noTraining, ["a"], entries)[0]).toMatchObject({ assiduityBonus: 5, matches: 4 });
    expect(aggregate(noTraining, ["a", "b"], [t("2027-01-05", 1, { playerId: "b" })])[0]).toMatchObject({ playerId: "a", assiduityBonus: 0 });
  });

  it("FR-2707 : bonus tournoi et bonus titre réservés à la compétition", () => {
    const r: RuleSet = { ...rules, tournament: { fromWins: 2, points: 10 }, title: { win: 30, final: 10 } };
    const entries = [
      t("2027-01-05", 1, { type: "FREE", tournament: "Open", final: true }),
      t("2027-01-06", 2, { type: "FREE", tournament: "Open" }),
    ];
    expect(aggregate(r, ["a"], entries)[0]).toMatchObject({ tournamentBonus: 0, titleBonus: 0, titleCount: 0 });
  });
});
