import type { Metadata } from "next";
import { GroupPill } from "@/components/group-color";
import { groupWords } from "@/groups/labels";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { enrolledSeasonsOf } from "@/server/services/enrollments";
import { groupStandings } from "@/server/services/standings";
import { EmptyState, Ordinal, PageHead, SeasonStatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Mes saisons" };

/** E06 — FR-126 ; spec 010, FR-1013 ; spec 019, FR-1926 */
export default async function MesSaisonsPage() {
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin/saisons");
  const enrollments = (await enrolledSeasonsOf(user.id)).filter((e) => e.season.status !== "DRAFT");
  const cards = await Promise.all(
    enrollments.map(async (e) => {
      const { rows, counts, teams } = await groupStandings(e.seasonId);
      const me = rows.find((s) => s.playerId === user.id);
      // FR-1942 : rang de l'équipe, si la saison montre tous les groupes
      const team =
        me?.groupId && e.season.groupVisibility === "ALL"
          ? teams.find((t) => t.groupId === me.groupId)
          : undefined;
      return {
        e,
        // spec 023, FR-2321
        words: groupWords(e.season.groupLabel),
        me,
        total: rows.length,
        groupTotal: me?.groupId ? (counts.get(me.groupId) ?? 0) : 0,
        team,
        teamCount: teams.length,
      };
    }),
  );
  return (
    <>
      <PageHead
        eyebrow="Historique"
        title="Mes saisons"
        lead="Toutes vos saisons. Celles qui sont clôturées ou archivées restent consultables."
      />
      {cards.length === 0 ? (
        <EmptyState icon="calendar" title="Aucune saison pour l'instant" />
      ) : (
        <div className="cases cases-2">
          {cards.map(({ e, words, me, total, groupTotal, team, teamCount }) => (
            <article className="case" key={e.id}>
              <div className="row-between nowrap" style={{ alignItems: "flex-start" }}>
                <h2 className="case-title mb-0">{e.season.title}</h2>
                <SeasonStatusBadge status={e.season.status} />
              </div>
              <p className="small subtle">
                Classement de départ {e.startingRanking}
                {me?.groupName ? (
                  <>
                    {` · ${words.one} `}
                    <GroupPill name={me.groupName} color={me.groupColor} />
                  </>
                ) : null}
              </p>
              {me ? (
                <>
                  <div className="stats mt-4">
                    {me.groupId ? (
                      <div>
                        <span className="stat-label">
                          {e.season.status === "OPEN" ? `Rang ${words.in}` : `Rang final ${words.of}`}
                        </span>
                        <span className="stat-value">
                          <Ordinal n={me.groupRank} />
                          <small> / {groupTotal}</small>
                        </span>
                      </div>
                    ) : null}
                    {!me.groupId || e.season.groupVisibility === "ALL" ? (
                      <div>
                        <span className="stat-label">
                          {me.groupId ? "Au général" : e.season.status === "OPEN" ? "Rang" : "Rang final"}
                        </span>
                        <span className="stat-value">
                          <Ordinal n={me.rank} />
                          <small> / {total}</small>
                        </span>
                      </div>
                    ) : null}
                    <div>
                      <span className="stat-label">Points</span>
                      <span className="stat-value">{me.points}</span>
                    </div>
                  </div>
                  <p className="small muted mt-4">
                    {me.wins} V · {me.losses} D · {me.perfs} perf{me.perfs > 1 ? "s" : ""}
                  </p>
                  {team ? (
                    <p className="small mt-2">
                      {e.season.status === "OPEN" ? "Équipe" : "Classement final de l'équipe"} <GroupPill name={team.name} color={team.color} /> :{" "}
                      <strong>
                        <Ordinal n={team.rank} /> sur {teamCount}
                      </strong>{" "}
                      · {team.points.toLocaleString("fr-FR")} pts
                    </p>
                  ) : null}
                </>
              ) : null}
              <div className="row">
                <Link className="btn btn-secondary btn-sm" href={`/classement?saison=${e.season.slug}`}>
                  Classement
                </Link>
                <Link className="btn btn-ghost btn-sm" href={`/matchs?saison=${e.season.slug}`}>
                  Mes matchs
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
