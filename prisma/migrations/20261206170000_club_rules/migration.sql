-- Spec 025 : règlement du club (versions publiées, brouillon unique, dernière version lue par joueur).
-- Migration additive : aucune donnée existante n'est modifiée.
CREATE TABLE "RulesVersion" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT,
    "publishedByPseudo" TEXT NOT NULL,

    CONSTRAINT "RulesVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RulesVersion_version_key" ON "RulesVersion"("version");

CREATE TABLE "RulesDraft" (
    "id" TEXT NOT NULL DEFAULT 'club',
    "content" TEXT NOT NULL,
    "basedOn" INTEGER,
    "updatedByPseudo" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RulesDraft_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "User" ADD COLUMN "rulesSeenVersion" INTEGER;
