import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/server/db";
import {
  closedMatchesPage,
  findDuplicates,
  matchesOfSeason,
  pendingMatches,
} from "@/server/services/matches";
import {
  cancelMatchAction,
  refuseMatchAction,
  setFinalAction,
  setTypeAction,
  validateMatchesAction,
  validateOneAction,
} from "@/app/actions/matches";
import { ConfirmButton, SubmitButton } from "@/components/forms";
import {
  EmptyState,
  Flash,
  Icon,
  MatchStatusBadge,
  PageHead,
  PiiNotice,
  ScoreBoard,
  formatDate,
} from "@/components/ui";
import { ListFrame } from "@/components/listing/list";
import { CheckAll } from "@/components/listing/client";
import { currentQuery, listInMemory, openList, type RawParams } from "@/listing";
import { closedMatchesList, pendingList } from "@/listing/lists";
import { daysSince } from "@/server/days";
import { PENDING_REASON_LABEL } from "@/matches/validation";
import { finalConflicts } from "@/matches/finals";
import { MATCH_TYPES, MATCH_TYPE_LABEL } from "@/scoring";

export const metadata: Metadata = { title: "Matchs" };

const one = (v: string | readonly string[] | undefined) => (typeof v === "string" ? v : undefined);

/** E12b — FR-103, FR-105, FR-107 ; présentation en cartes : spec 010 ; filtres, tris, pagination : spec 020 */
export default async function MatchsAdminPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const pendingAll = await pendingMatches();
  const openSeasons = await db.season.findMany({
    where: { status: "OPEN" },
    select: { id: true, slug: true, title: true },
    orderBy: { createdAt: "desc" },
  });
  const vue = sp.vue === "valides" || sp.vue === "clos" ? sp.vue : "attente";
  const choices = { saison: openSeasons.map((s) => ({ value: s.slug, label: s.title })) };
  const base = "/admin/matchs";
  // la détection des doublons porte sur toute la file, avant filtres et pagination (plan § 7)
  const all =
    vue === "attente" ? (await Promise.all(openSeasons.map((s) => matchesOfSeason(s.id)))).flat() : [];
  const duplicates = findDuplicates(pendingAll, all);
  // spec 022, FR-2203 : finales en double (même joueur, même tournoi)
  const doubleFinals = new Set(finalConflicts(all).flatMap((c) => c.matchIds));
  const queue = listInMemory(
    pendingList,
    vue === "attente" ? sp : {},
    pendingAll.map((m) => ({ ...m, duplicate: duplicates.has(m.id), days: daysSince(m.createdAt) })),
    { base, choices },
  );
  const closedList = openList(closedMatchesList, sp, { base, choices });
  const closed =
    vue === "attente"
      ? null
      : await closedMatchesPage(
          closedList.state,
          vue,
          openSeasons.map((s) => s.id),
        );
  const pending = queue.rows;
  const others = closed?.rows ?? [];
  const refuser = one(sp.refuser);
  const refusing = refuser ? pendingAll.find((m) => m.id === refuser) : undefined;
  // FR-2050 : les actions reviennent sur la même vue, avec les mêmes filtres, tri et page
  const retour = currentQuery(Object.fromEntries(Object.entries(sp).filter(([k]) => k !== "refuser")));
  const label = (m: (typeof pendingAll)[number]) =>
    `${m.playerA.pseudo} vs ${m.playerB?.pseudo ?? `Ext. · ${m.externalLabel}`}`;

  return (
    <>
      {/* L'écran sert d'abord à valider : la saisie devient une action secondaire. */}
      <div className="row-between nowrap" style={{ alignItems: "flex-start" }}>
        <PageHead
          eyebrow="Matchs · saisons ouvertes"
          title="File de validation"
          lead={`${pendingAll.length} match${pendingAll.length > 1 ? "s" : ""} en attente · du plus ancien au plus récent`}
        />
        <Link className="btn btn-secondary btn-sm" href="/admin/matchs/nouveau" aria-label="Saisir un match">
          <Icon name="plus" />
          Saisir
        </Link>
      </div>
      <Flash ok={one(sp.ok)} error={one(sp.erreur)} />
      <nav className="seg seg-eq mb-4" aria-label="Vue">
        <Link href="/admin/matchs" aria-current={vue === "attente" ? "true" : undefined}>
          En attente <small>{pendingAll.length}</small>
        </Link>
        <Link href="/admin/matchs?vue=valides" aria-current={vue === "valides" ? "true" : undefined}>
          Validés
        </Link>
        <Link href="/admin/matchs?vue=clos" aria-current={vue === "clos" ? "true" : undefined}>
          Refusés / annulés
        </Link>
      </nav>

      {vue === "attente" ? (
        pendingAll.length === 0 ? (
          <EmptyState icon="check" title="Rien à valider">
            <p>Tous les matchs déclarés ont été traités.</p>
          </EmptyState>
        ) : (
          <ListFrame list={queue.list} page={queue.page} unfiltered={queue.unfiltered} panel="always">
            <form action={validateMatchesAction} className="select-form" data-check-scope>
              <input type="hidden" name="retour" value={retour} />
              {pending.length > 0 ? (
                <div className="mb-4">
                  <CheckAll name="matchId" label="Tout cocher sur cette page" />
                </div>
              ) : null}
              <ul className="mcards mcards-2">
                {pending.map((m) => (
                  <li key={m.id} className="mcard">
                    <div className="mcard-head">
                      <input
                        type="checkbox"
                        name="matchId"
                        value={m.id}
                        aria-label={`Sélectionner le match ${label(m)}`}
                      />
                      <span className="item-meta grow">
                        <span className="sr-only">{label(m)} · </span>
                        {formatDate(m.playedOn)} · depuis {daysSince(m.createdAt)} j · {m.season.title}
                        {m.kind === "RETIREMENT" ? " · abandon" : ""}
                        {m.type !== "COMPETITION" ? (
                          <>
                            {" "}
                            · <strong>{MATCH_TYPE_LABEL[m.type]}</strong>
                          </>
                        ) : null}
                        {m.tournament ? (
                          <>
                            {" "}
                            · tournoi <strong>{m.tournament}</strong>
                            {m.final ? " · Finale" : ""}
                          </>
                        ) : null}
                      </span>
                      {doubleFinals.has(m.id) ? (
                        <span className="badge badge-ko">
                          <Icon name="alert" />
                          Finale en double
                        </span>
                      ) : null}
                      {duplicates.has(m.id) ? (
                        <span className="badge badge-ko">
                          <Icon name="alert" />
                          Doublon probable
                        </span>
                      ) : null}
                    </div>
                    <ScoreBoard
                      a={
                        <>
                          {m.playerA.pseudo} <span className="subtle small">{m.rankingA}</span>
                        </>
                      }
                      b={
                        <>
                          {m.playerB?.pseudo ?? `Ext. · ${m.externalLabel}`}{" "}
                          <span className="subtle small">{m.rankingB ?? m.externalRanking}</span>
                        </>
                      }
                      winner={m.winner === "A" ? "A" : "B"}
                      score={m.score}
                      walkover={m.kind === "WALKOVER"}
                    />
                    {/* spec 024, FR-2402 : motif d'attente malgré la validation automatique */}
                    {m.pendingReason && !(m.pendingReason === "DUPLICATE" && duplicates.has(m.id)) ? (
                      <p className="small mb-0">
                        <Icon name={m.pendingReason === "OPPONENT_DISPUTE" ? "alert" : "clock"} /> En attente :{" "}
                        <strong>{PENDING_REASON_LABEL[m.pendingReason]}</strong>
                      </p>
                    ) : null}
                    {doubleFinals.has(m.id) ? (
                      <p className="small muted mb-0">
                        Ce joueur a déjà une finale dans ce tournoi : une seule comptera. Retirez la mention ou
                        refusez le match.
                      </p>
                    ) : null}
                    {duplicates.has(m.id) ? (
                      <p className="small muted mb-0">
                        Même paire et même date qu&apos;une autre saisie : validez l&apos;une et refusez
                        l&apos;autre.
                      </p>
                    ) : null}
                    {/* spec 027, FR-2711 : corriger le type avant de valider */}
                    <div className="seg seg-eq mcard-type" role="group" aria-label={`Type du match ${label(m)}`}>
                      {MATCH_TYPES.map((t) => (
                        <button
                          key={t}
                          type="submit"
                          aria-pressed={m.type === t}
                          disabled={m.type === t || (t === "TRAINING" && m.kind === "WALKOVER")}
                          formAction={setTypeAction.bind(null, m.id, t)}
                          formNoValidate
                        >
                          {MATCH_TYPE_LABEL[t]}
                        </button>
                      ))}
                    </div>
                    {m.tournament ? <p className="hint mb-0">Hors compétition, le tournoi et la mention « Finale » sont retirés.</p> : null}
                    <div className="mcard-actions">
                      <button
                        className="btn btn-ok grow"
                        type="submit"
                        formAction={validateOneAction.bind(null, m.id)}
                      >
                        <Icon name="check" />
                        Valider
                      </button>
                      <Link
                        className="btn btn-ghost"
                        href={`/admin/matchs${retour ? `${retour}&` : "?"}refuser=${m.id}`}
                        scroll={false}
                      >
                        <Icon name="x" />
                        Refuser…
                      </Link>
                      {/* spec 022, FR-2209 */}
                      {m.tournament ? (
                        <button className="btn btn-ghost mcard-final" type="submit" formAction={setFinalAction.bind(null, m.id, !m.final)} formNoValidate>
                          {m.final ? "Pas la finale" : "C'était la finale"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              {/* affichée seulement quand au moins un match est coché (CSS :has) */}
              <div className="select-bar">
                <span>
                  <span className="select-count" aria-hidden="true" /> sélectionné(s)
                </span>
                <SubmitButton className="btn btn-ok">
                  <Icon name="check" />
                  Valider la sélection
                </SubmitButton>
              </div>
            </form>
          </ListFrame>
        )
      ) : closed ? (
        <ListFrame list={closedList} page={closed.page} unfiltered={closed.unfiltered} panel="always">
          <ul className="mcards mcards-2">
            {closed.page.total === 0 && closedList.active.length === 0 ? (
              <p className="muted">Aucun match.</p>
            ) : null}
            {others.map((m) => (
              <li key={m.id} className="mcard">
                <div className="mcard-head">
                  <span className="item-meta grow">
                    <span className="sr-only">{label(m)} · </span>
                    {formatDate(m.playedOn)}
                    {m.type !== "COMPETITION" ? ` · ${MATCH_TYPE_LABEL[m.type]}` : ""}
                    {m.tournament ? ` · ${m.tournament}${m.final ? " · Finale" : ""}` : ""}
                  </span>
                  {/* spec 024, FR-2404 */}
                  {m.status === "VALIDATED" && m.autoValidated ? (
                    <span className="badge badge-info">
                      <Icon name="check" />
                      Validé automatiquement
                    </span>
                  ) : null}
                  {m.status === "VALIDATED" ? null : <MatchStatusBadge status={m.status} />}
                </div>
                <ScoreBoard
                  a={
                    <>
                      {m.playerA.pseudo} <span className="subtle small">{m.rankingA}</span>
                    </>
                  }
                  b={
                    <>
                      {m.playerB?.pseudo ?? `Ext. · ${m.externalLabel}`}{" "}
                      <span className="subtle small">{m.rankingB ?? m.externalRanking}</span>
                    </>
                  }
                  winner={m.winner === "A" ? "A" : "B"}
                  score={m.score}
                  walkover={m.kind === "WALKOVER" || !m.score}
                />
                {m.refusalReason ? <p className="small muted mb-0">Motif : {m.refusalReason}</p> : null}
                {m.status === "VALIDATED" ? (
                  <div className="row-between">
                    <span className="small strong">
                      {m.entries
                        .map(
                          (e) =>
                            `${e.userId === m.playerAId ? m.playerA.pseudo : m.playerB?.pseudo} +${e.points}`,
                        )
                        .join(" · ")}
                    </span>
                    <form action={cancelMatchAction}>
                      <input type="hidden" name="matchId" value={m.id} />
                      <input type="hidden" name="retour" value={retour} />
                      <ConfirmButton message={`Annuler le match ${label(m)} ? Ses points seront retirés.`}>
                        <Icon name="ban" />
                        Annuler
                      </ConfirmButton>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </ListFrame>
      ) : null}

      {refusing ? (
        <div className="scrim">
          <form
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ref-t"
            action={refuseMatchAction}
          >
            <h2 id="ref-t">Refuser le match {label(refusing)}</h2>
            <input type="hidden" name="matchId" value={refusing.id} />
            <input type="hidden" name="retour" value={retour} />
            <div className="field">
              <label htmlFor="reason">Motif (visible par le joueur)</label>
              <input
                className="input"
                id="reason"
                name="reason"
                list="motifs"
                required
                minLength={3}
                maxLength={200}
                defaultValue="Score incomplet ou invalide"
                aria-describedby="r-pii"
              />
              <datalist id="motifs">
                <option value="Score incomplet ou invalide" />
                <option value="Match non joué ou non confirmé" />
                <option value="Doublon" />
              </datalist>
              <PiiNotice id="r-pii" />
            </div>
            <div className="actions" style={{ justifyContent: "flex-end" }}>
              <Link className="btn btn-ghost" href={`/admin/matchs${retour}`} scroll={false}>
                Annuler
              </Link>
              <SubmitButton className="btn btn-danger">
                <Icon name="x" />
                Refuser
              </SubmitButton>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
