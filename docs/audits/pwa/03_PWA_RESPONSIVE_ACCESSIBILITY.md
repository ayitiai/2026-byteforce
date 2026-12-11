# PWA — Responsive et accessibilité

## Résultats avant modernisation

| Contrôle | Résultat |
|---|---|
| Débordement horizontal, 9 formats × 12 pages (320 à 1920 px) | Aucun (108/108) |
| Contrastes, thèmes clair et sombre | Aucun échec |
| Cibles tactiles | 24 px minimum, 44 px sur écran tactile pour les commandes principales |
| Titres | Un `h1` par page, aucun niveau sauté |
| Lecture à 320 × 568 dans une conversation | 69 % de l'écran |
| Accessibilité Lighthouse | 100 sur quatre pages |

## Défauts

| ID | Constat | Preuve |
|---|---|---|
| T-06 | Encoche, barre d'accueil et clavier non gérés | C, V |
| T-05 | Retour Android | R |
| U-06 | Réponse non annoncée | C |

## À valider sur appareil

Clavier iOS et Android, encoche en paysage, VoiceOver, TalkBack, appareils pliables. Le clavier virtuel n'existe pas dans Chromium sans écran : seules ses conséquences (hauteur réduite) sont simulées.
