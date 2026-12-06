# Spécification fonctionnelle — Règlement du club (compétition, utilisation de l'outil, données personnelles)

**Branche** `025-reglement` (à créer) · **Créée** 2026-12-06 · **Statut** Développée (v1.21.0, PR en relecture) · **Origine** EV-16
(`specs/002-evolutions-club/spec.md`)

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> et, pour les données personnelles, dans `specs/livrees/008-espace-rgpd/spec.md`.

## 1. Besoin

Le club a besoin d'un **règlement** que tous les joueurs (et leurs parents) peuvent lire, et que l'**administrateur
rédige lui-même** dans l'application. Il couvre trois sujets :

1. les **règles de la compétition** : fonctionnement de la Race, saisons, barème, bonus, validation des matchs,
   départage ;
2. les **règles d'utilisation de l'outil** : déclarer ses matchs honnêtement, choisir un pseudo correct, ne saisir
   aucune donnée personnelle, comportement attendu ;
3. l'**information sur les données personnelles** (RGPD) : qui traite les données (le club), lesquelles, pourquoi,
   combien de temps, et comment exercer ses droits.

Aujourd'hui, rien de tout cela n'est affiché aux joueurs. `docs/donnees-et-securite.md` décrit les données, mais
seulement pour les administrateurs, et l'espace « Mes données » (spec 008) donne accès aux données sans expliquer
le traitement.

## 2. Personas concernés

- **Admin** : rédige, met à jour et publie le règlement.
- **Joueur** : le consulte à tout moment depuis un **onglet « Règlement »** de son portail.
- **Parent** : le lit avant ou après la création du compte, y compris sans être connecté.

## 3. User stories

- **US-R1** — En tant qu'admin, je rédige le règlement du club dans un éditeur simple (titres, paragraphes,
  listes, gras), avec un aperçu, et je le publie.
- **US-R2** — En tant qu'admin, je pars d'un **modèle prérempli** (compétition, utilisation, données personnelles)
  que j'adapte à mon club.
- **US-R3** — En tant que joueur, j'ouvre l'onglet **« Règlement »** de mon portail et je lis la version en vigueur.
- **US-R4** — En tant que parent, je lis le règlement depuis la page de connexion, sans compte.
- **US-R5** — En tant que joueur, je suis prévenu quand le règlement a changé depuis ma dernière lecture.

## 4. Exigences fonctionnelles

### 4.1 Rédaction (admin)

| ID | Exigence | Écran |
|---|---|---|
| FR-2500 | Une page **« Règlement »** de l'administration (menu de l'admin, après « Journal ») permet de rédiger le règlement du club. Le club a **un seul règlement**, valable pour toutes les saisons. | Règlement (admin) |
| FR-2501 | L'éditeur accepte une mise en forme simple : titres de deux niveaux, paragraphes, listes à puces et numérotées, gras, italique, liens vers d'autres pages de l'application ou vers des adresses `https://`. Aucune image, aucun code HTML, aucune ressource externe chargée. Un **aperçu** montre le rendu exact avant publication. | Règlement (admin) |
| FR-2502 | Le texte compte au plus **30 000 caractères**. Un rappel permanent indique de n'y mettre **aucune donnée personnelle** (nom, téléphone, adresse e-mail d'une personne) : les coordonnées à afficher sont celles du **club**. | Règlement (admin) |
| FR-2503 | L'admin enregistre un **brouillon** sans le publier, puis le **publie**. Chaque publication crée une **version** numérotée et datée ; les versions précédentes restent consultables par l'admin (lecture seule) et peuvent servir de point de départ à un nouveau brouillon. | Règlement (admin) |
| FR-2504 | À la première ouverture, si aucun règlement n'existe, l'admin peut partir du **modèle fourni** : trois parties (« La compétition », « Utiliser l'application », « Vos données personnelles »), avec des repères à remplacer (`[Nom du club]`, `[adresse e-mail de contact du club]`, `[durée de conservation]`). La partie données personnelles reprend ce que l'application fait réellement : pseudo seulement, aucune photo, aucun cookie de suivi, journal conservé 5 ans, espace « Mes données ». | Règlement (admin) |
| FR-2505 | La publication est **refusée** tant que le texte contient un repère du modèle non remplacé (`[…]`), avec la liste des repères restants. | Règlement (admin) |
| FR-2506 | Le journal (FR-142) trace l'enregistrement du brouillon, la publication (avec le numéro de version) et l'abandon d'un brouillon, sous un nouveau type **« Règlement »**. | Journal |

### 4.2 Consultation (joueurs, parents)

| ID | Exigence | Écran |
|---|---|---|
| FR-2510 | Le portail joueur comporte un **onglet « Règlement »** dans la navigation principale, sur ordinateur comme sur téléphone. Il affiche la dernière version publiée, avec son numéro et sa date (« Version 3 du 12 janvier 2027 »). | Règlement (joueur) |
| FR-2511 | Le règlement publié est aussi lisible **sans être connecté**, à une adresse publique liée depuis la page de connexion (« Lire le règlement du club ») et depuis l'écran du premier mot de passe. | Connexion, Règlement (public) |
| FR-2512 | Quand une nouvelle version est publiée, le joueur voit au prochain accès un **bandeau** « Le règlement du club a été mis à jour » avec un lien vers l'onglet ; le bandeau disparaît une fois l'onglet ouvert. | Accueil |
| FR-2513 | Tant qu'aucun règlement n'est publié, l'onglet affiche « Le club n'a pas encore publié de règlement » ; le lien de la page de connexion est masqué. | Règlement (joueur) |
| FR-2514 | La page « Mes données » (spec 008) renvoie vers la partie « Vos données personnelles » du règlement. | Mes données |
| FR-2515 | Le règlement s'imprime proprement (feuille de style d'impression, sans navigation) pour un affichage au club. | Règlement |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** aucun règlement, **when** l'admin ouvre « Règlement » et choisit le modèle, **then** l'éditeur se
   remplit des trois parties et l'aperçu montre les repères à remplacer.
2. **Given** un brouillon qui contient encore `[Nom du club]`, **when** l'admin publie, **then** la publication
   est refusée et le repère est listé.
3. **Given** une version publiée, **when** AceDuMatin ouvre l'onglet « Règlement », **then** il lit la version
   en vigueur avec son numéro et sa date.
4. **Given** une nouvelle version publiée, **when** AceDuMatin revient sur son accueil, **then** le bandeau de
   mise à jour s'affiche, puis disparaît après lecture.
5. **Given** un visiteur non connecté sur la page de connexion, **when** il clique « Lire le règlement du club »,
   **then** il lit le règlement sans pouvoir accéder à autre chose.
6. **Given** un texte contenant `<script>` ou une image, **then** le rendu n'exécute ni n'affiche rien d'autre que
   du texte mis en forme.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Texte de plus de 30 000 caractères | Refusé avec le nombre de caractères en trop. |
| Lien vers une adresse `http://` ou `javascript:` | Refusé : seules les adresses `https://` et les pages de l'application sont permises. |
| Brouillon en cours quand un autre admin publie | La publication porte sur le brouillon unique ; le journal indique qui a publié. |
| Saison clôturée | Sans effet : le règlement n'est pas attaché à une saison. |
| Règlement vide | Publication refusée (au moins un titre et un paragraphe). |

## 7. Principes de la constitution concernés

- **III** — le règlement ne contient aucune donnée personnelle de joueur ; rappel à la rédaction ; la partie RGPD
  décrit fidèlement les données réellement traitées.
- **IV** — la lecture publique ne donne accès qu'au texte du règlement, à rien d'autre.
- **VI** — le texte saisi est assaini : aucun HTML, aucun script, aucun chargement externe.
- **VIII** — titres hiérarchisés, contraste, lisible à 375 px, imprimable.
- **IX** — un seul règlement, une mise en forme simple, pas d'acceptation obligatoire.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2501** — **Un règlement pour le club**, et non un par saison : les règles changent peu, et le barème de
  chaque saison est déjà consultable. Le texte peut renvoyer à « la saison en cours ».
- **C-2502** — **Pas d'acceptation obligatoire** à la connexion : le règlement est une information (lisible
  avant et après la création du compte). Une acceptation datée, demandée à chaque nouvelle version, pourra
  s'ajouter si le club la juge nécessaire ; elle créerait une donnée de plus par joueur.
- **C-2503** — Le modèle de la partie données personnelles est une **base** : le club, responsable de traitement,
  doit le relire (et le faire relire s'il le souhaite) avant publication.
- **C-2504** — Sur téléphone, la barre de navigation passe de 5 à 6 entrées ; si les libellés ne tiennent pas à
  375 px, « Règlement » s'affiche avec son icône et un libellé court (« Règles »). À valider sur maquette.
  *Réalisé* : « Règles » sur la barre du bas du joueur (le nom accessible reste « Règlement »). La barre du bas
  de l'admin compte déjà six entrées : sur téléphone, sa page « Règlement » s'ouvre depuis « Mon compte » ; sur
  grand écran, elle suit « Journal » dans le menu.

## 9. Hors périmètre

- Signature électronique ou acceptation par les parents.
- Règlement différent selon le groupe ou la catégorie.
- Traduction du règlement.
