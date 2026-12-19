import type { Metadata } from "next";
import Link from "next/link";
import { auditEntries } from "@/server/services/dashboard";
import { Icon, PageHead, formatDateTime } from "@/components/ui";
import { ListFrame, ListTable } from "@/components/listing/list";
import { choiceFilter, openList, type RawParams } from "@/listing";
import { AUDIT_TYPES, auditList } from "@/listing/lists";

export const metadata: Metadata = { title: "Journal d'audit" };

/** Libellés lisibles des détails techniques (spec 011). Une clé inconnue est affichée telle quelle. */
const DETAIL_LABELS: Record<string, string> = {
  points: "points",
  season: "saison",
  ruleSetVersion: "barème v",
  score: "score",
  tournament: "tournoi",
  final: "finale",
  type: "type de match",
  avant: "avant",
  tournoiRetiré: "tournoi retiré",
  finaleRetirée: "finale retirée",
  created: "créés",
  updated: "mis à jour",
  skipped: "ignorés",
  reason: "motif",
  from: "avant",
  to: "après",
  ranking: "classement",
  tags: "étiquettes",
  goal: "objectif",
  matchGoal: "objectif",
  count: "nombre",
  status: "statut",
  title: "titre",
  version: "version",
};

function detailText(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  return Object.entries(details as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0))
    .map(([k, v]) => {
      const value = Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);
      const label = DETAIL_LABELS[k] ?? k;
      return label.endsWith(" v") ? `${label}${value}` : `${label} : ${value}`;
    })
    .join(" · ");
}

const dayOf = (d: Date) =>
  d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });
const timeOf = (d: Date) =>
  d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/** E13 — FR-142 ; filtres, tris et pagination : spec 020, FR-2062 */
export default async function JournalPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const list = openList(auditList, sp, { base: "/admin/journal" });
  const { rows: entries, page, unfiltered } = await auditEntries(list.state);
  const type = choiceFilter(list.state, "type");
  const onlyType = type?.length === 1 ? type[0] : undefined;
  const exportQuery = list.exportQuery();
  // sur mobile : regroupement par jour, dans l'ordre affiché
  const days: { day: string; items: typeof entries }[] = [];
  for (const e of entries) {
    const day = dayOf(e.at);
    const last = days.at(-1);
    if (last && last.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }

  return (
    <>
      <div className="head-row">
        <PageHead
          eyebrow="Traçabilité"
          title="Journal d'audit"
          lead="Lecture seule · non modifiable · aucune donnée personnelle ni mot de passe"
        />
        <a
          className="btn btn-secondary btn-sm"
          href={`/api/export/journal${exportQuery ? `?${exportQuery}` : ""}`}
          aria-label={list.active.length ? "Exporter les entrées filtrées (CSV)" : "Exporter (CSV)"}
        >
          <Icon name="download" />
          CSV
        </a>
      </div>
      {/* Spec 020, FR-2000 : les puces de type restent des raccourcis du filtre de la colonne Type. */}
      <div className="filter-row mb-4" role="group" aria-label="Filtrer par type">
        <span className="filter-label" aria-hidden="true">
          Type
        </span>
        <Link
          className="chip"
          href={list.href({ filters: { type: undefined } }, list.anchor)}
          scroll={false}
          aria-current={!type ? "true" : undefined}
        >
          Tout
        </Link>
        {AUDIT_TYPES.map((t) => (
          <Link
            key={t}
            className="chip"
            href={list.href({ filters: { type: { kind: "choice", values: [t] } } }, list.anchor)}
            scroll={false}
            aria-current={onlyType === t ? "true" : undefined}
          >
            {t}
          </Link>
        ))}
      </div>
      <ListFrame
        list={list}
        page={page}
        unfiltered={unfiltered}
        empty={<p className="muted">Aucune entrée.</p>}
      >
        <div className="hide-tablet-up">
          {days.map((d) => (
            <section key={d.day} aria-label={d.day}>
              <h2 className="section-title day-title">{d.day}</h2>
              <ul className="list">
                {d.items.map((e) => (
                  <li key={e.id}>
                    <div className="item" style={{ alignItems: "flex-start" }}>
                      <span className="log-time">{timeOf(e.at)}</span>
                      <div className="item-main">
                        <div className="item-title">
                          {e.action} <span className="badge badge-tag">{e.type}</span>
                        </div>
                        {e.target ? <div className="item-meta strong">{e.target}</div> : null}
                        {detailText(e.details) ? (
                          <div className="item-meta">{detailText(e.details)}</div>
                        ) : null}
                        <div className="item-meta">par {e.actorPseudo}</div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <ListTable
          list={list}
          caption="Journal d'audit"
          columns={[
            { key: "date" },
            { key: "auteur" },
            { key: "type" },
            { key: "action" },
            { key: "cible" },
            { key: "detail" },
          ]}
        >
          {entries.map((e) => (
            <tr key={e.id}>
              <td className="num" style={{ whiteSpace: "nowrap" }}>
                {formatDateTime(e.at)}
              </td>
              <td>{e.actorPseudo}</td>
              <td>
                <span className="badge badge-tag">{e.type}</span>
              </td>
              <td className="strong">{e.action}</td>
              <td className="small">{e.target}</td>
              <td className="muted small">{detailText(e.details)}</td>
            </tr>
          ))}
        </ListTable>
      </ListFrame>
    </>
  );
}
