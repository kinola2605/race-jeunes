/**
 * Spec 020, FR-2060 à FR-2067 — définition de chaque liste de l'application. Les types de lignes sont
 * structurels : chaque écran passe ses propres objets, pourvu qu'ils portent ces champs.
 */
import { MATCH_TYPES, MATCH_TYPE_LABEL, isRanking, rungOf, seriesOf } from "@/scoring";
import { ALL, type ChoiceOption, type ColumnDef, type ListDef } from "./types";

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
/** échelon FFT (meilleur = plus grand), pour trier par classement dans l'ordre de l'échelle */
const rung = (r: string | null) => (isRanking(r) ? rungOf(r) : null);
const series = (r: string | null) => (isRanking(r) ? seriesOf(r) : null);
/** clé de départage « du plus récent au plus ancien » sous forme de texte croissant */
const newestFirst = (d: Date) => String(9e15 - d.getTime()).padStart(16, "0");

export const SERIES_OPTIONS: readonly ChoiceOption[] = [
  { value: "15+", label: "15/x et mieux" },
  { value: "30", label: "30/x" },
  { value: "40-NC", label: "40 et NC" },
];
export const YES_NO: readonly ChoiceOption[] = [
  { value: "oui", label: "Oui" },
  { value: "non", label: "Non" },
];

function rankingColumn<R>(get: (r: R) => string | null, label = "Classement"): ColumnDef<R> {
  return {
    key: "classement",
    label,
    sort: (r) => rung(get(r)),
    firstDir: "desc",
    filter: "choice",
    options: SERIES_OPTIONS,
    value: (r) => series(get(r)),
  };
}

// ---------------------------------------------------------------- classement (FR-2060, FR-2070)

export interface StandingListRow {
  playerId: string;
  pseudo: string;
  shownRank: number;
  startingRanking: string;
  tags: readonly string[];
  matches: number;
  wins: number;
  losses: number;
  perfs: number;
  bonus: number;
  points: number;
}

export const standingsList: ListDef<StandingListRow> = {
  id: "classement",
  noun: ["joueur", "joueurs"],
  columns: [
    { key: "rang", label: "Rang", sort: (r) => r.shownRank, firstDir: "asc" },
    { key: "pseudo", label: "Pseudo", sort: (r) => r.pseudo, filter: "text", value: (r) => r.pseudo },
    rankingColumn((r) => r.startingRanking),
    { key: "etiquettes", label: "Étiquettes", filter: "choice", value: (r) => r.tags },
    { key: "matchs", label: "Matchs", sort: (r) => r.matches, filter: "range", value: (r) => r.matches },
    { key: "v", label: "V", sort: (r) => r.wins },
    { key: "d", label: "D", sort: (r) => r.losses },
    { key: "perfs", label: "Perfs", sort: (r) => r.perfs },
    { key: "bonus", label: "Bonus", sort: (r) => r.bonus },
    { key: "points", label: "Points", sort: (r) => r.points, filter: "range", value: (r) => r.points },
  ],
  defaultSort: { key: "rang", dir: "asc" },
  tieBreak: (r) => `${r.pseudo}\u0000${r.playerId}`,
  aliases: [
    { param: "tag", column: "etiquettes" },
    { param: "serie", column: "classement" },
  ],
};

// ---------------------------------------------------------------- joueurs (FR-2061)

export interface AccountListRow {
  id: string;
  pseudo: string;
  ranking: string | null;
  tags: readonly string[];
  disabled: boolean;
  temporary: boolean;
  seasons: number;
}

export const ACCOUNT_STATUS: readonly ChoiceOption[] = [
  { value: "active", label: "Actif" },
  { value: "temporary", label: "Mdp temporaire" },
  { value: "disabled", label: "Désactivé" },
];

export const accountsList: ListDef<AccountListRow> = {
  id: "joueurs",
  noun: ["joueur", "joueurs"],
  columns: [
    { key: "pseudo", label: "Pseudo", sort: (r) => r.pseudo, filter: "text", value: (r) => r.pseudo },
    rankingColumn((r) => r.ranking),
    { key: "etiquettes", label: "Étiquettes", filter: "choice", value: (r) => r.tags },
    {
      key: "statut",
      label: "Statut",
      sort: (r) => (r.disabled ? 2 : r.temporary ? 1 : 0),
      firstDir: "asc",
      filter: "choice",
      options: ACCOUNT_STATUS,
      defaultChoice: ["active"],
      // « Actif » inclut les comptes au mot de passe temporaire, comme le compteur de la puce
      match: (r, values) =>
        (values.includes("active") && !r.disabled) ||
        (values.includes("temporary") && !r.disabled && r.temporary) ||
        (values.includes("disabled") && r.disabled),
    },
    { key: "saisons", label: "Saisons", sort: (r) => r.seasons, filter: "range", value: (r) => r.seasons },
  ],
  defaultSort: { key: "pseudo", dir: "asc" },
  tieBreak: (r) => r.id,
  aliases: [
    { param: "q", column: "pseudo" },
    { param: "tag", column: "etiquettes" },
    {
      param: "filtre",
      column: "statut",
      map: (v) => (v === "all" ? ALL : ["active", "temporary", "disabled"].includes(v) ? v : undefined),
    },
  ],
};

// ---------------------------------------------------------------- journal (FR-2062, en base)

export const AUDIT_TYPES = [
  "Compte",
  "Saison",
  "Barème",
  "Engagement",
  "Groupe",
  "Match",
  "Import",
  "Sécurité",
  "Export",
  "Apparence",
  "Règlement",
  "Mode joueur",
] as const;

export const auditList: ListDef<unknown> = {
  id: "journal",
  noun: ["entrée", "entrées"],
  columns: [
    { key: "date", label: "Date", sort: true, filter: "dateRange" },
    { key: "auteur", label: "Auteur", sort: true, filter: "text" },
    {
      key: "type",
      label: "Type",
      sort: true,
      filter: "choice",
      options: AUDIT_TYPES.map((t) => ({ value: t, label: t })),
    },
    { key: "action", label: "Action", filter: "text" },
    { key: "cible", label: "Cible", filter: "text" },
    // le détail technique (JSON) n'est pas filtrable : Action et Cible couvrent la recherche (plan § 6)
    { key: "detail", label: "Détail" },
  ],
  defaultSort: { key: "date", dir: "desc" },
  aliases: [
    { param: "type", column: "type" },
    { param: "q", column: "cible" },
  ],
};

// ---------------------------------------------------------------- matchs de l'admin (FR-2063, FR-2064)

export interface MatchListRow {
  id: string;
  playedOn: Date;
  createdAt: Date;
  kind: string;
  /** spec 027 : compétition, match libre ou entraînement */
  type: string;
  status: string;
  tournament: string | null;
  season: { slug: string; title: string };
  playerA: { pseudo: string };
  playerB: { pseudo: string } | null;
  externalLabel: string | null;
}

export const MATCH_KINDS: readonly ChoiceOption[] = [
  { value: "NORMAL", label: "Normal" },
  { value: "RETIREMENT", label: "Abandon" },
  { value: "WALKOVER", label: "Forfait" },
];
/** Spec 027, FR-2708 : filtre « Type de match » (le filtre « Déroulé » garde la clé historique `type`). */
export const MATCH_TYPE_OPTIONS: readonly ChoiceOption[] = MATCH_TYPES.map((t) => ({ value: t, label: MATCH_TYPE_LABEL[t] }));
/** Spec 024, FR-2404 : qui a validé le match. */
export const VALIDATED_BY: readonly ChoiceOption[] = [
  { value: "auto", label: "Validé automatiquement" },
  { value: "admin", label: "Validé par l'admin" },
];
export const CLOSED_STATUSES: readonly ChoiceOption[] = [
  { value: "REFUSED", label: "Refusé" },
  { value: "CANCELLED", label: "Annulé" },
];

const players = (r: MatchListRow) =>
  [r.playerA.pseudo, r.playerB?.pseudo ?? r.externalLabel].filter((p): p is string => !!p);

/** File de validation, en mémoire : les doublons se calculent sur toute la file. */
export const pendingList: ListDef<MatchListRow & { duplicate: boolean; days: number }> = {
  id: "attente",
  noun: ["match", "matchs"],
  columns: [
    {
      key: "date",
      label: "Date du match",
      sort: (r) => iso(r.playedOn),
      firstDir: "asc",
      filter: "dateRange",
      value: (r) => iso(r.playedOn),
    },
    { key: "depuis", label: "Déclaré depuis", sort: (r) => r.days },
    {
      key: "saison",
      label: "Saison",
      sort: (r) => r.season.title,
      filter: "choice",
      value: (r) => r.season.slug,
    },
    { key: "joueur", label: "Joueur", filter: "text", value: players },
    { key: "tournoi", label: "Tournoi", filter: "text", value: (r) => r.tournament },
    { key: "nature", label: "Type de match", filter: "choice", options: MATCH_TYPE_OPTIONS, value: (r) => r.type },
    {
      key: "doublon",
      label: "Doublon probable",
      filter: "choice",
      options: YES_NO,
      value: (r) => (r.duplicate ? "oui" : "non"),
    },
  ],
  defaultSort: { key: "date", dir: "asc" },
  tieBreak: (r) => `${r.createdAt.toISOString()}\u0000${r.id}`,
};

/** Vues « Validés » et « Refusés / annulés », en base. */
export const closedMatchesList: ListDef<unknown> = {
  id: "clos",
  noun: ["match", "matchs"],
  columns: [
    { key: "date", label: "Date du match", sort: true, filter: "dateRange" },
    { key: "saison", label: "Saison", sort: true, filter: "choice", firstDir: "asc" },
    { key: "joueur", label: "Joueur", filter: "text" },
    { key: "tournoi", label: "Tournoi", filter: "text" },
    { key: "nature", label: "Type de match", filter: "choice", options: MATCH_TYPE_OPTIONS },
    { key: "type", label: "Déroulé", filter: "choice", options: MATCH_KINDS },
    { key: "statut", label: "Statut", filter: "choice", options: CLOSED_STATUSES },
    { key: "validation", label: "Validation", filter: "choice", options: VALIDATED_BY },
  ],
  defaultSort: { key: "date", dir: "desc" },
};

// ---------------------------------------------------------------- mes matchs (FR-2065)

export interface MyMatchListRow {
  m: { id: string; playedOn: Date; createdAt: Date; status: string; type: string };
  v: { opponent: string; won: boolean; entry: { points: number; isPerf: boolean } | null };
}

export const RESULTS: readonly ChoiceOption[] = [
  { value: "victoire", label: "Victoire" },
  { value: "defaite", label: "Défaite" },
  { value: "attente", label: "En attente" },
];

const resultOf = (r: MyMatchListRow) =>
  r.m.status === "PENDING"
    ? "attente"
    : r.m.status === "VALIDATED"
      ? r.v.won
        ? "victoire"
        : "defaite"
      : null;

export const myMatchesList: ListDef<MyMatchListRow> = {
  id: "matchs",
  noun: ["match", "matchs"],
  columns: [
    {
      key: "date",
      label: "Date",
      sort: (r) => iso(r.m.playedOn),
      filter: "dateRange",
      value: (r) => iso(r.m.playedOn),
    },
    {
      key: "adversaire",
      label: "Adversaire",
      sort: (r) => r.v.opponent,
      filter: "text",
      value: (r) => r.v.opponent,
    },
    { key: "resultat", label: "Résultat", filter: "choice", options: RESULTS, value: resultOf },
    { key: "nature", label: "Type de match", filter: "choice", options: MATCH_TYPE_OPTIONS, value: (r) => r.m.type },
    { key: "points", label: "Points", sort: (r) => (r.v.entry ? r.v.entry.points : null) },
    {
      key: "perf",
      label: "Perf",
      filter: "choice",
      options: YES_NO,
      value: (r) => (r.v.entry?.isPerf ? "oui" : "non"),
    },
  ],
  defaultSort: { key: "date", dir: "desc" },
  tieBreak: (r) => `${newestFirst(r.m.createdAt)}\u0000${r.m.id}`,
  aliases: [
    {
      param: "filtre",
      column: "resultat",
      map: (v) => ({ victoires: "victoire", defaites: "defaite", attente: "attente" })[v],
    },
  ],
};

// ---------------------------------------------------------------- engagements (FR-2066)

export interface EnrollListRow {
  id: string;
  pseudo: string;
  ranking: string | null;
  tags: readonly string[];
  /** engagés seulement */
  groupKey?: string;
  matches?: number;
}

function enrollColumns(withEnrolled: boolean): ColumnDef<EnrollListRow>[] {
  const cols: ColumnDef<EnrollListRow>[] = [
    { key: "pseudo", label: "Pseudo", sort: (r) => r.pseudo, filter: "text", value: (r) => r.pseudo },
    rankingColumn((r) => r.ranking),
    { key: "etiquettes", label: "Étiquettes", filter: "choice", value: (r) => r.tags },
  ];
  if (withEnrolled) {
    cols.push({ key: "groupe", label: "Groupe", filter: "choice", value: (r) => r.groupKey ?? null });
    cols.push({
      key: "matchs",
      label: "Matchs joués",
      sort: (r) => r.matches ?? 0,
      filter: "range",
      value: (r) => r.matches ?? 0,
    });
  }
  return cols;
}

export const toEnrollList: ListDef<EnrollListRow> = {
  id: "a-engager",
  prefix: "a",
  noun: ["joueur", "joueurs"],
  columns: enrollColumns(false),
  defaultSort: { key: "pseudo", dir: "asc" },
  tieBreak: (r) => r.id,
};

export const enrolledList: ListDef<EnrollListRow> = {
  id: "engages",
  prefix: "e",
  noun: ["engagé", "engagés"],
  columns: enrollColumns(true),
  defaultSort: { key: "pseudo", dir: "asc" },
  tieBreak: (r) => r.id,
  aliases: [{ param: "groupe", column: "groupe" }],
};

/** Spec 023, FR-2321 : liste des engagés dont la colonne « Groupe » porte le mot de la saison (« Catégorie »). */
export function enrolledListFor(groupColumnLabel: string): ListDef<EnrollListRow> {
  if (groupColumnLabel === "Groupe") return enrolledList;
  return { ...enrolledList, columns: enrolledList.columns.map((c) => (c.key === "groupe" ? { ...c, label: groupColumnLabel } : c)) };
}

// ---------------------------------------------------------------- saisons de l'admin (FR-2067)

export interface SeasonListRow {
  id: string;
  title: string;
  status: string;
  startsOn: Date | null;
  createdAt: Date;
  enrolled: number;
  validated: number;
}

export const SEASON_STATUSES: readonly ChoiceOption[] = [
  { value: "OPEN", label: "En cours" },
  { value: "DRAFT", label: "Brouillon" },
  { value: "CLOSED", label: "Clôturée" },
  { value: "ARCHIVED", label: "Archivée" },
];

export const seasonsList: ListDef<SeasonListRow> = {
  id: "saisons",
  noun: ["saison", "saisons"],
  columns: [
    { key: "titre", label: "Titre", sort: (r) => r.title, filter: "text", value: (r) => r.title },
    // ordre par défaut de l'écran (spec 011) : en cours, brouillons, terminées
    {
      key: "statut",
      label: "Statut",
      sort: (r) => ["OPEN", "DRAFT", "CLOSED", "ARCHIVED"].indexOf(r.status),
      firstDir: "asc",
      filter: "choice",
      options: SEASON_STATUSES,
      value: (r) => r.status,
    },
    { key: "debut", label: "Début", sort: (r) => iso(r.startsOn) },
    { key: "engages", label: "Engagés", sort: (r) => r.enrolled },
    { key: "matchs", label: "Matchs validés", sort: (r) => r.validated },
  ],
  defaultSort: { key: "statut", dir: "asc" },
  tieBreak: (r) => `${newestFirst(r.createdAt)}\u0000${r.id}`,
};
