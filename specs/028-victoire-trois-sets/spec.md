# Spécification fonctionnelle — Bonus victoire en trois sets

**Branche** `028-victoire-trois-sets` (à créer) · **Créée** 2026-12-19 · **Statut** Brouillon · **Origine** demande du
responsable du 2026-12-19 « Victoire en 3 sets »

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> (saisie du score) et `specs/livrees/012-profil-mental/spec.md` (profil mental calculé à partir des scores).

## 1. Besoin

Le club veut **récompenser la combativité** : gagner un match en trois sets, c'est souvent avoir perdu un set et
être revenu. Aujourd'hui une victoire 6/0 6/0 et une victoire 3/6 7/6 10-8 rapportent les mêmes points.

Le score est déjà saisi (« 6/4 3/6 10-8 », le 3e set pouvant être un super tie-break) et sert au profil mental
(spec 012). Le bonus est une **règle de barème** de la saison (principe V).

## 2. Personas concernés

- **Joueur** : voit son bonus dans le détail de ses points.
- **Admin** : active et règle le bonus dans le barème.

## 3. User stories

- **US-S1** — En tant qu'admin, je règle dans le barème « *V* points pour une victoire en trois sets » et, si je le
  souhaite, « *D* points pour une défaite en trois sets », et je vois l'effet avant de publier.
- **US-S2** — En tant que joueur, je vois « Victoire en 3 sets : +*V* pts » dans le détail du match.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2800 | Un match est **en trois sets** si son score validé comporte **trois sets**, le troisième pouvant être un super tie-break (« 10-8 »). | — |
| FR-2801 | Le barème comporte une règle **Bonus trois sets**, désactivée par défaut, réglée par deux valeurs : ***V* points** pour le vainqueur (0 à 1000) et ***D* points** pour le perdant (0 à 1000, 0 par défaut). | Barème |
| FR-2802 | Seuls les matchs **validés** joués jusqu'au bout comptent : pas de bonus pour une victoire par **forfait** (pas de score), ni pour un **abandon** (match non terminé), ni pour un match **sans score**. | — |
| FR-2803 | Entre deux joueurs du club, le bonus s'applique aux deux (FR-104) : *V* au vainqueur, *D* au perdant. | — |
| FR-2804 | Le bonus **s'ajoute** aux points du match et **n'est pas soumis** au plafond par match. Il est multiplié par le poids du type de match (spec 027) et vaut 0 pour un match au-delà du plafond hebdomadaire d'entraînement. | — |
| FR-2805 | Le détail du calcul affiche « Victoire en 3 sets : +*V* pts » ou « Défaite en 3 sets : +*D* pts ». La colonne « Bonus » du classement et de l'export l'additionne aux autres bonus ; l'export ajoute la colonne `bonus_trois_sets`. | Classement, Mes matchs, export |
| FR-2806 | Le formulaire de saisie, quand la règle est active et que le score saisi a trois sets, affiche l'aperçu « +*V* pts victoire en 3 sets ». | Saisie de match |
| FR-2807 | La règle suit le cycle de vie du barème : brouillon, aperçu d'impact, publication, recalcul explicite (FR-064 à FR-066). Un barème antérieur se lit « bonus trois sets désactivé ». | Barème |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème publié avec *V* = 10, *D* = 5, **when** AceDuMatin gagne 3/6 6/4 10-7 contre LiftDeFeu
   (joueur du club) et le match est validé, **then** AceDuMatin reçoit 10 points de bonus et LiftDeFeu 5.
2. **Given** le même barème, **when** AceDuMatin gagne 6/4 6/3, **then** aucun bonus.
3. **Given** un abandon au 3e set, **then** aucun bonus pour personne.
4. **Given** un plafond par match de 40 et une victoire en 3 sets à 40 points, **then** le joueur reçoit 40 + 10.
5. **Given** la règle désactivée, **then** rien ne change par rapport à aujourd'hui.
6. **Given** un match validé sans score, **then** aucun bonus.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Score corrigé par l'admin avant validation | Le bonus suit le score validé. |
| Match annulé (FR-107) | Le bonus disparaît avec le match. |
| Adversaire extérieur | Seul le joueur du club reçoit son bonus (victoire ou défaite). |
| Format en 2 sets gagnants avec 3e set joué en tie-break classique (7/6) | Compte comme trois sets. |

## 7. Principes de la constitution concernés

- **III** — aucune donnée nouvelle : le bonus se déduit du score déjà saisi.
- **V** — règle de barème versionnée, simulable, recalculée sur action explicite.
- **IX** — deux valeurs à régler, aucune saisie supplémentaire.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2801** — « Victoire en 3 sets » est compris comme un **bonus** pour le vainqueur, pas comme une réduction des
  points d'une victoire en deux sets : les points existants ne baissent pas.
- **C-2802** — Bonus de défaite en trois sets proposé (*D*, 0 par défaut) pour récompenser le perdant accroché ;
  le club peut le laisser à 0.
- **C-2803** — Pas de bonus sur abandon : un match interrompu n'a pas de vainqueur « au mérite » du 3e set.
- **C-2804** — Bonus hors plafond par match, comme les autres bonus : sinon il serait absorbé par le plafond pour
  les meilleures perfs.

## 9. Hors périmètre

- Bonus selon le nombre de jeux, de tie-breaks ou de sets sauvés.
- Matchs au format 3 sets gagnants (5 sets) : le score est limité à trois sets.
