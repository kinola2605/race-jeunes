# Plan technique — Tableaux : filtres par colonne, tris et pagination

**Spec** [spec.md](spec.md) · **Constitution** [constitution.md](../../.specify/memory/constitution.md) · **Date** 2026-12-05
· **Version visée** 1.18.0

## 1. Résumé

Un module pur `src/listing/` décrit chaque liste (colonnes, type de filtre, tri par défaut, départage), lit et
valide les paramètres d'URL, et sait filtrer, trier et découper un tableau en mémoire. Un jeu de composants
serveur `src/components/listing/` affiche les en-têtes triables, la ligne de filtres, le résumé, la pagination
et le panneau mobile « Filtrer et trier ». Chaque écran déclare sa liste et branche ses lignes ; les services
renvoient `{ rows, total }`.

**Deux modes d'exécution, tous deux sur le serveur (FR-2003, T-06)** :

| Mode | Listes | Raison |
|---|---|---|
| **Base de données** (Prisma `where` / `orderBy` / `skip` / `take` + `count`) | Journal d'audit, matchs admin « Validés » et « Refusés / annulés » | Croissance sans limite (≈ 1 400 matchs et des milliers d'entrées de journal dans la démo). |
| **Mémoire du serveur** (lignes chargées, puis `applyList`) | Classement, Joueurs, Engagements, file de validation, Mes matchs, Saisons (admin) | Volumes bornés par la taille du club (64 joueurs dans la démo, quelques centaines au plus) ; le classement est de toute façon calculé en mémoire ; le tri par classement FFT suit l'ordre de l'échelle (`LADDER`), impossible à exprimer en `orderBy` ; la détection de doublons a besoin de toute la file. Seule la page affichée est rendue et envoyée au navigateur. |

Aucune dépendance nouvelle : pas de bibliothèque de tableau, `zod` (déjà présent) pour les paramètres,
`next/form` (Next 16) pour les formulaires de filtre en navigation client avec repli sans JavaScript.

## 2. Ordre par rapport aux specs 018 et 019

- Part de `main` **après la fusion de la 018** (Next 16, Prisma 7).
- Indépendante de la 019. Si la 019 sort d'abord, sa rangée « Groupe » du classement et son filtre par groupe
  des Engagements deviennent des filtres choix déclarés dans les listes (FR-2074) ; si la 020 sort d'abord,
  la 019 s'y branche de la même façon. Le plan 019 est à ajuster en ce sens au moment où elle démarre.

## 3. Paramètres d'URL

Noms courts en français, cohérents avec les paramètres existants (`saison`, `vue`, `tag`…) :

| Paramètre | Forme | Exemple |
|---|---|---|
| `tri` | clé de colonne, préfixée de `-` pour l'ordre décroissant | `tri=-matchs` |
| `f.<colonne>` texte | chaîne, 60 caractères au plus | `f.pseudo=lea` |
| `f.<colonne>` choix | valeur répétée | `f.statut=ACTIVE&f.statut=TEMPORARY` |
| `f.<colonne>.min` / `f.<colonne>.max` plage | deux paramètres, une borne peut manquer | `f.saisons.min=2`, `f.date.min=2026-11-01&f.date.max=2026-11-30` |
| `page` | entier ≥ 1 | `page=4` |
| `par` | 25, 50 ou 100 | `par=50` |

- **Deux listes sur une page** (Engagements) : chaque liste a un préfixe (`a.` « À engager », `e.` « Engagés ») ;
  ses paramètres deviennent `a.tri`, `a.f.pseudo`, `a.page`…
- **Raccourcis existants** (FR-2000) : chaque liste déclare des alias lus en entrée et réécrits en filtres —
  `tag` → `f.etiquettes`, `serie` → `f.classement`, `q` → `f.pseudo` (joueurs), `filtre` → `f.statut`
  (joueurs) ou `f.resultat` (Mes matchs), `type` → `f.type` (journal). Les puces génèrent désormais les
  paramètres `f.…` ; les anciens liens et favoris continuent de marcher.
- **Valeurs par défaut absentes de l'adresse** : un état par défaut donne une URL nue (`/admin/joueurs`), sauf
  le défaut « Actif » du statut des joueurs, conservé comme aujourd'hui.

## 4. Logique pure — `src/listing/`

| Fichier | Contenu |
|---|---|
| `src/listing/types.ts` | `ColumnDef<Row>` : `key`, `label`, `sort?: (a, b) => number` (mode mémoire) ou `sortField` (mode base), `filter?: { kind: "text" \| "choice" \| "range" \| "dateRange"; options?; get(row) }`, `firstDir` (« asc » pour le texte, « desc » pour nombres et dates, FR-2010). `ListDef<Row>` : `id`, `prefix?`, `columns`, `defaultSort`, `tieBreak(a, b)` (FR-2012), `aliases`, `noun` (« joueur » / « joueurs » pour le résumé). `ListState` : `sort`, `filters`, `page`, `size`. |
| `src/listing/params.ts` | `parseListState(def, searchParams)` : schéma Zod construit depuis la déf. ; ignore l'inconnu et l'invalide (FR-2001, § 6 de la spec) ; tronque le texte à 60 caractères ; échange une plage inversée (FR-2025) ; écarte une valeur choix absente des options (étiquette supprimée). `listHref(def, state, patch, base)` : construit l'URL d'un tri, d'un filtre, d'une page ; tout changement de tri ou de filtre remet `page` à 1 (FR-2013) ; garde les autres paramètres de la page (`saison`, `vue`, l'autre liste des Engagements). `activeFilters(def, state)` → puces du résumé avec l'URL de suppression de chacune (FR-2023). |
| `src/listing/paginate.ts` | `paginate(total, page, size)` → `{ page, pages, skip, take, from, to }` avec ramenée sur la dernière page existante (FR-2032) ; `pageWindow(page, pages)` → `[1, "…", 4, 5, 6, 7, 8, "…", 13]` (FR-2031). |
| `src/listing/apply.ts` | Mode mémoire : `applyList(def, rows, state)` → `{ rows, total, unfiltered, pageInfo }` : filtre (texte sans casse ni accents via la normalisation NFD déjà utilisée pour les tournois ; choix en OU ; plages bornes incluses ; ET entre colonnes, FR-2022), tri stable puis `tieBreak`, découpe. `pageOf(def, rows, state, predicate)` : page où se trouve une ligne, ou `null` si les filtres l'excluent (FR-2071). |
| _(pas de `src/listing/prisma.ts`)_ | Prévu au départ ; finalement, chaque service en mode base (`auditEntries`, `closedMatchesPage`) écrit son `where` et son `orderBy` à partir de l'état de liste, départage par `id`. Les jours du journal sont bornés à Europe/Paris par `src/listing/dates.ts`. |
| `src/listing/lists.ts` | Les définitions des listes de la spec (FR-2060 à FR-2067) : `standingsList`, `accountsList`, `auditList`, `pendingList`, `closedMatchesList`, `myMatchesList`, `toEnrollList`, `enrolledList`, `seasonsList`. Le tri « Classement » utilise `rungOf` / `LADDER` de `src/scoring/ladder.ts` ; le filtre série réutilise `seriesOf`. |
| `src/listing/*.test.ts` | Tests d'abord (constitution II) : paramètres invalides, alias, bornes et plages inversées, échappement, remise en page 1, fenêtre de pagination (1 page, 2 pages, 13 pages, bords), page hors bornes, **départage stable** (deux tris successifs sur des lignes à égalité donnent toujours le même ordre, aucune ligne en double entre la page n et n+1), tri du classement FFT, rangs du classement conservés après tri et filtre (FR-2070), `pageOf`. |

## 5. Composants — `src/components/listing/`

| Fichier | Rôle |
|---|---|
| `list-table.tsx` (serveur) | `<ListTable def state rows total unfiltered base>` : `<caption>` caché, en-têtes triables (lien + flèche, `aria-sort`, FR-2011), **ligne de filtres** dans le `<thead>` dont chaque champ est relié par l'attribut `form=` à un formulaire placé avant le tableau (un `<form>` ne peut pas envelopper des cellules), résumé, pagination. Les cellules sont rendues par l'écran (`renderRow`), qui garde sa mise en forme actuelle (avatars, badges, boutons). |
| `list-filters.tsx` (serveur) | Le formulaire `next/form` (`<Form action={base}>`, méthode GET) avec les champs cachés à conserver (`saison`, `vue`, `tri`, `par`, paramètres de l'autre liste) et le bouton « Filtrer » (masqué quand le JavaScript est actif). Champs : `input type=search` (texte), `select multiple` remplacé par des cases dans un `<details>` compact (choix), deux `input type=number` ou `type=date` (plages), chacun avec une étiquette « Filtrer la colonne X » (FR-2021). |
| `list-summary.tsx` (serveur) | « 42 joueurs sur 318 », puces des filtres actifs (lien de suppression, `×` avec libellé « Retirer le filtre Classement : 30/x »), « Effacer les filtres » ; `aria-live="polite"`, `id` d'ancre et `tabIndex={-1}` pour recevoir le focus (FR-2023, FR-2034). |
| `pagination.tsx` (serveur) | `nav aria-label="Pagination"`, « 26–50 sur 312 », première / précédente / fenêtre / suivante / dernière, `aria-current="page"`, choix « par page » (25 / 50 / 100) ; version compacte sous 768 px (FR-2031, FR-2041). Les liens se terminent par l'ancre du résumé (`#liste-joueurs`) : le navigateur remonte au tableau et y place le focus (FR-2034). Masqué si `total ≤ size` (FR-2030). |
| `list-panel.tsx` (serveur) | Mobile : `<details class="list-panel">` dont le `<summary>` est le bouton « Filtrer et trier (n) » ; contient un **second formulaire** (pour que les champs masqués du bureau ne soient pas envoyés deux fois) avec « Trier par » (`select` colonne + sens) et les mêmes filtres, « Appliquer », « Effacer ». Fonctionne sans JavaScript (FR-2040). |
| `auto-submit.tsx` (client) | Petit composant qui, dans le formulaire parent, soumet (`requestSubmit`) à chaque `change` des choix et plages, et 400 ms après la dernière frappe d'un champ texte ; masque le bouton « Filtrer » (FR-2002). Le seul code client ajouté, avec la case « Tout cocher ». |
| `check-all.tsx` (client) | Case « Tout cocher » d'en-tête pour les listes à sélection (FR-2050) ; compte les cases cochées et met à jour le libellé du bouton d'action (« Valider (12) »). Sans JavaScript : absente, les cases restent individuelles. |
| `src/styles/app.css` | Styles `.th-sort`, `.filter-cells`, `.list-summary`, `.pager`, `.list-panel`, ligne mise en évidence `.row-me` / `:target`. Tokens existants uniquement (constitution VII). |

## 6. Services serveur

| Fichier | Changement |
|---|---|
| `src/server/services/dashboard.ts` | `auditEntries(state)` → `{ rows, total, unfiltered }` : `where` construit depuis les filtres (date, auteur, type, action, cible, détail — le détail en JSON est cherché via `details::text ILIKE`, en `$queryRaw` paramétré, ou à défaut retiré du filtrable si la mesure est mauvaise), `orderBy` + départage `id`, `skip` / `take`, `count`. Fin du `take: 200` (FR-2033). Liste des types disponibles pour le filtre choix : `groupBy type`. |
| `src/server/services/matches.ts` | `closedMatchesPage(state, statuses, seasonIds)` en mode base pour « Validés » et « Refusés / annulés » des saisons ouvertes : filtres date, saison, joueur (`playerA.pseudoKey` OU `playerB.pseudoKey` OU `externalLabel` contient), tournoi, type, statut ; fin du `.slice(0, 60)` (FR-2033). `pendingMatches` inchangé (mémoire). |
| `src/server/services/accounts.ts` | `listAccounts` garde sa requête (sans `q` ni `filter`, remplacés par la liste) et renvoie toutes les lignes ; le filtrage, le tri et la pagination passent par `applyList(accountsList, …)`. `accountCounts` inchangé. |
| `src/server/services/enrollments.ts`, `standings.ts`, `seasons.ts` | Inchangés : les lignes sont passées à `applyList`. `enrollmentBoard` ajoute le nombre de matchs joués par engagé (déjà calculé dans la page, déplacé dans le service). |
| `src/app/api/export/[kind]/route.ts` | Lit les mêmes paramètres de liste (`parseListState`) : classement → `applyList` sans pagination ; journal → `auditEntries` sans pagination (plafond de sécurité 50 000 lignes). Nom `…-filtre.csv` dès qu'un filtre est actif (FR-2051) ; l'export des matchs reste complet, l'écran Matchs n'ayant pas de lien d'export. L'audit « Export CSV » note les filtres. Les liens d'export des écrans reprennent la requête courante ; un second lien « Tout exporter » garde l'export complet. |
| `src/app/actions/*.ts` | Les actions de liste (valider / refuser / annuler des matchs, engager / retirer, activer / désactiver un compte depuis la liste) reçoivent un champ caché `retour` = requête courante ; la redirection reprend cette requête après avoir vérifié qu'elle ne contient qu'une chaîne de requête (`?…`) pour le **même chemin** (pas de redirection ouverte, constitution VI). La page vidée par l'action est ramenée sur la dernière page existante par `paginate` (FR-2050, § 6 de la spec). |

## 7. Écrans

| Écran | Fichier | Changement |
|---|---|---|
| Classement | `src/app/(app)/classement/page.tsx` | `applyList(standingsList)` après les contrôles de visibilité (`SELF` → une seule ligne, aucun contrôle de liste, FR-2072 ; `ENROLLED` inchangé). Puces étiquette / série conservées comme raccourcis. Bandeau « Trié par X — les rangs restent ceux du classement » si `tri` ≠ rang (FR-2070). Barre « Ma position » : lien « Voir ma ligne » vers `pageOf(...)` + `#moi`, ou « Hors filtres · Effacer » (FR-2071). Podium sur le classement complet (FR-2073). Cartes mobiles (`ol.rank`) : même page, panneau mobile. |
| Joueurs | `src/app/(app)/admin/joueurs/page.tsx` | `accountsList` ; la recherche et les puces de statut / étiquette deviennent des raccourcis de filtres ; compteurs des puces de statut inchangés. |
| Journal | `src/app/(app)/admin/journal/page.tsx` | `auditList` en mode base ; puces de type conservées ; lien d'export filtré. |
| Matchs (admin) | `src/app/(app)/admin/matchs/page.tsx` | Vue « En attente » : `pendingList` en mémoire, cartes, case « Tout cocher », `retour` ; doublons calculés sur toute la file avant pagination. Vues « Validés » / « Refusés / annulés » : `closedMatchesPage`. Présentation en cartes conservée (spec 010) : la ligne de filtres et les en-têtes triables sont remplacés, sur ces vues, par le panneau « Filtrer et trier » affiché aussi sur ordinateur (même composant, ouvert par défaut au-delà de 768 px). |
| Mes matchs | `src/app/(app)/matchs/page.tsx` | `myMatchesList` ; les onglets Tous / Victoires / Défaites / En attente deviennent des raccourcis de `f.resultat` ; regroupement par mois seulement si le tri est la date (FR-2065). Le choix de saison reste le sélecteur de saison existant (la liste porte sur une saison) : pas de colonne Saison filtrable ici — la spec est ajustée en ce sens. |
| Engagements | `src/app/(app)/admin/saisons/[slug]/engagements/page.tsx` | Deux listes préfixées `a.` et `e.` ; la sélection rapide « Cocher » par étiquette reste et coche dans la page affichée ; `retour` sur les actions. |
| Saisons (admin) | `src/app/(app)/admin/saisons/page.tsx` | `seasonsList` ; affichage par défaut groupé par statut conservé quand aucun tri ni filtre n'est actif ; sinon liste plate triée. |

## 8. Données et performances

- **Pas de migration a priori.** Index existants : `AuditLog(at)`, `AuditLog(type)`, `Match(seasonId, status)`.
- Mesure à l'étape 6 sur la base locale avec `db:seed:volume` (+ 10 000 entrées de journal générées par un
  script de test, non versionné dans la démo) : objectif < 1 s par page (§ 6 de la spec). Si une requête
  dépasse, migration **additive** d'index (`Match(seasonId, status, playedOn)`, `AuditLog(type, at)`) ;
  appliquée en production par le mainteneur.

## 9. Sécurité

- Les filtres ne font que **réduire** un ensemble déjà autorisé : contrôles de rôle et de visibilité d'abord
  (FR-2003, critère 13).
- Paramètres validés par Zod, longueur bornée, requêtes Prisma paramétrées ; `$queryRaw` éventuel du journal
  uniquement avec des paramètres liés.
- Redirection `retour` limitée à une chaîne de requête sur le même chemin.
- Pas de données nouvelles exposées : les colonnes filtrables sont celles déjà affichées (constitution III).

## 10. Tests

| Niveau | Contenu |
|---|---|
| Unitaires (Vitest) | `src/listing/*.test.ts` (§ 4). Seuils de couverture actuels étendus à `src/listing/`. |
| E2E (Playwright) | `tests/e2e/listes.spec.ts`, sur le seul `db:seed` de la CI (les matchs « Validés » de l'admin fournissent une liste de plusieurs pages) : critères 1, 5 et 6 (pagination, retour en page 1, page hors bornes), 2 et 3 (tri des joueurs, `aria-sort`, filtres combinés, URL rejouée dans un nouvel onglet), 7 et 8 (« Voir ma ligne », rangs non renumérotés, bandeau), 9 (« Tout cocher » sur la page, retour filtré), 10 (export filtré du journal), 11 (panneau mobile), 12 (JavaScript désactivé). Le critère 4 est couvert par les tests unitaires des bornes de jours (`src/listing/dates.test.ts`) et la vérification manuelle sur `db:seed:volume` ; le critère 13 tient à l'ordre du code du classement (lignes vidées par la visibilité avant `listInMemory`), relu et vérifié manuellement. |
| Accessibilité | Contrôle axe existant étendu aux pages Joueurs, Journal, Classement filtrés et paginés. |
| Non-régression | Suite E2E existante verte ; les anciens paramètres (`tag`, `serie`, `q`, `filtre`, `type`) testés comme alias. |

## 11. Documentation

- `docs/guide-admin.md` et `docs/guide-joueur.md` : section « Filtrer, trier, paginer » (une seule fois, les
  écrans y renvoient).
- `CHANGELOG.md` (rubrique Nouveautés, lue par la page « Nouveautés »), `package.json` et badge du README en
  version mineure suivante (`npm run docs:check`), spec déplacée dans `specs/livrees/` et release GitHub à la
  livraison (CONTRIBUTING § Release).

## 12. Découpage en tâches

Chaque étape est un commit vert (lint, typecheck, unitaires, build) ; les tests précèdent le code qu'ils
couvrent.

1. **Logique pure** : tests puis `src/listing/` (types, params, paginate, apply, prisma).
2. **Composants** : `src/components/listing/` + styles ; premier branchement sur **Joueurs** (liste la plus
   simple, mode mémoire) pour valider le rendu bureau, mobile et sans JavaScript.
3. **Journal** en mode base (fin du plafond de 200) + export filtré.
4. **Matchs admin** : file de validation (Tout cocher, `retour`), puis Validés / Refusés en mode base (fin du
   plafond de 60) + export filtré.
5. **Classement** (rangs conservés, « Voir ma ligne », visibilités) + export filtré ; **Mes matchs**.
6. **Engagements** (deux listes préfixées) et **Saisons** ; mesure des performances (§ 8), index si besoin.
7. **E2E** `tests/e2e/listes.spec.ts` + suite complète + accessibilité.
8. **Docs** : guides, CHANGELOG, version.
9. **Livraison** : PR, migration éventuelle appliquée en production par le mainteneur, release GitHub, spec
   déplacée dans `specs/livrees/`, branche supprimée.

## 13. Constitution check

| Principe | Respect |
|---|---|
| I. Spécification source de vérité | FR-2000 à FR-2074 référencées dans les définitions de listes et les tests. |
| II. Tests d'abord | Étape 1 avant tout écran ; E2E écrits sur le § 5 de la spec. |
| III. Zéro donnée personnelle | Aucune donnée nouvelle ; filtres sur des colonnes déjà affichées. |
| IV. Accès fermé | Inchangé ; droits appliqués avant les filtres. |
| V. Barème et historique | Aucun changement de calcul ; rangs du classement inchangés par le tri. |
| VI. Sécurité par défaut | § 9. |
| VII. Identité visuelle | Puces `.chip`, cartes et tokens existants ; aucun nouveau token. |
| VIII. Accessibilité | `aria-sort`, `nav` Pagination, `aria-current`, étiquettes de filtres, région `aria-live`, focus après changement de page, fonctionnement au clavier et sans JavaScript. |
| IX. Simplicité | Aucune bibliothèque de tableau ; mémoire pour les listes bornées, base seulement là où le volume l'exige ; pas de schéma modifié. |
| X. Conventions | Conventions de nommage et de commit du dépôt. |
