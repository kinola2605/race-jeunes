import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LADDER } from "@/scoring";
import { getSeason } from "@/server/services/seasons";
import { enrollmentBoard } from "@/server/services/enrollments";
import { db } from "@/server/db";
import { assignGroupAction, enrollAction, startingRankingAction, unenrollAction } from "@/app/actions/admin";
import { listGroups } from "@/server/services/groups";
import { NO_GROUP_TAB } from "@/groups/groups";
import { groupWords } from "@/groups/labels";
import { ConfirmButton, SubmitButton } from "@/components/forms";
import { Flash, Icon, PageHead } from "@/components/ui";
import { GroupDot, GroupPill } from "@/components/group-color";
import { ListFrame } from "@/components/listing/list";
import { CheckAll } from "@/components/listing/client";
import { choiceFilter, currentQuery, listInMemory, type RawParams } from "@/listing";
import { enrolledListFor, toEnrollList } from "@/listing/lists";

export const metadata: Metadata = { title: "Engagements" };

const one = (v: string | readonly string[] | undefined) => (typeof v === "string" ? v : undefined);

/** E11 — FR-080 à FR-082 ; spec 019, FR-1911 à FR-1913 ; deux listes filtrables et paginées : spec 020, FR-2066 */
export default async function EngagementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawParams>;
}) {
  const { slug } = await params;
  const raw = await searchParams;
  const sp = { ok: one(raw.ok), erreur: one(raw.erreur), tag: one(raw.tag) };
  const season = await getSeason(slug);
  if (!season) notFound();
  const [board, groups] = await Promise.all([enrollmentBoard(season.id), listGroups(season.id)]);
  const matchCount = new Map<string, number>();
  for (const m of await db.match.findMany({
    where: { seasonId: season.id },
    select: { playerAId: true, playerBId: true },
  }))
    for (const id of [m.playerAId, m.playerBId]) if (id) matchCount.set(id, (matchCount.get(id) ?? 0) + 1);
  const writable = season.status === "DRAFT" || season.status === "OPEN";
  // spec 023, FR-2321 : « Groupe » ou « Catégorie » selon la saison
  const words = groupWords(season.groupLabel);
  const allEnrolled = board.filter((b) => b.enrollment);
  const allFree = board.filter((b) => !b.enrollment);
  const tags = [...new Set(allFree.flatMap((b) => b.tags))].sort();
  const enrolledTags = [...new Set(allEnrolled.flatMap((b) => b.tags))].sort();
  const preselect = (b: (typeof board)[number]) => (sp.tag ? b.tags.includes(sp.tag) : false);
  const base = `/admin/saisons/${season.slug}/engagements`;
  const asChoices = (values: string[]) => values.map((t) => ({ value: t, label: t }));
  // Spec 020 : deux listes indépendantes (paramètres « a. » et « e. ») sur la même page
  const free = listInMemory(toEnrollList, raw, allFree, { base, choices: { etiquettes: asChoices(tags) } });
  const enrolled = listInMemory(
    enrolledListFor(words.One),
    raw,
    allEnrolled.map((b) => ({
      ...b,
      groupKey: b.enrollment!.groupId ?? NO_GROUP_TAB,
      matches: matchCount.get(b.id) ?? 0,
    })),
    {
      base,
      choices: {
        etiquettes: asChoices(enrolledTags),
        groupe: [
          ...groups.map((g) => ({ value: g.id, label: g.name })),
          { value: NO_GROUP_TAB, label: words.None },
        ],
      },
    },
  );
  const groupOn = choiceFilter(enrolled.list.state, "groupe");
  const groupFilter = groupOn?.length === 1 ? groupOn[0] : undefined;
  const ungrouped = allEnrolled.filter((b) => !b.enrollment!.groupId).length;
  // FR-2050 : après une action, retour sur la même page avec les mêmes filtres, tris et pages
  const retour = currentQuery(raw);
  const withTag = (t: string | undefined) => {
    const p = new URLSearchParams(retour.slice(1));
    p.delete("tag");
    if (t) p.set("tag", t);
    const qs = p.toString();
    return `${base}${qs ? `?${qs}` : ""}`;
  };
  const groupHref = (g: string | undefined) =>
    enrolled.list.href(
      { filters: { groupe: g ? { kind: "choice", values: [g] } : undefined } },
      enrolled.list.anchor,
    );

  return (
    <>
      <PageHead
        eyebrow={
          <>
            <Link className="link" href="/admin/saisons">
              Saisons
            </Link>{" "}
            /{" "}
            <Link className="link" href={`/admin/saisons/${season.slug}`}>
              {season.slug}
            </Link>
          </>
        }
        title="Engagements"
        lead={`${allEnrolled.length} engagés · classement de référence ${season.rankingMode === "FROZEN" ? "figé à l'engagement" : "évolutif"} (paramètre de saison)`}
      />
      <Flash ok={sp.ok} error={sp.erreur} />
      {!writable ? (
        <p className="muted">Saison en lecture seule : les engagements ne sont plus modifiables.</p>
      ) : null}

      {writable && allFree.length > 0 ? (
        <section className="section" style={{ marginTop: 0 }} aria-labelledby="t-free">
          <h2 className="section-title" id="t-free">
            À engager ({allFree.length})
          </h2>
          <div className="filter-row mb-4" role="group" aria-label="Sélection rapide par étiquette">
            <span className="filter-label" aria-hidden="true">
              Cocher
            </span>
            <Link className={`chip${!sp.tag ? " is-on" : ""}`} href={withTag(undefined)} scroll={false}>
              Aucun
            </Link>
            {tags.map((t) => (
              <Link
                key={t}
                className={`chip${sp.tag === t ? " is-on" : ""}`}
                href={withTag(t)}
                scroll={false}
              >
                {t}
              </Link>
            ))}
          </div>
          <ListFrame list={free.list} page={free.page} unfiltered={free.unfiltered} panel="always">
            <form action={enrollAction} className="select-form" data-check-scope>
              <input type="hidden" name="seasonId" value={season.id} />
              <input type="hidden" name="retour" value={retour} />
              {free.rows.length > 1 ? (
                <div className="mb-4">
                  <CheckAll name="userId" label="Tout cocher sur cette page" />
                </div>
              ) : null}
              {/* Clé sur l'étiquette : les cases pré-cochées (defaultChecked) se remontent à chaque navigation. */}
              <ul key={`free-${sp.tag ?? ""}`} className="list" aria-label="Joueurs non engagés">
                {free.rows.map((b) => (
                  <li key={b.id}>
                    <label className="item" style={{ cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        name="userId"
                        value={b.id}
                        defaultChecked={preselect(b)}
                        style={{ width: 24, height: 24, margin: 4, accentColor: "var(--accent)" }}
                      />
                      <div className="item-main">
                        <div className="item-title">{b.pseudo}</div>
                        <div className="item-meta">
                          {b.ranking} · {b.tags.join(", ") || "sans étiquette"}
                        </div>
                      </div>
                    </label>
                  </li>
                ))}
              </ul>
              {/* Spec 011 : la barre n'apparaît que si au moins un joueur est coché, avec le nombre coché. */}
              <div className="select-bar">
                <span>
                  <span className="select-count" aria-hidden="true" /> sélectionné(s)
                </span>
                <div className="row" style={{ gap: 8, justifyContent: "flex-end", marginLeft: "auto" }}>
                  {groups.length > 0 ? (
                    <>
                      <label className="sr-only" htmlFor="enroll-group">
                        {words.One} des joueurs engagés
                      </label>
                      <select
                        className="select"
                        id="enroll-group"
                        name="groupId"
                        defaultValue={groupFilter && groupFilter !== NO_GROUP_TAB ? groupFilter : ""}
                        style={{ width: "auto" }}
                      >
                        <option value="">{words.None}</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : null}
                  <SubmitButton>
                    <Icon name="plus" />
                    Engager la sélection
                  </SubmitButton>
                </div>
              </div>
            </form>
          </ListFrame>
        </section>
      ) : null}

      <section className="section" aria-labelledby="t-enr">
        <h2 className="section-title" id="t-enr">
          Engagés ({allEnrolled.length})
        </h2>
        {groups.length > 0 ? (
          <div className="mb-4">
            <div className="filter-row" role="group" aria-label={`Filtrer les engagés par ${words.one}`}>
              <span className="filter-label" aria-hidden="true">
                {words.One}
              </span>
              <Link
                className="chip"
                href={groupHref(undefined)}
                scroll={false}
                aria-current={!groupOn ? "true" : undefined}
              >
                Tous
              </Link>
              {groups.map((g) => (
                <Link
                  key={g.id}
                  className="chip"
                  href={groupHref(g.id)}
                  scroll={false}
                  aria-current={groupFilter === g.id ? "true" : undefined}
                >
                  <GroupDot color={g.color} />
                  {g.name} · {g.members}
                </Link>
              ))}
              <Link
                className="chip"
                href={groupHref(NO_GROUP_TAB)}
                scroll={false}
                aria-current={groupFilter === NO_GROUP_TAB ? "true" : undefined}
              >
                {words.None} · {ungrouped}
              </Link>
            </div>
            {writable && enrolledTags.length > 0 ? (
              <div className="filter-row" role="group" aria-label="Cocher les engagés par étiquette">
                <span className="filter-label" aria-hidden="true">
                  Cocher
                </span>
                <Link className={`chip${!sp.tag ? " is-on" : ""}`} href={withTag(undefined)} scroll={false}>
                  Aucun
                </Link>
                {enrolledTags.map((t) => (
                  <Link
                    key={t}
                    className={`chip${sp.tag === t ? " is-on" : ""}`}
                    href={withTag(t)}
                    scroll={false}
                  >
                    {t}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {/* Spec 019, FR-1911 : les cases des engagés alimentent le formulaire de placement (attribut form), les
            formulaires de chaque ligne restent indépendants. */}
        <ListFrame list={enrolled.list} page={enrolled.page} unfiltered={enrolled.unfiltered} panel="always">
          <div className={groups.length > 0 && writable ? "select-form" : undefined} data-check-scope>
            {groups.length > 0 && writable && enrolled.rows.length > 1 ? (
              <div className="mb-4">
                <CheckAll name="userId" label="Tout cocher sur cette page" />
              </div>
            ) : null}
            <ul key={`enrolled-${sp.tag ?? ""}`} className="list">
              {enrolled.rows.map((b) => (
                <li key={b.id}>
                  <div className="enr-row">
                    {groups.length > 0 && writable ? (
                      <input
                        type="checkbox"
                        form="assign-group"
                        name="userId"
                        value={b.id}
                        defaultChecked={preselect(b)}
                        aria-label={`Sélectionner ${b.pseudo}`}
                        style={{ width: 24, height: 24, margin: 4, accentColor: "var(--accent)" }}
                      />
                    ) : null}
                    <div className="item-main">
                      <div className="item-title">
                        {b.pseudo}
                        {groups.length > 0 ? (
                          b.enrollment!.group ? (
                            <GroupPill name={b.enrollment!.group.name} color={b.enrollment!.group.color} />
                          ) : (
                            <span className="badge badge-off">{words.None}</span>
                          )
                        ) : null}
                      </div>
                      <div className="item-meta">
                        {b.enrollment!.startingRanking === b.ranking
                          ? `départ ${b.ranking}`
                          : `départ ${b.enrollment!.startingRanking} · actuel ${b.ranking}`}
                        {b.tags.length ? ` · ${b.tags.join(", ")}` : ""}
                      </div>
                    </div>
                    {writable ? (
                      <div className="enr-controls">
                        <form action={startingRankingAction} className="enr-controls">
                          <input type="hidden" name="seasonId" value={season.id} />
                          <input type="hidden" name="retour" value={retour} />
                          <input type="hidden" name="userId" value={b.id} />
                          <label className="sr-only" htmlFor={`r-${b.id}`}>
                            Classement de départ de {b.pseudo}
                          </label>
                          <select
                            className="select"
                            id={`r-${b.id}`}
                            name="ranking"
                            defaultValue={b.enrollment!.startingRanking}
                          >
                            {LADDER.map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                          <button className="btn btn-ghost btn-sm" type="submit">
                            Modifier
                          </button>
                        </form>
                        {!matchCount.has(b.id) ? (
                          <form action={unenrollAction}>
                            <input type="hidden" name="seasonId" value={season.id} />
                            <input type="hidden" name="retour" value={retour} />
                            <input type="hidden" name="userId" value={b.id} />
                            <ConfirmButton message={`Retirer ${b.pseudo} de la saison ?`}>
                              <Icon name="x" />
                              Retirer
                            </ConfirmButton>
                          </form>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {groups.length > 0 && writable ? (
              <form id="assign-group" action={assignGroupAction} className="select-bar">
                <input type="hidden" name="seasonId" value={season.id} />
                <input type="hidden" name="back" value="engagements" />
                <input type="hidden" name="retour" value={retour} />
                <span>
                  <span className="select-count" aria-hidden="true" /> sélectionné(s)
                </span>
                <div className="row" style={{ gap: 8, justifyContent: "flex-end", marginLeft: "auto" }}>
                  <label className="sr-only" htmlFor="assign-group-id">
                    Placer {words.in}
                  </label>
                  <select
                    className="select"
                    id="assign-group-id"
                    name="groupId"
                    defaultValue={groups[0]?.id}
                    style={{ width: "auto" }}
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                    <option value="">{words.None}</option>
                  </select>
                  <SubmitButton>Placer {words.in}</SubmitButton>
                </div>
              </form>
            ) : null}
          </div>
        </ListFrame>
        <p className="small subtle">
          Un engagé ayant des matchs ne peut pas être retiré. Les comptes désactivés n&apos;apparaissent pas
          dans la liste à engager.
        </p>
      </section>
    </>
  );
}
