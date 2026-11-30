# Rapport d'évaluation

**État : protocole préparé, benchmark non exécuté.** Le fichier `06_RAG_EVALUATION_DATASET.jsonl` contient 15 questions bilingues candidates, 0 question validée juridiquement et aucune réponse de référence approuvée. Aucun Recall@5/@10, MRR, nDCG, score de citation, fidélité, pertinence ou abstention ne peut être rapporté.

Les tests automatiques du code vérifient les invariants d'ingestion/chunking/API, pas la qualité de recherche ni la validité du droit. Après revue humaine, mesurer lexical, dense et hybride séparément, puis citation et capacité d'abstention par langue; publier le nombre de questions validées et les exclusions avec les scores.

Des fonctions pures Recall@k, MRR et nDCG@k sont préparées dans `app/evaluation/retrieval_metrics.py`. Le garde-fou n'accepte une question que si sa revue humaine, l'applicabilité, le split et les chunks attendus sont validés; les questions candidates actuelles sont comptées comme en attente et ne produisent aucun score.
