import { AUTO_COLOR, GROUP_COLORS, GROUP_COLOR_KEYS, NO_COLOR, shownGroupColor } from "@/groups/colors";

// Spec 021 — pastilles des groupes. Composants sans état, utilisables côté serveur comme côté client.

/**
 * FR-2110, FR-2112 : nom d'un groupe sur une pastille de sa couleur. Le nom est toujours écrit ; « sans couleur »
 * donne une pastille neutre.
 */
export function GroupPill({ name, color, className }: { name: string; color: string | null | undefined; className?: string }) {
  const c = shownGroupColor(color);
  return (
    <span className={`group-pill${className ? ` ${className}` : ""}`} data-color={c ?? "aucune"}>
      {name}
    </span>
  );
}

/** FR-2110 : pastille ronde devant le nom dans les puces ; décorative (le nom suit). */
export function GroupDot({ color }: { color: string | null | undefined }) {
  const c = shownGroupColor(color);
  if (!c) return null;
  return <span className="group-dot" data-color={c} aria-hidden="true" />;
}

/**
 * FR-2101, FR-2103, FR-2112 : choix de la couleur d'un groupe, chaque couleur nommée en toutes lettres.
 * `auto` ajoute l'option « Automatique » (création seulement).
 */
export function GroupColorSelect({
  id,
  name,
  value,
  defaultValue,
  auto,
  label,
  onChange,
}: {
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  auto?: boolean;
  label: string;
  onChange?: (v: string) => void;
}) {
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select
        className="select group-color-select"
        id={id}
        name={name}
        {...(value !== undefined ? { value } : { defaultValue: defaultValue ?? (auto ? AUTO_COLOR : NO_COLOR) })}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {auto ? <option value={AUTO_COLOR}>Automatique</option> : null}
        {GROUP_COLOR_KEYS.map((k) => (
          <option key={k} value={k}>
            {GROUP_COLORS[k]}
          </option>
        ))}
        <option value={NO_COLOR}>Sans couleur</option>
      </select>
    </>
  );
}
