import { describe, expect, it } from "vitest";
import {
  RULES_MAX_LENGTH,
  checkPublishable,
  checkRules,
  formatVersion,
  headingId,
  isAllowedHref,
  parseInline,
  parseRules,
  placeholders,
} from "./markdown";

describe("parseRules — blocs (FR-2501)", () => {
  it("titres de deux niveaux, paragraphes et listes", () => {
    const blocks = parseRules("# La compétition\n\nUn paragraphe\nsur deux lignes.\n\n## Les points\n- un\n- deux\n\n1. premier\n2. second");
    expect(blocks).toEqual([
      { kind: "h1", id: "la-competition", content: [{ text: "La compétition" }] },
      { kind: "p", content: [{ text: "Un paragraphe sur deux lignes." }] },
      { kind: "h2", id: "les-points", content: [{ text: "Les points" }] },
      { kind: "ul", items: [[{ text: "un" }], [{ text: "deux" }]] },
      { kind: "ol", items: [[{ text: "premier" }], [{ text: "second" }]] },
    ]);
  });

  it("une liste qui suit un paragraphe sans ligne vide, et l'astérisque comme puce", () => {
    expect(parseRules("Texte\n* a\n* b\nsuite")).toEqual([
      { kind: "p", content: [{ text: "Texte" }] },
      { kind: "ul", items: [[{ text: "a" }], [{ text: "b" }]] },
      { kind: "p", content: [{ text: "suite" }] },
    ]);
  });

  it("passe d'une liste à puces à une liste numérotée", () => {
    expect(parseRules("- a\n1) b")).toEqual([
      { kind: "ul", items: [[{ text: "a" }]] },
      { kind: "ol", items: [[{ text: "b" }]] },
    ]);
  });

  it("un titre de niveau 3 ou plus reste du texte ; les fins de ligne Windows sont acceptées", () => {
    expect(parseRules("### trop profond\r\n")).toEqual([{ kind: "p", content: [{ text: "### trop profond" }] }]);
  });

  it("texte vide : aucun bloc", () => {
    expect(parseRules("  \n\n")).toEqual([]);
  });

  it("des titres identiques reçoivent des ancres distinctes", () => {
    const ids = parseRules("# Règles\n# Règles\n## Règles").map((b) => ("id" in b ? b.id : null));
    expect(ids).toEqual(["regles", "regles-2", "regles-3"]);
  });
});

describe("parseInline — gras, italique, liens", () => {
  it("gras, italique (astérisque ou souligné) et lien permis", () => {
    expect(parseInline("a **b** *c* _d_ [e](https://exemple.org) f")).toEqual([
      { text: "a " },
      { text: "b", style: "strong" },
      { text: " " },
      { text: "c", style: "em" },
      { text: " " },
      { text: "d", style: "em" },
      { text: " " },
      { text: "e", href: "https://exemple.org" },
      { text: " f" },
    ]);
  });

  it("lien interne et ancre", () => {
    expect(parseInline("[compte](/compte) [plus bas](#vos-donnees)")).toEqual([
      { text: "compte", href: "/compte" },
      { text: " " },
      { text: "plus bas", href: "#vos-donnees" },
    ]);
  });

  it("un lien interdit est rendu comme du texte, sans adresse", () => {
    expect(parseInline("[clic](javascript:alert(1))")).toEqual([{ text: "[clic](javascript:alert(1))" }]);
    expect(parseInline("[clic](http://exemple.org)")).toEqual([{ text: "[clic](http://exemple.org)" }]);
  });

  it("un lien suivi d'une parenthèse fermante reste un lien", () => {
    expect(parseInline("(voir [compte](/compte))")).toEqual([{ text: "(voir " }, { text: "compte", href: "/compte" }, { text: ")" }]);
  });

  it("une image ou une balise restent du texte", () => {
    expect(parseInline("![logo](https://exemple.org/a.png)")).toEqual([{ text: "![logo](https://exemple.org/a.png)" }]);
    expect(parseInline("<script>alert(1)</script>")).toEqual([{ text: "<script>alert(1)</script>" }]);
  });

  it("texte vide", () => {
    expect(parseInline("")).toEqual([]);
  });
});

describe("isAllowedHref (FR-2501, § 6)", () => {
  it.each([
    ["https://www.exemple.org/page", true],
    ["HTTPS://exemple.org", true],
    ["/compte", true],
    ["#vos-donnees-personnelles", true],
    ["http://exemple.org", false],
    ["javascript:alert(1)", false],
    ["JavaScript:alert(1)", false],
    ["data:text/html,x", false],
    ["//exemple.org", false],
    ["/\\exemple.org", false],
    ["https://", false],
    ["mailto:club@exemple.org", false],
    ["", false],
    ["https://exemple.org/a b", false],
  ])("%s → %s", (href, ok) => {
    expect(isAllowedHref(href)).toBe(ok);
  });
});

describe("checkRules — contrôles bloquants", () => {
  it("texte correct : aucune erreur", () => {
    expect(checkRules("# Titre\n\nTexte [lien](https://exemple.org).")).toEqual([]);
  });

  it("plus de 30 000 caractères : refusé avec l'excédent", () => {
    const errors = checkRules("a".repeat(RULES_MAX_LENGTH + 12));
    expect(errors).toEqual(["Le texte dépasse la limite de 30 000 caractères (12 caractères en trop)."]);
    expect(checkRules("a".repeat(RULES_MAX_LENGTH + 1))[0]).toContain("(1 caractère en trop)");
    expect(checkRules("a".repeat(RULES_MAX_LENGTH))).toEqual([]);
  });

  it("compte les caractères, pas les unités UTF-16", () => {
    expect(checkRules("🎾".repeat(RULES_MAX_LENGTH))).toEqual([]);
  });

  it("refuse le code HTML, les images et les liens interdits", () => {
    expect(checkRules("<script>alert(1)</script>")).toEqual(["Le code HTML n'est pas accepté : utilisez les boutons de mise en forme."]);
    expect(checkRules("![photo](https://exemple.org/a.png)")).toEqual(["Les images ne sont pas acceptées."]);
    expect(checkRules("[a](http://exemple.org) [b](javascript:x) [c](https://ok.org)")).toEqual([
      "Lien refusé : « http://exemple.org ». Seules les adresses https:// et les pages de l'application sont permises.",
      "Lien refusé : « javascript:x ». Seules les adresses https:// et les pages de l'application sont permises.",
    ]);
  });

  it("un signe « < » isolé reste permis", () => {
    expect(checkRules("Moins de 3 matchs : x < 3.")).toEqual([]);
  });
});

describe("placeholders (FR-2505)", () => {
  it("liste les repères restants, sans doublon ni lien", () => {
    expect(placeholders("[Nom du club] et [lien](https://exemple.org), encore [Nom du club] et [durée de conservation]")).toEqual([
      "[Nom du club]",
      "[durée de conservation]",
    ]);
  });

  it("aucun repère", () => {
    expect(placeholders("Rien à remplacer.")).toEqual([]);
  });
});

describe("checkPublishable (FR-2505, § 6)", () => {
  it("texte prêt : publiable", () => {
    expect(checkPublishable("# Titre\n\nUn paragraphe.")).toEqual([]);
  });

  it("refusé tant qu'il reste des repères, listés", () => {
    expect(checkPublishable("# Titre\n\n[Nom du club] et [durée de conservation].")).toEqual([
      "Remplacez les repères du modèle avant de publier : [Nom du club], [durée de conservation].",
    ]);
  });

  it("règlement vide ou sans paragraphe : refusé", () => {
    const msg = "Le règlement doit contenir au moins un titre et un paragraphe.";
    expect(checkPublishable("")).toEqual([msg]);
    expect(checkPublishable("# Titre seul")).toEqual([msg]);
    expect(checkPublishable("Paragraphe sans titre.")).toEqual([msg]);
  });

  it("cumule les erreurs de contrôle", () => {
    expect(checkPublishable("# T\n\n<b>gras</b>")).toHaveLength(1);
  });
});

describe("headingId, formatVersion", () => {
  it("ancre sans accent ni ponctuation", () => {
    expect(headingId("Vos données personnelles")).toBe("vos-donnees-personnelles");
    expect(headingId("  L'œuvre — « été » !  ")).toBe("l-uvre-ete");
    expect(headingId("***")).toBe("section");
  });

  it("« Version 3 du 12 janvier 2027 »", () => {
    expect(formatVersion(3, new Date("2027-01-12T10:00:00Z"))).toBe("Version 3 du 12 janvier 2027");
    expect(formatVersion(1, new Date("2026-12-31T23:30:00Z"))).toBe("Version 1 du 1 janvier 2027");
  });
});
