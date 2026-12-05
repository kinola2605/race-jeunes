/** Spec 020 — description déclarative d'une liste : colonnes, tri, filtres, pagination. Module pur. */

export type Dir = "asc" | "desc";
export type FilterKind = "text" | "choice" | "range" | "dateRange";

export interface ChoiceOption {
  value: string;
  label: string;
}

/** Valeur comparable d'une cellule ; null est toujours rangé en dernier. */
export type SortValue = string | number | null;
/** Valeur filtrable d'une cellule : texte, nombre, date ISO (AAAA-MM-JJ) ou plusieurs valeurs (étiquettes). */
export type CellValue = string | number | null | readonly string[];

export interface ColumnDef<R> {
  key: string;
  label: string;
  /** colonne triable : en mémoire, valeur de tri ; en base, `true` (l'ordre est traduit par le service) */
  sort?: ((row: R) => SortValue) | true;
  /** sens du premier clic (FR-2010) : « asc » par défaut pour le texte, « desc » pour nombres et dates */
  firstDir?: Dir;
  filter?: FilterKind;
  /** valeur filtrée en mémoire (inutile pour une liste en base) */
  value?: (row: R) => CellValue;
  /** filtre choix : correspondance propre à la colonne (ex. « Actif » inclut « Mdp temporaire ») */
  match?: (row: R, values: readonly string[]) => boolean;
  /** options fixes d'un filtre choix ; les options variables (étiquettes, saisons) sont passées à l'ouverture */
  options?: readonly ChoiceOption[];
  /** filtre choix appliqué quand l'adresse n'en dit rien (ex. statut « Actif ») */
  defaultChoice?: readonly string[];
}

/** Ancien paramètre d'adresse conservé comme raccourci (FR-2000) : `tag=` → filtre Étiquettes, etc. */
export interface Alias {
  param: string;
  column: string;
  /** traduction de l'ancienne valeur ; undefined = valeur ignorée */
  map?: (value: string) => string | undefined;
}

export interface ListDef<R> {
  id: string;
  /** préfixe des paramètres quand une page affiche deux listes (Engagements : « a », « e ») */
  prefix?: string;
  /** singulier / pluriel pour le résumé (« 42 joueurs sur 318 ») */
  noun: readonly [string, string];
  columns: readonly ColumnDef<R>[];
  defaultSort: { key: string; dir: Dir };
  /** départage stable et déterministe (FR-2012) */
  tieBreak?: (row: R) => string;
  aliases?: readonly Alias[];
  sizes?: readonly number[];
}

export type FilterValue =
  | { kind: "text"; text: string }
  | { kind: "choice"; values: readonly string[] }
  | { kind: "range"; min?: number; max?: number }
  | { kind: "dateRange"; min?: string; max?: string };

export interface ListState {
  sort: { key: string; dir: Dir };
  filters: Readonly<Record<string, FilterValue>>;
  page: number;
  size: number;
}

/** Valeur brute des paramètres d'une page Next (searchParams). */
export type RawParams = Readonly<Record<string, string | readonly string[] | undefined>>;

export const PAGE_SIZES = [25, 50, 100] as const;
export const TEXT_MAX = 60;
/** valeur « tous » d'un filtre choix qui a une valeur par défaut */
export const ALL = "*";
