import type { CellValue, ColumnDef, FilterValue, ListDef, ListState, SortValue } from "./types";

export interface PageInfo {
  page: number;
  pages: number;
  size: number;
  skip: number;
  /** numéros de la première et de la dernière ligne affichées (0 si aucune) */
  from: number;
  to: number;
  total: number;
}

/** Page affichée : une page au-delà de la dernière ramène sur la dernière (FR-2032). */
export function paginate(total: number, page: number, size: number): PageInfo {
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, Math.floor(page)), pages);
  const skip = (p - 1) * size;
  return {
    page: p,
    pages,
    size,
    skip,
    from: total === 0 ? 0 : skip + 1,
    to: Math.min(total, skip + size),
    total,
  };
}

/** Numéros affichés autour de la page courante : « 1 … 4 5 6 7 8 … 13 » (FR-2031). */
export function pageWindow(page: number, pages: number, around = 2): (number | "…")[] {
  const set = new Set<number>([1, pages]);
  for (let i = page - around; i <= page + around; i++) if (i >= 1 && i <= pages) set.add(i);
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const n of sorted) {
    if (n - prev > 1) out.push(n - prev === 2 ? prev + 1 : "…");
    out.push(n);
    prev = n;
  }
  return out;
}

/** Texte comparable sans casse ni accents (« Léa » ≈ « lea »). */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("fr").trim();
}

function asList(v: CellValue): readonly string[] {
  if (v === null) return [];
  return typeof v === "object" ? v : [String(v)];
}

function matches<R>(col: ColumnDef<R>, row: R, f: FilterValue): boolean {
  if (f.kind === "choice" && col.match) return col.match(row, f.values);
  const v = col.value ? col.value(row) : null;
  if (f.kind === "text") {
    const q = fold(f.text);
    return asList(v).some((s) => fold(s).includes(q));
  }
  if (f.kind === "choice") return asList(v).some((s) => f.values.includes(s));
  if (v === null || typeof v === "object") return false;
  if (f.kind === "range") {
    const n = Number(v);
    return (f.min === undefined || n >= f.min) && (f.max === undefined || n <= f.max);
  }
  const d = String(v).slice(0, 10);
  return (f.min === undefined || d >= f.min) && (f.max === undefined || d <= f.max);
}

const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });

/** Compare deux valeurs non vides : nombres entre eux, sinon texte (ordre français, nombres naturels). */
function compare(a: Exclude<SortValue, null>, b: Exclude<SortValue, null>): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

/** Ordre total sur les clés de départage : l'ordre français, puis l'ordre binaire si le français les confond. */
function tieCompare(a: string, b: string): number {
  return collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);
}

/** Filtre puis trie (sans découper) : ET entre colonnes, OU entre valeurs d'un choix (FR-2022), départage stable. */
export function filterAndSort<R, T extends R = R>(
  def: ListDef<R>,
  rows: readonly T[],
  state: ListState,
): T[] {
  const active = def.columns.filter((c) => state.filters[c.key]);
  const out = active.length
    ? rows.filter((r) => active.every((c) => matches(c, r, state.filters[c.key]!)))
    : [...rows];
  const col = def.columns.find((c) => c.key === state.sort.key);
  const get = col && typeof col.sort === "function" ? col.sort : undefined;
  const sign = state.sort.dir === "desc" ? -1 : 1;
  const tie = def.tieBreak;
  // les valeurs vides restent en fin de liste quel que soit le sens
  return out
    .map((r, i) => ({ r, i, k: get ? get(r) : null }))
    .sort((x, y) => {
      const byKey =
        x.k === null || y.k === null
          ? (x.k === null ? 1 : 0) - (y.k === null ? 1 : 0)
          : sign * compare(x.k, y.k);
      return byKey || (tie ? tieCompare(tie(x.r), tie(y.r)) : 0) || x.i - y.i;
    })
    .map((x) => x.r);
}

export interface Applied<R> {
  /** lignes de la page affichée */
  rows: R[];
  /** toutes les lignes filtrées et triées (export, recherche de sa ligne) */
  all: R[];
  page: PageInfo;
  /** nombre de lignes avant filtres (« 42 sur 318 ») */
  unfiltered: number;
}

/** Mode mémoire (plan § 1) : filtre, trie et découpe la page. */
export function applyList<R, T extends R = R>(
  def: ListDef<R>,
  rows: readonly T[],
  state: ListState,
): Applied<T> {
  const all = filterAndSort(def, rows, state);
  const page = paginate(all.length, state.page, state.size);
  return { rows: all.slice(page.skip, page.skip + page.size), all, page, unfiltered: rows.length };
}

/** Page où se trouve une ligne, ou null si les filtres l'excluent (FR-2071). */
export function pageOf<R>(all: readonly R[], size: number, predicate: (row: R) => boolean): number | null {
  const i = all.findIndex(predicate);
  return i < 0 ? null : Math.floor(i / size) + 1;
}
