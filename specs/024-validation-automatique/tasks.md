# Tâches — Validation automatique des matchs (spec 024)

Chaque étape laisse lint, typage, unitaires et build au vert ; les tests précèdent le code qu'ils couvrent.

- [x] T1 — `src/matches/validation.test.ts` puis `src/matches/validation.ts` ; couverture 100 % ajoutée dans
  `vitest.config.mts`.
- [x] T2 — Schéma Prisma et migration additive `20261206150000_auto_validation`.
- [x] T3 — `declareMatch` : décision à l'enregistrement, validation par `validateInTx` (option `auto`), motif
  d'attente ; `findDuplicates` sur `pairKey`.
- [x] T4 — `confirmMatch`, `disputeMatch`, `matchesToConfirm`, `validateSeasonQueue`.
- [x] T5 — Réglages de saison : création (`createSeason`), modification (`updateValidationSettings`), journal.
- [x] T6 — Écrans admin : nouvelle saison, carte de la saison et lot, file (motifs), vue Validés (mention et
  filtre), tableau de bord (compteur, « Marquer comme vus »).
- [x] T7 — Écrans joueur : message après l'envoi, section « À confirmer » de l'accueil.
- [x] T8 — E2E `tests/e2e/validation-automatique.spec.ts` (critères 1 à 5) ; suite existante (critère 6).
- [x] T9 — Docs (guides admin et joueur, README), CHANGELOG, version 1.20.0, statut de la spec.
