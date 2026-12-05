import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { resolveSeason } from "@/server/services/player";
import { groupStandings, playerBreakdown, rowsOfTab } from "@/server/services/standings";
import { GENERAL_TAB, TEAMS_TAB, pickTab, rankLabel, tabsFor } from "@/groups/groups";
import { TeamStandings } from "@/components/team-standings";
import { GroupDot, GroupPill } from "@/components/group-color";
import { visibleSeasons, listSeasons } from "@/server/services/seasons";
import { latestPublished } from "@/server/services/scoring";
import { db } from "@/server/db";
import { seriesOf, isRanking } from "@/scoring";
import { SeasonPicker } from "@/components/season-picker";
import { Avatar } from "@/components/avatar";
import { EmptyState, Icon, Ordinal, PageHead, formatDateTime, pts } from "@/components/ui";

export const metadata: Metadata = { title: "Classement" };

type Search = Promise<{ saison?: string; tag?: string; serie?: string; detail?: string; groupe?: string }>;

/** E04 — FR-120 à FR-123 ; spec 019, FR-1920 à FR-1925 */
export default async function ClassementPage({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const sp = await searchParams;
  const season = await resolveSeason(user, sp.saison);
  const seasons = user.role === "ADMIN" ? await listSeasons() : await visibleSeasons();
  if (!season) {
    return (
      <>
        <PageHead eyebrow="Classement de la Race" title="Classement" />
        <EmptyState icon="trophy" title="Aucune saison à afficher" />
      </>
    );
  }
  const { rows: all, groups, counts, teams } = await groupStandings(season.id);
  const admin = user.role === "ADMIN";
  const mine = all.find((r) => r.playerId === user.id);
  const enrolled = admin || mine !== undefined;
  // Spec 019 : puce de groupe affichée (null = saison sans groupe). Côté serveur : un joueur ne reçoit jamais les
  // lignes d'un groupe qui ne lui est pas montré (FR-1924).
  const ownGroupId = admin ? undefined : mine ? mine.groupId : undefined;
  const tabs = tabsFor({ groups, counts, visibility: season.groupVisibility, admin, ownGroupId });
  const tab = pickTab(tabs, sp.groupe, ownGroupId);
  // FR-1941 : la puce « Équipes » affiche le classement des équipes à la place des joueurs
  const showTeams = tab === TEAMS_TAB;
  // spec 021, FR-2111 : au général, chaque joueur porte la pastille de son groupe
  const showGroupPills = tab === GENERAL_TAB && groups.length > 0;
  const tabRows = showTeams ? [] : rowsOfTab(all, tab);
  let rows = tabRows;
  let notice: string | null = null;
  if (!admin && groups.length > 0 && tab === null) {
    rows = [];
    notice = "Le classement de cette saison est présenté par groupe : il est réservé aux engagés.";
  } else if (!admin && season.visibility === "SELF") {
    rows = tabRows.filter((r) => r.playerId === user.id);
    notice = "Pour cette saison, chaque joueur ne voit que son propre rang.";
  } else if (!admin && season.visibility === "ENROLLED" && !enrolled) {
    rows = [];
    notice = "Le classement de cette saison est réservé aux engagés.";
  }
  const tags = [...new Set(tabRows.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, "fr"));
  if (sp.tag) rows = rows.filter((r) => r.tags.includes(sp.tag!));
  if (sp.serie)
    rows = rows.filter((r) => isRanking(r.startingRanking) && seriesOf(r.startingRanking) === sp.serie);

  const lastEntry = await db.pointsEntry.findFirst({
    where: { match: { seasonId: season.id } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const published = await latestPublished(db, season.id);
  const detailId = admin ? (sp.detail ?? null) : enrolled ? user.id : null;
  const detailRow = detailId ? all.find((r) => r.playerId === detailId) : undefined;
  // FR-1925 : rang du joueur dans la puce affichée, sinon dans son groupe
  const inTab = detailRow ? tabRows.find((r) => r.playerId === detailRow.playerId) : undefined;
  const myRank = inTab
    ? inTab.shownRank
    : detailRow
      ? groups.length > 0
        ? detailRow.groupRank
        : detailRow.rank
      : 0;
  const myRankLabel =
    groups.length === 0
      ? ""
      : inTab
        ? rankLabel(tab ?? GENERAL_TAB, groups)
        : rankLabel(detailRow?.groupId ?? "sans", groups);
  const tabName =
    tab && tab !== GENERAL_TAB && !showTeams ? tabs.find((t) => t.key === tab)?.label : undefined;
  const detail = detailRow ? await playerBreakdown(season.id, detailRow.playerId) : [];
  const q = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams({
      saison: season.slug,
      ...(tab ? { groupe: tab } : {}),
      ...(sp.tag ? { tag: sp.tag } : {}),
      ...(sp.serie ? { serie: sp.serie } : {}),
    });
    for (const [k, v] of Object.entries(extra)) {
      if (v === undefined) p.delete(k);
      else p.set(k, v);
    }
    return `/classement?${p.toString()}`;
  };

  return (
    <>
      <PageHead
        eyebrow={season.title}
        title="Classement"
        lead={`${showTeams ? `${teams.length} équipes · ${all.length} engagés` : tabName ? `${tabRows.length} engagé${tabRows.length > 1 ? "s" : ""} ${tab === "sans" ? "sans groupe" : `dans le groupe ${tabName}`} · ${all.length} au total` : `${all.length} engagés`}${lastEntry ? ` · mis à jour le ${formatDateTime(lastEntry.createdAt)}` : ""} · seuls les matchs validés comptent`}
      />
      <div className="toolbar">
        <SeasonPicker seasons={seasons} current={season.slug} />
        {admin && tab ? (
          <a
            className="btn btn-secondary btn-sm"
            href={
              showTeams
                ? `/api/export/equipes?saison=${season.slug}`
                : `/api/export/classement?saison=${season.slug}${tab !== GENERAL_TAB ? `&groupe=${tab}` : ""}`
            }
          >
            <Icon name="download" />
            Exporter {showTeams ? "les équipes" : tabName ? `« ${tabName} »` : "le général"}
          </a>
        ) : null}
      </div>
      {/* Spec 010, FR-1007 : deux rangées libellées qui passent à la ligne. */}
      <div className="mb-4">
        {tabs.length > 1 ? (
          <div className="filter-row" role="group" aria-label="Choisir le groupe">
            <span className="filter-label" aria-hidden="true">
              Groupe
            </span>
            {tabs.map((t) => (
              <Link
                key={t.key}
                className="chip"
                href={q({ groupe: t.key, tag: undefined, serie: undefined, detail: undefined })}
                aria-current={tab === t.key ? "true" : undefined}
              >
                <GroupDot color={t.color} />
                {t.label}
              </Link>
            ))}
          </div>
        ) : null}
        {!showTeams ? (
          <>
            <div className="filter-row" role="group" aria-label="Filtrer par étiquette">
              <span className="filter-label" aria-hidden="true">
                Étiquette
              </span>
              <Link
                className="chip"
                href={q({ tag: undefined, serie: undefined })}
                aria-current={!sp.tag && !sp.serie ? "true" : undefined}
              >
                Tous
              </Link>
              {tags.map((t) => (
                <Link
                  key={t}
                  className="chip"
                  href={q({ tag: t })}
                  aria-current={sp.tag === t ? "true" : undefined}
                >
                  {t}
                </Link>
              ))}
            </div>
            <div className="filter-row" role="group" aria-label="Filtrer par série">
              <span className="filter-label" aria-hidden="true">
                Série
              </span>
              {(
                [
                  ["15+", "15/x et mieux"],
                  ["30", "30/x"],
                  ["40-NC", "40 et NC"],
                ] as const
              ).map(([k, label]) => (
                <Link
                  key={k}
                  className="chip"
                  href={q({ serie: k })}
                  aria-current={sp.serie === k ? "true" : undefined}
                >
                  {label}
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </div>

      {notice ? <p className="small muted">{notice}</p> : null}

      {showTeams ? (
        // FR-1944 : « engagés seulement » réserve aussi le classement des équipes
        !admin && season.visibility === "ENROLLED" && !enrolled ? (
          <p className="small muted">Le classement de cette saison est réservé aux engagés.</p>
        ) : (
          <TeamStandings
            teams={teams}
            ownGroupId={mine?.groupId}
            final={season.status === "CLOSED" || season.status === "ARCHIVED"}
          />
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon="trophy"
          title={
            all.length === 0
              ? "Aucun engagé dans cette saison"
              : tabRows.length === 0 && tab !== null
                ? "Aucun engagé dans ce groupe"
                : "Aucun joueur ne correspond"
          }
        />
      ) : (
        <>
          <ol className="rank hide-tablet-up" aria-label="Classement">
            {rows.map((r) => {
              const me = r.playerId === user.id;
              return (
                <li
                  key={r.playerId}
                  className={`rank-row${me ? " is-me" : ""}`}
                  aria-current={me ? "true" : undefined}
                >
                  <span className="rank-pos">{r.shownRank}</span>
                  <div className="item-main">
                    <div className="item-title">
                      <Avatar pseudo={r.pseudo} avatar={r.avatar} />
                      {admin ? (
                        <Link
                          className="link"
                          href={q({ detail: r.playerId }) + "#detail"}
                          aria-label={`Détail — ${r.pseudo}`}
                        >
                          {r.pseudo}
                        </Link>
                      ) : (
                        r.pseudo
                      )}
                      {me ? <span className="badge badge-me">Vous</span> : null}
                    </div>
                    <div className="item-meta">
                      {showGroupPills && r.groupName ? (
                        <>
                          <GroupPill name={r.groupName} color={r.groupColor} />{" "}
                        </>
                      ) : null}
                      {r.startingRanking} · {r.wins} V {r.losses} D · {r.perfs} perf{r.perfs > 1 ? "s" : ""}
                    </div>
                  </div>
                  <span className="rank-pts">
                    {r.points}
                    <small>pts</small>
                  </span>
                </li>
              );
            })}
          </ol>
          {/* Spec 010, FR-1005 : le joueur garde sa position sous les yeux et accède au détail de son calcul. */}
          {!admin && detailRow && !showTeams ? (
            <Link
              className="me-bar"
              href="#detail"
              aria-label={`Ma position : ${myRank}e${myRankLabel ? ` ${myRankLabel}` : ""}, ${pts(detailRow.points)}. Voir le détail de mon calcul`}
            >
              <span className="rank-pos">
                <Ordinal n={myRank} />
              </span>
              <div className="item-main">
                <div className="strong">
                  Vous · {pts(detailRow.points)}
                  {myRankLabel ? <span style={{ fontWeight: 400 }}> · {myRankLabel}</span> : null}
                </div>
                <div className="item-meta">Voir le détail de mon calcul</div>
              </div>
              <Icon name="chev-d" />
            </Link>
          ) : null}
          <div className="table-wrap hide-mobile">
            <table className="table">
              <caption className="sr-only">Classement {season.title}</caption>
              <thead>
                <tr>
                  <th className="num">Rang</th>
                  <th>Pseudo</th>
                  {showGroupPills ? <th>Groupe</th> : null}
                  <th>Classement</th>
                  <th>Étiquettes</th>
                  <th className="num">Matchs</th>
                  <th className="num">V</th>
                  <th className="num">D</th>
                  <th className="num">Perfs</th>
                  <th className="num">Bonus</th>
                  <th className="num">Points</th>
                  {admin ? (
                    <th>
                      <span className="sr-only">Détail</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const me = r.playerId === user.id;
                  return (
                    <tr
                      key={r.playerId}
                      className={me ? "is-selected" : undefined}
                      aria-current={me ? "true" : undefined}
                    >
                      <td className="num strong">{r.shownRank}</td>
                      <td className="strong">
                        <span className="with-avatar">
                          <Avatar pseudo={r.pseudo} avatar={r.avatar} />
                          {r.pseudo}
                        </span>{" "}
                        {me ? <span className="badge badge-me">Vous</span> : null}
                      </td>
                      {showGroupPills ? <td>{r.groupName ? <GroupPill name={r.groupName} color={r.groupColor} /> : <span className="subtle">—</span>}</td> : null}
                      <td>{r.startingRanking}</td>
                      <td>
                        {r.tags.map((t) => (
                          <span key={t} className="badge badge-tag" style={{ marginRight: 4 }}>
                            {t}
                          </span>
                        ))}
                      </td>
                      <td className="num">{r.matches}</td>
                      <td className="num">{r.wins}</td>
                      <td className="num">{r.losses}</td>
                      <td className="num">{r.perfs}</td>
                      <td className="num">{r.bonus}</td>
                      <td className="num strong">{r.points}</td>
                      {admin ? (
                        <td>
                          <Link
                            className="link"
                            href={q({ detail: r.playerId }) + "#detail"}
                            aria-label={`Détail — ${r.pseudo}`}
                          >
                            Détail
                          </Link>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {detailRow ? (
        <section className="section" id="detail" aria-labelledby="t-detail">
          <h2 className="section-title" id="t-detail">
            Détail du calcul — {detailRow.pseudo}
            {detailRow.groupName ? (
              <span className="subtle">
                {" "}
                · groupe <GroupPill name={detailRow.groupName} color={detailRow.groupColor} />, {detailRow.groupRank}e
              </span>
            ) : null}
          </h2>
          <div className="cases cases-2">
            <div className="case">
              <div className="calc">
                {detail.map((d) => (
                  <div className="calc-row" key={d.label}>
                    <span>
                      {d.label} (×{d.count})
                    </span>
                    <span className="num">{d.points}</span>
                  </div>
                ))}
                {detailRow.assiduityBonus > 0 ? (
                  <div className="calc-row">
                    <span>Bonus d&apos;assiduité ({detailRow.matches} matchs validés)</span>
                    <span className="num">{detailRow.assiduityBonus}</span>
                  </div>
                ) : null}
                {detailRow.tournaments.map((t) => (
                  <div className="calc-row" key={t.name}>
                    <span>
                      Bonus tournoi — {t.name} ({t.wins} victoires)
                    </span>
                    <span className="num">{t.points}</span>
                  </div>
                ))}
                <div className="calc-row calc-total">
                  <span>Total</span>
                  <span className="num">{detailRow.points} pts</span>
                </div>
              </div>
            </div>
            <div className="case">
              <p className="small muted">
                Barème en vigueur :{" "}
                <strong>
                  {season.title} · version {published?.version ?? "—"}
                </strong>
                . Classement de référence{" "}
                {season.rankingMode === "FROZEN"
                  ? "figé à l'engagement"
                  : "évolutif (classement à la date du match)"}
                .
              </p>
              <p className="small muted mb-0">Le détail match par match est visible dans « Mes matchs ».</p>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
