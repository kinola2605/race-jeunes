# Spécification fonctionnelle — Points d'investissement à l'entraînement

**Branche** `030-investissement-entrainement` (à créer) · **Créée** 2026-12-19 · **Statut** Brouillon · **Origine**
demande du responsable du 2026-12-19 « Investissement à l'entraînement »

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md` et,
> pour les groupes, dans `specs/livrees/019-groupes-saison/spec.md`.

## 1. Besoin

La Race ne récompense aujourd'hui que les **matchs**. Le club veut aussi valoriser l'**investissement à
l'entraînement** : venir aux cours, s'appliquer, faire des efforts. Un jeune qui joue peu de matchs mais travaille
sérieusement doit pouvoir gagner des points.

C'est l'enseignant (par l'admin) qui apprécie l'investissement, séance par séance, avec une échelle courte. Les
points correspondants sont une **règle de barème** de la saison (principe V).

## 2. Personas concernés

- **Admin / enseignant** : enregistre les séances et l'investissement de chaque joueur présent.
- **Joueur** : voit ses séances, son niveau d'investissement et les points reçus.

## 3. User stories

- **US-I1** — En tant qu'admin, j'enregistre une **séance** (date, groupe facultatif) et, pour chaque joueur, je
  choisis en un clic **Absent**, **Présent**, **Investi** ou **Très investi**.
- **US-I2** — En tant qu'admin, je règle dans le barème les points de chaque niveau et un plafond par saison.
- **US-I3** — En tant que joueur, je vois mes séances et mes points d'investissement, sans voir ceux des autres.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-3000 | L'admin crée une **séance d'entraînement** dans une saison ouverte : date (dans la saison, pas dans le futur) et **groupe** facultatif (spec 019). La grille de la séance liste les joueurs engagés du groupe choisi, ou tous les engagés. | Entraînements (admin) |
| FR-3001 | Pour chaque joueur de la grille, l'admin choisit un niveau parmi **Absent** (défaut), **Présent**, **Investi**, **Très investi**. Un bouton « Tous présents » met tous les absents à « Présent ». La grille s'enregistre en une fois et reste modifiable. | Entraînements (admin) |
| FR-3002 | Le barème comporte une règle **Investissement à l'entraînement**, désactivée par défaut : points pour **Présent**, **Investi** et **Très investi** (0 à 1000 chacun ; par défaut 1, 3, 5) et un **plafond par saison** facultatif (total des points d'investissement d'un joueur). | Barème |
| FR-3003 | Les points d'investissement **s'ajoutent** aux points des matchs et aux bonus. Le classement affiche une colonne **« Entr. »** (points d'investissement) à côté de « Bonus » ; l'export ajoute la colonne `points_entrainement`. | Classement, export |
| FR-3004 | Le joueur voit dans un écran **« Mes entraînements »** (accessible depuis l'accueil) la liste de ses séances avec date, groupe, niveau et points, et son total de la saison. Il ne voit **jamais** le niveau des autres joueurs. | Mes entraînements |
| FR-3005 | Le détail du calcul affiche « Entraînement : *n* séances, *x* pts » et, si le plafond est atteint, « plafonné à *P* pts ». | Classement |
| FR-3006 | Toute création, modification et suppression de séance est tracée au journal (type « Entraînement »). | Journal |
| FR-3007 | Les séances et niveaux du joueur figurent dans « Mes données » (spec 008), et sont supprimés avec son compte. | Mes données |
| FR-3008 | Les séances ne comptent **pas** pour l'objectif de matchs (spec 005) ni pour le bonus d'assiduité. | — |
| FR-3009 | La règle suit le cycle de vie du barème (FR-064 à FR-066). Un barème antérieur se lit « investissement désactivé ». | Barème |
| FR-3010 | Les niveaux sont des **libellés fixes** : aucun commentaire libre n'est saisi sur un joueur. | — |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème avec Présent = 1, Investi = 3, Très investi = 5, **when** l'admin enregistre la séance du
   mardi du groupe « U12 » avec AceDuMatin « Très investi » et LiftDeFeu « Présent », **then** AceDuMatin reçoit 5
   points et LiftDeFeu 1.
2. **Given** un plafond de 60 points par saison, **when** AceDuMatin cumule 64 points d'investissement, **then**
   seuls 60 comptent et le détail l'indique.
3. **Given** AceDuMatin connecté, **when** il ouvre « Mes entraînements », **then** il voit ses séances et ses
   niveaux, et aucune information sur les autres joueurs.
4. **Given** la règle désactivée, **then** les séances sont enregistrées et visibles mais ne rapportent rien, et la
   colonne « Entr. » est masquée.
5. **Given** l'admin corrige LiftDeFeu de « Présent » à « Absent », **then** son point disparaît et la correction
   est au journal.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Deux séances le même jour pour le même groupe | Permis (cours du matin et de l'après-midi). |
| Joueur ajouté au groupe après la séance | Absent de la grille ; l'admin peut l'ajouter en choisissant « tous les engagés ». |
| Joueur qui change de groupe | Ses séances passées restent les siennes. |
| Séance future | Refusée : « Une séance se saisit après avoir eu lieu. » |
| Saison clôturée | Séances en lecture seule ; correction par réouverture exceptionnelle (FR-041). |
| Mode joueur (spec 026) | L'admin voit « Mes entraînements » du joueur en lecture seule. |

## 7. Principes de la constitution concernés

- **III** — l'appréciation est une **donnée sur le joueur** : échelle fixe à quatre niveaux, aucun commentaire libre,
  visible du seul joueur concerné et de l'admin, incluse dans « Mes données ». Pas de note de comportement ni de
  donnée de santé.
- **V** — règle de barème versionnée.
- **VIII** — grille utilisable au clavier et au téléphone (boutons, pas de glisser-déposer).
- **IX** — pas de planning des cours, de feuille d'appel nominative imprimée, ni d'objectifs individuels.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-3001** — Appréciation **par séance** plutôt que par mois : plus juste et plus motivante, la saisie reste
  rapide grâce à « Tous présents ».
- **C-3002** — Échelle à quatre niveaux (Absent, Présent, Investi, Très investi) : assez fine pour distinguer
  l'effort, assez simple pour être saisie au bord du court.
- **C-3003** — Saisie par l'admin seul. Un rôle « enseignant » pourra venir avec EV-01 (saisisseur).
- **C-3004** — Points d'investissement dans une colonne distincte du classement, pour que chacun voie ce qui vient
  des matchs et ce qui vient de l'entraînement.
- **C-3005** — Plafond par saison proposé pour que l'entraînement ne prenne pas le pas sur la compétition.
- **C-3006** — Le niveau des autres joueurs n'est jamais montré, même au sein du groupe, pour éviter les
  comparaisons entre enfants.

## 9. Hors périmètre

- Planning des cours et inscriptions.
- Commentaires ou bilans écrits de l'enseignant.
- Matchs joués à l'entraînement : spec 027.
