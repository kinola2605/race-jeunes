// Spec 019 — groupes de joueurs dans une saison. Bibliothèque pure : aucune dépendance à la base ni au framework.

import { rankStandings, type Standing } from "@/scoring";

export const GROUP_NAME_MIN = 2;
export const GROUP_NAME_MAX = 40;
export const MAX_GROUPS = 20;

/** Clés des puces du classement qui ne sont pas un groupe (FR-1920). */
export const NO_GROUP_TAB = "sans";
export const GENERAL_TAB = "general";
/** Classement des équipes : total des points des membres de chaque groupe (FR-1940). */
export const TEAMS_TAB = "equipes";

export type GroupVisibility = "ALL" | "OWN";

export interface GroupRef {
  id: string;
  name: string;
  /** spec 021 : clé de palette, null ou absent = sans couleur */
  color?: string | null;
}

export interface GroupTab {
  key: string;
  label: string;
  /** spec 021 : couleur du groupe (puces de groupe seulement) */
  color?: string | null;
}

/** Nom affiché : espaces de début et de fin retirés, espaces multiples réduits. */
export function cleanGroupName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Clé d'unicité dans la saison : casse, accents et espaces multiples ignorés (FR-1900). */
export function groupNameKey(name: string): string {
  return cleanGroupName(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Message d'erreur, ou null si le nom est valable. */
export function validateGroupName(name: string): string | null {
  const n = cleanGroupName(name).length;
  return n < GROUP_NAME_MIN || n > GROUP_NAME_MAX ? `Nom de groupe : ${GROUP_NAME_MIN} à ${GROUP_NAME_MAX} caractères.` : null;
}

/** FR-1904 : liste saisie à la création d'une saison. Les lignes vides sont ignorées, l'ordre est conservé. */
export function parseGroupNames(raw: readonly string[]): { ok: true; names: string[] } | { ok: false; error: string } {
  const names = raw.map(cleanGroupName).filter((n) => n.length > 0);
  if (names.length > MAX_GROUPS) return { ok: false, error: `${MAX_GROUPS} groupes au plus par saison.` };
  const seen = new Set<string>();
  for (const n of names) {
    const err = validateGroupName(n);
    if (err) return { ok: false, error: `« ${n} » : ${err.charAt(0).toLowerCase()}${err.slice(1)}` };
    const key = groupNameKey(n);
    if (seen.has(key)) return { ok: false, error: `Le groupe « ${n} » est saisi deux fois.` };
    seen.add(key);
  }
  return { ok: true, names };
}

/**
 * FR-1921 : rang de chaque joueur à l'intérieur de son groupe (null = sans groupe), avec le même départage que le
 * classement général (FR-120). Renvoie playerId → rang.
 */
export function groupRanks<T extends Standing>(rows: readonly T[], groupOf: (row: T) => string | null): Map<string, number> {
  const parts = new Map<string | null, T[]>();
  for (const r of rows) {
    const g = groupOf(r);
    const list = parts.get(g) ?? [];
    list.push(r);
    parts.set(g, list);
  }
  const ranks = new Map<string, number>();
  for (const list of parts.values()) {
    // l'ordre d'entrée (classement général) départage l'affichage des ex æquo
    const order = new Map(list.map((r, i) => [r.playerId, String(i).padStart(6, "0")]));
    for (const r of rankStandings(list, (id) => order.get(id) ?? id)) ranks.set(r.playerId, r.rank);
  }
  return ranks;
}

/**
 * FR-1920, FR-1924 : puces de groupe proposées. `ownGroupId` vaut undefined si le visiteur n'est pas engagé,
 * null s'il est engagé sans groupe. Une saison sans groupe n'a aucune puce.
 */
export function tabsFor(opts: {
  groups: readonly GroupRef[];
  counts: ReadonlyMap<string | null, number>;
  visibility: GroupVisibility;
  admin: boolean;
  ownGroupId: string | null | undefined;
  /** spec 023, FR-2321 : « Sans catégorie » au lieu de « Sans groupe » */
  noneLabel?: string;
}): GroupTab[] {
  const { groups, counts, visibility, admin, ownGroupId } = opts;
  if (groups.length === 0) return [];
  const ungrouped: GroupTab = { key: NO_GROUP_TAB, label: opts.noneLabel ?? "Sans groupe" };
  const general: GroupTab = { key: GENERAL_TAB, label: "Général" };
  const teams: GroupTab = { key: TEAMS_TAB, label: "Équipes" };
  if (admin) return [...groups.map((g) => ({ key: g.id, label: g.name, color: g.color ?? null })), ...((counts.get(null) ?? 0) > 0 ? [ungrouped] : []), general, teams];
  if (visibility === "OWN") {
    if (ownGroupId === undefined) return [];
    const own = groups.find((g) => g.id === ownGroupId);
    return [own ? { key: own.id, label: own.name, color: own.color ?? null } : ungrouped];
  }
  return [
    ...groups.filter((g) => (counts.get(g.id) ?? 0) > 0 || g.id === ownGroupId).map((g) => ({ key: g.id, label: g.name, color: g.color ?? null })),
    ...((counts.get(null) ?? 0) > 0 ? [ungrouped] : []),
    general,
    teams,
  ];
}

/** FR-1922 : puce affichée — celle demandée si elle est permise, sinon celle du joueur, sinon la première. */
export function pickTab(tabs: readonly GroupTab[], requested: string | undefined, ownGroupId: string | null | undefined): string | null {
  if (tabs.length === 0) return null;
  const has = (k: string) => tabs.some((t) => t.key === k);
  if (requested && has(requested)) return requested;
  if (ownGroupId !== undefined) {
    const own = ownGroupId ?? NO_GROUP_TAB;
    if (has(own)) return own;
  }
  return tabs[0]?.key ?? null;
}

/**
 * Complément du rang (« 3e du groupe Vert », « 14e au général »). Spec 023, FR-2321 : `words` donne la tournure de
 * la saison (« 3e de la catégorie U12 »).
 */
export function rankLabel(tab: string, groups: readonly GroupRef[], words: { of: string; none: string } = { of: "du groupe", none: "sans groupe" }): string {
  if (tab === GENERAL_TAB) return "au général";
  if (tab === TEAMS_TAB) return "";
  if (tab === NO_GROUP_TAB) return words.none;
  const g = groups.find((x) => x.id === tab);
  return g ? `${words.of} ${g.name}` : "";
}

export interface TeamStanding {
  groupId: string;
  name: string;
  /** spec 021 */
  color: string | null;
  /** engagés actuellement dans le groupe */
  members: number;
  points: number;
  matches: number;
  wins: number;
  perfs: number;
  rank: number;
}

/**
 * FR-1940 : classement des équipes d'une saison. Le total d'un groupe est la somme des points de ses membres
 * actuels (un joueur déplacé apporte tout son total à son nouveau groupe, FR-1915) ; les engagés sans groupe ne
 * comptent pour aucune équipe. Ordre : total décroissant ; à total égal, même rang, affichage dans l'ordre des
 * groupes.
 */
export function teamStandings(rows: readonly (Standing & { groupId: string | null })[], groups: readonly GroupRef[]): TeamStanding[] {
  const teams = groups.map((g, order) => {
    const members = rows.filter((r) => r.groupId === g.id);
    const sum = (f: (r: Standing) => number) => members.reduce((n, r) => n + f(r), 0);
    return { order, groupId: g.id, name: g.name, color: g.color ?? null, members: members.length, points: sum((r) => r.points), matches: sum((r) => r.matches), wins: sum((r) => r.wins), perfs: sum((r) => r.perfs), rank: 0 };
  });
  teams.sort((a, b) => b.points - a.points || a.order - b.order);
  const ranked: TeamStanding[] = [];
  for (const [i, t] of teams.entries()) {
    const prev = ranked[i - 1];
    ranked.push({ groupId: t.groupId, name: t.name, color: t.color, members: t.members, points: t.points, matches: t.matches, wins: t.wins, perfs: t.perfs, rank: prev && prev.points === t.points ? prev.rank : i + 1 });
  }
  return ranked;
}
