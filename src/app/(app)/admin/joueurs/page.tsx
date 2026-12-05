import type { Metadata } from "next";
import Link from "next/link";
import { accountCounts, listAccounts, listTags } from "@/server/services/accounts";
import { Icon, PageHead } from "@/components/ui";
import { Avatar } from "@/components/avatar";
import { ListFrame, ListTable } from "@/components/listing/list";
import { choiceFilter, listInMemory, type RawParams } from "@/listing";
import { accountsList } from "@/listing/lists";

export const metadata: Metadata = { title: "Joueurs" };

/** E08a — FR-022 ; filtres, tris et pagination : spec 020, FR-2061 */
export default async function JoueursPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const [all, counts, tags] = await Promise.all([listAccounts(), accountCounts(), listTags()]);
  const {
    list,
    rows: players,
    page,
    unfiltered,
  } = listInMemory(accountsList, sp, all, {
    base: "/admin/joueurs",
    choices: { etiquettes: tags.map((t) => ({ value: t.name, label: t.name })) },
  });
  const statut = choiceFilter(list.state, "statut");
  const tag = choiceFilter(list.state, "etiquettes");
  const only = (values: readonly string[] | undefined, v: string) => values?.length === 1 && values[0] === v;
  const statusChip = (v: string | undefined, label: string) => (
    <Link
      className="chip"
      href={list.href({ filters: { statut: v ? { kind: "choice", values: [v] } : undefined } }, list.anchor)}
      scroll={false}
      aria-current={(v ? only(statut, v) : !statut) ? "true" : undefined}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHead
        eyebrow="Comptes"
        title="Joueurs"
        lead={`${counts.total} comptes · ${counts.active} actifs · ${counts.disabled} désactivés. Seul l'admin peut créer un compte.`}
      />
      {/* Spec 011 : la liste commence plus haut (actions côte à côte, filtres libellés). */}
      <div className="btn-pair">
        <Link className="btn btn-primary" href="/admin/joueurs/nouveau">
          <Icon name="plus" />
          Nouveau joueur
        </Link>
        <Link className="btn btn-secondary" href="/admin/joueurs/import">
          <Icon name="upload" />
          Importer un CSV
        </Link>
      </div>
      {/* Spec 020, FR-2000 : les puces restent des raccourcis des filtres de colonnes. */}
      <div className="mb-4 mt-4">
        <div className="filter-row" role="group" aria-label="Filtrer par statut">
          <span className="filter-label" aria-hidden="true">
            Statut
          </span>
          {statusChip("active", `Actifs (${counts.active})`)}
          {statusChip("temporary", `Mdp temporaire (${counts.temporary})`)}
          {statusChip("disabled", `Désactivés (${counts.disabled})`)}
          {statusChip(undefined, "Tous")}
        </div>
        {tags.length > 0 ? (
          <div className="filter-row" role="group" aria-label="Filtrer par étiquette">
            <span className="filter-label" aria-hidden="true">
              Étiquette
            </span>
            {tags.map((t) => (
              <Link
                key={t.id}
                className="chip"
                href={list.href(
                  {
                    filters: {
                      etiquettes: only(tag, t.name) ? undefined : { kind: "choice", values: [t.name] },
                    },
                  },
                  list.anchor,
                )}
                scroll={false}
                aria-current={only(tag, t.name) ? "true" : undefined}
              >
                {t.name}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <ListFrame
        list={list}
        page={page}
        unfiltered={unfiltered}
        empty={<p className="muted">Aucun compte ne correspond.</p>}
      >
        <ul className="list hide-tablet-up">
          {players.map((p) => (
            <li key={p.id}>
              <Link className="item" href={`/admin/joueurs/${p.id}`}>
                <div className="item-main">
                  <div className="item-title">
                    <Avatar pseudo={p.pseudo} avatar={p.avatar} />
                    {p.pseudo}
                    {p.disabled ? (
                      <span className="badge badge-off">
                        <Icon name="lock" />
                        Désactivé
                      </span>
                    ) : p.temporary ? (
                      <span className="badge badge-wait">
                        <Icon name="key" />
                        Mdp temporaire
                      </span>
                    ) : null}
                  </div>
                  <div className="item-meta">
                    {p.ranking} · {p.tags.join(", ") || "—"} · {p.seasons} saison{p.seasons > 1 ? "s" : ""}
                  </div>
                </div>
                <span className="chev">
                  <Icon name="chev-r" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <ListTable
          list={list}
          caption="Liste des joueurs"
          columns={[
            { key: "pseudo" },
            { key: "classement" },
            { key: "etiquettes" },
            { key: "statut" },
            { key: "saisons", className: "num" },
            { key: "actions", label: <span className="sr-only">Actions</span> },
          ]}
        >
          {players.map((p) => (
            <tr key={p.id} className={p.disabled ? "is-off" : undefined}>
              <td className="strong">
                <span className="with-avatar">
                  <Avatar pseudo={p.pseudo} avatar={p.avatar} />
                  {p.pseudo}
                </span>
              </td>
              <td>{p.ranking}</td>
              <td>
                {p.tags.length ? (
                  p.tags.map((t) => (
                    <span key={t} className="badge badge-tag" style={{ marginRight: 4 }}>
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="subtle">—</span>
                )}
              </td>
              <td>
                {p.disabled ? (
                  <span className="badge badge-off">
                    <Icon name="lock" />
                    Désactivé
                  </span>
                ) : p.temporary ? (
                  <span className="badge badge-wait">
                    <Icon name="key" />
                    Mdp temporaire
                  </span>
                ) : (
                  <span className="badge badge-ok">
                    <Icon name="check" />
                    Actif
                  </span>
                )}
              </td>
              <td className="num">{p.seasons}</td>
              <td>
                <Link className="btn btn-ghost btn-sm" href={`/admin/joueurs/${p.id}`}>
                  <Icon name="edit" />
                  Gérer<span className="sr-only"> {p.pseudo}</span>
                </Link>
              </td>
            </tr>
          ))}
        </ListTable>
      </ListFrame>
      <p className="small subtle mt-4">
        Un compte n&apos;est jamais supprimé : il est désactivé (sessions coupées immédiatement, classements
        passés conservés).
      </p>
    </>
  );
}
