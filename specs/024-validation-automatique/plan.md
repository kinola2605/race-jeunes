# Plan technique — Validation automatique des matchs, réglable par saison

**Spec** [spec.md](spec.md) · **Constitution** [constitution.md](../../.specify/memory/constitution.md) · **Date** 2026-12-06
· **Version visée** 1.20.0 (après la 1.19.0 de la spec 022)

## 1. Résumé

Deux réglages sur la saison (`validationMode`, `opponentConfirmation`), deux colonnes sur le match
(`autoValidated`, `pendingReason`) et une sur le compte admin (`autoValidatedSeenAt`). La décision « valider
tout de suite ou laisser en attente, et pourquoi » est une **fonction pure** (`src/matches/validation.ts`),
testée à 100 %. `declareMatch` l'applique dans la même transaction que l'enregistrement et, pour valider,
appelle **la même fonction** `validateInTx` que la validation de l'admin : barème publié en vigueur,
classements figés (FR-106), mêmes `PointsEntry`. Le moteur de points (`src/scoring`) ne change pas.

## 2. Données

### 2.1 Schéma Prisma

```prisma
/// spec 024 : validation des matchs déclarés par les joueurs
enum MatchValidationMode {
  MANUAL     // l'admin valide chaque match (défaut, comportement d'avant la 1.20)
  AUTOMATIC  // le match compte dès sa déclaration, sauf motif d'attente
}

/// spec 024 : pourquoi un match déclaré reste en attente malgré la validation automatique
enum PendingReason {
  DUPLICATE          // doublon probable (FR-105)
  AWAITING_OPPONENT  // attend la confirmation de l'adversaire (FR-2405)
  OPPONENT_DISPUTE   // l'adversaire a répondu « Ce n'est pas le bon score »
}

model Season {
  validationMode       MatchValidationMode @default(MANUAL)
  opponentConfirmation Boolean             @default(false)
}

model Match {
  autoValidated Boolean        @default(false)
  pendingReason PendingReason?
}

model User {
  /// admin : dernier contrôle des matchs validés automatiquement (tableau de bord, FR-2408)
  autoValidatedSeenAt DateTime?
}
```

### 2.2 Migration

`prisma/migrations/20261206150000_auto_validation/migration.sql` : deux types, cinq colonnes avec valeur par
défaut ou facultatives. **Additive**, sans reprise de données : toutes les saisons existantes restent en
validation manuelle (critère 6). Horodatage postérieur à la migration `match_final` de la spec 022.

## 3. Logique pure — `src/matches/validation.ts`

| Fonction | Rôle |
|---|---|
| `decideOnDeclaration({ mode, opponentConfirmation, declaredByAdmin, clubOpponent, duplicate })` | `{ validate: true }` ou `{ validate: false, reason }` (`reason` nul = file manuelle). Ordre : saisie de l'admin → inchangée (FR-101) ; mode manuel → attente sans motif ; doublon probable → `DUPLICATE` ; confirmation active et adversaire du club → `AWAITING_OPPONENT` ; sinon validation. |
| `pairKey(m)` | Clé « même paire, même date » de FR-105, partagée par `findDuplicates` (file de l'admin) et la détection à la déclaration. |
| `PENDING_REASON_LABEL` | Motifs affichés à l'admin. |
| `declaredMessage(outcome)` | Message du joueur après l'envoi (FR-2403). |
| `validationSettingsChanges(before, after)` | Entrées de journal d'un changement de réglage (FR-2407), vide si rien ne change. |

`src/matches/validation.test.ts` est écrit d'abord ; `src/matches/**` rejoint les seuils de couverture à 100 %
de `vitest.config.mts`.

## 4. Services serveur

| Fichier | Changement |
|---|---|
| `src/server/services/matches.ts` | `declareMatch` renvoie `{ id, outcome }` : après la création et l'entrée « Match déclaré », lit le réglage de la saison, cherche un doublon (même saison, même paire, même date, en attente ou validé), applique `decideOnDeclaration`, puis soit `validateInTx(tx, SYSTEM_ACTOR, id, { auto })` (audit « Match validé automatiquement », par « système », avec le déclarant), soit enregistre `pendingReason`. `validateInTx` prend une option `auto` (colonne `autoValidated`, `validatedById` nul, libellé du journal) et efface `pendingReason`. Nouveaux : `confirmMatch` / `disputeMatch` (adversaire seulement, match en attente de sa confirmation, saison ouverte), `matchesToConfirm(userId)`, `validateSeasonQueue(actor, seasonId)` (lot FR-2406 : matchs en attente **sans motif ni doublon**, calculés côté serveur), `closedMatchesPage` filtre `validation` (auto / admin). |
| `src/server/services/seasons.ts` | `CreateSeasonInput` gagne `validationMode`, `opponentConfirmation` (tracés dans « Saison créée ») ; `updateValidationSettings(actor, seasonId, settings)` : admin, saison brouillon ou ouverte (`assertWritable`, C-2404), journal « Validation automatique activée / désactivée » et « Confirmation par l'adversaire activée / désactivée ». |
| `src/server/services/dashboard.ts` | `autoValidated` : nombre de matchs validés automatiquement dans la saison depuis `autoValidatedSeenAt` de l'admin ; `markAutoValidatedSeen(actor)`. |
| `src/app/actions/*.ts` | `validationSettingsAction`, `validateSeasonQueueAction`, `markAutoValidatedSeenAction` (admin) ; `confirmMatchAction`, `disputeMatchAction` (joueur) ; `declareMatchAction` affiche `declaredMessage`. |

## 5. Écrans

| Écran | Changement |
|---|---|
| Nouvelle saison | Groupe de boutons « Validation des matchs déclarés » (Manuelle / Automatique) et case « Confirmation par l'adversaire ». |
| Page de la saison | Carte « Validation des matchs déclarés » : même réglage, lecture seule en saison clôturée ou archivée ; en automatique avec une file, « *N* matchs en attente » et bouton « Valider les *N* matchs en attente » (FR-2406). |
| Matchs (admin) | File : motif d'attente (« Attend la confirmation de l'adversaire », « Score contesté par l'adversaire », « Doublon probable ») ; vue Validés : badge « Validé automatiquement » et filtre `f.validation` (FR-2404). |
| Tableau de bord | En validation automatique : « *N* matchs validés automatiquement depuis votre dernier contrôle », lien vers la liste filtrée, bouton « Marquer comme vus » (FR-2408). |
| Accueil joueur | Section « À confirmer » (FR-2405) : un match par carte, boutons « Confirmer » et « Ce n'est pas le bon score ». Le bandeau « en attente » parle aussi de la confirmation de l'adversaire. |
| Saisie de match | Message après l'envoi selon le résultat (FR-2403). |

Aucune nouvelle couleur ni nouveau composant : badges, `.alert`, `.mcard`, `fieldset` existants
(constitution VII). Boutons d'au moins 44 px, libellés explicites (« Confirmer le match contre AceDuMatin »).

## 6. Choix de mise en œuvre (à confirmer avec le club)

- **« Depuis sa dernière visite »** (FR-2408) est mesuré depuis le dernier clic de l'admin sur « Marquer comme
  vus » : un simple rechargement du tableau de bord ne remet pas le compteur à zéro, et chaque admin a son
  propre compteur.
- **Lot FR-2406** : « Valider les *N* matchs en attente » ne prend que les matchs sans motif d'attente et hors
  doublon probable : un doublon ou un score contesté se traite toujours un par un.
- La **confirmation par l'adversaire** compte comme une validation automatique (mention et filtre identiques).
- Désactiver la confirmation par l'adversaire ou repasser en manuel **ne valide pas** les matchs qui attendent
  leur adversaire : ils restent dans la file de l'admin avec leur motif.

## 7. Sécurité

- Toutes les décisions sont prises côté serveur, dans la transaction de la déclaration (constitution VI) ; le
  formulaire n'envoie aucun champ lié à la validation.
- `confirmMatch` / `disputeMatch` vérifient que l'utilisateur est **l'adversaire** du match (`playerBId`), que le
  match attend sa confirmation et que la saison est ouverte ; un autre joueur ou un identifiant forgé est refusé.
- Le lot de la page saison recalcule la liste des matchs côté serveur, sans liste d'identifiants du client.

## 8. Tests

| Niveau | Contenu |
|---|---|
| Unitaires | `src/matches/validation.test.ts` (décision, clé de paire, messages, journal), 100 %. |
| E2E | `tests/e2e/validation-automatique.spec.ts` : critères 1 (victoire contre un extérieur validée, journal), 2 (doublon en attente avec motif), 3 (confirmation par l'adversaire, puis désaccord), 4 (activation sans valider la file, lot), 5 (annulation d'un match validé automatiquement, filtre), 6 (non-régression : suite existante inchangée). Saison créée pour le test, barème dupliqué. |

## 9. Constitution check

| Principe | Respect |
|---|---|
| I. Spécification | FR-2400 à FR-2408 référencés dans le code et les tests ; choix du § 6 consignés. |
| II. Tests d'abord | Fonction pure testée avant le service ; E2E des critères d'acceptation. |
| III. Zéro donnée personnelle | Aucun champ libre ajouté, aucune notification (hors périmètre). |
| IV. Accès fermé | Aucun nouvel accès. |
| V. Barème par saison | Même calcul (`validateInTx`), barème publié de la saison, réglage propre à chaque saison. |
| VI. Sécurité | § 7 ; tout est tracé au journal. |
| VII / VIII | Composants existants ; libellés et cibles tactiles. |
| IX. Simplicité | Deux réglages, aucune tâche planifiée : tout se décide à l'enregistrement. |
