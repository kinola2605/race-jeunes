# Plan — Bonus titre de tournoi

**Spec** [spec.md](spec.md) · **Branche** `claude/022-bonus-titre-tournoi-ee29cc` · **Version visée** 1.19.0

Modèle direct : le bonus tournoi de la spec 006 (`specs/livrees/006-bonus-tournoi/`). Le bonus titre se calcule
au même endroit (agrégation du classement), avec les mêmes règles de cycle de vie du barème.

## 1. Données

- `Match.isFinal BOOLEAN NOT NULL DEFAULT false` : la finale est une propriété du match (principe III), pas du
  joueur. Migration **additive** `prisma/migrations/20261206120000_match_final`.
- Barème : nouvelle règle `title` dans le JSON du barème (`ScoringRuleSet.rules`), sans migration :
  `title: { points: T, finalistPoints: F } | null`, `null` par défaut. Un barème antérieur, sans la clé, est lu
  comme `null` (`.default(null)` de Zod), comme le bonus tournoi (FR-2201, cas limite « Barème antérieur »).

## 2. Moteur pur — `src/scoring/`

| Élément | Rôle | Exigence |
|---|---|---|
| `ruleSetSchema.title` | `points` et `finalistPoints` entiers de 0 à 1000 ; règle nulle par défaut | FR-2201 |
| `ScoredEntry.final`, `ScoredEntry.validatedAt` | finale déclarée, instant de validation (ordre) | FR-2200, FR-2203 |
| `retainedFinals(entries)` | par joueur, une finale par tournoi (`tournamentKey`, FR-601) : la première validée ; renvoie aussi les finales en trop | FR-2203 |
| `titleBonusFor(rules, final)` | *T* pour une finale gagnée (forfait compris), *F* pour une finale perdue jouée ou sur abandon, 0 pour une finale perdue par forfait ou une règle désactivée | FR-2202, C-2205 |
| `aggregate` | `titleBonus`, `titles` (finales retenues), `titleCount` ; `bonus` = assiduité + tournoi + titre ; hors plafond par match | FR-2204, FR-2205 |
| `finalConflicts(finals)` | regroupe les finales en attente ou validées par joueur et tournoi ; signale les groupes de plus d'une | FR-2203 |

Le calcul n'écrit rien en base : comme le bonus tournoi, le bonus titre est recalculé à l'affichage à partir
des matchs validés et du barème publié. Une finale annulée ou refusée disparaît donc d'elle-même.

## 3. Services et actions

- `declareMatch` : champ `final` ; refus côté serveur « Une finale appartient à un tournoi : indiquez son nom. »
  si la finale n'a pas de nom de tournoi ; `final` au journal (« Match déclaré » / « Match saisi »).
- `setMatchFinal(actor, matchId, final)` (nouveau, `src/server/services/finals.ts`) : admin seulement, match
  **en attente** d'une saison modifiable, match de tournoi ; journal « Finale corrigée » (FR-2209). Un match
  validé s'annule et se ressaisit (FR-107), comme pour le nom du tournoi.
- `finalAnomalies(seasonId?)` : finales en attente ou validées des saisons ouvertes passées à `finalConflicts`
  pour le tableau de bord et la file de validation.
- `titlesOfPlayer(userId, seasonIds)` : nombre de titres par saison pour la fiche joueur (FR-2207).
- `seasonStandings` et `previewImpact` transmettent `final` et `validatedAt` au moteur : l'impact avant
  publication et le classement intègrent le bonus titre (FR-2208).
- Action `declareMatchAction` : case `final` lue seulement si « Match joué en tournoi » est cochée.
  Action `setMatchFinalAction` pour la correction depuis la file.

## 4. Écrans

| Écran | Changement |
|---|---|
| Saisie de match (joueur et admin) | Case « C'était la finale », sous le nom du tournoi, visible seulement en tournoi ; rappel du bonus actif |
| Barème › Paramètres | Carte « Bonus titre » : activer, *T* points pour un titre, *F* points pour une finale perdue |
| Barème › Simulateur | Rappel « + bonus titre : … » quand la règle est active |
| Barème › Impact | Inchangé : le bonus titre est dans les points avant / après |
| Classement, détail du calcul | Lignes « Titre — *tournoi* : *T* pts » et « Finale — *tournoi* : *F* pts » |
| Mes matchs, Matchs (admin) | Mention « Finale » à côté du tournoi |
| File de validation | Mention « Finale », bouton « Marquer finale » / « Retirer finale », badge « Finale en double » |
| Tableau de bord admin | Carte d'anomalie « Finales en double » |
| Accueil joueur | Nombre de titres de la saison (affiché dès le premier titre) |
| Fiche joueur › Saisons | Nombre de titres de chaque saison |

L'export CSV du classement ajoute la colonne `bonus_titre` entre `bonus_tournoi` et `bonus` (FR-2205). L'espace
RGPD ajoute la colonne `finale` aux matchs (le joueur voit tout ce qui le concerne).

## 5. Tests

- Unitaires `src/scoring/engine.test.ts` et `rules.test.ts` : règle, ancien barème, titre et finaliste, forfait
  gagné ou perdu, abandon, double finale (première validée), finale entre deux joueurs du club, cumul avec les
  autres bonus et absence de plafond, règle désactivée, `finalConflicts`. Couverture 100 % maintenue.
- E2E `tests/e2e/titre.spec.ts` : critères 1 à 6 de la spec (barème publié via l'écran, saisie admin d'une
  finale, détail du calcul, refus serveur sans tournoi, double finale signalée, correction de la case).

## 6. Livraison

Version 1.19.0, CHANGELOG, badge README, guides `docs/guide-admin.md`, `docs/guide-joueur.md` et
`docs/bareme.md`. Avant la fusion : migration appliquée en production par le mainteneur
(`npm run db:migrate:remote -- .env.neon.production`), puis release GitHub (CONTRIBUTING.md § Release). La spec
passe dans `specs/livrees/` après le déploiement.
