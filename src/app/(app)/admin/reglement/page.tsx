import type { Metadata } from "next";
import Link from "next/link";
import { publishedRules, rulesDraft, rulesVersions } from "@/server/services/rules";
import { discardRulesDraftAction, startFromTemplateAction } from "@/app/actions/rules";
import { ConfirmButton, SubmitButton } from "@/components/forms";
import { Flash, Icon, PageHead, formatDateTime } from "@/components/ui";
import { formatVersion } from "@/rules/markdown";
import { RulesEditor } from "./rules-editor";

export const metadata: Metadata = { title: "Règlement" };

/** Spec 025 — FR-2500 à FR-2505 : rédaction, brouillon, publication et historique du règlement du club. */
export default async function AdminRulesPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const [draft, published, versions] = await Promise.all([rulesDraft(), publishedRules(), rulesVersions()]);
  const initial = draft?.content ?? published?.content ?? "";
  const nothingYet = !draft && !published;

  return (
    <>
      <PageHead
        eyebrow="Administration"
        title="Règlement du club"
        lead="Un seul règlement pour le club, lu par les joueurs dans l'onglet « Règlement » et par les familles depuis la page de connexion."
      />
      <Flash ok={sp.ok} error={sp.erreur} />

      {/* FR-2502 : rappel permanent (pas de role="alert" : il n'annonce pas une erreur). */}
      <div className="alert alert-warn mb-4" id="rules-pii">
        <Icon name="shield" />
        <div className="alert-body">
          <span className="alert-title">Aucune donnée personnelle dans le règlement</span>
          <div className="small">
            Ni nom, ni téléphone, ni adresse e-mail d&apos;une personne : les coordonnées à indiquer sont celles du
            club.
          </div>
        </div>
      </div>

      <p className="small muted" aria-live="polite">
        {published ? (
          <>
            En vigueur : <strong>{formatVersion(published.version, published.publishedAt)}</strong>.{" "}
            <Link href="/reglement">Voir comme un joueur</Link>.
          </>
        ) : (
          "Aucune version publiée : les joueurs voient « Le club n'a pas encore publié de règlement »."
        )}{" "}
        {draft ? (
          <>
            Brouillon enregistré le {formatDateTime(draft.updatedAt)} par {draft.updatedByPseudo}
            {draft.basedOn ? ` (repris de la version ${draft.basedOn})` : ""}.
          </>
        ) : published ? (
          "Pas de brouillon : le texte ci-dessous est la version en vigueur."
        ) : null}
      </p>

      {nothingYet ? (
        <section className="case mb-4" aria-labelledby="t-template">
          <h2 className="case-title" id="t-template">
            Partir du modèle
          </h2>
          <p className="small muted">
            Trois parties prêtes à adapter : « La compétition », « Utiliser l&apos;application » et « Vos données
            personnelles ». Remplacez les repères entre crochets (<code>[Nom du club]</code>…) ; la partie données
            personnelles est une base que le club, responsable du traitement, doit relire.
          </p>
          <form action={startFromTemplateAction}>
            <SubmitButton className="btn btn-secondary">
              <Icon name="edit" />
              Partir du modèle
            </SubmitButton>
          </form>
        </section>
      ) : null}

      <RulesEditor key={`${draft?.updatedAt.getTime() ?? "x"}-${published?.version ?? 0}`} initial={initial} />

      {draft ? (
        <form action={discardRulesDraftAction} className="mt-4">
          <ConfirmButton message="Abandonner le brouillon ? La version publiée reste en vigueur." className="btn btn-ghost">
            <Icon name="x" />
            Abandonner le brouillon
          </ConfirmButton>
        </form>
      ) : null}

      <section className="section mt-8" aria-labelledby="t-versions">
        <h2 className="section-title" id="t-versions">
          Versions publiées
        </h2>
        {versions.length ? (
          <ul className="list">
            {versions.map((v) => (
              <li key={v.version} className="row-between">
                <span>
                  <strong>{formatVersion(v.version, v.publishedAt)}</strong>
                  <span className="small muted"> · publiée par {v.publishedByPseudo}</span>
                </span>
                <Link className="btn btn-ghost btn-sm" href={`/admin/reglement/version/${v.version}`}>
                  <Icon name="eye" />
                  Consulter
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">Aucune version publiée pour l&apos;instant.</p>
        )}
      </section>
    </>
  );
}
