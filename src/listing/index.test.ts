import { describe, expect, it } from "vitest";
import { listInMemory, openList, pageHref, sizeHref } from "./index";
import type { ListDef } from "./types";

interface Row {
  id: string;
  name: string;
  n: number;
}

const def: ListDef<Row> = {
  id: "joueurs",
  noun: ["joueur", "joueurs"],
  columns: [
    { key: "nom", label: "Nom", sort: (r) => r.name, filter: "text", value: (r) => r.name },
    { key: "n", label: "N", sort: (r) => r.n, filter: "range", value: (r) => r.n },
    {
      key: "statut",
      label: "Statut",
      filter: "choice",
      options: [{ value: "on", label: "Actif" }],
      defaultChoice: ["on"],
      match: () => true,
    },
  ],
  defaultSort: { key: "nom", dir: "asc" },
};

describe("openList — FR-2001, FR-2010, FR-2023", () => {
  const l = openList(
    def,
    { saison: "s1", tri: "-n", "f.nom": "a", page: "3", par: "50", ok: "Fait" },
    { base: "/x" },
  );

  it("construit les liens de tri : 1er clic dans l'ordre naturel, 2e clic inversé, retour en page 1", () => {
    expect(l.sortDir("n")).toBe("desc");
    expect(l.sortDir("nom")).toBeUndefined();
    expect(l.sortHref("n")).toBe("/x?saison=s1&tri=n&f.nom=a&par=50#liste-joueurs");
    expect(l.sortHref("nom")).toBe("/x?saison=s1&f.nom=a&par=50#liste-joueurs");
    const asc = openList(def, { tri: "n" }, { base: "/x" });
    expect(asc.sortHref("n")).toBe("/x?tri=-n#liste-joueurs");
  });

  it("garde les autres paramètres de la page et retire les messages", () => {
    expect(l.href({ page: 4 })).toBe("/x?saison=s1&tri=-n&f.nom=a&page=4&par=50");
    expect(pageHref(l, 2)).toBe("/x?saison=s1&tri=-n&f.nom=a&page=2&par=50#liste-joueurs");
    expect(sizeHref(l, 100)).toBe("/x?saison=s1&tri=-n&f.nom=a&par=100#liste-joueurs");
  });

  it("efface les filtres en revenant aux valeurs par défaut", () => {
    expect(l.clearHref).toBe("/x?saison=s1&tri=-n&par=50#liste-joueurs");
    expect(l.active).toEqual([
      { key: "nom", label: "Nom", text: "contient « a »", href: "/x?saison=s1&tri=-n&par=50#liste-joueurs" },
    ]);
  });

  it("donne les champs cachés des formulaires de filtres", () => {
    expect(l.hidden).toEqual([
      ["saison", "s1"],
      ["tri", "-n"],
      ["par", "50"],
    ]);
    expect(l.hiddenNoSort).toEqual([
      ["saison", "s1"],
      ["par", "50"],
    ]);
  });

  it("donne la requête d'export sans pagination (FR-2051)", () => {
    expect(l.exportQuery([["saison", "s1"]])).toBe("saison=s1&tri=-n&f.nom=a");
    expect(openList(def, {}, { base: "/x" }).exportQuery()).toBe("");
  });

  it("donne les options d'un filtre choix, variables ou fixes", () => {
    const col = def.columns[2]!;
    expect(l.options(col)).toEqual([{ value: "on", label: "Actif" }]);
    expect(
      openList(def, {}, { base: "/x", choices: { statut: [{ value: "z", label: "Z" }] } }).options(col),
    ).toEqual([{ value: "z", label: "Z" }]);
    expect(l.options(def.columns[0]!)).toEqual([]);
  });

  it("utilise l'ancre fournie ou le préfixe de la liste", () => {
    expect(openList(def, {}, { base: "/x", anchor: "ici" }).anchor).toBe("ici");
    expect(openList({ ...def, prefix: "a" }, {}, { base: "/x" }).anchor).toBe("liste-a");
  });
});

describe("listInMemory", () => {
  it("ouvre la liste et applique filtres, tri et pagination", () => {
    const rows = [
      { id: "1", name: "B", n: 1 },
      { id: "2", name: "A", n: 2 },
    ];
    const r = listInMemory(def, { tri: "-n" }, rows, { base: "/x" });
    expect(r.rows.map((x) => x.name)).toEqual(["A", "B"]);
    expect(r.page.total).toBe(2);
    expect(r.list.state.sort).toEqual({ key: "n", dir: "desc" });
  });
});
