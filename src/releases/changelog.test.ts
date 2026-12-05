import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanText, compareVersions, invalidHeadings, parseChangelog, parseHeading, parseInline } from "./changelog";

const SAMPLE = `# Journal des versions

## [Non publié]

### Nouveautés
- Pas encore publié.

## [1.15.0] — 2026-12-05

### Technique
- Interne, jamais affiché.

### Corrections
Aucune migration.
- Le bouton « Terminer » ferme la fenêtre
  après une réinitialisation.

### Nouveautés — Page « Nouveautés » (spec 018)
Pour savoir ce que contient
chaque version.
- **Version installée** affichée, voir [la doc](docs/x.md) et \`npm run x\`.
- **Migration** \`2026_x\` appliquée avant le déploiement.

## [1.0.0] — 2026-11-07

### Technique
- Seulement technique.

### Améliorations
Aucune migration.

### Divers
- Catégorie inconnue : ignorée.

## [0.9.0]

### Corrections
- **Sans date**

[Non publié]: https://example.org/compare
[1.0.0]: https://example.org/v1.0.0
`;

describe("parseChangelog (spec 018)", () => {
  const releases = parseChangelog(SAMPLE);

  it("ignore « Non publié » et garde l'ordre du fichier", () => {
    expect(releases.map((r) => [r.version, r.date])).toEqual([
      ["1.15.0", "2026-12-05"],
      ["1.0.0", "2026-11-07"],
      ["0.9.0", null],
    ]);
    expect(releases[2]?.sections[0]?.blocks).toEqual([{ kind: "li", content: [{ text: "Sans date", style: "strong" }] }]);
  });

  it("masque « Technique », range les catégories, nettoie titres et lignes", () => {
    const [r] = releases;
    expect(r?.sections.map((s) => [s.category, s.title])).toEqual([
      ["Nouveautés", "Page « Nouveautés »"],
      ["Corrections", null],
    ]);
    expect(r?.sections[1]?.blocks).toEqual([{ kind: "li", content: [{ text: "Le bouton « Terminer » ferme la fenêtre après une réinitialisation." }] }]);
    expect(r?.sections[0]?.blocks).toEqual([
      { kind: "p", content: [{ text: "Pour savoir ce que contient chaque version." }] },
      {
        kind: "li",
        content: [{ text: "Version installée", style: "strong" }, { text: " affichée, voir la doc et " }, { text: "npm run x", style: "code" }, { text: "." }],
      },
    ]);
  });

  it("une version sans entrée visible n'a aucune section affichable", () => {
    expect(releases[1]?.sections).toEqual([]);
  });

  it("lit le CHANGELOG du dépôt : intitulés valides, versions décroissantes", () => {
    const md = readFileSync("CHANGELOG.md", "utf8");
    expect(invalidHeadings(md)).toEqual([]);
    const versions = parseChangelog(md).map((r) => r.version);
    expect(versions.length).toBeGreaterThan(20);
    expect([...versions].sort((a, b) => compareVersions(b, a))).toEqual(versions);
  });
});

describe("outils", () => {
  it("parseHeading", () => {
    expect(parseHeading("Sécurité")).toEqual({ category: "Sécurité", title: null });
    expect(parseHeading("Améliorations — A — B")).toEqual({ category: "Améliorations", title: "A — B" });
    expect(parseHeading("Divers")).toBeNull();
  });

  it("invalidHeadings signale une catégorie inconnue", () => {
    expect(invalidHeadings("### Divers\n### Corrections\n")).toEqual(["Divers"]);
  });

  it("cleanText retire spec, FR et migration", () => {
    expect(cleanText("Ergonomie (spec 010, revue UX)")).toBe("Ergonomie");
    expect(cleanText("Règle (FR-1704) ok. Aucune donnée nouvelle, aucune migration.")).toBe("Règle ok.");
  });

  it("parseInline sans mise en forme", () => {
    expect(parseInline("simple")).toEqual([{ text: "simple" }]);
  });

  it("compareVersions", () => {
    expect(compareVersions("1.10.0", "1.9.1")).toBeGreaterThan(0);
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
    expect(compareVersions("1.2", "1.2.1")).toBeLessThan(0);
    expect(compareVersions("1.2.1", "1.2")).toBeGreaterThan(0);
  });
});
