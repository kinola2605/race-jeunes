import { describe, expect, it } from "vitest";
import { GENERAL_TAB, MAX_GROUPS, NO_GROUP_TAB, rankLabel, tabsFor } from "./groups";
import { CATEGORY_TEMPLATE, groupLabelName, groupWords, mergeTemplate } from "./labels";

describe("libellé des groupes (spec 023, FR-2321)", () => {
  it("donne les tournures de « Groupe » par défaut et pour toute valeur inconnue", () => {
    for (const v of ["GROUP", null, undefined, "autre"]) {
      const w = groupWords(v);
      expect(w.label).toBe("GROUP");
      expect([w.One, w.of, w.in, w.None, w.csv]).toEqual([
        "Groupe",
        "du groupe",
        "dans le groupe",
        "Sans groupe",
        "groupe",
      ]);
    }
  });

  it("donne les tournures de « Catégorie »", () => {
    const w = groupWords("CATEGORY");
    expect([w.one, w.One, w.Many, w.the, w.of, w.in, w.this, w.none, w.None, w.csv]).toEqual([
      "catégorie",
      "Catégorie",
      "Catégories",
      "la catégorie",
      "de la catégorie",
      "dans la catégorie",
      "cette catégorie",
      "sans catégorie",
      "Sans catégorie",
      "categorie",
    ]);
    expect(groupLabelName("CATEGORY")).toBe("Catégorie");
    expect(groupLabelName("GROUP")).toBe("Groupe");
  });

  it("formule le rang selon la saison (critère 3)", () => {
    const groups = [{ id: "u12", name: "U12" }];
    expect(rankLabel("u12", groups, groupWords("CATEGORY"))).toBe("de la catégorie U12");
    expect(rankLabel(NO_GROUP_TAB, groups, groupWords("CATEGORY"))).toBe("sans catégorie");
    expect(rankLabel(GENERAL_TAB, groups, groupWords("CATEGORY"))).toBe("au général");
    // critère 4 : saison réglée sur « Groupe », rien ne change
    expect(rankLabel("u12", groups)).toBe("du groupe U12");
    expect(rankLabel("u12", groups, groupWords("GROUP"))).toBe("du groupe U12");
  });

  it("nomme la puce des joueurs sans catégorie", () => {
    const tabs = tabsFor({
      groups: [{ id: "u12", name: "U12" }],
      counts: new Map<string | null, number>([
        ["u12", 2],
        [null, 1],
      ]),
      visibility: "ALL",
      admin: false,
      ownGroupId: null,
      noneLabel: groupWords("CATEGORY").None,
    });
    expect(tabs.map((t) => t.label)).toEqual(["U12", "Sans catégorie", "Général", "Équipes"]);
  });
});

describe("modèle « Catégories jeunes » (spec 023, FR-2320)", () => {
  it("propose U8 à U18", () => {
    expect(CATEGORY_TEMPLATE).toEqual(["U8", "U10", "U12", "U14", "U16", "U18"]);
    expect(mergeTemplate([])).toEqual({ names: [...CATEGORY_TEMPLATE], added: [...CATEGORY_TEMPLATE] });
  });

  it("s'ajoute aux groupes existants sans doublon de nom (cas limite)", () => {
    const r = mergeTemplate(["Orange", " u12 ", "", "U 14"]);
    expect(r.names).toEqual(["Orange", "u12", "U 14", "U8", "U10", "U14", "U16", "U18"]);
    expect(r.added).toEqual(["U8", "U10", "U14", "U16", "U18"]);
    expect(mergeTemplate([...CATEGORY_TEMPLATE]).added).toEqual([]);
  });

  it("ne dépasse pas le nombre maximal de groupes", () => {
    const existing = Array.from({ length: MAX_GROUPS - 2 }, (_, i) => `Groupe ${i}`);
    const r = mergeTemplate(existing);
    expect(r.names).toHaveLength(MAX_GROUPS);
    expect(r.added).toEqual(["U8", "U10"]);
  });
});
