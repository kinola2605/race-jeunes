import type { TeamStanding } from "@/groups/groups";
import { GroupPill } from "./group-color";
import { EmptyState } from "./ui";

/** Spec 019, FR-1940 à FR-1942 : classement des équipes (total des points des membres de chaque groupe). */
export function TeamStandings({
  teams,
  ownGroupId,
  final,
}: {
  teams: TeamStanding[];
  ownGroupId: string | null | undefined;
  final: boolean;
}) {
  if (teams.length === 0) return <EmptyState icon="trophy" title="Aucune équipe dans cette saison" />;
  return (
    <section aria-labelledby="t-equipes">
      <h2 className="section-title" id="t-equipes">
        {final ? "Classement final des équipes" : "Classement des équipes"}
      </h2>
      <ol className="rank" aria-label={final ? "Classement final des équipes" : "Classement des équipes"}>
        {teams.map((t) => {
          const mine = t.groupId === ownGroupId;
          return (
            <li
              key={t.groupId}
              className={`rank-row${mine ? " is-me" : ""}`}
              aria-current={mine ? "true" : undefined}
            >
              <span className="rank-pos">{t.rank}</span>
              <div className="item-main">
                <div className="item-title">
                  <GroupPill name={t.name} color={t.color} className="group-pill-lg" />
                  {mine ? <span className="badge badge-me">Mon équipe</span> : null}
                </div>
                <div className="item-meta">
                  {t.members} joueur{t.members > 1 ? "s" : ""} · {t.wins} V · {t.perfs} perf
                  {t.perfs > 1 ? "s" : ""}
                </div>
              </div>
              <span className="rank-pts">
                {t.points.toLocaleString("fr-FR")}
                <small>pts</small>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="small subtle">
        Total des points des joueurs de chaque groupe. Un joueur changé de groupe apporte tous ses points à
        son nouveau groupe ; les engagés sans groupe ne comptent pour aucune équipe.
      </p>
    </section>
  );
}
