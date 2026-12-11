# PWA — Audit UI/UX mobile

Hauteurs mesurées sur 412 × 839 px. La refonte A–F (même jour) a déjà traité réponses, citations, erreurs et authentification ; seuls les écarts restants figurent ici.

## Navigation

| ID | Constat | Preuve |
|---|---|---|
| U-01 | Changer de section demande deux gestes (menu, puis lien) : Recherche, Textes et Enregistrements sont invisibles au départ | R |
| U-02 | « Textes et ressources » quitte l'application pour une page de site, avec un autre en-tête et un autre menu | R |
| U-03 | Support, À propos et Avertissement juridique accessibles seulement depuis les pages publiques | C |

**Barre inférieure : oui, à quatre entrées** (Assistant, Recherche, Textes, Enregistrés). Elle se cache dans une conversation et quand le clavier est ouvert : elle prendrait sinon 56 px à la lecture, alors que 69 % de l'écran y est réservé à 320 × 568.

## Accueil de l'application

Il n'existe pas de tableau de bord : l'application s'ouvre sur l'assistant, ce qui permet d'agir tout de suite. Le remplacer par des cartes ralentirait l'action principale.

| ID | Constat | Preuve |
|---|---|---|
| U-04 | Reprendre une conversation récente demande d'ouvrir le menu | R |

## Assistant

| ID | Constat | Preuve |
|---|---|---|
| U-05 | Hors ligne, une question peut être envoyée et échoue ensuite | R |
| U-06 | L'arrivée de la réponse n'est pas annoncée aux lecteurs d'écran | C |
| U-07 | Le bandeau hors ligne occupe trois lignes | R |

Conformes : réponse affichée depuis son début, pas de défilement forcé vers la fin, avertissements avant le texte, sources cliquables.

## Autres pages

| ID | Constat | Preuve |
|---|---|---|
| U-08 | Annuaire : 6 593 px ; dix fiches affichées d’emblée sur téléphone | R |
| U-09 | Faute : « applicable en Canada » | R |
| U-10 | Pas de page « Mon compte » : elle demande le backend, hors périmètre | C |
| U-11 | L'anglais est cité dans le brief ; l'application propose le français et le créole | C |
