# 03 — Évaluation du design system

## Diagnostic

Le design system existe **dans l'application**, mais pas sur le site public. Les couleurs y sont bien définies. Les rayons, ombres, espacements et tailles de texte ne le sont pas. Il faut l'étendre plutôt que le remplacer.

## Palette actuelle

| Rôle | Valeur | Avis |
|---|---|---|
| Bleu nuit | `#0B1930` | À conserver : autorité, identité. À employer moins massivement |
| Bleu action | `#2457E6` | À conserver sur fond clair. Interdit comme texte sur fond sombre (2,62:1) |
| Turquoise | `#12C7B0` | Accent seulement. Trop présent comme action principale |
| Fond clair | `#F4F7FB` | À conserver |
| Succès, alerte, danger | Jetons dédiés | À conserver |
| Administration sombre | Cyan propre | À rapprocher de la marque |

Il n'est pas nécessaire de changer de palette. Le caractère artificiel vient des dégradés, halos et grands fonds sombres, pas des teintes.

## Typographie

| Élément | Constat | Recommandation |
|---|---|---|
| Titres | Manrope | Conserver, graisses 600 à 700 |
| Texte | Inter | Conserver |
| Texte de loi | Serif sur l'article et la fiche de source, pas sur la carte de citation | Serif pour **toute** citation officielle |
| Tailles | 263 usages de 14 px, 136 de 12 px, 18 de 16 px | Lecture à 16 px, 12 px réservé aux métadonnées |

## Espacements, rayons, ombres

| Aspect | Constat | Cible |
|---|---|---|
| Rayons | Au moins neuf valeurs | 6 px (champs, badges), 10 px (boutons), 14 px (cartes, fenêtres) |
| Ombres | 22 ombres écrites à la main | Aucune sur le contenu ; une pour les menus ; une pour les fenêtres |
| Espacements | Échelle Tailwind, sans règle d'usage | 4, 8, 12, 16, 24, 32, 48, 64 px |
| Largeur de lecture | Variable | 65 à 75 caractères pour les textes juridiques |

## Composants

| Composant | État | Décision |
|---|---|---|
| `Button`, `IconButton` | Solides dans l'application, non utilisés par plusieurs pages publiques | Conserver et généraliser |
| `Dialog`, `Menu`, `Toaster` | Focus et clavier prévus | Conserver |
| `Badge` | Très petit, surutilisé | Trois badges au maximum par source |
| `EmptyState` | Clair | Conserver |
| Champs | Deux styles : connexion et application | Unifier |
| Listes déroulantes | Plusieurs styles natifs | Unifier |
| Cartes | Une variante par page | Trois types : cliquable, source, alerte |
| Filtres | Quatre variantes | Unifier |
| Tableaux admin | Non évalués avec données | Vérifier en phase 2 |

## Boutons et formulaires

- Une seule action principale par écran, en bleu.
- Action secondaire : bordure. Action discrète : texte.
- Danger : rouge, jamais à côté de l'action principale.
- Champs d'au moins 44 px, libellé visible, erreur sous le champ.
- Conserver `Field` et `PasswordField`, en remplaçant leurs gris par des jetons.

## Cohérence

| Zone | Note /10 | Raison |
|---|---:|---|
| Application | 7 | Jetons suivis |
| Connexion | 5 | Style proche, code séparé |
| Site public | 3 | Couleurs écrites à la main, origine de UI-01 |
| Administration | 6 | Cohérente, identité distincte |

## À conserver

Jetons sémantiques, thèmes, composants de base, icônes lucide au trait, tailles tactiles, logo à la balance.

## À améliorer

Site public sans jetons, lien du thème sombre, rayons, ombres, échelle de texte, filtres et champs.

## Recommandation de design system

1. Ajouter les jetons manquants : lien, rayon, ombre, taille de texte.
2. Créer six composants métier : **bandeau d'état de réponse**, **citation officielle**, **renvoi de source**, **statut du texte**, **en-tête de document**, **filtre**.
3. Migrer le site public, page par page.
4. Interdire les couleurs en dur par une règle de contrôle.
5. Documenter chaque composant avec ses états : normal, survol, focus, désactivé, chargement, erreur.
