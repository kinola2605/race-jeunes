import { describe, expect, it } from "vitest";
import { applyList, filterAndSort, fold, pageOf, pageWindow, paginate } from "./apply";
import { parseListState } from "./params";
import type { ListDef } from "./types";

interface Row {
  id: string;
  name: string;
  n: number | null;
  d: string | null;
  tags: string[];
  on: boolean;
}

const def: ListDef<Row> = {
  id: "t",
  noun: ["ligne", "lignes"],
  columns: [
    { key: "nom", label: "Nom", sort: (r) => r.name, filter: "text", value: (r) => r.name },
    { key: "n", label: "N", sort: (r) => r.n, filter: "range", value: (r) => r.n },
    { key: "date", label: "Date", sort: (r) => r.d, filter: "dateRange", value: (r) => r.d },
    { key: "tags", label: "Étiquettes", filter: "choice", value: (r) => r.tags },
    { key: "etat", label: "État", filter: "choice", match: (r, v) => v.includes(r.on ? "on" : "off") },
    { key: "brut", label: "Brut", filter: "text" },
    { key: "base", label: "En base", sort: true },
  ],
  defaultSort: { key: "nom", dir: "asc" },
  tieBreak: (r) => r.id,
};

const rows: Row[] = [
  { id: "1", name: "Léa", n: 3, d: "2026-11-02", tags: ["Mini"], on: true },
  { id: "2", name: "Hugo", n: 10, d: "2026-10-15", tags: [], on: false },
  { id: "3", name: "lea2", n: null, d: null, tags: ["Mini", "Ados"], on: true },
  { id: "4", name: "Zoé", n: 3, d: "2026-11-30", tags: ["Ados"], on: true },
  { id: "5", name: "Éric", n: 7, d: "2026-12-01", tags: [], on: true },
];
const names = (rs: Row[]) => rs.map((r) => r.name);
const run = (raw: Record<string, string | string[]>) =>
  names(filterAndSort(def, rows, parseListState(def, raw)));

describe("paginate et pageWindow — FR-2030 à FR-2032", () => {
  it("découpe et annonce « 26–50 sur 312 »", () => {
    expect(paginate(312, 2, 25)).toEqual({
      page: 2,
      pages: 13,
      size: 25,
      skip: 25,
      from: 26,
      to: 50,
      total: 312,
    });
    expect(paginate(312, 13, 25)).toMatchObject({ from: 301, to: 312 });
  });

  it("ramène une page hors bornes sur la dernière, ou la première", () => {
    expect(paginate(80, 99, 25)).toMatchObject({ page: 4, pages: 4 });
    expect(paginate(80, 0, 25)).toMatchObject({ page: 1 });
    expect(paginate(0, 3, 25)).toEqual({ page: 1, pages: 1, size: 25, skip: 0, from: 0, to: 0, total: 0 });
  });

  it("affiche les numéros autour de la page courante", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 2)).toEqual([1, 2]);
    expect(pageWindow(6, 13)).toEqual([1, "…", 4, 5, 6, 7, 8, "…", 13]);
    expect(pageWindow(1, 13)).toEqual([1, 2, 3, "…", 13]);
    expect(pageWindow(13, 13)).toEqual([1, "…", 11, 12, 13]);
    // un seul numéro manquant est affiché plutôt que « … »
    expect(pageWindow(5, 13)).toEqual([1, 2, 3, 4, 5, 6, 7, "…", 13]);
  });
});

describe("filtres en mémoire — FR-2020, FR-2022", () => {
  it("texte : contient, sans casse ni accents", () => {
    expect(run({ "f.nom": "LEA" })).toEqual(["Léa", "lea2"]);
    expect(run({ "f.nom": "eric" })).toEqual(["Éric"]);
    expect(fold("  Éé ")).toBe("ee");
  });

  it("choix : OU entre les valeurs, sur une ou plusieurs valeurs par ligne", () => {
    expect(run({ "f.tags": "Mini" })).toEqual(["Léa", "lea2"]);
    expect(run({ "f.tags": ["Mini", "Ados"] })).toEqual(["Léa", "lea2", "Zoé"]);
    expect(run({ "f.etat": "off" })).toEqual(["Hugo"]);
  });

  it("plages : bornes incluses, une ligne sans valeur est exclue", () => {
    expect(run({ "f.n.min": "3", "f.n.max": "7" })).toEqual(["Éric", "Léa", "Zoé"]);
    expect(run({ "f.n.max": "3" })).toEqual(["Léa", "Zoé"]);
    expect(run({ "f.date.min": "2026-11-01", "f.date.max": "2026-11-30" })).toEqual(["Léa", "Zoé"]);
    expect(run({ "f.date.min": "2026-11-30" })).toEqual(["Éric", "Zoé"]);
  });

  it("ET entre colonnes", () => {
    expect(run({ "f.nom": "lea", "f.tags": "Ados" })).toEqual(["lea2"]);
  });

  it("une colonne sans valeur filtrable n'exclut que si le filtre est posé", () => {
    expect(run({ "f.brut": "x" })).toEqual([]);
  });
});

describe("tri en mémoire — FR-2010, FR-2012", () => {
  it("trie le texte dans l'ordre français", () => {
    expect(run({})).toEqual(["Éric", "Hugo", "Léa", "lea2", "Zoé"]);
    expect(run({ tri: "-nom" })).toEqual(["Zoé", "lea2", "Léa", "Hugo", "Éric"]);
  });

  it("garde les valeurs vides en fin de liste dans les deux sens", () => {
    expect(run({ tri: "n" })).toEqual(["Léa", "Zoé", "Éric", "Hugo", "lea2"]);
    expect(run({ tri: "-n" })).toEqual(["Hugo", "Éric", "Léa", "Zoé", "lea2"]);
    expect(run({ tri: "-date" })).toEqual(["Éric", "Zoé", "Léa", "Hugo", "lea2"]);
  });

  it("départage les égalités de façon stable, quel que soit l'ordre d'entrée", () => {
    const shuffled = [rows[3]!, rows[0]!, rows[4]!, rows[2]!, rows[1]!];
    const a = filterAndSort(def, rows, parseListState(def, { tri: "n" }));
    const b = filterAndSort(def, shuffled, parseListState(def, { tri: "n" }));
    expect(a.map((r) => r.id)).toEqual(b.map((r) => r.id));
  });

  it("départage par ordre binaire quand l'ordre français confond deux clés", () => {
    const d: ListDef<{ k: string }> = {
      id: "x",
      noun: ["a", "b"],
      columns: [{ key: "c", label: "c", sort: () => 1 }],
      defaultSort: { key: "c", dir: "asc" },
      tieBreak: (r) => r.k,
    };
    const out = filterAndSort(d, [{ k: "b" }, { k: "B" }, { k: "a" }, { k: "b" }], parseListState(d, {})).map(
      (r) => r.k,
    );
    expect(out).toEqual(["a", "B", "b", "b"]);
  });

  it("sans départage ni tri connu, garde l'ordre d'arrivée", () => {
    const d: ListDef<{ k: string }> = {
      id: "x",
      noun: ["a", "b"],
      columns: [],
      defaultSort: { key: "absent", dir: "asc" },
    };
    expect(filterAndSort(d, [{ k: "b" }, { k: "a" }], parseListState(d, {})).map((r) => r.k)).toEqual([
      "b",
      "a",
    ]);
    // une colonne triée en base (sort: true) ne trie pas en mémoire
    expect(run({ tri: "base" })).toEqual(
      ["Léa", "Hugo", "lea2", "Zoé", "Éric"].sort(
        (a, b) => Number(rows.find((r) => r.name === a)!.id) - Number(rows.find((r) => r.name === b)!.id),
      ),
    );
  });
});

describe("applyList et pageOf — FR-2030, FR-2071", () => {
  const many = Array.from({ length: 60 }, (_, i) => ({
    id: String(i).padStart(2, "0"),
    name: `J${String(i).padStart(2, "0")}`,
    n: i,
    d: null,
    tags: [],
    on: true,
  }));

  it("renvoie la page, le total filtré et le total avant filtres", () => {
    const a = applyList(def, many, parseListState(def, { page: "3" }));
    expect(a.rows.map((r) => r.name)).toEqual([
      "J50",
      "J51",
      "J52",
      "J53",
      "J54",
      "J55",
      "J56",
      "J57",
      "J58",
      "J59",
    ]);
    expect(a.page).toMatchObject({ page: 3, pages: 3, from: 51, to: 60, total: 60 });
    expect(a.unfiltered).toBe(60);
    expect(a.all).toHaveLength(60);
  });

  it("n'affiche aucune ligne en double entre deux pages", () => {
    const st = (p: number) => parseListState(def, { tri: "-date", page: String(p) });
    const seen = [1, 2, 3].flatMap((p) => applyList(def, many, st(p)).rows.map((r) => r.id));
    expect(new Set(seen).size).toBe(60);
  });

  it("trouve la page d'une ligne, ou null si les filtres l'excluent", () => {
    const a = applyList(def, many, parseListState(def, {}));
    expect(pageOf(a.all, 25, (r) => r.name === "J30")).toBe(2);
    expect(pageOf(a.all, 25, (r) => r.name === "absent")).toBeNull();
  });
});
