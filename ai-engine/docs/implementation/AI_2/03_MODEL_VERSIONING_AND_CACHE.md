# AI.2 — Versionnement et cache modèle

- Identifiant : `intfloat/multilingual-e5-small`.
- Révision Hugging Face approuvée par l’adaptateur : `fd1525a9fd15316a2d503bf26ab031a61d056e98`.
- Dimension et limite vérifiées dans la configuration du commit : `hidden_size=384`, `max_position_embeddings=512`; longueur maximale Sentence Transformers vérifiée sur le snapshot chargé : 512; exécution CPU; normalisation L2.
- Prétraitement : `e5-prefix-normalize-v1` (préfixe distinct par rôle, validation de longueur, normalisation de sortie).
- Empreinte de configuration : SHA-256 des fichiers de configuration présents dans le snapshot, enregistrée sur chaque embedding.
- Snapshot téléchargé dans le cache utilisateur Hugging Face après autorisation explicite; chargement local-only réussi. Empreinte de configuration après inclusion de `sentence_bert_config.json` consignée par le benchmark AI.2.

Chaque enregistrement porte modèle, révision, dimension, checksum de configuration, prétraitement, chunker, normalisation, date et checksum source/chunk. Une nouvelle révision ou configuration utilise une nouvelle partition logique d’index; pas de fusion de dimensions/configurations dans le même index. Réindexation sûre : créer une génération parallèle, recalculer depuis des chunks réapprouvés, comparer compte/empreintes et évaluations, puis basculer explicitement l’alias/consommateur. Conserver l’ancienne génération jusqu’à validation et rollback documenté; ne pas écraser les vecteurs vérifiés.

Références modèle : [fichiers au commit immuable](https://huggingface.co/intfloat/multilingual-e5-small/tree/fd1525a9fd15316a2d503bf26ab031a61d056e98), [configuration au commit](https://huggingface.co/intfloat/multilingual-e5-small/blob/fd1525a9fd15316a2d503bf26ab031a61d056e98/config.json).
