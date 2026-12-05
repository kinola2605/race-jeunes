-- spec 019 : groupes de joueurs dans une saison. Migration additive : les saisons existantes restent sans groupe.

-- CreateEnum
CREATE TYPE "GroupVisibility" AS ENUM ('ALL', 'OWN');

-- AlterTable
ALTER TABLE "Season" ADD COLUMN "groupVisibility" "GroupVisibility" NOT NULL DEFAULT 'ALL';

-- CreateTable
CREATE TABLE "SeasonGroup" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeasonGroup_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN "groupId" TEXT;

-- CreateIndex
CREATE INDEX "SeasonGroup_seasonId_position_idx" ON "SeasonGroup"("seasonId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "SeasonGroup_seasonId_nameKey_key" ON "SeasonGroup"("seasonId", "nameKey");

-- CreateIndex
CREATE INDEX "Enrollment_groupId_idx" ON "Enrollment"("groupId");

-- AddForeignKey
ALTER TABLE "SeasonGroup" ADD CONSTRAINT "SeasonGroup_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SeasonGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
