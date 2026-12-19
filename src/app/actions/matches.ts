"use server";
import { revalidatePath } from "next/cache";
import type { MatchKind } from "@prisma/client";
import { isMatchType, type MatchType } from "@/scoring";
import { assertNotViewAs, requireAdmin, requireUser } from "@/server/auth/session";
import {
  cancelMatch,
  confirmMatch,
  declareMatch,
  disputeMatch,
  refuseMatch,
  setMatchFinal,
  setMatchType,
  validateMatches,
  validateSeasonQueue,
} from "@/server/services/matches";
import { markAutoValidatedSeen } from "@/server/services/dashboard";
import { declaredMessage } from "@/matches/validation";
import { db } from "@/server/db";
import { UserError } from "@/server/services/common";
import { safeReturnQuery } from "@/listing";
import { run, str } from "./util";

/** Spec 020, FR-2050 : retour sur la file avec les mêmes filtres, tri et page (jamais une adresse libre). */
const queue = (fd: FormData | undefined) => `/admin/matchs${fd ? safeReturnQuery(str(fd, "retour")) : ""}`;

/** FR-100 / FR-101 */
export async function declareMatchAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const back = isAdmin ? "/admin/matchs/nouveau" : "/matchs/nouveau";
  const sets = [1, 2, 3]
    .map((i) => [str(fd, `s${i}a`), str(fd, `s${i}b`)] as const)
    .filter(([a, b]) => a !== "" && b !== "")
    .map(([a, b], idx, arr) =>
      idx === 2 && idx === arr.length - 1 && Math.max(Number(a), Number(b)) >= 10 ? `${a}-${b}` : `${a}/${b}`,
    );
  await run(back, async () => {
    assertNotViewAs(user); // spec 026, FR-2620
    const outcome = await declareMatch(user, {
      seasonId: str(fd, "seasonId"),
      playerAId: str(fd, "playerAId") || undefined,
      playedOn: str(fd, "playedOn"),
      opponentType: str(fd, "opponentType") === "external" ? "external" : "club",
      opponentId: str(fd, "opponentId") || undefined,
      externalLabel: str(fd, "externalLabel"),
      externalRanking: str(fd, "externalRanking"),
      result: str(fd, "result") === "LOSS" ? "LOSS" : "WIN",
      kind: (["NORMAL", "WALKOVER", "RETIREMENT"].includes(str(fd, "kind"))
        ? str(fd, "kind")
        : "NORMAL") as MatchKind,
      score: sets.join(" "),
      // spec 027, FR-2700 : une valeur inconnue est refusée plutôt que lue comme une compétition
      type: matchTypeOf(fd),
      tournament: str(fd, "inTournament") === "on" ? str(fd, "tournament") : "",
      final: str(fd, "inTournament") === "on" && str(fd, "final") === "on",
      validateNow: isAdmin && str(fd, "validateNow") === "on",
    });
    revalidatePath("/", "layout");
    // spec 024, FR-2403 : le joueur sait si son match compte déjà
    return isAdmin ? "Match enregistré." : declaredMessage(outcome);
  });
}

function matchTypeOf(fd: FormData): MatchType {
  const raw = str(fd, "matchType") || "COMPETITION";
  if (!isMatchType(raw)) throw new UserError("Type de match invalide.");
  return raw;
}

/** Spec 027, FR-2711 : corriger le type d'un match en attente. */
export async function setTypeAction(matchId: string, type: MatchType, fd?: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(queue(fd), async () => {
    if (!isMatchType(type)) throw new UserError("Type de match invalide.");
    await setMatchType(admin, matchId, type);
    return "Type du match corrigé.";
  });
}

/** FR-103 */
export async function validateMatchesAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const ids = fd.getAll("matchId").filter((v): v is string => typeof v === "string");
  await run(queue(fd), async () => {
    await validateMatches(admin, ids);
    revalidatePath("/", "layout");
    return ids.length > 1 ? `${ids.length} matchs validés.` : "Match validé.";
  });
}

/** Validation d'un seul match (bouton de ligne), indépendamment des cases cochées. */
export async function validateOneAction(matchId: string, fd?: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(queue(fd), async () => {
    await validateMatches(admin, [matchId]);
    revalidatePath("/", "layout");
    return "Match validé.";
  });
}

/** Spec 022, FR-2209 : marquer ou démarquer la finale d'un match en attente. */
export async function setFinalAction(matchId: string, final: boolean, fd?: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(queue(fd), async () => {
    await setMatchFinal(admin, matchId, final);
    return final ? "Match marqué comme finale." : "Mention « Finale » retirée.";
  });
}

export async function refuseMatchAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(queue(fd), async () => {
    await refuseMatch(admin, str(fd, "matchId"), str(fd, "reason"));
    return "Match refusé.";
  });
}

/** FR-107 */
export async function cancelMatchAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(queue(fd), async () => {
    await cancelMatch(admin, str(fd, "matchId"));
    revalidatePath("/", "layout");
    return "Match annulé.";
  });
}

/** Spec 024, FR-2405 : l'adversaire confirme le match depuis son accueil. */
export async function confirmMatchAction(matchId: string): Promise<void> {
  const user = await requireUser();
  await run("/accueil", async () => {
    assertNotViewAs(user);
    await confirmMatch(user, matchId);
    revalidatePath("/", "layout");
    return "Match confirmé : il compte au classement.";
  });
}

/** Spec 024, FR-2405 : « Ce n'est pas le bon score » : le match revient au club. */
export async function disputeMatchAction(matchId: string): Promise<void> {
  const user = await requireUser();
  await run("/accueil", async () => {
    assertNotViewAs(user);
    await disputeMatch(user, matchId);
    revalidatePath("/", "layout");
    return "Désaccord transmis au club : il vérifiera le match.";
  });
}

/** Spec 024, FR-2406 : « Valider les N matchs en attente » depuis la page de la saison. */
export async function validateSeasonQueueAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const season = await db.season.findUniqueOrThrow({ where: { id: str(fd, "seasonId") } });
  await run(`/admin/saisons/${season.slug}`, async () => {
    const n = await validateSeasonQueue(admin, season.id);
    revalidatePath("/", "layout");
    return n > 1 ? `${n} matchs validés.` : "Match validé.";
  });
}

/** Spec 024, FR-2408 : remet à zéro le compteur des matchs validés automatiquement. */
export async function markAutoValidatedSeenAction(): Promise<void> {
  const admin = await requireAdmin();
  await run("/admin", async () => {
    await markAutoValidatedSeen(admin);
    return "Matchs validés automatiquement marqués comme vus.";
  });
}
