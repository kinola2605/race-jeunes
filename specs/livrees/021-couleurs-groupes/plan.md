# Plan — Couleurs des groupes

**Spec** [spec.md](spec.md) · **Branche** `feat/021-couleurs-groupes` · **Version visée** 1.17.0

## 1. Données

- `SeasonGroup.color TEXT NULL` : clé de la palette (`jaune` … `blanc`), `NULL` = sans couleur.
- Migration additive `prisma/migrations/20261205210000_group_color` ; v1.18.1 : migration `20261205230000_group_color_backfill`, couleur automatique des groupes sans couleur (C-06 révisée).
- Valeur contrôlée côté serveur (`resolveGroupColor`) : jamais de couleur libre en base. À l'affichage, toute
  valeur inconnue est lue comme « sans couleur » (`shownGroupColor`).

## 2. Bibliothèque pure — `src/groups/colors.ts`

| Fonction | Rôle | Exigence |
|---|---|---|
| `GROUP_COLORS`, `GROUP_COLOR_KEYS` | Palette fermée, ordonnée (le blanc en dernier) | FR-2100 |
| `colorFromName(name)` | Première couleur citée comme mot entier (casse, accents, féminin, pluriel) | FR-2102 |
| `autoGroupColor(name, used)` | Couleur du nom, sinon première libre, sinon cycle | FR-2102, C-04 |
| `resolveGroupColor(choice, name, used)` | Choix de formulaire (`auto`, clé, `aucune`) → couleur, ou erreur hors palette | FR-2104 |
| `resolveGroupColors(names, choices)` | « Automatique » appliqué ligne après ligne à la création d'une saison | FR-2103 |

`GroupRef`, `GroupTab` et `TeamStanding` (`src/groups/groups.ts`) portent la couleur jusqu'aux écrans.

## 3. Design

- Tokens `color.group.<clé>` et `<clé>-ink` dans `design/tokens.json` (identiques dans les deux thèmes), variables
  `--group-*` générées par `npm run tokens`. Encres : bleu marine sur les fonds clairs, blanc sur les fonds
  foncés ; contraste ≥ 4,5:1 vérifié par `src/groups/colors.test.ts`.
- Composants `src/components/group-color.tsx` : `GroupPill` (nom sur fond de couleur, liseré `--field-border`
  pour rester visible sur le fond du thème), `GroupDot` (pastille ronde décorative des puces), `GroupColorPicker`
  (`group-color-picker.tsx`, composant client : boutons radio en pastilles de couleur, « A » pour Automatique,
  enregistrement au clic sur la carte Groupes ; remplace en v1.18.1 la liste déroulante de noms).
- Styles `.group-pill`, `.group-dot` (sélecteurs `data-color`) dans `src/styles/app.css` : pas de style en ligne.

## 4. Services et actions

- `createGroup(actor, seasonId, name, colorChoice?)` : couleur automatique par défaut, journal « Groupe créé »
  avec la couleur.
- `updateGroup` remplace `renameGroup` : nom et couleur enregistrés ensemble ; un événement de journal par
  changement (« Groupe renommé », « Couleur du groupe modifiée »). Renommer ne recalcule pas la couleur (C-03).
- `createSeason` : champ `groupColors` aligné sur `groups` (lignes vides ignorées avec leur couleur).
- `seasonsWithGroups` renvoie noms et couleurs pour la reprise (FR-2103).
- `seasonStandings` / `groupStandings` / `enrollmentBoard` / fiche joueur : sélection de `group.color`.
- Saison clôturée ou archivée : refus inchangé via `assertWritable` (FR-2104).

## 5. Écrans

| Écran | Changement |
|---|---|
| Saison (admin), carte Groupes | Pastille, pastilles de couleur sous le nom (enregistrées au clic), pastilles à l'ajout |
| Nouvelle saison | Choix de couleur par ligne de groupe, pastille d'aperçu, reprise des couleurs |
| Classement | Pastille ronde dans les puces, colonne « Groupe » au « Général » (pastille en tête des infos sur mobile), détail du calcul. `.main` reçoit `min-width: 0` : un tableau large défile dans son cadre au lieu d'élargir la page |
| Classement des équipes | Nom de l'équipe sur sa pastille |
| Accueil, Mes saisons | Groupe et équipe sur leur pastille |
| Engagements | Pastille dans la liste, pastille ronde dans les filtres |
| Fiche joueur (Saisons) | Pastille du groupe |

Les listes déroulantes natives (choisir un groupe) restent en texte ; l'export CSV et l'espace RGPD sont
inchangés (C-05).

## 6. Démo

`db:seed` et `db:seed:volume` colorent leurs groupes avec `autoGroupColor` (équipes Jaune, Bleue, Verte, Rouge,
Noire : chacune sa couleur).

## 7. Tests

- Unitaires `src/groups/colors.test.ts` : palette, tokens et contrastes, correspondance des noms, automatique,
  refus hors palette, création de saison.
- E2E `tests/e2e/couleurs-groupes.spec.ts` : critères 1, 2, 3, 4 et 6 (critère 5 couvert par `assertWritable`,
  déjà testé par `groupes.spec.ts` pour la saison clôturée). `groupes.spec.ts` reste vert.

## 8. Livraison

PR avec version 1.17.0, CHANGELOG, badge README, guides `docs/`. Avant la fusion : migration appliquée en
production par le mainteneur (`npm run db:migrate:remote -- .env.neon.production`), puis release GitHub et
suppression de la branche (CONTRIBUTING.md § Release).
