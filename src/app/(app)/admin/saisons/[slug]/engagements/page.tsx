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
import { ConfirmButton, SubmitButton } from "@/components/forms";
import { Flash, Icon, PageHead } from "@/components/ui";
import { GroupDot, GroupPill } from "@/components/group-color";

export const metadata: Metadata = { title: "Engagements" };

/** E11 — FR-080 à FR-082 ; spec 019, FR-1911 à FR-1913 */
export default async function EngagementsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ok?: string; erreur?: string; tag?: string; groupe?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const season = await getSeason(slug);
  if (!season) notFound();
  const [board, groups] = await Promise.all([enrollmentBoard(season.id), listGroups(season.id)]);
  const played = new Set(
    (await db.match.findMany({ where: { seasonId: season.id }, select: { playerAId: true, playerBId: true } })).flatMap((m) => [m.playerAId, m.playerBId ?? ""]),
  );
  const writable = season.status === "DRAFT" || season.status === "OPEN";
  const allEnrolled = board.filter((b) => b.enrollment);
  const free = board.filter((b) => !b.enrollment);
  const tags = [...new Set(free.flatMap((b) => b.tags))].sort();
  const enrolledTags = [...new Set(allEnrolled.flatMap((b) => b.tags))].sort();
  const preselect = (b: (typeof board)[number]) => (sp.tag ? b.tags.includes(sp.tag) : false);
  // spec 019, FR-1911 : filtre des engagés par groupe (?groupe=<id>|sans)
  const groupFilter = sp.groupe === NO_GROUP_TAB || groups.some((g) => g.id === sp.groupe) ? sp.groupe : undefined;
  const enrolled = groupFilter ? allEnrolled.filter((b) => (b.enrollment!.groupId ?? NO_GROUP_TAB) === groupFilter) : allEnrolled;
  const ungrouped = allEnrolled.filter((b) => !b.enrollment!.groupId).length;
  const base = `/admin/saisons/${season.slug}/engagements`;
  const href = (p: { tag?: string; groupe?: string }) => {
    const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${base}?${q.toString()}` : base;
  };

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
      {!writable ? <p className="muted">Saison en lecture seule : les engagements ne sont plus modifiables.</p> : null}

      {writable && free.length > 0 ? (
        <section className="section" style={{ marginTop: 0 }} aria-labelledby="t-free">
          <h2 className="section-title" id="t-free">
            À engager ({free.length})
          </h2>
          <div className="filter-row mb-4" role="group" aria-label="Sélection rapide par étiquette">
            <span className="filter-label" aria-hidden="true">
              Cocher
            </span>
            <Link className={`chip${!sp.tag ? " is-on" : ""}`} href={href({ groupe: groupFilter })}>
              Aucun
            </Link>
            {tags.map((t) => (
              <Link key={t} className={`chip${sp.tag === t ? " is-on" : ""}`} href={href({ tag: t, groupe: groupFilter })}>
                {t}
              </Link>
            ))}
          </div>
          <form action={enrollAction} className="select-form">
            <input type="hidden" name="seasonId" value={season.id} />
            {/* Clé sur l'étiquette : les cases pré-cochées (defaultChecked) se remontent à chaque navigation. */}
            <ul key={`free-${sp.tag ?? ""}`} className="list" aria-label="Joueurs non engagés">
              {free.map((b) => (
                <li key={b.id}>
                  <label className="item" style={{ cursor: "pointer" }}>
                    <input type="checkbox" name="userId" value={b.id} defaultChecked={preselect(b)} style={{ width: 24, height: 24, margin: 4, accentColor: "var(--accent)" }} />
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
                      Groupe des joueurs engagés
                    </label>
                    <select className="select" id="enroll-group" name="groupId" defaultValue={groupFilter && groupFilter !== NO_GROUP_TAB ? groupFilter : ""} style={{ width: "auto" }}>
                      <option value="">Sans groupe</option>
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
        </section>
      ) : null}

      <section className="section" aria-labelledby="t-enr">
        <h2 className="section-title" id="t-enr">
          Engagés ({groupFilter ? `${enrolled.length} sur ${allEnrolled.length}` : allEnrolled.length})
        </h2>
        {groups.length > 0 ? (
          <div className="mb-4">
            <div className="filter-row" role="group" aria-label="Filtrer les engagés par groupe">
              <span className="filter-label" aria-hidden="true">
                Groupe
              </span>
              <Link className="chip" href={href({ tag: sp.tag })} aria-current={!groupFilter ? "true" : undefined}>
                Tous
              </Link>
              {groups.map((g) => (
                <Link key={g.id} className="chip" href={href({ tag: sp.tag, groupe: g.id })} aria-current={groupFilter === g.id ? "true" : undefined}>
                  <GroupDot color={g.color} />
                  {g.name} · {g.members}
                </Link>
              ))}
              <Link className="chip" href={href({ tag: sp.tag, groupe: NO_GROUP_TAB })} aria-current={groupFilter === NO_GROUP_TAB ? "true" : undefined}>
                Sans groupe · {ungrouped}
              </Link>
            </div>
            {writable && enrolledTags.length > 0 ? (
              <div className="filter-row" role="group" aria-label="Cocher les engagés par étiquette">
                <span className="filter-label" aria-hidden="true">
                  Cocher
                </span>
                <Link className={`chip${!sp.tag ? " is-on" : ""}`} href={href({ groupe: groupFilter })}>
                  Aucun
                </Link>
                {enrolledTags.map((t) => (
                  <Link key={t} className={`chip${sp.tag === t ? " is-on" : ""}`} href={href({ tag: t, groupe: groupFilter })}>
                    {t}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {/* Spec 019, FR-1911 : les cases des engagés alimentent le formulaire de placement (attribut form), les
            formulaires de chaque ligne restent indépendants. */}
        <div className={groups.length > 0 && writable ? "select-form" : undefined}>
          <ul key={`enrolled-${sp.tag ?? ""}`} className="list">
            {enrolled.map((b) => (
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
                          <span className="badge badge-off">Sans groupe</span>
                        )
                      ) : null}
                    </div>
                    <div className="item-meta">
                      {b.enrollment!.startingRanking === b.ranking ? `départ ${b.ranking}` : `départ ${b.enrollment!.startingRanking} · actuel ${b.ranking}`}
                      {b.tags.length ? ` · ${b.tags.join(", ")}` : ""}
                    </div>
                  </div>
                  {writable ? (
                    <div className="enr-controls">
                      <form action={startingRankingAction} className="enr-controls">
                        <input type="hidden" name="seasonId" value={season.id} />
                        <input type="hidden" name="userId" value={b.id} />
                        <label className="sr-only" htmlFor={`r-${b.id}`}>
                          Classement de départ de {b.pseudo}
                        </label>
                        <select className="select" id={`r-${b.id}`} name="ranking" defaultValue={b.enrollment!.startingRanking}>
                          {LADDER.map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                        <button className="btn btn-ghost btn-sm" type="submit">
                          Modifier
                        </button>
                      </form>
                      {!played.has(b.id) ? (
                        <form action={unenrollAction}>
                          <input type="hidden" name="seasonId" value={season.id} />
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
              {groupFilter ? <input type="hidden" name="filtre" value={groupFilter} /> : null}
              <span>
                <span className="select-count" aria-hidden="true" /> sélectionné(s)
              </span>
              <div className="row" style={{ gap: 8, justifyContent: "flex-end", marginLeft: "auto" }}>
                <label className="sr-only" htmlFor="assign-group-id">
                  Placer dans le groupe
                </label>
                <select className="select" id="assign-group-id" name="groupId" defaultValue={groups[0]?.id} style={{ width: "auto" }}>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                  <option value="">Sans groupe</option>
                </select>
                <SubmitButton>Placer dans le groupe</SubmitButton>
              </div>
            </form>
          ) : null}
        </div>
        <p className="small subtle">Un engagé ayant des matchs ne peut pas être retiré. Les comptes désactivés n&apos;apparaissent pas dans la liste à engager.</p>
      </section>
    </>
  );
}
