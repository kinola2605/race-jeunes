/**
 * Spec 025 — règlement du club : mise en forme simple (sous-ensemble fermé de Markdown).
 * Bibliothèque pure : aucune dépendance à la base ni au framework.
 *
 * Syntaxe acceptée (FR-2501) :
 *   # Titre de niveau 1          ## Titre de niveau 2
 *   - puce  (ou * puce)          1. élément numéroté (ou 1) …)
 *   **gras**   *italique* ou _italique_   [texte](https://… | /page | #ancre)
 * Tout le reste est du texte : aucun HTML, aucune image, aucune ressource externe. Le rendu (React) échappe
 * le texte ; un lien interdit ou une image sont rendus comme du texte brut (défense en profondeur).
 */

export const RULES_MAX_LENGTH = 30_000;

export type Inline = { text: string; style?: "strong" | "em"; href?: string };
export type Block =
  | { kind: "h1" | "h2"; id: string; content: Inline[] }
  | { kind: "p"; content: Inline[] }
  | { kind: "ul" | "ol"; items: Inline[][] };

/** Adresse permise : https://, page de l'application (/…, jamais //) ou ancre (#…). */
export function isAllowedHref(href: string): boolean {
  if (/\s/.test(href)) return false;
  if (/^https:\/\/[^/\\]+/i.test(href)) return true;
  if (/^\/(?![/\\])/.test(href)) return true;
  return /^#[\w-]+$/.test(href);
}

const INLINE = /(!\[[^\]\n]*\]\([^)\n]*\))|\[([^\]\n]+)\]\(([^)\n]*)\)|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|(?<![\w])_([^_\s][^_]*?)_(?![\w])/g;

/** Gras, italique et liens ; tout le reste en texte simple. Les morceaux de texte voisins sont fusionnés. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const push = (part: Inline) => {
    const prev = out[out.length - 1];
    if (!part.style && !part.href && prev && !prev.style && !prev.href) prev.text += part.text;
    else out.push(part);
  };
  let last = 0;
  INLINE.lastIndex = 0;
  for (let m = INLINE.exec(text); m; m = INLINE.exec(text)) {
    if (m.index > last) push({ text: text.slice(last, m.index) });
    if (m[2] !== undefined && isAllowedHref(m[3]!)) push({ text: m[2], href: m[3] });
    else if (m[4] !== undefined) push({ text: m[4], style: "strong" });
    else if (m[5] !== undefined) push({ text: m[5], style: "em" });
    else if (m[6] !== undefined) push({ text: m[6], style: "em" });
    else push({ text: m[0] }); // image, lien interdit : du texte
    last = INLINE.lastIndex;
  }
  if (last < text.length) push({ text: text.slice(last) });
  return out;
}

/** Ancre d'un titre : minuscules, sans accent ni ponctuation. */
export function headingId(text: string): string {
  const id = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return id || "section";
}

const H = /^(#{1,2})\s+(.+)$/;
const UL = /^[-*]\s+(.*)$/;
const OL = /^\d{1,3}[.)]\s+(.*)$/;

/** Texte → blocs (titres, paragraphes, listes). */
export function parseRules(text: string): Block[] {
  const blocks: Block[] = [];
  const ids = new Map<string, number>();
  let para: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;

  const flush = () => {
    if (para.length) blocks.push({ kind: "p", content: parseInline(para.join(" ")) });
    para = [];
    if (list) blocks.push({ kind: list.kind, items: list.items.map(parseInline) });
    list = null;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = H.exec(line);
    if (h) {
      flush();
      const title = h[2]!.trim();
      const base = headingId(title);
      const n = (ids.get(base) ?? 0) + 1;
      ids.set(base, n);
      blocks.push({ kind: h[1]!.length === 1 ? "h1" : "h2", id: n === 1 ? base : `${base}-${n}`, content: parseInline(title) });
      continue;
    }
    const ul = UL.exec(line);
    const ol = ul ? null : OL.exec(line);
    const item = ul ?? ol;
    if (item) {
      const kind = ul ? "ul" : "ol";
      if (para.length || (list && list.kind !== kind)) flush();
      list ??= { kind, items: [] };
      list.items.push(item[1]!);
      continue;
    }
    if (list) flush();
    para.push(line);
  }
  flush();
  return blocks;
}

const LINK = /\[[^\]\n]+\]\(([^)\n]*)\)/g;

/** Contrôles bloquants à l'enregistrement comme à la publication (FR-2501, FR-2502). */
export function checkRules(text: string): string[] {
  const errors: string[] = [];
  const length = Array.from(text).length;
  if (length > RULES_MAX_LENGTH) {
    const extra = length - RULES_MAX_LENGTH;
    errors.push(
      `Le texte dépasse la limite de 30 000 caractères (${extra} caractère${extra > 1 ? "s" : ""} en trop).`,
    );
  }
  if (/<\/?[a-z!][^>]*>/i.test(text)) errors.push("Le code HTML n'est pas accepté : utilisez les boutons de mise en forme.");
  if (/!\[[^\]\n]*\]\([^)\n]*\)/.test(text)) errors.push("Les images ne sont pas acceptées.");
  else {
    for (const m of text.matchAll(LINK)) {
      if (!isAllowedHref(m[1]!)) {
        errors.push(`Lien refusé : « ${m[1]} ». Seules les adresses https:// et les pages de l'application sont permises.`);
      }
    }
  }
  return errors;
}

/** Repères du modèle encore présents (`[…]` qui n'ouvre pas un lien), sans doublon (FR-2505). */
export function placeholders(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/\[[^\]\n]+\](?!\()/g)) found.add(m[0]);
  return [...found];
}

/** Contrôles de la publication : ceux de l'enregistrement, les repères et un contenu minimal. */
export function checkPublishable(text: string): string[] {
  const errors = checkRules(text);
  const left = placeholders(text);
  if (left.length) errors.push(`Remplacez les repères du modèle avant de publier : ${left.join(", ")}.`);
  const blocks = parseRules(text);
  const hasTitle = blocks.some((b) => b.kind === "h1" || b.kind === "h2");
  const hasText = blocks.some((b) => b.kind === "p");
  if (!hasTitle || !hasText) errors.push("Le règlement doit contenir au moins un titre et un paragraphe.");
  return errors;
}

/** « Version 3 du 12 janvier 2027 » (heure de Paris). */
export function formatVersion(version: number, at: Date): string {
  const day = at.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  return `Version ${version} du ${day}`;
}
