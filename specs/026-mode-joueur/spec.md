# Spécification fonctionnelle — Mode joueur depuis l'administration (voir l'application comme un joueur)

**Branche** `claude/026-mode-joueur` · **Créée** 2026-12-07 · **Statut** En développement · **Version visée** 1.21.0

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`.

## 1. Besoin

Pour **voir ce que voit un joueur** (répondre à une question, vérifier un classement, un objectif, un bandeau) ou
pour **faire une démonstration** au club, l'administrateur doit aujourd'hui se déconnecter, connaître le mot de
passe du joueur, se reconnecter, puis refaire l'inverse. C'est long, et l'admin ne doit pas connaître les mots de
passe des joueurs.

L'admin veut, depuis la **fiche d'un joueur**, passer en **mode joueur** d'un clic : il voit l'application
exactement comme ce joueur, puis revient à l'administration d'un clic, sans jamais se déconnecter.

## 2. Personas concernés

- **Admin** : ouvre le mode joueur, navigue, revient à l'administration.
- **Joueur** : n'est pas concerné directement ; ses données ne sont pas modifiées par l'admin en mode joueur.

## 3. User stories

- **US-J1** — En tant qu'admin, sur la fiche d'un joueur, je clique « Voir en mode joueur » et j'arrive sur
  l'accueil du joueur, tel qu'il le voit.
- **US-J2** — En tant qu'admin en mode joueur, je navigue dans tout le portail joueur (accueil, classement,
  matchs, saisons, règlement, compte) avec les données du joueur.
- **US-J3** — En tant qu'admin en mode joueur, un bandeau permanent me rappelle que je regarde en tant que ce
  joueur et me permet de revenir à l'administration d'un clic, sur la fiche du joueur.
- **US-J4** — En tant que club, je suis sûr que le mode joueur ne modifie rien au nom du joueur et qu'il est
  tracé au journal.

## 4. Exigences fonctionnelles

### 4.1 Entrer et sortir

| ID | Exigence | Écran |
|---|---|---|
| FR-2600 | La fiche d'un joueur (admin) comporte un bouton **« Voir en mode joueur »**, visible sur tous les onglets de la fiche. | Fiche joueur (admin) |
| FR-2601 | Le bouton n'est proposé que pour un compte **joueur actif**. Un compte désactivé ne peut pas être ouvert en mode joueur (le bouton est absent, et la demande est refusée côté serveur). Un compte admin ne peut jamais être ouvert en mode joueur. | Fiche joueur (admin) |
| FR-2602 | Le mode joueur s'ouvre **sans déconnexion** et **sans mot de passe** : la session de l'admin reste la même. L'admin arrive sur l'**accueil du joueur**. | Accueil (joueur) |
| FR-2603 | Pendant le mode joueur, un **bandeau** reste affiché en haut de chaque page : « Mode joueur : vous voyez l'application comme **Pseudo**. Rien n'est enregistré en son nom. » avec un bouton **« Revenir à l'administration »**. | Toutes les pages |
| FR-2604 | « Revenir à l'administration » met fin au mode joueur et ramène l'admin sur la **fiche du joueur**. | Fiche joueur (admin) |
| FR-2605 | Le mode joueur prend fin aussi quand la session de l'admin se termine (déconnexion, expiration), ou si le compte du joueur est désactivé ou supprimé entre-temps : l'admin retrouve alors l'administration à la page suivante. | — |

### 4.2 Ce que voit l'admin

| ID | Exigence | Écran |
|---|---|---|
| FR-2610 | En mode joueur, toutes les pages du portail affichent **les données du joueur** et la **navigation du joueur** (pas celle de l'admin), avec son pseudo et son avatar. | Toutes les pages joueur |
| FR-2611 | Les pages de l'administration sont **inaccessibles** pendant le mode joueur (page « Accès refusé », qui propose de revenir à l'administration). | Accès refusé |
| FR-2612 | Un joueur dont le mot de passe temporaire n'a pas encore été changé est montré **comme s'il l'avait changé** : l'admin voit le portail, pas l'écran du premier mot de passe. | Accueil (joueur) |

### 4.3 Lecture seule

| ID | Exigence | Écran |
|---|---|---|
| FR-2620 | Le mode joueur est un **aperçu en lecture seule** : déclarer un match, confirmer ou contester un match, changer d'avatar, changer de mot de passe sont **refusés** avec le message « Mode joueur : cette action est désactivée. Revenez à l'administration pour agir. ». Les formulaires restent visibles, pour la démonstration. | Matchs, Accueil, Compte |
| FR-2621 | Consulter une page ne modifie rien chez le joueur : en particulier, ouvrir l'onglet « Règlement » ne marque **pas** le règlement comme lu par le joueur (son bandeau « mis à jour » reste affiché pour lui). | Règlement (joueur) |
| FR-2622 | Le téléchargement « Mes données » (spec 008) est **refusé** en mode joueur : c'est un droit du joueur, pas un outil de l'admin (l'admin dispose déjà de l'export RGPD depuis l'onglet « Compte » de la fiche). | Compte |
| FR-2623 | Le choix du thème clair / sombre reste possible : c'est une préférence de l'appareil de l'admin, pas une donnée du joueur. | Compte |

### 4.4 Traçabilité

| ID | Exigence | Écran |
|---|---|---|
| FR-2630 | Le journal (FR-142) trace l'**entrée** et la **sortie** du mode joueur (admin, joueur concerné, date), sous un nouveau type **« Mode joueur »**, filtrable comme les autres. | Journal |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** la fiche du joueur actif AceDuMatin, **when** l'admin clique « Voir en mode joueur », **then** il
   arrive sur l'accueil d'AceDuMatin, voit la navigation joueur et le bandeau « Mode joueur ».
2. **Given** le mode joueur, **when** l'admin ouvre `/admin`, **then** l'accès est refusé.
3. **Given** le mode joueur, **when** l'admin déclare un match, **then** la déclaration est refusée avec le
   message du mode joueur, et aucun match n'est créé.
4. **Given** le mode joueur, **when** l'admin clique « Revenir à l'administration », **then** il retrouve la
   fiche d'AceDuMatin, sans bandeau, sans s'être reconnecté.
5. **Given** une entrée puis une sortie, **when** l'admin ouvre le journal, **then** deux entrées « Mode joueur »
   mentionnent AceDuMatin.
6. **Given** un compte désactivé, **then** la fiche ne propose pas le mode joueur.
7. **Given** un joueur dont le règlement a une version non lue, **when** l'admin ouvre l'onglet « Règlement » en
   mode joueur, **then** le joueur voit encore le bandeau de mise à jour à sa prochaine connexion.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Joueur désactivé pendant que l'admin le regarde | Le mode joueur s'arrête à la page suivante ; l'admin retrouve l'administration. |
| L'admin se déconnecte en mode joueur | La session est fermée ; à la reconnexion, l'admin est en administration (pas de mode joueur résiduel). |
| L'admin a plusieurs appareils | Le mode joueur ne vaut que pour l'appareil (la session) où il a été ouvert. |
| Demande d'entrée sans être admin, ou sur un admin | Refusée côté serveur. |
| Le joueur lui-même est connecté au même moment | Aucun effet : ses sessions sont indépendantes. |
| Mode joueur ouvert sur un autre joueur alors qu'un premier est en cours | Impossible : la fiche (admin) n'est pas accessible en mode joueur ; il faut d'abord revenir. |

## 7. Principes de la constitution concernés

- **III** — aucune donnée personnelle nouvelle ; l'admin voit ce qu'il pouvait déjà voir ; aucun mot de passe
  n'est connu ni transmis ; le téléchargement « Mes données » reste au seul joueur.
- **IV** — l'aperçu respecte les droits du joueur : rien de plus que ce que le joueur voit.
- **VI** — contrôle côté serveur à chaque requête (rôle de la session, compte actif, lecture seule) ; journalisé.
- **IX** — un bouton pour entrer, un bouton pour sortir.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2601** — **Lecture seule** plutôt qu'« agir au nom du joueur » : une démonstration n'a pas besoin
  d'enregistrer, et une action faite par l'admin au nom d'un joueur (déclaration, confirmation d'un match)
  fausserait la confiance dans le classement. Pour agir, l'admin a déjà ses propres écrans (saisie d'un match
  pour un joueur, validation…).
- **C-2602** — **Pas de durée limite** propre : le mode joueur dure tant que la session de l'admin, ou jusqu'au
  retour à l'administration. Le bandeau permanent évite l'oubli.
- **C-2603** — Pas de « joueur de démonstration » dédié : l'admin choisit un vrai joueur (ou un joueur du jeu de
  données de démonstration).

## 9. Hors périmètre

- Agir au nom du joueur (déclarer, confirmer un match à sa place).
- Voir l'application comme un **parent non connecté** (la page publique du règlement est déjà accessible).
- Mode joueur pour un autre admin.
