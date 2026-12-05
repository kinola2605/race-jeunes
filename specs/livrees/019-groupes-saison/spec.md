# Spécification — Groupes de joueurs dans une saison

**Branche** `feat/019-groupes-saison` · **Créée** 2026-12-05 · **Statut** Déployée (v1.16.0, 2026-12-05) — décisions G-01 à G-07
validées le 2026-12-05 · **Plan** [plan.md](plan.md) · **Origine** demande du mainteneur : « pouvoir créer des groupes de joueurs dans une saison »

> Ce document décrit le **quoi** et le **pourquoi**. La constitution reste la règle
> (`.specify/memory/constitution.md`) ; les exigences existantes sont dans `specs/livrees/001-race-jeunes/spec.md`
> (références `FR-xxx`). Les décisions sont listées en § 8.

## 1. Besoin

Une saison réunit aujourd'hui tous ses engagés dans **un seul classement**. Dans un club, la Race des jeunes
mélange pourtant des publics qui ne jouent pas la même course : mini-tennis et ados, loisir et compétition,
débutants classés 40/NC et joueurs en 15/x. Un 40 de 9 ans n'a aucune chance de figurer en haut d'un classement
où apparaît un 15/2 de 16 ans ; le club veut des **classements séparés**, avec un podium par groupe.

Ce qui existe ne suffit pas :

- **Les étiquettes** (FR-020, FR-121) sont attachées au **joueur**, pour toujours, et ne servent qu'à filtrer.
  Un joueur peut en avoir plusieurs, elles survivent d'une saison à l'autre (« Groupe B » l'an dernier reste
  « Groupe B » cette année), et le rang affiché dans un classement filtré reste le rang **général** (on voit
  « 12e » en tête de la liste filtrée, pas « 1er »).
- **Le filtre par série** (FR-121) découpe d'après le classement FFT, pas d'après les groupes d'entraînement
  ou les catégories que le club définit.
- **Créer une saison par groupe** contourne le problème, mais multiplie les barèmes à tenir à jour, oblige le
  joueur à choisir la bonne saison pour déclarer un match, et fait perdre les matchs entre deux groupes.

Le besoin est donc : **dans une saison, répartir les engagés en groupes définis par l'admin, chacun avec son
propre classement et ses propres rangs**, en gardant un seul barème, une seule déclaration de match et, si le
club le souhaite, le classement général.

## 2. Personas concernés

- **Admin** : crée les groupes d'une saison, y répartit les engagés, déplace un joueur en cours de saison.
- **Joueur** (et parent qui suit sur le compte du joueur) : voit son groupe, son rang dans le groupe, le
  classement de son groupe.
- **Enseignant** qui consulte avec un compte admin : affiche le podium d'un groupe à la remise des prix,
  exporte le classement d'un groupe.

## 3. User stories

- **US-G1** — En tant qu'admin, je crée, renomme, réordonne et supprime les groupes d'une saison
  (ex. « Orange », « Vert », « Compétition »).
- **US-G2** — En tant qu'admin, je place les engagés dans un groupe : un par un, en lot, ou à partir d'une
  étiquette existante, y compris au moment de l'engagement.
- **US-G3** — En tant qu'admin, je déplace un joueur d'un groupe à un autre en cours de saison, sans perdre
  ses points ni ses matchs.
- **US-G4** — En tant que joueur, le classement s'ouvre sur **mon groupe**, avec mon rang **dans le groupe** ;
  je peux consulter les autres groupes (et le général) si la saison le permet.
- **US-G5** — En tant que joueur, mon accueil indique mon groupe et mon rang dans ce groupe.
- **US-G6** — En tant qu'admin, j'exporte le classement d'un groupe ou de toute la saison avec une colonne
  « Groupe », et je retrouve chaque changement dans le journal d'audit.
- **US-G7** — En tant qu'admin, en créant une nouvelle saison, je reprends les groupes d'une saison existante
  (mêmes noms, même ordre) au lieu de les ressaisir.
- **US-G8** — En tant que joueur, parent ou admin, quand la saison a des groupes, je vois le **classement des
  équipes** (total des points des joueurs de chaque groupe) pendant la saison, puis le **classement final des
  équipes** à sa clôture (ajout du mainteneur, 2026-12-05).

## 4. Exigences fonctionnelles

### 4.1 Groupes d'une saison

| ID | Exigence | Écran |
|---|---|---|
| FR-1900 | Un **groupe** appartient à **une saison**. Il a un **nom** (2 à 40 caractères, unique dans la saison sans distinction de casse ni d'accents) et une **position** (ordre d'affichage). Une saison a de 0 à 20 groupes. Une saison **sans groupe** fonctionne exactement comme en v1.14. | Saison (admin) |
| FR-1901 | Sur la page d'une saison, une carte **« Groupes »** liste les groupes dans l'ordre, avec leur nombre d'engagés, et permet d'en **ajouter**, **renommer**, **monter / descendre** et **supprimer**. Le champ de nom affiche l'avertissement « Ne saisissez aucune donnée personnelle (nom réel, etc.) » (constitution III). | Saison (admin) |
| FR-1902 | Supprimer un groupe ne supprime ni joueur, ni engagement, ni match : ses membres deviennent **« Sans groupe »**. La suppression d'un groupe non vide demande une confirmation qui indique le nombre de joueurs concernés. | Saison (admin) |
| FR-1903 | Les groupes se gèrent tant que la saison est **en brouillon ou ouverte** ; en saison clôturée ou archivée, ils sont en lecture seule (règle FR-043, vérifiée côté serveur). | — |
| FR-1904 | Les groupes se **définissent dès la création de la saison**, dans l'admin : le formulaire « Nouvelle saison » contient une section **« Groupes »** où l'admin saisit les noms dans l'ordre voulu (ajouter, retirer, monter / descendre, mêmes règles de nom que FR-1900, même avertissement données personnelles). La section est facultative : vide, la saison est créée sans groupe. La saison et ses groupes sont créés **en une seule opération** (tout ou rien). | Nouvelle saison |
| FR-1905 | Dans cette même section, l'admin peut **pré-remplir** la liste avec les groupes d'une saison existante (noms et ordre, **sans** les membres), sur le modèle de la duplication du barème (FR-040), puis la modifier avant de valider. | Nouvelle saison |

### 4.2 Appartenance

| ID | Exigence | Écran |
|---|---|---|
| FR-1910 | Un engagé appartient à **au plus un groupe** dans une saison (voir G-01). Un engagé sans groupe figure dans **« Sans groupe »**. L'appartenance est attachée à l'**engagement** : elle disparaît si le joueur est retiré de la saison et n'a aucun effet sur les autres saisons. | — |
| FR-1911 | Sur l'écran **Engagements**, la liste des engagés affiche le groupe de chacun et se filtre par groupe. Une action en lot **« Placer dans le groupe… »** s'applique aux engagés cochés (choix d'un groupe ou de « Sans groupe »). | Engagements |
| FR-1912 | Lors de l'engagement (individuel ou en lot, FR-080), l'admin peut choisir directement le groupe des joueurs engagés. | Engagements |
| FR-1913 | **Depuis une étiquette** : la sélection rapide par étiquette existante (FR-080) coche les joueurs portant l'étiquette, qu'il suffit ensuite de placer dans un groupe. Aucune synchronisation automatique : modifier une étiquette plus tard ne change pas le groupe. | Engagements |
| FR-1914 | Sur la **fiche joueur** (onglet Saisons, spec 014), chaque engagement affiche le groupe et permet de le changer pour une saison en brouillon ou ouverte. | Fiche joueur |
| FR-1915 | **Changer de groupe** en cours de saison est permis. Points, matchs et perfs du joueur sont **inchangés** (ils sont individuels) : il apparaît simplement dans le classement de son nouveau groupe avec tout son total. Aucun recalcul n'est nécessaire. | — |

### 4.3 Classement

| ID | Exigence | Écran |
|---|---|---|
| FR-1920 | Quand la saison a des groupes, le classement affiche une rangée **« Groupe »** (puces, comme les filtres actuels) : un choix par groupe dans l'ordre défini, puis « Sans groupe » s'il contient au moins un engagé, puis **« Général »** (voir G-03). | Classement |
| FR-1921 | Dans le classement d'un groupe, le **rang est calculé à l'intérieur du groupe** (1er, 2e…) avec les règles de départage de FR-120 (points, perfs, victoires, puis rang partagé). Le classement général garde le rang de toute la saison. | Classement |
| FR-1922 | Le classement d'un **joueur** s'ouvre sur **son groupe** ; celui d'un **admin**, sur le premier groupe (ou « Général » si la saison n'a pas de groupe). Le groupe choisi figure dans l'adresse de la page (lien partageable, retour arrière). | Classement |
| FR-1923 | Les filtres existants par **étiquette** et par **série** (FR-121) s'appliquent **à l'intérieur** du groupe affiché ; comme aujourd'hui, ils filtrent sans renuméroter les rangs. | Classement |
| FR-1924 | La **visibilité** de la saison (FR-123) s'applique à l'identique dans chaque groupe : « engagés seulement » réserve tous les groupes aux engagés, « chacun son rang » montre au joueur son seul rang, **dans son groupe**. Paramètre supplémentaire de la saison (G-02) : **« Les joueurs voient : tous les groupes / leur groupe seulement »** (par défaut : tous les groupes). | Classement, Saison (admin) |
| FR-1925 | La barre « Ma position » (spec 010) et le détail du calcul (FR-122) indiquent le rang **dans le groupe** quand un groupe est affiché. | Classement |
| FR-1926 | « Mes saisons » (FR-126) affiche pour chaque saison passée le groupe et le **rang final dans le groupe**, en plus du rang général si la saison le montre. | Mes saisons |

### 4.4 Accueil, matchs, suivi

| ID | Exigence | Écran |
|---|---|---|
| FR-1930 | Le tableau de bord du joueur (FR-124) affiche le **nom de son groupe** et son **rang dans le groupe** (ex. « 3e du groupe Vert · 14e au général »). Sans groupe, rien ne change. | Accueil |
| FR-1931 | La déclaration et la saisie de match sont **inchangées** : un match entre deux joueurs de groupes différents est permis et compte pour chacun dans son groupe, avec le barème unique de la saison (G-04). La liste des adversaires reste celle de tous les engagés de la saison. | Matchs |
| FR-1932 | L'**export CSV** du classement (FR-141) comporte une colonne **« Groupe »** et le **rang dans le groupe** ; il peut être limité à un groupe (export du groupe affiché). | Export |
| FR-1933 | Le **journal d'audit** (FR-142) trace, sous le type « Groupe » : création, renommage, réordonnancement, suppression (avec le nombre de membres libérés), et chaque changement d'appartenance (joueur, ancien groupe → nouveau groupe, en lot : un événement par lot avec la liste des pseudos). | Journal |
| FR-1934 | L'**espace RGPD** (spec 008) inclut, pour chaque engagement, le nom du groupe. | Mes données |
| FR-1935 | Le **tableau de bord admin** (FR-140) signale, pour une saison ouverte qui a des groupes, les **engagés sans groupe** (anomalie à corriger, avec un lien vers Engagements filtré sur « Sans groupe »). | Tableau de bord admin |

### 4.5 Classement des équipes (ajout du 2026-12-05)

Demande du mainteneur : « classement par équipe nécessaire au sein d'une saison si la saison a été créée avec des
groupes », avec le résultat **en cours de saison** et **à la fin de la saison**. Chaque groupe est une équipe.

| ID | Exigence | Écran |
|---|---|---|
| FR-1940 | Dans une saison qui a des groupes, chaque groupe forme une **équipe**. Son **total** est la somme des points de ses **membres actuels** ; un joueur déplacé apporte tous ses points à sa nouvelle équipe (FR-1915), les engagés sans groupe ne comptent pour aucune équipe. Les équipes sont classées par total décroissant ; à total égal, elles partagent le rang (affichées dans l'ordre des groupes). Le nombre de joueurs, de victoires et de perfs de chaque équipe est affiché. | — |
| FR-1941 | Le classement affiche une puce **« Équipes »** après « Général » : la liste des équipes avec rang, nom, nombre de joueurs, victoires, perfs et total ; l'équipe du joueur est mise en avant. Saison **ouverte** : « Classement des équipes » (résultat en cours, mis à jour à chaque match validé). Saison **clôturée ou archivée** : « Classement final des équipes », figé avec les points de la clôture. | Classement |
| FR-1942 | L'**accueil** du joueur indique le rang de son équipe (« Équipe Verte : 2e sur 5 · 7 230 pts ») ; **« Mes saisons »** indique le rang de l'équipe, « classement final de l'équipe » pour une saison terminée. | Accueil, Mes saisons |
| FR-1943 | L'admin **exporte** le classement des équipes en CSV (rang, équipe, joueurs, matchs, victoires, perfs, points). | Export |
| FR-1944 | Visibilité : la puce « Équipes » et les rangs d'équipe suivent le réglage des groupes (FR-1924) : visibles des joueurs en « tous les groupes », **masqués** en « leur groupe seulement » ; l'admin les voit toujours. La visibilité de la saison (FR-123, « engagés seulement ») s'applique aussi. | Classement |

## 5. Critères d'acceptation (Given / When / Then)

1. **Given** une saison ouverte sans groupe, **when** l'admin crée « Orange » puis « Vert », **then** la carte
   Groupes les liste dans cet ordre avec « 0 engagé », et le journal trace deux créations.
2. **Given** 6 engagés dont 3 étiquetés « Mini », **when** l'admin coche par l'étiquette « Mini » et choisit
   « Placer dans le groupe… Orange », **then** les 3 sont dans Orange, les 3 autres dans « Sans groupe », et le
   tableau de bord admin signale 3 engagés sans groupe.
3. **Given** Orange = {A 40 pts, B 25 pts, C 25 pts même perfs et victoires} et Vert = {D 90 pts}, **when** on
   affiche Orange, **then** A est 1er, B et C sont 2es ex aequo ; au Général, D est 1er et A 2e.
4. **Given** le joueur B (groupe Orange), **when** il ouvre le classement, **then** Orange est affiché, la
   barre « Ma position » indique « 2e », et son accueil affiche « 2e du groupe Orange ».
5. **Given** un match validé entre A (Orange) et D (Vert), **then** chacun reçoit ses points selon le barème
   de la saison et le match apparaît dans le classement de son groupe respectif.
6. **Given** A a 40 points dans Orange, **when** l'admin le place dans Vert, **then** A apparaît dans Vert avec
   40 points, Orange est renuméroté, aucun recalcul n'est lancé, le journal trace « A : Orange → Vert ».
7. **Given** un groupe « Vert » de 4 joueurs, **when** l'admin le supprime et confirme, **then** les 4 joueurs
   passent dans « Sans groupe », leurs points sont inchangés, le journal trace la suppression « 4 membres ».
8. **Given** une saison au réglage « leur groupe seulement », **when** un joueur d'Orange ouvre le
   classement, **then** il ne voit que la puce Orange (ni les autres groupes, ni Général) ; l'admin voit tout.
9. **Given** une saison clôturée, **then** la carte Groupes et l'action « Placer dans le groupe… » sont absentes,
   et une requête directe de modification est refusée par le serveur.
10. **Given** la saison 2026 avec Orange, Vert, Compétition, **when** l'admin crée 2027 en reprenant ses
    groupes, **then** 2027 a les trois groupes dans le même ordre et aucun membre.
11. **Given** le formulaire « Nouvelle saison », **when** l'admin saisit les groupes « Mini », « Ados » puis
    remonte « Ados » et valide, **then** la saison est créée avec Ados puis Mini, sans membre, et le journal
    trace la création de la saison avec ses deux groupes. Avec deux noms identiques (« mini » / « Mini »), rien
    n'est créé et le formulaire réaffiche la saisie avec un message.

12. **Given** Jaune = {A 100 pts, B 50 pts}, Bleue = {C 150 pts}, Verte sans joueur et D sans groupe (30 pts),
    **when** on ouvre la puce « Équipes », **then** Jaune et Bleue sont 1res ex aequo avec 150 pts, Verte est 3e avec
    0 pt, et les 30 pts de D ne comptent pour aucune équipe. Après la clôture, le titre devient « Classement final
    des équipes ».

## 6. Cas limites

| Cas | Comportement |
|---|---|
| Nom vide, < 2 ou > 40 caractères, ou déjà pris dans la saison (casse et accents ignorés) | Refusé avec un message ; rien n'est modifié. |
| 21e groupe | Refusé : « 20 groupes au plus par saison ». |
| Groupe vide | Affiché à l'admin ; masqué des puces côté joueur. |
| Tous les engagés sans groupe alors que la saison a des groupes | Seuls « Sans groupe » et « Général » s'affichent côté joueur ; le tableau de bord admin signale l'anomalie. |
| Joueur retiré de la saison (FR-081) | Son appartenance disparaît avec l'engagement. |
| Saison « chacun son rang » (visibilité SELF) | Le joueur voit uniquement sa ligne, avec son rang dans son groupe. |
| Saison rouverte exceptionnellement (FR-041) | Les groupes redeviennent modifiables le temps de la réouverture. |
| Saison archivée consultée dans « Mes saisons » | Groupe et rang final affichés tels qu'à la clôture (calculés sur les points figés). |

## 7. Hors périmètre

- **Barème propre à chaque groupe** : la saison garde un barème unique (constitution V). Un groupe qui doit
  compter différemment relève d'une saison distincte. À rouvrir si le club le demande (G-04).
- **Objectif de matchs par groupe** : l'objectif reste individuel (spec 005). Une action « appliquer cet
  objectif à tout le groupe » pourrait être ajoutée plus tard.
- **Rôle enseignant / responsable de groupe** qui ne voit et ne valide que son groupe : dépend de EV-01
  (spec 002), non livré.
- **Rencontres par équipes** (groupe contre groupe, matchs d'équipe) : non demandé. Le classement des équipes
  (§ 4.5) additionne les points individuels, sans match d'équipe.
- **Répartition automatique** (par série de classement, par étiquette, en nombre égal) : la sélection par
  étiquette (FR-1913) couvre le cas courant ; à reconsidérer à l'usage.
- **Restreindre les adversaires au groupe** lors de la déclaration de match : non retenu (G-04).

## 8. Décisions

Proposées par défaut, **validées par le mainteneur le 2026-12-05**.

| ID | Question | Décision | Alternative écartée |
|---|---|---|---|
| G-01 | Un joueur peut-il être dans **plusieurs groupes** d'une même saison ? | **Non, un seul** : les groupes forment des classements séparés, un joueur ne court qu'une course. Les regroupements multiples restent le rôle des étiquettes. | Plusieurs groupes (chevauchants) : complexifie la barre « Ma position » et l'accueil. |
| G-02 | Les joueurs voient-ils les **autres groupes** ? | **Oui par défaut**, réglable par saison (« leur groupe seulement »). | Toujours leur groupe seulement. |
| G-03 | Garder un **classement général** quand il y a des groupes ? | **Oui**, puce « Général » en dernier ; masquée si la saison est réglée sur « leur groupe seulement ». | Supprimer le général dès qu'il y a des groupes. |
| G-04 | Les matchs **entre groupes** comptent-ils ? | **Oui**, normalement, barème unique. | Interdits, ou comptés 0 point (demanderait une règle de barème nouvelle). |
| G-05 | Changement de groupe en cours de saison | **Permis**, le joueur garde tout son total. | Bloqué dès le premier match validé (comme le classement de départ, FR-080). |
| G-06 | Groupes vs étiquettes à terme | **Les deux coexistent** : étiquette = attribut durable du joueur (filtre, sélection), groupe = course de la saison. | Remplacer les étiquettes par les groupes (rupture pour les clubs qui s'en servent). |
| G-07 | Comment calculer le résultat d'une équipe (ajout du 2026-12-05) ? | **Total des points** des membres (comme le tableau d'équipes fourni par le mainteneur). Les équipes de tailles différentes sont comparées telles quelles ; le nombre de joueurs est affiché à côté. | Moyenne par joueur (corrige l'écart de taille mais s'éloigne du tableau du club). |

## 9. Impacts (pour le plan)

- **Données** : nouvelle table des groupes (saison, nom, clé de nom normalisée unique par saison, position) ;
  référence facultative au groupe sur l'engagement (`Enrollment`), mise à « aucun » à la suppression du groupe ;
  paramètre de visibilité des groupes sur la saison. Une migration, additive, sans reprise de données.
- **Calcul** : le rang dans le groupe se déduit du classement de la saison (même tri FR-120, renuméroté par
  groupe) ; le moteur de points (`src/scoring`) n'est **pas** modifié.
- **Écrans** : Saison (admin), Nouvelle saison, Engagements, Fiche joueur, Classement, Accueil, Mes saisons,
  Tableau de bord admin, export CSV, Mes données, Journal.
- **Tests** : règles de rang par groupe et ex aequo (unitaires), contrôles serveur saison clôturée et
  appartenance unique, E2E du parcours § 5 (1, 2, 4, 6, 8).
- **Jeu de démonstration** : `db:seed` et `db:seed:volume` créent quelques groupes pour que la démo montre la
  fonctionnalité.
- **Documentation** : guide admin (`docs/`) et page « Nouveautés » (spec 018) ; version mineure suivante.
