-- Spec 026 : mode joueur depuis l'administration (aperçu en lecture seule, porté par la session de l'admin).
-- Migration additive : aucune donnée existante n'est modifiée.
ALTER TABLE "Session" ADD COLUMN "viewAsUserId" TEXT;

CREATE INDEX "Session_viewAsUserId_idx" ON "Session"("viewAsUserId");

ALTER TABLE "Session" ADD CONSTRAINT "Session_viewAsUserId_fkey" FOREIGN KEY ("viewAsUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
