# Tâches — Bonus titre de tournoi

Spec [spec.md](spec.md) · plan [plan.md](plan.md). Tests d'abord (constitution, principe IV).

- [x] T2201 — Tests du barème : règle `title`, bornes 0 à 1000, ancien barème lu comme désactivé (FR-2201).
- [x] T2202 — Règle `title` dans `ruleSetSchema` et `emptyRuleSet`.
- [x] T2203 — Tests du moteur : titre, finaliste, forfaits, abandon, finale retenue, cumul, conflits (FR-2202 à FR-2205).
- [x] T2204 — `retainedFinals`, `titleBonusFor`, `finalConflicts`, `aggregate` (titres et bonus titre).
- [x] T2205 — Migration additive `Match.isFinal`.
- [x] T2206 — `declareMatch` : finale, refus sans tournoi, journal ; action et formulaire (FR-2200).
- [x] T2207 — Correction de la case sur un match en attente, journal « Finale corrigée » (FR-2209).
- [x] T2208 — Classement et impact : `final` et `validatedAt` transmis au moteur (FR-2205, FR-2208).
- [x] T2209 — Barème : carte « Bonus titre », rappel au simulateur et sur le formulaire de match.
- [x] T2210 — Détail du calcul, Mes matchs, listes admin, export `bonus_titre`, espace RGPD (FR-2205, FR-2206).
- [x] T2211 — Titres sur l'accueil et la fiche joueur (FR-2207).
- [x] T2212 — Anomalie « Finales en double » : tableau de bord et file de validation (FR-2203).
- [x] T2213 — E2E `tests/e2e/titre.spec.ts` (critères 1 à 6).
- [x] T2214 — Documentation, CHANGELOG, version 1.19.0, badge README, statut de la spec.
