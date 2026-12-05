# Spécification — Vulnérabilités (CVE), mise à jour des dépendances et page « Nouveautés »

**Branche** `chore/018-securite-dependances` · **Créée** 2026-12-05 · **Statut** Déployée (v1.15.0, 2026-12-05) · **Origine** demande du
mainteneur : « vérifier les CVE et mettre à jour les librairies et frameworks si nécessaire », complétée par
« rajouter une page dédiée aux changements / corrections : ça permet de savoir ce que contient la dernière release »

> Ce document décrit le **quoi** et le **pourquoi**. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`.
> Deux volets : la remise à niveau des dépendances (§ 1 à § 4.2), **sans changement visible**, et une page
> « Nouveautés » dans l'application (§ 1.4 et § 4.3).

## 1. Besoin

Aucune vérification des vulnérabilités connues n'est faite aujourd'hui : ni dans la CI (`.github/workflows/ci.yml`),
ni par un outil de veille (pas de Dependabot). Les dépendances n'ont pas été montées de version majeure depuis la v1.

Relevé du 2026-12-05 sur la v1.14.1 (`npm audit`, `npm outdated`) :

- **20 vulnérabilités** : 3 critiques, 6 élevées, 11 modérées.
- **7 touchent les dépendances de production** (`npm audit --omit=dev`) : 6 élevées, 1 modérée.
- Les autres concernent les outils de développement (tests, lint), exécutés sur le poste du mainteneur et en CI.

### 1.1 Vulnérabilités de production

| Paquet (version) | Gravité | Avis | Chemin | Exposition réelle dans l'application | Correctif |
|---|---|---|---|---|---|
| `zod` 3.25.76 | élevée | GHSA-mrhx-c7xc-m3w5 (épuisement mémoire sur collections volumineuses) | direct | Faible : seul `src/scoring/rules.ts` l'utilise, pour valider le barème saisi par un **admin** (`overrides` est un `z.record` sans limite de taille). | `zod` 4.6.7 (majeure) |
| `postcss` 8.4.31 | élevée | GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849 | via `next` 15.5.29 | Faible : PostCSS ne traite que les feuilles de style du dépôt, au moment du build. | `next` 16.5.0 (majeure) |
| `deepmerge-ts`, `effect` | élevée | GHSA-ggr8-5vv4-36mx, GHSA-7589-6fvf-x4pw | via `prisma` → `@prisma/config` | Faible : code de la CLI Prisma (génération, migrations), pas du client exécuté en production. | `prisma` 7.10.1 (majeure) |

### 1.2 Vulnérabilités des outils de développement

| Paquet | Gravité | Avis | Chemin | Correctif |
|---|---|---|---|---|
| `tinypool` ≤ 2.1.1 | **critique** | GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr (pollution de prototype → exécution de code) | `vitest` 3.2.7 | `vitest` 5.1.2 |
| `vitest`, `@vitest/mocker` | **critique** | GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8 | direct | `vitest` 5.1.2 |
| `cross-spawn` 7.0.6 | **critique** | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f (injection de commande **sous Windows**) | `eslint`, `glob` | `npm audit fix` (sans majeure) |
| `glob`, `minimatch`, `test-exclude` | modérée | GHSA-3g3m-2fjr-6pw4, GHSA-c6wh-w8c3-cv3g, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | `@vitest/coverage-v8` 3.2.7 | `@vitest/coverage-v8` 5.1.2 |
| `@typescript-eslint/*` | modérée | via `minimatch` | `eslint-config-next` | `npm audit fix` (sans majeure) |

Le poste du mainteneur est sous Windows : les avis `cross-spawn` le concernent directement.

### 1.3 Versions en retard (hors CVE)

| Paquet | Actuelle | Dernière | Décision |
|---|---|---|---|
| `@playwright/test` | 1.65.0 | 1.65.2 | Mise à jour (correctif) |
| `@types/react` | 19.3.0 | 19.3.3 | Mise à jour (correctif) |
| `prettier` | 3.9.10 | 3.10.2 | Mise à jour (mineure) |
| `@types/node` | 22.20.5 | 26.6.11 | 22.x seulement : les types suivent le runtime (Node 22 sur Vercel et en CI) |
| `eslint` | 9.39.5 | 10.16.0 | Reportée (voir § 7) |
| `typescript` | 5.9.3 | 7.0.2 | Reportée (voir § 7) |
| `embedded-postgres` | 18.6.0-beta.19 | 19.0.0-beta.20 | Reportée : base locale seulement, Neon reste en PostgreSQL 17/18 |

### 1.4 Savoir ce que contient une version

Le contenu de chaque version n'est lisible que dans `CHANGELOG.md` sur GitHub et dans les releases GitHub :
les utilisateurs de l'application (et les clubs qui ont leur propre copie, spec 016) ne le voient jamais. Après
une mise à jour, personne ne sait ce qui a changé ni quel problème a été corrigé, et le numéro de version
installé n'est affiché nulle part dans l'application.

## 2. Personas concernés

- **Mainteneur** (et club qui installe sa propre copie, spec 016) : doit savoir qu'une version publiée est sans
  vulnérabilité connue exploitable, et être prévenu quand une nouvelle apparaît.
- **Joueurs, parents, admins** : bénéficient d'une application à jour ; découvrent, dans une page dédiée, ce
  que la dernière version apporte et corrige.

## 3. User stories

- **US-S1** — En tant que mainteneur, je sais à tout moment si les dépendances ont une vulnérabilité connue,
  sans lancer de commande à la main.
- **US-S2** — En tant que mainteneur, une PR qui introduit une vulnérabilité élevée ou critique dans le code de
  production est bloquée par la CI.
- **US-S3** — En tant que mainteneur, je reçois des PR de mise à jour regroupées et peu nombreuses, que je peux
  fusionner quand la CI est verte.
- **US-S4** — En tant que club qui installe sa copie, je récupère une version sans vulnérabilité connue de
  production.

- **US-S5** — En tant qu'utilisateur, je vois quelle version de l'application j'utilise et je lis ce que la
  dernière version apporte (nouveautés, améliorations, corrections), en français simple.
- **US-S6** — En tant qu'utilisateur, après une mise à jour, un repère discret m'indique qu'il y a du nouveau,
  jusqu'à ce que j'aie ouvert la page.
- **US-S7** — En tant qu'admin d'un club, je consulte l'historique des versions précédentes pour savoir depuis
  quand une fonction existe ou un problème est corrigé.

## 4. Exigences fonctionnelles

### 4.1 Remise à niveau (correction du relevé du 2026-12-05)

| ID | Exigence |
|---|---|
| FR-1800 | Après la livraison, `npm audit --omit=dev` ne signale **aucune** vulnérabilité, et `npm audit` (complet) ne signale **aucune** vulnérabilité élevée ni critique. Toute vulnérabilité restante est listée en § 9 avec sa justification. |
| FR-1801 | **Lot A — sans version majeure** : mises à jour dans les plages du `package.json` (`npm update`) et `npm audit fix` **sans** `--force` (corrige `cross-spawn` et `@typescript-eslint/*`). |
| FR-1802 | **Lot B — Zod 4** : `zod` passe en 4.x. `src/scoring/rules.ts` est adapté (messages d'erreur personnalisés, lecture des erreurs). Les messages d'erreur affichés à l'admin sur l'écran Barème sont **identiques** à ceux de la v1.14.1. Les clés de surcharge (`overrides.win`, `overrides.loss`) sont **bornées** (nombre maximal d'entrées : nombre de couples de classements possibles) pour fermer l'avis même en cas de régression. |
| FR-1803 | **Lot C — Next.js 16** : `next` et `eslint-config-next` passent en 16.x. Les changements incompatibles sont traités (renommage de `src/middleware.ts` en `proxy` si la version l'exige, options de configuration retirées, build Turbopack). Les en-têtes de sécurité (CSP, etc.), le service worker de la PWA et `scripts/vercel-build.mjs` fonctionnent à l'identique. |
| FR-1804 | **Lot D — Vitest 5** : `vitest` et `@vitest/coverage-v8` passent en 5.x. `vitest.config.ts` devient `vitest.config.mts` (module ES) ; les seuils de couverture actuels sont conservés. |
| FR-1805 | **Lot E — Prisma 7** : `prisma` et `@prisma/client` passent en 7.x (dernière stable). Les changements incompatibles sont traités : fichier `prisma.config.ts`, adaptateur PostgreSQL, générateur et chemin de sortie du client, chargement explicite des variables d'environnement. Les scripts `db:*`, `scripts/migrate.mjs`, `scripts/vercel-build.mjs`, `local-db`, les seeds et `bootstrap-admin` fonctionnent à l'identique. Le schéma de base **ne change pas** : aucune migration. |
| FR-1806 | Le champ `engines.node` du `package.json` est relevé au minimum exigé par les nouvelles versions (au moins 20.19) ; la documentation d'installation (`docs/`, README) est alignée. |
| FR-1807 | Chaque lot est un commit distinct, vert en CI (lint, typecheck, tests, couverture, build, E2E), pour pouvoir en annuler un seul. Ordre : A, B, D, C, E (du moins risqué au plus risqué). |

### 4.2 Veille continue

| ID | Exigence |
|---|---|
| FR-1810 | La CI comporte une étape **bloquante** `npm audit --omit=dev --audit-level=high` sur chaque PR et chaque push sur `main`. |
| FR-1811 | La CI comporte une étape **informative** (non bloquante) `npm audit` complet, dont le résultat apparaît dans le résumé du job. |
| FR-1812 | Un fichier `.github/dependabot.yml` active : les **mises à jour de sécurité** npm et GitHub Actions ; des **mises à jour de version** hebdomadaires, regroupées (un groupe « correctifs et mineures », les majeures en PR séparées), au plus 5 PR ouvertes. |
| FR-1813 | Un script `npm run deps:audit` affiche, en une commande, l'audit de production, l'audit complet et `npm outdated`. |
| FR-1814 | `SECURITY.md` et `CONTRIBUTING.md` décrivent la procédure : qui lit les alertes, délai de traitement visé (critique/élevée en production : prochaine release corrective ; autres : release suivante), comment tester puis livrer une mise à jour de dépendance. |
| FR-1815 | Les « Dependabot alerts » et « Dependabot security updates » sont activées dans les réglages du dépôt GitHub (action du mainteneur, documentée dans la procédure de release). |

### 4.3 Page « Nouveautés »

| ID | Exigence |
|---|---|
| FR-1820 | Une page **« Nouveautés »** à l'adresse `/nouveautes`, accessible à **tout utilisateur connecté** (joueur, parent, enseignant, admin), dans la navigation de l'application (barre latérale sur PC, page Compte sur téléphone). |
| FR-1821 | **Source unique : `CHANGELOG.md`**, embarqué avec l'application (aucune requête à GitHub, aucun appel réseau vers un tiers). La section `[Non publié]` n'est jamais affichée. Comme toute page authentifiée, elle n'est pas mise en cache par le service worker (FR-160) : hors connexion, la page « hors ligne » habituelle s'affiche. |
| FR-1822 | En tête de page : la **version installée** (celle du `package.json`) et sa date, puis le contenu de cette version **déplié**. Chaque entrée est classée sous un intitulé : **Nouveautés**, **Améliorations**, **Corrections**, **Sécurité**. |
| FR-1823 | Les versions précédentes suivent, de la plus récente à la plus ancienne, **repliées** (titre « Version X.Y.Z — date »). |
| FR-1824 | Les mentions destinées aux développeurs ne sont pas affichées : sections de catégorie **Technique**, références « (spec NNN) » et « (FR-…) », phrases « Aucune migration. », puces commençant par « **Migration** » (convention décrite dans `CONTRIBUTING.md`). Le gras et le code restent mis en forme ; des liens, seul le texte reste. |
| FR-1825 | Le **numéro de version** est affiché en pied de la barre latérale (PC, lien « Nouveautés · vX.Y.Z ») et dans les réglages de la page Compte ; les deux mènent à `/nouveautes`. |
| FR-1826 | Après une mise à jour, un **point** signale « Nouveautés » (sur l'avatar du compte, sur le lien de la barre latérale et dans la page Compte) tant que l'utilisateur n'a pas ouvert la page. Le repère est mémorisé **sur l'appareil** (stockage local du navigateur, dernière version vue) : rien en base, pas de cookie, rien d'envoyé au serveur. Un nouvel appareil ne montre pas le point pour les versions déjà publiées avant sa première connexion. |
| FR-1827 | Le format du `CHANGELOG.md` est fixé dans `CONTRIBUTING.md` : intitulés de section ci-dessus, une puce par changement, phrase compréhensible par un parent. `npm run docs:check` (CI) échoue si une version publiée n'a aucune entrée affichable ou utilise un intitulé inconnu. Les intitulés des versions 1.0.0 à 1.14.1 sont reclassés dans ces catégories (« Catégorie — titre ») dans la même PR ; à partir de la 1.15.0, une version doit avoir au moins une entrée visible. |
| FR-1828 | Mise en page conforme au design « Court » (cartes, thèmes clair et sombre, contrastes AA, cibles tactiles ≥ 44 px), lisible au lecteur d'écran (titres hiérarchisés, rubriques repliables accessibles au clavier). |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** la branche livrée, **when** je lance `npm audit --omit=dev`, **then** il affiche « found 0 vulnerabilities ».
2. **Given** la branche livrée, **when** je lance `npm audit --audit-level=high`, **then** le code de sortie est 0.
3. **Given** une PR qui ajoute une dépendance de production ayant une vulnérabilité élevée, **when** la CI
   tourne, **then** le job échoue à l'étape d'audit.
4. **Given** l'écran Barème d'une saison, **when** l'admin saisit une valeur négative, **then** il lit
   « Valeur positive ou nulle attendue », comme en v1.14.1.
5. **Given** la base locale (`npm run local-db`) et la base Neon `preview`, **when** je lance
   `npm run db:migrate:status`, **then** aucune migration n'est en attente, avant comme après la mise à jour.
6. **Given** le déploiement preview Vercel, **when** je me connecte, saisis un match et consulte le
   classement, **then** tout fonctionne comme en production v1.14.1 (parcours E2E complets verts).
7. **Given** l'application installée sur un téléphone (PWA), **when** la nouvelle version est publiée,
   **then** elle se met à jour et fonctionne hors connexion comme avant.
8. **Given** un club qui a installé sa copie (spec 016), **when** il reçoit la mise à jour depuis GitHub,
   **then** son déploiement se construit sans action supplémentaire de sa part.

9. **Given** un joueur connecté sur la v1.15.0, **when** il ouvre `/nouveautes`, **then** il lit
   « Version 1.15.0 » et la liste des changements de cette version, dépliée, sans mention de spec ni de
   migration.
10. **Given** la page « Nouveautés », **when** je déplie « Version 1.14.1 », **then** je lis la correction du
    bouton « Terminer ».
11. **Given** un utilisateur qui a vu la 1.15.0, **when** la 1.15.1 est publiée, **then** un point apparaît sur
    « Nouveautés » ; il disparaît dès qu'il a ouvert la page.
12. **Given** le téléphone hors connexion, **when** j'ouvre « Nouveautés », **then** la page « hors ligne »
    habituelle s'affiche (pages authentifiées jamais mises en cache, FR-160).
13. **Given** une entrée de CHANGELOG sous un intitulé inconnu, **when** la CI tourne, **then**
    `docs:check` échoue.

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Une majeure casse un parcours non couvert par les tests | Le lot est annulé seul (FR-1807) ; la vulnérabilité est documentée en § 9 et un test est ajouté avant de réessayer. |
| Aucun correctif publié pour une vulnérabilité | Elle est listée en § 9 avec l'analyse d'exposition ; un `overrides` npm n'est utilisé que si la version forcée est compatible et testée. |
| Faux positif (code jamais exécuté en production) | L'audit de production ne peut pas être ignoré en bloc : l'avis est documenté et l'étape bloquante reste en place. |
| Avis publié entre deux releases | Dependabot ouvre une PR ; la CI la valide ; le mainteneur la fusionne et publie une version corrective. |
| Club resté sur une ancienne version | Rappel dans les notes de release : la mise à jour corrige des vulnérabilités. |
| Copie d'un club (spec 016) mise à jour depuis GitHub | La page affiche le CHANGELOG de la version déployée : il est toujours cohérent avec le code. |
| Version publiée sans changement visible par l'utilisateur | Une entrée « Améliorations » générique est obligatoire (« Mises à jour techniques et de sécurité. ») : jamais de version vide. |
| Stockage local indisponible (navigation privée) | Pas de point de nouveauté ; la page reste accessible. |
| Utilisateur non connecté | `/nouveautes` redirige vers la connexion, comme les autres pages. |

## 7. Hors périmètre

- **TypeScript 7** (portage natif) : reporté tant que `typescript-eslint` et `eslint-config-next` ne le
  prennent pas en charge officiellement. Aucune vulnérabilité connue sur 5.9.
- **ESLint 10** : reporté tant que `eslint-config-next` 16 ne le prend pas en charge. Aucune vulnérabilité
  connue sur 9.39 une fois `cross-spawn` corrigé.
- **`@types/node` > 22**, **`embedded-postgres` 19** (bêta) : voir § 1.3.
- **Prisma 8** : encore en préversion (`8.0.0-rc`) ; seule la dernière stable est visée.
- Audit du code applicatif (revue OWASP, tests d'intrusion) : sujet distinct.
- Changement d'hébergeur, de base ou de version de Node en production (reste Node 22.x sur Vercel).
- Fenêtre surgissante « Quoi de neuf » à l'ouverture, notifications push ou e-mail des nouveautés.
- Feuille de route (fonctions à venir) : la page ne montre que ce qui est publié.

## 8. Sécurité et données

- Aucune donnée nouvelle, **aucune migration** de schéma (le passage à Prisma 7 ne doit produire aucun fichier
  dans `prisma/migrations/`).
- Aucun secret ajouté : Dependabot n'a besoin d'aucun jeton ; les variables d'environnement Vercel et Neon sont
  inchangées.
- Le correctif Zod (FR-1802) borne en plus la taille du barème accepté, même si seul un admin peut l'envoyer.
- La page « Nouveautés » n'expose rien de plus que le CHANGELOG, déjà public dans le dépôt. Le texte est rendu
  sans HTML brut (pas d'injection possible depuis le CHANGELOG). Le repère « dernière version vue » reste dans
  le navigateur (FR-1826) : aucune donnée personnelle, conforme à la promesse « aucun cookie de suivi ».

## 9. Vulnérabilités restantes acceptées

Aucune. À la livraison (2026-12-05), `npm audit` et `npm audit --omit=dev` affichent « found 0
vulnerabilities ».

`effect` (GHSA-7589-6fvf-x4pw) restait figé en 3.20.0 par `@prisma/config` 7.10.1 : il est forcé en 3.22.6
par `overrides` dans `package.json`, suite complète verte. À retirer quand Prisma embarquera la correction.

## 10. Livraison

- Version **1.15.0** (mineure : page « Nouveautés », prérequis Node relevé, outillage de veille ajouté).
- Deux PR possibles si le volet dépendances tarde : la page « Nouveautés » peut partir seule en 1.15.0, les
  dépendances suivant en 1.15.1. CHANGELOG, badge du README et `docs/` mis à jour dans la même PR (`npm run docs:check`).
- Vérification sur le déploiement preview (base Neon `preview`) avant fusion ; pas de migration à appliquer en
  production.
- Release GitHub `v1.15.0`, spec déplacée dans `specs/livrees/`, branche supprimée (CONTRIBUTING.md § Release).

## 11. Notes de réalisation

- **Lot A** : `npm update` et `npm audit fix` (`cross-spawn` 7.1.2, `@typescript-eslint/*`), Playwright 1.65.2.
- **Lot B** : Zod 4 sans changement de message ; la taille des surcharges est contrôlée **avant** la
  validation des entrées (`z.record(...).refine(...).pipe(...)`), au plus 24 × 24 couples.
- **Lot D** : Vitest 5 ; sa couverture v8, plus précise, a révélé une branche non testée (tri des tournois à
  bonus différents) : test ajouté, 100 % maintenu.
- **Lot C** : Next.js 16 ; `src/middleware.ts` → `src/proxy.ts` (fonction `proxy`) ; `eslint-config-next` 16
  en configuration plate native. Ses nouvelles règles React ont imposé : calcul des jours écoulés hors du
  rendu (`src/server/days.ts`), origine de l'application via `useSyncExternalStore`, `useMemo` retiré.
- **Lot E** : Prisma 7.10.1 ; URL des migrations dans `prisma.config.ts` (directe si fournie) ; client créé par
  `src/server/prisma-client.ts` avec `@prisma/adapter-pg` ; `pgbouncer=true` retiré (sans effet avec `pg`),
  délai de connexion passé au pool ; relance au réveil de Neon étendue aux codes du pilote (`ECONNREFUSED`,
  `ETIMEDOUT`) ; `.env` chargé explicitement par les scripts (`tsx --env-file-if-exists=.env`).
- Vérifié en local : lint, typage, 147 tests unitaires (couverture 100 % sur `src/scoring` et
  `src/releases`), `docs:check`, build, 45 tests E2E. L'image Docker n'a pas pu être construite localement
  (pas de Docker sur le poste) : le job CI « docker compose up » la vérifie.
