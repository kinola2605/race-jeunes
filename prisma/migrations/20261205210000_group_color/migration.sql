-- spec 021 : couleur des groupes. Migration additive : les groupes existants restent sans couleur (C-06).

-- AlterTable
ALTER TABLE "SeasonGroup" ADD COLUMN "color" TEXT;
