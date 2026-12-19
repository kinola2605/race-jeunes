import "server-only";
import type { MatchKind, MatchType, PendingReason, Prisma } from "@prisma/client";
import { MATCH_TYPE_LABEL, checkMatchScore, isRanking, overWeeklyCap, parseScore, tournamentKey } from "@/scoring";
import { choiceFilter, dateFilter, paginate, textFilter, type ListState } from "@/listing";
import { decideOnDeclaration, pairKey } from "@/matches/validation";
import { SYSTEM_ACTOR, UserError, assertAdmin, audit, db, type Actor, type Tx } from "./common";
import { computeEntries, latestPublished, referenceRanking } from "./scoring";
import { assertWritable } from "./seasons";

export interface DeclareMatchInput {
  seasonId: string;
  /** joueur côté A ; ignoré pour un joueur (c'est lui-même) */
  playerAId?: string;
  playedOn: string;
  opponentType: "club" | "external";
  opponentId?: string;
  externalLabel?: string;
  externalRanking?: string;
  result: "WIN" | "LOSS";
  kind: MatchKind;
  /** spec 027 : compétition par défaut (FR-2700) */
  type?: MatchType;
  score?: string;
  /** nom du tournoi, vide = hors tournoi (spec 006) */
  tournament?: string;
  /** finale du tournoi (spec 022, FR-2200) */
  final?: boolean;
  validateNow?: boolean;
}

/** Spec 022, § 6 */
export const FINAL_WITHOUT_TOURNAMENT = "Une finale appartient à un tournoi : indiquez son nom.";

/** Spec 027, FR-2701 */
export const TOURNAMENT_OUTSIDE_COMPETITION = "Seul un match de compétition se joue en tournoi.";
/** Spec 027, § 6 */
export const TRAINING_WALKOVER = "Un match d'entraînement ne se gagne pas par forfait.";

/** Spec 027 : contrôles serveur du type de match (constitution VI). */
function assertTypeAllowed(type: MatchType, kind: MatchKind, tournament: string | null): void {
  if (type !== "COMPETITION" && tournament !== null) throw new UserError(TOURNAMENT_OUTSIDE_COMPETITION);
  if (type === "TRAINING" && kind === "WALKOVER") throw new UserError(TRAINING_WALKOVER);
}

/** Spec 024 : ce qu'est devenu le match à l'enregistrement. */
export interface DeclareOutcome {
  id: string;
  /** validé tout de suite (saisie de l'admin avec « valider maintenant » ou validation automatique) */
  validated: boolean;
  /** motif d'attente malgré la validation automatique */
  reason: PendingReason | null;
}

/** FR-100, FR-101, FR-108 ; spec 024, FR-2401 et FR-2402 */
export async function declareMatch(actor: Actor, input: DeclareMatchInput): Promise<DeclareOutcome> {
  const isAdmin = actor.role === "ADMIN";
  const playerAId = isAdmin ? input.playerAId : actor.id;
  if (!playerAId) throw new UserError("Choisissez le joueur.");

  const playedOn = new Date(input.playedOn + "T00:00:00Z");
  if (Number.isNaN(playedOn.getTime())) throw new UserError("Date invalide.");
  if (playedOn.getTime() > Date.now() + 24 * 3600 * 1000) throw new UserError("La date du match est dans le futur.");

  let score: string | null = null;
  if (input.kind !== "WALKOVER") {
    const parsed = parseScore(input.score ?? "", { lastSetInProgress: input.kind === "RETIREMENT" });
    if (!parsed.ok) throw new UserError(parsed.error);
    const coherent = checkMatchScore(parsed.sets, input.kind === "RETIREMENT" ? "RETIREMENT" : "NORMAL", input.result);
    if (!coherent.ok) throw new UserError(coherent.error);
    score = parsed.normalized;
  }

  const tournament = (input.tournament ?? "").trim().replace(/\s+/g, " ") || null;
  if (tournament !== null && (tournament.length < 2 || tournament.length > 80)) throw new UserError("Nom du tournoi : 2 à 80 caractères.");
  const final = input.final === true;
  if (final && tournament === null) throw new UserError(FINAL_WITHOUT_TOURNAMENT);
  const type: MatchType = input.type ?? "COMPETITION";
  assertTypeAllowed(type, input.kind, tournament);

  let playerBId: string | null = null;
  let externalLabel: string | null = null;
  let externalRanking: string | null = null;
  if (input.opponentType === "club") {
    if (!input.opponentId) throw new UserError("Choisissez l'adversaire.");
    if (input.opponentId === playerAId) throw new UserError("Un joueur ne peut pas jouer contre lui-même.");
    playerBId = input.opponentId;
  } else {
    externalLabel = (input.externalLabel ?? "").trim();
    if (externalLabel.length < 2 || externalLabel.length > 80) throw new UserError("Libellé de l'adversaire : 2 à 80 caractères.");
    if (!isRanking(input.externalRanking)) throw new UserError("Classement de l'adversaire invalide.");
    externalRanking = input.externalRanking;
  }

  const id = await db.$transaction(async (tx) => {
    const season = await tx.season.findUniqueOrThrow({ where: { id: input.seasonId } });
    assertWritable(season);
    if (season.status !== "OPEN") throw new UserError("La saison n'est pas ouverte.");
    const enrolled = await tx.enrollment.findMany({
      where: { seasonId: season.id, userId: { in: [playerAId, ...(playerBId ? [playerBId] : [])] } },
    });
    if (!enrolled.some((e) => e.userId === playerAId)) throw new UserError("Ce joueur n'est pas engagé dans la saison.");
    if (playerBId && !enrolled.some((e) => e.userId === playerBId)) throw new UserError("L'adversaire n'est pas engagé dans la saison.");

    const match = await tx.match.create({
      data: {
        seasonId: season.id,
        playedOn,
        playerAId,
        playerBId,
        externalLabel,
        externalRanking,
        winner: input.result === "WIN" ? "A" : "B",
        score,
        kind: input.kind,
        type,
        tournament,
        final,
        createdById: actor.id,
      },
      include: { playerA: true, playerB: true },
    });
    const label = `${match.playerA.pseudo} vs ${match.playerB?.pseudo ?? "Ext. " + externalLabel}`;
    // Saisie de l'admin ou déclaration d'un joueur : les deux figurent au journal.
    await audit(tx, actor, "Match", isAdmin ? "Match saisi" : "Match déclaré", label, {
      season: season.slug,
      score,
      tournament,
      ...(final ? { final } : {}),
      ...(type !== "COMPETITION" ? { type: MATCH_TYPE_LABEL[type] } : {}),
    });
    if (isAdmin) {
      if (input.validateNow) await validateInTx(tx, actor, match.id);
      return { id: match.id, validated: input.validateNow === true, reason: null };
    }

    // Spec 024 : validation automatique selon le réglage de la saison, avec les garde-fous de FR-2402.
    const key = pairKey(match);
    const duplicate =
      key !== null &&
      (await tx.match.findMany({
        where: {
          seasonId: season.id,
          id: { not: match.id },
          playedOn,
          status: { in: ["PENDING", "VALIDATED"] },
          OR: [
            { playerAId, playerBId },
            { playerAId: playerBId!, playerBId: playerAId },
          ],
        },
        select: { id: true },
      })).length > 0;
    const decision = decideOnDeclaration({
      mode: season.validationMode,
      opponentConfirmation: season.opponentConfirmation,
      declaredByAdmin: false,
      clubOpponent: playerBId !== null,
      duplicate,
    });
    if (decision.validate) {
      await validateInTx(tx, SYSTEM_ACTOR, match.id, { auto: true, declaredBy: actor.pseudo });
      return { id: match.id, validated: true, reason: null };
    }
    if (decision.reason) await tx.match.update({ where: { id: match.id }, data: { pendingReason: decision.reason } });
    return { id: match.id, validated: false, reason: decision.reason };
  });
  return id;
}

interface AutoValidation {
  /** spec 024 : validation sans l'admin, tracée « Match validé automatiquement » */
  auto: true;
  /** pseudo du joueur dont l'action a déclenché la validation (déclaration ou confirmation) */
  declaredBy: string;
  /** confirmation par l'adversaire (FR-2405) plutôt que validation à la déclaration */
  confirmedBy?: string;
}

/** Validation d'un match en attente : même calcul pour l'admin et pour la validation automatique (FR-2401). */
async function validateInTx(tx: Tx, actor: Actor, matchId: string, auto?: AutoValidation): Promise<void> {
  const match = await tx.match.findUnique({ where: { id: matchId }, include: { season: true, playerA: true, playerB: true } });
  if (!match) throw new UserError("Match introuvable.");
  assertWritable(match.season);
  if (match.status !== "PENDING") throw new UserError("Ce match n'est plus en attente.");
  const published = await latestPublished(tx, match.seasonId);
  if (!published) throw new UserError("Aucun barème publié pour cette saison.");
  const rankingA = await referenceRanking(tx, match.seasonId, match.playerAId, match.playedOn);
  const rankingB = match.playerBId ? await referenceRanking(tx, match.seasonId, match.playerBId, match.playedOn) : match.externalRanking;
  const updated = await tx.match.update({
    where: { id: match.id },
    data: {
      status: "VALIDATED",
      validatedById: auto ? null : actor.id,
      validatedAt: new Date(),
      rankingA,
      rankingB,
      autoValidated: auto !== undefined,
      pendingReason: null,
    },
  });
  const entries = computeEntries(published.parsed, updated);
  for (const e of entries) {
    await tx.pointsEntry.create({
      data: {
        matchId: match.id,
        userId: e.userId,
        ruleSetId: published.id,
        points: e.points,
        gap: e.gap,
        isPerf: e.isPerf,
        won: e.won,
        breakdown: e.breakdown as unknown as Prisma.InputJsonValue,
      },
    });
  }
  await audit(
    tx,
    actor,
    "Match",
    auto ? "Match validé automatiquement" : "Match validé",
    `${match.playerA.pseudo} vs ${match.playerB?.pseudo ?? "Ext. " + match.externalLabel}`,
    {
      season: match.season.slug,
      ruleSetVersion: published.version,
      points: entries.map((e) => e.points),
      // FR-2407 : par le système, à la suite de la déclaration (ou de la confirmation) du joueur
      ...(auto ? { declaredBy: auto.declaredBy, ...(auto.confirmedBy ? { confirmedBy: auto.confirmedBy } : {}) } : {}),
    },
  );
}

/** FR-103 */
export async function validateMatches(actor: Actor, matchIds: string[]): Promise<void> {
  assertAdmin(actor);
  if (matchIds.length === 0) throw new UserError("Sélectionnez au moins un match.");
  await db.$transaction(async (tx) => {
    for (const id of matchIds) await validateInTx(tx, actor, id);
  });
}

/**
 * Spec 024, FR-2406 : valide en lot la file d'une saison (bouton de la page de la saison). Seuls les matchs en
 * attente sans motif et hors doublon probable sont pris ; la liste est calculée ici, jamais reçue du client.
 */
export async function validateSeasonQueue(actor: Actor, seasonId: string): Promise<number> {
  assertAdmin(actor);
  const ids = await queueToValidate(seasonId);
  if (ids.length === 0) throw new UserError("Aucun match à valider en lot.");
  await validateMatches(actor, ids);
  return ids.length;
}

/** Matchs en attente d'une saison ouverte validables en lot : sans motif d'attente, hors doublon probable. */
export async function queueToValidate(seasonId: string): Promise<string[]> {
  const pending = await pendingMatches(seasonId);
  const duplicates = findDuplicates(pending, await matchesOfSeason(seasonId));
  return pending.filter((m) => m.pendingReason === null && !duplicates.has(m.id)).map((m) => m.id);
}

/** Spec 024, FR-2405 : match en attente de la confirmation de cet adversaire, dans une saison ouverte. */
async function awaitingFrom(tx: Tx, actor: Actor, matchId: string) {
  const m = await tx.match.findUnique({ where: { id: matchId }, include: { season: true, playerA: true, playerB: true } });
  // même message pour un match d'un autre joueur ou un identifiant forgé : rien n'est révélé
  if (!m || m.playerBId !== actor.id || m.pendingReason !== "AWAITING_OPPONENT" || m.status !== "PENDING")
    throw new UserError("Ce match n'attend pas votre confirmation.");
  assertWritable(m.season);
  if (m.season.status !== "OPEN") throw new UserError("La saison n'est pas ouverte.");
  return m;
}

/** FR-2405 : l'adversaire confirme : le match est validé (même calcul que l'admin). */
export async function confirmMatch(actor: Actor, matchId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const m = await awaitingFrom(tx, actor, matchId);
    await audit(tx, actor, "Match", "Match confirmé par l'adversaire", `${m.playerA.pseudo} vs ${m.playerB!.pseudo}`, { season: m.season.slug });
    await validateInTx(tx, SYSTEM_ACTOR, m.id, { auto: true, declaredBy: m.playerA.pseudo, confirmedBy: actor.pseudo });
  });
}

/** FR-2405 : l'adversaire conteste : le match revient dans la file de l'admin avec le motif. */
export async function disputeMatch(actor: Actor, matchId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const m = await awaitingFrom(tx, actor, matchId);
    await tx.match.update({ where: { id: m.id }, data: { pendingReason: "OPPONENT_DISPUTE" } });
    await audit(tx, actor, "Match", "Score contesté par l'adversaire", `${m.playerA.pseudo} vs ${m.playerB!.pseudo}`, { season: m.season.slug, score: m.score });
  });
}

/** FR-2405 : matchs que ce joueur doit confirmer (saisons ouvertes), du plus ancien au plus récent. */
export async function matchesToConfirm(userId: string) {
  return db.match.findMany({
    where: { playerBId: userId, status: "PENDING", pendingReason: "AWAITING_OPPONENT", season: { status: "OPEN" } },
    include: matchInclude,
    orderBy: [{ playedOn: "asc" }, { createdAt: "asc" }],
  });
}

export async function refuseMatch(actor: Actor, matchId: string, reason: string): Promise<void> {
  assertAdmin(actor);
  const r = reason.trim();
  if (r.length < 3 || r.length > 200) throw new UserError("Motif : 3 à 200 caractères.");
  await db.$transaction(async (tx) => {
    const m = await tx.match.findUniqueOrThrow({ where: { id: matchId }, include: { season: true, playerA: true } });
    assertWritable(m.season);
    if (m.status !== "PENDING") throw new UserError("Ce match n'est plus en attente.");
    await tx.match.update({ where: { id: matchId }, data: { status: "REFUSED", refusalReason: r } });
    await audit(tx, actor, "Match", "Match refusé", `${m.playerA.pseudo} · ${m.id.slice(-6)}`, { reason: r });
  });
}

/** Spec 022, FR-2209 : l'admin corrige la case « Finale » d'un match en attente, avant de le valider. */
export async function setMatchFinal(actor: Actor, matchId: string, final: boolean): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const m = await tx.match.findUniqueOrThrow({ where: { id: matchId }, include: { season: true, playerA: true, playerB: true } });
    assertWritable(m.season);
    if (m.status !== "PENDING") throw new UserError("Ce match n'est plus en attente : annulez-le et ressaisissez-le.");
    if (final && !m.tournament) throw new UserError(FINAL_WITHOUT_TOURNAMENT);
    if (m.final === final) return;
    await tx.match.update({ where: { id: matchId }, data: { final } });
    await audit(tx, actor, "Match", final ? "Match marqué finale" : "Finale retirée", `${m.playerA.pseudo} vs ${m.playerB?.pseudo ?? "Ext. " + m.externalLabel}`, {
      season: m.season.slug,
      tournament: m.tournament,
    });
  });
}

/**
 * Spec 027, FR-2711 : l'admin corrige le type d'un match en attente, avant de le valider. Un match validé s'annule et
 * se ressaisit (FR-107). Passer hors compétition retire le tournoi et la finale (FR-2701), tracés au journal.
 */
export async function setMatchType(actor: Actor, matchId: string, type: MatchType): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const m = await tx.match.findUniqueOrThrow({ where: { id: matchId }, include: { season: true, playerA: true, playerB: true } });
    assertWritable(m.season);
    if (m.status !== "PENDING") throw new UserError("Ce match n'est plus en attente : annulez-le et ressaisissez-le.");
    if (m.type === type) return;
    assertTypeAllowed(type, m.kind, null);
    const dropTournament = type !== "COMPETITION" && m.tournament !== null;
    await tx.match.update({ where: { id: matchId }, data: { type, ...(dropTournament ? { tournament: null, final: false } : {}) } });
    await audit(tx, actor, "Match", "Type de match corrigé", `${m.playerA.pseudo} vs ${m.playerB?.pseudo ?? "Ext. " + m.externalLabel}`, {
      season: m.season.slug,
      avant: MATCH_TYPE_LABEL[m.type],
      "après": MATCH_TYPE_LABEL[type],
      ...(dropTournament ? { tournoiRetiré: m.tournament, ...(m.final ? { finaleRetirée: true } : {}) } : {}),
    });
  });
}

/** FR-107 : annule un match en attente ou validé (points retirés). */
export async function cancelMatch(actor: Actor, matchId: string): Promise<void> {
  assertAdmin(actor);
  await db.$transaction(async (tx) => {
    const m = await tx.match.findUniqueOrThrow({ where: { id: matchId }, include: { season: true, playerA: true } });
    assertWritable(m.season);
    if (m.status === "CANCELLED" || m.status === "REFUSED") throw new UserError("Ce match est déjà clos.");
    await tx.pointsEntry.deleteMany({ where: { matchId } });
    await tx.match.update({ where: { id: matchId }, data: { status: "CANCELLED" } });
    await audit(tx, actor, "Match", "Match annulé", `${m.playerA.pseudo} · ${m.id.slice(-6)}`, { previous: m.status });
  });
}

const matchInclude = {
  playerA: { select: { id: true, pseudo: true } },
  playerB: { select: { id: true, pseudo: true } },
  season: { select: { slug: true, title: true, status: true } },
  entries: { include: { ruleSet: { select: { version: true } } } },
} satisfies Prisma.MatchInclude;

export type MatchWithRelations = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;

export async function matchesOfPlayer(seasonId: string, userId: string) {
  return db.match.findMany({
    where: { seasonId, OR: [{ playerAId: userId }, { playerBId: userId }] },
    include: matchInclude,
    orderBy: [{ playedOn: "desc" }, { createdAt: "desc" }],
  });
}

export async function pendingMatches(seasonId?: string) {
  return db.match.findMany({
    where: { status: "PENDING", ...(seasonId ? { seasonId } : {}), season: { status: "OPEN" } },
    include: matchInclude,
    orderBy: [{ playedOn: "asc" }, { createdAt: "asc" }],
  });
}

export async function matchesOfSeason(seasonId: string, status?: "VALIDATED" | "REFUSED" | "CANCELLED") {
  return db.match.findMany({
    where: { seasonId, ...(status ? { status } : {}) },
    include: matchInclude,
    orderBy: [{ playedOn: "desc" }, { createdAt: "desc" }],
  });
}

/**
 * Spec 020, FR-2064 — vues « Validés » et « Refusés / annulés » des saisons ouvertes, filtrées, triées et
 * paginées en base (fin du plafond de 60 matchs, FR-2033).
 */
export async function closedMatchesPage(state: ListState, view: "valides" | "clos", seasonIds: readonly string[]) {
  const seasons = choiceFilter(state, "saison");
  const kinds = choiceFilter(state, "type") as MatchKind[] | undefined;
  const types = choiceFilter(state, "nature") as MatchType[] | undefined;
  const statuses = choiceFilter(state, "statut") as ("REFUSED" | "CANCELLED")[] | undefined;
  const dates = dateFilter(state, "date");
  const player = textFilter(state, "joueur");
  const tournament = textFilter(state, "tournoi");
  // spec 024, FR-2404 : « Validé automatiquement » ou « Validé par l'admin »
  const validation = choiceFilter(state, "validation");
  const base: Prisma.MatchWhereInput = {
    season: { id: { in: [...seasonIds] } },
    status: view === "valides" ? "VALIDATED" : { in: ["REFUSED", "CANCELLED"] },
  };
  const and: Prisma.MatchWhereInput[] = [];
  if (seasons) and.push({ season: { slug: { in: [...seasons] } } });
  if (kinds) and.push({ kind: { in: kinds } });
  if (types) and.push({ type: { in: types } });
  if (statuses && view === "clos") and.push({ status: { in: statuses } });
  if (dates) and.push({ playedOn: { ...(dates.min ? { gte: new Date(`${dates.min}T00:00:00Z`) } : {}), ...(dates.max ? { lte: new Date(`${dates.max}T00:00:00Z`) } : {}) } });
  if (tournament) and.push({ tournament: { contains: tournament, mode: "insensitive" } });
  if (validation && view === "valides" && validation.length === 1) and.push({ autoValidated: validation[0] === "auto" });
  if (player)
    and.push({
      OR: [
        { playerA: { pseudo: { contains: player, mode: "insensitive" } } },
        { playerB: { pseudo: { contains: player, mode: "insensitive" } } },
        { externalLabel: { contains: player, mode: "insensitive" } },
      ],
    });
  const where: Prisma.MatchWhereInput = { ...base, ...(and.length ? { AND: and } : {}) };
  const dir = state.sort.dir;
  const orderBy: Prisma.MatchOrderByWithRelationInput[] =
    state.sort.key === "saison" ? [{ season: { title: dir } }, { playedOn: "desc" }, { id: "desc" }] : [{ playedOn: dir }, { createdAt: dir }, { id: dir }];
  const [total, unfiltered] = await Promise.all([db.match.count({ where }), and.length ? db.match.count({ where: base }) : null]);
  const page = paginate(total, state.page, state.size);
  const rows = await db.match.findMany({ where, include: matchInclude, orderBy, skip: page.skip, take: page.size });
  return { rows, page, unfiltered: unfiltered ?? total };
}

/** FR-105 : même paire, même date, plusieurs saisies non refusées/annulées. */
export function findDuplicates(matches: MatchWithRelations[], all: MatchWithRelations[]): Set<string> {
  const key = pairKey;
  const counts = new Map<string, number>();
  for (const m of all) {
    const k = key(m);
    if (k && (m.status === "PENDING" || m.status === "VALIDATED")) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return new Set(matches.filter((m) => (counts.get(key(m) ?? "") ?? 0) > 1).map((m) => m.id));
}

/** Noms de tournoi déjà utilisés dans une saison, une graphie par tournoi (FR-600). */
export async function seasonTournaments(seasonId: string): Promise<string[]> {
  const rows = await db.match.findMany({
    where: { seasonId, tournament: { not: null }, status: { in: ["PENDING", "VALIDATED"] } },
    select: { tournament: true },
    orderBy: { createdAt: "asc" },
  });
  const byKey = new Map<string, string>();
  for (const r of rows) {
    const key = tournamentKey(r.tournament);
    if (key && !byKey.has(key)) byKey.set(key, r.tournament!);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

/**
 * Spec 027, FR-2705 : matchs validés de ce joueur au-delà du plafond hebdomadaire (à 0 point), selon le barème publié
 * de la saison, comme le classement. `matches` : tous les matchs de la saison où le joueur figure.
 */
export async function overCapMatchIds(seasonId: string, userId: string, matches: readonly MatchWithRelations[]): Promise<Set<string>> {
  if (!matches.some((m) => m.type !== "COMPETITION" && m.status === "VALIDATED")) return new Set();
  const published = await latestPublished(db, seasonId);
  if (!published) return new Set();
  const items = matches
    .filter((m) => m.status === "VALIDATED" && m.entries.some((e) => e.userId === userId))
    .map((m) => ({ id: m.id, type: m.type, playedOn: m.playedOn.toISOString().slice(0, 10), order: m.validatedAt?.getTime() }));
  return new Set([...overWeeklyCap(published.parsed, items)].map((i) => i.id));
}

/** Sides from the point of view of a player. */
export function viewOf(m: MatchWithRelations, userId: string) {
  const isA = m.playerAId === userId;
  const won = (m.winner === "A") === isA;
  const opponent = isA ? (m.playerB ? m.playerB.pseudo : `Ext. · ${m.externalLabel}`) : m.playerA.pseudo;
  const opponentRanking = isA ? m.rankingB ?? m.externalRanking : m.rankingA;
  const entry = m.entries.find((e) => e.userId === userId) ?? null;
  const score = m.score ? (isA ? m.score : invert(m.score)) : null;
  return { won, opponent, opponentRanking, entry, score };
}

function invert(score: string): string {
  return score
    .split(" ")
    .map((p) => {
      const sep = p.includes("/") ? "/" : "-";
      const [x, y] = p.split(sep);
      return `${y}${sep}${x}`;
    })
    .join(" ");
}
