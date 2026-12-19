# Spécification — Évolutions demandées par le club (rendez-vous responsable Race)

**Branche** `002-evolutions-club` (à créer) · **Créée** 2026-11-13 · **Statut** Brouillon — préparation du
rendez-vous · **Entrées** : rendez-vous avec le responsable de la Race du club (date : _à compléter_),
v1.2.0 en service.

> Ce document sert **pendant** le rendez-vous (questions, fiches à remplir) puis **après** (base du
> découpage en fonctionnalités `003-…`, `004-…`). Il ne contient aucun choix technique.
> Tout point non tranché est marqué `[NEEDS CLARIFICATION]`. Les exigences de la v1 sont dans
> `specs/livrees/001-race-jeunes/spec.md` (références `FR-xxx`) ; la constitution reste la règle
> (`.specify/memory/constitution.md`).

## 1. Objectifs du rendez-vous

1. **Valider** (ou corriger) les décisions prises par défaut en v1 (§3).
2. **Recueillir** les évolutions souhaitées, en partant du besoin et non de la solution (§4, §5).
3. **Prioriser** et dater par rapport au calendrier sportif (§6).
4. **Repérer tôt** les demandes en conflit avec les principes du projet (§7).

## 2. Ce qui existe aujourd'hui (rappel à montrer)

| Domaine | En production (v1.2.0) |
|---|---|
| Accès | Connexion par pseudo, mot de passe temporaire à changer, aucune inscription libre |
| Comptes | Création unitaire ou par CSV (`pseudo`, `classement`), réinitialisation, désactivation, étiquettes |
| Saisons | Brouillon → Ouverte → Clôturée → Archivée, plusieurs saisons ouvertes possibles |
| Barème | Points par écart d'échelons + surcharges par couple, forfait, plafond, bonus d'assiduité, simulateur, impact avant recalcul |
| Matchs | Déclaration par le joueur, saisie par l'admin, validation / refus avec motif, doublons signalés |
| Classement | Points → perfs → victoires, filtres par étiquette et par série, détail du calcul par match |
| Suivi | Tableau de bord admin, export CSV, journal d'audit |
| Appli | PWA installable, thème sombre / clair, marque blanche (nom et logo du club) |

**Questions de contexte** (pour dimensionner) :

- C-01 · Combien de joueurs engagés par saison ? combien d'admins / enseignants ? `[NEEDS CLARIFICATION]`
- C-02 · Calendrier de la Race : date d'ouverture, date de clôture, temps forts (remise des prix…) ? `[NEEDS CLARIFICATION]`
- C-03 · La Race actuelle tourne-t-elle déjà dans l'appli, ou encore sur le suivi manuel ? `[NEEDS CLARIFICATION]`
- C-04 · Le barème réel de la saison est-il défini ? Qui le saisit ? `[NEEDS CLARIFICATION]`

## 3. Décisions v1 à valider

Décisions prises par défaut (spec 001, §8). Pour chacune : ✅ conservée / ✏️ modifiée (préciser) / ❓ à revoir.

| ID | Décision actuelle | Alternative possible | Verdict | Remarque |
|---|---|---|---|---|
| D-01 | Le joueur déclare, **seul l'admin valide** (FR-100, FR-103) | Rôle « saisisseur » (enseignant qui saisit sans être admin) ; validation par l'adversaire | | |
| D-02 | Classement de référence **figé** à l'engagement par défaut (FR-106) | Évolutif (classement à la date du match) | | |
| D-03 | Classement visible par **tous les joueurs connectés** par défaut (FR-123) | Engagés seulement ; chacun ne voit que son rang | | |
| D-04 | Un joueur **ne voit pas les matchs des autres** (FR-127) | Matchs validés visibles de tous (score, date) | | |
| D-05 | Forfait = **0 point** par défaut, jamais une perf ; abandon = victoire normale | Points de forfait > 0 ; abandon compté différemment | | |
| D-06 | Départage : points → perfs → victoires, sinon **rang partagé** (FR-120) | Autre critère (moins de matchs joués, confrontation directe…) | | |
| D-07 | Mots de passe temporaires **sans expiration** | Expiration après N jours | | |
| D-08 | Pas de saisie hors ligne : page d'information seulement (FR-160) | File de saisie hors ligne | | |
| D-09 | Logo du club utilisé sous réserve d'accord ; licence « tous droits réservés » | Accord formel du club ; choix de licence | | |
| D-10 | Correction après clôture = **réouverture exceptionnelle** tracée (FR-041) | Correction directe sur saison clôturée | | |

## 4. Évolutions déjà identifiées (P3 de la v1)

À présenter pour savoir si elles intéressent le club. Remplir une fiche (§5) pour chaque évolution retenue.

| ID | Évolution | Intérêt club (oui / non / plus tard) |
|---|---|---|
| EV-01 | Rôle **« saisisseur »** : saisit et/ou valide des matchs sans accès à l'administration complète | |
| EV-02 | **Plafond de points par période** (ex. par mois) | |
| EV-03 | **Saisie hors ligne** au bord du court, envoyée au retour du réseau | |
| EV-04 | **Doubles** et/ou **matchs par équipes** | |
| EV-05 | **Expiration** des mots de passe temporaires | |

## 5. Fiches d'évolution (à remplir pendant le rendez-vous)

Une fiche par demande. Recopier le modèle autant que nécessaire (EV-06, EV-07…).

### Modèle

> **EV-xx · Titre court**
>
> - **Besoin / problème à régler** (dans les mots du responsable) :
> - **Qui l'utilise** : ☐ joueur ☐ admin ☐ enseignant / saisisseur ☐ parents ☐ autre :
> - **Sur quel support** : ☐ téléphone au club ☐ ordinateur ☐ les deux
> - **Fréquence** : ☐ à chaque match ☐ chaque semaine ☐ ponctuelle (début / fin de saison)
> - **Comment c'est fait aujourd'hui** (contournement actuel) :
> - **Exemple concret** (un cas réel, avec des pseudos) :
> - **Critère de réussite** (« c'est bon quand… ») :
> - **Échéance** : ☐ avant une date précise : ____ ☐ saison prochaine ☐ quand possible
> - **Priorité ressentie** : ☐ bloquant ☐ important ☐ confort
> - **Effet sur la saison en cours** : ☐ aucun ☐ touche les matchs déjà validés ☐ touche le barème ☐ touche les comptes
> - **Conflit avec un principe (§7)** : ☐ non ☐ oui → lequel :
> - **Questions ouvertes** :

### EV-06 · Logo

- **Spec** : `specs/livrees/003-logo/spec.md`
- **Besoin** : pouvoir configurer un logo côté admin pour remplacer le logo par défaut.

### EV-07 · Couleurs du site

- **Spec** : `specs/livrees/004-couleurs-site/spec.md`
- **Besoin** : possibilité de configurer les deux couleurs principales (thème noir et thème clair) depuis l'interface admin.

### EV-08 · Objectif du nombre de matchs à jouer par saison et par tranche d'âge

- **Spec** : `specs/livrees/005-objectif-matchs/spec.md`
- **Besoin** : objectif du nombre de matchs à jouer par saison et par tranche d'âge — juste un tableau
  côté admin à remplir et un indicateur de suivi pour le joueur.

### EV-09 · Bonus gain tournoi

- **Spec** : `specs/livrees/006-bonus-tournoi/spec.md` (livrée en v1.5.0)
- **Besoin** : bonus gain tournoi à prévoir. Plusieurs victoires dans un même tournoi = des points gagnés.

### EV-10 · Photos de profil

- **Spec** : `specs/livrees/007-photos-profil/spec.md` (livrée en v1.6.0)
- **Besoin** : prévoir des photos de profil.
- **Conflit §7** : oui (III, pas de photo) → alternative compatible retenue : avatars (pictogramme + couleur).

### EV-11 · Espace RGPD par joueur

- **Spec** : `specs/livrees/008-espace-rgpd/spec.md` (livrée en v1.7.0)
- **Besoin** : espace RGPD par joueur pour récupérer ses données.

### EV-12 · Envoi du mot de passe par e-mail

- **Spec** : `specs/livrees/009-envoi-mot-de-passe-email/spec.md` — livrée en v1.8.0 (lien `mailto:`, aucune adresse dans l'app)
- **Besoin** : pouvoir envoyer le mot de passe par e-mail à la création du joueur.

### EV-13 · Bonus victoire finale d'un tournoi

- **Spec** : `specs/livrees/022-bonus-titre-tournoi/spec.md` (livrée en v1.22.0)
- **Décision (2026-12-06)** : mise de côté.
- **Reprise (2026-12-19)** : demandée à nouveau (« Bonus tournoi gagné »), spec 022 remise en brouillon.
- **Besoin** : idée notée le 2026-12-06. Récompenser le joueur qui **remporte un tournoi** (victoire en finale), en plus des
  points de chaque match et du bonus tournoi EV-09 (qui compte les victoires, pas le titre).
- **Qui** : admin (règle le bonus dans le barème) ; joueur (voit son bonus).
- **Support** : les deux.
- **Fréquence** : ponctuelle, à chaque tournoi gagné.
- **Aujourd'hui** : aucun moyen de savoir qui a gagné un tournoi ; seul le nombre de victoires (EV-09) est récompensé.
- **Exemple** : AceDuMatin gagne la finale du « TMC Pâques » → bonus titre en plus de ses points de match et de son bonus tournoi.
- **Critère de réussite** : _à définir_.
- **Échéance** : _à définir_.
- **Priorité** : _à définir_.
- **Effet sur la saison en cours** : touche le barème (nouvelle règle, recalcul à la publication).
- **Conflit §7** : non a priori.
- **Questions ouvertes** :
  - Comment marquer la victoire finale : case « finale » sur le match, ou « tour » (1/8, 1/4, 1/2, finale) ?
  - Bonus aussi pour le finaliste, voire pour la demi-finale ?
  - Montant fixe, ou fonction de la catégorie ou de la taille du tournoi ?
  - Cumul avec le bonus tournoi EV-09 : oui ou non ?
  - Qui atteste le titre : le joueur qui déclare, validé par l'admin comme un match ?

### EV-14 · Matchs libres et classements individuels par catégorie

- **Spec** : `specs/livrees/023-matchs-libres-categories/spec.md` (classement par catégorie livré en v1.23.0 ; matchs libres repris dans la spec 027)
- **Décision (2026-12-06)** : matchs libres **mis de côté** ; seul le classement par catégorie est retenu.
- **Reprise (2026-12-19)** : matchs libres et matchs d'entraînement repris dans `specs/livrees/027-matchs-entrainement/spec.md`. Livrés en v1.24.0.
- **Besoin** : idée notée le 2026-12-06, formulée ainsi : « matchs libres / classements individuels catégorie ».
  À préciser avec le responsable.
- **Qui** : joueur, admin.
- **Support** : _à définir_.
- **Fréquence** : _à définir_.
- **Aujourd'hui** : un match n'a pas de type, seulement un nom de tournoi facultatif (EV-09). Les groupes de saison
  (spec 019, v1.17) donnent déjà un classement par groupe, et un groupe peut servir de catégorie (« U12 »).
- **Exemple** : _à définir_.
- **Critère de réussite** : _à définir_.
- **Échéance** : _à définir_.
- **Priorité** : _à définir_.
- **Effet sur la saison en cours** : touche peut-être le barème (si les matchs libres comptent autrement).
- **Conflit §7** : à vérifier. Une catégorie calculée à partir de l'âge ou de la date de naissance heurterait le
  principe III (zéro donnée personnelle). Une catégorie saisie comme libellé, à la manière des groupes, reste compatible.
- **Questions ouvertes** :
  - « Match libre » = match hors tournoi (entraînement, match amical) ? Doit-il rapporter des points, moins de points,
    ou figurer dans un classement à part ?
  - Les classements par catégorie sont-ils déjà couverts par les groupes (spec 019) ou faut-il autre chose
    (catégorie fixe par joueur, classement séparé matchs libres / tournois) ?

### EV-15 · Validation automatique des matchs, réglable par saison

- **Spec** : `specs/livrees/024-validation-automatique/spec.md` (livrée en v1.19.0)
- **Besoin** : idée notée le 2026-12-06. Un réglage de la saison permet de valider automatiquement les matchs
  déclarés par les joueurs, pour éviter les validations manuelles quand le club le souhaite.
- **Qui** : admin (active le réglage) ; joueur (son match compte tout de suite).
- **Support** : les deux.
- **Fréquence** : réglage ponctuel (début de saison), effet à chaque match.
- **Aujourd'hui** : tout match déclaré par un joueur attend la validation de l'admin (file de validation).
- **Exemple** : saison « Été 2027 » réglée en validation automatique → AceDuMatin déclare une victoire, ses points
  sont comptés aussitôt.
- **Critère de réussite** : _à définir_.
- **Échéance** : _à définir_.
- **Priorité** : _à définir_.
- **Effet sur la saison en cours** : touche les matchs (statut à la déclaration) ; aucun effet sur les matchs déjà validés.
- **Conflit §7** : à vérifier : la validation par le club est un garde-fou contre les fausses déclarations.
- **Questions ouvertes** :
  - Validation automatique de tous les matchs, ou seulement contre un adversaire extérieur, ou seulement en tournoi ?
  - Quand l'adversaire est du club, doit-il confirmer le match à la place de l'admin ?
  - L'admin garde-t-il la possibilité d'annuler un match validé automatiquement (comme aujourd'hui, FR-107) ?
  - Que deviennent les matchs en attente quand on active le réglage en cours de saison ?

### EV-16 · Règlement rédigé par l'admin (compétition, utilisation de l'outil, RGPD)

- **Spec** : `specs/livrees/025-reglement/spec.md` (livrée en v1.20.0)
- **Besoin** : idée notée le 2026-12-06, en deux messages : « il manque le règlement RGPD » puis « l'administrateur doit
  pouvoir rédiger un règlement général sur la compétition et l'utilisation de l'outil ». L'admin rédige depuis
  l'application un règlement que tous les joueurs peuvent lire.
- **Contenu attendu** :
  - règles de la compétition (Race, saisons, barème, bonus, validation des matchs) ;
  - règles d'utilisation de l'outil (déclarer honnêtement, pseudo, comportement) ;
  - partie RGPD : qui traite les données (le club), lesquelles, pourquoi, combien de temps, comment exercer ses droits
    (l'espace « Mes données », EV-11, en est le moyen).
- **Qui** : admin (rédige, modifie) ; joueurs et parents (lisent).
- **Support** : rédaction sur ordinateur ; lecture sur les deux.
- **Fréquence** : rédaction ponctuelle (début de saison) ; consultation à tout moment.
- **Aujourd'hui** : aucun règlement dans l'application. `docs/donnees-et-securite.md` décrit les données pour les
  administrateurs seulement.
- **Accès joueur** : un **onglet « Règlement »** dans le portail joueur (navigation principale), pour le consulter à
  tout moment.
- **Exemple** : l'admin rédige le règlement 2027 ; AceDuMatin l'ouvre depuis l'onglet « Règlement » du portail
  joueur, un parent depuis la page de connexion.
- **Critère de réussite** : _à définir_.
- **Échéance** : _à définir_.
- **Priorité** : _à définir_.
- **Effet sur la saison en cours** : aucun.
- **Conflit §7** : non, tant que le texte ne contient aucune donnée personnelle (rappel affiché à la rédaction,
  comme pour les noms de groupe).
- **Questions ouvertes** :
  - Un seul règlement pour le club, ou un par saison (le barème change d'une saison à l'autre) ?
  - Mise en forme : texte simple avec titres et listes (Markdown), sans image ?
  - Faut-il une acceptation par le joueur (à la première connexion, ou à chaque nouvelle version), avec la date
    d'acceptation conservée ?
  - Fournir un modèle prérempli (partie RGPD notamment) que l'admin adapte à son club ?
  - Lisible sans être connecté (page publique liée depuis la connexion) ?

### EV-17 · Victoire en trois sets

- **Spec** : `specs/028-victoire-trois-sets/spec.md` (brouillon)
- **Besoin** : demande du 2026-12-19. Récompenser la combativité : un bonus pour une victoire en trois sets.
- **Qui** : admin (règle le bonus) ; joueur (le reçoit).
- **Aujourd'hui** : une victoire en deux ou trois sets rapporte les mêmes points.
- **Questions ouvertes** : bonus aussi pour le perdant en trois sets ? sur abandon ?

### EV-18 · Victoire en rencontre par équipes

- **Spec** : `specs/029-rencontres-par-equipes/spec.md` (brouillon) ; prolonge EV-04 (matchs par équipes).
- **Besoin** : demande du 2026-12-19. Bonus pour chaque joueur aligné quand l'équipe du club gagne une rencontre
  contre un autre club.
- **Qui** : admin (saisit la rencontre) ; joueurs alignés (reçoivent le bonus).
- **Aujourd'hui** : seuls les matchs individuels sont déclarés ; la rencontre n'existe pas.
- **Questions ouvertes** : bonus de nul et de participation ? saisie par un capitaine ?

### EV-19 · Investissement à l'entraînement

- **Spec** : `specs/030-investissement-entrainement/spec.md` (brouillon)
- **Besoin** : demande du 2026-12-19. Valoriser la présence et l'effort aux cours, pas seulement les matchs.
- **Qui** : admin / enseignant (apprécie par séance) ; joueur (voit ses points).
- **Aujourd'hui** : rien ; l'entraînement ne rapporte aucun point.
- **Conflit §7** : à surveiller (III) — appréciation sur un joueur : échelle fixe, pas de commentaire, visible du
  seul joueur.
- **Questions ouvertes** : appréciation par séance ou par mois ? plafond par saison ?

## 6. Priorisation

À remplir en fin de rendez-vous.

| ID | Évolution | Priorité (bloquant / important / confort) | Échéance | Effort pressenti (S / M / L) | Ordre |
|---|---|---|---|---|---|
| EV-06 | Logo | | | | |
| EV-07 | Couleurs du site | | | | |
| EV-08 | Objectif du nombre de matchs par saison et par tranche d'âge | | | | |
| EV-09 | Bonus gain tournoi | | | | |
| EV-10 | Photos de profil | | | | |
| EV-11 | Espace RGPD par joueur | | | | |
| EV-12 | Envoi du mot de passe par e-mail | | | | |
| EV-13 | Bonus victoire finale d'un tournoi | | | | |
| EV-14 | Classements individuels par catégorie (v1.23.0) ; matchs libres et d'entraînement (v1.24.0) | | | | |
| EV-15 | Validation automatique des matchs, réglable par saison | | | | |
| EV-16 | Règlement rédigé par l'admin (compétition, utilisation, RGPD) | | | | |
| EV-17 | Victoire en trois sets | | | | |
| EV-18 | Victoire en rencontre par équipes | | | | |
| EV-19 | Investissement à l'entraînement | | | | |
| | | | | | |

L'effort est estimé **après** le rendez-vous ; ne pas s'engager sur un délai en séance.

## 7. Demandes probables qui heurtent un principe du projet

Demandes fréquentes dans un club, à reconnaître en séance pour proposer tout de suite une alternative
compatible plutôt qu'un refus sec.

| Demande probable | Principe concerné | Alternative compatible |
|---|---|---|
| Classement par **catégorie d'âge** (U10, U12…) | III — pas d'âge ni de date de naissance | Étiquettes libres posées par l'admin (« Groupe U12 ») + filtre existant (FR-121) |
| **Notifications** par e-mail ou SMS | III — pas d'e-mail ni de téléphone | Indicateurs dans l'appli (badge « match validé », « match refusé ») ; notifications push PWA sans donnée personnelle `[NEEDS CLARIFICATION]` |
| **Import automatique** des résultats / classements FFT | III — aucun envoi vers un service externe ; données nominatives côté FFT | Import CSV manuel par l'admin (comme FR-026) |
| **Inscription libre** des joueurs ou lien d'invitation | IV — comptes créés par l'admin uniquement | Import CSV + fiche imprimable des mots de passe (existant) |
| **Photos**, noms réels, profils | III | Pseudo seul ; avatar générique ou couleur choisie |
| **Compte parent** qui suit son enfant | III et IV | Le parent utilise le compte du joueur ; ou rôle « lecture seule » créé par l'admin, sans donnée personnelle `[NEEDS CLARIFICATION]` |
| **Modifier un barème** sans recalcul visible | V — aucun recalcul silencieux | Publication + aperçu d'impact + recalcul explicite (existant) |

## 8. Suites du rendez-vous

1. Compléter ce document à chaud (même en vrac) et lever les `[NEEDS CLARIFICATION]`.
2. Reporter les décisions §3 modifiées dans `specs/livrees/001-race-jeunes/spec.md` (§8 Clarifications) si elles
   changent un comportement existant.
3. **Découper** les évolutions retenues en fonctionnalités indépendantes (`specs/003-…`, `004-…`), chacune
   avec sa spec, son plan et ses tâches, dans l'ordre du §6.
4. Pour une demande en conflit avec la constitution, décider explicitement : alternative compatible, ou
   amendement de la constitution (version mineure ou majeure, tracé).

## 9. Notes libres du rendez-vous

_Tout ce qui ne rentre pas dans les fiches._

-
