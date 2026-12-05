import { shownGroupColor } from "@/groups/colors";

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
