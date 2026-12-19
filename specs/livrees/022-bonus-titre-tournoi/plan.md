# Plan technique — Bonus titre de tournoi (spec 022)

## 1. Données

- `Match.final` (booléen, faux par défaut), migration `20261219120000_match_final`. Aucune reprise : les matchs
  existants ne sont pas des finales.
- Barème : champ `title` (`{ win, final }` ou `null`) dans le JSON du barème, lu `null` pour un barème antérieur
  (`.default(null)` du schéma zod).

## 2. Calcul (`src/scoring/engine.ts`)

- `ScoredEntry` reçoit `final` et `order` (date de validation) ; `aggregate` retient **une finale par joueur et par
  tournoi** (clé `tournamentKey`, FR-601), la première validée, écarte la finale perdue par forfait, et produit
  `titles`, `titleBonus` et `titleCount` (titres comptés même quand la règle est désactivée).
- Le bonus titre entre dans `bonus`, hors plafond par match (FR-2205).
- Comme le bonus tournoi, il est calculé à l'agrégation : rien n'est stocké dans `PointsEntry`, si bien qu'un
  changement de barème publié se voit dans l'aperçu d'impact et au recalcul sans migration de données.

## 3. Saisie et corrections

- Formulaire : case « C'était la finale » sous le nom du tournoi ; le serveur refuse une finale sans tournoi.
- File de validation : bouton « C'était la finale » / « Pas la finale » sur un match en attente de tournoi
  (`setMatchFinal`, tracé au journal). Match validé : annulation et ressaisie (FR-107).

## 4. Anomalies (FR-2203)

- `src/matches/finals.ts` (pur) : finales en double par joueur et par tournoi, parmi les matchs en attente ou
  validés. Affichées dans le tableau de bord (« Finale en double ») et sur la carte du match en attente.

## 5. Affichages

- Détail du calcul du classement : « Titre — tournoi » / « Finale — tournoi ».
- Mention « · Finale » dans « Mes matchs », l'accueil et les listes de l'admin.
- Nombre de titres : accueil du joueur (bandeau « Mon bilan »), fiche joueur de l'admin (onglet Saisons,
  `titlesOfPlayer`).
- Exports : classement (`bonus_titre`, `titres`), matchs (`tournoi`, `finale`) ; « Mes données » (`finale`).
- Barème : bloc « Bonus titre » dans les paramètres, rappel dans le simulateur ; indication dans le formulaire.
