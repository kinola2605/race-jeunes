import Link from "next/link";
import type { GroupLabel, GroupVisibility } from "@prisma/client";
import { addCategoryTemplateAction, createGroupAction, deleteGroupAction, groupVisibilityAction, moveGroupAction, updateGroupAction } from "@/app/actions/admin";
import { ConfirmButton, SubmitButton } from "@/components/forms";
import { GroupPill } from "@/components/group-color";
import { GroupColorPicker } from "@/components/group-color-picker";
import { Icon, PiiNotice } from "@/components/ui";
import { GROUP_NAME_MAX, MAX_GROUPS } from "@/groups/groups";
import { CATEGORY_TEMPLATE, groupWords, mergeTemplate } from "@/groups/labels";

interface Group {
  id: string;
  name: string;
  /** spec 021 */
  color: string | null;
  members: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Spec 019 — FR-1901 à FR-1903, FR-1924 : groupes de la saison ; spec 021, FR-2101 : leur couleur ; spec 023,
 * FR-2320, FR-2321 : modèle « Catégories jeunes » et libellé « Groupe » ou « Catégorie ».
 */
export function GroupsCard({
  season,
  groups,
  ungrouped,
}: {
  season: { id: string; slug: string; groupVisibility: GroupVisibility; groupLabel: GroupLabel; status: string };
  groups: Group[];
  ungrouped: number;
}) {
  const writable = season.status === "DRAFT" || season.status === "OPEN";
  const words = groupWords(season.groupLabel);
  // cas limite de la spec 023 : le modèle ne propose que les catégories qui manquent
  const missing = mergeTemplate(groups.map((g) => g.name), CATEGORY_TEMPLATE).added;
  const hidden = (
    <>
      <input type="hidden" name="seasonId" value={season.id} />
    </>
  );
  return (
    <section className="cases mt-8" aria-labelledby="t-groupes" id="groupes">
      <div className="case">
        <div className="row-between">
          <h2 className="case-title mb-0" id="t-groupes">
            {words.Many}
          </h2>
          {groups.length > 0 ? (
            <span className="row" style={{ gap: "var(--s-4)" }}>
              <Link className="link small" href={`/classement?saison=${season.slug}`}>
                Voir le classement par {words.one}
              </Link>
              <Link className="link small" href={`/admin/saisons/${season.slug}/engagements`}>
                Répartir les engagés
              </Link>
            </span>
          ) : null}
        </div>
        <p className="small muted">
          {groups.length === 0
            ? "Aucun groupe : un seul classement pour toute la saison. Chaque groupe a son propre classement ; le barème reste celui de la saison."
            : `Chaque ${words.one} a son propre classement ; le barème reste celui de la saison.${ungrouped > 0 ? ` ${plural(ungrouped, "engagé")} ${words.none}.` : ""}`}
        </p>

        {groups.length > 0 ? (
          <ol className="list" aria-label="Groupes de la saison">
            {groups.map((g, i) => (
              <li key={g.id}>
                <div className="enr-row">
                  {writable ? (
                    <form action={updateGroupAction} className="group-edit">
                      {hidden}
                      <input type="hidden" name="groupId" value={g.id} />
                      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <label className="sr-only" htmlFor={`g-${g.id}`}>
                          Nom du groupe {g.name}
                        </label>
                        <Link href={`/classement?saison=${season.slug}&groupe=${g.id}`} aria-label={`Classement du groupe ${g.name}`} title={`Classement du groupe ${g.name}`}>
                          <GroupPill name={g.name} color={g.color} className="group-pill-lg" />
                        </Link>
                        <input className="input grow" id={`g-${g.id}`} name="name" defaultValue={g.name} required minLength={2} maxLength={GROUP_NAME_MAX} aria-describedby="groupes-pii" style={{ minWidth: 0 }} />
                        <button className="btn btn-ghost btn-sm" type="submit" aria-label={`Renommer le groupe ${g.name}`}>
                          <Icon name="edit" />
                          <span className="hide-mobile">Renommer</span>
                        </button>
                      </div>
                      {/* spec 021 : un clic sur une pastille enregistre la couleur */}
                      <GroupColorPicker id={`gc-${g.id}`} name="color" defaultValue={g.color ?? "aucune"} label={`Couleur du groupe ${g.name}`} autoSubmit />
                    </form>
                  ) : (
                    <div className="item-main">
                      <div className="item-title">
                        <Link href={`/classement?saison=${season.slug}&groupe=${g.id}`} aria-label={`Classement du groupe ${g.name}`} title={`Classement du groupe ${g.name}`}>
                          <GroupPill name={g.name} color={g.color} />
                        </Link>
                      </div>
                    </div>
                  )}
                  <span className="small subtle">{plural(g.members, "engagé")}</span>
                  {writable ? (
                    <div className="enr-controls" style={{ marginLeft: 0 }}>
                      <form action={moveGroupAction}>
                        {hidden}
                        <input type="hidden" name="groupId" value={g.id} />
                        <input type="hidden" name="direction" value="up" />
                        <button className="icon-btn" type="submit" disabled={i === 0} aria-label={`Monter le groupe ${g.name}`}>
                          <Icon name="up" />
                        </button>
                      </form>
                      <form action={moveGroupAction}>
                        {hidden}
                        <input type="hidden" name="groupId" value={g.id} />
                        <input type="hidden" name="direction" value="down" />
                        <button className="icon-btn" type="submit" disabled={i === groups.length - 1} aria-label={`Descendre le groupe ${g.name}`}>
                          <Icon name="down" />
                        </button>
                      </form>
                      <form action={deleteGroupAction}>
                        {hidden}
                        <input type="hidden" name="groupId" value={g.id} />
                        <ConfirmButton
                          message={
                            g.members > 0
                              ? `Supprimer le groupe « ${g.name} » ? Ses ${plural(g.members, "joueur")} passeront « Sans groupe » (points et matchs inchangés).`
                              : `Supprimer le groupe « ${g.name} » ?`
                          }
                        >
                          <Icon name="x" />
                          <span className="sr-only">Supprimer le groupe {g.name}</span>
                        </ConfirmButton>
                      </form>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        ) : null}

        {writable && groups.length < MAX_GROUPS ? (
          <form action={createGroupAction} className="mt-4">
            {hidden}
            <div className="row" style={{ gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
              <div className="field grow" style={{ margin: 0 }}>
                <label htmlFor="new-group" className="small">
                  Nouveau groupe
                </label>
                <input className="input" id="new-group" name="name" required minLength={2} maxLength={GROUP_NAME_MAX} placeholder="Orange" aria-describedby="groupes-pii" />
              </div>
              <SubmitButton className="btn btn-secondary" pendingLabel="Ajout…">
                <Icon name="plus" />
                Ajouter
              </SubmitButton>
            </div>
            <div className="mt-2">
              <span className="small" aria-hidden="true">
                Couleur
              </span>
              <GroupColorPicker id="new-group-color" name="color" auto label="Couleur du groupe à ajouter" />
            </div>
          </form>
        ) : null}
        {writable && groups.length < MAX_GROUPS && missing.length > 0 && (groups.length === 0 || season.groupLabel === "CATEGORY") ? (
          <form action={addCategoryTemplateAction} className="mt-4">
            {hidden}
            <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Ajout…">
                <Icon name="plus" />
                Ajouter les catégories jeunes
              </SubmitButton>
              <span className="small subtle">{missing.join(", ")}</span>
            </div>
          </form>
        ) : null}
        {writable ? <PiiNotice id="groupes-pii" /> : null}
        {writable && groups.length >= MAX_GROUPS ? <p className="hint">{MAX_GROUPS} groupes au plus par saison.</p> : null}

        {groups.length > 0 ? (
          writable ? (
            <form action={groupVisibilityAction} className="mt-4">
              {hidden}
              <fieldset style={{ marginBottom: "var(--s-3)" }}>
                <legend>Les joueurs voient</legend>
                <label className="check">
                  <input type="radio" name="groupVisibility" value="ALL" defaultChecked={season.groupVisibility === "ALL"} /> Tous les groupes et le classement général
                </label>
                <label className="check">
                  <input type="radio" name="groupVisibility" value="OWN" defaultChecked={season.groupVisibility === "OWN"} /> Leur groupe seulement
                </label>
              </fieldset>
              {/* Spec 023, FR-2321, FR-2323 : réglable tant que la saison est en brouillon ou ouverte */}
              <fieldset style={{ marginBottom: "var(--s-3)" }} aria-describedby="group-label-h">
                <legend>Les groupes s&apos;appellent</legend>
                <label className="check">
                  <input type="radio" name="groupLabel" value="GROUP" defaultChecked={season.groupLabel !== "CATEGORY"} /> Groupe
                </label>
                <label className="check">
                  <input type="radio" name="groupLabel" value="CATEGORY" defaultChecked={season.groupLabel === "CATEGORY"} /> Catégorie (U12, U14…)
                </label>
                <p className="hint" id="group-label-h">
                  Mot affiché aux joueurs (classement, accueil, Mes saisons), sur l&apos;écran Engagements et dans les exports.
                </p>
              </fieldset>
              <SubmitButton className="btn btn-secondary btn-sm">Enregistrer</SubmitButton>
            </form>
          ) : (
            <>
              <p className="small subtle mb-0 mt-4">Les joueurs voient : {season.groupVisibility === "OWN" ? "leur groupe seulement" : "tous les groupes et le classement général"}.</p>
              <p className="small subtle mb-0 mt-2">Les groupes s&apos;appellent : {words.One}.</p>
            </>
          )
        ) : null}
      </div>
    </section>
  );
}
