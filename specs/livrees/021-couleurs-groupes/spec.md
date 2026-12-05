# Spécification — Couleurs des groupes

**Branche** `feat/021-couleurs-groupes` · **Créée** 2026-12-05 · **Statut** Déployée (v1.17.0, corrigée en v1.17.1, 2026-12-05) — décisions
C-01 à C-06 prises par défaut (préférence d'autonomie du mainteneur), à valider · **Plan** [plan.md](plan.md) · **Origine**
demande du mainteneur : « pouvoir mettre des couleurs sur les noms des groupes »

> Ce document décrit le **quoi** et le **pourquoi**. Il complète la spec des groupes
> ([019-groupes-saison](../019-groupes-saison/spec.md), exigences `FR-19xx`). La constitution reste la règle
> (`.specify/memory/constitution.md`). Les décisions sont listées en § 8.

## 1. Besoin

Les groupes d'une saison (spec 019) portent souvent un **nom de couleur** : c'est le code des niveaux du
mini-tennis (blanc, violet, rouge, orange, vert) que les enfants et les parents connaissent déjà, et beaucoup de
clubs nomment aussi leurs groupes d'entraînement « les Jaunes », « les Bleus ». Aujourd'hui le nom « Orange »
s'affiche en texte neutre, comme « Compétition » : la couleur n'apparaît nulle part.

Le club veut **associer une couleur à chaque groupe** et la voir là où le groupe apparaît : puces du classement,
classement des équipes, accueil du joueur, « Mes saisons », écrans d'administration. Un enfant repère son groupe
d'un coup d'œil, l'affichage du podium à la remise des prix gagne en lisibilité.

## 2. Personas concernés

- **Admin** : choisit la couleur de chaque groupe, à la création de la saison ou plus tard.
- **Joueur** (et parent) : reconnaît son groupe et son équipe à leur couleur.
- **Enseignant** avec un compte admin : projette le classement des équipes en couleurs.

## 3. User stories

- **US-C1** — En tant qu'admin, je choisis la couleur d'un groupe dans une palette, et je peux la changer ou la
  retirer tant que la saison n'est pas clôturée.
- **US-C2** — En tant qu'admin, quand je crée un groupe « Orange », il prend la couleur orange sans que j'aie à la
  choisir ; un groupe au nom sans couleur prend une couleur encore libre de la saison.
- **US-C3** — En tant qu'admin, en reprenant les groupes d'une saison existante, je reprends aussi leurs couleurs.
- **US-C4** — En tant que joueur ou parent, je vois le nom de mon groupe et de mon équipe sur une pastille de sa
  couleur, partout où il apparaît.

## 4. Exigences fonctionnelles

### 4.1 Palette et choix de la couleur

| ID | Exigence | Écran |
|---|---|---|
| FR-2100 | La couleur d'un groupe se choisit dans une **palette fermée de 11 couleurs**, dans cet ordre : Jaune, Orange, Rouge, Rose, Violet, Bleu, Turquoise, Vert, Marron, Noir, Blanc (voir C-01 ; le blanc vient en dernier car il ressemble à « sans couleur »). Chaque couleur a un fond et une encre de texte qui garantissent un contraste **≥ 4,5:1** et un fond visible dans les **deux thèmes** (clair et sombre). Un groupe peut aussi être **« Sans couleur »** : il s'affiche alors comme en v1.16. Deux groupes d'une saison **peuvent** avoir la même couleur (C-04). | — |
| FR-2101 | Sur la page d'une saison, la carte **« Groupes »** montre chaque groupe sur sa pastille de couleur et permet de **choisir sa couleur en cliquant sur une pastille de couleur** (une pastille par couleur de la palette, plus « Sans couleur ») : le choix est enregistré dès le clic (v1.17.1, retour du mainteneur : « je vois des noms, alors que j'avais demandé de choisir des couleurs »). Le formulaire « Nouveau groupe » comporte les mêmes pastilles, avec **« Automatique »** (pastille « A ») sélectionnée par défaut. | Saison (admin) |
| FR-2102 | **Couleur automatique** (C-02) : un nouveau groupe dont le nom contient un nom de couleur de la palette (« Orange », « les Verts », « Groupe bleu », casse et accents ignorés, y compris au pluriel et au féminin) prend cette couleur ; sinon, il prend la **première couleur de la palette encore inutilisée** dans la saison ; si toutes sont prises, la première de la palette. Le choix explicite de l'admin l'emporte toujours. | Saison (admin), Nouvelle saison |
| FR-2103 | Dans le formulaire **« Nouvelle saison »**, chaque ligne de la section « Groupes » (FR-1904) a son choix de couleur (« Automatique » par défaut, appliqué ligne après ligne selon FR-2102). Le pré-remplissage depuis une saison existante (FR-1905) **reprend les couleurs** de ses groupes. | Nouvelle saison |
| FR-2104 | Les couleurs se modifient tant que la saison est **en brouillon ou ouverte** (règle FR-1903, vérifiée côté serveur) ; en saison clôturée ou archivée, elles s'affichent en lecture seule. Le serveur **refuse toute valeur hors palette**. | — |
| FR-2105 | Le **journal d'audit** trace, sous le type « Groupe », la création d'un groupe avec sa couleur, et chaque changement de couleur (« Couleur du groupe modifiée » : groupe, avant → après). | Journal |

### 4.2 Affichage

| ID | Exigence | Écran |
|---|---|---|
| FR-2110 | Partout où le nom d'un groupe s'affiche à l'écran, il apparaît sur une **pastille** de la couleur du groupe (fond de la couleur, texte en encre contrastée, liseré pour rester visible sur un fond de même teinte). Les puces de sélection du classement (FR-1920) affichent une **pastille ronde** de la couleur devant le nom, la puce sélectionnée gardant son style actuel. | Tous |
| FR-2111 | Écrans concernés : puces « Groupe » du classement, pastille du groupe de chaque joueur au classement **« Général »**, et détail du calcul ; **classement des équipes** (FR-1941, nom de chaque équipe) ; accueil du joueur (groupe et équipe) ; « Mes saisons » ; Engagements (colonne groupe et filtres) ; fiche joueur, onglet Saisons ; carte Groupes de la saison. Les listes déroulantes natives (choix d'un groupe dans un formulaire) restent en texte. | Tous |
| FR-2112 | **Accessibilité** : la couleur n'est jamais le seul porteur d'information — le **nom du groupe est toujours écrit** sur la pastille ; la pastille ronde des puces est décorative (masquée aux lecteurs d'écran). Le choix de couleur est un groupe de boutons radio étiqueté, utilisable au clavier (flèches), chaque pastille portant le nom de sa couleur pour les lecteurs d'écran et au survol. | Tous |
| FR-2113 | Les couleurs des groupes sont **indépendantes des couleurs du site** (spec 004) : changer la charte du club ne change pas les couleurs des groupes. | — |
| FR-2114 | L'**export CSV** (FR-1932, FR-1943) et l'**espace RGPD** (FR-1934) sont inchangés : la couleur n'est ni une donnée personnelle ni utile dans un tableur (C-05). | — |
| FR-2115 | **Accès au classement par groupe** (v1.17.1, retour du mainteneur : « je ne trouve pas l'endroit pour consulter le classement par groupe ») : le menu de l'admin comporte **« Classement »** ; sur la carte Groupes, chaque pastille de groupe mène au classement de ce groupe, et un lien « Voir le classement par groupe » ouvre le classement de la saison. | Menu, Saison (admin) |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** une saison ouverte sans groupe, **when** l'admin ajoute « Orange » puis « Compétition » en laissant
   « Automatique », **then** Orange est orange, Compétition prend la première couleur libre de la palette (Jaune),
   et le journal trace deux créations avec leur couleur.
2. **Given** le groupe Compétition (Jaune), **when** l'admin choisit « Violet » et enregistre, **then** la pastille
   devient violette partout, le journal trace « Couleur du groupe modifiée : Compétition, Jaune → Violet ».
3. **Given** le joueur B du groupe Orange, **when** il ouvre le classement, **then** la puce Orange porte une
   pastille orange, et son accueil affiche « groupe Orange » sur une pastille orange.
4. **Given** une saison 2026 avec Orange (orange), Vert (vert), Compétition (violet), **when** l'admin crée 2027
   en reprenant ses groupes, **then** les trois groupes de 2027 ont les mêmes couleurs, modifiables avant de valider.
5. **Given** une saison clôturée, **then** la carte Groupes n'offre aucun choix de couleur, et une requête directe
   de changement de couleur est refusée par le serveur.
6. **Given** une requête qui envoie la couleur « #ff0000 » ou « fuchsia », **then** elle est refusée et rien n'est
   modifié.
7. **Given** une saison créée avant cette version avec les groupes « Jaune », « Bleu » et « Compétition », **then**
   après la mise à jour Jaune est jaune, Bleu est bleu, et Compétition reçoit une couleur de la palette.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Nom contenant deux couleurs (« Rouge et noir ») | La première couleur citée dans le nom (« Rouge »). |
| Nom proche d'une couleur sans la contenir comme mot (« Orangeraie », « Bleuet ») | Pas de correspondance : première couleur libre. |
| Plus de 11 groupes en « Automatique » | Les couleurs reprennent depuis le début de la palette (doublons permis, C-04). |
| Groupe renommé « Vert » alors qu'il est Bleu | La couleur ne change pas : l'automatique ne joue qu'à la création (C-03). |
| Groupe « Sans couleur » | Pastille neutre (texte et liseré du thème), comme le rendu actuel. |
| Thème clair et pastille Blanc, thème sombre et pastille Noir | Le liseré garde la pastille visible sur le fond. |

## 7. Hors périmètre

- **Couleur libre** (sélecteur RVB, code hexadécimal) : non retenu (C-01) ; la palette garantit le contraste.
- **Couleur portée par l'étiquette** d'un joueur (FR-020) : non demandé.
- **Couleur dans l'export CSV et le PDF** : non retenu (C-05).
- **Recolorer les lignes entières** du classement d'un groupe : la pastille suffit et garde la lisibilité du
  classement.

## 8. Décisions

Prises par défaut le 2026-12-05 (préférence du mainteneur : avancer sans question bloquante), **à valider**.

| ID | Question | Décision | Alternative écartée |
|---|---|---|---|
| C-01 | Couleur libre ou palette ? | **Palette fermée de 11 couleurs**, calée sur les couleurs du mini-tennis (blanc, violet, rouge, orange, vert) complétées des couleurs courantes de groupes. Contraste garanti dans les deux thèmes, valeur contrôlée côté serveur (comme les avatars, spec 007). | Sélecteur RVB libre : contraste non garanti, rendu imprévisible d'un thème à l'autre. |
| C-02 | Couleur par défaut d'un nouveau groupe ? | **Automatique** : déduite du nom si le nom est une couleur, sinon première couleur libre. La fonctionnalité se voit sans effort pour l'admin. | « Sans couleur » par défaut : la plupart des groupes resteraient gris. |
| C-03 | Renommer un groupe change-t-il sa couleur ? | **Non** : la couleur est un choix de l'admin, l'automatique ne joue qu'à la création. | Recalculer à chaque renommage : écraserait un choix explicite. |
| C-04 | Deux groupes peuvent-ils avoir la même couleur ? | **Oui** : l'automatique évite les doublons tant que la palette le permet, mais un club peut vouloir deux groupes verts (« Vert 1 », « Vert 2 »). | Couleur unique par saison : bloquant au-delà de 11 groupes (20 permis). |
| C-05 | Couleur dans l'export et l'espace RGPD ? | **Non** : sans intérêt dans un tableur, et ce n'est pas une donnée personnelle. | Colonne « Couleur » dans le CSV. |
| C-06 | Groupes existants (saisons créées en v1.16) ? | **Révisée en v1.17.1** : ils reçoivent leur couleur automatique (celle du nom, sinon une couleur selon leur position), par la migration `20261205230000_group_color_backfill`. La v1.17.0 les laissait « Sans couleur » : le mainteneur n'a vu aucune couleur sur ses groupes « Jaune », « Bleu », « Rouge ». | Laisser « Sans couleur » (choix initial, écarté à l'usage). |

## 9. Impacts (pour le plan)

- **Données** : colonne facultative `color` sur `SeasonGroup` (clé de palette, `NULL` = sans couleur). Migration
  additive, sans reprise de données.
- **Bibliothèque** `src/groups` : palette, validation, correspondance nom → couleur, couleur automatique (pur,
  testé).
- **Design** : tokens `color.group.*` (fond + encre) dans `design/tokens.json`, variables CSS générées, composant
  de pastille réutilisable.
- **Écrans** : carte Groupes, Nouvelle saison, Classement (puces, équipes, détail), Accueil, Mes saisons,
  Engagements, Fiche joueur.
- **Tests** : unitaires (palette, contraste dans les deux thèmes, automatique, validation), service (saison
  clôturée, valeur hors palette), E2E (création avec couleur automatique, changement, affichage au classement).
- **Démo** : `db:seed` et `db:seed:volume` colorent leurs groupes.
- **Documentation** : guide admin (`docs/`), page « Nouveautés », CHANGELOG ; version mineure suivante.
