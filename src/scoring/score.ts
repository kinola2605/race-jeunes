export interface SetScore {
  a: number;
  b: number;
  superTieBreak: boolean;
}

export type ScoreParse = { ok: true; sets: SetScore[]; normalized: string } | { ok: false; error: string };

/**
 * Analyse un score saisi du point de vue du joueur : « 6/4 6/3 », « 6-4 3-6 10-8 ».
 * Le dernier set peut être un super tie-break (premier à 10, 2 points d'écart).
 */
export function parseScore(raw: string, options: { lastSetInProgress?: boolean } = {}): ScoreParse {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { ok: false, error: "Score manquant." };
  if (parts.length > 3) return { ok: false, error: "Trois sets au maximum." };
  const sets: SetScore[] = [];
  for (const [index, part] of parts.entries()) {
    const m = /^(\d{1,2})[/-](\d{1,2})$/.exec(part);
    if (!m) return { ok: false, error: `Set ${index + 1} illisible : « ${part} » (attendu 6/4).` };
    const a = Number(m[1]);
    const b = Number(m[2]);
    const isLast = index === parts.length - 1;
    const superTieBreak = isLast && index === 2 && Math.max(a, b) >= 10;
    if (superTieBreak) {
      if (Math.abs(a - b) < 2 || (Math.max(a, b) > 10 && Math.abs(a - b) !== 2)) {
        return { ok: false, error: `Super tie-break invalide : « ${part} ».` };
      }
    } else if (!isValidSet(a, b) && !(isLast && options.lastSetInProgress && isSetInProgress(a, b))) {
      return { ok: false, error: `Set ${index + 1} invalide : « ${part} ».` };
    }
    sets.push({ a, b, superTieBreak });
  }
  return { ok: true, sets, normalized: sets.map((s) => (s.superTieBreak ? `${s.a}-${s.b}` : `${s.a}/${s.b}`)).join(" ") };
}

/** Set interrompu (abandon) : au plus 6 jeux chacun, 6/6 compris (jeu décisif en cours). */
function isSetInProgress(a: number, b: number): boolean {
  return a <= 6 && b <= 6;
}

/** Set terminé : un vainqueur selon les règles (set classique, format court ou super tie-break). */
function isFinished(s: SetScore): boolean {
  return s.superTieBreak || isValidSet(s.a, s.b);
}

/**
 * Cohérence du match entier (FR-108) : deux sets gagnants, 3e set (ou super tie-break) seulement à 1 set
 * partout, et vainqueur conforme au résultat déclaré. En cas d'abandon, le match s'arrête avant sa fin :
 * le dernier set peut être interrompu et le résultat n'est pas comparé au score.
 */
export function checkMatchScore(
  sets: readonly SetScore[],
  kind: "NORMAL" | "RETIREMENT",
  result: "WIN" | "LOSS",
): { ok: true } | { ok: false; error: string } {
  let a = 0;
  let b = 0;
  for (const [index, s] of sets.entries()) {
    // Un super tie-break n'est reconnu qu'en 3e set, après deux sets terminés : on y arrive donc à 1 set partout,
    // le cas 2-0 étant refusé ici même.
    if (a === 2 || b === 2) return { ok: false, error: `Set ${index + 1} en trop : le match était déjà gagné en ${index} sets.` };
    if (!isFinished(s)) continue; // set interrompu (abandon), toujours le dernier
    if (s.a > s.b) a += 1;
    else b += 1;
  }
  if (kind === "RETIREMENT") {
    if (a === 2 || b === 2) return { ok: false, error: "Abandon : le score indique un match terminé. Choisissez « Match joué »." };
    return { ok: true };
  }
  if (a < 2 && b < 2) {
    return {
      ok: false,
      error: a === 1 && b === 1 ? "Un set partout : ajoutez le 3e set ou le super tie-break." : "Score incomplet : il faut deux sets gagnants.",
    };
  }
  if ((a === 2) !== (result === "WIN")) {
    return {
      ok: false,
      error: result === "WIN" ? "Le score indique une défaite, mais le résultat choisi est une victoire." : "Le score indique une victoire, mais le résultat choisi est une défaite.",
    };
  }
  return { ok: true };
}

function isValidSet(a: number, b: number): boolean {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi === 6) return lo <= 4;
  if (hi === 7) return lo === 5 || lo === 6;
  // formats courts jeunes (sets à 4 jeux) : 4/0 … 4/2, 5/3, 5/4 (jeu décisif)
  if (hi === 4) return lo <= 2;
  if (hi === 5) return lo === 3 || lo === 4;
  return false;
}

/** Vainqueur selon les sets : « A » si le joueur a gagné plus de sets. Égalité → null. */
export function winnerOf(sets: readonly SetScore[]): "A" | "B" | null {
  let a = 0;
  let b = 0;
  for (const s of sets) {
    if (s.a > s.b) a += 1;
    else b += 1;
  }
  if (a === b) return null;
  return a > b ? "A" : "B";
}

/** Inverse un score normalisé (point de vue de l'adversaire). */
export function invertScore(normalized: string): string {
  return normalized
    .split(" ")
    .map((part) => {
      const sep = part.includes("/") ? "/" : "-";
      const [x, y] = part.split(sep);
      return `${y}${sep}${x}`;
    })
    .join(" ");
}
