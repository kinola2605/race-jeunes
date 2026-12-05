/**
 * Spec 018 — page « Nouveautés » : lecture du CHANGELOG.md pour les utilisateurs.
 * Module pur (aucune dépendance base ni framework).
 *
 * Format attendu (CONTRIBUTING.md § Journal des versions) :
 *   ## [X.Y.Z] — AAAA-MM-JJ
 *   ### <Catégorie>[ — <titre>]
 *   texte ou puces « - … »
 * Catégories affichées : Nouveautés, Améliorations, Corrections, Sécurité. « Technique » est masquée.
 */

export const USER_CATEGORIES = ["Nouveautés", "Améliorations", "Corrections", "Sécurité"] as const;
export const CATEGORIES = [...USER_CATEGORIES, "Technique"] as const;
export type UserCategory = (typeof USER_CATEGORIES)[number];
export type Category = (typeof CATEGORIES)[number];

/** Morceau de texte : simple, en gras ou en code. */
export type Inline = { text: string; style?: "strong" | "code" };
export type Block = { kind: "p" | "li"; content: Inline[] };
export type Section = { category: UserCategory; title: string | null; blocks: Block[] };
export type Release = { version: string; date: string | null; sections: Section[] };

const VERSION = /^## \[(\d+\.\d+\.\d+)\](?:\s+—\s+(\d{4}-\d{2}-\d{2}))?\s*$/;
const HEADING = /^### (.+?)\s*$/;

/** Découpe « Catégorie — titre » ; null si la catégorie n'est pas reconnue. */
export function parseHeading(raw: string): { category: Category; title: string | null } | null {
  const [head, ...rest] = raw.split(" — ");
  const category = CATEGORIES.find((c) => c === head?.trim());
  if (!category) return null;
  const title = rest.join(" — ").trim();
  return { category, title: title ? cleanText(title) : null };
}

/** Retire ce qui ne parle qu'aux développeurs : références de spec, migrations, liens. */
export function cleanText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s*\((?:specs?|FR-)[^)]*\)/gi, "")
    .replace(/(^|\s)Aucune[^.]*migration\./gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** `code` et **gras** ; le reste en texte simple. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push(m[1] !== undefined ? { text: m[1], style: "strong" } : { text: m[2]!, style: "code" });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Une puce qui ne sert qu'à l'exploitation (migration à appliquer) n'est pas affichée. */
function isTechnicalItem(text: string): boolean {
  return /^\*\*Migration\*\*/i.test(text);
}

type Draft = { category: Category; title: string | null; lines: { kind: "p" | "li"; text: string }[] };

function toBlocks(lines: Draft["lines"]): Block[] {
  return lines
    .filter((l) => !(l.kind === "li" && isTechnicalItem(l.text)))
    .map((l) => ({ kind: l.kind, text: cleanText(l.text) }))
    .filter((l) => l.text.length > 0)
    .map((l) => ({ kind: l.kind, content: parseInline(l.text) }));
}

/** Versions publiées, de la plus récente à la plus ancienne ; « Non publié » est ignoré. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  let release: Release | null = null;
  let section: Draft | null = null;
  let inUnreleased = false;

  const closeSection = () => {
    if (release && section && section.category !== "Technique") {
      const blocks = toBlocks(section.lines);
      if (blocks.length) release.sections.push({ category: section.category, title: section.title, blocks });
    }
    section = null;
  };

  for (const raw of markdown.split(/\r?\n/)) {
    if (raw.startsWith("## ")) {
      closeSection();
      const v = VERSION.exec(raw);
      inUnreleased = !v;
      release = v ? { version: v[1]!, date: v[2] ?? null, sections: [] } : null;
      if (release) releases.push(release);
      continue;
    }
    if (inUnreleased || !release) continue;
    if (/^\[[^\]]+\]:\s/.test(raw)) continue; // liens de référence en fin de fichier
    const h = HEADING.exec(raw);
    if (h) {
      closeSection();
      const parsed = parseHeading(h[1]!);
      section = parsed ? { ...parsed, lines: [] } : null;
      continue;
    }
    const current: Draft | null = section;
    if (!current) continue;
    const line = raw.trimEnd();
    if (!line.trim()) {
      current.lines.push({ kind: "p", text: "" });
      continue;
    }
    const bullet = /^\s*- (.*)$/.exec(line);
    const prev = current.lines[current.lines.length - 1];
    if (bullet) current.lines.push({ kind: "li", text: bullet[1]! });
    else if (prev && prev.text) prev.text += " " + line.trim();
    else current.lines.push({ kind: "p", text: line.trim() });
  }
  closeSection();

  // Catégories dans l'ordre d'affichage, titres conservés dans l'ordre du fichier.
  for (const r of releases) {
    r.sections.sort((a, b) => USER_CATEGORIES.indexOf(a.category) - USER_CATEGORIES.indexOf(b.category));
  }
  return releases;
}

/** Intitulés « ### » dont la catégorie est inconnue (contrôle de la CI). */
export function invalidHeadings(markdown: string): string[] {
  return markdown
    .split(/\r?\n/)
    .map((l) => HEADING.exec(l)?.[1])
    .filter((h): h is string => h !== undefined && parseHeading(h) === null);
}

/** Compare deux versions X.Y.Z : négatif si a < b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
