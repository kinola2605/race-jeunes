import { describe, expect, it } from "vitest";
import { isMatchType, MATCH_TYPES, MATCH_TYPE_LABEL,
  PRESET_2026,
  checkMatchScore,
  emptyRuleSet,
  formatGap,
  invertScore,
  isRanking,
  parseScore,
  ruleSetFromTables,
  rungOf,
  seriesOf,
  validateRuleSet,
  MAX_OVERRIDES,
  type RuleSet,
  winnerOf,
} from "./index";

describe("échelle des classements", () => {
  it("reconnaît les classements FFT", () => {
    expect(isRanking("30/2")).toBe(true);
    expect(isRanking("30-2")).toBe(false);
    expect(isRanking(42)).toBe(false);
  });
  it("donne l'échelon et la série", () => {
    expect(rungOf("NC")).toBe(0);
    expect(rungOf("30/1") - rungOf("30/2")).toBe(1);
    expect(seriesOf("NC")).toBe("40-NC");
    expect(seriesOf("40")).toBe("40-NC");
    expect(seriesOf("30/5")).toBe("30");
    expect(seriesOf("30")).toBe("30");
    expect(seriesOf("15/5")).toBe("15+");
  });
});

describe("validateRuleSet (FR-062)", () => {
  it("accepte un barème valide, sans avertissement", () => {
    const r = validateRuleSet(PRESET_2026);
    expect(r).toEqual({ ok: true, rules: PRESET_2026, warnings: [] });
  });

  it("refuse une valeur négative ou décimale, avec un message lisible", () => {
    const bad = { ...PRESET_2026, win: { byGap: { ...PRESET_2026.win.byGap, "1": -3 } }, walkoverWin: 1.5 };
    const r = validateRuleSet(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors).toContain("win › byGap › 1 : Valeur positive ou nulle attendue");
      expect(r.errors).toContain("walkoverWin : Valeur entière attendue");
    }
  });

  it("refuse une clé de surcharge invalide", () => {
    const r = validateRuleSet({ ...PRESET_2026, overrides: { win: { "30/2|99": 3, "30/2|30/1|x": 2 }, loss: {} } });
    expect(r.ok).toBe(false);
  });

  it("refuse un nombre de surcharges supérieur au nombre de couples de classements (spec 018)", () => {
    const win = Object.fromEntries(Array.from({ length: MAX_OVERRIDES + 1 }, (_, i) => [`k${i}`, 1]));
    const r = validateRuleSet({ ...PRESET_2026, overrides: { win, loss: {} } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual([`overrides › win : Trop de surcharges (${MAX_OVERRIDES} au plus)`]);
  });

  it("refuse une entrée qui n'est pas un objet", () => {
    const r = validateRuleSet(null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/^barème : /);
  });

  it("avertit si la victoire ne croît pas avec l'écart et si le plafond coupe la table", () => {
    const rules = ruleSetFromTables([2, 2, 4, 6, 10, 9, 30, 40, 50], [0, 0, 0, 0, 0, 0, 0, 0, 0], { capPerMatch: 40 });
    const r = validateRuleSet(rules);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.warnings).toEqual([
        "Victoire : l'écart +1 rapporte moins que l'écart 0.",
        "Le plafond (40) est inférieur à certaines valeurs de la table (50).",
      ]);
    }
  });

  it("le barème vide est valide", () => {
    expect(validateRuleSet(emptyRuleSet()).ok).toBe(true);
  });

  it("ruleSetFromTables complète les valeurs manquantes par 0", () => {
    expect(ruleSetFromTables([1], []).win.byGap["4"]).toBe(0);
  });
});

describe("formatGap", () => {
  it.each([
    [-6, "−4 ou moins"],
    [-2, "−2"],
    [0, "0"],
    [3, "+3"],
    [9, "+4 ou plus"],
  ])("%i → %s", (gap, label) => expect(formatGap(gap)).toBe(label));
});

describe("parseScore (FR-108)", () => {
  it.each([
    ["6/4 6/3", "6/4 6/3", 2],
    ["6-4  3-6 10-8", "6/4 3/6 10-8", 3],
    ["7/6 7/5", "7/6 7/5", 2],
    ["4/2 5/4", "4/2 5/4", 2],
    ["6/4 3/6 7/5", "6/4 3/6 7/5", 3],
    ["6/4 4/6 12-10", "6/4 4/6 12-10", 3],
  ])("« %s » → « %s »", (raw, normalized, count) => {
    const r = parseScore(raw);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.normalized).toBe(normalized);
      expect(r.sets).toHaveLength(count);
    }
  });

  it.each([
    ["", "Score manquant."],
    ["6/4 6/3 6/2 6/1", "Trois sets au maximum."],
    ["6:4", "Set 1 illisible : « 6:4 » (attendu 6/4)."],
    ["6/5", "Set 1 invalide : « 6/5 »."],
    ["8/6", "Set 1 invalide : « 8/6 »."],
    ["7/3", "Set 1 invalide : « 7/3 »."],
    ["4/3", "Set 1 invalide : « 4/3 »."],
    ["5/2", "Set 1 invalide : « 5/2 »."],
    ["6/4 3/6 10-9", "Super tie-break invalide : « 10-9 »."],
    ["6/4 3/6 14-10", "Super tie-break invalide : « 14-10 »."],
  ])("« %s » refusé", (raw, error) => {
    expect(parseScore(raw)).toEqual({ ok: false, error });
  });

  it("détermine le vainqueur", () => {
    const ok = (raw: string) => {
      const r = parseScore(raw);
      if (!r.ok) throw new Error(r.error);
      return r.sets;
    };
    expect(winnerOf(ok("6/4 6/3"))).toBe("A");
    expect(winnerOf(ok("4/6 6/3 8-10"))).toBe("B");
    expect(winnerOf(ok("6/4 3/6"))).toBeNull();
  });

  it("inverse un score", () => {
    expect(invertScore("6/4 3/6 10-8")).toBe("4/6 6/3 8-10");
  });
});

describe("checkMatchScore : cohérence du match entier (FR-108)", () => {
  const check = (raw: string, kind: "NORMAL" | "RETIREMENT", result: "WIN" | "LOSS") => {
    const r = parseScore(raw, { lastSetInProgress: kind === "RETIREMENT" });
    if (!r.ok) return r;
    return checkMatchScore(r.sets, kind, result);
  };

  it.each([
    ["6/4 6/3", "WIN"],
    ["7/6 7/5", "WIN"],
    ["6/4 3/6 10-8", "WIN"],
    ["4/6 6/3 8-10", "LOSS"],
    ["6/4 3/6 7/5", "WIN"],
    ["2/6 6/7", "LOSS"],
  ] as const)("match joué « %s » (%s) accepté", (raw, result) => {
    expect(check(raw, "NORMAL", result)).toEqual({ ok: true });
  });

  it.each([
    ["6/4", "WIN", "Score incomplet : il faut deux sets gagnants."],
    ["6/4 3/6", "WIN", "Un set partout : ajoutez le 3e set ou le super tie-break."],
    ["6/4 6/3 6/2", "WIN", "Set 3 en trop : le match était déjà gagné en 2 sets."],
    ["2/6 3/6", "WIN", "Le score indique une défaite, mais le résultat choisi est une victoire."],
    ["6/2 6/3", "LOSS", "Le score indique une victoire, mais le résultat choisi est une défaite."],
  ] as const)("match joué « %s » (%s) refusé", (raw, result, error) => {
    expect(check(raw, "NORMAL", result)).toEqual({ ok: false, error });
  });

  it("refuse un set interrompu quand le match est allé à son terme", () => {
    expect(check("6/4 3/2", "NORMAL", "WIN")).toEqual({ ok: false, error: "Set 2 invalide : « 3/2 »." });
  });

  it.each([
    ["3/2", "WIN"],
    ["6/4 3/2", "WIN"],
    ["6/4 6/6", "LOSS"],
    ["6/4 3/6 1/0", "WIN"],
  ] as const)("abandon « %s » accepté (set interrompu)", (raw, result) => {
    expect(check(raw, "RETIREMENT", result)).toEqual({ ok: true });
  });

  it("refuse un abandon dont le score montre un match terminé", () => {
    expect(check("6/4 6/3", "RETIREMENT", "WIN")).toEqual({
      ok: false,
      error: "Abandon : le score indique un match terminé. Choisissez « Match joué ».",
    });
  });

  it("refuse un set interrompu au-delà de 6 jeux", () => {
    expect(check("8/3", "RETIREMENT", "WIN")).toEqual({ ok: false, error: "Set 1 invalide : « 8/3 »." });
  });
});

describe("bonus tournoi dans le barème (spec 006)", () => {
  it("un barème antérieur sans la règle est lu comme désactivé", () => {
    const legacy: Partial<RuleSet> = emptyRuleSet();
    delete legacy.tournament;
    const r = validateRuleSet(legacy);
    expect(r.ok && r.rules.tournament).toBeNull();
  });

  it("accepte N entre 2 et 20, refuse en dehors", () => {
    expect(validateRuleSet({ ...emptyRuleSet(), tournament: { fromWins: 2, points: 10 } }).ok).toBe(true);
    expect(validateRuleSet({ ...emptyRuleSet(), tournament: { fromWins: 1, points: 10 } }).ok).toBe(false);
    expect(validateRuleSet({ ...emptyRuleSet(), tournament: { fromWins: 21, points: 10 } }).ok).toBe(false);
  });
});

describe("bonus titre dans le barème (spec 022)", () => {
  it("un barème antérieur sans la règle est lu comme désactivé (§6)", () => {
    const legacy: Partial<RuleSet> = emptyRuleSet();
    delete legacy.title;
    const r = validateRuleSet(legacy);
    expect(r.ok && r.rules.title).toBeNull();
  });

  it("FR-2201 : T et F entre 0 et 1000", () => {
    expect(validateRuleSet({ ...emptyRuleSet(), title: { win: 50, final: 0 } }).ok).toBe(true);
    expect(validateRuleSet({ ...emptyRuleSet(), title: { win: 1001, final: 0 } }).ok).toBe(false);
    expect(validateRuleSet({ ...emptyRuleSet(), title: { win: 50, final: -1 } }).ok).toBe(false);
  });
});

describe("poids par type de match dans le barème (spec 027)", () => {
  it("FR-2710 : un barème antérieur sans la règle est lu « 100 % partout, sans plafond »", () => {
    const legacy: Partial<RuleSet> = emptyRuleSet();
    delete legacy.matchTypes;
    const r = validateRuleSet(legacy);
    expect(r.ok && r.rules.matchTypes).toBeNull();
  });

  it("FR-2703, FR-2705 : poids de 0 à 100 %, plafond de 1 à 20 ou aucun", () => {
    const with_ = (training: object) => validateRuleSet({ ...emptyRuleSet(), matchTypes: { free: { weight: 0, countsForGoal: false }, training } });
    expect(with_({ weight: 100, countsForGoal: true, weeklyCap: null }).ok).toBe(true);
    expect(with_({ weight: 50, countsForGoal: true, weeklyCap: 20 }).ok).toBe(true);
    expect(with_({ weight: 101, countsForGoal: true, weeklyCap: null }).ok).toBe(false);
    expect(with_({ weight: 50, countsForGoal: true, weeklyCap: 0 }).ok).toBe(false);
    expect(with_({ weight: 12.5, countsForGoal: true, weeklyCap: null }).ok).toBe(false);
  });

  it("isMatchType et libellés", () => {
    expect(isMatchType("TRAINING")).toBe(true);
    expect(isMatchType("AMICAL")).toBe(false);
    expect(isMatchType(null)).toBe(false);
    expect(MATCH_TYPES.map((t) => MATCH_TYPE_LABEL[t])).toEqual(["Compétition", "Match libre", "Entraînement"]);
  });
});
