import "server-only";
import { setViewAs } from "@/server/auth/session";
import { type Actor, UserError, assertAdmin, audit, db } from "./common";

/** Spec 026, FR-2600 à FR-2602, FR-2630 : l'admin ouvre le mode joueur (lecture seule) sur un joueur actif. */
export async function startViewAs(actor: Actor, playerId: string): Promise<{ pseudo: string }> {
  assertAdmin(actor);
  const player = await db.user.findUnique({ where: { id: playerId }, select: { id: true, pseudo: true, role: true, status: true } });
  if (!player || player.role !== "PLAYER") throw new UserError("Joueur introuvable.");
  if (player.status !== "ACTIVE") throw new UserError("Ce compte est désactivé : le mode joueur est indisponible.");
  await setViewAs(player.id);
  await audit(db, actor, "Mode joueur", "Entrée en mode joueur", player.pseudo);
  return { pseudo: player.pseudo };
}

/** Spec 026, FR-2604, FR-2630 : retour à l'administration. */
export async function stopViewAs(admin: { id: string; pseudo: string }, playerPseudo: string): Promise<void> {
  await setViewAs(null);
  await audit(db, { ...admin, role: "ADMIN" }, "Mode joueur", "Sortie du mode joueur", playerPseudo);
}
