# PWA — Direction de conception

## Principe

Une seule identité, un seul jeu de tokens. L'application installée garde les composants du site ; seule la structure change sur téléphone.

## Architecture mobile

| Zone | Rôle |
|---|---|
| En-tête, 56 px | Menu, titre, nouvelle conversation |
| Contenu | Une seule zone qui défile |
| Saisie ou barre inférieure | Saisie en conversation, barre de quatre entrées ailleurs |

Le menu latéral garde l'historique, les paramètres, le compte et l'aide.

## Composants

| Composant | Règle |
|---|---|
| Barre inférieure | Icône et texte, 56 px, section active indiquée par la couleur et un trait |
| Fenêtres | Feuille basse sur téléphone, au-dessus de la barre système, fermée par Retour |
| Bandeau de connexion | Dans le flux, deux lignes au plus, jamais par-dessus la saisie |
| Installation | Proposée dans le menu et les paramètres ; jamais de fenêtre spontanée |
| Mise à jour | À la demande, jamais pendant une réponse, brouillon conservé |

## Interdits

Pas de réponse simulée hors ligne, pas d'avertissement masqué sur petit écran, pas de notification push, pas d'effet décoratif.
