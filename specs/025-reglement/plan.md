# Plan — Règlement du club

**Spec** [spec.md](spec.md) · **Branche** `claude/025-reglement-2afba2` · **Version visée** 1.21.0 · **Part de** la
spec 024 (PR #16, v1.20.0), elle-même partie de la 022 (PR #15) et de la #14.

## 1. Données

Migration additive `prisma/migrations/20261206170000_club_rules` (horodatage postérieur à celui de la 024) :

| Table / colonne | Rôle | Exigence |
|---|---|---|
| `RulesVersion` (`version` unique, `content`, `publishedAt`, `publishedById`, `publishedByPseudo`) | Versions publiées, en ajout seul, numérotées à partir de 1 | FR-2503 |
| `RulesDraft` (ligne unique `id = "club"`, `content`, `basedOn`, `updatedAt`, `updatedByPseudo`) | Brouillon unique du club | FR-2503 |
| `User.rulesSeenVersion INT NULL` | Dernière version lue par le joueur (bandeau de mise à jour) | FR-2512 |

Pas de lien avec une saison (C-2501). `rulesSeenVersion` n'est qu'un numéro : il figure dans l'export « Mes
données » (spec 008) au titre du compte.

## 2. Bibliothèque pure — `src/rules/`

Aucune nouvelle dépendance : un moteur Markdown complet (marked, markdown-it…) accepterait du HTML et des
images qu'il faudrait ensuite retirer. On écrit un **sous-ensemble fermé**, interprété en arbre, puis rendu
par des éléments React (échappement automatique, jamais `dangerouslySetInnerHTML`). Couvert à 100 %.

| Fonction | Rôle | Exigence |
|---|---|---|
| `parseRules(text)` | Texte → blocs : `#` titre de niveau 1, `##` niveau 2, paragraphes, listes `- ` et `1. ` ; en ligne : `**gras**`, `*italique*`, `[texte](lien)`. Tout le reste reste du texte. | FR-2501 |
| `isAllowedHref(href)` | `https://…`, chemin interne `/…` (pas `//`) ou ancre `#…` ; tout le reste refusé (`http:`, `javascript:`, `data:`…) | FR-2501, § 6 |
| `checkRules(text)` | Erreurs bloquantes pour l'enregistrement et la publication : plus de 30 000 caractères (avec l'excédent), HTML, image, lien interdit | FR-2501, FR-2502 |
| `placeholders(text)` | Repères `[…]` restants (hors liens), sans doublon | FR-2505 |
| `checkPublishable(text)` | `checkRules` + repères + « au moins un titre et un paragraphe » | FR-2505, § 6 |
| `headingId(text)` | Ancre stable d'un titre (`vos-donnees-personnelles`) | FR-2514 |
| `RULES_TEMPLATE` | Modèle en trois parties, repères `[Nom du club]`, `[adresse e-mail de contact du club]`, `[durée de conservation]`… | FR-2504 |
| `formatVersion(v, date)` | « Version 3 du 12 janvier 2027 » | FR-2510 |

Le rendu est défensif même si la validation est contournée : un lien interdit est rendu comme texte, une
balise ou une image restent du texte affiché tel quel.

## 3. Service — `src/server/services/rules.ts`

`publishedRules()`, `rulesVersions()`, `rulesVersion(n)`, `rulesDraft()`, `saveRulesDraft(admin, text)`,
`publishRules(admin, text)` (le texte est d'abord enregistré comme brouillon, puis contrôlé : un refus garde le
texte), `discardRulesDraft(admin)`, `draftFromVersion(admin, n)`, `markRulesSeen(user, version)`,
`rulesUpdateFor(user)` (vrai si une version plus récente que celle lue existe). Contrôle admin côté serveur sur
chaque écriture. Journal : nouveau type **« Règlement »** (`AuditType`, `AUDIT_TYPES`) — « Brouillon
enregistré », « Version N publiée », « Brouillon abandonné », « Brouillon repris de la version N » (FR-2506).

## 4. Écrans

| Route | Accès | Contenu |
|---|---|---|
| `/admin/reglement` | admin | Rappel « aucune donnée personnelle », éditeur (barre d'outils : titres, gras, italique, listes, lien), compteur de caractères, **aperçu** rendu par le même composant que la lecture, boutons Enregistrer / Publier / Abandonner, « Partir du modèle » quand rien n'existe, historique des versions |
| `/admin/reglement/version/[n]` | admin | Version en lecture seule, « Repartir de cette version » |
| `/reglement` | joueur, admin | Version en vigueur, « Version N du … », bouton Imprimer ; marque la version comme lue |
| `/reglement-du-club` | public | Même texte, sans navigation ni autre donnée, lien retour vers la connexion ; ajoutée à la liste publique de `src/proxy.ts` |

- Navigation : entrée **Règlement** (icône `book`) pour le joueur (6ᵉ entrée) et pour l'admin après « Journal ».
  Sur téléphone, libellé court « Règles » (C-2504) : le libellé complet reste dans le nom accessible.
- Connexion et premier mot de passe : lien « Lire le règlement du club » si une version est publiée (FR-2511, FR-2513).
- Accueil joueur : bandeau « Le règlement du club a été mis à jour » tant que la version publiée n'est pas lue (FR-2512).
- Mon compte → Mes données : lien vers `/reglement#vos-donnees-personnelles` (FR-2514).
- Impression : la feuille `@media print` existante masque la navigation ; la page masque aussi ses boutons (FR-2515).

## 5. Tests

- Unitaires (`src/rules/*.test.ts`) : syntaxe, liens (`https://`, interne, ancre ; `http://`, `javascript:`,
  `//`, `data:` refusés), `<script>`, `<img>`, `![image](…)`, limite de 30 000, repères, modèle (trois parties,
  repères présents, aucune adresse réelle), ancres, formatage de la version.
- E2E `tests/e2e/reglement.spec.ts` : modèle → publication refusée (repères listés) → publication → lecture
  joueur (numéro, date) → bandeau puis disparition → page publique depuis la connexion, sans accès au reste →
  contenu hostile rendu comme texte → affichage à 375 px de la barre du joueur.

## 6. Choix par défaut (à confirmer par le club)

C-2501 à C-2504 appliqués tels quels (un seul règlement, pas d'acceptation, modèle RGPD à relire par le club,
libellé court « Règles » sur téléphone). Syntaxe : Markdown simplifié, avec une barre d'outils qui l'écrit pour
l'admin.
