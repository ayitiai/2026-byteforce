# AI.2 — Adaptateur réel d’embeddings

L’interface de `app/embedding/provider.py` et l’adaptateur `app/embedding/multilingual_e5_small.py` implémentent `intfloat/multilingual-e5-small`, révision immuable `fd1525a9fd15316a2d503bf26ab031a61d056e98`, dimension 384 et limite configurée de 512 tokens. L’adaptateur exige explicitement modèle, révision et répertoire de cache, charge exclusivement depuis le snapshot local avec `local_files_only=True`, CPU et sans code distant.

Les requêtes reçoivent `query: ` et les passages `passage: `. Le texte vide est rejeté; le tokenizer compte les tokens avec les tokens spéciaux et refuse les entrées au-delà de 512 au lieu de tronquer silencieusement. L’encodage normalise L2, puis valide nombre de vecteurs, dimension, valeurs finies et norme. Les appels FastAPI passent par `EmbeddingRuntime`, chargé paresseusement une fois par processus, inféré dans un worker AnyIO et protégé par un sémaphore de concurrence et une limite de taille de batch.

Le cache est contrôlé par chemin de snapshot/révision et la somme SHA-256 des configurations modèle/tokenizer, incluant `sentence_bert_config.json`. Un endpoint de statut d’embedding est accessible uniquement avec le token du service privé; il ne divulgue ni cache path ni secret. Le service conserve ses routes answer/analyze/explain en 503; aucun endpoint public d’embedding ou de réponse juridique n’est activé.

Les tests avec `FakeEncoder` valident le contrat logiciel uniquement. Le modèle réel épinglé a été chargé depuis le cache local après autorisation et testé séparément sur phrases synthétiques HT/FR/EN. Réussir à calculer des vecteurs ne démontre pas la qualité de retrieval ni la validité juridique.
