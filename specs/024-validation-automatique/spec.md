# Spécification fonctionnelle — Validation automatique des matchs, réglable par saison

**Branche** `claude/024-validation-automatique-7a0c0a` · **Créée** 2026-12-06 · **Statut** Développée (v1.19.0, PR
en relecture, non déployée) · **Origine** EV-15 · **Plan** [plan.md](plan.md)
(`specs/002-evolutions-club/spec.md`)

> Ce document décrit le **quoi** et le **pourquoi**, sans choix technique. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> (FR-100 à FR-108 pour les matchs).

## 1. Besoin

Tout match déclaré par un joueur attend aujourd'hui la **validation de l'admin** (FR-103) avant de compter. Dans un
club où les joueurs sont nombreux et fiables, ou en période de forte activité (vacances, tournois d'été), la file
de validation devient une corvée et retarde le classement.

Le club veut pouvoir, **saison par saison**, laisser les matchs déclarés **compter tout de suite**, tout en gardant
la main pour corriger : l'admin peut toujours annuler un match (FR-107).

## 2. Personas concernés

- **Admin** : choisit le mode de validation de la saison ; contrôle après coup les matchs validés automatiquement.
- **Joueur** : voit son match compter dès qu'il l'a déclaré.

## 3. User stories

- **US-V1** — En tant qu'admin, dans les réglages d'une saison, je choisis **« Validation manuelle »** ou
  **« Validation automatique »**.
- **US-V2** — En tant que joueur, dans une saison en validation automatique, mon match compte dès que je
  l'envoie, et l'application me le dit.
- **US-V3** — En tant qu'admin, je retrouve facilement les matchs validés automatiquement pour les contrôler, et
  j'annule ceux qui sont faux.

## 4. Exigences fonctionnelles

| ID | Exigence | Écran |
|---|---|---|
| FR-2400 | Chaque saison a un réglage **« Validation des matchs déclarés »** : **Manuelle** (par défaut, comportement actuel) ou **Automatique**. Il se choisit à la création de la saison et se modifie tant que la saison est en brouillon ou ouverte. | Nouvelle saison, page de la saison |
| FR-2401 | En validation automatique, un match **déclaré par un joueur** est validé à l'enregistrement, avec exactement le même calcul qu'une validation par l'admin (barème publié en vigueur, classements figés selon FR-106). | Saisie de match |
| FR-2402 | Restent **en attente** malgré la validation automatique, avec le motif affiché à l'admin : un **doublon probable** (FR-105) ; un match contre un **joueur du club** quand le réglage « Confirmation par l'adversaire » est actif (FR-2405). | File de validation |
| FR-2403 | Après l'envoi, le joueur voit « Match enregistré : il compte déjà au classement. » au lieu de « il comptera après validation par le club ». Son match apparaît comme validé dans « Mes matchs ». | Saisie de match, Mes matchs |
| FR-2404 | Un match validé automatiquement porte la mention **« Validé automatiquement »** dans la liste des matchs traités de l'admin, qui se **filtre** sur cette mention (spec 020). L'admin peut l'**annuler** comme tout match validé (FR-107). | Matchs (admin) |
| FR-2405 | Option de la validation automatique : **« Confirmation par l'adversaire »** (désactivée par défaut). Activée, un match contre un joueur du club attend que **l'adversaire** le confirme depuis son accueil (« Confirmer » ou « Ce n'est pas le bon score »). Une confirmation valide le match ; un désaccord le renvoie dans la file de l'admin avec le motif. | Accueil joueur, file de validation |
| FR-2406 | Passer de manuelle à automatique **ne valide pas** les matchs déjà en attente : la page de la saison indique leur nombre et propose « Valider les *N* matchs en attente » (validation en lot existante, FR-103). Passer d'automatique à manuelle ne touche à aucun match validé. | Page de la saison |
| FR-2407 | Le journal (FR-142) trace le changement de réglage (« Validation automatique activée / désactivée », saison) et chaque validation automatique (« Match validé automatiquement », par le système, à la suite de la déclaration du joueur). | Journal |
| FR-2408 | Le tableau de bord de l'admin (FR-140) affiche, pour une saison en validation automatique, le nombre de matchs validés automatiquement depuis sa dernière visite, avec un lien vers la liste filtrée. | Tableau de bord admin |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** une saison ouverte en validation automatique, **when** AceDuMatin déclare une victoire contre un
   adversaire extérieur, **then** le match est validé, ses points sont comptés et le journal porte « Match validé
   automatiquement ».
2. **Given** la même saison, **when** AceDuMatin déclare un match qui ressemble à un match déjà saisi (même paire,
   même date), **then** le match reste en attente avec le motif « doublon probable ».
3. **Given** la validation automatique avec confirmation par l'adversaire, **when** AceDuMatin déclare un match
   contre LiftDeFeu, **then** le match attend ; **when** LiftDeFeu confirme, **then** il est validé.
4. **Given** 12 matchs en attente, **when** l'admin passe la saison en automatique, **then** les 12 restent en
   attente et la page propose de les valider en lot.
5. **Given** un match validé automatiquement, **when** l'admin l'annule, **then** ses points sont retirés et
   l'annulation est tracée (FR-107).
6. **Given** une saison en validation manuelle, **then** rien ne change par rapport à aujourd'hui.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Saison sans barème publié | Impossible : une saison ouverte a toujours une version publiée (FR-068). |
| Saison clôturée | Aucune déclaration possible ; le réglage est en lecture seule. |
| Match saisi par l'admin | Inchangé : l'admin choisit déjà « valider maintenant » (FR-101). |
| L'adversaire ne confirme jamais (FR-2405) | Le match reste en attente ; l'admin le voit dans sa file et peut le valider. |
| Forfait déclaré par le joueur | Validé automatiquement comme les autres matchs (même règles de points). |

## 7. Principes de la constitution concernés

- **V** — le calcul ne change pas : seule l'étape de validation est automatisée.
- **VI** — la validation reste un contrôle côté serveur ; les garde-fous (doublon, confirmation de l'adversaire,
  annulation) restent actifs ; tout est tracé au journal.
- **IX** — un seul réglage par saison, désactivé par défaut.

## 8. Clarifications (choix par défaut, à confirmer avec le responsable)

- **C-2401** — Le réglage s'applique à **tous** les matchs déclarés de la saison, quel que soit l'adversaire ou le
  cadre. Une validation automatique limitée (par exemple aux seuls adversaires extérieurs) pourra s'ajouter si
  le club la demande.
- **C-2402** — La confirmation par l'adversaire est une **option**, désactivée par défaut, pour ne pas ajouter
  d'étape au joueur.
- **C-2403** — Activer le réglage ne valide pas rétroactivement la file : l'admin le fait en un clic, en
  connaissance de cause.
- **C-2404** — La validation automatique est **interdite** sur une saison déjà clôturée ou archivée (verrou
  FR-043).

## 9. Hors périmètre

- Notifications (e-mail, push) à l'adversaire : l'application n'a pas d'adresse e-mail (principe III).
- Contrôle automatique de la vraisemblance d'un résultat (écart de classement improbable).
