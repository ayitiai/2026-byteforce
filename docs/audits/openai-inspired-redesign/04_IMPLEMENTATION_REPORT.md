# 4. Réalisation

Changements limités à `frontend/`. API, Supabase Auth, OAuth, moteur, corpus et service worker : inchangés. Aucun commit, push ou déploiement.

## Accueil

1. Titre, phrase, deux boutons. Un visiteur lit qu'un compte est nécessaire pour une réponse.
2. « Une nouvelle approche de l'accès au droit. »
3. Fonctionnalités : le champ de question, le champ de recherche et les pays sont utilisables sur place. Ils remplacent des illustrations.
4. Ce que l'assistant couvre (Constitution, Code pénal) et ce qui se lit seulement.
5. Approche, avec l'avertissement.
6. À propos, puis ByteForce et ses fondateurs.

Sections retirées de l'accueil : « Comment ça marche » et « À qui s'adresse JuriPredict AI ? ». Les publics restent cités dans le texte de présentation.

## Autres pages

| Page | Changement |
|---|---|
| En-tête | Fonctionnalités, Recherche, Ressources, À propos ; bouton en contour sur l'accueil, bleu ailleurs |
| Pied de page | Clair, trois colonnes |
| À propos | Sommaire, sections à filets, textes validés repris |
| Ressources | Onglets soulignés, documents en liste |
| Recherche | Champ agrandi, résultats en liste |
| Connexion, inscription | Une colonne centrée, panneau décoratif retiré |
| Assistant | Titres et interligne des réponses, avertissements à filet latéral, toujours affichés |
| Avertissement, support, erreur 404 | Même langage visuel |

## Choix à connaître

- **« Accéder à JuriPredict AI »** mène à l'assistant. Un visiteur y trouve « Se connecter » et « Créer un compte ».
- **Le champ de question** a quitté le haut de page pour la section Fonctionnalités.
- **Kreyòl** : 24 libellés nouveaux à relire par un locuteur natif, signalés dans `src/lib/i18n.ht.js`.
