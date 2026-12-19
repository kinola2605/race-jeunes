import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { resolveSeason } from "@/server/services/player";
import { groupStandings, playerBreakdown, rowsOfTab } from "@/server/services/standings";
import { GENERAL_TAB, TEAMS_TAB, pickTab, rankLabel, tabsFor } from "@/groups/groups";
import { groupWords } from "@/groups/labels";
import { TeamStandings } from "@/components/team-standings";
import { GroupDot, GroupPill } from "@/components/group-color";
import { visibleSeasons, listSeasons } from "@/server/services/seasons";
import { latestPublished } from "@/server/services/scoring";
import { db } from "@/server/db";
import { SeasonPicker } from "@/components/season-picker";
import { Avatar } from "@/components/avatar";
import { EmptyState, Icon, Ordinal, PageHead, formatDateTime, pts } from "@/components/ui";
import { ListFrame, ListTable } from "@/components/listing/list";
import { choiceFilter, listInMemory, pageOf, type RawParams } from "@/listing";
import { SERIES_OPTIONS, standingsList } from "@/listing/lists";

export const metadata: Metadata = { title: "Classement" };

type Search = Promise<RawParams>;

const one = (v: string | readonly string[] | undefined) => (typeof v === "string" ? v : undefined);

/** E04 — FR-120 à FR-123 ; spec 019, FR-1920 à FR-1925 ; spec 020, FR-2060, FR-2070 à FR-2074 */
export default async function ClassementPage({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const raw = await searchParams;
  const sp = { saison: one(raw.saison), detail: one(raw.detail), groupe: one(raw.groupe) };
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
  // spec 023, FR-2321 : « Groupe » ou « Catégorie » selon la saison
  const words = groupWords(season.groupLabel);
  const tabs = tabsFor({ groups, counts, visibility: season.groupVisibility, admin, ownGroupId, noneLabel: words.None });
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
    notice = `Le classement de cette saison est présenté par ${words.one} : il est réservé aux engagés.`;
  } else if (!admin && season.visibility === "SELF") {
    rows = tabRows.filter((r) => r.playerId === user.id);
    notice = "Pour cette saison, chaque joueur ne voit que son propre rang.";
  } else if (!admin && season.visibility === "ENROLLED" && !enrolled) {
    rows = [];
    notice = "Le classement de cette saison est réservé aux engagés.";
  }
  const tags = [...new Set(tabRows.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, "fr"));
  // Spec 020 : filtres, tri et pagination après les contrôles de visibilité (FR-2003) ; les rangs ne sont jamais
  // renumérotés (FR-2070). En « chacun son rang », le joueur ne voit que sa ligne, sans contrôle de liste (FR-2072).
  const selfOnly = !admin && season.visibility === "SELF";
  const listed = listInMemory(standingsList, raw, rows, {
    base: "/classement",
    choices: { etiquettes: tags.map((t) => ({ value: t, label: t })) },
  });
  const { list } = listed;
  const shown = selfOnly ? rows : listed.rows;
  const tagOn = choiceFilter(list.state, "etiquettes");
  const serieOn = choiceFilter(list.state, "classement");
  const onlyValue = (values: readonly string[] | undefined, v: string) =>
    values?.length === 1 && values[0] === v;
  // FR-2071 : page où se trouve la ligne du joueur, avec les filtres et le tri en cours
  const minePage =
    mine && rows.some((r) => r.playerId === user.id)
      ? pageOf(listed.all, listed.page.size, (r) => r.playerId === user.id)
      : undefined;
  const sortedBy =
    list.state.sort.key !== "rang"
      ? standingsList.columns.find((c) => c.key === list.state.sort.key)?.label
      : undefined;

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
        ? rankLabel(tab ?? GENERAL_TAB, groups, words)
        : rankLabel(detailRow?.groupId ?? "sans", groups, words);
  const tabName =
    tab && tab !== GENERAL_TAB && !showTeams ? tabs.find((t) => t.key === tab)?.label : undefined;
  const detail = detailRow ? await playerBreakdown(season.id, detailRow.playerId) : [];
  // lien qui garde la saison, le groupe et l'état de la liste (filtres, tri, page)
  const q = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams(list.href({}).split("?")[1] ?? "");
    p.set("saison", season.slug);
    if (tab) p.set("groupe", tab);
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
        lead={`${showTeams ? `${teams.length} équipes · ${all.length} engagés` : tabName ? `${tabRows.length} engagé${tabRows.length > 1 ? "s" : ""} ${tab === "sans" ? words.none : `${words.in} ${tabName}`} · ${all.length} au total` : `${all.length} engagés`}${lastEntry ? ` · mis à jour le ${formatDateTime(lastEntry.createdAt)}` : ""} · seuls les matchs validés comptent`}
      />
      <div className="toolbar">
        <SeasonPicker seasons={seasons} current={season.slug} />
        {admin && tab ? (
          <a
            className="btn btn-secondary btn-sm"
            href={
              showTeams
                ? `/api/export/equipes?saison=${season.slug}`
                : `/api/export/classement?${list.exportQuery([["saison", season.slug], ...(tab !== GENERAL_TAB ? ([["groupe", tab]] as [string, string][]) : [])])}`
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
          <div className="filter-row" role="group" aria-label={`Choisir ${words.the}`}>
            <span className="filter-label" aria-hidden="true">
              {words.One}
            </span>
            {tabs.map((t) => (
              <Link
                key={t.key}
                className="chip"
                href={`/classement?${new URLSearchParams({ saison: season.slug, groupe: t.key }).toString()}`}
                aria-current={tab === t.key ? "true" : undefined}
              >
                <GroupDot color={t.color} />
                {t.label}
              </Link>
            ))}
          </div>
        ) : null}
        {!showTeams && !selfOnly ? (
          <>
            <div className="filter-row" role="group" aria-label="Filtrer par étiquette">
              <span className="filter-label" aria-hidden="true">
                Étiquette
              </span>
              <Link
                className="chip"
                href={list.href({ filters: { etiquettes: undefined, classement: undefined } }, list.anchor)}
                scroll={false}
                aria-current={!tagOn && !serieOn ? "true" : undefined}
              >
                Tous
              </Link>
              {tags.map((t) => (
                <Link
                  key={t}
                  className="chip"
                  href={list.href({ filters: { etiquettes: { kind: "choice", values: [t] } } }, list.anchor)}
                  scroll={false}
                  aria-current={onlyValue(tagOn, t) ? "true" : undefined}
                >
                  {t}
                </Link>
              ))}
            </div>
            <div className="filter-row" role="group" aria-label="Filtrer par série">
              <span className="filter-label" aria-hidden="true">
                Série
              </span>
              {SERIES_OPTIONS.map((o) => (
                <Link
                  key={o.value}
                  className="chip"
                  href={list.href(
                    { filters: { classement: { kind: "choice", values: [o.value] } } },
                    list.anchor,
                  )}
                  scroll={false}
                  aria-current={onlyValue(serieOn, o.value) ? "true" : undefined}
                >
                  {o.label}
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
                ? `Aucun engagé dans ${words.this}`
                : "Aucun joueur ne correspond"
          }
        />
      ) : (
        <ListFrame
          list={list}
          page={
            selfOnly
              ? { ...listed.page, total: rows.length, pages: 1, page: 1, from: 1, to: rows.length }
              : listed.page
          }
          unfiltered={listed.unfiltered}
          panel={selfOnly ? "none" : "mobile"}
        >
          {sortedBy && !selfOnly ? (
            <p className="small muted">Trié par {sortedBy} — les rangs restent ceux du classement.</p>
          ) : null}
          {/* FR-2071 : retrouver sa ligne dans un classement filtré ou paginé */}
          {!admin &&
          !selfOnly &&
          mine &&
          minePage !== undefined &&
          (list.active.length > 0 || listed.page.pages > 1) ? (
            minePage === null ? (
              <p className="small muted">
                Votre ligne est hors des filtres.{" "}
                <Link className="link" href={list.clearHref} scroll={false}>
                  Effacer les filtres
                </Link>
              </p>
            ) : (
              <p className="small">
                {/* deux ancres : la carte sur téléphone, la ligne du tableau sur ordinateur */}
                <Link className="link hide-tablet-up" href={list.href({ page: minePage }, "moi-carte")}>
                  Voir ma ligne{listed.page.pages > 1 ? ` (page ${minePage})` : ""}
                </Link>
                <Link className="link hide-mobile" href={list.href({ page: minePage }, "moi")}>
                  Voir ma ligne{listed.page.pages > 1 ? ` (page ${minePage})` : ""}
                </Link>
              </p>
            )
          ) : null}
          <ol className="rank hide-tablet-up" aria-label="Classement">
            {shown.map((r) => {
              const me = r.playerId === user.id;
              return (
                <li
                  id={me ? "moi-carte" : undefined}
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
          <ListTable
            list={list}
            controls={!selfOnly}
            caption={`Classement ${season.title}`}
            columns={[
              { key: "rang", className: "num" },
              { key: "pseudo" },
              ...(showGroupPills ? [{ key: "groupe", label: words.One }] : []),
              { key: "classement" },
              { key: "etiquettes" },
              { key: "matchs", className: "num" },
              { key: "v", className: "num" },
              { key: "d", className: "num" },
              { key: "perfs", className: "num" },
              { key: "bonus", className: "num" },
              { key: "points", className: "num" },
              ...(admin ? [{ key: "detail", label: <span className="sr-only">Détail</span> }] : []),
            ]}
          >
            {shown.map((r) => {
              const me = r.playerId === user.id;
              return (
                <tr
                  id={me ? "moi" : undefined}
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
                  {showGroupPills ? (
                    <td>
                      {r.groupName ? (
                        <GroupPill name={r.groupName} color={r.groupColor} />
                      ) : (
                        <span className="subtle">—</span>
                      )}
                    </td>
                  ) : null}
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
          </ListTable>
        </ListFrame>
      )}

      {detailRow ? (
        <section className="section" id="detail" aria-labelledby="t-detail">
          <h2 className="section-title" id="t-detail">
            Détail du calcul — {detailRow.pseudo}
            {detailRow.groupName ? (
              <span className="subtle">
                {" "}
                · {words.one} <GroupPill name={detailRow.groupName} color={detailRow.groupColor} />,{" "}
                {detailRow.groupRank}e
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
                {detailRow.titles.map((t) => (
                  <div className="calc-row" key={`titre-${t.name}`}>
                    <span>
                      {t.won ? "Titre" : "Finale"} — {t.name}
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
