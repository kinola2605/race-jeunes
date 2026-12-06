/**
 * Spec 025 (FR-2504) — modèle de règlement proposé à l'admin, en trois parties.
 * Les repères entre crochets sont à remplacer par le club ; la publication est refusée tant qu'il en reste.
 * La partie « Vos données personnelles » décrit ce que l'application traite réellement
 * (docs/donnees-et-securite.md) : c'est une base que le club, responsable du traitement, doit relire (C-2503).
 */

/** Ancre de la partie données personnelles, visée depuis « Mes données » (FR-2514). */
export const PRIVACY_ANCHOR = "vos-donnees-personnelles";

export const RULES_TEMPLATE = `# La compétition

La Race jeunes de [Nom du club] est un classement amical qui récompense les matchs joués au cours d'une saison. Elle est ouverte aux joueurs engagés par le club.

## Les saisons

Chaque saison a ses dates, son barème et son mode de validation des matchs. Ils sont affichés dans l'onglet **Saisons**. Le barème d'une saison ne change pas en cours de route sans que le club l'annonce.

## Les points

- Chaque victoire rapporte des points selon l'écart de classement avec l'adversaire.
- Des **bonus** peuvent s'ajouter (performance, tournoi, titre), selon le barème de la saison en cours.
- Seuls les matchs **validés** comptent au classement.

## La validation des matchs

Un match déclaré est vérifié avant de compter : par le club, ou automatiquement selon le réglage de la saison. Le club peut corriger ou refuser un match mal déclaré.

## En cas d'égalité

[Règle de départage du club, par exemple : le plus grand nombre de victoires, puis le plus grand nombre de matchs joués.]

# Utiliser l'application

## Déclarer ses matchs

- Déclarez **chaque match joué**, avec le score exact, dans les [nombre de jours] jours qui suivent.
- Ne déclarez que des matchs réellement joués : une fausse déclaration peut entraîner le retrait des points.

## Votre pseudo

Le pseudo est attribué par le club. Il ne doit contenir ni nom ni prénom, et rester correct envers tous.

## Aucune donnée personnelle

Ne saisissez **aucune donnée personnelle** dans l'application (nom réel, téléphone, adresse e-mail), ni pour vous ni pour un adversaire : un adversaire extérieur au club est désigné par un libellé neutre.

## Comportement attendu

Fair-play sur le court comme dans l'application. Le club peut désactiver un compte en cas d'abus.

# Vos données personnelles

## Qui traite vos données

[Nom du club], responsable du traitement. Pour toute question : [adresse e-mail de contact du club].

## Les données enregistrées

- votre **pseudo** (attribué par le club), votre classement FFT et votre avatar (un pictogramme et une couleur : aucune photo) ;
- vos engagements dans les saisons, vos matchs, leurs scores et les points obtenus ;
- le journal des actions faites sur votre compte, et vos sessions de connexion.

L'application n'enregistre ni nom, ni prénom, ni adresse e-mail, ni téléphone, ni date de naissance, ni aucune photo. Il n'y a **aucun cookie de suivi**, aucun outil de statistiques ni de publicité : le seul cookie est celui qui vous garde connecté. Les données sont hébergées par [hébergeur et pays d'hébergement].

## Pourquoi

Pour organiser la Race du club : établir le classement, valider les matchs et suivre la progression des joueurs. Base légale : [base légale retenue par le club, par exemple l'intérêt légitime du club].

## Combien de temps

- Les saisons et leurs matchs sont conservés sous pseudonyme pour l'historique du club.
- Le journal des actions est conservé **5 ans**, les sessions de connexion 30 jours au plus.
- Un compte qui a un historique n'est pas supprimé mais désactivé, [durée de conservation] après le départ du joueur.

## Vos droits

Vous pouvez consulter et télécharger vos données à tout moment dans [Mon compte](/compte), rubrique **Mes données**. Pour les faire corriger ou effacer, écrivez à [adresse e-mail de contact du club]. Vous pouvez aussi adresser une réclamation à la CNIL ([www.cnil.fr](https://www.cnil.fr)).
`;
