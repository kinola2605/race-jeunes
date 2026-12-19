"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createSeasonAction } from "@/app/actions/admin";
import { SubmitButton } from "@/components/forms";
import { GroupColorPicker } from "@/components/group-color-picker";
import { Alert, Icon, PiiNotice } from "@/components/ui";
import { AUTO_COLOR, NO_COLOR, type GroupColor } from "@/groups/colors";
import { GROUP_NAME_MAX, MAX_GROUPS } from "@/groups/groups";
import { CATEGORY_TEMPLATE, mergeTemplate, type GroupLabel } from "@/groups/labels";

export interface RuleSetSource {
  id: string;
  version: number;
  slug: string;
}

export interface GroupsSource {
  slug: string;
  title: string;
  /** spec 021, FR-2103 : noms et couleurs, dans l'ordre */
  groups: { name: string; color: GroupColor | null }[];
}

/** Ligne de l'éditeur : nom saisi et choix de couleur (« auto », clé de palette ou « aucune »). */
interface GroupRow {
  name: string;
  color: string;
}

/** E09b — FR-040 ; spec 019, FR-1904 et FR-1905 : groupes saisis dès la création de la saison. */
export function SeasonForm({ sources, groupSources }: { sources: RuleSetSource[]; groupSources: GroupsSource[] }) {
  const [state, action] = useActionState(createSeasonAction, undefined);
  // Après une erreur, la saisie est réaffichée : la clé force la reprise des valeurs par défaut.
  const key = state ? `${state.error}|${JSON.stringify(state.values)}|${state.groups.join("\u0001")}|${state.groupColors.join(",")}` : "init";
  return <SeasonFormBody key={key} action={action} state={state} sources={sources} groupSources={groupSources} />;
}

function SeasonFormBody({
  action,
  state,
  sources,
  groupSources,
}: {
  action: (fd: FormData) => void;
  state: Awaited<ReturnType<typeof createSeasonAction>>;
  sources: RuleSetSource[];
  groupSources: GroupsSource[];
}) {
  const v = state?.values ?? {};
  const bareme = v.bareme || (sources.length > 0 ? "copy" : "empty");
  return (
    <form className="layout-2" action={action}>
      <div>
        {state?.error ? (
          <div className="mb-4">
            <Alert kind="ko" title={state.error} />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="title">
            Titre <span className="req" aria-hidden="true">*</span>
          </label>
          <input className="input" id="title" name="title" required minLength={3} maxLength={80} defaultValue={v.title} placeholder="Race jeunes 2027-2028" aria-describedby="title-pii" />
          <PiiNotice id="title-pii" />
        </div>
        <div className="field">
          <label htmlFor="slug">
            Identifiant <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            className="input mono"
            id="slug"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={60}
            defaultValue={v.slug}
            placeholder="race-jeunes-2027-28"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="slug-h"
          />
          <p className="hint" id="slug-h">
            Unique et stable : minuscules, chiffres et tirets. Non modifiable après l&apos;ouverture.
          </p>
        </div>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="startsOn">
              Début <span className="subtle small">(facultatif)</span>
            </label>
            <input className="input" id="startsOn" name="startsOn" type="date" defaultValue={v.startsOn} />
          </div>
          <div className="field grow">
            <label htmlFor="endsOn">
              Fin <span className="subtle small">(facultatif)</span>
            </label>
            <input className="input" id="endsOn" name="endsOn" type="date" defaultValue={v.endsOn} />
          </div>
        </div>
        <p className="hint" style={{ marginTop: -12, marginBottom: "var(--s-5)" }}>
          Dates purement informatives : elles ne bloquent pas la saisie.
        </p>
        <fieldset>
          <legend>Classement de référence des engagés</legend>
          <label className="check">
            <input type="radio" name="rankingMode" value="FROZEN" defaultChecked={v.rankingMode !== "EVOLVING"} /> Figé à l&apos;engagement
          </label>
          <label className="check">
            <input type="radio" name="rankingMode" value="EVOLVING" defaultChecked={v.rankingMode === "EVOLVING"} /> Évolutif (classement en vigueur à la date du match)
          </label>
        </fieldset>
        <fieldset>
          <legend>Visibilité du classement</legend>
          <label className="check">
            <input type="radio" name="visibility" value="ALL" defaultChecked={!v.visibility || v.visibility === "ALL"} /> Visible par tous les joueurs connectés
          </label>
          <label className="check">
            <input type="radio" name="visibility" value="ENROLLED" defaultChecked={v.visibility === "ENROLLED"} /> Visible uniquement par les engagés
          </label>
          <label className="check">
            <input type="radio" name="visibility" value="SELF" defaultChecked={v.visibility === "SELF"} /> Masqué (chaque joueur ne voit que son rang)
          </label>
        </fieldset>
        {/* spec 024, FR-2400 et FR-2405 */}
        <fieldset aria-describedby="validation-h">
          <legend>Validation des matchs déclarés</legend>
          <label className="check">
            <input type="radio" name="validationMode" value="MANUAL" defaultChecked={v.validationMode !== "AUTOMATIC"} /> Manuelle : l&apos;admin valide chaque match
          </label>
          <label className="check">
            <input type="radio" name="validationMode" value="AUTOMATIC" defaultChecked={v.validationMode === "AUTOMATIC"} /> Automatique : le match compte dès sa déclaration
          </label>
          <label className="check" style={{ marginLeft: 34 }}>
            <input type="checkbox" name="opponentConfirmation" defaultChecked={v.opponentConfirmation === "on"} /> Confirmation par l&apos;adversaire (match contre un joueur du club)
          </label>
          <p className="hint" id="validation-h">
            En automatique, les doublons probables restent en attente ; l&apos;admin peut annuler tout match validé.
          </p>
        </fieldset>
      </div>
      <div>
        <fieldset>
          <legend>Barème</legend>
          <label className="check">
            <input type="radio" name="bareme" value="copy" defaultChecked={bareme === "copy"} disabled={sources.length === 0} /> Dupliquer le barème d&apos;une saison existante
          </label>
          {sources.length > 0 ? (
            <div className="field" style={{ marginLeft: 34 }}>
              <label htmlFor="copyFromRuleSetId" className="sr-only">
                Barème source
              </label>
              <select className="select" id="copyFromRuleSetId" name="copyFromRuleSetId" defaultValue={v.copyFromRuleSetId}>
                {sources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.slug} — v{r.version}
                  </option>
                ))}
              </select>
              <p className="hint">Copie indépendante : la modifier ne touchera jamais la saison source. Elle est publiée en v1.</p>
            </div>
          ) : null}
          <label className="check">
            <input type="radio" name="bareme" value="empty" defaultChecked={bareme === "empty"} /> Partir d&apos;un barème vide (brouillon à compléter)
          </label>
        </fieldset>
        <GroupsEditor initial={(state?.groups ?? []).map((name, i) => ({ name, color: state?.groupColors[i] ?? AUTO_COLOR }))} initialCopiedFrom={v.groupsCopiedFrom ?? ""} initialVisibility={v.groupVisibility === "OWN" ? "OWN" : "ALL"} initialLabel={v.groupLabel === "CATEGORY" ? "CATEGORY" : "GROUP"} sources={groupSources} />
        <div className="actions">
          <SubmitButton>Créer en brouillon</SubmitButton>
          <Link className="btn btn-ghost" href="/admin/saisons">
            Annuler
          </Link>
        </div>
        <p className="small subtle">Une saison brouillon n&apos;est visible que des admins. Ajustez le barème et engagez les joueurs avant de l&apos;ouvrir.</p>
      </div>
    </form>
  );
}

/**
 * FR-1904 : liste ordonnée de noms ; FR-1905 : pré-remplissage depuis une saison existante ; spec 023, FR-2320 et
 * FR-2321 : modèle « Catégories jeunes » et libellé « Groupe » ou « Catégorie ».
 */
function GroupsEditor({
  initial,
  initialCopiedFrom,
  initialVisibility,
  initialLabel,
  sources,
}: {
  initial: GroupRow[];
  initialCopiedFrom: string;
  initialVisibility: "ALL" | "OWN";
  initialLabel: GroupLabel;
  sources: GroupsSource[];
}) {
  const [rows, setRows] = useState<GroupRow[]>(initial);
  const [label, setLabel] = useState<GroupLabel>(initialLabel);
  const names = rows.map((r) => r.name);
  const [copiedFrom, setCopiedFrom] = useState(initialCopiedFrom);
  const [source, setSource] = useState(sources[0]?.slug ?? "");
  const [announce, setAnnounce] = useState("");
  // La trace « reprise de » n'est envoyée que si la liste reprise n'a pas été modifiée.
  const copied = sources.find((s) => s.slug === copiedFrom);
  const unchanged = copied !== undefined && copied.groups.length === names.length && copied.groups.every((g, i) => g.name === names[i]);

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= names.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setRows(next);
    setAnnounce(`« ${names[i] || "Groupe sans nom"} » en position ${j + 1}.`);
  };

  return (
    <fieldset aria-describedby="groups-h">
      <legend>
        Groupes <span className="subtle small">(facultatif)</span>
      </legend>
      <p className="hint" id="groups-h">
        Chaque groupe a son propre classement dans la saison (ex. « Orange », « Vert », « Compétition »). Sans groupe, un seul classement. Vous pourrez les modifier ensuite. {MAX_GROUPS} groupes au plus. Couleur « Automatique » : celle du nom s&apos;il en contient une (« Orange »), sinon une couleur encore libre.
      </p>
      {sources.length > 0 ? (
        <div className="row mb-4" style={{ gap: 8, alignItems: "flex-end" }}>
          <div className="field grow" style={{ margin: 0 }}>
            <label htmlFor="groups-source" className="small">
              Reprendre les groupes de
            </label>
            <select className="select" id="groups-source" value={source} onChange={(e) => setSource(e.target.value)}>
              {sources.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.slug} — {s.groups.length} groupe{s.groups.length > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            style={{ minHeight: 44 }}
            onClick={() => {
              const s = sources.find((x) => x.slug === source);
              if (!s) return;
              setRows(s.groups.map((g) => ({ name: g.name, color: g.color ?? NO_COLOR })));
              setCopiedFrom(s.slug);
              setAnnounce(`${s.groups.length} groupes repris de ${s.slug}.`);
            }}
          >
            Reprendre
          </button>
        </div>
      ) : null}
      {/* Spec 023, FR-2320 : les catégories du modèle s'ajoutent aux lignes existantes, sans doublon */}
      <div className="row mb-4" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button
          className="btn btn-secondary btn-sm"
          type="button"
          style={{ minHeight: 44 }}
          disabled={names.filter((n) => n.trim() !== "").length >= MAX_GROUPS}
          onClick={() => {
            const kept = rows.filter((r) => r.name.trim() !== "");
            const { added } = mergeTemplate(
              kept.map((r) => r.name),
              CATEGORY_TEMPLATE,
            );
            setRows([...kept, ...added.map((name) => ({ name, color: AUTO_COLOR }))]);
            setLabel("CATEGORY");
            setAnnounce(added.length > 0 ? `Catégories ajoutées : ${added.join(", ")}.` : "Toutes les catégories du modèle sont déjà dans la liste.");
          }}
        >
          Modèle « Catégories jeunes »
        </button>
        <span className="small subtle">{CATEGORY_TEMPLATE.join(", ")}, modifiables avant la création</span>
      </div>
      {names.length > 0 ? (
        <ol className="list mb-4" aria-label="Groupes de la saison">
          {rows.map(({ name, color }, i) => (
            <li key={i} className="row" style={{ gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <label className="sr-only" htmlFor={`group-${i}`}>
                Nom du groupe {i + 1}
              </label>
              <input
                className="input grow"
                id={`group-${i}`}
                name="group"
                value={name}
                maxLength={GROUP_NAME_MAX}
                aria-describedby="groups-pii"
                onChange={(e) => setRows(rows.map((r, k) => (k === i ? { ...r, name: e.target.value } : r)))}
              />
              <button className="icon-btn" type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Monter le groupe ${name || i + 1}`}>
                <Icon name="up" />
              </button>
              <button className="icon-btn" type="button" onClick={() => move(i, 1)} disabled={i === names.length - 1} aria-label={`Descendre le groupe ${name || i + 1}`}>
                <Icon name="down" />
              </button>
              <button
                className="icon-btn"
                type="button"
                onClick={() => {
                  setRows(rows.filter((_, k) => k !== i));
                  setAnnounce(`Groupe « ${name || i + 1} » retiré.`);
                }}
                aria-label={`Retirer le groupe ${name || i + 1}`}
              >
                <Icon name="x" />
              </button>
              <div style={{ flexBasis: "100%" }}>
                <GroupColorPicker
                  id={`group-color-${i}`}
                  name="groupColor"
                  auto
                  value={color}
                  label={`Couleur du groupe ${name || i + 1}`}
                  onChange={(v) => setRows(rows.map((r, k) => (k === i ? { ...r, color: v } : r)))}
                />
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {names.length > 0 ? <PiiNotice id="groups-pii" /> : null}
      <button
        className="btn btn-ghost btn-sm"
        type="button"
        disabled={names.length >= MAX_GROUPS}
        onClick={() => {
          setRows([...rows, { name: "", color: AUTO_COLOR }]);
          // focus sur le nouveau champ au prochain rendu
          setTimeout(() => document.getElementById(`group-${names.length}`)?.focus(), 0);
        }}
      >
        <Icon name="plus" />
        Ajouter un groupe
      </button>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
      {unchanged ? <input type="hidden" name="groupsCopiedFrom" value={copiedFrom} /> : null}
      {names.length > 0 ? (
        <div className="mt-4">
          <span className="small strong">Les groupes s&apos;appellent</span>
          <label className="check">
            <input type="radio" name="groupLabel" value="GROUP" checked={label === "GROUP"} onChange={() => setLabel("GROUP")} /> Groupe
          </label>
          <label className="check">
            <input type="radio" name="groupLabel" value="CATEGORY" checked={label === "CATEGORY"} onChange={() => setLabel("CATEGORY")} /> Catégorie
          </label>
        </div>
      ) : null}
      {names.length > 0 ? (
        <div className="mt-4">
          <span className="small strong">Les joueurs voient</span>
          <label className="check">
            <input type="radio" name="groupVisibility" value="ALL" defaultChecked={initialVisibility === "ALL"} /> Tous les groupes et le classement général
          </label>
          <label className="check">
            <input type="radio" name="groupVisibility" value="OWN" defaultChecked={initialVisibility === "OWN"} /> Leur groupe seulement
          </label>
        </div>
      ) : null}
    </fieldset>
  );
}
