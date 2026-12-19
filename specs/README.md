# Spécifications

| Répertoire | Contenu |
|---|---|
| `specs/NNN-…/` | Specs **en cours** : brouillon, en préparation ou en développement. |
| [`specs/livrees/`](livrees/) | Specs **terminées et déployées en production**, figées (statut « Déployée (vX.Y.Z) »). |

Une spec passe dans `livrees/` dans la PR qui la livre, une fois la migration appliquée en production et la
release GitHub créée (voir [CONTRIBUTING.md](../CONTRIBUTING.md) § Release). La numérotation reste unique
sur l'ensemble des deux répertoires : la prochaine spec prend le numéro suivant le plus élevé.

## Livrées

| Spec | Version | Objet |
|---|---|---|
| [001-race-jeunes](livrees/001-race-jeunes/spec.md) | 1.0.0 → 1.2.1 | Race jeunes (spec de référence, exigences `FR-xxx`) |
| [003-logo](livrees/003-logo/spec.md) | 1.3.0 | Logo du club configurable |
| [004-couleurs-site](livrees/004-couleurs-site/spec.md) | 1.3.0 | Couleurs du site configurables |
| [005-objectif-matchs](livrees/005-objectif-matchs/spec.md) | 1.4.0 → 1.4.1 | Objectif de matchs par joueur et par saison |
| [006-bonus-tournoi](livrees/006-bonus-tournoi/spec.md) | 1.5.0 | Bonus pour plusieurs victoires dans un même tournoi |
| [007-photos-profil](livrees/007-photos-profil/spec.md) | 1.6.0 | Avatars de profil (galerie, sans photo) |
| [008-espace-rgpd](livrees/008-espace-rgpd/spec.md) | 1.7.0 | Espace RGPD : consulter et télécharger ses données |
| [009-envoi-mot-de-passe-email](livrees/009-envoi-mot-de-passe-email/spec.md) | 1.8.0 | Envoi des identifiants depuis la messagerie de l'admin |
| [010-ergonomie](livrees/010-ergonomie/spec.md) | 1.9.0 | Ergonomie : réorganisation des écrans (revue UX) |
| [011-ergonomie-admin](livrees/011-ergonomie-admin/spec.md) | 1.10.0 | Ergonomie des écrans d'administration |
| [012-profil-mental](livrees/012-profil-mental/spec.md) | 1.11.0 | Profil mental calculé à partir des scores |
| [013-documentation](livrees/013-documentation/spec.md) | 1.11.1 | README et documentation du projet (`docs/`) |
| [014-fiche-joueur-onglets](livrees/014-fiche-joueur-onglets/spec.md) | 1.12.0 | Fiche joueur de l'admin en quatre onglets |
| [015-video-presentation](livrees/015-video-presentation/spec.md) | 1.12.1 | Vidéo de présentation en tête du README |
| [016-installation-un-clic](livrees/016-installation-un-clic/spec.md) | 1.13.0 | Installation en un clic par chaque club, mises à jour depuis GitHub |
| [017-page-connexion](livrees/017-page-connexion/spec.md) | 1.14.0 | Page de connexion revue, pages sans navigation centrées sur PC |
| [018-securite-dependances](livrees/018-securite-dependances/spec.md) | 1.15.0 | Vulnérabilités corrigées, dépendances à jour et veille, page « Nouveautés » |
| [019-groupes-saison](livrees/019-groupes-saison/spec.md) | 1.16.0 | Groupes de joueurs dans une saison, classement par groupe et classement des équipes |
| [021-couleurs-groupes](livrees/021-couleurs-groupes/spec.md) | 1.17.0 → 1.18.1 | Couleurs des groupes : palette, couleur automatique, pastilles colorées |
| [020-tableaux-filtres-tris-pagination](livrees/020-tableaux-filtres-tris-pagination/spec.md) | 1.18.0 | Filtres par colonne, tris et pagination sur toutes les listes |
| [024-validation-automatique](livrees/024-validation-automatique/spec.md) | 1.19.0 | Validation automatique des matchs déclarés, réglable par saison |
| [025-reglement](livrees/025-reglement/spec.md) | 1.20.0 | Règlement du club rédigé par l'admin, onglet « Règlement » du portail joueur |
| [026-mode-joueur](livrees/026-mode-joueur/spec.md) | 1.21.0 | Mode joueur depuis la fiche d'un joueur : aperçu de l'application en lecture seule |
| [022-bonus-titre-tournoi](livrees/022-bonus-titre-tournoi/spec.md) | 1.22.0 | Bonus titre de tournoi : finale gagnée ou perdue |
| [023-matchs-libres-categories](livrees/023-matchs-libres-categories/spec.md) | 1.23.0 | Classement par catégorie : modèle « Catégories jeunes », libellé « Groupe » ou « Catégorie » |

## En cours

| Spec | Statut |
|---|---|
| [002-evolutions-club](002-evolutions-club/spec.md) | Brouillon — préparation du rendez-vous club |
| [027-matchs-entrainement](027-matchs-entrainement/spec.md) | Développée (v1.24.0, en attente de déploiement) — type de match Compétition / Match libre / Entraînement, poids et plafond hebdomadaire au barème (EV-14) |
| [028-victoire-trois-sets](028-victoire-trois-sets/spec.md) | Brouillon — bonus de victoire (et de défaite) en trois sets (EV-17) |
| [029-rencontres-par-equipes](029-rencontres-par-equipes/spec.md) | Brouillon — rencontres par équipes contre d'autres clubs, bonus pour chaque joueur aligné (EV-04, EV-18) |
| [030-investissement-entrainement](030-investissement-entrainement/spec.md) | Brouillon — séances d'entraînement et points d'investissement (EV-19) |
