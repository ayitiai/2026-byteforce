# 01 — Vue d'ensemble de l'audit frontend

Audit du 10 décembre 2026, branche `ci/github-actions` (commit `8150942`). Diagnostic seul : aucun fichier de l'application n'a été modifié.

## Résumé exécutif

**Score UI/UX : 55/100.** La base technique est saine. L'interface reste stable du mobile au grand écran et le code prévoit déjà sources, statuts et limites. Elle n'est pas prête pour une offre commerciale, pour trois raisons :

1. **La confiance juridique est affaiblie par l'affichage.** Les avertissements transmis avec une réponse sont masqués par défaut. Une réponse partielle, sans source ou signalée comme peut-être abrogée ressemble à une réponse fiable.
2. **Le produit ressemble à un assistant conversationnel générique.** Le titre d'accueil, le sélecteur « Pro / Standard », les étincelles et les dégradés rappellent ChatGPT. La recherche documentaire, qui fait la valeur du produit, passe au second plan.
3. **Des parcours essentiels sont incomplets.** Il n'y a pas de récupération de mot de passe, le compte est exigé sans prévenir, l'écran saute en bas de la réponse et quatre rubriques portent des noms presque identiques.

La refonte doit commencer par la confiance et les blocages (phase A), avant l'habillage visuel (phase C).

## Décision à prendre en premier

`VITE_SHOW_ANSWER_NOTICES` vaut `false` par défaut. C'est un choix du propriétaire pour la démonstration au jury. **Il faut décider s'il reste valable après la démonstration.** Recommandation : rétablir les avertissements avant toute utilisation par le public.

## Score et méthode

Note d'expert, pondérée selon les attentes d'un service juridique. Ce n'est pas une mesure automatique.

| Critère | Poids | Note | Justification |
|---|---:|---:|---|
| Crédibilité LegalTech | 20 | 8 | Modèle de sources riche, mais alertes masquées et promesses trop larges |
| Navigation et hiérarchie | 15 | 8 | Structure simple, libellés ambigus, page Ressources trop longue |
| Parcours utilisateur | 15 | 7,5 | Question conservée à la connexion, mais ruptures importantes |
| Identité visuelle | 10 | 5 | Palette cohérente, codes visuels très « IA » |
| Cohérence du design system | 10 | 5 | Jetons de couleur présents, pages publiques hors système |
| Responsive | 10 | 8 | Défauts localisés |
| Accessibilité | 10 | 6 | Bon clavier, échecs de contraste francs |
| Localisation | 5 | 4 | Créole bien avancé, pages documentaires oubliées |
| Performance perçue | 5 | 3,5 | Chargement correct, lent sur réseau mobile modeste |
| **Total** | **100** | **55** | |

## Architecture réelle des pages

| Page | Route | Accès | Rôle | État |
|---|---|---|---|---|
| Accueil | `/` | Public | Découverte, première question | À repenser |
| Ressources | `/ressources` | Public | Textes haïtiens, annuaire par pays | À restructurer |
| Document | `/ressources/document/:id` | Public | Lecture PDF | Correct |
| À propos | `/a-propos` | Public | Mission, équipe | Titre invisible |
| Avertissement | `/avertissement-juridique` | Public | Limites légales | Contraste insuffisant |
| Support | `/support` | Public | Contact | Adresse inactive |
| Page introuvable | `*` | Public | Erreur | Correct |
| Connexion / Inscription | `/connexion`, `/inscription` | Public | Compte | Incomplet |
| Retour de connexion | `/auth/callback` | Technique | Google, GitHub, courriel | Correct |
| Assistant | `/assistant`, `/assistant/c/:id` | Compte requis pour questionner | Question et réponse | À refondre |
| Recherche juridique | `/base-juridique` | Public | Recherche d'articles | À renforcer |
| Article | `/base-juridique/:id` | Public | Texte et explication | À renforcer |
| Bibliothèque | `/bibliotheque` | Public, stockage local | Éléments enregistrés | Correct |
| Skills | `/skills`, `/skills/:id` | Public | Guides | À renommer |
| Résultat | `/resultat` | Public | Ancienne analyse | Orpheline |
| Administration | `/admin/*` | Rôle admin | Gestion | Cohérente mais séparée |

N'existent pas : mot de passe oublié, tableau de bord utilisateur, page de profil, page d'historique (il est dans la barre latérale). Les paramètres sont une fenêtre, pas une page.

## Principaux problèmes

Les identifiants renvoient au rapport 02.

| Rang | Problème | Réf. | Priorité |
|---:|---|---|---|
| 1 | Avertissements juridiques masqués | LT-01, LT-02, LT-03 | P0 |
| 2 | Aucune récupération de mot de passe | UX-01 | P0 |
| 3 | Le début de la réponse sort de l'écran | UX-02 | P0 |
| 4 | Textes invisibles, liens illisibles en thème sombre | UI-01, UI-02 | P0 / P1 |
| 5 | Accueil sans proposition de valeur, compte exigé par surprise | UX-03, UX-05 | P1 |

## Forces à préserver

- Couleurs sémantiques et thèmes clair/sombre dans l'application.
- Corpus annoncé avec honnêteté sur l'accueil (Constitution et Code pénal).
- Fiche de source : extrait, article, version, statut et page, avec texte officiel et reformulation distingués.
- Cibles tactiles de 44 px sur la plupart des commandes, lien d'évitement, focus visible.
- Question de l'invité conservée pendant la connexion.
- Aucune barre de défilement horizontale sur les pages publiques et l'application, aux sept formats.
- Interface française et créole.

## Niveau de maturité

| Dimension | Niveau |
|---|---|
| Socle technique | Produit en préparation |
| Design system | Émergent |
| Expérience utilisateur | Prototype avancé |
| Confiance juridique | Insuffisante en configuration par défaut |
| Offre commerciale | Démonstration |

## Risques

- **Juridique et réputation :** une personne peut agir sur un texte non vérifié sans avoir été avertie.
- **Conversion :** découverte tardive du compte obligatoire, puis inscription en deux étapes.
- **Support :** un mot de passe perdu bloque un compte, et l'adresse de support n'est pas active.
- **Refonte :** traiter l'apparence avant les parcours rendrait les défauts plus crédibles.

## Méthode et limites

Réalisé : lecture du code, 18 écrans capturés à 7 résolutions, contrastes calculés, clavier, thème sombre, créole, réponses simulées interceptées dans le navigateur, chargement du site public en lecture seule.

Non réalisé :
- Lighthouse (non installé, aucune dépendance ajoutée).
- Téléphones réels, Safari, Firefox et lecteurs d'écran.
- Parcours connecté avec un vrai compte et réponses du service réel.
- Administration avec données : seuls le chargement et les erreurs ont été vus.
- Contraste des textes sur dégradé, non calculable automatiquement.
