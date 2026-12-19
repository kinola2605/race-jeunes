# Spécification fonctionnelle — Classement par catégorie (matchs libres mis de côté)

**Branche** `feat/023-classement-categories` · **Créée** 2026-12-06 · **Statut** Déployée (v1.23.0) — périmètre
réduit au classement par catégorie ; matchs libres repris dans la spec 027 · **Origine** EV-14
(`specs/002-evolutions-club/spec.md`)

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> et, pour les groupes, dans `specs/livrees/019-groupes-saison/spec.md`.

## 1. Besoin

La demande a été formulée ainsi : « matchs libres / classements individuels catégorie ».

- **Matchs libres : mis de côté** à la demande du responsable (2026-12-06). La proposition rédigée (cadre de
  chaque match et poids par cadre dans le barème) est conservée en **annexe A**, pour la reprendre plus tard.
- **Classements individuels par catégorie : retenu.** Le club veut un classement de la Race **par catégorie**
  (U12, U14…). Les groupes de saison (spec 019) le permettent déjà : un groupe peut s'appeler « U12 ». Il manque
  de le présenter comme une catégorie et de faciliter la création des catégories.

## 2. Personas concernés

- **Admin** : crée les catégories de la saison et y place les joueurs.
- **Joueur** : consulte le classement de sa catégorie.

## 3. User stories

- **US-L4** — En tant qu'admin, je crée les **catégories** de la saison en partant d'un modèle, et le classement
  par catégorie s'affiche tout seul.
- **US-L5** — En tant que joueur, j'ouvre le classement et je vois d'abord celui de **ma catégorie**, sous ce nom.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2320 | Les catégories sont des **groupes de saison** (spec 019) : aucun nouvel objet. Le formulaire « Nouvelle saison » propose un modèle **« Catégories jeunes »** (U8, U10, U12, U14, U16, U18) que l'admin peut modifier avant de créer la saison. | Nouvelle saison |
| FR-2321 | Le libellé de la rangée de puces du classement est réglable par saison : **« Groupe »** (défaut) ou **« Catégorie »**. Le même mot est repris dans le tableau de bord du joueur, l'écran Engagements, les exports et le guide. | Classement, page de la saison |
| FR-2322 | La catégorie d'un joueur est **choisie par l'admin**, jamais calculée : l'application ne connaît ni l'âge ni la date de naissance (principe III). | Engagements |
| FR-2323 | Le changement de libellé est tracé au journal (type « Groupe ») et n'est possible que pour une saison en brouillon ou ouverte (FR-1903). | Journal |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** le formulaire « Nouvelle saison », **when** l'admin choisit le modèle « Catégories jeunes »,
   **then** les groupes U8 à U18 sont préremplis et modifiables avant la création.
2. **Given** une saison réglée sur « Catégorie » avec les groupes U12 et U14, **when** un joueur de U12 ouvre le
   classement, **then** il voit la rangée « Catégorie » et le classement U12 en premier.
3. **Given** la même saison, **then** l'accueil du joueur indique « 3e de la catégorie U12 » au lieu de « 3e du
   groupe U12 », et l'export du classement a une colonne « Catégorie ».
4. **Given** une saison réglée sur « Groupe », **then** rien ne change par rapport à aujourd'hui.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Saison sans groupe | Pas de classement par catégorie ; le réglage « Catégorie » est sans effet visible. |
| Joueur sans catégorie | Il figure dans « Sans catégorie », comme « Sans groupe » aujourd'hui (FR-1910). |
| Joueur qui change de catégorie en cours de saison | Permis ; ses points restent les siens (FR-1915). |
| Modèle choisi sur une saison qui a déjà des groupes | Les catégories du modèle s'ajoutent aux groupes existants, sans doublon de nom. |

## 7. Principes de la constitution concernés

- **III** — la catégorie est un libellé choisi par l'admin, jamais déduit d'un âge.
- **IX** — pas de nouvel objet « catégorie » : réutilisation des groupes.

## 8. Clarifications (à confirmer avec le responsable)

- **C-2302** — « Classements individuels catégorie » est compris comme un **classement de la Race par
  catégorie**. Si le club pensait aux **championnats individuels** (une compétition fédérale disputée par
  catégorie), cela relève du « cadre du match », mis de côté avec les matchs libres (annexe A).
- **C-2305** — Liste du modèle : U8, U10, U12, U14, U16, U18. Le club peut la modifier à la création de chaque
  saison.

## 9. Hors périmètre

- Matchs libres et cadre des matchs : mis de côté (annexe A).
- Matchs par équipes et doubles (EV-04).

---

## Annexe A — Matchs libres et cadre des matchs (mis de côté le 2026-12-06)

> **Reprise le 2026-12-19 dans la spec 027** (`specs/livrees/027-matchs-entrainement/spec.md`), qui la remplace.
>
> Partie **non retenue pour le moment**, à la demande du responsable. Elle est conservée telle qu'elle a été
> rédigée, pour la reprendre plus tard. Les identifiants FR-2300 à FR-2312 sont réservés.

**Idée.** Chaque match porte un **cadre** : Tournoi, Match libre (rencontre homologuée organisée hors tournoi),
Championnat individuel, Autre. Le barème donne un **poids** à chaque cadre.

| ID | Exigence (proposition) |
|---|---|
| FR-2300 | Chaque match porte un cadre parmi Tournoi, Match libre, Championnat individuel, Autre (« Autre » par défaut). |
| FR-2301 | « Tournoi » remplace la case « Match joué en tournoi » ; nom du tournoi et bonus tournoi (spec 006) inchangés. |
| FR-2302 | « Championnat individuel » demande un libellé facultatif (2 à 80 caractères), sans donnée personnelle. |
| FR-2303 | Reprise des matchs existants : avec un nom de tournoi → « Tournoi » ; sans → « Autre ». Aucun point ne change. |
| FR-2304 | Le cadre apparaît dans les listes de matchs, l'export et « Mes données », et se filtre (spec 020). |
| FR-2310 | Règle de barème **Poids par cadre** : 0 à 200 % (100 % par défaut), appliqué avant le plafond par match. |
| FR-2311 | Un poids de 0 % rend un cadre « hors Race » ; une case par cadre dit s'il compte pour l'objectif de matchs. |
| FR-2312 | Cycle de vie du barème : brouillon, impact, recalcul explicite ; un barème antérieur se lit « 100 % partout ». |

**Questions à reprendre** : définition exacte d'un « match libre » pour le club (homologué ou entraînement) ;
cadres fixes ou liste gérée par l'admin ; faut-il vraiment pondérer les points, ou seulement filtrer et compter.
