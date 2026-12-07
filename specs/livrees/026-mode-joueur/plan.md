# Plan — Mode joueur depuis l'administration

**Spec** [spec.md](spec.md) · **Branche** `claude/026-mode-joueur` · **Version visée** 1.21.0 · **Part de** `main` (v1.20.0).

## 1. Données

Migration additive `prisma/migrations/20261207120000_view_as_player` :

| Colonne | Rôle | Exigence |
|---|---|---|
| `Session.viewAsUserId TEXT NULL` (FK `User`, `ON DELETE SET NULL`, index) | Joueur regardé par l'admin de cette session ; null = hors mode joueur | FR-2602, FR-2605 |

Le mode joueur est porté par la **session de l'admin** : pas de nouveau cookie, pas de session ouverte au nom du
joueur, rien à nettoyer à la déconnexion (la ligne de session disparaît). Les sessions du joueur ne sont pas
touchées ; l'export « Mes données » du joueur ne lit que ses propres sessions (`userId`).

## 2. Session — `src/server/auth/session.ts`

| Élément | Rôle | Exigence |
|---|---|---|
| `SessionUser.viewedBy` | `{ id, pseudo }` de l'admin en mode joueur, sinon `null` | FR-2603 |
| `loadSessionUser()` | Si `viewAsUserId` est posé, que la session est celle d'un **admin actif** et que le joueur est un **joueur actif** : renvoie le joueur (`mustChangePassword` forcé à faux), avec `viewedBy`. Sinon efface `viewAsUserId` et renvoie l'admin | FR-2601, FR-2605, FR-2610, FR-2612 |
| `getSessionUser = cache(loadSessionUser)` | Lecture une fois par requête (inchangé pour les pages) | — |
| `setViewAs(id \| null)` | Ouvre / ferme le mode joueur sur la session courante | FR-2602, FR-2604 |
| `assertNotViewAs(user)` | `UserError(VIEW_AS_REFUSED)` en mode joueur, affichée par `run` / `attempt` | FR-2620 |

Comme `requireUser` / `requireAdmin` s'appuient sur `getSessionUser`, toutes les pages et actions admin
refusent l'accès en mode joueur sans changement (FR-2611), et le portail affiche les données du joueur.

**Piège** : une action serveur qui redirige fait rendre la page de destination **dans la même requête**, et la
mise en page commune n'est pas rendue à nouveau par défaut. Les deux actions du mode joueur lisent donc la
session **sans cache** (`loadSessionUser`) et appellent `revalidatePath("/", "layout")` avant `redirect`.

## 3. Service et actions

- `src/server/services/view-as.ts` : `startViewAs(actor, playerId)` (admin, joueur actif, journal « Entrée en
  mode joueur ») ; `stopViewAs(admin, pseudo)` (journal « Sortie du mode joueur »). Type de journal « Mode
  joueur » (`AuditType`, `AUDIT_TYPES`) — FR-2630.
- `src/app/actions/view-as.ts` : `startViewAsAction` → `/accueil` ; `stopViewAsAction` → fiche du joueur.
- Lecture seule (FR-2620) : `declareMatchAction`, `confirmMatchAction`, `disputeMatchAction`, `setAvatarAction`,
  `changePasswordAction`. `setThemeAction` reste permis (FR-2623).
- `markRulesSeen` n'est pas appelé en mode joueur (FR-2621) ; `/api/mes-donnees` répond 403 (FR-2622).

## 4. Écrans

- Fiche joueur (admin) : formulaire « Voir en mode joueur » au-dessus des onglets, absent pour un compte
  désactivé (FR-2600, FR-2601).
- `src/components/view-as.tsx` : bandeau `role="region"` « Mode joueur », collant en haut de `main`, avec
  « Revenir à l'administration » ; affiché par `(app)/layout.tsx` et par la page « Accès refusé » (FR-2603,
  FR-2611). Non imprimé.

## 5. Tests

- E2E `tests/e2e/mode-joueur.spec.ts` : critères 1 à 5 (accueil et bandeau, admin fermé, avatar refusé,
  « Mes données » 403, retour sur la fiche, journal) et refus pour un joueur.
- Suite E2E complète verte sur une base neuve (63 tests) ; tests unitaires inchangés (312).
