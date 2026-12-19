# Plan technique — Matchs d'entraînement et matchs libres (spec 027)

## 1. Données

- Enum `MatchType` (`COMPETITION`, `FREE`, `TRAINING`) et colonne `Match.type`, `COMPETITION` par défaut ;
  migration additive `20261219200000_match_type`. Reprise implicite : tous les matchs existants sont des
  compétitions (FR-2702).
- Barème : champ `matchTypes` du JSON (`free: { weight, countsForGoal }`, `training: { weight, countsForGoal,
  weeklyCap }`), lu `null` pour un barème antérieur (`.default(null)`), ce qui équivaut à « 100 % partout, sans
  plafond, tout compte » (FR-2710). Un nouveau barème part de 100 % / 50 % sans plafond (`DEFAULT_MATCH_TYPES`).
  `matchTypeRule(rules, type)` donne la règle effective ; la compétition est toujours à 100 %.

## 2. Calcul (`src/scoring/engine.ts`)

- `computeMatchPoints` reçoit le type : les points de match (table, surcharge, victoire par forfait) sont
  multipliés par le poids et arrondis **avant** le plafond par match (FR-2703, § 6). Ligne de détail
  « Entraînement : 30 × 50 % » → « 15 pts » (FR-2709). Ces points pondérés sont enregistrés dans `PointsEntry`
  comme aujourd'hui ; un changement de poids passe par l'aperçu d'impact et le recalcul explicite.
- Le **plafond hebdomadaire** (FR-2705) dépend des autres matchs du joueur : il est appliqué à l'agrégation,
  comme le bonus tournoi. `overWeeklyCap` (pur) retient, par type plafonné et par semaine lundi–dimanche
  (`weekOf`), les premiers matchs par date de match puis par ordre de validation ; les suivants comptent 0 point
  (`Standing.overCap`). Un match annulé ou refusé n'est plus dans la liste : sa place se libère sans réécriture.
- Assiduité : ne compte que les types dont la case « objectif et assiduité » est cochée (FR-2706). Bonus tournoi
  et titre : compétition seulement (FR-2707).
- `ScoredEntry` porte `type` et `playedOn` ; `scoredEntryOf` (service) construit l'entrée pour le classement et
  pour l'aperçu d'impact (une seule source).

## 3. Saisie et contrôles serveur

- Formulaire : trois boutons en tête (« Type de match »), rappel de la règle du barème, case tournoi masquée hors
  compétition, forfait absent en entraînement. Le groupe « Normal / Abandon / Forfait » s'appelle désormais
  « Déroulé du match ».
- Serveur (constitution VI) : nom de tournoi refusé hors compétition, forfait refusé en entraînement, type inconnu
  refusé.
- File de validation : boutons « Compétition / Match libre / Entraînement » sur un match en attente
  (`setMatchType`, tracé au journal) ; passer hors compétition retire le tournoi et la finale (tracé). Match
  validé : annulation et ressaisie (FR-2711).

## 4. Objectif de matchs (spec 005)

- `countsTowardGoal(match, rules)` tient compte de la case du type dans le barème publié de la saison ; les matchs
  en attente d'un type qui ne compte pas ne sont pas annoncés « en attente » pour l'objectif.

## 5. Affichages et exports

- Mention du type dans « Mes matchs », l'accueil (dernier match, matchs à confirmer), la file et les validés ;
  filtre « Type de match » (clé `nature`) sur ces listes, le filtre historique `type` devenant « Déroulé ».
- « Mes matchs » et l'accueil : un match au-delà du plafond s'affiche à 0 point avec la mention ; le détail agrégé
  du classement isole ces matchs et donne une ligne par règle et par type pondéré.
- Export des matchs : `type` = type de match, `deroule` = normal / abandon / forfait ; « Mes données » idem.
- Barème : bloc « Matchs libres et entraînement » dans les paramètres, type de match dans le simulateur.
- Barème de démonstration 2026 : entraînement 50 %, 2 par semaine.
