# Journal des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions [SemVer](https://semver.org/lang/fr/).

## [Non publié]

## [1.24.1] — 2026-12-19

### Améliorations — Choix de l'adversaire
- En déclarant un match, la liste de tous les engagés ne s'affiche plus : on tape les premières lettres du
  pseudo et au plus 6 propositions apparaissent (au-delà, le formulaire invite à préciser la recherche). Une
  fois l'adversaire choisi, il reste affiché seul avec un bouton « Modifier ».

## [1.24.0] — 2026-12-19

### Nouveautés — Matchs d'entraînement et matchs libres (spec 027)
- En déclarant un match, le joueur (ou l'admin) choisit d'abord son **type** : **Compétition** (par défaut),
  **Match libre** ou **Entraînement**. Le tournoi et la finale ne concernent que la compétition ; un entraînement
  ne se gagne pas par forfait. Le formulaire rappelle ce que le type rapporte cette saison.
- Le barème a une nouvelle règle **« Matchs libres et entraînement »** : pourcentage des points de match pour
  chaque type (100 % et 50 % pour un nouveau barème), **plafond d'entraînements par semaine** facultatif
  (lundi–dimanche ; au-delà, le match reste valide à 0 point avec la mention « Au-delà du plafond de la
  semaine »), et une case par type pour l'**objectif de matchs** et le **bonus d'assiduité**. Le poids s'applique
  avant le plafond par match ; à 0 %, le type est enregistré mais ne rapporte rien. Réglable dans le simulateur,
  l'aperçu d'impact et la publication, comme les autres règles.
- Les bonus tournoi et titre ne concernent que la compétition.
- Le type apparaît dans « Mes matchs », l'accueil, la file de validation et les matchs validés, avec un filtre
  **« Type de match »** ; le détail du calcul affiche le poids (« Entraînement : 30 × 50 % = 15 pts »).
- L'admin corrige le type d'un match en attente depuis la file de validation (tracé au journal).
- Export des matchs : la colonne `type` donne désormais le type de match (`COMPETITION`, `FREE`, `TRAINING`) ;
  le déroulé (normal, abandon, forfait) passe dans la nouvelle colonne `deroule`. Même changement dans « Mes
  données ». Le filtre « Type » des listes de matchs devient « Déroulé ».

### Technique — Matchs d'entraînement et matchs libres (spec 027)
- **Migration** additive `20261219200000_match_type` : type `MatchType` et colonne `Match.type`
  (`COMPETITION` par défaut). Tous les matchs existants sont des compétitions : aucun point ne change.
- Barème : champ `matchTypes` du JSON, lu `null` (100 % partout, sans plafond) pour un barème antérieur.
- Le poids est appliqué au calcul de chaque match (enregistré dans les points) ; le plafond hebdomadaire est
  appliqué à l'agrégation (`overWeeklyCap`), si bien qu'un match annulé libère sa place sans réécriture.

## [1.23.0] — 2026-12-19

### Nouveautés — Classement par catégorie (spec 023)
- « Nouvelle saison » propose le modèle **« Catégories jeunes »** (U8, U10, U12, U14, U16, U18) : les catégories
  s'ajoutent à la liste des groupes, sans doublon, et restent modifiables avant la création.
- Nouveau réglage par saison, **« Les groupes s'appellent »** : *Groupe* (par défaut) ou *Catégorie*. Avec
  « Catégorie », le classement affiche la rangée **« Catégorie »**, l'accueil indique « Rang · catégorie U12 »,
  « Mes saisons » le « Rang dans la catégorie », l'écran Engagements filtre et place par catégorie (« Sans
  catégorie »), et l'export du classement a les colonnes `categorie` et `rang_categorie`.
- Sur la page d'une saison, **« Ajouter les catégories jeunes »** ajoute les catégories du modèle qui manquent.
- Les catégories restent des groupes de saison : la catégorie d'un joueur est choisie par l'admin, jamais
  calculée (aucune date de naissance). Le changement de libellé est tracé au journal (type « Groupe ») et n'est
  possible que pour une saison en brouillon ou ouverte.

### Technique — Classement par catégorie (spec 023)
- **Migration** additive `20261219160000_group_label` : type `GroupLabel` et colonne `Season.groupLabel`
  (`GROUP` par défaut). Aucune saison existante ne change.
- Bibliothèque pure `src/groups/labels.ts` : tournures de chaque libellé, modèle et fusion sans doublon.

## [1.22.0] — 2026-12-19

### Nouveautés — Bonus titre de tournoi (spec 022)
- En déclarant un match de tournoi, une case **« C'était la finale »** indique la finale.
- Le barème a une nouvelle règle **« Bonus titre »**, désactivée par défaut : *T* points pour un **titre**
  (finale gagnée) et *F* points pour une **finale perdue**. Elle s'ajoute aux points des matchs, au bonus
  d'assiduité et au bonus tournoi, hors plafond par match, et se règle, se simule et se publie comme les autres.
- Une finale par joueur et par tournoi : la première validée. Une finale gagnée par forfait donne le titre ; une
  finale perdue par forfait ne rapporte rien. Entre deux joueurs du club, chacun reçoit son bonus.
- Le détail du calcul liste les titres et finales ; les listes de matchs portent la mention **« Finale »** ;
  l'accueil du joueur et sa fiche (onglet Saisons) affichent le **nombre de titres**.
- L'admin corrige la mention « Finale » d'un match en attente depuis la file de validation. Une **finale en
  double** est signalée dans le tableau de bord et dans la file.
- Exports : colonnes `bonus_titre` et `titres` au classement, `tournoi` et `finale` aux matchs ; « Mes données »
  indique la finale.

### Technique — Bonus titre (spec 022)
- **Migration** additive `20261219120000_match_final` : colonne `Match.final` (faux par défaut).
- Barème : champ `title` (`{ win, final }` ou `null`), lu `null` pour un barème antérieur. Le bonus est calculé à
  l'agrégation (`aggregate`), comme le bonus tournoi : rien n'est stocké dans les points des matchs.

### Technique — Specs
- Specs 027 à 030 en brouillon (matchs d'entraînement et matchs libres, victoire en trois sets, rencontres par
  équipes, investissement à l'entraînement).

## [1.21.0] — 2026-12-07

### Nouveautés — Mode joueur depuis l'administration (spec 026)
- Sur la fiche d'un joueur actif, le bouton **« Voir en mode joueur »** ouvre l'application telle que ce joueur
  la voit, **sans se déconnecter** et sans son mot de passe : idéal pour une démonstration ou pour répondre à
  une question.
- Un **bandeau** reste affiché sur chaque page pendant l'aperçu, avec **« Revenir à l'administration »**, qui
  ramène sur la fiche du joueur.
- L'aperçu est en **lecture seule** : rien n'est enregistré au nom du joueur (match, confirmation, avatar, mot de
  passe, « Mes données »), et ouvrir le règlement ne le marque pas comme lu. L'administration est fermée
  pendant l'aperçu.
- Entrée et sortie tracées au journal, sous le nouveau type **« Mode joueur »**.

### Technique — Mode joueur (spec 026)
- **Migration** additive `20261207120000_view_as_player` : colonne `Session.viewAsUserId` (joueur regardé par
  l'admin de la session, `ON DELETE SET NULL`).
- `getSessionUser` renvoie le joueur regardé avec `viewedBy` = l'admin, si et seulement si la session est celle
  d'un admin et le joueur un joueur actif ; sinon le mode joueur s'arrête de lui-même. Les actions d'écriture
  des joueurs le refusent (`assertNotViewAs`).

## [1.20.0] — 2026-12-06

### Nouveautés — Règlement du club (spec 025)
- Un onglet **« Règlement »** dans le portail des joueurs : la version en vigueur, avec son numéro et sa date,
  imprimable pour un affichage au club.
- Le règlement se lit aussi **sans être connecté** : lien **« Lire le règlement du club »** sur la page de
  connexion et sur l'écran du premier mot de passe, pour les parents et les nouveaux joueurs.
- Quand le club publie une nouvelle version, le joueur voit sur son accueil le bandeau **« Le règlement du club a
  été mis à jour »**, jusqu'à ce qu'il l'ouvre.
- « Mes données » renvoie vers la partie **« Vos données personnelles »** du règlement.
- L'admin rédige le règlement dans **Règlement** (menu de l'administration, ou « Mon compte » sur téléphone) :
  mise en forme simple (titres, listes, gras, italique, liens), **aperçu**, brouillon, publication en
  **versions numérotées** et historique consultable.
- Un **modèle** en trois parties (la compétition, utiliser l'application, vos données personnelles) sert de
  point de départ ; la publication est refusée tant qu'il reste des repères à remplacer (`[Nom du club]`…).

### Technique — Règlement du club (spec 025)
- **Migration** additive `20261206170000_club_rules` : tables `RulesVersion` et `RulesDraft`,
  `User.rulesSeenVersion`.
- Mise en forme par un sous-ensemble fermé de Markdown interprété dans `src/rules/markdown.ts` (module pur,
  couvert à 100 %), rendu par des éléments React : aucun HTML, aucune image, liens `https://` ou internes
  seulement. Aucune nouvelle dépendance.
- Nouveau type de journal « Règlement » ; nouvelle page publique `/reglement-du-club` (liste du proxy).

## [1.19.0] — 2026-12-06

### Nouveautés — Validation automatique des matchs (spec 024)
- Chaque saison a un réglage **« Validation des matchs déclarés »** : **manuelle** (par défaut, comme avant) ou
  **automatique**. Il se choisit à la création de la saison et se modifie sur la page de la saison.
- En validation automatique, un match déclaré par un joueur **compte dès son envoi**, avec le même calcul que
  la validation par l'admin. Le joueur voit « Match enregistré : il compte déjà au classement. »
- Restent en attente, avec leur motif : les **doublons probables** et, si l'option **« Confirmation par
  l'adversaire »** est cochée, les matchs contre un joueur du club, que l'adversaire **confirme** ou **conteste**
  depuis son accueil.
- Passer en automatique ne valide pas les matchs déjà en attente : la page de la saison propose de les
  **valider en lot**.
- L'admin retrouve les matchs **« Validé automatiquement »** dans la liste des matchs validés (avec un filtre)
  et peut les annuler ; le tableau de bord compte ceux validés **depuis son dernier contrôle**. Le journal trace
  le réglage et chaque validation automatique.

### Technique — Validation automatique des matchs (spec 024)
- **Migration** additive `20261206150000_auto_validation` : `Season.validationMode` (manuelle par défaut),
  `Season.opponentConfirmation`, `Match.autoValidated`, `Match.pendingReason`, `User.autoValidatedSeenAt`.
- Décision de validation dans le module pur `src/matches/validation.ts`, couvert à 100 %.

## [1.18.2] — 2026-12-06

### Corrections — Connexion, scores et journal
- Un nouveau joueur qui a **oublié son mot de passe temporaire** n'était plus bloqué sur l'écran « Choisissez
  votre mot de passe » : la page de connexion reste accessible, et l'écran propose « Revenir à la connexion ».
- Le **score d'un match** suit maintenant les règles du tennis pour le match entier : deux sets gagnants, un
  3e set ou un super tie-break seulement à un set partout, et un score d'accord avec « gagné » ou « perdu ».
- En cas d'**abandon**, le set interrompu (par exemple 3/2) peut être saisi tel quel.
- Les **matchs déclarés par les joueurs** apparaissent dans le journal, sous « Match déclaré ».

## [1.18.1] — 2026-12-06

### Corrections — Couleurs des groupes (spec 021)
- La couleur d'un groupe se choisit maintenant **en cliquant sur une pastille de couleur**, et non plus dans une
  liste de noms ; sur la page de la saison, le choix est enregistré dès le clic.
- Les groupes créés avant la v1.17.0 restaient sans couleur : ils prennent désormais la couleur de leur nom
  (« Jaune », « Bleu »…), ou une couleur de la palette.
- Le **classement** (par groupe, général et des équipes) est maintenant dans le **menu de l'admin**. Sur la page
  d'une saison, chaque groupe mène à son classement, et un lien « Voir le classement par groupe » y conduit.

### Technique — Couleurs des groupes (spec 021)
- **Migration** `20261205230000_group_color_backfill` : couleur automatique des groupes sans couleur.

## [1.18.0] — 2026-12-05

### Nouveautés — Filtrer, trier et paginer toutes les listes (spec 020)
- Toutes les listes (classement, mes matchs, joueurs, matchs à valider et traités, journal, saisons,
  engagements) se **trient** d'un clic sur l'en-tête d'une colonne, et se **filtrent** colonne par colonne :
  texte, choix multiples, ou plage de nombres et de dates.
- Les longues listes sont **paginées** : 25 lignes par page (50 ou 100 au choix), avec « 26–50 sur 312 ».
- Sur téléphone, un bouton **« Filtrer et trier »** regroupe tri et filtres, et indique les filtres actifs.
- Dans le classement, les **rangs restent ceux de la saison** même trié ou filtré ; « Voir ma ligne » ouvre
  la bonne page.
- L'adresse garde filtres, tri et page : une liste filtrée se met en favori ou se partage.

### Améliorations — Listes de l'admin (spec 020)
- Après une validation, un refus ou un engagement, l'admin revient sur **la même liste filtrée**.
- La file de validation a une case « Tout cocher » limitée à la page affichée.
- Le journal n'est plus tronqué aux 200 dernières entrées : tout l'historique se parcourt page par page.
- Les **exports CSV** (classement, journal) suivent les filtres et le tri affichés, toutes pages comprises.

### Technique — Listes (spec 020)
Aucune migration.
- Module pur `src/listing/` (état de liste lu dans l'adresse, filtres, tris, pagination), couvert à 100 %.
- Journal et matchs traités filtrés, triés et paginés en base ; les autres listes, en mémoire côté serveur.
- Les pages fonctionnent sans JavaScript (formulaires GET et liens) ; avec JavaScript, les filtres
  s'appliquent pendant la saisie.

## [1.17.0] — 2026-12-05

### Nouveautés — Couleurs des groupes (spec 021)
- Chaque groupe d'une saison peut avoir une **couleur**, choisie dans une palette de 11 couleurs lisibles dans
  les deux thèmes. Le nom du groupe s'affiche sur une **pastille** de sa couleur : puces du classement,
  classement des équipes, accueil, « Saisons », Engagements et fiche joueur.
- **Couleur automatique** à la création : un groupe nommé « Orange » ou « les Verts » prend sa couleur, les
  autres une couleur encore libre. L'admin la change à tout moment tant que la saison n'est pas clôturée.
- « Reprendre les groupes de… » reprend aussi leurs couleurs.

### Technique — Couleurs des groupes (spec 021)
- **Migration** additive `20261205210000_group_color` : colonne `SeasonGroup.color` (clé de palette, `NULL` =
  sans couleur). Les groupes existants restent sans couleur.
- Palette et couleur automatique dans `src/groups/colors.ts` ; tokens `color.group.*` (fond + encre ≥ 4,5:1).

## [1.16.0] — 2026-12-05

### Nouveautés — Groupes et équipes dans une saison (spec 019)
- Une saison peut être courue **en groupes** : l'admin les définit dès la création de la saison (ou les reprend
  d'une saison précédente), puis y répartit les joueurs, un par un ou en lot.
- Chaque groupe a **son propre classement** : le joueur arrive sur son groupe, avec son rang dans le groupe.
- **Classement des équipes** : le total des points des joueurs de chaque groupe, en cours de saison puis en
  **classement final** à la clôture. L'accueil et « Saisons » indiquent le rang de son groupe et de son équipe.
- Le club choisit si les joueurs voient tous les groupes, le général et les équipes, ou leur groupe seulement.
- Le Suivi signale les engagés sans groupe ; l'export CSV du classement indique le groupe, et les équipes ont
  leur propre export.

### Technique — Groupes de saison (spec 019)
- **Migration** additive `20261205190000_season_groups` : table `SeasonGroup`, colonnes `Enrollment.groupId`
  et `Season.groupVisibility`. Les saisons existantes restent sans groupe.
- Logique pure dans `src/groups/` (rangs par groupe, classement des équipes, puces), aucun rang stocké.

## [1.15.0] — 2026-12-05

### Nouveautés — Page « Nouveautés » (spec 018)
- Une page **« Nouveautés »** présente ce que contient la version installée : nouveautés, améliorations,
  corrections et sécurité, puis l'historique des versions précédentes, repliées.
- Le **numéro de version** est affiché en bas de la barre latérale (sur ordinateur) et dans « Mon compte ».
- Après une mise à jour, un **point** sur votre avatar signale qu'il y a du nouveau, jusqu'à ce que vous ayez
  ouvert la page. Ce repère reste sur votre appareil : rien n'est enregistré sur le serveur.

### Sécurité — Mise à jour des composants (spec 018)
- Tous les composants de l'application ont été mis à jour : **aucune vulnérabilité connue** ne subsiste
  (20 relevées sur la version précédente, dont 7 dans le code exécuté en production).
- Un barème de saison ne peut plus contenir plus de surcharges que de couples de classements possibles.

### Technique — Dépendances et veille (spec 018)
Aucune migration.
- Next.js 16 (le `middleware` devient `proxy`), Prisma 7 (adaptateur `pg`, `prisma.config.ts`, plus de moteur
  binaire), Zod 4, Vitest 5 ; mises à jour mineures ; `effect` forcé en 3.22.6 (`overrides`).
- Client Prisma créé à la première requête (le build Docker se fait sans base) ; connexion distante en
  `sslmode=verify-full` explicite (comportement inchangé, avertissement du pilote `pg` levé).
- Node.js 20.19 au minimum (`engines`). Les commandes `db:seed`, `db:seed:volume` et `bootstrap-admin`
  chargent `.env` explicitement : Prisma 7 ne le fait plus.
- CI : `npm audit --omit=dev --audit-level=high` bloquant, audit complet informatif ; Dependabot
  (`.github/dependabot.yml`) ; `npm run deps:audit`. `docs:check` contrôle le format du CHANGELOG.

## [1.14.1] — 2026-11-20

### Corrections
Aucune migration.
- **« Terminer » ferme enfin la fenêtre du nouveau mot de passe** après une réinitialisation : le bouton
  renvoyait vers la page déjà affichée, la fenêtre restait ouverte et le clic semblait sans effet.

## [1.14.0] — 2026-11-15

### Améliorations — Page de connexion revue (spec 017)
Aucune migration.
- **Centrage sur PC** : la connexion, l'installation, le changement de mot de passe et les pages « accès
  refusé », « hors connexion » et « page introuvable » n'étaient pas centrées à partir de 1024 px (elles
  héritaient de la colonne réservée à la barre latérale). Elles le sont désormais.
- **Connexion au centre de la fenêtre**, dans une carte à partir de 600 px de large ; pleine largeur sur
  téléphone. Phrase d'accroche sous le titre.
- **Après une erreur, le pseudo reste saisi** et le curseur va dans le mot de passe.
- **Champ vide signalé sous le champ**, sans requête : un oubli ne compte plus comme un échec de connexion.
- **Avertissement « Verrouillage des majuscules activé »** pendant la saisie du mot de passe.
- Aide **repliée** sous le bouton : « Mot de passe oublié ? », « Pas encore de compte ? ». La mention sur les
  données personnelles reste visible.

## [1.13.0] — 2026-11-15

### Nouveautés — Installation en un clic (spec 016)
Pour qu'un club installe **sa propre** application sans compétence technique. Une installation = un club.
- **Bouton « Deploy »** dans le README : Vercel crée le projet du club et lui associe une base **Neon** gratuite,
  sans URL à recopier. Une seule valeur à choisir : le **code d'installation** (`INSTALL_CODE`).
- **Écran de premier démarrage** `/installation` : tant qu'aucun admin n'existe, la connexion y renvoie. Il
  demande le code, le nom et le sigle du club, puis crée l'admin et le connecte. Il disparaît ensuite (404).
- **Migrations automatiques** au déploiement Vercel quand l'URL directe de la base est fournie
  (`DATABASE_URL_UNPOOLED`, posée par l'intégration Neon). Sans elle, rien ne change : l'installation avancée
  garde ses migrations manuelles.
- **Clé de session automatique** : sans `SESSION_SECRET`, l'application génère sa clé et la conserve en base.
  En Docker, les sessions survivent désormais aux redémarrages.
- **Nom et sigle du club** modifiables dans **Apparence** ; ils priment sur `CLUB_NAME` / `CLUB_SHORT_NAME`.
- **Mises à jour en un clic** pour les clubs : workflow GitHub « Mettre à jour Race jeunes » (onglet Actions),
  qui installe la dernière version publiée. La CI du projet ne tourne plus dans les dépôts des clubs.
- Guide [Installer pour votre club](docs/installation-simple.md) ; la procédure détaillée devient
  « installation avancée ».
- **Migration** `20261115100000_installation` (colonnes `ClubAppearance.clubName` et `clubShortName`, table
  `AppSecret`), additive.

## [1.12.2] — 2026-11-14

### Technique — Préparation du dépôt public
Aucune fonctionnalité nouvelle. Aucune migration.
- Documentation et exemples **anonymisés** : plus aucune mention d'un club ou d'un déploiement réel
  (`docs/DEPLOIEMENT.md`, spec 002). Les libellés de tournois de la démo, des maquettes et du champ « Libellé
  de l'adversaire » utilisent des noms fictifs.
- Captures d'écran régénérées à partir des données de démonstration.
- `SECURITY.md` : signalement privé des vulnérabilités.

## [1.12.1] — 2026-11-14

### Technique — Vidéo de présentation (spec 015)
Aucun changement de l'application. Aucune migration.
- **Vidéo de présentation** en tête du README : 48 secondes qui parcourent l'application côté joueur
  (connexion, accueil, déclaration d'un match, classement, détail du calcul) puis côté admin (validation,
  barème, fiche joueur, apparence). Aperçu animé (GIF) dans la page, MP4 1920×1080 en lien.
- `npm run docs:video` : vidéo régénérée à partir des données de démonstration (Playwright + ffmpeg).

## [1.12.0] — 2026-11-14

### Améliorations — Fiche joueur en onglets (spec 014)
Réorganisation de la fiche d'un joueur côté admin. Aucune fonctionnalité, règle ni donnée nouvelle. Aucune
migration.
- La fiche est découpée en **quatre onglets** : **Profil** (pseudo, classement, étiquettes, historique du
  classement), **Saisons** (engagements et objectif de matchs), **Mental** (profil mental, dans son propre
  onglet) et **Compte** (réinitialisation du mot de passe, données RGPD, désactivation).
- L'onglet est porté par l'adresse (`?onglet=saisons`…) : il se partage, se retrouve avec le bouton Retour, et
  l'on y revient après un enregistrement.
- Chaque onglet ne charge que ses données : le profil mental n'est plus calculé à chaque ouverture de la fiche.
- Guide de l'admin mis à jour.

## [1.11.1] — 2026-11-14

### Technique — Documentation (spec 013)
Aucun changement de l'application. Aucune migration.
- **README** refait : présentation, captures d'écran, fonctionnalités à jour (il datait de la 1.2.1), essai en
  5 minutes, sommaire par lecteur.
- **Documentation dans `docs/`**, lue directement sur GitHub : guide de l'admin, guide du joueur, barème
  expliqué avec exemples chiffrés, installation Docker, configuration (variables et commandes), architecture,
  données personnelles et sécurité. Sommaire : `docs/README.md`. Le guide Vercel + Neon ne change pas.
- `npm run docs:check` (lancé par la CI) : liens de la documentation et version annoncée par le README.
- `npm run docs:captures` : captures d'écran régénérées à partir des données de démonstration.
- `CONTRIBUTING.md` : la mise à jour de la documentation fait partie de chaque PR et de la release.

## [1.11.0] — 2026-11-14

### Nouveautés — Profil mental calculé (spec 012)
- **Fiche joueur (admin)** : nouvelle carte « Profil mental », calculée à partir des scores déjà enregistrés,
  sans rien à saisir : tie-breaks gagnés, sets décisifs gagnés (3e set ou super tie-break), retours après la
  perte du premier set, perfs face à un mieux classé, contre-perfs face à un moins bien classé.
- Chaque indicateur donne le pourcentage, les nombres (« 2 gagnés sur 3 joués ») et la valeur du groupe (tous
  les engagés de la saison). Tableau « D'une saison à l'autre » dès que le joueur a plusieurs saisons.
- Forfaits jamais comptés ; abandons exclus des sets décisifs et des retours. Réservé à l'admin.
- Aucune donnée nouvelle, aucune migration.

### Technique — Outillage
- `npm run db:seed:volume` : jeu de données fictif et volumineux (4 saisons « Démo · … », 64 joueurs étiquetés
  « Jeu de données », environ 1 400 matchs). Ajout seul ; `-- --purge` le retire entièrement.

## [1.10.0] — 2026-11-14

### Améliorations — Ergonomie des écrans d'administration (spec 011)
Même travail que la 1.9.0, appliqué aux écrans admin restants. Aucune fonctionnalité, route ni donnée nouvelle.
Aucune migration.
- **Joueurs** : actions côte à côte, recherche validée depuis le champ, filtres « Statut » et « Étiquette »
  en deux rangées.
- **Fiche joueur** : « Saisons » (objectif de matchs) juste après le profil ; la désactivation du compte a sa
  propre carte en bas de page.
- **Saisons** : regroupement par état (en cours, brouillons, terminées), chiffres en bande, accès sur une ligne.
- **Détail d'une saison** : chiffres en bande, accès « Gérer » en lignes, exports CSV regroupés.
- **Engagements** : la barre « Engager la sélection » n'apparaît que si un joueur est coché ; lignes des engagés
  allégées.
- **Barème** : les quatre onglets de l'éditeur sont visibles sur mobile.
- **Journal** : regroupement par jour sur mobile, détails affichés en français (l'export CSV est inchangé).
- **Matchs validés et refusés** : cartes « tableau de score », comme la file de validation.
- Revue avec captures avant/après : `design/revue-ux/revue-ux-admin-2026-11.html`.

## [1.9.1] — 2026-11-14

### Corrections
- Application installée sur iPhone : le haut de l'écran (logo, accès au compte) n'est plus masqué par la barre
  d'état du téléphone. Le contenu commence désormais sous la zone de l'heure et de l'encoche.

## [1.9.0] — 2026-11-14

### Améliorations — Ergonomie (spec 010, revue UX)
Réorganisation des écrans, sans fonctionnalité, route, règle de calcul ni donnée nouvelle. Aucune migration.
- **Navigation** : « Saisir » est au centre de la barre d'onglets du joueur ; sur grand écran, le compte descend
  en bas de la barre latérale.
- **Accueil** : bilan intégré au bloc « Ma position », écart formulé comme un objectif (« Plus que N pts pour
  rejoindre le Xe »), alerte « en attente » juste dessous, dernier match cliquable ; deux colonnes sur grand écran.
- **Classement** : barre « Ma position » toujours visible sur mobile, avec accès au détail du calcul ; filtres
  en deux rangées libellées.
- **Mes matchs** : bande de chiffres, onglets avec compteurs, regroupement par mois, score en cases ; le badge
  « Validé » n'est plus affiché.
- **Déclarer un match** : trois étapes, adversaire replié une fois choisi, estimation des points dans la barre
  d'envoi. **Le score n'est plus prérempli** (6/4 6/3 auparavant) : il se saisit au clavier ou aux boutons − / +.
- **Admin** : file de validation en cartes « tableau de score » (vainqueur coché), bouton « Valider » en vert,
  barre de sélection affichée seulement quand un match est coché ; « Suivi » avec un indicateur principal.
- **Mon compte** : réglages en lignes, avatar et confidentialité repliables, « Se déconnecter » en bas de page.
- Zones tactiles de 44 px minimum sur mobile, ordinaux en exposant, couleur corail réservée à l'action
  principale et aux perfs.
- Revue et maquettes : `design/revue-ux/revue-ux-2026-11.html`.

## [1.8.0] — 2026-11-13

### Nouveautés — Envoi du mot de passe par e-mail (spec 009)
- Écran de remise du mot de passe (création et réinitialisation) : nouveau bouton **« Envoyer par e-mail »**
  qui ouvre la messagerie de l'admin avec un message prêt (adresse de l'app, pseudo, mot de passe temporaire,
  consignes de première connexion).
- Aucun destinataire pré-rempli : l'application ne demande ni ne conserve aucune adresse e-mail et n'appelle
  aucun service d'envoi (constitution III). Un envoi direct par l'application nécessiterait un amendement.
- Case de confirmation : « J'ai remis, imprimé ou envoyé le mot de passe ».
- Aucune migration.

### Corrections
- `bootstrap-admin` avec `--env-file` : le mot de passe est toujours saisi au clavier ; l'`ADMIN_PASSWORD`
  du `.env` local n'est plus utilisé pour la base distante (ex-PR #4).

## [1.7.0] — 2026-11-13

### Nouveautés — Espace RGPD (spec 008)
- « Mon compte » : nouvelle carte **« Mes données »** listant ce que l'application enregistre sur le compte
  (compte, étiquettes, historique du classement, saisons, matchs, points, actions au journal, sessions), avec
  le nombre d'éléments de chaque catégorie.
- Bouton **« Télécharger mes données »** : fichier JSON (droit d'accès et portabilité) avec le compte, les
  saisons, tous les matchs du joueur présentés de son point de vue, ses points et leur détail, son journal et
  ses sessions. Jamais de mot de passe, de jeton de session ni de donnée d'un autre joueur.
- Fiche joueur (admin) : **« Télécharger ses données (RGPD) »**, y compris pour un compte désactivé.
- Chacun ne télécharge que ses données (contrôle serveur) ; chaque téléchargement est tracé au journal
  (type « Export »). Rectification et effacement : sur demande au club.
- Aucune migration.

## [1.6.0] — 2026-11-13

### Nouveautés — Avatars de profil (spec 007)
- Les « photos de profil » demandées sont remplacées par des **avatars** (constitution III : aucune photo) :
  dans « Mon compte », chacun compose le sien avec **10 pictogrammes** (balle, raquette, trophée…) et
  **8 couleurs**, avec aperçu immédiat ; aucun dépôt de fichier.
- Sans choix : **initiale du pseudo** sur une couleur stable. Retour possible à cet avatar par défaut.
- Avatar affiché à côté du pseudo : en-tête, « Mon compte », accueil, classement, liste et fiche des joueurs.
- Changements tracés au journal d'audit (type « Compte »). Couleurs ajoutées aux tokens (`color.avatar`),
  contrastes dans `design/identite.md` §3.2.
- **Migration** `20261114090000_user_avatar` (colonne `User.avatar`), appliquée en production avant le
  déploiement.

## [1.5.0] — 2026-11-13

### Nouveautés — Bonus tournoi (spec 006)
- En déclarant ou en saisissant un match, case **« Match joué en tournoi »** et **nom du tournoi** (2 à 80
  caractères) ; les noms déjà utilisés dans la saison sont proposés. Casse, accents et espaces sont ignorés
  pour regrouper les matchs d'un même tournoi.
- Nouvelle règle de barème **Bonus tournoi** (onglet « Paramètres », désactivée par défaut) : *P* points par
  victoire à partir de la *N*-ième dans un même tournoi (ex. *N* = 2, *P* = 10 : 2 victoires → 10, 3 → 20).
  Victoires par forfait exclues, hors plafond par match ; visible dans l'impact avant publication.
- Classement : la colonne « Bonus » additionne assiduité et tournois ; le détail du calcul liste chaque
  tournoi ; l'export ajoute `bonus_assiduite` et `bonus_tournoi`. Le nom du tournoi apparaît dans « Mes
  matchs » et dans la file de validation.
- Classement sur téléphone : l'admin ouvre le détail d'un joueur en touchant son pseudo.
- Barème de démonstration 2026 : bonus tournoi activé (2 victoires, 10 pts).
- **Migration** `20261113200000_match_tournament` (colonne `Match.tournament`), appliquée en production avant
  le déploiement.

## [1.4.1] — 2026-11-13

### Améliorations — Objectif de matchs
- Court « L'échange » plus compact sur téléphone (hauteur réduite d'environ 40 %, balle plus petite,
  largeur limitée sur grand écran).

## [1.4.0] — 2026-11-13

### Nouveautés — Objectif de matchs par joueur et par saison (spec 005)
- Sur la fiche d'un joueur, carte « Saisons » : l'admin fixe son **objectif de matchs** pour chaque saison
  (1 à 200, vide = aucun) et voit sa progression ; lecture seule une fois la saison clôturée.
- Sur l'accueil du joueur : **« n / objectif matchs »** et **« L'échange »** : la balle traverse un court en
  terre battue à mesure qu'il joue (service, filet, service adverse, point), avec palier, message
  d'encouragement et matchs en attente en pointillés. Comptent les matchs validés hors forfaits ; aucun effet sur les points.
- Modifications tracées au journal d'audit (type « Engagement »).
- **Migration** `20261113180000_enrollment_match_goal` (colonne `Enrollment.matchGoal`), appliquée en production
  avant le déploiement.

## [1.3.0] — 2026-11-13

### Nouveautés — Apparence du club (specs 003 et 004)
- Nouvelle page admin **Apparence** (`/admin/apparence`, accessible depuis « Mon compte ») :
  - **logo** du club déposé par l'admin (PNG, JPEG, WebP ou SVG, 512 Ko au plus, type contrôlé d'après le
    contenu), utilisé dans les deux thèmes, sur la connexion, la fiche imprimable et comme icône de l'appli ;
    retour au logo par défaut en un clic ;
  - **4 couleurs** (accent et action, thèmes sombre et clair), avec aperçu en direct et **refus** de toute
    couleur dont le contraste WCAG 2.1 est insuffisant ; retour aux couleurs par défaut en un clic.
- Priorité du logo : logo déposé, puis `BRAND_LOGO` / `BRAND_LOGO_LIGHT`, puis logo du projet.
- Logo servi par l'appli (`/club-logo`), public, sous une CSP qui interdit tout script.
- Changements tracés au journal d'audit (nouveau type « Apparence »).
- **Migration** `20261113120000_club_appearance` (nouvelle table `ClubAppearance`), appliquée en production avant le
  déploiement (`npm run db:migrate:remote`).

## [1.2.1] — 2026-11-09

### Améliorations — Couleurs
- Nouvelle palette sur deux couleurs principales : **bleu marine `#1F2B42`** et **terre battue `#BA6735`**.
  Accents dérivés et accessibles (WCAG AA) : terre battue claire `#EBB08C`, vive `#E28C57`, foncée `#9C4F22`.
- Icône de l'application, logo, bannière, couleur de thème et maquettes mis à jour ; contrastes recalculés
  dans `design/identite.md`.

## [1.2.0] — 2026-11-08

### Technique — Mise en production Vercel + Neon
- Procédure complète dans `docs/DEPLOIEMENT.md` : Neon (Francfort), Vercel (région `fra1`), variables par
  environnement, premier admin, rollback, sauvegardes, limites des offres gratuites.
- Base : URL poolée pour l'application, URL directe (`DATABASE_URL_UNPOOLED`) pour les migrations,
  SSL imposé, relance automatique au réveil à froid de Neon, rôle applicatif `race_app` sans DDL.
- `npm run db:migrate:remote` : migrations avec confirmation, refus des migrations destructives sans option.
- Seed de démonstration interdit en production ; mot de passe du premier admin saisi de façon masquée.

### Sécurité
- Nouvelle variable obligatoire en production : `SESSION_SECRET` (HMAC des sessions et des compteurs
  anti-abus). **Les sessions existantes sont invalidées** à la mise à jour.
- Écritures d'une autre origine refusées par le middleware (403), HSTS, API en `no-store`, service worker
  qui ne met jamais l'API en cache.

## [1.1.0] — 2026-11-08

### Nouveautés — Marque blanche
- Plus aucune référence à un club particulier : nom de l'app, nom et sigle du club, logos (thèmes sombre et clair)
  se configurent par variables d'environnement (`APP_NAME`, `CLUB_NAME`, `CLUB_SHORT_NAME`, `BRAND_LOGO`,
  `BRAND_LOGO_LIGHT`), lues à l'exécution, sans rebuild.
- Manifeste PWA généré dynamiquement à partir de cette configuration.
- Valeurs neutres par défaut (« Race jeunes », logo du projet).

## [1.0.0] — 2026-11-07

Première version de la Race jeunes.

### Nouveautés — Accès et comptes
- Connexion par **pseudo + mot de passe**, seule page publique ; **aucune inscription libre** (tests E2E dédiés).
- Comptes créés **uniquement par l'admin**, unitairement ou par **import CSV** (`pseudo;classement`) ;
  mot de passe temporaire aléatoire **affiché une seule fois**, fiche imprimable.
- **Changement de mot de passe obligatoire** à la première connexion et après réinitialisation.
- Désactivation / réactivation avec **coupure immédiate des sessions** ; un compte avec historique n'est jamais supprimé.
- Anti-abus : message d'erreur unique, verrouillage 15 min (5 échecs par pseudo, 20 par origine réseau).
- Premier admin créé par **bootstrap** (variables d'environnement ou CLI).

### Nouveautés — Saisons et barèmes
- Saisons identifiées par un **identifiant stable** et un titre, indépendantes de l'année civile ;
  cycle brouillon → ouverte → clôturée → archivée (réouverture exceptionnelle tracée).
- **Barème propre à chaque saison**, versionné : points par écart d'échelons, table complète par couple
  de classements, non-classés, forfait, plafond par match, bonus d'assiduité.
- Duplication indépendante du barème d'une saison précédente.
- Éditeur avec **validation en direct**, **simulateur**, **aperçu d'impact** et **recalcul explicite**
  enregistré dans le journal d'audit — jamais de recalcul silencieux.
- Engagements individuels ou en lot (sélection par étiquette), classement de départ figé ou évolutif.

### Nouveautés — Matchs et classement
- Saisie **en bord de court** (mobile) : adversaire du club ou extérieur, sets, forfait/abandon,
  **estimation des points en direct** ; validation, refus motivé, annulation par l'admin ; doublons signalés.
- Classement par saison (points, perfs, victoires, ex æquo), filtres par étiquette et série, visibilité réglable.
- Espace joueur : tableau de bord, **détail du calcul de chaque match**, saisons passées.
- Suivi admin : matchs à valider, anomalies, mots de passe temporaires non changés, engagés sans match ;
  **exports CSV** ; **journal d'audit** filtrable.

### Technique
- Moteur de points en **bibliothèque pure**, couverture **100 %**, tests sur deux barèmes différents.
- Next.js 15, PostgreSQL 16, Prisma 6, argon2id, sessions serveur révocables, CSP `default-src 'self'`.
- **Zéro donnée personnelle**, aucune ressource externe (Poppins et icônes auto-hébergées).
- PWA installable, thèmes sombre et clair, identité visuelle « Court » (direction B des maquettes), contrastes WCAG AA.
- `docker compose up` avec données de démonstration (deux saisons, deux barèmes, 20 pseudos).
- CI GitHub Actions : lint, typage, tests unitaires, E2E Playwright, démarrage Docker.
- Logo et bannière du projet.

[Non publié]: https://github.com/kinola2605/race-jeunes/compare/v1.16.0...HEAD
[1.16.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.16.0
[1.15.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.15.0
[1.14.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.14.1
[1.14.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.14.0
[1.13.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.13.0
[1.12.2]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.12.2
[1.12.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.12.1
[1.12.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.12.0
[1.11.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.11.1
[1.11.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.11.0
[1.10.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.10.0
[1.9.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.9.1
[1.9.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.9.0
[1.8.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.8.0
[1.7.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.7.0
[1.6.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.6.0
[1.5.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.5.0
[1.4.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.4.1
[1.4.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.4.0
[1.3.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.3.0
[1.2.1]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.2.1
[1.2.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.2.0
[1.1.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.1.0
[1.0.0]: https://github.com/kinola2605/race-jeunes/releases/tag/v1.0.0
