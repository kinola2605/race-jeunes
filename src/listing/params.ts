import {
  ALL,
  PAGE_SIZES,
  TEXT_MAX,
  type ChoiceOption,
  type ColumnDef,
  type Dir,
  type FilterValue,
  type ListDef,
  type ListState,
  type RawParams,
} from "./types";

/** Paramètres de message posés par les actions (?ok=, ?erreur=) : jamais conservés dans les liens de liste. */
const FLASH = new Set(["ok", "erreur"]);
const MAX_CHOICES = 30;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const INT = /^-?\d{1,9}$/;

/** Noms des paramètres d'une liste (FR-2001), préfixés quand la page affiche deux listes. */
export function paramNames(def: Pick<ListDef<unknown>, "prefix">) {
  const p = def.prefix ? `${def.prefix}.` : "";
  return {
    sort: `${p}tri`,
    page: `${p}page`,
    size: `${p}par`,
    filter: (key: string) => `${p}f.${key}`,
    prefix: `${p}f.`,
  };
}

function all(raw: RawParams, name: string): string[] {
  const v = raw[name];
  if (v === undefined) return [];
  return (typeof v === "string" ? [v] : [...v]).map((s) => s.trim()).filter((s) => s !== "");
}

const first = (raw: RawParams, name: string): string | undefined => all(raw, name)[0];

/** Sens du premier clic sur une colonne (FR-2010). */
export function firstDirOf(col: ColumnDef<unknown>): Dir {
  return col.firstDir ?? (col.filter === "text" || col.filter === "choice" ? "asc" : "desc");
}

function parseInt10(v: string | undefined): number | undefined {
  return v !== undefined && INT.test(v) ? Number(v) : undefined;
}

function parseDate(v: string | undefined): string | undefined {
  if (v === undefined || !DATE.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : undefined;
}

/** Options connues d'un filtre choix : options fixes de la colonne, ou options variables passées à l'ouverture. */
export type Choices = Readonly<Record<string, readonly ChoiceOption[]>>;

function optionsOf(col: ColumnDef<unknown>, choices: Choices): readonly ChoiceOption[] | undefined {
  return choices[col.key] ?? col.options;
}

/**
 * Lit l'état d'une liste dans l'adresse. Tout ce qui est inconnu ou invalide est ignoré sans erreur (FR-2001, § 6).
 * Les anciens paramètres (alias) alimentent les mêmes filtres (FR-2000).
 */
export function parseListState<R>(def: ListDef<R>, raw: RawParams, choices: Choices = {}): ListState {
  const n = paramNames(def);
  const cols = def.columns as readonly ColumnDef<unknown>[];

  // tri : clé de colonne triable, « - » devant pour l'ordre décroissant
  let sort = def.defaultSort;
  const rawSort = first(raw, n.sort);
  if (rawSort) {
    const desc = rawSort.startsWith("-");
    const key = desc ? rawSort.slice(1) : rawSort;
    if (cols.some((c) => c.key === key && c.sort)) sort = { key, dir: desc ? "desc" : "asc" };
  }

  const filters: Record<string, FilterValue> = {};
  for (const col of cols) {
    if (!col.filter) continue;
    const name = n.filter(col.key);
    if (col.filter === "text") {
      const text = all(raw, name)[0] ?? aliasValues(def, raw, col.key)[0];
      if (text) filters[col.key] = { kind: "text", text: text.slice(0, TEXT_MAX) };
    } else if (col.filter === "choice") {
      const raw2 = [...all(raw, name), ...aliasValues(def, raw, col.key)].map((v) => v.slice(0, TEXT_MAX));
      // « * » (tous) n'a d'effet que seul : le formulaire l'envoie toujours à côté des cases cochées
      const given = raw2.filter((v) => v !== ALL);
      const known = optionsOf(col, choices);
      const values = [...new Set(given)]
        .filter((v) => !known || known.some((o) => o.value === v))
        .slice(0, MAX_CHOICES);
      if (values.length > 0) filters[col.key] = { kind: "choice", values };
      else if (raw2.length === 0 && col.defaultChoice?.length)
        filters[col.key] = { kind: "choice", values: col.defaultChoice };
    } else {
      const parse = col.filter === "range" ? parseInt10 : parseDate;
      let min = parse(first(raw, `${name}.min`));
      let max = parse(first(raw, `${name}.max`));
      if (min === undefined && max === undefined) continue;
      // FR-2025 : une plage inversée est corrigée en échangeant les bornes
      if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
      filters[col.key] =
        col.filter === "range"
          ? { kind: "range", min: min as number | undefined, max: max as number | undefined }
          : { kind: "dateRange", min: min as string | undefined, max: max as string | undefined };
    }
  }

  const sizes = def.sizes ?? PAGE_SIZES;
  const askedSize = parseInt10(first(raw, n.size));
  const size = askedSize !== undefined && sizes.includes(askedSize) ? askedSize : sizes[0]!;
  const askedPage = parseInt10(first(raw, n.page));
  const page = askedPage !== undefined && askedPage >= 1 ? askedPage : 1;
  return { sort, filters, page, size };
}

function aliasValues<R>(def: ListDef<R>, raw: RawParams, column: string): string[] {
  const out: string[] = [];
  for (const a of def.aliases ?? []) {
    if (a.column !== column) continue;
    for (const v of all(raw, a.param)) {
      const mapped = a.map ? a.map(v) : v;
      if (mapped !== undefined) out.push(mapped);
    }
  }
  return out;
}

const sameChoice = (a: readonly string[], b: readonly string[] | undefined) =>
  !!b && a.length === b.length && a.every((v) => b.includes(v));

/** Paramètres d'adresse d'un état de liste, sans les valeurs par défaut (URL nue pour l'état par défaut). */
export function stateParams<R>(def: ListDef<R>, state: ListState): [string, string][] {
  const n = paramNames(def);
  const out: [string, string][] = [];
  if (state.sort.key !== def.defaultSort.key || state.sort.dir !== def.defaultSort.dir)
    out.push([n.sort, `${state.sort.dir === "desc" ? "-" : ""}${state.sort.key}`]);
  for (const col of def.columns as readonly ColumnDef<unknown>[]) {
    const f = state.filters[col.key];
    const name = n.filter(col.key);
    if (!f) {
      if (col.defaultChoice?.length) out.push([name, ALL]);
      continue;
    }
    if (f.kind === "text") out.push([name, f.text]);
    else if (f.kind === "choice") {
      if (!sameChoice(f.values, col.defaultChoice)) for (const v of f.values) out.push([name, v]);
    } else {
      if (f.min !== undefined) out.push([`${name}.min`, String(f.min)]);
      if (f.max !== undefined) out.push([`${name}.max`, String(f.max)]);
    }
  }
  if (state.page > 1) out.push([n.page, String(state.page)]);
  if (state.size !== (def.sizes ?? PAGE_SIZES)[0]) out.push([n.size, String(state.size)]);
  return out;
}

/** Tous les noms de paramètres qui appartiennent à une liste (les siens et ses alias). */
function ownsParam<R>(def: ListDef<R>, name: string): boolean {
  const n = paramNames(def);
  return (
    name === n.sort ||
    name === n.page ||
    name === n.size ||
    name.startsWith(n.prefix) ||
    (def.aliases ?? []).some((a) => a.param === name)
  );
}

/** Paramètres de la page qui n'appartiennent pas à la liste (saison, vue, groupe, autre liste), sans les messages. */
export function otherParams<R>(def: ListDef<R>, raw: RawParams): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || FLASH.has(k) || ownsParam(def, k)) continue;
    for (const s of typeof v === "string" ? [v] : v) out.push([k, s]);
  }
  return out;
}

export interface ListPatch {
  sort?: { key: string; dir: Dir };
  /** undefined retire le filtre de la colonne */
  filters?: Readonly<Record<string, FilterValue | undefined>>;
  clearFilters?: boolean;
  page?: number;
  size?: number;
}

/** Applique une modification ; changer le tri, un filtre ou la taille ramène en page 1 (FR-2013). */
export function patchState(state: ListState, patch: ListPatch): ListState {
  const filters: Record<string, FilterValue> = patch.clearFilters ? {} : { ...state.filters };
  for (const [k, v] of Object.entries(patch.filters ?? {})) {
    if (v) filters[k] = v;
    else delete filters[k];
  }
  const reset =
    patch.sort !== undefined || patch.filters !== undefined || patch.clearFilters || patch.size !== undefined;
  return {
    sort: patch.sort ?? state.sort,
    filters,
    size: patch.size ?? state.size,
    page: patch.page ?? (reset ? 1 : state.page),
  };
}

export function buildHref(base: string, params: readonly [string, string][], hash?: string): string {
  const qs = new URLSearchParams(params as [string, string][]).toString();
  return `${base}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
}

export interface ActiveFilter {
  key: string;
  label: string;
  text: string;
  /** état sans ce filtre */
  without: ListState;
}

const fr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function describe(f: FilterValue, options: readonly ChoiceOption[] | undefined): string {
  if (f.kind === "text") return `contient « ${f.text} »`;
  if (f.kind === "choice")
    return f.values.map((v) => options?.find((o) => o.value === v)?.label ?? v).join(" ou ");
  const show =
    f.kind === "dateRange" ? (v: string | number) => fr(String(v)) : (v: string | number) => String(v);
  if (f.min !== undefined && f.max !== undefined)
    return f.min === f.max
      ? show(f.min)
      : `${f.kind === "dateRange" ? "du" : "de"} ${show(f.min)} ${f.kind === "dateRange" ? "au" : "à"} ${show(f.max)}`;
  if (f.min !== undefined) return f.kind === "dateRange" ? `depuis le ${show(f.min)}` : `≥ ${show(f.min)}`;
  return f.kind === "dateRange" ? `jusqu'au ${show(f.max!)}` : `≤ ${show(f.max!)}`;
}

/** Filtres de l'état par défaut (ex. statut « Actif » des joueurs). */
export function defaultFilters<R>(def: ListDef<R>): Record<string, FilterValue> {
  const out: Record<string, FilterValue> = {};
  for (const col of def.columns)
    if (col.defaultChoice?.length) out[col.key] = { kind: "choice", values: col.defaultChoice };
  return out;
}

/** Filtres actifs hors valeurs par défaut, pour les puces supprimables du résumé (FR-2023). */
export function activeFilters<R>(def: ListDef<R>, state: ListState, choices: Choices = {}): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  for (const col of def.columns as readonly ColumnDef<unknown>[]) {
    const f = state.filters[col.key];
    if (!f || (f.kind === "choice" && sameChoice(f.values, col.defaultChoice))) continue;
    out.push({
      key: col.key,
      label: col.label,
      text: describe(f, optionsOf(col, choices)),
      without: patchState(state, { filters: { [col.key]: undefined } }),
    });
  }
  return out;
}

/** Valeur d'un filtre texte, pour les services en base. */
export function textFilter(state: ListState, key: string): string | undefined {
  const f = state.filters[key];
  return f?.kind === "text" ? f.text : undefined;
}

export function choiceFilter(state: ListState, key: string): readonly string[] | undefined {
  const f = state.filters[key];
  return f?.kind === "choice" ? f.values : undefined;
}

export function rangeFilter(state: ListState, key: string): { min?: number; max?: number } | undefined {
  const f = state.filters[key];
  return f?.kind === "range" ? { min: f.min, max: f.max } : undefined;
}

export function dateFilter(state: ListState, key: string): { min?: string; max?: string } | undefined {
  const f = state.filters[key];
  return f?.kind === "dateRange" ? { min: f.min, max: f.max } : undefined;
}

/**
 * Chaîne de requête de retour après une action de liste (FR-2050) : seulement des paramètres, jamais une adresse.
 * Renvoie « ?… » ou une chaîne vide.
 */
export function safeReturnQuery(value: string): string {
  if (!value.startsWith("?") || value.length > 2000) return "";
  const p = new URLSearchParams(value.slice(1));
  for (const k of FLASH) p.delete(k);
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}

/** Chaîne de requête courante d'une page (sans les messages), pour le champ `retour` des formulaires. */
export function currentQuery(raw: RawParams): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || FLASH.has(k)) continue;
    for (const s of typeof v === "string" ? [v] : v) p.append(k, s);
  }
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}
