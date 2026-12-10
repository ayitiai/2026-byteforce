# 04 — Audit responsive et accessibilité

## Conclusion

La structure responsive est bonne : aucun débordement horizontal de page, hors administration à 320 px pendant le chargement. Le vrai problème est **l'espace de lecture sur mobile**. L'accessibilité est avancée au clavier, mais **n'est pas conforme WCAG 2.2 AA** à cause des contrastes.

Méthode : Chromium, 18 écrans, sept formats. Aucun appareil réel.

## Résultats par résolution

| Format | Résultat | Défauts |
|---|---|---|
| 320×568 | Utilisable | 57 % de l'écran reste pour lire une réponse ; saisie de 190 px ; admin +8 px au chargement |
| 375×812 | Bon | Citations étroites ; Ressources sur 22 écrans |
| 430×932 | Bon | Mêmes limites, moins marquées |
| 768×1024 | Moyen | Filtre « Tous les statuts » hors de son cadre ; en-tête sur deux rangées |
| 1366×768 | Bon | Bouton d'inscription au bord de l'écran ; suggestions de l'accueil sous la ligne de flottaison |
| 1440×900 | Bon | Début de réponse hors écran |
| 1920×1080 | Bon | Espace latéral inutilisé ; un panneau de sources y trouverait sa place |

## Par appareil

**Mobile.** Menu et tiroir clairs, commandes principales à 44 px. À corriger : saisie trop haute, retraits cumulés des citations, icônes sur deux lignes, textes de 12 px.

**Tablette.** C'est le format le moins soigné : entre menu mobile et menu complet, filtres trop larges.

**Ordinateur.** Stable. La réponse et ses sources sont empilées alors que la largeur permet de les lire côte à côte.

## Accessibilité WCAG 2.2 AA

| Critère | Résultat | Détail |
|---|---|---|
| 1.4.3 Contraste | **Échec** | Voir le tableau suivant |
| 1.4.10 Redistribution | Conforme sur l'application et le site public | 320 px sans défilement horizontal |
| 1.4.11 Contraste des composants | À vérifier | Bordures de champs claires |
| 2.1.1 Clavier | Conforme sur les pages testées | Accueil, assistant, connexion |
| 2.4.1 Lien d'évitement | Conforme | « Aller au contenu » |
| 2.4.2 Titre de page | Partiel | Titres génériques (A-05) |
| 2.4.6 Titres et libellés | Partiel | Niveaux incohérents (A-04) |
| 2.4.7 Focus visible | Conforme, un point à vérifier | Saisie de l'accueil |
| 2.5.8 Taille de cible | À vérifier | Liens de 16 à 20 px ; exception d'espacement possible |
| 3.1.2 Langue des passages | À vérifier | Textes français en mode créole |
| 3.3.2 Étiquettes | **Échec visuel** | Quatre libellés de filtres invisibles |
| 4.1.2 Nom et rôle | Conforme au contrôle automatique | Aucun bouton ni champ sans nom |
| 4.1.3 Messages d'état | Présent | À confirmer au lecteur d'écran |

### Échecs de contraste mesurés

| Emplacement | Ratio | Minimum |
|---|---:|---:|
| « Nos principes », À propos | 1,00 | 3 |
| Libellés des filtres, Ressources | 1,00 | 4,5 |
| Liens sur carte, thème sombre | 2,62 | 4,5 |
| Lien bleu, Ressources (bas de page) | 2,62 | 4,5 |
| Textes gris, connexion et inscription | 2,63 | 4,5 |
| Lien d'assistance, Avertissement | 2,99 | 4,5 |
| Métadonnées des documents, Ressources | 3,23 | 4,5 |
| « Besoin d'aide ? », Avertissement | 3,69 | 4,5 |
| Compteurs, Ressources | 4,30 à 4,35 | 4,5 |
| Rôles de l'équipe, À propos | 4,43 | 4,5 |

## Correctifs recommandés

| Ordre | Correctif | Réf. | Effort |
|---:|---|---|---|
| 1 | Rétablir les textes invisibles | UI-01 | Faible |
| 2 | Créer un jeton de lien pour le thème sombre | UI-02 | Faible |
| 3 | Corriger les gris | A-01 | Faible |
| 4 | Agrandir les liens de source | A-03 | Faible |
| 5 | Ouvrir la réponse par le début | UX-02 | Faible |
| 6 | Compacter saisie et citations sur mobile | RE-03, RE-04 | Moyen |
| 7 | Corriger la tablette | RE-01, RE-02 | Faible |
| 8 | Ordonner titres et titres d'onglet | A-04, A-05 | Faible |

## Contrôles à faire en phase 2

- NVDA et VoiceOver sur : poser une question, lire la réponse, ouvrir une source.
- iPhone et Android réels, clavier ouvert.
- Safari et Firefox.
- Zoom texte à 200 %.
- Contraste des textes posés sur dégradé.
