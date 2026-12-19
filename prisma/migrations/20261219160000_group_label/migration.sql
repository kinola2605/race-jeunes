-- spec 023 : libellé des groupes de la saison (« Groupe » ou « Catégorie »)
CREATE TYPE "GroupLabel" AS ENUM ('GROUP', 'CATEGORY');

ALTER TABLE "Season" ADD COLUMN     "groupLabel" "GroupLabel" NOT NULL DEFAULT 'GROUP';
