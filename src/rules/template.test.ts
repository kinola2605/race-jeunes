import { describe, expect, it } from "vitest";
import { RULES_TEMPLATE, PRIVACY_ANCHOR } from "./template";
import { checkPublishable, checkRules, parseRules, placeholders } from "./markdown";

describe("modèle de règlement (FR-2504)", () => {
  const blocks = parseRules(RULES_TEMPLATE);

  it("trois parties, dans l'ordre", () => {
    const parts = blocks.filter((b) => b.kind === "h1").map((b) => ("id" in b ? b.content.map((c) => c.text).join("") : ""));
    expect(parts).toEqual(["La compétition", "Utiliser l'application", "Vos données personnelles"]);
  });

  it("l'ancre de la partie données personnelles est celle visée par « Mes données » (FR-2514)", () => {
    expect(blocks.some((b) => "id" in b && b.id === PRIVACY_ANCHOR)).toBe(true);
  });

  it("aucune erreur de syntaxe ; les repères attendus sont présents", () => {
    expect(checkRules(RULES_TEMPLATE)).toEqual([]);
    const left = placeholders(RULES_TEMPLATE);
    expect(left).toEqual(expect.arrayContaining(["[Nom du club]", "[adresse e-mail de contact du club]", "[durée de conservation]"]));
  });

  it("publication refusée tant que les repères restent, permise une fois remplacés", () => {
    expect(checkPublishable(RULES_TEMPLATE)[0]).toMatch(/^Remplacez les repères du modèle avant de publier : \[Nom du club\]/);
    const filled = RULES_TEMPLATE.replace(/\[[^\]\n]+\](?!\()/g, "XX");
    expect(checkPublishable(filled)).toEqual([]);
  });

  it("décrit ce que l'application fait réellement (constitution III)", () => {
    for (const fact of ["pseudo", "aucune photo", "aucun cookie de suivi", "5 ans", "Mes données"]) {
      expect(RULES_TEMPLATE.toLowerCase()).toContain(fact.toLowerCase());
    }
  });

  it("aucune adresse e-mail ni aucun lien non sécurisé", () => {
    expect(RULES_TEMPLATE).not.toMatch(/[\w.-]+@[\w-]+\.[a-z]{2,}/i);
    expect(RULES_TEMPLATE).not.toContain("http://");
  });
});
