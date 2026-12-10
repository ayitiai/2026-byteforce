# 05 — Feuille de route UI/UX

Ordre conseillé : **A, B, C, D, E, F**. Le contenu et la confiance passent avant l'apparence. Chemins relatifs à `frontend/src/`. Rien n'est commencé.

## Décisions attendues avant de démarrer

| Décision | Recommandation |
|---|---|
| Afficher les avertissements après la démonstration ? | Oui |
| Conserver « Pro / Standard » ? | Oui si c'est une offre ; sinon « Avec sources / Sans source » |
| Essai sans compte ? | À chiffrer ; sinon, prévenir clairement |
| Synchroniser les conversations ? | Oui à terme ; corriger le texte tout de suite |
| Interface en anglais ? | Après la refonte |

## Phase A — Corrections critiques

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Alertes masquées (LT-01, LT-03) | État visible en tête de chaque réponse | `services/config.js`, `components/chat/Message.jsx` | Accord du propriétaire | Moyen : change la démonstration | Une réponse partielle, sans source ou contradictoire le dit sans clic |
| Note d'applicabilité masquée (LT-02) | Statut vu avant le texte | `pages/ArticlePage.jsx`, `components/search/ArticleItem.jsx` | Accord du propriétaire | Faible | « Texte officiel » n'apparaît jamais sur un texte non vérifié |
| Mot de passe oublié (UX-01) | Parcours complet | `components/auth/*`, `services/auth.js`, `App.jsx` | Authentification, courriel Supabase | Élevé | Un compte de test récupère l'accès |
| Réponse ouverte par la fin (UX-02) | Question en haut de l'écran | `pages/ChatPage.jsx` | Aucune | Moyen : affichage progressif | Début visible à 375 et 1440 px, dans les deux modes d'affichage |
| Textes invisibles (UI-01) | Contraste conforme | `pages/AboutPage.jsx`, `components/resources/ResourceFilters.jsx` | Aucune | Faible | Ratio d'au moins 4,5:1 |

## Phase B — Structure et navigation

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Noms ambigus (UX-04, LO-03) | Cinq libellés distincts | `layout/Layout.jsx`, `shell/Sidebar.jsx`, traductions | Validation des noms | Faible | 4 personnes sur 5 trouvent un article et un élément enregistré |
| Ressources trop longue (UX-06) | Deux vues, fiches compactes | `pages/RessourcesPage.jsx`, `components/resources/*` | Liens existants | Moyen | Moins de 8 écrans à 375 px |
| Page orpheline `/resultat` | Retrait ou fusion | `App.jsx`, `pages/ResultPage.jsx` | Confirmer l'usage | Faible | Aucun lien mort |
| Doublons (UX-09) | Accueil et assistant distincts | `HomePage.jsx`, `Welcome.jsx` | Phase D | Faible | Aucune section répétée |

## Phase C — Identité visuelle

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Univers multiples (UI-03) | Base claire commune | `styles/tokens.css`, `index.css`, `layout/*` | Accord visuel | Moyen | Aucun changement d'univers entre accueil, connexion et application |
| Codes « IA » (UI-04) | Style éditorial et documentaire | `HomePage.jsx`, `Welcome.jsx`, `RessourcesPage.jsx` | UI-03 | Faible | Ni étincelle, ni halo, ni dégradé décoratif |
| Rayons et ombres (UI-05) | Trois rayons, deux ombres | Composants | Jetons | Moyen : large périmètre | Contrôle automatique sans exception |
| Liens en sombre (UI-02) | Lien lisible | `styles/tokens.css` | Aucune | Faible | Ratio d'au moins 4,5:1 |
| Deux actions principales (UI-07) | Bleu seul | Pages publiques | Jetons | Faible | Une action principale par écran |

## Phase D — Parcours principaux

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Accueil peu clair (UX-05, LT-06) | Valeur comprise en 5 secondes | `HomePage.jsx` | Phase C, exemple validé par un juriste | Moyen | 4 personnes sur 5 décrivent correctement le service |
| Compte tardif (UX-03) | Exigence annoncée | `HomePage.jsx`, `SignInPrompt.jsx` | Décision produit | Faible | Message visible avant l'envoi |
| Sources peu visibles (LT-05, LT-07) | Renvois actifs, extrait lisible | `Markdown.jsx`, `CitationCard.jsx`, `LegalSources.jsx` | Format des renvois du service | Moyen | De la phrase à l'article en un clic |
| « Approuvée » (LT-04) | Libellé sans ambiguïté | `Message.jsx`, traductions | Relecture juridique | Faible | Aucun terme ne suggère une validation humaine |
| Promesse de conversations (UX-08) | Texte exact | `AuthPage.jsx` | Aucune | Faible | Texte conforme au stockage réel |
| Support inactif (UX-07) | Canal fonctionnel | `SupportPage.jsx` | Boîte de courriel | Faible | Un message de test reçoit une réponse |
| Inscription, compte (UX-10, UX-12) | Inscription courte, page de compte | `components/auth/*`, nouvelle page | Backend | Élevé | Profil modifiable ; inscription sous une minute |

## Phase E — Responsive et accessibilité

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Lecture mobile (RE-03, RE-04) | Plus d'espace | `Composer.jsx`, `CitationCard.jsx` | Phase D | Moyen | 65 % de l'écran pour lire à 320×568 |
| Tablette (RE-01, RE-02) | Mise en page propre | `Layout.jsx`, `LegalDocumentLibrary.jsx` | Phase B | Faible | Aucun élément hors cadre à 768 px |
| Contrastes (A-01) | Niveau AA | Connexion, Ressources, Avertissement | Phase C | Faible | Aucun échec mesuré |
| Cibles, titres (A-03 à A-05) | Navigation fiable | Plusieurs pages | Aucune | Faible | Test lecteur d'écran réussi sur 3 tâches |
| Créole (LO-01, LO-02) | Interface complète | Ressources, Document, Base juridique | Relecture par un locuteur | Faible | Aucun bouton français, hors titres officiels |

## Phase F — Finitions et qualité

| Problème | Résultat attendu | Fichiers | Dépendances | Risque | Critère d'acceptation |
|---|---|---|---|---|---|
| Messages techniques (UX-11) | Langage courant | `services/http.js`, pages | Aucune | Faible | Plus de « API » ni « corpus » dans les erreurs |
| Chargement (PE-01, PE-02) | Plus rapide et stable | Configuration, accueil, assistant | Phase C | Moyen | Contenu sous 2,5 s, décalage sous 0,1, médiane de 5 mesures |
| Finition (UI-08, UI-09, LT-08, UX-13, UX-14) | Détails soignés | Divers | Aucune | Faible | Revue visuelle aux sept formats |
| Contrôle qualité | Non-régression | Tests | Toutes | Faible | Tests, build et comparaison visuelle réussis |

## Premier lot conseillé

Phase A hors mot de passe : quatre corrections de faible effort, sans backend. Le mot de passe oublié se traite en parallèle, avec une autorisation propre à l'authentification.
