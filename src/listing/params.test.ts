import { describe, expect, it } from "vitest";
import {
  activeFilters,
  buildHref,
  choiceFilter,
  currentQuery,
  dateFilter,
  defaultFilters,
  firstDirOf,
  otherParams,
  paramNames,
  parseListState,
  patchState,
  rangeFilter,
  safeReturnQuery,
  stateParams,
  textFilter,
} from "./params";
import type { ListDef } from "./types";

interface Row {
  id: string;
  name: string;
  n: number;
  d: string;
  tags: string[];
  status: string;
}

const def: ListDef<Row> = {
  id: "t",
  noun: ["ligne", "lignes"],
  columns: [
    { key: "nom", label: "Nom", sort: (r) => r.name, filter: "text", value: (r) => r.name },
    { key: "n", label: "N", sort: (r) => r.n, filter: "range", value: (r) => r.n },
    { key: "date", label: "Date", sort: (r) => r.d, filter: "dateRange", value: (r) => r.d },
    { key: "tags", label: "Étiquettes", filter: "choice", value: (r) => r.tags },
    {
      key: "statut",
      label: "Statut",
      filter: "choice",
      options: [
        { value: "on", label: "Actif" },
        { value: "off", label: "Éteint" },
      ],
      defaultChoice: ["on"],
    },
    { key: "fixe", label: "Fixe" },
  ],
  defaultSort: { key: "nom", dir: "asc" },
  aliases: [
    { param: "q", column: "nom" },
    { param: "tag", column: "tags" },
    {
      param: "filtre",
      column: "statut",
      map: (v) => (v === "all" ? "*" : v === "on" || v === "off" ? v : undefined),
    },
  ],
};

describe("parseListState — FR-2001, § 6", () => {
  it("donne l'état par défaut pour une adresse vide", () => {
    expect(parseListState(def, {})).toEqual({
      sort: { key: "nom", dir: "asc" },
      filters: { statut: { kind: "choice", values: ["on"] } },
      page: 1,
      size: 25,
    });
  });

  it("lit le tri, la page et la taille", () => {
    const s = parseListState(def, { tri: "-n", page: "3", par: "50" });
    expect(s.sort).toEqual({ key: "n", dir: "desc" });
    expect(s.page).toBe(3);
    expect(s.size).toBe(50);
    expect(parseListState(def, { tri: "date" }).sort).toEqual({ key: "date", dir: "asc" });
  });

  it("ignore un tri inconnu ou non triable, une page invalide, une taille hors liste", () => {
    for (const tri of ["inconnu", "-fixe", "tags", ""])
      expect(parseListState(def, { tri }).sort).toEqual(def.defaultSort);
    for (const page of ["0", "-2", "abc", "1.5", "99999999999"])
      expect(parseListState(def, { page }).page).toBe(1);
    for (const par of ["10", "1000", "x"]) expect(parseListState(def, { par }).size).toBe(25);
  });

  it("lit les filtres texte (tronqués à 60 caractères), en ignorant les valeurs vides", () => {
    expect(parseListState(def, { "f.nom": "  léa " }).filters.nom).toEqual({ kind: "text", text: "léa" });
    expect(parseListState(def, { "f.nom": "x".repeat(80) }).filters.nom).toEqual({
      kind: "text",
      text: "x".repeat(60),
    });
    expect(parseListState(def, { "f.nom": "   " }).filters.nom).toBeUndefined();
  });

  it("lit les filtres choix répétés, dédoublonnés, limités aux options connues", () => {
    expect(parseListState(def, { "f.tags": ["A", "B", "A"] }).filters.tags).toEqual({
      kind: "choice",
      values: ["A", "B"],
    });
    expect(
      parseListState(def, { "f.tags": ["A", "Z"] }, { tags: [{ value: "A", label: "A" }] }).filters.tags,
    ).toEqual({ kind: "choice", values: ["A"] });
    // une valeur qui n'existe plus est ignorée
    expect(
      parseListState(def, { "f.tags": "Z" }, { tags: [{ value: "A", label: "A" }] }).filters.tags,
    ).toBeUndefined();
    expect(parseListState(def, { "f.statut": ["off", "zzz"] }).filters.statut).toEqual({
      kind: "choice",
      values: ["off"],
    });
  });

  it("applique le choix par défaut, sauf « * » qui le retire", () => {
    expect(parseListState(def, { "f.statut": "*" }).filters.statut).toBeUndefined();
    expect(parseListState(def, { "f.statut": ["*", "off"] }).filters.statut).toEqual({
      kind: "choice",
      values: ["off"],
    });
    // une valeur invalide seule ne remet pas le défaut : le filtre est simplement ignoré
    expect(parseListState(def, { "f.statut": "zzz" }).filters.statut).toBeUndefined();
  });

  it("lit les plages et corrige une plage inversée (FR-2025)", () => {
    expect(parseListState(def, { "f.n.min": "2" }).filters.n).toEqual({
      kind: "range",
      min: 2,
      max: undefined,
    });
    expect(parseListState(def, { "f.n.min": "9", "f.n.max": "3" }).filters.n).toEqual({
      kind: "range",
      min: 3,
      max: 9,
    });
    expect(parseListState(def, { "f.n.min": "x", "f.n.max": "" }).filters.n).toBeUndefined();
    expect(
      parseListState(def, { "f.date.min": "2026-11-30", "f.date.max": "2026-11-01" }).filters.date,
    ).toEqual({ kind: "dateRange", min: "2026-11-01", max: "2026-11-30" });
    expect(parseListState(def, { "f.date.max": "2026-02-30" }).filters.date).toBeUndefined();
    expect(parseListState(def, { "f.date.max": "30/11/2026" }).filters.date).toBeUndefined();
  });

  it("lit les anciens paramètres comme raccourcis (FR-2000)", () => {
    const s = parseListState(def, { q: "lea", tag: "Mini", filtre: "off" });
    expect(s.filters.nom).toEqual({ kind: "text", text: "lea" });
    expect(s.filters.tags).toEqual({ kind: "choice", values: ["Mini"] });
    expect(s.filters.statut).toEqual({ kind: "choice", values: ["off"] });
    expect(parseListState(def, { filtre: "all" }).filters.statut).toBeUndefined();
    expect(parseListState(def, { filtre: "bizarre" }).filters.statut).toEqual({
      kind: "choice",
      values: ["on"],
    });
  });

  it("préfixe les paramètres quand la page a deux listes", () => {
    const p = { ...def, prefix: "a" };
    expect(paramNames(p)).toMatchObject({ sort: "a.tri", page: "a.page", size: "a.par", prefix: "a.f." });
    const s = parseListState(p, { "a.tri": "-n", "a.f.nom": "x", tri: "date", "f.nom": "y" });
    expect(s.sort).toEqual({ key: "n", dir: "desc" });
    expect(s.filters.nom).toEqual({ kind: "text", text: "x" });
  });

  it("accepte des tailles de page propres à une liste", () => {
    expect(parseListState({ ...def, sizes: [10, 20] }, {}).size).toBe(10);
  });
});

describe("stateParams et patchState — FR-2013", () => {
  it("donne une adresse nue pour l'état par défaut", () => {
    expect(stateParams(def, parseListState(def, {}))).toEqual([]);
  });

  it("écrit tous les éléments d'un état modifié", () => {
    const s = parseListState(def, {
      tri: "-n",
      "f.nom": "a",
      "f.n.min": "1",
      "f.n.max": "4",
      "f.date.min": "2026-01-01",
      "f.tags": ["A", "B"],
      "f.statut": "*",
      page: "2",
      par: "100",
    });
    expect(stateParams(def, s)).toEqual([
      ["tri", "-n"],
      ["f.nom", "a"],
      ["f.n.min", "1"],
      ["f.n.max", "4"],
      ["f.date.min", "2026-01-01"],
      ["f.tags", "A"],
      ["f.tags", "B"],
      ["f.statut", "*"],
      ["page", "2"],
      ["par", "100"],
    ]);
    expect(stateParams(def, parseListState(def, { "f.n.max": "4" }))).toEqual([["f.n.max", "4"]]);
    expect(stateParams(def, parseListState(def, { "f.statut": "off" }))).toEqual([["f.statut", "off"]]);
  });

  it("ramène en page 1 quand le tri, un filtre ou la taille change, pas pour un changement de page", () => {
    const s = parseListState(def, { page: "5" });
    expect(patchState(s, { page: 7 }).page).toBe(7);
    expect(patchState(s, {}).page).toBe(5);
    expect(patchState(s, { sort: { key: "n", dir: "desc" } }).page).toBe(1);
    expect(patchState(s, { filters: { nom: { kind: "text", text: "a" } } }).page).toBe(1);
    expect(patchState(s, { size: 50 }).page).toBe(1);
    expect(patchState(s, { clearFilters: true })).toMatchObject({ page: 1, filters: {} });
  });

  it("ajoute et retire un filtre", () => {
    const s = parseListState(def, { "f.nom": "a" });
    expect(patchState(s, { filters: { nom: undefined } }).filters.nom).toBeUndefined();
    expect(patchState(s, { filters: { n: { kind: "range", min: 1 } } }).filters).toMatchObject({
      nom: { text: "a" },
      n: { min: 1 },
    });
  });
});

describe("paramètres de la page et retour d'action", () => {
  it("garde les autres paramètres de la page, sans les messages ni ceux de la liste", () => {
    expect(
      otherParams(def, {
        saison: "s1",
        vue: ["a", "b"],
        tri: "n",
        "f.nom": "x",
        page: "2",
        par: "50",
        q: "lea",
        ok: "fait",
        erreur: "non",
        vide: undefined,
      }),
    ).toEqual([
      ["saison", "s1"],
      ["vue", "a"],
      ["vue", "b"],
    ]);
    // les paramètres d'une autre liste (préfixe différent) sont conservés
    expect(otherParams({ ...def, prefix: "a" }, { "e.tri": "n", "a.tri": "n" })).toEqual([["e.tri", "n"]]);
  });

  it("construit une adresse avec ancre", () => {
    expect(buildHref("/x", [])).toBe("/x");
    expect(buildHref("/x", [["a", "1 2"]], "liste")).toBe("/x?a=1+2#liste");
  });

  it("n'accepte comme retour qu'une chaîne de requête, sans les messages", () => {
    expect(safeReturnQuery("?page=2&ok=bravo&f.nom=a")).toBe("?page=2&f.nom=a");
    expect(safeReturnQuery("?ok=bravo")).toBe("");
    expect(safeReturnQuery("https://ailleurs.example")).toBe("");
    expect(safeReturnQuery("//ailleurs.example")).toBe("");
    expect(safeReturnQuery("?" + "a".repeat(2001))).toBe("");
    expect(safeReturnQuery("")).toBe("");
  });

  it("donne la requête courante sans les messages", () => {
    expect(currentQuery({ page: "2", ok: "x", tags: ["a", "b"], vide: undefined })).toBe(
      "?page=2&tags=a&tags=b",
    );
    expect(currentQuery({ erreur: "x" })).toBe("");
  });
});

describe("filtres actifs — FR-2023", () => {
  it("décrit chaque filtre, hors valeurs par défaut", () => {
    const s = parseListState(
      def,
      {
        "f.nom": "a",
        "f.n.min": "2",
        "f.n.max": "2",
        "f.tags": ["A", "B"],
        "f.date.min": "2026-11-01",
        "f.date.max": "2026-11-30",
      },
      {
        tags: [
          { value: "A", label: "Groupe A" },
          { value: "B", label: "B" },
        ],
      },
    );
    const a = activeFilters(def, s, {
      tags: [
        { value: "A", label: "Groupe A" },
        { value: "B", label: "B" },
      ],
    });
    expect(a.map((f) => [f.label, f.text])).toEqual([
      ["Nom", "contient « a »"],
      ["N", "2"],
      ["Date", "du 01/11/2026 au 30/11/2026"],
      ["Étiquettes", "Groupe A ou B"],
    ]);
    expect(a[0]!.without.filters.nom).toBeUndefined();
    expect(a[0]!.without.filters.n).toBeDefined();
  });

  it("décrit les plages ouvertes et les choix sans libellé", () => {
    const d = (raw: Record<string, string>) =>
      activeFilters(def, parseListState(def, raw)).map((f) => f.text);
    expect(d({ "f.n.min": "1", "f.n.max": "4" })).toEqual(["de 1 à 4"]);
    expect(d({ "f.n.min": "1" })).toEqual(["≥ 1"]);
    expect(d({ "f.n.max": "4" })).toEqual(["≤ 4"]);
    expect(d({ "f.date.min": "2026-11-01" })).toEqual(["depuis le 01/11/2026"]);
    expect(d({ "f.date.max": "2026-11-30" })).toEqual(["jusqu'au 30/11/2026"]);
    expect(d({ "f.date.min": "2026-11-30", "f.date.max": "2026-11-30" })).toEqual(["30/11/2026"]);
    expect(d({ "f.tags": "X" })).toEqual(["X"]);
    expect(d({ "f.statut": "off" })).toEqual(["Éteint"]);
    expect(d({})).toEqual([]);
  });

  it("donne les filtres par défaut", () => {
    expect(defaultFilters(def)).toEqual({ statut: { kind: "choice", values: ["on"] } });
  });
});

describe("accès typés aux filtres (services en base)", () => {
  const s = parseListState(def, { "f.nom": "a", "f.n.min": "1", "f.date.max": "2026-01-01", "f.tags": "A" });
  it("renvoie la valeur du bon type, ou undefined", () => {
    expect(textFilter(s, "nom")).toBe("a");
    expect(textFilter(s, "n")).toBeUndefined();
    expect(rangeFilter(s, "n")).toEqual({ min: 1, max: undefined });
    expect(rangeFilter(s, "nom")).toBeUndefined();
    expect(dateFilter(s, "date")).toEqual({ min: undefined, max: "2026-01-01" });
    expect(dateFilter(s, "n")).toBeUndefined();
    expect(choiceFilter(s, "tags")).toEqual(["A"]);
    expect(choiceFilter(s, "nom")).toBeUndefined();
  });
});

describe("sens du premier clic — FR-2010", () => {
  it("croissant pour le texte et les choix, décroissant pour les nombres et les dates, sauf mention", () => {
    expect(firstDirOf({ key: "a", label: "a", filter: "text" })).toBe("asc");
    expect(firstDirOf({ key: "a", label: "a", filter: "choice" })).toBe("asc");
    expect(firstDirOf({ key: "a", label: "a", filter: "range" })).toBe("desc");
    expect(firstDirOf({ key: "a", label: "a" })).toBe("desc");
    expect(firstDirOf({ key: "a", label: "a", firstDir: "asc" })).toBe("asc");
  });
});
