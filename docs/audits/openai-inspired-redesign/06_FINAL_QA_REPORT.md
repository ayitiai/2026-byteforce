# 6. Rapport qualité final

Date : 11 décembre 2026. Changements locaux : aucun commit, push ou déploiement.

| Contrôle | Résultat |
|---|---|
| Lint | Aucune erreur |
| Tests unitaires | 411 réussis sur 411 |
| Tests PWA | 12 réussis sur 12 |
| Tests navigateur (suite complète) | 163 réussis, 113 ignorés par la suite, **8 échecs antérieurs** |
| Compilation de production | Réussie |
| Contraste, thèmes clair et sombre, 12 pages | Aucun défaut |
| Lighthouse accessibilité (accueil, assistant, ressources) | 100 |

La suite complète a précédé trois retouches finales (menu mobile, espacement et lien de l'accueil). Les tests unitaires, PWA, de mise en page et de l'accueil ont été relancés ensuite.

## Les 8 échecs

`e2e/admin.spec.js`, lignes 34, 52, 64 et 74, sur ordinateur et mobile. Ils se produisent aussi sur le commit `4fe02f2` sans nos changements. L'administration est hors périmètre. Aucun test supprimé ; deux ont été adaptés aux nouveaux textes de l'accueil et de l'en-tête.

## Performance (Lighthouse mobile, médiane de 3 mesures)

| Page | Score | Plus grand élément visible |
|---|---|---|
| Accueil | 89 | 1,8 s |
| Assistant | 75 | 3,6 s |
| Ressources | 89 | 2,6 s |

Mesures indicatives : Google Fonts était injoignable par moments. La recherche n'a pas pu être remesurée.

## Comparaison avant et après

| Critère | Avant | Après |
|---|---|---|
| Hiérarchie | Titres gras de taille proche | Quatre niveaux distincts |
| Espacement | 40 à 56 px entre sections | 64 à 96 px, filets |
| Bouton principal de l'accueil | Absent du haut de page | Visible sans défiler |
| Encadrés dans « À propos » | Treize encadrés | Aucune |
| Fonctionnalités de l'accueil | Décrites | Utilisables sur place |

## Reste à faire

- Connexion réelle (Supabase, Google, GitHub) et question réelle à l'assistant : non testées.
- Kreyòl : 24 libellés à relire.
- Tableau de bord et profil : inexistants, à concevoir si souhaités.
- Corriger les 8 tests d'administration.
