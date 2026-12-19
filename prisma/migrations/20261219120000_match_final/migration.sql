-- AlterTable (spec 022 : bonus titre de tournoi)
ALTER TABLE "Match" ADD COLUMN     "final" BOOLEAN NOT NULL DEFAULT false;
