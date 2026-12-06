import { describe, expect, it } from "vitest";
import {
  PENDING_REASON_LABEL,
  decideOnDeclaration,
  declaredMessage,
  pairKey,
  validationSettingsChanges,
  type DeclarationContext,
} from "./validation";

const auto: DeclarationContext = {
  mode: "AUTOMATIC",
  opponentConfirmation: false,
  declaredByAdmin: false,
  clubOpponent: false,
  duplicate: false,
};

describe("decideOnDeclaration (spec 024)", () => {
  it("critère 6 : en validation manuelle, rien ne change (attente sans motif)", () => {
    expect(decideOnDeclaration({ ...auto, mode: "MANUAL" })).toEqual({ validate: false, reason: null });
    expect(decideOnDeclaration({ ...auto, mode: "MANUAL", duplicate: true, clubOpponent: true, opponentConfirmation: true })).toEqual({
      validate: false,
      reason: null,
    });
  });

  it("cas limite : la saisie de l'admin est inchangée (« valider maintenant », FR-101)", () => {
    expect(decideOnDeclaration({ ...auto, declaredByAdmin: true })).toEqual({ validate: false, reason: null });
  });

  it("critère 1 : un match contre un extérieur est validé à l'enregistrement (FR-2401)", () => {
    expect(decideOnDeclaration(auto)).toEqual({ validate: true });
  });

  it("un match contre un joueur du club est validé si la confirmation est désactivée (C-2402)", () => {
    expect(decideOnDeclaration({ ...auto, clubOpponent: true })).toEqual({ validate: true });
  });

  it("critère 2 : un doublon probable reste en attente avec son motif (FR-2402)", () => {
    expect(decideOnDeclaration({ ...auto, clubOpponent: true, duplicate: true, opponentConfirmation: true })).toEqual({
      validate: false,
      reason: "DUPLICATE",
    });
  });

  it("critère 3 : avec la confirmation, un match contre un joueur du club attend l'adversaire (FR-2405)", () => {
    expect(decideOnDeclaration({ ...auto, clubOpponent: true, opponentConfirmation: true })).toEqual({
      validate: false,
      reason: "AWAITING_OPPONENT",
    });
  });

  it("la confirmation ne concerne pas un adversaire extérieur", () => {
    expect(decideOnDeclaration({ ...auto, opponentConfirmation: true })).toEqual({ validate: true });
  });
});

describe("pairKey (FR-105)", () => {
  const day = new Date("2026-12-05T00:00:00Z");
  it("ne dépend pas de l'ordre des joueurs", () => {
    expect(pairKey({ playerAId: "a", playerBId: "b", playedOn: day })).toBe("a|b|2026-12-05");
    expect(pairKey({ playerAId: "b", playerBId: "a", playedOn: day })).toBe("a|b|2026-12-05");
  });
  it("n'existe pas contre un adversaire extérieur", () => {
    expect(pairKey({ playerAId: "a", playerBId: null, playedOn: day })).toBeNull();
  });
});

describe("declaredMessage (FR-2403)", () => {
  it("match validé : il compte déjà", () => {
    expect(declaredMessage({ validated: true, reason: null })).toBe("Match enregistré : il compte déjà au classement.");
  });
  it("match qui attend l'adversaire", () => {
    expect(declaredMessage({ validated: false, reason: "AWAITING_OPPONENT" })).toBe(
      "Match envoyé : il comptera dès que votre adversaire l'aura confirmé depuis son accueil.",
    );
  });
  it("autres cas : message d'avant la spec 024", () => {
    expect(declaredMessage({ validated: false, reason: null })).toBe("Match envoyé : il comptera après validation par le club.");
    expect(declaredMessage({ validated: false, reason: "DUPLICATE" })).toBe("Match envoyé : il comptera après validation par le club.");
  });
});

describe("PENDING_REASON_LABEL", () => {
  it("donne un motif lisible pour chaque cas", () => {
    expect(PENDING_REASON_LABEL).toEqual({
      DUPLICATE: "Doublon probable",
      AWAITING_OPPONENT: "Attend la confirmation de l'adversaire",
      OPPONENT_DISPUTE: "Score contesté par l'adversaire",
    });
  });
});

describe("validationSettingsChanges (FR-2407)", () => {
  const manual = { mode: "MANUAL" as const, opponentConfirmation: false };
  it("rien ne change : aucune entrée", () => {
    expect(validationSettingsChanges(manual, manual)).toEqual([]);
  });
  it("activation et désactivation de la validation automatique", () => {
    expect(validationSettingsChanges(manual, { mode: "AUTOMATIC", opponentConfirmation: false })).toEqual(["Validation automatique activée"]);
    expect(validationSettingsChanges({ mode: "AUTOMATIC", opponentConfirmation: false }, manual)).toEqual(["Validation automatique désactivée"]);
  });
  it("option de confirmation par l'adversaire", () => {
    expect(validationSettingsChanges(manual, { mode: "AUTOMATIC", opponentConfirmation: true })).toEqual([
      "Validation automatique activée",
      "Confirmation par l'adversaire activée",
    ]);
    expect(validationSettingsChanges({ mode: "AUTOMATIC", opponentConfirmation: true }, { mode: "AUTOMATIC", opponentConfirmation: false })).toEqual([
      "Confirmation par l'adversaire désactivée",
    ]);
  });
});
