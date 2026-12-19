# Spécification fonctionnelle — Matchs d'entraînement et matchs libres

**Branche** `027-matchs-entrainement` · **Créée** 2026-12-19 · **Statut** Développée (v1.24.0) · **Origine** EV-14,
annexe A de `specs/livrees/023-matchs-libres-categories/spec.md` (reprise de la partie mise de côté le 2026-12-06), demande du
responsable du 2026-12-19 « Match entraînement / match libre »

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`,
> pour les tournois dans `specs/livrees/006-bonus-tournoi/spec.md` et pour l'objectif de matchs dans
> `specs/livrees/005-objectif-matchs/spec.md`.

## 1. Besoin

Aujourd'hui tout match déclaré compte comme un match de compétition : il rapporte les points pleins de la table du
barème. Les jeunes jouent pourtant beaucoup de **matchs d'entraînement** (entre eux, pendant ou après le cours) et de
**matchs libres** (rencontres amicales hors tournoi). Le club veut :

- que ces matchs **comptent** dans la Race, pour encourager à jouer ;
- qu'ils rapportent **moins** qu'un match de compétition, pour ne pas fausser le classement ;
- qu'on ne puisse pas **gonfler** ses points en enchaînant les matchs d'entraînement entre amis.

Le type de match est une donnée du match ; ce qu'il rapporte est une **règle de barème** de la saison (principe V).

## 2. Personas concernés

- **Joueur** : choisit le type du match qu'il déclare ; voit ce que chaque type rapporte.
- **Admin** : règle le poids de chaque type dans le barème ; corrige un type mal déclaré.

## 3. User stories

- **US-E1** — En tant que joueur, quand je déclare un match, je choisis **Compétition**, **Match libre** ou
  **Entraînement**.
- **US-E2** — En tant qu'admin, je règle dans le barème le **pourcentage** des points rapporté par un match libre et
  par un match d'entraînement, et un **plafond** de matchs d'entraînement comptés par semaine.
- **US-E3** — En tant que joueur ou admin, je vois le type de chaque match dans les listes et dans le détail du calcul.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2700 | Chaque match porte un **type** : **Compétition** (défaut), **Match libre** ou **Entraînement**. Le choix se fait par trois boutons en tête du formulaire de saisie, pour le joueur qui déclare comme pour l'admin qui saisit. | Saisie de match |
| FR-2701 | La case « Match joué en tournoi » et le nom du tournoi (FR-600) ne sont proposés que pour un match de **Compétition**. Le serveur refuse un nom de tournoi sur un autre type. | Saisie de match |
| FR-2702 | Reprise des matchs existants : tous deviennent **Compétition**. Aucun point ne change. | — |
| FR-2703 | Le barème comporte une règle **Poids par type** : un pourcentage de 0 à 100 % pour **Match libre** (100 % par défaut) et pour **Entraînement** (50 % par défaut). Les points de match (table d'écart, surcharges, victoire par forfait) sont multipliés par ce poids, arrondis à l'entier le plus proche, **avant** le plafond par match. | Barème |
| FR-2704 | Un poids de **0 %** rend le type « hors Race » : le match est enregistré et visible mais ne rapporte aucun point. Le formulaire de saisie l'indique (« Ce type de match ne rapporte pas de points cette saison »). | Barème, saisie |
| FR-2705 | Le barème comporte un **plafond hebdomadaire** facultatif : au plus *N* matchs d'**Entraînement** rapportent des points par joueur et par semaine (lundi–dimanche, date du match). Au-delà, les matchs restent valides et visibles, à 0 point, avec la mention « Au-delà du plafond de la semaine ». Les matchs retenus sont les premiers par date de match, puis par ordre de validation. | Barème |
| FR-2706 | Une case par type dit s'il **compte pour l'objectif de matchs** (spec 005) et pour le **bonus d'assiduité**. Par défaut : oui pour les deux types. | Barème |
| FR-2707 | Le bonus tournoi (spec 006) et le bonus titre (spec 022) ne concernent que les matchs de **Compétition**. | — |
| FR-2708 | Le type apparaît dans « Mes matchs », les listes de matchs de l'admin, la file de validation, l'export CSV (colonne `type`) et « Mes données » ; les listes se **filtrent** par type (spec 020). | Mes matchs, Matchs (admin), export |
| FR-2709 | Le détail du calcul d'un match non compétition affiche le poids : « Entraînement : 30 × 50 % = 15 pts ». | Classement, Mes matchs |
| FR-2710 | Le poids et le plafond suivent le cycle de vie du barème : brouillon, aperçu d'impact, publication, recalcul explicite (FR-064 à FR-066). Un barème antérieur à la règle se lit « 100 % partout, sans plafond ». | Barème |
| FR-2711 | L'admin peut changer le type d'un match **en attente** avant de le valider ; pour un match validé, il l'annule et le ressaisit (FR-107). La correction est tracée au journal. | Matchs (admin) |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème publié avec Entraînement = 50 %, **when** AceDuMatin déclare un entraînement gagné qui vaudrait
   30 points en compétition et l'admin le valide, **then** il reçoit 15 points.
2. **Given** Match libre = 100 %, **then** un match libre rapporte autant qu'un match de compétition.
3. **Given** un plafond de 2 entraînements par semaine, **when** AceDuMatin fait valider 3 entraînements la même
   semaine, **then** les 2 premiers rapportent des points, le 3e est à 0 avec la mention « Au-delà du plafond de la
   semaine ».
4. **Given** Entraînement = 0 %, **then** le formulaire prévient le joueur et le match ne rapporte rien, mais il
   compte pour l'objectif si la case du barème le prévoit.
5. **Given** un match d'entraînement, **then** la case « Match joué en tournoi » n'est pas proposée et le serveur
   refuse un nom de tournoi.
6. **Given** les matchs d'une saison antérieure à la spec, **then** ils sont tous « Compétition » et leurs points
   sont inchangés.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Entraînement contre un joueur du club | Compte pour les deux (FR-104), chacun dans la limite de son propre plafond. |
| Match d'entraînement annulé ou refusé | Il libère sa place dans le plafond de la semaine au prochain calcul. |
| Entraînement par forfait | Refusé : « Un match d'entraînement ne se gagne pas par forfait. » |
| Abandon en entraînement | Accepté, comme en compétition (poids appliqué). |
| Validation automatique (spec 024) | S'applique aussi aux matchs libres et d'entraînement ; le plafond est appliqué au calcul. |
| Plafond par match plus bas que les points pondérés | Le plafond s'applique après le poids. |

## 7. Principes de la constitution concernés

- **III** — aucune donnée nouvelle sur le joueur : le type est une propriété du match.
- **V** — règle de barème versionnée : simulable, publiée, recalculée sur action explicite.
- **VI** — contrôle côté serveur (tournoi hors compétition, forfait en entraînement).
- **IX** — trois types fixes, pas de liste gérée par l'admin.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2701** — « Match libre » = rencontre amicale ou homologuée **hors tournoi** ; « Entraînement » = match joué
  pendant ou autour du cours. Les deux sont distingués car le club pourra vouloir les pondérer différemment.
- **C-2702** — Pondération en pourcentage plutôt qu'un barème distinct : une seule table à régler, l'écart de
  classement reste pris en compte.
- **C-2703** — Le plafond hebdomadaire ne porte que sur l'entraînement : c'est le seul type facile à multiplier.
- **C-2704** — Le « championnat individuel » envisagé dans l'annexe A de la spec 023 est classé en **Compétition**
  (nom facultatif dans le champ tournoi) : pas de quatrième type.
- **C-2705** — Les identifiants FR-2300 à FR-2312 réservés par la spec 023 sont abandonnés ; cette spec les remplace.

## 9. Hors périmètre

- Séances d'entraînement et assiduité aux cours : spec 030.
- Rencontres par équipes : spec 029.
- Liste de types gérée par l'admin.
