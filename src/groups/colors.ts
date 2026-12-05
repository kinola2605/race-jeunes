// Spec 021 — couleurs des groupes. Bibliothèque pure : aucune dépendance à la base ni au framework.

/**
 * FR-2100 : palette fermée (tokens `color.group.*`, encre ≥ 4,5:1 sur chaque fond). L'ordre est celui des listes de
 * choix et de la couleur automatique (FR-2102) ; le blanc vient en dernier, il ressemble à « sans couleur ».
 */
export const GROUP_COLORS = {
  jaune: "Jaune",
  orange: "Orange",
  rouge: "Rouge",
  rose: "Rose",
  violet: "Violet",
  bleu: "Bleu",
  turquoise: "Turquoise",
  vert: "Vert",
  marron: "Marron",
  noir: "Noir",
  blanc: "Blanc",
} as const;

export type GroupColor = keyof typeof GROUP_COLORS;
export const GROUP_COLOR_KEYS = Object.keys(GROUP_COLORS) as GroupColor[];

/** Valeurs de formulaire qui ne sont pas une couleur : « Automatique » et « Sans couleur ». */
export const AUTO_COLOR = "auto";
export const NO_COLOR = "aucune";

export function isGroupColor(v: unknown): v is GroupColor {
  return typeof v === "string" && (GROUP_COLOR_KEYS as string[]).includes(v);
}

/** Couleur enregistrée en base → couleur affichée (toute valeur inconnue = sans couleur). */
export function shownGroupColor(raw: string | null | undefined): GroupColor | null {
  return isGroupColor(raw) ? raw : null;
}

export function groupColorLabel(c: GroupColor | null): string {
  return c ? GROUP_COLORS[c] : "Sans couleur";
}

/** Formes d'un nom de couleur dans un nom de groupe (masculin, féminin, pluriel), sans accents. */
const FORMS: Record<GroupColor, string[]> = {
  jaune: ["jaune", "jaunes"],
  orange: ["orange", "oranges"],
  rouge: ["rouge", "rouges"],
  rose: ["rose", "roses"],
  violet: ["violet", "violets", "violette", "violettes"],
  bleu: ["bleu", "bleus", "bleue", "bleues"],
  turquoise: ["turquoise", "turquoises"],
  vert: ["vert", "verts", "verte", "vertes"],
  marron: ["marron", "marrons"],
  noir: ["noir", "noirs", "noire", "noires"],
  blanc: ["blanc", "blancs", "blanche", "blanches"],
};
const BY_FORM = new Map<string, GroupColor>(GROUP_COLOR_KEYS.flatMap((c) => FORMS[c].map((f) => [f, c] as const)));

/** FR-2102 : première couleur de la palette citée comme mot entier dans le nom (casse et accents ignorés). */
export function colorFromName(name: string): GroupColor | null {
  const words = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  for (const w of words) {
    const c = BY_FORM.get(w);
    if (c) return c;
  }
  return null;
}

/** FR-2102 : couleur du nom, sinon première couleur inutilisée, sinon on repart du début de la palette. */
export function autoGroupColor(name: string, used: readonly (string | null)[]): GroupColor {
  const fromName = colorFromName(name);
  if (fromName) return fromName;
  const taken = new Set(used);
  const free = GROUP_COLOR_KEYS.find((c) => !taken.has(c));
  if (free) return free;
  // palette épuisée : on continue le cycle (doublons permis, C-04)
  return GROUP_COLOR_KEYS[used.filter((u) => u !== null).length % GROUP_COLOR_KEYS.length]!;
}

/**
 * Choix d'un formulaire → couleur à enregistrer (null = sans couleur), ou erreur si la valeur est hors palette
 * (FR-2104). Une valeur absente vaut « Automatique ».
 */
export function resolveGroupColor(
  choice: string | null | undefined,
  name: string,
  used: readonly (string | null)[],
): { ok: true; color: GroupColor | null } | { ok: false; error: string } {
  const v = (choice ?? "").trim();
  if (v === "" || v === AUTO_COLOR) return { ok: true, color: autoGroupColor(name, used) };
  if (v === NO_COLOR) return { ok: true, color: null };
  if (isGroupColor(v)) return { ok: true, color: v };
  return { ok: false, error: "Couleur inconnue : choisissez une couleur de la palette." };
}

/** FR-2103 : couleurs des groupes saisis à la création d'une saison, « Automatique » appliqué ligne après ligne. */
export function resolveGroupColors(
  names: readonly string[],
  choices: readonly (string | null | undefined)[],
): { ok: true; colors: (GroupColor | null)[] } | { ok: false; error: string } {
  const colors: (GroupColor | null)[] = [];
  for (const [i, name] of names.entries()) {
    const r = resolveGroupColor(choices[i], name, colors);
    if (!r.ok) return r;
    colors.push(r.color);
  }
  return { ok: true, colors };
}
