const paris = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Décalage de l'heure de Paris sur UTC à un instant donné, en millisecondes. */
function offsetAt(t: number): number {
  const p = Object.fromEntries(paris.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute)) - t;
}

/** Début d'un jour (AAAA-MM-JJ) à l'heure de Paris, pour filtrer des horodatages par date affichée. */
export function parisDayStart(iso: string): Date {
  const utcMidnight = Date.parse(`${iso}T00:00:00Z`);
  // deux passes : le décalage à retenir est celui de l'instant cherché (jours de changement d'heure)
  const guess = utcMidnight - offsetAt(utcMidnight);
  return new Date(utcMidnight - offsetAt(guess));
}

/** Bornes [début, fin[ d'une plage de jours à l'heure de Paris ; la fin est le début du jour suivant. */
export function parisDayRange(range: { min?: string; max?: string }): { gte?: Date; lt?: Date } {
  const out: { gte?: Date; lt?: Date } = {};
  if (range.min) out.gte = parisDayStart(range.min);
  if (range.max) {
    const next = new Date(Date.parse(`${range.max}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    out.lt = parisDayStart(next);
  }
  return out;
}
