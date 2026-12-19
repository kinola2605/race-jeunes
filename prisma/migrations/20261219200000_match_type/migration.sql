-- Spec 027 : type de match (compétition, match libre, entraînement). Les matchs existants deviennent
-- « Compétition » (FR-2702) : aucun point ne change.
CREATE TYPE "MatchType" AS ENUM ('COMPETITION', 'FREE', 'TRAINING');

ALTER TABLE "Match" ADD COLUMN "type" "MatchType" NOT NULL DEFAULT 'COMPETITION';
