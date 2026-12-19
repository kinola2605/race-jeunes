import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { defaultSeasonFor } from "@/server/services/player";
import { groupStandings } from "@/server/services/standings";
import { matchesOfPlayer, matchesToConfirm, overCapMatchIds, viewOf } from "@/server/services/matches";
import { confirmMatchAction, disputeMatchAction } from "@/app/actions/matches";
import { playerGoal } from "@/server/services/goals";
import { rulesUpdatedFor } from "@/server/services/rules";
import { TIER_LABEL, goalMessage, goalTier } from "@/goals/goals";
import { MATCH_TYPE_LABEL } from "@/scoring";
import { GoalCourt } from "@/components/goal-court";
import { Avatar } from "@/components/avatar";
import { GroupPill } from "@/components/group-color";
import { groupWords } from "@/groups/labels";
import {
  Alert,
  EmptyState,
  Flash,
  Icon,
  Ordinal,
  PageHead,
  PerfBadge,
  ResultBox,
  SetBoxes,
  formatDate,
} from "@/components/ui";

export const metadata: Metadata = { title: "Accueil" };

/** E03 — FR-124 ; mise en page : spec 010 (FR-1001 à FR-1004) ; groupes : spec 019 (FR-1930) */
export default async function AccueilPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin");
  const [season, rulesUpdated] = await Promise.all([defaultSeasonFor(user), rulesUpdatedFor(user.id)]);
  // Spec 025 (FR-2512) : bandeau tant que la dernière version du règlement n'a pas été ouverte.
  const rulesBanner = rulesUpdated ? (
    <div className="rules-banner">
      <Alert kind="info" icon="book" title="Le règlement du club a été mis à jour">
        <Link href="/reglement">Lire le règlement</Link>
      </Alert>
    </div>
  ) : null;
  const hello = (
    <span className="with-avatar">
      <Avatar pseudo={user.pseudo} avatar={user.avatar} size="md" />
      {`Bonjour ${user.pseudo}`}
    </span>
  );
  if (!season) {
    return (
      <>
        <PageHead eyebrow="Race jeunes" title={hello} />
        {rulesBanner}
        <EmptyState icon="calendar" title="Vous n'êtes engagé·e dans aucune saison">
          <p>Le club vous engagera dans la prochaine Race.</p>
        </EmptyState>
      </>
    );
  }
  const [{ rows: all, teams }, matches, goal, toConfirm] = await Promise.all([
    groupStandings(season.id),
    matchesOfPlayer(season.id, user.id),
    playerGoal(season.id, user.id),
    // spec 024, FR-2405 : matchs déclarés contre moi, à confirmer
    matchesToConfirm(user.id),
  ]);
  const mine = all.find((s) => s.playerId === user.id);
  // Spec 019 : avec un groupe, le rang, l'effectif et l'écart à combler sont ceux du groupe.
  const grouped = mine?.groupId != null;
  // spec 023, FR-2321 : « groupe » ou « catégorie » selon la saison
  const words = groupWords(season.groupLabel);
  const standings = grouped
    ? all.filter((s) => s.groupId === mine!.groupId).map((s) => ({ ...s, rank: s.groupRank }))
    : all;
  const me = standings.find((s) => s.playerId === user.id);
  // FR-1942 : rang de son équipe, si la saison montre tous les groupes
  const myTeam =
    grouped && season.groupVisibility === "ALL" ? teams.find((t) => t.groupId === mine!.groupId) : undefined;
  const above = me ? standings.filter((s) => s.rank < me.rank).at(-1) : undefined;
  const gap = me && above ? above.points - me.points : 0;
  // les matchs que je dois confirmer sont listés à part (ce sont ceux de mon adversaire)
  const toConfirmIds = new Set(toConfirm.map((m) => m.id));
  const pending = matches.filter((m) => m.status === "PENDING" && !toConfirmIds.has(m.id));
  const awaitingOpponent = pending.some((m) => m.pendingReason === "AWAITING_OPPONENT");
  const last = matches.find((m) => m.status === "VALIDATED");
  const lastView = last ? viewOf(last, user.id) : null;
  // spec 027, FR-2705 : au-delà du plafond hebdomadaire, le match compte 0 point
  const lastOverCap = last ? (await overCapMatchIds(season.id, user.id, matches)).has(last.id) : false;
  const lastPoints = lastOverCap ? 0 : (lastView?.entry?.points ?? 0);
  const statusLabel =
    season.status === "OPEN" ? "en cours" : season.status === "CLOSED" ? "clôturée" : "archivée";

  return (
    <>
      <PageHead eyebrow={`${season.title} · ${statusLabel}`} title={hello} />
      <Flash ok={sp.ok} error={sp.erreur} />
      {rulesBanner}
      {toConfirm.length > 0 ? (
        <section className="section" aria-labelledby="t-confirmer">
          <h2 className="section-title" id="t-confirmer">
            À confirmer
          </h2>
          <p className="small muted">Un joueur a déclaré un match contre vous : il comptera dès que vous l&apos;aurez confirmé.</p>
          <ul className="mcards mcards-2">
            {toConfirm.map((m) => {
              const v = viewOf(m, user.id);
              return (
                <li key={m.id} className="mcard">
                  <div className="mcard-head">
                    <span className="item-meta grow">
                      {formatDate(m.playedOn)} · {m.season.title}
                      {m.type !== "COMPETITION" ? ` · ${MATCH_TYPE_LABEL[m.type]}` : ""}
                      {m.tournament ? ` · tournoi ${m.tournament}${m.final ? " · Finale" : ""}` : ""}
                    </span>
                  </div>
                  <div className="item" style={{ padding: 0 }}>
                    <ResultBox won={v.won} walkover={m.kind === "WALKOVER"} />
                    <div className="item-main">
                      <div className="item-title">
                        {v.won ? "Victoire" : "Défaite"} contre {v.opponent}
                      </div>
                      <div className="item-meta">
                        {v.score ? <SetBoxes score={v.score} /> : m.kind === "WALKOVER" ? "Forfait" : null}
                        {m.kind === "RETIREMENT" ? " · abandon" : ""}
                      </div>
                    </div>
                  </div>
                  <div className="mcard-actions">
                    <form action={confirmMatchAction.bind(null, m.id)} className="grow">
                      <button className="btn btn-ok" type="submit" style={{ width: "100%" }} aria-label={`Confirmer le match contre ${v.opponent}`}>
                        <Icon name="check" />
                        Confirmer
                      </button>
                    </form>
                    <form action={disputeMatchAction.bind(null, m.id)}>
                      <button className="btn btn-ghost" type="submit" aria-label={`Ce n'est pas le bon score : match contre ${v.opponent}`}>
                        <Icon name="x" />
                        Ce n&apos;est pas le bon score
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {/* Une colonne sur mobile (ordre o1 à o4), deux colonnes sur grand écran. */}
      <div className={pending.length > 0 || goal ? "home" : undefined}>
        <div className="home-main">
          {me ? (
            <section className="hero o1" aria-label="Ma position">
              <div className="row-between" style={{ alignItems: "flex-end" }}>
                <div>
                  <span className="stat-label">
                    {grouped ? (
                      <>
                        Rang · {words.one} <GroupPill name={mine!.groupName ?? ""} color={mine!.groupColor} />
                      </>
                    ) : (
                      "Rang"
                    )}
                  </span>
                  <span className="stat-value stat-big">
                    <Ordinal n={me.rank} />
                    <small style={{ color: "inherit" }}> / {standings.length}</small>
                  </span>
                </div>
                <div className="right">
                  <span className="stat-label">Points</span>
                  <span className="stat-value stat-big">{me.points}</span>
                </div>
              </div>
              <p className="hero-gap">
                {above ? (
                  gap === 0 ? (
                    <>
                      À égalité de points avec le <Ordinal n={above.rank} />
                    </>
                  ) : (
                    <>
                      {gap === 1 ? "Plus qu'1 pt" : `Plus que ${gap} pts`} pour rejoindre le{" "}
                      <Ordinal n={above.rank} />
                    </>
                  )
                ) : grouped ? (
                  `En tête ${words.of}`
                ) : (
                  "En tête du classement"
                )}
                {grouped && season.groupVisibility === "ALL" ? (
                  <span className="subtle">
                    {" · "}
                    <Ordinal n={mine!.rank} /> au général
                  </span>
                ) : null}
                {myTeam ? (
                  <span className="subtle" style={{ display: "block" }}>
                    Équipe <GroupPill name={myTeam.name} color={myTeam.color} /> : <Ordinal n={myTeam.rank} /> sur {teams.length} ·{" "}
                    {myTeam.points.toLocaleString("fr-FR")} pts
                  </span>
                ) : null}
              </p>
              <dl className="strip" aria-label="Mon bilan">
                <div>
                  <dt>Victoire{me.wins > 1 ? "s" : ""}</dt>
                  <dd>{me.wins}</dd>
                </div>
                <div>
                  <dt>Défaite{me.losses > 1 ? "s" : ""}</dt>
                  <dd>{me.losses}</dd>
                </div>
                <div>
                  <dt>Perf{me.perfs > 1 ? "s" : ""}</dt>
                  <dd>{me.perfs}</dd>
                </div>
                {/* spec 022, FR-2207 */}
                {me.titleCount > 0 ? (
                  <div>
                    <dt>Titre{me.titleCount > 1 ? "s" : ""}</dt>
                    <dd>{me.titleCount}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>
                    <span className="sr-only">Classement de </span>Départ
                  </dt>
                  <dd>{me.startingRanking}</dd>
                </div>
              </dl>
            </section>
          ) : null}

          <section className="section o4" aria-labelledby="t-dernier">
            <h2 className="section-title" id="t-dernier">
              Dernier match validé
            </h2>
            {last && lastView ? (
              <Link
                className="case"
                href={`/matchs?saison=${season.slug}#m-${last.id}`}
                aria-label={`Dernier match contre ${lastView.opponent} : voir le détail du calcul`}
              >
                <div className="item" style={{ padding: 0 }}>
                  <ResultBox won={lastView.won} walkover={last.kind === "WALKOVER"} />
                  <div className="item-main">
                    <div className="item-title">
                      {lastView.opponent} <span className="subtle small">{lastView.opponentRanking}</span>
                      {lastView.entry?.isPerf ? <PerfBadge /> : null}
                    </div>
                    <div className="item-meta">
                      {formatDate(last.playedOn)}
                      {last.type !== "COMPETITION" ? ` · ${MATCH_TYPE_LABEL[last.type]}` : ""}
                      {lastOverCap ? " · au-delà du plafond de la semaine" : ""}
                      {lastView.score ? (
                        <>
                          {" · "}
                          <SetBoxes score={lastView.score} />
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="item-end">
                    <span
                      className="stat-value"
                      style={{ fontSize: "var(--fs-2xl)", color: "var(--accent-2)" }}
                    >
                      +{lastPoints}
                    </span>
                    <span className="small subtle">{lastPoints > 1 ? "pts" : "pt"}</span>
                  </div>
                  <span className="chev">
                    <Icon name="chev-r" />
                  </span>
                </div>
              </Link>
            ) : (
              <EmptyState icon="list" title="Aucun match validé pour l'instant">
                <p>Déclarez votre premier match après l&apos;avoir joué.</p>
              </EmptyState>
            )}
          </section>
        </div>

        <div className="home-side">
          {pending.length > 0 ? (
            <Link className="alert alert-warn mt-6 o2" href={`/matchs?saison=${season.slug}&filtre=attente`}>
              <Icon name="clock" />
              <div className="alert-body">
                <span className="alert-title">
                  {pending.length} match{pending.length > 1 ? "s" : ""} en attente de validation
                </span>
                <div className="small">
                  {awaitingOpponent
                    ? "Les points seront ajoutés après confirmation de votre adversaire ou validation par le club."
                    : "Les points seront ajoutés après validation par le club."}
                </div>
              </div>
              <Icon name="chev-r" />
            </Link>
          ) : null}

          {goal ? (
            <section className="section o3" aria-labelledby="t-objectif">
              <h2 className="section-title" id="t-objectif">
                Mon objectif de matchs
              </h2>
              <div className="cases">
                <div className="case">
                  <div className="row-between" style={{ alignItems: "flex-end" }}>
                    <span className="stat-value">
                      {goal.played}
                      <small className="subtle"> / {goal.target} matchs</small>
                    </span>
                    <span className={`goal-tier${goal.reached ? " is-done" : ""}`}>
                      <Icon name={goal.reached ? "trophy" : "flag"} />
                      {TIER_LABEL[goalTier(goal)]}
                    </span>
                  </div>
                  <GoalCourt played={goal.played} pending={goal.pending} target={goal.target} />
                  <p className="strong mb-0 mt-2">{goalMessage(goal)}</p>
                  <p className="small subtle mb-0 mt-2">
                    Matchs validés de la saison, hors forfaits
                    {goal.pending > 0
                      ? ` · ${goal.pending} en attente de validation (balle en pointillés)`
                      : ""}
                    .
                  </p>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
