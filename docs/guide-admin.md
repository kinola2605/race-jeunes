# Guide de l'admin

Pour l'enseignant ou le bénévole qui gère la Race. Tout se fait depuis un téléphone ou un ordinateur, avec un
compte **Admin**.

**Sommaire** : [Premiers pas](#1-premiers-pas) · [Joueurs](#2-joueurs) · [Saisons](#3-saisons) ·
[Barème](#4-barème) · [Engagements](#5-engagements) · [Matchs](#6-matchs) · [Suivi](#7-suivi) ·
[Exports et journal](#8-exports-et-journal) · [Apparence](#9-apparence-du-club) ·
[Profil mental](#10-profil-mental) · [Données personnelles](#11-données-personnelles) ·
[Règlement du club](#12-règlement-du-club) · [Questions fréquentes](#13-questions-fréquentes)

<p align="center"><img src="assets/captures/admin-suivi.png" alt="Écran Suivi de l'admin" width="300"></p>

## 1. Premiers pas

La navigation de l'admin compte cinq entrées : **Suivi**, **Matchs**, **Joueurs**, **Saisons**, **Journal**.
« Mon compte » (votre pseudo, en haut de l'écran ou en bas de la barre latérale) donne accès au mot de passe,
au thème, à l'avatar et à la page **Apparence**.

Pour lancer une Race, dans l'ordre :

| Étape | Où | Détail |
|---|---|---|
| 1. Créer la saison | Saisons → Nouvelle saison | [§3](#3-saisons) |
| 2. Régler et publier le barème | Saison → Barème | [§4](#4-barème) |
| 3. Créer les comptes des joueurs | Joueurs → Nouveau joueur ou Importer | [§2](#2-joueurs) |
| 4. Engager les joueurs dans la saison | Saison → Engagements | [§5](#5-engagements) |
| 5. Ouvrir la saison | Saison → Ouvrir | [§3](#3-saisons) |
| 6. Valider les matchs au fil de l'eau | Matchs | [§6](#6-matchs) |

> **Règle d'or** : l'application n'enregistre **aucune donnée personnelle**. Un joueur est un pseudo. Ne
> saisissez jamais de nom réel, ni dans un pseudo, ni dans un libellé d'adversaire, ni dans un motif de refus.

### Filtrer, trier et parcourir les listes

Toutes les listes (Joueurs, Matchs, Journal, Saisons, Engagements, classement) se manipulent de la même façon :

| Action | Comment |
|---|---|
| **Trier** | Cliquez sur l'en-tête d'une colonne ; un second clic inverse l'ordre (▲ / ▼). |
| **Filtrer** | Utilisez la ligne de champs sous les en-têtes : texte (contient), liste de choix (cochez une ou plusieurs valeurs), ou plage min / max (nombres et dates). Le filtre s'applique pendant la saisie. |
| **Retirer un filtre** | Cliquez sur sa puce au-dessus de la liste, ou sur « Effacer les filtres ». |
| **Parcourir** | 25 lignes par page par défaut (50 ou 100 au choix) ; « 26–50 sur 312 » indique où vous êtes. |

Sur téléphone, le bouton **« Filtrer et trier »** regroupe le tri et tous les filtres ; il indique le nombre
de filtres actifs. L'adresse de la page garde filtres, tri et page : vous pouvez la mettre en favori ou la
partager avec un autre admin. Après une action (valider, engager…), vous revenez sur la même liste filtrée.
Les **exports CSV** suivent les filtres et le tri affichés, toutes pages comprises (fichier suffixé
`-filtre`).

## 2. Joueurs

### Créer un compte

**Joueurs → Nouveau joueur.** Vous renseignez :

- un **pseudo** unique (3 à 20 caractères : lettres, chiffres, `_ . - &`) ; « PetitPont » et « petitpont » sont
  le même pseudo ;
- son **classement** FFT ;
- des **étiquettes** facultatives (« Groupe A », « Mardi 17 h »…) pour filtrer et engager en lot ;
- en option, son engagement immédiat dans une saison ouverte.

L'application génère un **mot de passe temporaire**, affiché **une seule fois**. Sur cet écran de remise, vous
pouvez le copier, imprimer une fiche à donner au joueur, ou cliquer sur **Envoyer par e-mail** : votre
messagerie s'ouvre avec un message prêt, vous saisissez vous-même le destinataire. L'application ne connaît et
ne conserve aucune adresse e-mail.

À sa première connexion, le joueur doit choisir son propre mot de passe.

### Importer plusieurs comptes

**Joueurs → Importer.** Le fichier CSV contient deux colonnes, et seulement deux :

```csv
pseudo;classement
AceDuMatin;30/2
SliceMaster;30/1
```

Le séparateur est `;` ou `,`. Un fichier qui contient une autre colonne (un nom, par exemple) est **refusé en
entier**. Pour les pseudos déjà existants, vous choisissez : les ignorer, ou mettre à jour leur classement. Le
compte rendu liste les comptes créés, ignorés et les erreurs ligne par ligne. Les mots de passe temporaires
des comptes créés s'affichent une seule fois : imprimez les fiches à ce moment-là.

### Gérer un compte

La liste se recherche par pseudo et se filtre par **statut** (actif, désactivé, mot de passe temporaire) et
par **étiquette**. La fiche d'un joueur a quatre onglets :

<p align="center"><img src="assets/captures/admin-fiche-joueur.png" alt="Fiche d'un joueur, onglet Profil" width="300"></p>

| Onglet | Ce qu'on y fait |
|---|---|
| **Profil** | Modifier le pseudo, le classement et les étiquettes. Chaque changement de classement est daté dans « Historique du classement » |
| **Saisons** | Voir ses engagements et fixer son **objectif de matchs** pour chaque saison : de 1 à 200, vide = pas d'objectif. Le joueur voit alors sa progression sur son accueil. L'objectif n'a aucun effet sur les points |
| **Mental** | Lire son profil mental ([§10](#10-profil-mental)) |
| **Compte** | **Réinitialiser le mot de passe** quand il l'a oublié (nouveau mot de passe temporaire, sessions coupées), télécharger ses données, **désactiver le compte** |

Désactiver un compte déconnecte le joueur immédiatement et l'empêche de se reconnecter. Un compte n'est jamais
supprimé, pour que les classements passés restent exacts. Il peut être réactivé.

### Voir l'application comme un joueur

Le bouton **« Voir en mode joueur »**, en haut de la fiche d'un joueur actif, ouvre l'application telle que ce
joueur la voit (accueil, classement, matchs, saisons, règlement, compte), sans vous déconnecter et sans son mot
de passe. Pratique pour répondre à une question ou pour une démonstration au club.

C'est un **aperçu en lecture seule** : un bandeau le rappelle sur chaque page, les formulaires restent visibles
mais rien n'est enregistré au nom du joueur (déclarer, confirmer ou contester un match, changer d'avatar ou de
mot de passe, télécharger « Mes données »), et ouvrir le règlement ne le marque pas comme lu. L'administration
est fermée pendant ce temps. **« Revenir à l'administration »**, dans le bandeau, vous ramène sur la fiche du
joueur. L'entrée et la sortie sont tracées au journal (type « Mode joueur »).

## 3. Saisons

Une saison est une édition de la Race. Elle a un **identifiant** stable (par exemple `race-jeunes-2026-27`), un
titre libre, et son propre barème.

### Créer

**Saisons → Nouvelle saison.** Trois réglages comptent :

| Réglage | Choix | Conseil |
|---|---|---|
| **Barème** | Copier celui d'une autre saison, ou partir d'un barème vide | Copiez celui de l'an dernier : la copie est indépendante |
| **Classement de référence des engagés** | *Figé* à l'engagement, ou *évolutif* (classement à la date du match) | Figé : tout le monde garde le même repère toute la saison |
| **Visibilité du classement** | Tous les joueurs connectés, engagés seulement, ou chacun ne voit que son rang | Selon l'âge et l'esprit du groupe |
| **Groupes** (facultatif) | Noms des groupes dans l'ordre voulu, repris d'une saison existante, ou modèle « Catégories jeunes » | Voir [Groupes et équipes](#groupes-et-équipes) |
| **Validation des matchs déclarés** | *Manuelle* (par défaut) ou *automatique*, avec l'option « Confirmation par l'adversaire » | Voir [Validation automatique](#validation-automatique) |

La saison est créée en **brouillon** : seuls les admins la voient.

### Groupes et équipes

Une saison peut être courue **en groupes** (par exemple Jaune, Bleue, Verte, Rouge, Noire, ou « Mini » et
« Ados ») : chaque groupe a **son propre classement**, et les groupes forment des **équipes** classées entre
elles. Le barème reste celui de la saison, et un match entre deux groupes compte normalement pour chacun.

- **Définir les groupes** : dans « Nouvelle saison » (section *Groupes*, avec « Reprendre les groupes de… »
  pour recopier ceux de l'an dernier), puis à tout moment sur la page de la saison (carte *Groupes* : ajouter,
  renommer, monter, descendre, supprimer). 20 groupes au plus.
- **Couleur de chaque groupe** : un clic sur une pastille de couleur, parmi 11 (Jaune, Orange, Rouge, Rose, Violet,
  Bleu, Turquoise, Vert, Marron, Noir, Blanc) ou « Sans couleur ». En « Automatique » (par défaut à la création),
  un groupe dont le nom contient une couleur la prend (« Orange », « les Verts ») ; sinon il prend une couleur
  encore libre de la saison. La couleur se change sur la carte *Groupes* d'un clic sur une pastille, enregistré aussitôt ;
  renommer un groupe ne la change pas, et « Reprendre les groupes de… » reprend aussi les couleurs. Le nom du
  groupe s'affiche alors sur une pastille de sa couleur : puces du classement, classement des équipes, accueil
  des joueurs, Engagements, fiche joueur.
- **Consulter le classement par groupe** : menu **Classement**, puis les puces *Groupe* (un groupe, « Général »,
  « Équipes ») ; ou, sur la page de la saison, un clic sur un groupe de la carte *Groupes*.
- **Répartir les joueurs** : à l'engagement (choix du groupe à côté de « Engager la sélection »), en lot sur
  l'écran Engagements (cochez, par exemple avec une étiquette, puis « Placer dans le groupe »), ou sur la fiche
  du joueur, onglet Saisons. Un joueur est dans **un seul groupe** par saison.
- **Changer un joueur de groupe** en cours de saison est permis : il garde tous ses points, qu'il apporte à
  son nouveau groupe. Supprimer un groupe ne supprime ni joueur ni match : ses membres passent « Sans groupe ».
- **Classement des équipes** : total des points des joueurs de chaque groupe, mis à jour à chaque match validé,
  puis **figé à la clôture** (classement final). Puce « Équipes » du classement, export CSV.
- **Ce que voient les joueurs** : « tous les groupes, le général et les équipes », ou « leur groupe seulement ».
- Le **Suivi** signale les engagés d'une saison ouverte qui n'ont pas encore de groupe.
- **Classement par catégorie** (U12, U14…) : les catégories sont des groupes. Dans « Nouvelle saison », le bouton
  **Modèle « Catégories jeunes »** ajoute U8, U10, U12, U14, U16 et U18 à la liste (sans doublon), que vous
  pouvez modifier avant de créer la saison ; sur la page d'une saison, **« Ajouter les catégories jeunes »**
  ajoute celles qui manquent. Le réglage **« Les groupes s'appellent »** (*Groupe* ou *Catégorie*, carte
  *Groupes*, tant que la saison est en brouillon ou ouverte) change le mot affiché aux joueurs (classement,
  accueil, « Mes saisons »), sur l'écran Engagements et dans l'export du classement (colonne `categorie`). C'est
  vous qui placez chaque joueur dans sa catégorie : l'application ne connaît pas l'âge des joueurs.

Les **étiquettes** restent utiles : elles décrivent un joueur d'une saison à l'autre et servent à cocher
rapidement ; le groupe, lui, est propre à une saison.

### Cycle de vie

```mermaid
flowchart LR
  B[Brouillon] -->|Ouvrir, barème publié| O[Ouverte]
  O -->|Clôturer| C[Clôturée]
  C -->|Archiver| A[Archivée]
  C -.->|Rouvrir, exceptionnel| O
```

- **Ouvrir** : possible dès que le barème a une version publiée. Les joueurs engagés peuvent déclarer des
  matchs. Plusieurs saisons peuvent être ouvertes en même temps.
- **Clôturer** : vous confirmez en saisissant l'identifiant de la saison. Le classement devient le classement
  final, la saison passe en lecture seule et les matchs encore en attente sont annulés. Traitez donc la file de
  validation **avant** de clôturer.
- **Rouvrir** : pour corriger une erreur après clôture. L'action est tracée au journal.
- **Archiver** : la saison reste consultable, pour l'historique.

Une fois la saison ouverte, son identifiant ne change plus ; le titre reste modifiable.

## 4. Barème

**Saison → Barème.** L'éditeur a quatre onglets. Le détail de chaque règle et des exemples chiffrés sont dans
[Le barème expliqué](bareme.md).

| Onglet | Ce qu'on y fait |
|---|---|
| **Table** | Points de victoire et de défaite selon l'écart de classement ; cas particuliers par couple de classements |
| **Paramètres** | Non-classés, victoire par forfait, plafond par match, bonus d'assiduité, bonus tournoi, bonus titre, matchs libres et entraînement (pourcentage, plafond par semaine, prise en compte pour l'objectif) |
| **Simulateur** | Tester un match fictif et voir les points, avec la version publiée et avec le brouillon |
| **Impact et publication** | Voir ce que le brouillon changerait, publier, lancer un recalcul |

<p align="center"><img src="assets/captures/admin-bareme.png" alt="Éditeur de barème" width="300"></p>

Vous travaillez toujours sur un **brouillon**. Les erreurs bloquantes s'affichent en direct ; les simples
avertissements (par exemple une victoire à +2 qui rapporte moins qu'à +1) ne bloquent pas.

**Publier** crée une nouvelle version numérotée. Elle s'applique aux matchs validés **à partir de ce moment**.
Les matchs déjà validés gardent leurs points : il n'y a **jamais de recalcul silencieux**. Si vous voulez
appliquer la nouvelle version aux matchs passés, l'onglet « Impact et publication » vous montre d'abord le
nombre de matchs et de joueurs touchés et les changements de rang ; vous lancez ensuite le **recalcul**
vous-même. Il est enregistré au journal avec un résumé avant/après.

Le barème d'une saison clôturée est verrouillé.

## 5. Engagements

**Saison → Engagements.** Un joueur doit être **engagé** dans une saison pour y figurer et y déclarer des
matchs.

- Cochez des joueurs un par un, ou utilisez la **sélection rapide par étiquette** pour engager tout un groupe.
- Si la saison a des groupes, choisissez le groupe au moment d'engager, ou placez ensuite les engagés cochés
  avec « Placer dans le groupe ». Les puces *Groupe* filtrent la liste des engagés.
- Le **classement de départ** est par défaut le classement actuel du joueur. Il reste modifiable tant que le
  joueur n'a aucun match validé.
- Un engagé sans aucun match dans la saison peut être retiré.

## 6. Matchs

Les joueurs déclarent leurs matchs ; par défaut, **vous seul les validez**. Un match ne rapporte des points
qu'une fois validé. Une saison peut aussi passer en [validation automatique](#validation-automatique).

### File de validation

**Matchs** affiche les matchs en attente sous forme de cartes « tableau de score » : les deux joueurs, le
vainqueur coché, le score, le tournoi éventuel. Pour chacun :

| Action | Effet |
|---|---|
| **Valider** | Les points sont calculés avec la version publiée du barème et le classement est mis à jour. Si l'adversaire est aussi un engagé, il reçoit ses points de son côté |
| **Refuser** | Avec un motif, que le joueur verra. Aucun point |
| **Annuler** | Pour un match déjà validé d'une saison ouverte : ses points sont retirés |
| **Compétition / Match libre / Entraînement** | Corrige le type d'un match en attente avant de le valider (tracé au journal). Hors compétition, le tournoi et la mention « Finale » sont retirés. Pour un match validé, annulez-le et ressaisissez-le |
| **C'était la finale / Pas la finale** | Pour un match de tournoi en attente : corrige la mention « Finale » avant de valider (tracé au journal). Pour un match validé, annulez-le et ressaisissez-le |

Cochez plusieurs matchs pour les valider d'un coup. Un **doublon probable** (même paire de joueurs, même date)
est signalé : vérifiez avant de valider. Une **finale en double** (deux finales du même tournoi pour un même
joueur) l'est aussi, ici et dans le tableau de bord : une seule finale compte, la première validée. Trois onglets en haut de l'écran : **En attente**, **Validés**,
**Refusés / annulés**.

<p align="center"><img src="assets/captures/admin-matchs.png" alt="File de validation" width="300"></p>

### Validation automatique

Dans un club où les joueurs sont fiables, ou en période de forte activité, la file de validation devient une
corvée. Le réglage **« Validation des matchs déclarés »** se choisit à la création de la saison et se modifie
sur la page de la saison (carte du même nom) tant qu'elle est en brouillon ou ouverte ; il est en lecture seule
une fois la saison clôturée.

- **Manuelle** (par défaut) : rien ne change, chaque match attend votre validation.
- **Automatique** : un match déclaré par un joueur compte **dès son envoi**, avec exactement le même calcul que
  si vous l'aviez validé. Le joueur voit « Match enregistré : il compte déjà au classement. »

Restent malgré tout **en attente**, avec le motif affiché dans la file :

| Motif | Quand | Que faire |
|---|---|---|
| **Doublon probable** | Même paire de joueurs, même date qu'un match déjà saisi | Valider l'un, refuser l'autre |
| **Attend la confirmation de l'adversaire** | Option « Confirmation par l'adversaire » cochée, match contre un joueur du club | Rien : l'adversaire confirme depuis son accueil. S'il ne le fait jamais, vous pouvez valider vous-même |
| **Score contesté par l'adversaire** | L'adversaire a répondu « Ce n'est pas le bon score » | Vérifier avec les deux joueurs, puis valider ou refuser |

Passer en automatique **ne valide pas** les matchs déjà en attente : la carte de la saison les compte et
propose **« Valider les *N* matchs en attente »** (les doublons et les matchs contestés se traitent un par un
dans la file). Repasser en manuel ne touche à aucun match validé.

Pour contrôler après coup : l'onglet **Validés** de la file porte la mention **« Validé automatiquement »** et
se filtre dessus (« Filtrer et trier » → Validation). Un match faux s'**annule** comme tout match validé : ses
points sont retirés. Le journal trace le changement de réglage et chaque « Match validé automatiquement »
(auteur : système).

### Saisir un match vous-même

**Matchs → Saisir un match** : pour n'importe quel engagé, avec validation immédiate si vous le souhaitez.
Pratique en bord de court ou après un tournoi.

Le formulaire est le même que celui du joueur : adversaire **du club** (un autre engagé) ou **extérieur**
(un libellé neutre comme « Adversaire TC Voisin » et son classement, jamais de nom), date, résultat, type
(normal, forfait, abandon), score, et la case **« Match joué en tournoi »** avec le nom du tournoi, puis
**« C'était la finale »** si c'est la finale.

## 7. Suivi

**Suivi** est votre tableau de bord. Il répond à quatre questions :

| Indicateur | Que faire |
|---|---|
| **Matchs à valider** | Ouvrir la file de validation |
| **Anomalies** : doublons probables, adversaires extérieurs non classés | Vérifier, corriger ou refuser |
| **Mots de passe temporaires jamais changés** | Le joueur ne s'est pas encore connecté : le relancer, ou réinitialiser s'il a perdu sa fiche |
| **Engagés sans match validé** | Les encourager à jouer |

En [validation automatique](#validation-automatique), un encadré indique le nombre de matchs **validés
automatiquement depuis votre dernier contrôle**, avec un lien vers la liste filtrée. **Marquer comme vus** remet
ce compteur à zéro (chaque admin a le sien).

## 8. Exports et journal

Depuis le détail d'une saison, deux **exports CSV** : le **classement** (rang, pseudo, classement de départ,
étiquettes, matchs, victoires, défaites, perfs, bonus d'assiduité, bonus tournoi, bonus titre, titres, points)
et les **matchs** (date, joueurs, classements, vainqueur, score, type, tournoi, finale, statut, points de chacun). Ils s'ouvrent dans un tableur.

**Journal** enregistre toutes les actions d'administration : comptes, saisons, barèmes, engagements, matchs,
recalculs, apparence, téléchargements de données, verrouillages de connexion, mode joueur. Les matchs déclarés par les joueurs
y figurent aussi (« Match déclaré »). Il se filtre par type, ne peut
pas être modifié et s'exporte aussi en CSV. Il est conservé 5 ans.

**Nouveautés** (en bas de la barre latérale, ou dans « Mon compte ») : version installée et ce qu'elle
apporte, puis l'historique des versions. Utile pour savoir depuis quand une fonction existe ou un problème est
corrigé. La page est tirée du [CHANGELOG](../CHANGELOG.md) du projet.

## 9. Apparence du club

**Mon compte → Apparence.**

- **Nom du club** et **sigle** : saisis lors de l'installation, modifiables ici. Le nom apparaît sur la page de
  connexion, les fiches imprimables et l'application installée ; le sigle en haut de chaque page.
- **Logo** : déposez celui du club (PNG, JPEG, WebP ou SVG, 512 Ko au plus). Il est utilisé dans les deux
  thèmes, sur la page de connexion, sur les fiches imprimables et comme icône de l'application installée.
- **Couleurs** : quatre couleurs (accent et action, en thème sombre et en thème clair), avec aperçu en direct.
  Une couleur trop peu lisible sur son fond est **refusée**, pour que l'application reste lisible par tous.

Un clic suffit pour revenir au logo ou aux couleurs par défaut. Les changements s'appliquent tout de suite,
sans intervention technique.

## 10. Profil mental

Sur la **fiche d'un joueur**, l'onglet **Mental** donne cinq indicateurs, calculés à partir des scores
déjà enregistrés. Rien n'est à saisir.

| Indicateur | Ce qu'il mesure |
|---|---|
| Tie-breaks | Gagnés / joués |
| Sets décisifs | Troisièmes sets (ou super tie-breaks) gagnés / joués |
| Retours | Victoires après avoir perdu le premier set |
| Face à un mieux classé | Perfs / matchs joués contre mieux classé |
| Face à un moins bien classé | Contre-perfs / matchs joués contre moins bien classé. **Ici, un pourcentage bas est le bon signe** |

Chaque indicateur affiche le pourcentage, les nombres (« 2 gagnés sur 3 joués ») et la valeur du **groupe**
(tous les engagés de la saison). Une situation jamais rencontrée affiche « — », pas 0 %. Avec plusieurs
saisons, un tableau compare le joueur d'une saison à l'autre.

Les forfaits ne comptent jamais. Sur peu de matchs, un pourcentage ne veut pas dire grand-chose : regardez
toujours les nombres. Le profil mental est **réservé à l'admin** ; les joueurs ne le voient pas.

## 11. Données personnelles

L'application enregistre un pseudo, un classement, des étiquettes, des matchs et des points. Rien d'autre.

- Chaque joueur peut consulter et télécharger ses données depuis **Mon compte → Mes données**.
- Vous pouvez le faire pour lui depuis sa fiche, onglet **Compte** : **Télécharger ses données (RGPD)**, y compris pour un compte
  désactivé. Chaque téléchargement est tracé au journal.
- Une demande de rectification ou d'effacement vous est adressée : vous corrigez le pseudo ou le classement
  depuis la fiche, ou vous désactivez le compte.

Détail : [Données personnelles et sécurité](donnees-et-securite.md).

## 12. Règlement du club

**Règlement**, dans le menu de l'administration (sur téléphone : **Mon compte → Règlement du club**). Le club a
un seul règlement, valable pour toutes les saisons ; les joueurs le lisent dans leur onglet **Règlement**, et
les parents depuis la page de connexion, sans compte.

- **Partir du modèle** (à la première rédaction) : trois parties prêtes à adapter, « La compétition »,
  « Utiliser l'application » et « Vos données personnelles ». Remplacez chaque repère entre crochets
  (`[Nom du club]`, `[adresse e-mail de contact du club]`, `[durée de conservation]`…) : la publication est
  refusée tant qu'il en reste, avec leur liste.
- **La partie données personnelles est une base** : elle décrit ce que l'application enregistre réellement,
  mais c'est au club, responsable du traitement, de la relire (et de la faire relire s'il le souhaite) avant
  de publier.
- **Mise en forme** : les boutons de la barre d'outils écrivent la syntaxe pour vous — `# Titre`,
  `## Sous-titre`, `- puce`, `1. élément`, `**gras**`, `*italique*`, `[texte](https://…)`, ou un lien
  vers une page de l'application (adresse commençant par `/`). Pas d'image, pas de code HTML, pas de lien `http://`. L'**aperçu** montre le rendu
  exact ; 30 000 caractères au plus.
- **Aucune donnée personnelle** dans le règlement : ni nom, ni téléphone, ni adresse e-mail d'une personne ;
  indiquez les coordonnées du club.
- **Enregistrer le brouillon** garde le texte sans le montrer aux joueurs ; **Publier** crée une nouvelle
  version numérotée et datée ; **Abandonner le brouillon** revient à la version en vigueur.
- **Versions publiées** : chaque version reste consultable en lecture seule, et peut servir de point de départ
  (« Repartir de cette version »).

À chaque publication, les joueurs voient sur leur accueil « Le règlement du club a été mis à jour », jusqu'à ce
qu'ils l'ouvrent. Le journal trace les brouillons, les publications et les abandons (type **Règlement**).

## 13. Questions fréquentes

**Un joueur a oublié son mot de passe.** Fiche du joueur → onglet Compte → réinitialiser. Il n'existe pas de « mot de passe
oublié » automatique, puisque l'application ne connaît aucune adresse e-mail.

**Un joueur est bloqué à la connexion.** Après 5 échecs en 15 minutes sur un même pseudo, la connexion est
bloquée 15 minutes, même avec le bon mot de passe. Attendez, ou réinitialisez son mot de passe.

**J'ai validé un match par erreur.** Dans Matchs, onglet « Validés » : annulez-le. Ses points sont retirés.

**Un joueur a changé de classement en cours de saison.** Modifiez-le sur sa fiche. En mode *figé*, cela ne
change rien aux matchs de la saison. En mode *évolutif*, le nouveau classement s'applique aux matchs joués
après la date du changement.

**Je me suis trompé dans le barème après avoir validé des matchs.** Corrigez le brouillon, publiez, regardez
l'impact, puis lancez le recalcul ([§4](#4-barème)).

**Il faut corriger un match d'une saison clôturée.** Rouvrez la saison, corrigez, clôturez à nouveau.

**Un joueur ne voit pas le classement.** Vérifiez qu'il est engagé dans la saison et le réglage « Visibilité
du classement » de la saison.
