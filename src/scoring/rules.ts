import { z } from "zod";
import { isRanking, LADDER } from "./ladder";

/** Écarts couverts par les tables : -4 signifie « -4 ou moins », 4 « +4 ou plus ». */
export const GAP_KEYS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;
export type GapKey = (typeof GAP_KEYS)[number];

const points = z.number().int("Valeur entière attendue").min(0, "Valeur positive ou nulle attendue").max(1000, "Valeur trop grande (1000 max)");

const percent = z.number().int("Valeur entière attendue").min(0, "0 % au moins").max(100, "100 % au plus");

const gapTable = z.object(
  Object.fromEntries(GAP_KEYS.map((k) => [String(k), points])) as Record<`${GapKey}`, typeof points>,
);

const overrideKey = z.string().refine((key) => {
  const [player, opponent, extra] = key.split("|");
  return extra === undefined && isRanking(player) && isRanking(opponent);
}, "Clé de surcharge invalide (attendu « classement|classement »)");

/** Au plus une surcharge par couple de classements (spec 018, FR-1802). */
export const MAX_OVERRIDES = LADDER.length * LADDER.length;

/** La taille est contrôlée avant toute validation des entrées, pour refuser au plus tôt un barème démesuré. */
const overrides = z
  .record(z.string(), z.unknown())
  .refine((o) => Object.keys(o).length <= MAX_OVERRIDES, `Trop de surcharges (${MAX_OVERRIDES} au plus)`)
  .pipe(z.record(overrideKey, points));

export const ruleSetSchema = z.object({
  unrankedAs: z.enum(["40", "NC"]),
  win: z.object({ byGap: gapTable }),
  loss: z.object({ byGap: gapTable }),
  overrides: z.object({ win: overrides, loss: overrides }),
  walkoverWin: points,
  capPerMatch: points.nullable(),
  assiduity: z
    .object({
      every: z.number().int().min(1, "Au moins 1 match").max(100),
      points,
    })
    .nullable(),
  /** Bonus tournoi (spec 006) : P points par victoire à partir de la N-ième dans un même tournoi. */
  tournament: z
    .object({
      fromWins: z.number().int("Valeur entière attendue").min(2, "Au moins 2 victoires").max(20, "20 victoires au plus"),
      points,
    })
    .nullable()
    .default(null),
  /** Bonus titre (spec 022) : T points pour une finale gagnée, F pour une finale perdue. */
  title: z
    .object({
      win: points,
      final: points,
    })
    .nullable()
    .default(null),
  /**
   * Spec 027 : poids des matchs libres et d'entraînement (pourcentage des points de match), prise en compte pour
   * l'objectif et l'assiduité, plafond hebdomadaire d'entraînements. null (barème antérieur) : 100 % partout, sans
   * plafond, tout compte (FR-2710).
   */
  matchTypes: z
    .object({
      free: z.object({ weight: percent, countsForGoal: z.boolean() }),
      training: z.object({
        weight: percent,
        countsForGoal: z.boolean(),
        weeklyCap: z.number().int("Valeur entière attendue").min(1, "Au moins 1 match").max(20, "20 matchs au plus").nullable(),
      }),
    })
    .nullable()
    .default(null),
});

export type RuleSet = z.infer<typeof ruleSetSchema>;
export type GapTable = RuleSet["win"]["byGap"];

/** Spec 027, FR-2700 : trois types fixes (constitution IX). */
export const MATCH_TYPES = ["COMPETITION", "FREE", "TRAINING"] as const;
export type MatchType = (typeof MATCH_TYPES)[number];

export const MATCH_TYPE_LABEL: Record<MatchType, string> = {
  COMPETITION: "Compétition",
  FREE: "Match libre",
  TRAINING: "Entraînement",
};

export function isMatchType(value: unknown): value is MatchType {
  return typeof value === "string" && (MATCH_TYPES as readonly string[]).includes(value);
}

/** Réglage par défaut d'un nouveau barème (FR-2703, FR-2706) : match libre 100 %, entraînement 50 %, sans plafond. */
export const DEFAULT_MATCH_TYPES: NonNullable<RuleSet["matchTypes"]> = {
  free: { weight: 100, countsForGoal: true },
  training: { weight: 50, countsForGoal: true, weeklyCap: null },
};

export interface MatchTypeRule {
  /** pourcentage des points de match, de 0 à 100 */
  weight: number;
  /** compte pour l'objectif de matchs et le bonus d'assiduité (FR-2706) */
  countsForGoal: boolean;
  /** au plus N matchs de ce type rapportent des points par joueur et par semaine (FR-2705) */
  weeklyCap: number | null;
}

/** Règle effective d'un type : la compétition compte toujours à 100 % ; un barème antérieur se lit 100 % partout. */
export function matchTypeRule(rules: Pick<RuleSet, "matchTypes">, type: MatchType | null | undefined): MatchTypeRule {
  const t = rules.matchTypes;
  if (!t || !type || type === "COMPETITION") return { weight: 100, countsForGoal: true, weeklyCap: null };
  if (type === "FREE") return { ...t.free, weeklyCap: null };
  return t.training;
}

function table(values: readonly number[]): GapTable {
  return Object.fromEntries(GAP_KEYS.map((k, i) => [String(k), values[i] ?? 0])) as GapTable;
}

/** Barème « vide » : toutes les valeurs à zéro, NC traité comme 40. */
export function emptyRuleSet(): RuleSet {
  return {
    unrankedAs: "40",
    win: { byGap: table([0, 0, 0, 0, 0, 0, 0, 0, 0]) },
    loss: { byGap: table([0, 0, 0, 0, 0, 0, 0, 0, 0]) },
    overrides: { win: {}, loss: {} },
    walkoverWin: 0,
    capPerMatch: null,
    assiduity: null,
    tournament: null,
    title: null,
    matchTypes: DEFAULT_MATCH_TYPES,
  };
}

/** Construit un barème à partir de deux listes de 9 valeurs (écarts -4 … +4). */
export function ruleSetFromTables(win: readonly number[], loss: readonly number[], extra: Partial<RuleSet> = {}): RuleSet {
  return { ...emptyRuleSet(), win: { byGap: table(win) }, loss: { byGap: table(loss) }, ...extra };
}

export type ValidationResult =
  | { ok: true; rules: RuleSet; warnings: string[] }
  | { ok: false; errors: string[] };

/** Valide un barème et signale les incohérences non bloquantes. */
export function validateRuleSet(input: unknown): ValidationResult {
  const parsed = ruleSetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(" › ") || "barème"} : ${issue.message}`),
    };
  }
  const rules = parsed.data;
  const warnings: string[] = [];
  for (let i = 1; i < GAP_KEYS.length; i++) {
    const prev = GAP_KEYS[i - 1] as GapKey;
    const cur = GAP_KEYS[i] as GapKey;
    if (rules.win.byGap[`${cur}`] < rules.win.byGap[`${prev}`]) {
      warnings.push(`Victoire : l'écart ${formatGap(cur)} rapporte moins que l'écart ${formatGap(prev)}.`);
    }
  }
  if (rules.capPerMatch !== null) {
    const max = Math.max(...Object.values(rules.win.byGap), ...Object.values(rules.overrides.win));
    if (max > rules.capPerMatch) {
      warnings.push(`Le plafond (${rules.capPerMatch}) est inférieur à certaines valeurs de la table (${max}).`);
    }
  }
  return { ok: true, rules, warnings };
}

export function formatGap(gap: number): string {
  if (gap <= -4) return "−4 ou moins";
  if (gap >= 4) return "+4 ou plus";
  if (gap > 0) return `+${gap}`;
  if (gap < 0) return `−${Math.abs(gap)}`;
  return "0";
}

