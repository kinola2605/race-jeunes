import { describe, expect, it } from "vitest";
import { filterAndSort } from "./apply";
import { parseListState } from "./params";
import {
  accountsList,
  closedMatchesList,
  enrolledList,
  enrolledListFor,
  myMatchesList,
  pendingList,
  seasonsList,
  standingsList,
  toEnrollList,
  type AccountListRow,
  type EnrollListRow,
  type MatchListRow,
  type MyMatchListRow,
  type SeasonListRow,
  type StandingListRow,
} from "./lists";
import type { ListDef } from "./types";

const sorted = <R>(
  def: ListDef<R>,
  rows: R[],
  raw: Record<string, string | string[]>,
  key: (r: R) => string,
) => filterAndSort(def, rows, parseListState(def, raw)).map(key);

describe("classement — FR-2060, FR-2070", () => {
  const row = (
    playerId: string,
    shownRank: number,
    startingRanking: string,
    matches: number,
    points: number,
    tags: string[] = [],
  ): StandingListRow => ({
    playerId,
    pseudo: playerId,
    shownRank,
    startingRanking,
    tags,
    matches,
    wins: matches - 1,
    losses: 1,
    perfs: 0,
    bonus: 0,
    points,
  });
  const rows = [
    row("a", 1, "30/2", 4, 90, ["Mini"]),
    row("b", 2, "15/1", 9, 60),
    row("c", 2, "NC", 2, 60),
    row("d", 4, "40", 6, 10, ["Mini"]),
  ];
  const ids = (raw: Record<string, string | string[]>) =>
    sorted(standingsList, rows, raw, (r) => `${r.playerId}${r.shownRank}`);

  it("garde le rang de la saison, sans renuméroter, quel que soit le tri ou le filtre", () => {
    expect(ids({})).toEqual(["a1", "b2", "c2", "d4"]);
    expect(ids({ tri: "-matchs" })).toEqual(["b2", "d4", "a1", "c2"]);
    expect(ids({ tag: "Mini" })).toEqual(["a1", "d4"]);
  });

  it("trie par classement dans l'ordre de l'échelle FFT, du meilleur au moins bon", () => {
    expect(ids({ tri: "-classement" })).toEqual(["b2", "a1", "d4", "c2"]);
    expect(ids({ tri: "classement" })).toEqual(["c2", "d4", "a1", "b2"]);
  });

  it("filtre par série avec l'ancien paramètre serie=", () => {
    expect(ids({ serie: "40-NC" })).toEqual(["c2", "d4"]);
    expect(ids({ "f.classement": ["15+", "30"] })).toEqual(["a1", "b2"]);
  });

  it("met en fin de liste un classement inconnu", () => {
    expect(
      sorted(standingsList, [...rows, row("z", 5, "??", 0, 0)], { tri: "-classement" }, (r) => r.playerId).at(
        -1,
      ),
    ).toBe("z");
    expect(
      sorted(standingsList, [row("z", 5, "??", 0, 0)], { "f.classement": "30" }, (r) => r.playerId),
    ).toEqual([]);
  });

  it("trie sur chaque colonne chiffrée et filtre les points", () => {
    for (const key of ["v", "d", "perfs", "bonus", "points", "pseudo"])
      expect(ids({ tri: key })).toHaveLength(4);
    expect(ids({ "f.points.min": "60", "f.matchs.max": "8" })).toEqual(["a1", "c2"]);
    expect(ids({ "f.pseudo": "B" })).toEqual(["b2"]);
  });
});

describe("joueurs — FR-2061", () => {
  const acc = (id: string, disabled: boolean, temporary: boolean, seasons = 0): AccountListRow => ({
    id,
    pseudo: id,
    ranking: "30",
    tags: [],
    disabled,
    temporary,
    seasons,
  });
  const rows = [
    acc("actif", false, false, 3),
    acc("temp", false, true, 1),
    acc("off", true, false, 2),
    acc("off-temp", true, true),
  ];
  const ids = (raw: Record<string, string | string[]>) => sorted(accountsList, rows, raw, (r) => r.id);

  it("affiche les comptes actifs par défaut, « Actif » incluant les mots de passe temporaires", () => {
    expect(ids({})).toEqual(["actif", "temp"]);
    expect(ids({ filtre: "temporary" })).toEqual(["temp"]);
    expect(ids({ filtre: "disabled" })).toEqual(["off", "off-temp"]);
    expect(ids({ filtre: "all" })).toEqual(["actif", "off", "off-temp", "temp"]);
    expect(ids({ filtre: "zzz" })).toEqual(["actif", "temp"]);
    expect(ids({ "f.statut": ["temporary", "disabled"] })).toEqual(["off", "off-temp", "temp"]);
  });

  it("trie par statut et par nombre de saisons", () => {
    expect(ids({ filtre: "all", tri: "statut" })).toEqual(["actif", "temp", "off", "off-temp"]);
    expect(ids({ filtre: "all", tri: "-saisons" })).toEqual(["actif", "off", "temp", "off-temp"]);
    expect(ids({ q: "TEMP", filtre: "all" })).toEqual(["off-temp", "temp"]);
    expect(ids({ "f.saisons.min": "2" })).toEqual(["actif"]);
    const tagged = [
      { ...acc("b", false, false), ranking: "15", tags: ["Ados"] },
      { ...acc("a", false, false), ranking: "NC" },
    ];
    expect(sorted(accountsList, tagged, { tag: "Ados" }, (r) => r.id)).toEqual(["b"]);
    expect(sorted(accountsList, tagged, { tri: "-classement" }, (r) => r.id)).toEqual(["b", "a"]);
    expect(sorted(accountsList, tagged, { "f.classement": "40-NC" }, (r) => r.id)).toEqual(["a"]);
  });
});

describe("matchs — FR-2063, FR-2064, FR-2065", () => {
  const match = (
    id: string,
    playedOn: string,
    opts: Partial<MatchListRow & { duplicate: boolean; days: number }> = {},
  ): MatchListRow & { duplicate: boolean; days: number } => ({
    id,
    playedOn: new Date(`${playedOn}T00:00:00Z`),
    createdAt: new Date(`${playedOn}T10:00:00Z`),
    kind: "NORMAL",
    type: "COMPETITION",
    status: "PENDING",
    tournament: null,
    season: { slug: "s1", title: "Saison 1" },
    playerA: { pseudo: "Lea" },
    playerB: null,
    externalLabel: "Club voisin",
    duplicate: false,
    days: 1,
    ...opts,
  });
  const pending = [
    match("m1", "2026-11-03", { playerB: { pseudo: "Hugo" }, duplicate: true, days: 4 }),
    match("m2", "2026-11-01", { tournament: "Open des Érables" }),
    match("m3", "2026-11-03", { season: { slug: "s2", title: "Saison 2" }, type: "TRAINING" }),
  ];
  const ids = (raw: Record<string, string | string[]>) => sorted(pendingList, pending, raw, (r) => r.id);

  it("file de validation : du plus ancien au plus récent, filtres joueur, tournoi, doublon et saison", () => {
    expect(ids({})).toEqual(["m2", "m1", "m3"]);
    expect(ids({ tri: "-depuis" })[0]).toBe("m1");
    expect(ids({ "f.joueur": "hugo" })).toEqual(["m1"]);
    expect(ids({ "f.joueur": "voisin" })).toEqual(["m2", "m3"]);
    expect(ids({ "f.tournoi": "erables" })).toEqual(["m2"]);
    expect(ids({ "f.doublon": "oui" })).toEqual(["m1"]);
    expect(ids({ "f.saison": "s2" })).toEqual(["m3"]);
    expect(ids({ tri: "-saison" })[0]).toBe("m3");
    expect(ids({ "f.date.min": "2026-11-02" })).toEqual(["m1", "m3"]);
    expect(ids({ "f.nature": "TRAINING" })).toEqual(["m3"]);
  });

  it("matchs validés et clos : liste en base, triée par date décroissante", () => {
    expect(closedMatchesList.defaultSort).toEqual({ key: "date", dir: "desc" });
    expect(
      parseListState(closedMatchesList, { "f.statut": ["REFUSED", "x"], "f.type": "RETIREMENT" }).filters,
    ).toEqual({
      statut: { kind: "choice", values: ["REFUSED"] },
      type: { kind: "choice", values: ["RETIREMENT"] },
    });
  });

  it("matchs validés : filtre « Validé automatiquement » (spec 024, FR-2404)", () => {
    expect(parseListState(closedMatchesList, { "f.validation": ["auto", "autre"] }).filters).toEqual({
      validation: { kind: "choice", values: ["auto"] },
    });
    // spec 027 : filtre « Type de match », distinct du « Déroulé » (clé historique `type`)
    expect(parseListState(closedMatchesList, { "f.nature": ["FREE", "AMICAL"] }).filters).toEqual({
      nature: { kind: "choice", values: ["FREE"] },
    });
  });

  const mine = (
    id: string,
    status: string,
    won: boolean,
    points: number | null,
    isPerf = false,
    opponent = "Hugo",
  ): MyMatchListRow => ({
    m: {
      id,
      playedOn: new Date("2026-11-01T00:00:00Z"),
      createdAt: new Date(`2026-11-0${id.slice(1)}T00:00:00Z`),
      status,
      type: id === "x2" ? "FREE" : "COMPETITION",
    },
    v: { opponent, won, entry: points === null ? null : { points, isPerf } },
  });
  const my = [
    mine("x1", "VALIDATED", true, 30, true),
    mine("x2", "VALIDATED", false, 5, false, "Zoé"),
    mine("x3", "PENDING", false, null),
    mine("x4", "REFUSED", false, null),
  ];
  const myIds = (raw: Record<string, string | string[]>) => sorted(myMatchesList, my, raw, (r) => r.m.id);

  it("mes matchs : onglets devenus raccourcis, perf, points et départage du plus récent", () => {
    expect(myIds({})).toEqual(["x4", "x3", "x2", "x1"]);
    expect(myIds({ filtre: "victoires" })).toEqual(["x1"]);
    expect(myIds({ filtre: "defaites" })).toEqual(["x2"]);
    expect(myIds({ filtre: "attente" })).toEqual(["x3"]);
    expect(myIds({ filtre: "zzz" })).toHaveLength(4);
    expect(myIds({ "f.perf": "oui" })).toEqual(["x1"]);
    expect(myIds({ tri: "-points" })).toEqual(["x1", "x2", "x4", "x3"]);
    expect(myIds({ tri: "-adversaire" })[0]).toBe("x2");
    expect(myIds({ "f.adversaire": "zoe", "f.date.min": "2026-11-01" })).toEqual(["x2"]);
    expect(myIds({ tri: "date" })).toEqual(["x4", "x3", "x2", "x1"]);
    // spec 027, FR-2708 : filtre par type de match
    expect(myIds({ "f.nature": "FREE" })).toEqual(["x2"]);
    expect(myIds({ "f.nature": ["COMPETITION", "AUTRE"] })).toEqual(["x4", "x3", "x1"]);
  });
});

describe("engagements et saisons — FR-2066, FR-2067", () => {
  it("nomme la colonne des groupes selon la saison (spec 023, FR-2321)", () => {
    expect(enrolledListFor("Groupe")).toBe(enrolledList);
    const cat = enrolledListFor("Catégorie");
    expect(cat.columns.find((c) => c.key === "groupe")?.label).toBe("Catégorie");
    expect(cat.columns.find((c) => c.key === "pseudo")?.label).toBe("Pseudo");
    expect(enrolledList.columns.find((c) => c.key === "groupe")?.label).toBe("Groupe");
  });

  const e = (id: string, ranking: string, groupKey?: string, matches?: number): EnrollListRow => ({
    id,
    pseudo: id,
    ranking,
    tags: [],
    groupKey,
    matches,
  });

  it("engagés : filtre de groupe avec l'ancien paramètre groupe=, matchs joués", () => {
    const rows = [e("a", "30", "g1", 3), e("b", "15", "sans", 0), e("c", "40")];
    expect(sorted(enrolledList, rows, { groupe: "sans" }, (r) => r.id)).toEqual(["b"]);
    expect(sorted(enrolledList, rows, { "e.tri": "-matchs" }, (r) => r.id)).toEqual(["a", "b", "c"]);
    expect(sorted(enrolledList, rows, { "e.f.matchs.max": "0" }, (r) => r.id)).toEqual(["b", "c"]);
    expect(sorted(enrolledList, rows, { "e.f.groupe": "g1" }, (r) => r.id)).toEqual(["a"]);
  });

  it("à engager : paramètres préfixés « a. »", () => {
    expect(
      sorted(toEnrollList, [e("b", "30"), e("a", "15")], { "a.tri": "-classement" }, (r) => r.id),
    ).toEqual(["a", "b"]);
    expect(sorted(toEnrollList, [e("b", "30"), e("a", "15")], { tri: "-classement" }, (r) => r.id)).toEqual([
      "a",
      "b",
    ]);
    const same = [
      { ...e("z", "30"), pseudo: "Même", tags: ["Mini"] },
      { ...e("y", "30"), pseudo: "Même" },
    ];
    expect(sorted(toEnrollList, same, { "a.f.pseudo": "meme" }, (r) => r.id)).toEqual(["y", "z"]);
    expect(sorted(toEnrollList, same, { "a.f.etiquettes": "Mini" }, (r) => r.id)).toEqual(["z"]);
    expect(
      sorted(enrolledList, same, { "e.f.pseudo": "meme", "e.f.etiquettes": "Mini" }, (r) => r.id),
    ).toEqual(["z"]);
  });

  it("saisons : en cours, brouillons puis terminées, les plus récentes d'abord", () => {
    const s = (
      id: string,
      status: string,
      created: string,
      startsOn: string | null = null,
    ): SeasonListRow => ({
      id,
      title: id,
      status,
      startsOn: startsOn ? new Date(startsOn) : null,
      createdAt: new Date(created),
      enrolled: 0,
      validated: 0,
    });
    const rows = [
      s("vieille", "CLOSED", "2024-01-01", "2024-09-01"),
      s("ouverte", "OPEN", "2026-01-01"),
      s("brouillon", "DRAFT", "2026-06-01"),
      s("recente", "CLOSED", "2025-01-01", "2025-09-01"),
    ];
    expect(sorted(seasonsList, rows, {}, (r) => r.id)).toEqual([
      "ouverte",
      "brouillon",
      "recente",
      "vieille",
    ]);
    expect(sorted(seasonsList, rows, { tri: "-debut" }, (r) => r.id)).toEqual([
      "recente",
      "vieille",
      "brouillon",
      "ouverte",
    ]);
    expect(sorted(seasonsList, rows, { "f.titre": "ouv" }, (r) => r.id)).toEqual(["ouverte"]);
    expect(sorted(seasonsList, rows, { "f.statut": "DRAFT" }, (r) => r.id)).toEqual(["brouillon"]);
    for (const tri of ["engages", "matchs", "titre"])
      expect(sorted(seasonsList, rows, { tri }, (r) => r.id)).toHaveLength(4);
  });
});
