# Spécification fonctionnelle — Bonus victoire en rencontre par équipes

**Branche** `029-rencontres-par-equipes` (à créer) · **Créée** 2026-12-19 · **Statut** Brouillon · **Origine** EV-04
(`specs/002-evolutions-club/spec.md`, « matchs par équipes »), demande du responsable du 2026-12-19 « Victoire match
par équipe »

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md` et,
> pour les groupes et le classement des équipes de la saison, dans `specs/livrees/019-groupes-saison/spec.md`.

## 1. Besoin

Les jeunes du club jouent des **rencontres par équipes** contre d'autres clubs (championnats jeunes, interclubs) :
une rencontre réunit plusieurs matchs (simples, parfois un double) et c'est l'**équipe** qui gagne ou perd. Le club
veut **récompenser chaque joueur de l'équipe** quand la rencontre est gagnée, y compris celui qui a perdu son
propre match : c'est l'esprit d'équipe.

Les matchs individuels joués pendant la rencontre se déclarent déjà comme aujourd'hui. Il manque la **rencontre**
elle-même et son résultat.

**Vocabulaire.** Pour ne pas confondre avec les **équipes de saison** (les groupes de la spec 019, classés par total
de points), cette spec parle de **rencontre par équipes** et d'**équipe du club** engagée dans une compétition.

## 2. Personas concernés

- **Admin** (ou capitaine, par l'admin) : enregistre la rencontre, son résultat et les joueurs alignés.
- **Joueur** : voit ses rencontres et le bonus reçu.

## 3. User stories

- **US-Q1** — En tant qu'admin, j'enregistre une rencontre : date, compétition, club adverse, résultat (victoire,
  nul, défaite), score de la rencontre (« 3-1 ») et les joueurs du club alignés.
- **US-Q2** — En tant qu'admin, je règle dans le barème les points donnés à chaque joueur aligné pour une victoire,
  un nul et une simple participation.
- **US-Q3** — En tant que joueur, je vois mes rencontres dans « Mes matchs » et le bonus dans le détail de mes points.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2900 | L'admin crée une **rencontre par équipes** dans une saison ouverte : date (dans la saison), nom de la compétition (2 à 80 caractères, noms déjà utilisés proposés), club adverse (2 à 80 caractères, sans donnée personnelle), résultat **Victoire / Nul / Défaite**, score facultatif (« 3-1 ») et **joueurs alignés** (1 à 12 joueurs engagés dans la saison). | Rencontres (admin) |
| FR-2901 | Seul l'**admin** saisit une rencontre ; elle est **validée** dès l'enregistrement. Les joueurs ne déclarent pas de rencontre. | — |
| FR-2902 | Le barème comporte une règle **Bonus rencontre par équipes**, désactivée par défaut : *G* points par joueur aligné pour une **victoire**, *N* pour un **nul**, *P* pour une **participation** quelle que soit l'issue (0 à 1000 chacun ; *P* s'ajoute à *G* ou *N*). | Barème |
| FR-2903 | Le bonus est le même pour chaque joueur aligné, qu'il ait gagné ou perdu son propre match. Les matchs individuels de la rencontre restent déclarés et comptés comme aujourd'hui, sans lien obligatoire avec la rencontre. | — |
| FR-2904 | Le bonus **s'ajoute** aux points des matchs et aux autres bonus, hors plafond par match. Il figure dans la colonne « Bonus » du classement ; l'export ajoute la colonne `bonus_equipe`. | Classement, export |
| FR-2905 | Le détail du calcul liste chaque rencontre : « Rencontre *compétition* contre *club* — Victoire 3-1 : +*G* pts ». « Mes matchs » affiche les rencontres du joueur dans une section « Rencontres par équipes ». | Classement, Mes matchs |
| FR-2906 | L'admin modifie ou supprime une rencontre tant que la saison est ouverte ; chaque création, modification et suppression est tracée au journal. Le bonus suit au prochain affichage, comme pour un match annulé. | Rencontres (admin), journal |
| FR-2907 | Une rencontre ne compte **pas** pour l'objectif de matchs (spec 005) ni pour le bonus d'assiduité : ce sont les matchs individuels qui comptent. | — |
| FR-2908 | La règle suit le cycle de vie du barème (FR-064 à FR-066). Un barème antérieur se lit « bonus rencontre désactivé ». | Barème |
| FR-2909 | Les rencontres figurent dans « Mes données » (spec 008) et dans l'export de la saison. | Mes données, export |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème avec *G* = 20, *N* = 10, *P* = 5, **when** l'admin enregistre une victoire 3-1 avec
   AceDuMatin, LiftDeFeu, Revers2 et SlicePro alignés, **then** chacun reçoit 25 points de bonus.
2. **Given** le même barème et une défaite, **then** chacun reçoit 5 points.
3. **Given** LiftDeFeu a perdu son simple dans une rencontre gagnée, **then** il reçoit quand même le bonus de
   victoire.
4. **Given** l'admin retire SlicePro de la rencontre, **then** son bonus disparaît et la modification est au journal.
5. **Given** la règle désactivée, **then** les rencontres sont visibles mais ne rapportent rien.
6. **Given** un joueur, **then** il ne voit aucun bouton pour déclarer une rencontre.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Joueur aligné non engagé dans la saison | Refusé : seuls les engagés peuvent être alignés. |
| Même joueur deux fois dans la rencontre | Refusé. |
| Date hors de la saison | Refusée, comme pour un match. |
| Saison clôturée | Rencontres en lecture seule ; correction par réouverture exceptionnelle (FR-041). |
| Joueur désactivé ou supprimé | Mêmes règles que pour ses matchs : ses rencontres passées restent, sous son pseudo. |
| Rencontre « par forfait » de l'adversaire | Enregistrée comme une victoire, sans score obligatoire. |

## 7. Principes de la constitution concernés

- **III** — le club adverse et la compétition sont des libellés, sans nom de personne ; rappel affiché à la saisie.
- **IV / VI** — saisie réservée à l'admin, contrôles côté serveur.
- **V** — règle de barème versionnée.
- **IX** — pas de gestion de calendrier, de poules ni de feuilles de match.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2901** — « Victoire match par équipe » est compris comme un **bonus collectif** pour chaque joueur aligné dans
  une rencontre gagnée contre un autre club, et non comme un lien avec les équipes de saison (spec 019).
- **C-2902** — Saisie par l'admin seul : le résultat d'une rencontre est officiel et connu du club ; pas de
  déclaration par les joueurs. Un rôle « capitaine » pourra venir avec EV-01 (saisisseur).
- **C-2903** — Bonus de participation *P* proposé pour encourager à répondre présent ; 0 par défaut si le club ne
  le veut pas.
- **C-2904** — Pas de lien obligatoire entre la rencontre et les matchs individuels : moins de saisie, et un match
  individuel compte déjà par lui-même.
- **C-2905** — Les doubles restent hors périmètre (EV-04) : le bonus de rencontre récompense aussi les joueurs qui
  n'ont joué qu'un double.

## 9. Hors périmètre

- Saisie des matchs de double et points individuels de double.
- Calendrier des rencontres, convocations, composition d'équipe à l'avance.
- Classement des équipes du club dans leur championnat.
