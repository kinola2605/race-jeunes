"use client";
import type React from "react";
import { AUTO_COLOR, GROUP_COLORS, GROUP_COLOR_KEYS, NO_COLOR } from "@/groups/colors";

/**
 * FR-2101, FR-2103, FR-2112 : choix de la couleur d'un groupe par **pastilles de couleur** cliquables (boutons
 * radio). Chaque pastille est nommée pour les lecteurs d'écran et au survol ; la pastille choisie est cerclée.
 * `autoSubmit` enregistre dès le clic (carte Groupes). `auto` ajoute « Auto » en tête (création seulement). `name` : nom du champ envoyé ; en mode contrôlé (`value` +
 * `onChange`), les boutons radio portent un nom propre à `id` et la valeur part dans un champ caché `name`, pour
 * que plusieurs sélecteurs d'un même formulaire restent indépendants.
 */
export function GroupColorPicker({
  id,
  name,
  value,
  defaultValue,
  auto,
  label,
  onChange,
  autoSubmit,
}: {
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  auto?: boolean;
  label: string;
  onChange?: (v: string) => void;
  /** enregistre aussitôt : soumet le formulaire parent au clic sur une pastille */
  autoSubmit?: boolean;
}) {
  const controlled = value !== undefined;
  const radioName = controlled ? `${id}-choix` : name;
  const initial = defaultValue ?? (auto ? AUTO_COLOR : NO_COLOR);
  const options: { value: string; label: string }[] = [
    ...(auto ? [{ value: AUTO_COLOR, label: "Automatique (d'après le nom)" }] : []),
    ...GROUP_COLOR_KEYS.map((k) => ({ value: k, label: GROUP_COLORS[k] })),
    { value: NO_COLOR, label: "Sans couleur" },
  ];
  return (
    <fieldset className="swatches" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className="swatch" title={o.label}>
          <input
            type="radio"
            name={radioName}
            value={o.value}
            {...(controlled ? { checked: value === o.value, onChange: () => onChange?.(o.value) } : { defaultChecked: initial === o.value, onChange: autoSubmit ? (e: React.ChangeEvent<HTMLInputElement>) => e.currentTarget.form?.requestSubmit() : undefined })}
          />
          <span className="swatch-dot" data-color={o.value} aria-hidden="true">
            {o.value === AUTO_COLOR ? "A" : null}
          </span>
          <span className="sr-only">{o.label}</span>
        </label>
      ))}
      {controlled ? <input type="hidden" name={name} value={value} /> : null}
    </fieldset>
  );
}
