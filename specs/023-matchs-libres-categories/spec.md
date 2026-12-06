# Spécification fonctionnelle — Matchs libres, championnats individuels et classement par catégorie

**Branche** `023-matchs-libres-categories` (à créer) · **Créée** 2026-12-06 · **Statut** Brouillon — interprétation à
confirmer · **Origine** EV-14 (`specs/002-evolutions-club/spec.md`)

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`,
> `specs/livrees/006-bonus-tournoi/spec.md` (tournois) et `specs/livrees/019-groupes-saison/spec.md` (groupes).

## 1. Besoin

La demande a été formulée ainsi : « matchs libres / classements individuels catégorie ». Elle est **interprétée**
ici comme suit (à confirmer, voir § 8) :

- Un jeune joue ses matchs dans des **cadres différents** : tournois, **matchs libres** (rencontres homologuées
  organisées hors tournoi), **championnats individuels** disputés par catégorie. L'application ne distingue
  aujourd'hui que « en tournoi » ou non : le club ne peut ni compter, ni filtrer, ni pondérer les matchs selon leur
  cadre.
- Le club veut un **classement par catégorie**. Les groupes de saison (spec 019) le permettent déjà : un groupe
  peut s'appeler « U12 » ou « 13-14 ans ». Il manque de le dire et de le faciliter.

## 2. Personas concernés

- **Joueur** : indique le cadre du match qu'il déclare ; consulte le classement de sa catégorie.
- **Admin** : choisit les cadres proposés et leur poids dans le barème ; organise les catégories ; filtre les
  matchs par cadre.

## 3. User stories

- **US-L1** — En tant que joueur, quand je déclare un match, je choisis son **cadre** : tournoi, match libre,
  championnat individuel, ou autre.
- **US-L2** — En tant qu'admin, je règle dans le barème le **poids** de chaque cadre (par exemple : match libre à
  100 %, championnat individuel à 120 %).
- **US-L3** — En tant que joueur ou admin, je filtre les matchs et je vois les statistiques par cadre.
- **US-L4** — En tant qu'admin, je crée les **catégories** de la saison sous forme de groupes et le classement
  par catégorie s'affiche tout seul.

## 4. Exigences fonctionnelles

### 4.1 Cadre d'un match

| ID | Exigence | Écran |
|---|---|---|
| FR-2300 | Chaque match porte un **cadre** parmi : **Tournoi**, **Match libre**, **Championnat individuel**, **Autre**. Le formulaire propose ces choix sous forme de boutons ; « Autre » est le choix par défaut. | Saisie de match |
| FR-2301 | « Tournoi » remplace la case « Match joué en tournoi » : le nom du tournoi (FR-600) reste demandé et le bonus tournoi (spec 006) inchangé. | Saisie de match |
| FR-2302 | « Championnat individuel » demande un **libellé de championnat** facultatif (2 à 80 caractères, ex. « Championnat départemental 13 ans »), avec rappel de ne saisir aucune donnée personnelle et proposition des libellés déjà utilisés dans la saison. | Saisie de match |
| FR-2303 | Les matchs existants sont repris ainsi : avec un nom de tournoi → « Tournoi » ; sans → « Autre ». Aucun point ne change. | — |
| FR-2304 | Le cadre apparaît dans « Mes matchs », la file de validation, la liste des matchs de l'admin, l'export CSV des matchs (colonne `cadre`) et l'espace « Mes données » (spec 008). Ces listes se **filtrent par cadre** (spec 020). | Listes, export |

### 4.2 Poids d'un cadre dans le barème

| ID | Exigence | Écran |
|---|---|---|
| FR-2310 | Le barème comporte une règle **Poids par cadre** : un pourcentage par cadre (0 à 200 %, 100 % par défaut pour tous). Les points d'un match (victoire comme défaite) sont multipliés par ce poids puis arrondis à l'entier, **avant** le plafond par match. | Barème |
| FR-2311 | Un poids de 0 % fait d'un cadre un cadre « hors Race » : ses matchs restent déclarés et visibles, mais ne rapportent aucun point. Ils comptent pour l'objectif de matchs (spec 005) sauf si l'admin le désactive (case « compte pour l'objectif » par cadre, cochée par défaut). | Barème |
| FR-2312 | La règle suit le cycle de vie du barème : brouillon, impact avant publication, recalcul sur action explicite (FR-064 à FR-066). Le simulateur demande le cadre du match. Un barème antérieur se lit « 100 % partout ». | Barème |

### 4.3 Classement par catégorie

| ID | Exigence | Écran |
|---|---|---|
| FR-2320 | Les catégories sont des **groupes de saison** (spec 019) : aucun nouvel objet. Le formulaire « Nouvelle saison » propose un modèle **« Catégories jeunes »** (U8, U10, U12, U14, U16, U18) que l'admin peut modifier avant de créer la saison. | Nouvelle saison |
| FR-2321 | Le libellé de la rangée de puces du classement est réglable par saison : **« Groupe »** (défaut) ou **« Catégorie »**. Le même mot est repris dans le tableau de bord, les exports et le guide. | Classement, réglages de saison |
| FR-2322 | La catégorie d'un joueur est **choisie par l'admin**, jamais calculée : l'application ne connaît ni l'âge ni la date de naissance (principe III). | Engagements |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème publié avec « Match libre » à 100 % et « Championnat individuel » à 120 %, **when**
   AceDuMatin gagne un championnat individuel qui vaut 50 points au barème, **then** il reçoit 60 points.
2. **Given** « Autre » à 0 %, **when** un match « Autre » est validé, **then** il rapporte 0 point et apparaît
   quand même dans « Mes matchs », avec la mention « hors Race ».
3. **Given** des matchs de la v1.18 avec et sans nom de tournoi, **when** la version est déployée, **then** ils
   sont classés « Tournoi » et « Autre » et aucun total ne change.
4. **Given** une saison réglée sur « Catégorie » avec les groupes U12 et U14, **when** un joueur ouvre le
   classement, **then** il voit la rangée « Catégorie » et le classement de sa catégorie.
5. **Given** la liste des matchs de l'admin, **when** il filtre sur « Match libre », **then** seuls ces matchs
   s'affichent et l'export suit le filtre.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Cadre absent ou inconnu dans la requête | « Autre ». |
| Libellé de championnat vide | Permis : le cadre suffit. |
| Poids modifié en cours de saison | Brouillon puis publication ; les matchs validés gardent leurs points jusqu'au recalcul explicite. |
| Points pondérés non entiers | Arrondi à l'entier le plus proche (0,5 vers le haut). |
| Saison sans groupe | Pas de classement par catégorie ; le réglage « Catégorie » est sans effet visible. |

## 7. Principes de la constitution concernés

- **III** — la catégorie est un libellé choisi par l'admin, jamais déduit d'un âge ; le libellé de championnat
  ne doit contenir aucune donnée personnelle (rappel affiché).
- **V** — poids par cadre versionnés avec le barème.
- **IX** — pas de nouvel objet « catégorie » : réutilisation des groupes.

## 8. Clarifications (à confirmer avec le responsable avant tout développement)

- **C-2301** — Interprétation de « match libre » : rencontre homologuée organisée hors tournoi, et non match
  d'entraînement. Si le club voulait dire « match d'entraînement non compté », le cadre « Autre » à 0 % suffit.
- **C-2302** — Interprétation de « classements individuels catégorie » : **championnats individuels** disputés
  par catégorie (cadre de match) **et** classement de la Race par catégorie (groupes). Le responsable peut ne
  vouloir que l'un des deux : les § 4.1-4.2 et le § 4.3 sont indépendants et livrables séparément.
- **C-2303** — Quatre cadres fixes plutôt qu'une liste libre gérée par l'admin (principe IX) ; à revoir si le
  club en demande d'autres (par équipes, cf. EV-04).
- **C-2304** — Poids par défaut à 100 % : sans réglage, rien ne change pour les clubs existants.

## 9. Hors périmètre

- Matchs par équipes et doubles (EV-04).
- Import des résultats officiels de la fédération.
