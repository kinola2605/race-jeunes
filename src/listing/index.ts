import { applyList, type Applied } from "./apply";
import {
  activeFilters,
  buildHref,
  defaultFilters,
  firstDirOf,
  otherParams,
  paramNames,
  parseListState,
  patchState,
  stateParams,
  type Choices,
  type ListPatch,
} from "./params";
import type { ChoiceOption, ColumnDef, Dir, ListDef, ListState, RawParams } from "./types";

export * from "./types";
export {
  applyList,
  fold,
  pageOf,
  pageWindow,
  paginate,
  filterAndSort,
  type Applied,
  type PageInfo,
} from "./apply";
export {
  activeFilters,
  buildHref,
  choiceFilter,
  currentQuery,
  dateFilter,
  defaultFilters,
  parseListState,
  patchState,
  rangeFilter,
  safeReturnQuery,
  stateParams,
  textFilter,
  type Choices,
  type ListPatch,
} from "./params";

export interface OpenList<R> {
  def: ListDef<R>;
  state: ListState;
  base: string;
  /** ancre du résumé de la liste : la pagination y ramène et y place le focus (FR-2034) */
  anchor: string;
  choices: Choices;
  names: ReturnType<typeof paramNames>;
  /** adresse d'un état modifié (garde saison, vue, groupe et l'autre liste de la page) */
  href(patch: ListPatch, hash?: string): string;
  /** adresse de tri d'une colonne : 1er clic = ordre naturel, 2e clic = inverse (FR-2010) */
  sortHref(key: string): string;
  /** sens de tri d'une colonne si elle est triée */
  sortDir(key: string): Dir | undefined;
  /** adresse sans filtre (retour aux filtres par défaut, FR-2023) */
  clearHref: string;
  active: { key: string; label: string; text: string; href: string }[];
  /** champs cachés d'un formulaire de filtres : autres paramètres de la page, tri et taille de page */
  hidden: [string, string][];
  /** champs cachés du panneau mobile, qui porte lui-même le tri */
  hiddenNoSort: [string, string][];
  options(col: ColumnDef<R>): readonly ChoiceOption[];
  /** paramètres de cette liste seulement (export CSV filtré, FR-2051) */
  exportQuery(extra?: [string, string][]): string;
}

/** Ouvre une liste à partir des paramètres de la page. */
export function openList<R>(
  def: ListDef<R>,
  raw: RawParams,
  opts: { base: string; choices?: Choices; anchor?: string },
): OpenList<R> {
  const choices = opts.choices ?? {};
  const state = parseListState(def, raw, choices);
  const keep = otherParams(def, raw);
  const names = paramNames(def);
  const anchor = opts.anchor ?? `liste-${def.prefix ?? def.id}`;
  const hrefOf = (s: ListState, hash?: string) =>
    buildHref(opts.base, [...keep, ...stateParams(def, s)], hash);
  const own = stateParams(def, state);
  const sortSize = own.filter(([k]) => k === names.sort || k === names.size);
  return {
    def,
    state,
    base: opts.base,
    anchor,
    choices,
    names,
    href: (patch, hash) => hrefOf(patchState(state, patch), hash),
    sortHref(key) {
      const col = def.columns.find((c) => c.key === key)!;
      const dir: Dir =
        state.sort.key === key
          ? state.sort.dir === "asc"
            ? "desc"
            : "asc"
          : firstDirOf(col as ColumnDef<unknown>);
      return hrefOf(patchState(state, { sort: { key, dir } }), anchor);
    },
    sortDir: (key) => (state.sort.key === key ? state.sort.dir : undefined),
    clearHref: hrefOf({ ...state, filters: defaultFilters(def), page: 1 }, anchor),
    active: activeFilters(def, state, choices).map((a) => ({
      key: a.key,
      label: a.label,
      text: a.text,
      href: hrefOf(a.without, anchor),
    })),
    hidden: [...keep, ...sortSize],
    hiddenNoSort: [...keep, ...sortSize.filter(([k]) => k !== names.sort)],
    options: (col) => choices[col.key] ?? col.options ?? [],
    exportQuery(extra = []) {
      const p = new URLSearchParams([...extra, ...own.filter(([k]) => k !== names.page && k !== names.size)]);
      return p.toString();
    },
  };
}

/** Ouvre la liste et applique filtres, tri et pagination en mémoire (plan § 1). */
export function listInMemory<R, T extends R>(
  def: ListDef<R>,
  raw: RawParams,
  rows: readonly T[],
  opts: { base: string; choices?: Choices; anchor?: string },
): { list: OpenList<R> } & Applied<T> {
  const list = openList(def, raw, opts);
  return { list, ...applyList(def, rows, list.state) };
}

export function pageHref<R>(list: OpenList<R>, page: number): string {
  return list.href({ page }, list.anchor);
}

export function sizeHref<R>(list: OpenList<R>, size: number): string {
  return list.href({ size }, list.anchor);
}
