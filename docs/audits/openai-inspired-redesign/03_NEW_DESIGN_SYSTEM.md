# 3. Système de design

Il prolonge l'existant : mêmes jetons de couleur, mêmes polices, mêmes rayons. Aucune dépendance ajoutée.

## Couleurs

Page blanche (`#ffffff`) au lieu du gris bleuté. Bleu nuit pour le texte, bleu institutionnel pour les actions, jaune et rouge pour les avertissements. Le thème sombre est conservé.

## Titres

Manrope en graisse 500, interlettrage serré, taille fluide.

| Utilitaire | Usage | Taille |
|---|---|---|
| `ed-display` | Titre de l'accueil | 38 à 72 px |
| `ed-title` | Titre d'une page | 34 à 52 px |
| `ed-heading` | Titre d'une section | 26 à 36 px |
| `ed-lead` | Phrase d'introduction | 17 à 20 px |

Texte courant en Inter 16 px. Textes de loi en serif (`legal-text`), inchangé.

## Mise en page

Colonne de 1 152 px, texte limité à 672 px. Les sections sont séparées par un filet et 64 à 96 px d'espace.

## Composants (`frontend/src/components/layout/Editorial.jsx`)

| Composant | Rôle |
|---|---|
| `PageIntro` | Titre et introduction d'une page |
| `Section` | Titre à gauche, contenu à droite |
| `DefinitionRows` | Points séparés par des filets |
| `MoreLink` | Lien autonome avec flèche |
| `TeamList` | Fondateurs |

Boutons : `btn btn-primary` (un par écran) et `btn btn-secondary`.

## Interactions

Survol, focus et appui sur tous les liens et boutons. Défilement doux vers les ancres. Tout est neutralisé par `prefers-reduced-motion`.

Les règles sont vérifiées par `src/styles/design.test.js` : pas de dégradé, d'ombre décorative, de flou ni de couleur hors jetons.
