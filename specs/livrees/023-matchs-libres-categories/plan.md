# Plan technique — Classement par catégorie (spec 023)

**Spec** [spec.md](spec.md) · **Branche** `feat/023-classement-categories` · **Version** 1.23.0

## 1. Données

- Type `GroupLabel` (`GROUP`, `CATEGORY`) et colonne `Season.groupLabel` (`GROUP` par défaut), migration additive
  `20261219160000_group_label`. Aucun nouvel objet « catégorie » : les catégories sont des `SeasonGroup`
  (FR-2320, principe IX). Aucune donnée d'âge (FR-2322, principe III).

## 2. Bibliothèque pure — `src/groups/labels.ts`

| Élément | Rôle | Exigence |
|---|---|---|
| `groupWords(label)` | Tournures du libellé (« de la catégorie », « Sans catégorie », colonne `categorie`…) ; valeur inconnue = « Groupe » | FR-2321 |
| `CATEGORY_TEMPLATE` | U8, U10, U12, U14, U16, U18 | FR-2320, C-2305 |
| `mergeTemplate(names)` | Ajoute les noms du modèle qui manquent (clé `groupNameKey`), lignes vides retirées, borné à `MAX_GROUPS` | Cas limite |

`tabsFor` reçoit `noneLabel` (« Sans catégorie ») et `rankLabel` les tournures de la saison ; sans paramètre, le
comportement de la spec 019 est inchangé (critère 4). `enrolledListFor(label)` renomme la colonne de la liste des
engagés.

## 3. Services et actions

- `createSeason` : champ `groupLabel`, tracé (`libelle`) au journal de création s'il vaut « Catégorie ».
- `updateGroupLabel` : saison en brouillon ou ouverte (`assertWritable`), journal « Libellé des groupes modifié »
  (type « Groupe », avant / après) — FR-2323.
- `addCategoryTemplate` : ajoute à une saison existante les catégories manquantes, couleur automatique (spec 021),
  journal « Catégories jeunes ajoutées » ; une saison qui n'avait aucun groupe passe en « Catégorie ».
- `groupVisibilityAction` enregistre aussi le libellé : un seul formulaire « Enregistrer » sur la carte.

## 4. Écrans

| Écran | Changement |
|---|---|
| Nouvelle saison | Bouton « Modèle « Catégories jeunes » » (coche « Catégorie »), choix « Les groupes s'appellent » |
| Saison (admin), carte Groupes | Titre « Catégories », réglage du libellé avec la visibilité, « Ajouter les catégories jeunes » (saison sans groupe ou en « Catégorie ») |
| Classement | Rangée « Catégorie », « Sans catégorie », « dans la catégorie U12 », rang « de la catégorie U12 », colonne du général |
| Accueil, Mes saisons | « Rang · catégorie U12 », « En tête de la catégorie », « Rang dans la catégorie » |
| Engagements | Filtre, colonne, liste de choix et bouton « Placer dans la catégorie » |
| Export du classement | Colonnes `categorie`, `rang_categorie`, fichier `…-sans-categorie.csv` |

Restent en « groupe » : écrans d'administration secondaires (fiche joueur, tableau de bord), « Mes données »
(clé `groupe`) et le classement des équipes.

## 5. Tests

- Unitaires : `src/groups/labels.test.ts` (tournures, rang, puce « Sans catégorie », modèle et fusion, limite),
  `src/listing/lists.test.ts` (`enrolledListFor`) ; couverture 100 % maintenue.
- E2E `tests/e2e/categories.spec.ts` : critères 1 à 4, modèle sur une liste déjà saisie et sur une saison existante,
  journal, lecture seule après clôture. `groupes.spec.ts` reste vert.

## 6. Livraison

Version 1.23.0, CHANGELOG, badge README, guides `docs/`. Avant la fusion : migration appliquée en production et sur
la seconde instance par le mainteneur, puis release GitHub et suppression de la branche (CONTRIBUTING.md § Release).
