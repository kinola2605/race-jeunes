# Spécification — Tableaux : filtres par colonne, tris et pagination

**Branche** `feat/020-tableaux-filtres-tris-pagination` · **Créée** 2026-12-05 · **Statut** Implémentée (v1.17.0), en revue —
décisions T-01 à T-08 validées le 2026-12-05 · **Plan** [plan.md](plan.md) · **Origine** demande du mainteneur : « dans tous les
tableaux, rajouter des colonnes filtrantes, pouvoir faire des tris, et paginer parce que les listes commencent
à devenir très longues »

> Ce document décrit le **quoi** et le **pourquoi**. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> (références `FR-xxx`). Les décisions sont listées en § 8.

## 1. Besoin

Avec une saison complète (et le jeu de démonstration `db:seed:volume`), les listes deviennent longues : des
centaines de joueurs, de matchs et d'entrées de journal. Aujourd'hui :

- **Aucune liste n'est paginée.** La page s'allonge sans fin, ou bien elle est **tronquée sans le dire** : le
  journal n'affiche que les 200 dernières entrées, les vues « Validés » et « Refusés / annulés » de l'admin
  ne montrent que 60 matchs, et rien ne permet d'aller voir au-delà.
- **Aucun tri n'est possible.** Chaque liste a un ordre fixe (classement par rang, joueurs par pseudo, journal
  par date décroissante…). Impossible de voir « les joueurs qui ont le plus de matchs » ou « les matchs du
  plus ancien au plus récent ».
- **Les filtres sont partiels et différents d'un écran à l'autre** : des puces par étiquette, par série ou par
  statut à certains endroits, une recherche texte à d'autres, rien du tout ailleurs. On ne peut pas filtrer
  sur une colonne donnée (ex. les matchs d'un joueur précis, le journal d'un auteur précis, les joueurs
  classés 30/x engagés dans 2 saisons ou plus).

Le besoin est donc : **un même comportement de tableau partout** — filtrer par colonne, trier en cliquant sur
un en-tête, paginer — qui marche aussi sur téléphone, où les tableaux sont affichés en cartes.

## 2. Personas concernés

- **Admin** : principal utilisateur (joueurs, matchs, journal, engagements, saisons).
- **Joueur** (et parent sur le compte du joueur) : classement et « Mes matchs ».

## 3. User stories

- **US-T1** — En tant qu'utilisateur, je trie une liste en cliquant sur l'en-tête d'une colonne ; un second
  clic inverse l'ordre, et la colonne triée est clairement signalée.
- **US-T2** — En tant qu'utilisateur, je filtre une liste sur une ou plusieurs colonnes à la fois (texte,
  choix dans une liste, plage de nombres ou de dates) et je vois combien de lignes correspondent.
- **US-T3** — En tant qu'utilisateur, je parcours une longue liste page par page, je choisis le nombre de
  lignes par page, et je sais toujours où j'en suis (« 26–50 sur 312 »).
- **US-T4** — En tant qu'utilisateur, je partage ou je mets en favori une liste filtrée et triée : l'adresse
  de la page la reproduit à l'identique, et le bouton retour du navigateur revient à l'état précédent.
- **US-T5** — En tant qu'utilisateur sur téléphone, je dispose des mêmes filtres et tris que sur ordinateur,
  dans un panneau « Filtrer et trier » au-dessus des cartes.
- **US-T6** — En tant que joueur, dans un classement paginé, je retrouve ma ligne en un clic.
- **US-T7** — En tant qu'admin, j'exporte en CSV exactement ce que j'ai filtré et trié (toutes pages
  confondues).

## 4. Exigences fonctionnelles

### 4.1 Comportement commun à tous les tableaux

| ID | Exigence |
|---|---|
| FR-2000 | Les listes du § 4.2 partagent **un seul composant** de tableau : mêmes contrôles de tri, de filtre et de pagination, même place à l'écran, mêmes libellés. Les puces de filtre existantes (étiquette, série, statut, type…) sont conservées comme **raccourcis** et alimentent les mêmes filtres. |
| FR-2001 | **État dans l'adresse** : tri, filtres, page et taille de page sont des paramètres de l'URL (lien partageable, rechargement et retour arrière fidèles). Les paramètres inconnus ou invalides sont ignorés sans erreur (valeur par défaut). |
| FR-2002 | **Fonctionne sans JavaScript** : filtres = formulaire `GET` avec un bouton « Filtrer » ; tri et pagination = liens. Avec JavaScript, un filtre de type liste ou plage s'applique dès qu'il change, un filtre texte après une courte pause de saisie (environ 400 ms), sans recharger toute la page. |
| FR-2003 | **Traitement côté serveur** : filtrer, trier et paginer se font sur le serveur (en base pour les listes sans limite de volume, en mémoire du serveur pour celles bornées par la taille du club, voir le plan) ; la page ne reçoit que les lignes affichées. Le droit de voir une ligne (visibilité de saison, rôle) s'applique **avant** filtres et pagination. |

#### Tri

| ID | Exigence |
|---|---|
| FR-2010 | Chaque colonne déclarée **triable** (§ 4.2) a un en-tête cliquable : 1er clic = ordre naturel de la colonne (texte A→Z, nombres et dates du plus grand / plus récent au plus petit, sauf mention contraire), 2e clic = ordre inverse. Un seul critère de tri choisi à la fois (T-02). |
| FR-2011 | La colonne triée affiche une flèche ▲/▼ et porte `aria-sort` (« ascending » / « descending ») ; les autres colonnes triables affichent une flèche discrète au survol et au focus. |
| FR-2012 | En cas d'égalité, chaque liste applique un **ordre de départage stable** et déterministe (indiqué au § 4.2), pour qu'une ligne n'apparaisse jamais sur deux pages ni ne disparaisse entre deux pages. |
| FR-2013 | Changer de tri ou de filtre **ramène à la page 1**. |

#### Filtres par colonne

| ID | Exigence |
|---|---|
| FR-2020 | Chaque colonne déclarée **filtrable** (§ 4.2) a un filtre adapté à son type : **texte** (contient, casse et accents ignorés), **choix** (un ou plusieurs parmi une liste finie : statut, série, étiquette, saison, type…), **plage numérique** (min / max), **plage de dates** (du / au). |
| FR-2021 | Sur ordinateur, les filtres s'affichent dans une **ligne de filtres** sous la ligne d'en-tête, chaque champ sous sa colonne. Chaque champ a une étiquette accessible (« Filtrer la colonne Pseudo »). |
| FR-2022 | Les filtres se combinent (**ET** entre colonnes, **OU** entre les valeurs cochées d'un même filtre choix). |
| FR-2023 | Au-dessus du tableau, un **résumé** indique le nombre de lignes trouvées (« 42 joueurs sur 318 ») et les filtres actifs sous forme de puces supprimables, plus un lien **« Effacer les filtres »**. Ce résumé est une région `aria-live="polite"`. |
| FR-2024 | Aucun résultat : le tableau affiche « Aucune ligne ne correspond à ces filtres » et le lien « Effacer les filtres », au lieu de l'état vide habituel de l'écran. |
| FR-2025 | Un filtre texte est limité à 60 caractères ; une plage inversée (min > max, du > au) est corrigée en échangeant les bornes. |

#### Pagination

| ID | Exigence |
|---|---|
| FR-2030 | Toute liste du § 4.2 est **paginée** dès qu'elle dépasse la taille de page. Taille par défaut **25** ; choix 25, 50 ou 100 (T-03). Sous la taille de page, aucun contrôle de pagination n'est affiché. |
| FR-2031 | Sous le tableau : « 26–50 sur 312 », boutons **Précédent / Suivant**, première et dernière page, et quelques numéros autour de la page courante (« 1 … 4 5 **6** 7 8 … 13 »). Le contrôle est un `nav` nommé « Pagination » ; la page courante porte `aria-current="page"`. |
| FR-2032 | Une page au-delà de la dernière (ex. après un filtre, ou lien ancien) affiche la **dernière page** existante. |
| FR-2033 | Les troncatures silencieuses actuelles disparaissent : le journal (200 entrées) et les vues « Validés » / « Refusés / annulés » des matchs admin (60 matchs) donnent accès à **toutes** les lignes par la pagination. |
| FR-2034 | Changer de page ramène en haut du tableau (pas en haut de la page) et place le focus sur le résumé, pour les lecteurs d'écran. |

#### Téléphone (cartes)

| ID | Exigence |
|---|---|
| FR-2040 | Sur téléphone, là où le tableau est remplacé par des cartes (spec 010), un bouton **« Filtrer et trier »** (avec le nombre de filtres actifs) ouvre un panneau contenant : un menu **« Trier par »** (colonne + sens) et les mêmes filtres que la ligne de filtres. Bouton « Appliquer » et lien « Effacer ». |
| FR-2041 | La pagination est la même que sur ordinateur, en version compacte (« Précédent · 2 / 13 · Suivant »). |

#### Sélection et export

| ID | Exigence |
|---|---|
| FR-2050 | Dans les listes à cases à cocher (file de validation des matchs, engagements), la sélection porte sur **la page affichée** ; une case « Tout cocher » dans l'en-tête coche les lignes de la page. L'action en lot indique le nombre de lignes cochées. Après l'action, la liste revient avec les mêmes filtres, tri et page (ou la page précédente si elle est vide). |
| FR-2051 | Les **exports CSV** (FR-141 : classement, journal) proposés depuis un écran filtré exportent **toutes les lignes** correspondant aux filtres, dans l'ordre du tri, sans tenir compte de la pagination (T-05). Le nom du fichier indique qu'il est filtré (`…-filtre.csv`). L'export complet reste accessible. L'écran Matchs de l'admin n'a pas d'export propre : l'export des matchs reste celui de FR-141, complet. |

### 4.2 Listes concernées

Pour chaque liste : colonnes **triables** (T) et **filtrables** (F) avec le type de filtre, tri par défaut et
départage. Les colonnes d'action (« Gérer », « Détail », cases à cocher) ne sont ni triables ni filtrables.

| ID | Écran | Colonnes (T = triable, F = filtre) | Tri par défaut · départage |
|---|---|---|---|
| FR-2060 | **Classement** (`/classement`) | Rang T · Pseudo T F texte · Classement T F choix (série : 40/NC, 30/x, 15/x et mieux, comme FR-121) · Étiquettes F choix · Matchs T F plage · V T · D T · Perfs T · Bonus T · Points T F plage | Rang croissant · pseudo |
| FR-2061 | **Joueurs** (admin) | Pseudo T F texte (remplace la recherche actuelle) · Classement T (ordre de l'échelle FFT) F choix · Étiquettes F choix · Statut T F choix (Actif, Mdp temporaire, Désactivé ; défaut « Actif » comme aujourd'hui) · Saisons T F plage | Pseudo A→Z · identifiant |
| FR-2062 | **Journal d'audit** (admin) | Date T F plage de dates · Auteur T F texte · Type T F choix (types actuels) · Action F texte · Cible F texte · Détail (ni triable ni filtrable : texte libre, non indexé) | Date décroissante · identifiant |
| FR-2063 | **Matchs — file de validation** (admin, « En attente ») | Date du match T F plage · Déclaré depuis (jours) T · Saison F choix · Joueur (A ou B) F texte · Tournoi F texte · Doublon probable F choix (oui / non) | Plus ancien déclaré d'abord (inchangé) · identifiant |
| FR-2064 | **Matchs — Validés / Refusés-annulés** (admin) | Date du match T F plage · Saison T F choix · Joueur F texte · Tournoi F texte · Type F choix (normal, abandon) · Statut F choix (vue Refusés / annulés) | Date décroissante · identifiant |
| FR-2065 | **Mes matchs** (joueur) | Date T F plage · Adversaire T F texte · Résultat F choix (victoire, défaite, en attente ; remplace les onglets actuels qui deviennent des raccourcis) · Points T · Perf F choix. La saison reste choisie par le sélecteur de saison existant. | Date décroissante · identifiant. Le regroupement par mois est conservé **seulement** pour le tri par date. |
| FR-2066 | **Engagements** — « À engager » et « Engagés » (deux listes indépendantes, chacune paginée) | Pseudo T F texte · Classement T F choix · Étiquettes F choix (remplace la sélection rapide par étiquette, conservée comme raccourci « Cocher ») · Matchs joués (engagés) T | Pseudo A→Z · identifiant |
| FR-2067 | **Saisons** (admin) | Titre T F texte · Statut F choix (le regroupement par statut reste l'affichage par défaut) · Dates T · Engagés T · Matchs T | Ordre actuel par statut puis date · identifiant |

Les listes **courtes par nature** ne sont pas paginées et restent en l'état : onglets de la fiche joueur
(saisons, historique de classement), « Mes saisons », barème, aperçu d'import, profil mental, nouveautés.
Elles prendront le composant commun plus tard si elles s'allongent (§ 7).

### 4.3 Classement : points particuliers

| ID | Exigence |
|---|---|
| FR-2070 | Trier ou filtrer le classement **ne renumérote pas** les rangs : la colonne Rang garde le rang de la saison (comme les filtres actuels, FR-121, FR-1923). Trier par une autre colonne que Rang est signalé (« Trié par Matchs — les rangs restent ceux du classement »). |
| FR-2071 | La barre **« Ma position »** (spec 010) garde son rôle et gagne un lien **« Voir ma ligne »** qui ouvre la page contenant la ligne du joueur avec les filtres et le tri en cours, et la met en évidence ; si la ligne est exclue par les filtres, le lien indique « Hors filtres » et propose de les effacer. |
| FR-2072 | En visibilité « chacun son rang » (FR-123), le joueur ne voit que sa ligne : ni tri, ni filtre, ni pagination ne sont affichés. |
| FR-2073 | Le podium et la vue « remise des prix », s'ils sont affichés, restent calculés sur le classement complet, indépendamment des filtres et de la page. |
| FR-2074 | Avec les groupes de la spec 019, la puce de groupe choisit **le classement affiché** ; les filtres, tris et pagination s'appliquent ensuite à l'intérieur de ce groupe. |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** 318 joueurs actifs, **when** l'admin ouvre Joueurs, **then** il voit les 25 premiers par pseudo,
   « 1–25 sur 318 », et une pagination jusqu'à la page 13.
2. **Given** la page Joueurs, **when** l'admin clique deux fois sur l'en-tête « Saisons », **then** les joueurs
   sont triés du moins au plus engagé, la colonne porte `aria-sort="ascending"`, la page affichée est la 1 et
   l'adresse contient le tri.
3. **Given** la page Joueurs, **when** l'admin filtre Classement = « 30/x » et Saisons ≥ 2, **then** seuls ces
   joueurs restent, le résumé affiche « N joueurs sur 318 » et deux puces de filtre ; **when** il copie
   l'adresse dans un autre onglet, **then** il retrouve la même liste.
4. **Given** 1 200 entrées de journal, **when** l'admin filtre Type = « Match » et Date du 01/11 au 30/11 puis
   va en dernière page, **then** il atteint les entrées les plus anciennes de novembre (plus de troncature à
   200).
5. **Given** la page 13 des joueurs, **when** l'admin ajoute un filtre qui ne laisse que 30 lignes, **then** il
   est ramené en page 1 (« 1–25 sur 30 »).
6. **Given** un lien vers `?page=99`, **when** la liste a 4 pages, **then** la page 4 est affichée.
7. **Given** le joueur classé 87e sur 300, **when** il clique « Voir ma ligne », **then** la page 4 s'ouvre,
   sa ligne est mise en évidence et le rang affiché est « 87 ».
8. **Given** le classement filtré par série « 15/x et mieux » et trié par Matchs décroissant, **then** les
   rangs affichés sont ceux de la saison (non renumérotés) et le bandeau « les rangs restent ceux du
   classement » est visible.
9. **Given** la file de validation filtrée sur le joueur « lea », **when** l'admin coche « Tout cocher » et
   valide, **then** seuls les matchs de la page affichée sont validés, et la file réapparaît avec le même
   filtre.
10. **Given** le journal filtré Type = « Compte », **when** l'admin exporte en CSV, **then** le fichier
    contient toutes les entrées de type Compte (toutes pages) dans l'ordre affiché, nommé `journal-audit-filtre.csv`.
11. **Given** un téléphone, **when** le joueur ouvre « Filtrer et trier » dans Mes matchs, choisit Résultat =
    victoire et Trier par Points décroissant, puis Appliquer, **then** les cartes affichées correspondent et
    le bouton indique « Filtrer et trier (1) ».
12. **Given** JavaScript désactivé, **when** l'utilisateur saisit un filtre et clique « Filtrer », puis un
    en-tête, puis « Suivant », **then** chaque action fonctionne par rechargement de page.
13. **Given** un joueur sur une saison « engagés seulement » où il n'est pas engagé, **when** il ajoute des
    filtres à l'adresse du classement, **then** il ne voit toujours aucune ligne (les droits passent avant les
    filtres).

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Paramètre inconnu, colonne non triable dans `tri`, taille de page hors 25/50/100, page ≤ 0 ou non numérique | Ignoré : valeur par défaut, sans erreur. |
| Valeur de filtre choix qui n'existe plus (étiquette supprimée, saison archivée) | Ignorée ; la puce n'apparaît pas. |
| Filtre texte avec caractères spéciaux (`%`, `_`, `'`) | Traité comme texte littéral (requête paramétrée, jokers échappés). |
| Une ligne change pendant la consultation (match validé entre deux pages) | Acceptable : la page suivante reflète l'état courant ; le départage stable évite les doublons à état constant. |
| Liste vide sans filtre | État vide habituel de l'écran (FR-2024 ne s'applique qu'avec des filtres). |
| Une action (valider, engager, désactiver) vide la page courante | Retour à la page précédente existante, filtres conservés. |
| Très grand volume (10 000 entrées de journal) | Temps de réponse de la page < 1 s sur la base de démonstration (index sur les colonnes triées / filtrées si nécessaire). |

## 7. Hors périmètre

- **Tri multicolonne** (Maj + clic) : non retenu (T-02).
- **Colonnes masquables / réordonnables**, largeurs réglables : non demandé.
- **Préférences mémorisées** (dernier tri ou taille de page retenus d'une visite à l'autre) : l'adresse suffit
  (T-04).
- **Défilement infini** : écarté au profit de la pagination (T-01).
- **Listes courtes** (fiche joueur, Mes saisons, barème, import, profil mental) : inchangées.
- **Recherche globale** dans toute l'application : non demandée.

## 8. Décisions

Proposées par défaut, **validées par le mainteneur le 2026-12-05**.

| ID | Question | Décision proposée | Alternative écartée |
|---|---|---|---|
| T-01 | Pagination ou défilement infini ? | **Pagination numérotée** : position connue, liens partageables, fonctionne sans JavaScript, accessible. | Défilement infini / « Charger plus » : perd la position au retour arrière. |
| T-02 | Tri sur une ou plusieurs colonnes ? | **Une seule**, avec départage stable propre à chaque liste. | Tri multicolonne : peu découvrable, surtout sur téléphone. |
| T-03 | Taille de page | **25 par défaut**, choix 25 / 50 / 100. | Taille fixe ; ou « tout afficher » (revient au problème initial). |
| T-04 | Où garder l'état ? | **Dans l'URL** uniquement. | Préférences en base ou en `localStorage` : plus de complexité, comportement moins prévisible. |
| T-05 | L'export CSV suit-il les filtres ? | **Oui, les filtres et le tri, pas la pagination** ; l'export complet reste disponible. | Toujours tout exporter (oblige à refiltrer dans un tableur). |
| T-06 | Filtrer / trier côté serveur ou navigateur ? | **Serveur** (requêtes Prisma pour les listes en base ; pour le classement, calculé en mémoire, tri et découpage après calcul et contrôle de visibilité). | Navigateur : charge toutes les lignes, lent sur téléphone, contraire au besoin. |
| T-07 | Le tri du classement renumérote-t-il les rangs ? | **Non** : le rang reste celui de la saison (cohérent avec FR-121). | Renuméroter : fausserait la lecture du classement. |
| T-08 | Sélection en lot sur plusieurs pages ? | **Page affichée seulement** (+ « 100 par page » pour les gros lots). | Sélection persistante entre pages : complexe, risque d'actions sur des lignes non vues. |

## 9. Impacts (pour le plan)

- **Code commun** : un module pur de lecture / validation des paramètres de liste (tri, filtres, page, taille ;
  schéma Zod par liste) dans `src/listing/`, testé unitairement ; un composant serveur de tableau (en-têtes
  triables, ligne de filtres, résumé, pagination) et sa variante cartes avec le panneau « Filtrer et trier »,
  dans `src/components/listing/` ; un petit composant client pour l'application automatique des filtres (FR-2002).
- **Services** : les fonctions de liste (`listAccounts`, `auditEntries`, `matchesOfSeason`, `pendingMatches`,
  `enrollmentBoard`, classement) acceptent `{ filtres, tri, skip, take }` et renvoient `{ lignes, total }` ;
  le `take: 200` du journal et les `.slice(0, 60)` des matchs disparaissent.
- **Données** : pas de changement de schéma attendu ; index éventuels (journal par date et type, matchs par
  saison, statut et date) via une migration additive si les mesures le justifient.
- **Écrans** : Classement, Joueurs, Journal, Matchs (admin, trois vues), Mes matchs, Engagements, Saisons
  (admin), exports CSV.
- **Coordination avec la spec 019** : Engagements et Classement gagnent aussi un filtre « Groupe » ; la
  première des deux specs livrée pose le composant, la seconde s'y branche (FR-2074).
- **Tests** : unitaires sur l'analyse des paramètres (valeurs invalides, bornes, plages inversées, échappement)
  et le départage stable ; E2E sur le § 5 (1, 2, 3, 6, 7, 9, 12) avec le jeu `db:seed:volume`.
- **Accessibilité** : `aria-sort`, `nav` « Pagination », `aria-current`, étiquettes des filtres, région
  `aria-live` du résumé, focus après changement de page (constitution VIII).
- **Documentation** : guides admin et joueur (`docs/`), page « Nouveautés » (spec 018) ; version mineure
  suivante.
