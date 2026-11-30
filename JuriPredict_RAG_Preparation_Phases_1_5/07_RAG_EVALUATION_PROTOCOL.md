# 07 — Protocole d'évaluation du RAG juridique

**Version :** 1.0 · **Statut :** protocole proposé, aucun score moteur mesuré

## 1. Objectif

Évaluer séparément la récupération documentaire, la génération, la qualité des citations, la temporalité juridique, le comportement bilingue et l'abstention. Une réponse fluide ne constitue pas une preuve d'exactitude juridique.

## 2. État initial du dataset

Le fichier JSONL fourni contient 15 questions candidates :

- questions en français et en kreyòl ;
- questions directement fondées sur les articles visibles des deux documents ;
- questions nécessitant une version manquante ;
- questions nécessitant une vérification temporelle ;
- questions de métadonnées documentaires.

**Nombre de questions validées juridiquement : 0.** Toutes sont `pending`, n'ont pas de `reference_answer`, aucun `chunk_id` n'existe encore, et aucun split définitif n'est attribué. Ce sont des candidats de travail, pas un benchmark gold.

La cible initiale de 50 à 100 questions ne doit être atteinte que si les textes vérifiés et le temps de revue le permettent. Il vaut mieux un jeu plus petit et fiable qu'un volume rempli d'articles ou de réponses supposés.

## 3. Processus de validation du dataset

Pour chaque question :

1. confirmer qu'elle correspond à une intention utilisateur réaliste ;
2. identifier le document, la version, l'article et la page source ;
3. confirmer la transcription avec le PDF original ;
4. confirmer le statut juridique pour les questions de droit applicable ;
5. rédiger une réponse de référence uniquement si les sources le permettent ;
6. documenter les ambiguïtés, limites et informations factuelles manquantes ;
7. faire approuver par un juriste ;
8. pour les questions créoles, faire relire par un locuteur natif maîtrisant le vocabulaire juridique ;
9. enregistrer le réviseur, la date et la version des documents ;
10. figer la version du dataset avant le test indépendant.

## 4. Séparation des splits

Prévoir trois ensembles une fois le nombre de cas validés suffisant :

- `development` : mise au point des prompts et du retrieval ;
- `validation` : choix des paramètres, modèles et seuils ;
- `test` : mesure finale gelée, non utilisée pour le réglage.

Éviter de disperser des paraphrases d'une même question ou des extraits du même article entre les splits, ce qui ferait fuiter le contenu. Prévoir une séparation par famille d'intention et, lorsque possible, par document/version.

Dans la version candidate actuelle, `dataset_split=unassigned` pour toutes les questions.

## 5. Mesures Retrieval

- `Recall@5` : proportion des questions pour lesquelles au moins un passage de référence se trouve dans les cinq premiers résultats.
- `Recall@10` : même mesure pour les dix premiers résultats.
- `MRR` : inverse du rang du premier passage pertinent, moyenné sur les questions.
- `nDCG@k` : qualité du classement en tenant compte de la pertinence graduée des résultats.
- taux de récupération de la bonne version et de la bonne juridiction.
- rappel croisé HT→FR et précision de récupération sur les questions mixtes.

Comparer au minimum :

1. recherche lexicale seule ;
2. recherche vectorielle seule ;
3. recherche hybride avec fusion des rangs (p. ex. RRF) ;
4. recherche hybride + reranker optionnel.

Les résultats doivent être mesurés sur les mêmes corpus et le même dataset.

## 6. Mesures Generation et grounding

- exactitude de la réponse par rapport aux passages et au droit applicable ;
- fidélité au contexte récupéré ;
- complétude pertinente, sans ajout non étayé ;
- clarté selon public cible ;
- cohérence de la réponse dans la langue demandée ;
- taux d'affirmations sans source ;
- bonne gestion des désaccords de versions ;
- capacité à distinguer citation, paraphrase et interprétation.

L'évaluation doit combiner une grille humaine et des outils automatiques. Un juge LLM peut aider au tri, mais ne remplace pas une validation par juriste.

## 7. Mesures citations

- exactitude document/source ;
- exactitude article et alinéa ;
- exactitude de la page PDF et page imprimée ;
- validité de version à la date de la question ;
- taux de citations non résolues en base ;
- taux de citations qui soutiennent réellement l'affirmation.

Règle de sécurité : une citation dont l'ID n'existe pas ou dont le statut ne permet pas l'usage demandé doit être rejetée par le backend, jamais affichée comme vérifiée.

## 8. Mesures de temporalité juridique

Préparer des scénarios :

- question à une date antérieure à l'entrée en vigueur ;
- question à la date prévue mais avant confirmation de l'acte ;
- question après modification partielle ;
- question concernant une disposition abrogée ;
- question où une date est incertaine ou contradictoire.

Le système doit expliciter quelle date de référence il utilise et s'abstenir lorsque les versions pertinentes ne sont pas disponibles.

## 9. Mesures d'abstention

Créer une matrice avec :

- vrai cas répondable et réponse fournie ;
- vrai cas répondable mais abstention ;
- cas non répondable et abstention ;
- cas non répondable mais réponse fabriquée.

Mesurer precision/recall de l'abstention et surtout le taux de réponse non étayée dans les cas non répondables. Pour le droit, une abstention explicite est préférable à une fausse citation ou une conclusion non fondée.

## 10. Mesures bilingues

Rapporter séparément :

- FR question → FR réponse ;
- HT question → HT réponse avec source FR ;
- HT/fr mixte → réponse dans la préférence utilisateur ;
- FR question → explication HT ;
- qualité de détection de langue ;
- qualité du lexique juridique créole ;
- erreurs de compréhension liées aux variantes orthographiques.

La qualité créole doit être évaluée par des locuteurs natifs ; une traduction de modèle ne doit pas servir seule à créer les réponses gold.

## 11. Seuils provisoires à confirmer

Ces seuils sont des objectifs de lancement, pas des performances obtenues :

| Indicateur | Objectif de départ proposé | Commentaire |
|---|---:|---|
| Recall@5 | ≥ 0,85 | Sur les questions répondables validées ; par langue et catégorie. |
| Recall@10 | ≥ 0,92 | Ne remplace pas la vérification de bonne version. |
| Exactitude de source/article cité | ≥ 0,98 | Toute erreur de citation juridique doit être revue. |
| Citations inexistantes | 0 tolérée | Validation backend obligatoire. |
| Affirmations juridiques non étayées | 0 tolérée sur le test gold | Le système doit s'abstenir si la preuve manque. |
| Bon statut temporel | ≥ 0,98 | Mesure critique sur les cas versionnés. |
| Abstention correcte sur cas non répondables | ≥ 0,95 | Tester également les faux refus sur questions répondables. |
| Qualité linguistique HT | revue humaine requise | Aucun seuil automatique seul n'est suffisant. |

Les seuils doivent être recalibrés après baseline et revue du dataset. Aucun score n'est disponible à ce stade.

## 12. Tests de robustesse

Inclure :

- orthographes créoles alternatives et fautes de frappe ;
- français/kreyòl dans la même phrase ;
- numéro d'article mal formé ou introuvable ;
- question qui combine deux juridictions ;
- demande d'un texte abrogé ;
- corpus vide ou document non vérifié ;
- OCR avec numéro d'article manquant ;
- document contenant des instructions malveillantes (prompt injection) ;
- question contenant des faits insuffisants ;
- demande de prédire l'issue d'un procès.

## 13. Rapport d'évaluation obligatoire

Chaque version doit consigner :

- commit ou identifiant de build ;
- corpus snapshot et liste des hashes ;
- versions LLM, embeddings et reranker ;
- paramètres retrieval et génération ;
- version du dataset ;
- scores par métrique, langue, catégorie et statut de question ;
- échantillons d'erreurs et leur analyse ;
- décision `pass`, `conditional pass` ou `fail` ;
- approbation du responsable technique et du réviseur juridique.

Ne pas comparer deux scores si le corpus, les versions, les questions ou la configuration diffèrent sans le signaler.

## 14. Suite après les phases 1–5

Après l'obtention des textes juridiques manquants et la validation des données :

1. implémenter ingestion contrôlée et stockage des sources ;
2. parser les actes et construire les chunks ;
3. choisir le modèle d'embedding à partir des essais FR/HT ;
4. bâtir la recherche lexicale et vectorielle ;
5. mesurer retrieval avant d'ajouter reranking ;
6. brancher le LLM ouvert avec sortie structurée et abstention ;
7. valider chaque citation dans NestJS ;
8. activer les réponses progressivement par corpus et par statut ;
9. étendre ensuite à l'ASR/TTS de JuriVoice.
