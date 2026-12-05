# Contribuer

Ce projet suit le **Spec-Driven Development** : la spécification est la source de vérité.

1. Lisez la [constitution](.specify/memory/constitution.md) : ses principes sont non négociables
   (zéro donnée personnelle, accès fermé, barème par saison, tests d'abord, accessibilité, identité visuelle).
2. Toute évolution part d'une exigence `FR-xxx` de [spec.md](specs/livrees/001-race-jeunes/spec.md) (à créer ou
   modifier dans la même PR) et d'une tâche de [tasks.md](specs/livrees/001-race-jeunes/tasks.md).
3. **TDD** : écrivez le test (unitaire pour le moteur `src/scoring`, E2E pour un parcours) avant le code.
   Le moteur de points doit rester pur et couvert à 100 %.
4. Une branche et une PR par user story : `feat/us5-validation-groupee`, `fix/…`, `docs/…`.
5. Messages en **Conventional Commits** : `feat: …`, `fix: …`, `docs: …`, `test: …`, `chore: …`.
6. Avant d'ouvrir la PR :

   ```bash
   npm run lint && npm run typecheck && npm run test:coverage && npm run docs:check && npm run build && npm run test:e2e
   ```

7. Interface : utilisez uniquement les tokens (`design/tokens.json` → `npm run tokens`) et les composants
   existants ; joignez des captures Playwright ; vérifiez les contrastes (`design/identite.md`).
8. `main` est protégée : fusion par PR après CI verte et relecture.

## Documentation

La [documentation](docs/README.md) vit dans `docs/`, à côté du code. Les specs disent ce qui a été décidé et
pourquoi ; la documentation dit comment s'en servir.

- Une PR qui change un écran, une règle de calcul, une variable ou une commande corrige le document concerné
  **dans la même PR** : [guide de l'admin](docs/guide-admin.md), [guide du joueur](docs/guide-joueur.md),
  [barème](docs/bareme.md), [configuration](docs/configuration.md), [architecture](docs/architecture.md),
  [données et sécurité](docs/donnees-et-securite.md).
- Une nouvelle fonctionnalité s'ajoute au tableau « Fonctionnalités » du [README](README.md).
- Si un écran illustré change : `npm run docs:captures` (application locale, données de démonstration), et
  `npm run docs:video` si l'écran figure dans la vidéo de présentation.
- `npm run docs:check` vérifie les liens et la version du README ; la CI le lance.

## Journal des versions (CHANGELOG)

Le [CHANGELOG](CHANGELOG.md) alimente la page **« Nouveautés »** de l'application (spec 018) : il s'adresse
d'abord aux joueurs, parents et admins.

```markdown
## [X.Y.Z] — AAAA-MM-JJ

### Nouveautés — Titre court (spec NNN)
- Une puce par changement, en phrase simple ; **gras** pour l'essentiel.

### Corrections
- …

### Technique
- Dépendances, CI, scripts, migrations : jamais affiché dans l'application.
```

- Catégories, dans l'ordre d'affichage : **Nouveautés**, **Améliorations**, **Corrections**, **Sécurité** ;
  **Technique** n'est pas affichée. Le titre après « — » est facultatif.
- Ne sont pas affichés : les références « (spec NNN) » et « (FR-…) », les phrases « Aucune migration. », les
  puces commençant par « **Migration** », les liens (seul leur texte reste).
- `npm run docs:check` refuse une catégorie inconnue, une version de `package.json` absente du CHANGELOG et,
  à partir de la 1.15.0, une version sans aucune entrée visible (au besoin : « Améliorations — Mises à jour
  techniques et de sécurité »).

## Dépendances et vulnérabilités

Veille mise en place par la spec 018 :

- **CI** : chaque PR et chaque push sur `main` lancent `npm audit --omit=dev --audit-level=high`. Une
  vulnérabilité élevée ou critique dans une dépendance de **production** bloque la PR. L'audit complet (outils
  de développement compris) est affiché dans le résumé du job, sans bloquer.
- **Dependabot** : PR de sécurité dès qu'un avis est publié (réglage du dépôt « Dependabot security
  updates ») ; PR de version le lundi, correctifs et mineures regroupés, majeures à part
  ([`.github/dependabot.yml`](.github/dependabot.yml)).
- **En local** : `npm run deps:audit` affiche l'audit de production, l'audit complet et `npm outdated`.

Pour mettre à jour une dépendance :

1. Une branche par lot ; les versions **majeures** une par une, en lisant leur guide de migration.
2. `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run build`, `npm run test:e2e`.
3. Vérification sur le déploiement preview (base Neon `preview`) avant la fusion.
4. Entrée **Sécurité** ou **Améliorations** dans le CHANGELOG : elle apparaît sur la page « Nouveautés ».

Une dépendance transitive vulnérable sans correctif chez son parent peut être forcée par `overrides` dans
`package.json` (exemple : `effect`, imposé par `@prisma/config`), à condition que la suite complète passe.
Retirez l'`overrides` dès que le parent embarque la version corrigée.

## Release

**Chaque évolution poussée en production donne lieu à une release GitHub.** Dans la PR de l'évolution :

1. Version [SemVer](https://semver.org/lang/fr/) dans `package.json` (et `package-lock.json`) ; section
   `## [X.Y.Z] — AAAA-MM-JJ` et lien de version dans le [CHANGELOG](CHANGELOG.md) ; même numéro dans le badge
   de version du [README](README.md) (`npm run docs:check` échoue sinon).
2. Spec passée au statut « Déployée (vX.Y.Z) » et déplacée dans [`specs/livrees/`](specs/README.md).
3. Migration éventuelle appliquée en production **avant** la fusion
   (`npm run db:migrate:remote -- .env.neon.production`, voir [DEPLOIEMENT.md](docs/DEPLOIEMENT.md)).
   Les migrations doivent rester **additives** (ajout de table ou de colonne facultative) : les installations
   en un clic des clubs les appliquent automatiquement au déploiement, sans relecture (spec 016).

Après la fusion et le déploiement Vercel de production prêt :

```bash
gh release create vX.Y.Z --target main --title "Race jeunes X.Y.Z" --notes "…section du CHANGELOG…"
```

La release compte aussi pour les clubs : leur workflow « Mettre à jour Race jeunes » installe la **dernière
version publiée** (le tag `vX.Y.Z` le plus récent), jamais `main`.

Une fois la release créée, supprimez la branche de l'évolution, sur GitHub et en local :

```bash
git push origin --delete <branche> && git branch -d <branche>
```

Ne committez jamais de secret (`.env` est ignoré) ni de donnée réelle de joueur.
