-- Spec 024 : validation automatique des matchs déclarés, réglable par saison.
-- Migration additive : les saisons existantes restent en validation manuelle, aucun match n'est modifié.
CREATE TYPE "MatchValidationMode" AS ENUM ('MANUAL', 'AUTOMATIC');
CREATE TYPE "PendingReason" AS ENUM ('DUPLICATE', 'AWAITING_OPPONENT', 'OPPONENT_DISPUTE');

ALTER TABLE "Season" ADD COLUMN "validationMode" "MatchValidationMode" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN "opponentConfirmation" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Match" ADD COLUMN "autoValidated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "pendingReason" "PendingReason";

ALTER TABLE "User" ADD COLUMN "autoValidatedSeenAt" TIMESTAMP(3);
