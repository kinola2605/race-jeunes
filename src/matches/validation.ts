/**
 * Spec 024 — validation automatique des matchs déclarés, réglable par saison.
 * Logique pure (aucune dépendance à la base ni au framework) : les services serveur l'appliquent dans la
 * transaction de la déclaration.
 */

/** Mêmes valeurs que les enums Prisma `MatchValidationMode` et `PendingReason`. */
export type ValidationMode = "MANUAL" | "AUTOMATIC";
export type PendingReason = "DUPLICATE" | "AWAITING_OPPONENT" | "OPPONENT_DISPUTE";

export interface DeclarationContext {
  /** réglage de la saison (FR-2400) */
  mode: ValidationMode;
  /** option « Confirmation par l'adversaire » (FR-2405) */
  opponentConfirmation: boolean;
  /** saisie de l'admin : inchangée, il choisit déjà « valider maintenant » (FR-101) */
  declaredByAdmin: boolean;
  /** adversaire du club (et non extérieur) */
  clubOpponent: boolean;
  /** doublon probable : même paire, même date, déjà saisi (FR-105) */
  duplicate: boolean;
}

export type Decision = { validate: true } | { validate: false; reason: PendingReason | null };

/** FR-2401, FR-2402, FR-2405 : valider à l'enregistrement, ou laisser en attente (avec le motif éventuel). */
export function decideOnDeclaration(c: DeclarationContext): Decision {
  if (c.declaredByAdmin || c.mode === "MANUAL") return { validate: false, reason: null };
  if (c.duplicate) return { validate: false, reason: "DUPLICATE" };
  if (c.opponentConfirmation && c.clubOpponent) return { validate: false, reason: "AWAITING_OPPONENT" };
  return { validate: true };
}

/** FR-105 : clé « même paire, même date » (sans ordre des joueurs) ; null contre un adversaire extérieur. */
export function pairKey(m: { playerAId: string; playerBId: string | null; playedOn: Date }): string | null {
  if (!m.playerBId) return null;
  return [m.playerAId, m.playerBId].sort().join("|") + "|" + m.playedOn.toISOString().slice(0, 10);
}

/** FR-2402 : motif affiché à l'admin dans la file de validation. */
export const PENDING_REASON_LABEL: Record<PendingReason, string> = {
  DUPLICATE: "Doublon probable",
  AWAITING_OPPONENT: "Attend la confirmation de l'adversaire",
  OPPONENT_DISPUTE: "Score contesté par l'adversaire",
};

/** FR-2403 : message du joueur après l'envoi. */
export function declaredMessage(outcome: { validated: boolean; reason: PendingReason | null }): string {
  if (outcome.validated) return "Match enregistré : il compte déjà au classement.";
  if (outcome.reason === "AWAITING_OPPONENT")
    return "Match envoyé : il comptera dès que votre adversaire l'aura confirmé depuis son accueil.";
  return "Match envoyé : il comptera après validation par le club.";
}

export interface ValidationSettings {
  mode: ValidationMode;
  opponentConfirmation: boolean;
}

/** FR-2407 : actions du journal pour un changement de réglage (vide si rien ne change). */
export function validationSettingsChanges(before: ValidationSettings, after: ValidationSettings): string[] {
  const out: string[] = [];
  if (before.mode !== after.mode)
    out.push(after.mode === "AUTOMATIC" ? "Validation automatique activée" : "Validation automatique désactivée");
  if (before.opponentConfirmation !== after.opponentConfirmation)
    out.push(after.opponentConfirmation ? "Confirmation par l'adversaire activée" : "Confirmation par l'adversaire désactivée");
  return out;
}
