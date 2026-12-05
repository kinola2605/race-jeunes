# Plan technique — Groupes de joueurs dans une saison

**Spec** [spec.md](spec.md) · **Constitution** [constitution.md](../../../.specify/memory/constitution.md) · **Date** 2026-12-05
· **Version visée** mineure suivante (1.16.0 si la spec 018 sort en 1.15.0)

## 1. Résumé

Une table `SeasonGroup` rattachée à la saison, une référence facultative `Enrollment.groupId`, un réglage
`Season.groupVisibility`. Le rang dans le groupe est un **calcul d'affichage** : on reprend le classement de la
saison (`seasonStandings`) et on renumérote par groupe avec la même fonction de départage (`rankStandings`).
Le moteur de points, les `PointsEntry` et les recalculs **ne changent pas**. La logique pure (noms, rangs par
groupe, groupes visibles) vit dans un module `src/groups/` testé en unitaire ; les services serveur font la
persistance, les contrôles (admin, saison modifiable, groupe de la même saison) et l'audit.

## 2. Ordre par rapport à la spec 018

La branche `chore/018-securite-dependances` est en cours (Next 16, Prisma 7). La 019 part de `main` **après la
fusion de la 018**, pour écrire la migration et les pages directement sur les nouvelles versions. Si la 018
tarde, la 019 peut partir avant : le plan n'utilise aucune API propre à Prisma 6/7 ou Next 15/16, seul un
rebase serait à faire.

## 3. Données

### 3.1 Schéma Prisma

```prisma
enum GroupVisibility {
  ALL  // les joueurs voient tous les groupes et le général (défaut, G-02, G-03)
  OWN  // les joueurs ne voient que leur groupe
}

model Season {
  // … champs existants
  /// spec 019 : ce que les joueurs voient quand la saison a des groupes
  groupVisibility GroupVisibility @default(ALL)
  groups          SeasonGroup[]
}

/// spec 019 : groupe d'une saison (2 à 40 caractères, 20 au plus par saison).
model SeasonGroup {
  id        String       @id @default(cuid())
  seasonId  String
  name      String
  /// nom sans casse, accents ni espaces multiples, pour l'unicité dans la saison
  nameKey   String
  position  Int
  createdAt DateTime     @default(now())
  season    Season       @relation(fields: [seasonId], references: [id], onDelete: Cascade)
  members   Enrollment[]

  @@unique([seasonId, nameKey])
  @@index([seasonId, position])
}

model Enrollment {
  // … champs existants
  /// spec 019 : au plus un groupe par saison (G-01) ; null = « Sans groupe »
  groupId String?
  group   SeasonGroup? @relation(fields: [groupId], references: [id], onDelete: SetNull)

  @@index([groupId])
}
```

- **Un seul groupe par engagé (G-01)** : garanti par la forme même du modèle (une colonne sur l'engagement).
- **Suppression d'un groupe (FR-1902)** : `onDelete: SetNull` libère les membres sans toucher aux engagements.
- **Groupe de la même saison** : contrôlé par le service (`group.seasonId === enrollment.seasonId`) dans la
  transaction. Une clé étrangère composite a été écartée : avec `SetNull`, PostgreSQL mettrait aussi
  `seasonId` à null sur l'engagement.
- **Position** : entiers 0..n-1, renumérotés à chaque déplacement et suppression (20 lignes au plus, aucune
  contrainte d'unicité nécessaire, pas d'ordre fractionnaire).

### 3.2 Migration

`prisma/migrations/2026MMDDhhmmss_season_groups/migration.sql` : type `GroupVisibility`, colonne
`Season.groupVisibility` (défaut `ALL`), table `SeasonGroup`, colonne `Enrollment.groupId` + index + clé
étrangère `ON DELETE SET NULL`. **Additive**, sans reprise de données : toutes les saisons existantes restent
sans groupe et s'affichent comme en 1.14. Les droits du rôle `race_app` sont couverts par les
`DEFAULT PRIVILEGES` de `prisma/sql/role-applicatif.sql` (rien à ajouter). Application en production par le
mainteneur (`npm run db:migrate:remote`), comme d'habitude.

## 4. Logique pure — `src/groups/`

| Fichier | Contenu |
|---|---|
| `src/groups/groups.ts` | `groupNameKey(name)` (NFD, sans accents, minuscules, espaces réduits — même recette que `tournamentKey`) ; `validateGroupName(name)` → message ou null (2 à 40 caractères après `trim`) ; `MAX_GROUPS = 20` ; `rankByGroup(rows, groupOf)` : partitionne les lignes du classement par groupe (null = sans groupe) et appelle `rankStandings` sur chaque partition → `Map<groupId \| null, RankedStanding[]>` ; `visibleGroupTabs({ groups, counts, visibility, viewer })` : liste ordonnée des puces (groupes non vides pour un joueur, « Sans groupe » s'il est non vide, « Général » sauf `OWN` pour un joueur ; tout pour l'admin) ; `defaultTab(…)` (FR-1922). |
| `src/groups/groups.test.ts` | Tests d'abord (constitution II) : clés de nom (casse, accents, espaces), bornes du nom, rangs par groupe dont **ex aequo** (critère 3 de la spec), sans-groupe, puces selon `ALL` / `OWN` / admin / groupe vide, onglet par défaut. |
| `src/scoring/` | **Inchangé.** `rankStandings` est réutilisé tel quel. |

## 5. Services serveur

| Fichier | Changement |
|---|---|
| `src/server/services/groups.ts` (nouveau) | `listGroups(seasonId)` (avec nombre de membres) ; `createGroup`, `renameGroup`, `moveGroup(id, "up" \| "down")`, `deleteGroup` ; `assignGroup(actor, seasonId, userIds[], groupId \| null)`. Chacun : `assertAdmin`, transaction, `assertWritable(season)` (FR-1903), contrôle de la saison du groupe, limite de 20, unicité (`P2002` → `UserError` « Ce nom de groupe existe déjà dans la saison. »), audit type **« Groupe »** (FR-1933). `assignGroup` n'écrit que les engagements dont le groupe change et trace un seul événement `{ groupe, avant: {pseudo: ancien} }`. |
| `src/server/services/standings.ts` | `StandingRow` gagne `groupId`, `groupName` (lus dans la même requête `enrollment.findMany`, `include: { group: true }`). Nouvelle fonction `groupStandings(seasonId)` → `{ all, groups, byGroup }` qui appelle `seasonStandings` puis `rankByGroup` : un seul passage en base, rangs du groupe et rang général disponibles ensemble. |
| `src/server/services/enrollments.ts` | `enrollPlayers(actor, seasonId, userIds, groupId?)` (FR-1912) ; `enrollmentBoard` renvoie le groupe de chaque engagement. |
| `src/server/services/seasons.ts` | `CreateSeasonInput` gagne `groups: string[]` (noms dans l'ordre, 0 à 20, validés et dédoublonnés sur la clé normalisée, FR-1904) et `groupVisibility` ; `createSeason` crée la saison et ses groupes dans la **même transaction** et trace `groups` dans l'entrée de journal de création. Le pré-remplissage depuis une saison existante (FR-1905) est fait côté formulaire : la liste reprise est envoyée dans `groups` comme une saisie, l'audit note `groupsCopiedFrom` si elle n'a pas été modifiée. Nouvelle `updateGroupVisibility(actor, seasonId, value)` (auditée). |
| `src/server/services/dashboard.ts` | `adminDashboard` ajoute `ungrouped` : nombre d'engagés sans groupe pour une saison ouverte qui a au moins un groupe (FR-1935). |
| `src/server/services/personal-data.ts` + `src/privacy/personal-data.ts` | Nom du groupe par engagement dans l'export « Mes données » (FR-1934) ; test existant `personal-data.test.ts` complété. |
| `src/app/actions/admin.ts` | Actions `createGroupAction`, `renameGroupAction`, `moveGroupAction`, `deleteGroupAction`, `assignGroupAction`, `groupVisibilityAction` ; `enrollAction` et `createSeasonAction` lisent les nouveaux champs. Même modèle que les actions existantes (`FormData`, redirection avec `?ok=` / `?erreur=`). |

## 6. Écrans

| Écran | Fichier | Changement |
|---|---|---|
| Saison (admin) | `src/app/(app)/admin/saisons/[slug]/page.tsx` + `groups-card.tsx` | Carte « Groupes » (FR-1901) : liste ordonnée, nombre d'engagés, ajouter, renommer (formulaire en ligne), ↑ / ↓, supprimer via `ConfirmButton` qui annonce le nombre de membres (FR-1902) ; réglage « Les joueurs voient : tous les groupes / leur groupe seulement ». Avertissement « données personnelles » sous le champ. Lecture seule si saison clôturée ou archivée. |
| Nouvelle saison | `src/app/(app)/admin/saisons/nouvelle/page.tsx` | Section **« Groupes »** dans le formulaire (FR-1904) : liste éditable de noms (ajouter, retirer, monter / descendre, avertissement données personnelles), vide par défaut, envoyée en champs `group` répétés ; sans JavaScript, N champs vides + ordre de saisie. Bouton « Reprendre les groupes de… » (saisons ayant des groupes) qui pré-remplit la liste (FR-1905), sur le modèle du choix du barème. En cas d'erreur, la saisie est réaffichée. |
| Engagements | `src/app/(app)/admin/saisons/[slug]/engagements/page.tsx` | Colonne « Groupe », filtre par groupe (puces, dont « Sans groupe »), cases à cocher sur les engagés + action en lot « Placer dans le groupe… » (FR-1911) ; sélecteur de groupe à côté du bouton « Engager » (FR-1912). La sélection rapide par étiquette existante sert aussi aux engagés (FR-1913). |
| Fiche joueur | `src/app/(app)/admin/joueurs/[id]/page.tsx` (onglet Saisons) | Groupe de chaque engagement, `select` pour le changer si la saison est modifiable (FR-1914). |
| Classement | `src/app/(app)/classement/page.tsx` | Paramètre `?groupe=<id>\|sans\|general`. Rangée de puces « Groupe » avant Étiquette / Série (FR-1920) ; rang du groupe affiché (FR-1921) ; onglet par défaut (FR-1922) ; filtres étiquette / série appliqués dans le groupe (FR-1923) ; `SELF` et `ENROLLED` inchangés, `OWN` restreint les puces (FR-1924) ; barre « Ma position » et détail avec le rang du groupe (FR-1925). Lead : « 12 engagés dans le groupe Vert · 48 au total ». Lien d'export CSV du groupe affiché pour l'admin. |
| Accueil | `src/app/(app)/accueil/page.tsx` | Si l'engagé a un groupe : « 3e du groupe Vert » (/ nombre de membres) et, si la saison est en `ALL`, « 14e au général » en ligne secondaire ; l'écart « Plus que n pts pour rejoindre le 2e » est calculé **dans le groupe** (FR-1930). |
| Mes saisons | `src/app/(app)/saisons/page.tsx` | Groupe et rang final dans le groupe (FR-1926). |
| Tableau de bord admin | `src/app/(app)/admin/page.tsx` | Alerte « n engagés sans groupe » avec lien vers Engagements filtré (FR-1935). |
| Export CSV | `src/app/api/export/[kind]/route.ts` | Colonnes `groupe` et `rang_groupe` ; paramètre `groupe=` facultatif pour n'exporter qu'un groupe (FR-1932). |
| Journal | aucun changement | Le type « Groupe » apparaît dans le filtre par type, qui est déjà construit depuis les données. |

Composants : les puces réutilisent `.filter-row` / `.chip` (spec 010) ; aucune nouvelle couleur, aucun nouveau
token (constitution VII). Accessibilité (constitution VIII) : rangée de puces `role="group"` libellée
« Choisir le groupe », `aria-current` sur la puce active, boutons ↑ / ↓ avec un libellé explicite
(« Monter le groupe Vert »), confirmation de suppression lisible au clavier.

## 6 bis. Classement des équipes (FR-1940 à FR-1944, ajout du 2026-12-05)

- `src/groups/groups.ts` : `teamStandings(rows, groups)` (somme des points des membres actuels, ex aequo au même
  rang) et puce `TEAMS_TAB` (« Équipes ») dans `tabsFor`, absente pour un joueur en `OWN`. Testé dans
  `groups.test.ts` (critère 12).
- `groupStandings` renvoie aussi `teams` : aucun stockage, le classement final se déduit des points figés à la
  clôture.
- `src/components/team-standings.tsx` : liste des équipes (classe `.rank` existante), titre « final » en saison
  clôturée ou archivée. Pages : Classement (puce Équipes), Accueil, Mes saisons ; export `/api/export/equipes`.

## 7. Sécurité

- Toutes les écritures passent par les services avec `assertAdmin` et `assertWritable` (constitution VI,
  FR-043) ; un `groupId` d'une autre saison est refusé, même forgé à la main.
- La restriction `OWN` est appliquée **côté serveur** dans la page Classement (les lignes d'un autre groupe ne
  sont jamais envoyées au navigateur), comme `SELF` et `ENROLLED` aujourd'hui.
- Le nom de groupe est rendu comme texte par React (pas de HTML), borné à 40 caractères ; dans le CSV, il passe
  par `toCsv` qui neutralise déjà les formules.
- Aucune donnée personnelle nouvelle (constitution III) : un nom de groupe est un libellé de club ;
  l'avertissement standard est affiché sous le champ.

## 8. Tests

| Niveau | Contenu |
|---|---|
| Unitaires (Vitest) | `src/groups/groups.test.ts` (§ 4) ; `personal-data.test.ts` complété. Seuils de couverture actuels conservés. |
| E2E (Playwright) | `tests/e2e/groupes.spec.ts` : critères 1 et 2 (création, placement par étiquette, alerte « sans groupe »), 3 et 4 (rangs par groupe, ex aequo, accueil et « Ma position » du joueur), 6 (déplacement sans recalcul, journal), 7 (suppression), 8 (réglage `OWN`), 9 (saison clôturée en lecture seule), 10 et 11 (groupes saisis et repris à la création d'une saison, doublon refusé sans rien créer). Données préparées par les helpers de `tests/e2e/helpers.ts`. |
| Non-régression | La suite E2E existante passe sans modification : une saison sans groupe se comporte comme en 1.14 (en particulier `parcours.spec.ts` et `tournoi.spec.ts`). |

## 9. Jeu de démonstration et documentation

- `prisma/seed.ts` : la saison de démonstration reçoit deux groupes (« Orange », « Vert ») et y répartit ses
  engagés. `prisma/seed-volume.ts` : trois groupes par saison ouverte, un ou deux joueurs laissés sans groupe
  pour montrer l'alerte du tableau de bord.
- `docs/` (guide d'administration) : section « Groupes d'une saison », différence avec les étiquettes.
- `CHANGELOG.md` (rubrique Nouveautés, lue par la page « Nouveautés » de la spec 018), `package.json` en
  version mineure suivante, spec déplacée dans `specs/livrees/` et release GitHub à la livraison
  (CONTRIBUTING § Release).

## 10. Découpage en tâches

Chaque étape est un commit vert (lint, typecheck, unitaires, build) ; les tests précèdent le code qu'ils
couvrent.

1. **Logique pure** : `src/groups/groups.test.ts` puis `src/groups/groups.ts`.
2. **Schéma et migration** : `schema.prisma`, migration additive, `prisma generate` ; vérification sur la base
   locale (`npm run local-db`) que l'application 1.14 se comporte à l'identique.
3. **Services** : `groups.ts`, `standings.ts` (`groupStandings`), `enrollments.ts`, `seasons.ts`,
   `dashboard.ts`, données personnelles ; actions serveur.
4. **Écrans admin** : carte Groupes et réglage de visibilité, Nouvelle saison, Engagements (placement en
   lot, engagement direct), fiche joueur.
5. **Écrans joueur** : Classement (puces, rangs, `OWN`, « Ma position »), Accueil, Mes saisons.
6. **Suivi** : alerte du tableau de bord, export CSV, Mes données.
7. **E2E** : `tests/e2e/groupes.spec.ts` + suite complète.
8. **Démo et docs** : seeds, guide admin, CHANGELOG, version.
9. **Livraison** : PR, migration appliquée en production par le mainteneur, release GitHub, spec déplacée
   dans `specs/livrees/`.

## 11. Constitution check

| Principe | Respect |
|---|---|
| I. Spécification source de vérité | Exigences FR-1900 à FR-1935 référencées dans le code et les tests. |
| II. Tests d'abord | Étape 1 et tests E2E écrits avant les écrans correspondants. |
| III. Zéro donnée personnelle | Nom de groupe = libellé de club, avertissement affiché ; aucun âge ni date de naissance (une catégorie « U12 » reste un libellé). |
| IV. Accès fermé | Aucun nouvel accès ; gestion réservée à l'admin. |
| V. Barème propre à chaque saison, historique fidèle | Barème unique par saison inchangé ; points et `PointsEntry` non modifiés par un changement de groupe ; rangs de groupe recalculés à l'affichage à partir des points figés. |
| VI. Sécurité par défaut | Contrôles côté serveur (§ 7). |
| VII. Identité visuelle | Composants existants, aucun nouveau token. |
| VIII. Accessibilité | § 6. |
| IX. Simplicité | Une table, deux colonnes, aucun recalcul ni stockage de rang. |
| X. Conventions | Conventions de nommage et de commit du dépôt. |
