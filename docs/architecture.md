# Architecture

Une application **Next.js 16** (App Router, React 19) adossée à **PostgreSQL** via **Prisma 7** (adaptateur `pg`). Un seul
processus, une seule base : pas de micro-service, pas de file de messages, pas de cache distribué
(constitution, principe IX).

```mermaid
flowchart LR
  N[Navigateur, PWA] -->|HTTPS| M[Middleware : session, origine]
  M --> P[Pages serveur et server actions]
  P --> S[Services métier]
  S --> E[Moteurs purs : points, profil mental, objectifs]
  S --> D[(PostgreSQL)]
  S --> A[Journal d'audit]
```

## 1. Organisation du code

```
src/scoring/        moteur de points PUR (aucune dépendance base ni framework), couvert à 100 %
src/mental/         profil mental : calcul pur à partir des scores
src/goals/          objectif de matchs : paliers et progression
src/avatar/         avatars (pictogrammes, couleurs), sans fichier
src/appearance/     logo et couleurs du club, contrôle de contraste WCAG
src/privacy/        export des données d'un compte (RGPD)
src/handover/       message de remise du mot de passe (lien mailto)
src/releases/       lecture du CHANGELOG pour la page « Nouveautés » (spec 018)
src/server/auth/    mots de passe (argon2id), sessions, anti-abus
src/server/prisma-client.ts client Prisma (adaptateur `pg`), partagé par l'application et les scripts
src/server/services/ services métier : comptes, saisons, barèmes, matchs, classement, audit
src/app/            pages Next.js et server actions ; /connexion est la seule page publique
src/components/     composants d'interface
src/styles/         tokens générés + styles de la direction « Court »
prisma/             schéma, migrations, données de démonstration
prisma.config.ts    configuration de la CLI Prisma 7 : URL des migrations (directe si fournie), seed
design/             charte, tokens, maquettes validées, revues UX
specs/, .specify/   spécifications et constitution
tests/e2e/          parcours Playwright
```

**Règle de dépendance** : les dossiers « purs » (`scoring`, `mental`, `goals`, `avatar`, `appearance`,
`privacy`, `handover`) ne connaissent ni la base ni Next.js. Ils prennent des données, rendent un résultat et
se testent sans rien démarrer. Les services lisent la base, appellent ces fonctions et écrivent le résultat.

## 2. Routes

| Zone | Routes | Accès |
|---|---|---|
| Publique | `/connexion`, `/hors-ligne`, manifeste, service worker, `/club-logo`, `/api/health` | tous |
| Installation | `/installation` (spec 016) : premier admin et nom du club, protégé par `INSTALL_CODE` | tous, **tant qu'aucun admin n'existe** (404 ensuite) |
| Mot de passe | `/mot-de-passe` | session ; seule page accessible avec un mot de passe temporaire |
| Joueur | `/accueil`, `/classement`, `/matchs`, `/matchs/nouveau`, `/saisons`, `/compte`, `/nouveautes` (spec 018) | session |
| Admin | `/admin` (suivi), `/admin/matchs`, `/admin/joueurs`, `/admin/saisons/…`, `/admin/journal`, `/admin/apparence` | rôle Admin |
| Fichiers | `/api/export/{classement,matchs,journal}` (CSV, admin), `/api/mes-donnees` (JSON, soi-même ou admin) | session |

Le proxy (`src/proxy.ts`, ex-middleware avant Next.js 16) redirige toute visite sans session vers `/connexion` et refuse les
écritures venant d'une autre origine. Le rôle est **revérifié côté serveur** dans chaque page et chaque
action : la navigation affichée n'est qu'un reflet.

Les écritures passent par des **server actions** (`src/app/actions/`), validées avec Zod. Il n'y a pas d'API
publique.

## 3. Modèle de données

```mermaid
erDiagram
  User ||--o{ Session : a
  User ||--o{ UserTag : porte
  Tag ||--o{ UserTag : regroupe
  User ||--o{ RankingChange : historise
  User ||--o{ Enrollment : "est engagé"
  Season ||--o{ Enrollment : compte
  Season ||--o{ SeasonGroup : "groupes (équipes)"
  SeasonGroup |o--o{ Enrollment : regroupe
  Season ||--o{ ScoringRuleSet : "versions du barème"
  Season ||--o{ Match : contient
  Season ||--o{ RecalcRun : trace
  User ||--o{ Match : "joueur A ou B"
  Match ||--o{ PointsEntry : rapporte
  User ||--o{ PointsEntry : reçoit
  ScoringRuleSet ||--o{ PointsEntry : "calculé avec"
```

| Table | Rôle |
|---|---|
| `User` | Compte : pseudo, rôle, statut, classement, avatar, empreinte du mot de passe. Aucune donnée personnelle |
| `Session` | Sessions serveur révocables (empreinte HMAC du jeton) |
| `LoginThrottle` | Compteurs anti-abus, purgés après 24 h |
| `Tag`, `UserTag` | Étiquettes libres |
| `RankingChange` | Historique des changements de classement |
| `Season` | Saison : identifiant, titre, statut, mode de classement, visibilité, libellé des groupes (« Groupe » ou « Catégorie ») |
| `ScoringRuleSet` | Une version de barème (brouillon ou publiée), règles en JSON, numérotée par saison |
| `Enrollment` | Engagement d'un joueur dans une saison : classement de départ, objectif de matchs, groupe |
| `SeasonGroup` | Groupe (équipe) d'une saison : nom unique dans la saison, ordre d'affichage, couleur facultative (palette fermée, `src/groups/colors.ts`). Rangs de groupe et classement des équipes calculés à l'affichage (`src/groups/`) |
| `Match` | Match déclaré : joueur A, joueur B ou adversaire extérieur, score, type, tournoi, statut, classements figés à la validation |
| `PointsEntry` | Points d'un joueur pour un match, avec la version de barème et le détail du calcul |
| `RecalcRun` | Trace d'un recalcul, avec son résumé avant/après |
| `AuditLog` | Journal d'audit, en ajout seul |
| `ClubAppearance` | Nom, sigle, logo et couleurs du club |
| `AppSecret` | Clé de session générée par l'application quand `SESSION_SECRET` n'est pas fourni (spec 016) |

Le classement n'est **pas stocké** : il est recalculé à l'affichage en agrégeant les `PointsEntry` des matchs
validés (`aggregate` puis `rankStandings`). Le profil mental non plus.

## 4. Parcours d'un match

```mermaid
sequenceDiagram
  participant J as Joueur
  participant A as Admin
  participant S as Service matchs
  participant E as Moteur de points
  participant B as Base
  J->>S: déclare (adversaire, score, type)
  S->>E: estimation
  S->>B: Match « en attente »
  A->>S: valide
  S->>B: fixe les classements de référence
  S->>E: computeMatchPoints, pour chaque joueur engagé
  S->>B: PointsEntry (points, version du barème, détail)
  S->>B: AuditLog
```

Un changement de barème ne touche les `PointsEntry` existants que par un **recalcul explicite**
(`RecalcRun`), jamais en silence (constitution, principe V). Règles de calcul : [Le barème expliqué](bareme.md).

## 5. Interface

- Direction visuelle « Court » : barre d'onglets en bas sur mobile, barre latérale à partir de 1024 px.
- **CSS natif** généré depuis `design/tokens.json` (`npm run tokens`), sans framework CSS. Toute nouvelle
  couleur passe par les tokens et par une vérification de contraste (`design/identite.md`).
- Police Poppins et icônes auto-hébergées ; aucune ressource tierce.
- PWA : manifeste généré à partir de la configuration du club, service worker qui ne met en cache ni les pages
  ni l'API.

## 6. Tests

| Niveau | Outil | Portée |
|---|---|---|
| Unitaires | Vitest (`src/**/*.test.ts`) | Moteur de points (**100 %** exigé : lignes, branches, fonctions), profil mental, objectifs, avatars, apparence, export RGPD, origine, secrets |
| Bout en bout | Playwright (`tests/e2e/`, profil mobile) | Accès fermé, parcours complet, objectifs, tournoi, avatar, RGPD, envoi par e-mail, profil mental, en-têtes de déploiement |
| CI | GitHub Actions | Lint, typage, tokens à jour, documentation, unitaires, build, E2E, `docker compose up` |

```bash
npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run test:e2e
```

En local, si le port 3000 est occupé : `E2E_PORT=3100`.

## 7. Développer en local

Prérequis : Node.js 22. PostgreSQL 16 ou plus, ou la base embarquée fournie.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
# autre terminal : PostgreSQL embarqué sur le port 54329
npm run local-db
```

```bash
npx prisma migrate deploy && npm run db:seed && npm run dev
```

Comptes de démonstration : [Installation avec Docker § 1](installation-docker.md#1-démonstration-en-5-minutes).
Toutes les commandes : [Configuration § 3](configuration.md#3-commandes).

## Captures d'écran

Les captures de la documentation (`docs/assets/captures/`) sont générées par Playwright à partir des données
de démonstration, jamais à partir de données réelles.

```bash
# application démarrée en local sur une base de démonstration
npm run docs:captures
```

Par défaut le script vise `http://localhost:3000` ; `DOCS_BASE_URL` permet d'en changer. À relancer quand un
écran illustré change.

### Vidéo de présentation

La vidéo du README (`docs/assets/video/presentation.mp4` et son aperçu `presentation.gif`) est tournée de la
même façon, sur les données de démonstration : `scripts/video/captures.mjs` filme l'application image par image
(téléphone Pixel 7, thème sombre), `scripts/video/composer.html` met en page chaque image (légendes, téléphone,
fondus) et ffmpeg encode le tout.

```bash
# application démarrée en local sur une base de démonstration ; ffmpeg dans le PATH ou dans FFMPEG
npm run docs:video
```

`VIDEO_BASE_URL` permet de viser un autre port local. La scène admin **valide un match** de la file de
démonstration : relancer `npm run db:seed` sur une base neuve pour retrouver un tournage identique.

## 8. Déploiement

Même code, trois façons d'installer :

- [Installation en un clic](installation-simple.md) : bouton « Deploy » Vercel avec l'intégration Neon. Vercel
  lance `npm run vercel-build` ([`scripts/vercel-build.mjs`](../scripts/vercel-build.mjs)) : si
  `DATABASE_URL_UNPOOLED` est présente, `prisma migrate deploy` passe avant `next build`. L'écran
  `/installation` crée ensuite le premier admin. Mises à jour : workflow GitHub `mise-a-jour.yml`, lancé à la
  main par le club, qui remplace le code par la dernière version publiée.
- [Installation avancée Vercel + Neon](DEPLOIEMENT.md) : sans `DATABASE_URL_UNPOOLED` dans Vercel, aucune
  migration automatique ; elles partent du poste de l'exploitant **avant** le déploiement du code qui les
  utilise.
- [Docker](installation-docker.md) : migrations au démarrage du conteneur.

Les migrations sont **additives** : une installation en un clic les applique sans relecture humaine.
