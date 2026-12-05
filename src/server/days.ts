/** Nombre de jours entiers écoulés depuis `date` (rendu serveur : l'heure courante est lue ici, hors composant). */
export function daysSince(date: Date, now: number = Date.now()): number {
  return Math.floor((now - date.getTime()) / 86400000);
}
