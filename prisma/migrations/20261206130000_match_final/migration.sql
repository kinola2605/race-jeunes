-- Spec 022 : un match de tournoi peut être marqué « Finale ». Migration additive : les matchs existants ne sont pas des finales.
ALTER TABLE "Match" ADD COLUMN "isFinal" BOOLEAN NOT NULL DEFAULT false;
