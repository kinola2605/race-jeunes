# Spécification fonctionnelle — Bonus titre de tournoi

**Branche** `022-bonus-titre-tournoi` · **Créée** 2026-12-06 · **Statut** Développée (v1.22.0), en attente de mise en production — reprise le 2026-12-19 (« Bonus tournoi gagné ») · **Origine** EV-13
(`specs/002-evolutions-club/spec.md`)

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> et, pour les tournois, dans `specs/livrees/006-bonus-tournoi/spec.md`.

## 1. Besoin

Le club veut **récompenser le joueur qui remporte un tournoi**, pas seulement celui qui y enchaîne les victoires.

Aujourd'hui un match peut porter un nom de tournoi (spec 006) et le bonus tournoi récompense le nombre de
victoires dans un même tournoi. Mais l'application ne sait pas **quel match est la finale** : un joueur qui gagne
un tournoi en trois tours et un joueur qui gagne trois tours puis perd en finale reçoivent le même bonus.

Le bonus titre est une **règle de barème** de la saison (principe V) : il se paramètre, se simule, se publie et se
recalcule avec le barème, comme le bonus tournoi.

## 2. Personas concernés

- **Joueur** : indique, en déclarant un match de tournoi, qu'il s'agissait de la finale ; voit ses titres et ses
  bonus.
- **Admin** : règle le bonus dans le barème ; voit les finales à la validation ; corrige une finale mal déclarée.

## 3. User stories

- **US-B1** — En tant que joueur, quand je déclare un match de tournoi, je coche « C'était la finale ».
- **US-B2** — En tant qu'admin, dans le barème, je règle « *T* points pour un titre » et « *F* points pour une
  finale perdue », et je vois l'effet avant de publier.
- **US-B3** — En tant que joueur ou admin, je vois les titres et finales dans le détail du calcul, dans « Mes
  matchs » et sur la fiche du joueur.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2200 | Un match **de tournoi** (qui porte un nom de tournoi, FR-600) peut être marqué **« Finale »** par une case à cocher, visible seulement quand « Match joué en tournoi » est coché. Le joueur qui déclare et l'admin qui saisit disposent de la même case. | Saisie de match |
| FR-2201 | Le barème comporte une règle **Bonus titre**, désactivée par défaut, réglée par deux valeurs : ***T* points** pour une finale gagnée (0 à 1000) et ***F* points** pour une finale perdue (0 à 1000, 0 par défaut). | Barème |
| FR-2202 | Une finale compte si le match est **validé**. Une finale gagnée **par forfait** donne le titre (le tournoi est gagné) ; une finale perdue par forfait ne donne pas le bonus de finaliste (le match n'a pas été joué). Une finale gagnée ou perdue sur **abandon** compte. | — |
| FR-2203 | Pour un joueur, **au plus une finale par tournoi** est retenue (même tournoi au sens de FR-601). Si plusieurs matchs validés du même tournoi sont marqués « Finale » pour un même joueur, seule la première validée compte et l'anomalie est signalée à l'admin (tableau de bord et file de validation). | Tableau de bord admin |
| FR-2204 | Une finale entre **deux joueurs du club** compte pour les deux : titre pour le vainqueur, bonus de finaliste pour le perdant (FR-104). | — |
| FR-2205 | Le bonus titre **s'ajoute** aux points des matchs, au bonus d'assiduité et au bonus tournoi ; il n'est pas soumis au plafond par match. La colonne « Bonus » du classement et de l'export additionne tous les bonus ; l'export ajoute la colonne `bonus_titre`. | Classement, export |
| FR-2206 | Le détail du calcul d'un joueur liste chaque finale retenue : « Titre — *nom du tournoi* : *T* pts » ou « Finale — *nom du tournoi* : *F* pts ». Dans « Mes matchs » et dans les listes de l'admin, une finale porte la mention **« Finale »**. | Classement, Mes matchs, Matchs (admin) |
| FR-2207 | Le tableau de bord du joueur et sa fiche (admin, onglet Saisons) affichent le **nombre de titres** de la saison. | Accueil, fiche joueur |
| FR-2208 | Le bonus titre suit le cycle de vie du barème : modifié dans un brouillon, il est visible dans l'impact avant publication et ne s'applique qu'à la publication (FR-064 à FR-066). Le simulateur rappelle la règle active. | Barème |
| FR-2209 | L'admin peut corriger la case « Finale » d'un match **en attente** avant de le valider ; pour un match validé, il l'annule et le ressaisit (FR-107), comme pour le nom du tournoi. La correction est tracée au journal. | Matchs (admin) |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** un barème publié avec bonus titre *T* = 50, *F* = 20, **when** AceDuMatin a une finale validée
   gagnée au « TMC des Tilleuls », **then** il reçoit 50 points de bonus titre en plus de ses points de match et
   de son bonus tournoi.
2. **Given** la même finale jouée contre LiftDeFeu, joueur du club, **then** LiftDeFeu reçoit 20 points de
   bonus de finaliste.
3. **Given** une finale gagnée par forfait, **then** le titre est accordé ; **given** une finale perdue par
   forfait, **then** aucun bonus de finaliste.
4. **Given** deux matchs du même tournoi marqués « Finale » pour AceDuMatin, **then** un seul titre compte et
   l'admin voit l'anomalie.
5. **Given** le bonus titre désactivé dans le barème publié, **then** une finale ne rapporte aucun bonus, mais
   reste affichée comme « Finale ».
6. **Given** un match hors tournoi, **then** la case « Finale » n'est pas proposée et le serveur refuse une
   finale sans nom de tournoi.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Finale déclarée sans nom de tournoi | Refusée : « Une finale appartient à un tournoi : indiquez son nom. » |
| Finale annulée ou refusée | Elle ne compte plus ; le bonus disparaît au prochain affichage. |
| Barème antérieur à la règle | Lu comme « bonus titre désactivé ». |
| Joueur finaliste sans avoir gagné de tour déclaré | Le bonus compte quand même : les tours précédents n'ont pas à être déclarés. |
| Tournoi écrit différemment sur deux matchs | Deux tournois distincts (même règle que FR-601) : les noms déjà utilisés sont proposés pour l'éviter. |

## 7. Principes de la constitution concernés

- **III** — aucune donnée nouvelle sur le joueur : la finale est une propriété du match.
- **V** — règle de barème versionnée : simulable, publiée, recalculée sur action explicite.
- **VI** — contrôle côté serveur (finale sans tournoi, doublon de finale) ; validation par l'admin inchangée.
- **IX** — une case à cocher, pas de gestion de tableaux ni de tours.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2201** — Une simple case « Finale » plutôt qu'un champ « Tour » (1/8, 1/4, 1/2, finale) : plus rapide à
  saisir au bord du court. Un bonus par tour atteint pourra venir ensuite si le club le demande.
- **C-2202** — Montant fixe par titre, identique pour tous les tournois : pas de catégorie ni de taille de
  tournoi à gérer.
- **C-2203** — Cumul avec le bonus tournoi (spec 006) : oui. Un vainqueur en 4 tours reçoit son bonus tournoi
  **et** son titre.
- **C-2204** — La finale est attestée comme le reste du match : déclarée par le joueur, validée par l'admin.
- **C-2206** — Seuls les matchs de **Compétition** peuvent être une finale (spec 027, FR-2707).
- **C-2205** — Une finale gagnée par forfait donne le titre (contrairement au bonus tournoi, C-602) : le titre
  est un résultat officiel du tournoi.

## 9. Hors périmètre

- Gestion des tableaux de tournoi, des tours ou des têtes de série.
- Bonus selon la catégorie ou le nombre d'inscrits du tournoi.
