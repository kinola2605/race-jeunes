import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { db } from "@/server/db";
import { keyedDigest } from "@/server/auth/secret";
import { ensureSessionSecret } from "@/server/auth/stored-secret";
import { UserError } from "@/server/services/common";

export const SESSION_COOKIE = "race_session";
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  pseudo: string;
  role: Role;
  mustChangePassword: boolean;
  ranking: string | null;
  /** spec 007 : avatar choisi (« icône:couleur ») ou null */
  avatar: string | null;
  /** spec 026 : admin qui regarde l'application comme ce joueur (mode joueur, lecture seule) ; null sinon */
  viewedBy: { id: string; pseudo: string } | null;
}

/** Spec 026, FR-2620 : message des actions refusées en mode joueur. */
export const VIEW_AS_REFUSED = "Mode joueur : cette action est désactivée. Revenez à l'administration pour agir.";

/** Empreinte HMAC du jeton (seule valeur stockée en base). */
function digest(token: string): string {
  return keyedDigest("session", token);
}

function secureCookie(): boolean {
  if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === "true";
  return process.env.NODE_ENV === "production";
}

export async function createSession(userId: string): Promise<void> {
  await ensureSessionSecret();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.session.create({ data: { id: digest(token), userId, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie(),
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  await ensureSessionSecret();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: digest(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Révoque toutes les sessions d'un utilisateur, sauf éventuellement la session courante. */
export async function revokeSessions(userId: string, keepCurrent = false): Promise<void> {
  await ensureSessionSecret();
  let keep: string | undefined;
  if (keepCurrent) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    keep = token ? digest(token) : undefined;
  }
  await db.session.deleteMany({ where: { userId, ...(keep ? { NOT: { id: keep } } : {}) } });
}

/** Session courante (ligne en base), ou null. */
async function currentSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  await ensureSessionSecret();
  return db.session.findUnique({ where: { id: digest(token) }, include: { user: true, viewAs: true } });
}

/**
 * Utilisateur de la session courante, ou null (session absente, expirée ou compte désactivé).
 * Spec 026 : en mode joueur, c'est le joueur regardé qui est renvoyé, avec `viewedBy` = l'admin.
 * Sans mise en cache : pour les actions qui changent le mode joueur, dont la page de destination est rendue
 * dans la même requête (le résultat mis en cache serait périmé).
 */
export async function loadSessionUser(): Promise<SessionUser | null> {
  const session = await currentSession();
  if (!session) return null;
  if (session.expiresAt < new Date() || session.user.status !== "ACTIVE") {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  const { user, viewAs } = session;
  if (session.viewAsUserId) {
    // FR-2601, FR-2605 : seul un admin regarde, et seulement un joueur actif ; sinon le mode joueur s'arrête.
    if (user.role === "ADMIN" && viewAs && viewAs.role === "PLAYER" && viewAs.status === "ACTIVE") {
      return {
        id: viewAs.id,
        pseudo: viewAs.pseudo,
        role: viewAs.role,
        mustChangePassword: false, // FR-2612
        ranking: viewAs.ranking,
        avatar: viewAs.avatar,
        viewedBy: { id: user.id, pseudo: user.pseudo },
      };
    }
    await db.session.update({ where: { id: session.id }, data: { viewAsUserId: null } }).catch(() => undefined);
  }
  return { id: user.id, pseudo: user.pseudo, role: user.role, mustChangePassword: user.mustChangePassword, ranking: user.ranking, avatar: user.avatar, viewedBy: null };
}

/** Utilisateur de la session courante, lu une fois par requête. */
export const getSessionUser = cache(loadSessionUser);

/** Spec 026, FR-2620 : refuse une écriture faite en mode joueur (erreur métier affichée par run/attempt). */
export function assertNotViewAs(user: SessionUser): void {
  if (user.viewedBy) throw new UserError(VIEW_AS_REFUSED);
}

/** Spec 026 : ouvre (playerId) ou ferme (null) le mode joueur sur la session courante. */
export async function setViewAs(playerId: string | null): Promise<void> {
  const session = await currentSession();
  if (!session) return;
  await db.session.update({ where: { id: session.id }, data: { viewAsUserId: playerId } });
}

/** Exige une session ; un mot de passe temporaire renvoie vers le changement obligatoire (FR-005). */
export async function requireUser(options: { allowTemporary?: boolean } = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  if (user.mustChangePassword && !options.allowTemporary) redirect("/mot-de-passe");
  return user;
}

/** Exige un admin (vérification serveur, constitution VI). */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/acces-refuse");
  return user;
}
