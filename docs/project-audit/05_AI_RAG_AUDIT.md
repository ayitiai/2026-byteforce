# Audit AI Engine / RAG

FastAPI expose `/healthz` et `POST /internal/v1/{answers,analyze,explain}`. Token absent → 503; mauvais bearer → 401; authentifié → 503 `rag_pipeline_not_ready` (`ai-engine/app/api/routes/internal.py`). Tests confirment ces comportements, pas l'intégration réseau avec NestJS.

`pdf_pipeline.py` valide taille, signature, chiffrement, pages, hash et extrait texte natif. Pages scannées passent en revue; OCR non exécuté. `legal_chunker.py` exige une extraction revue, reviewer nommé et segment d'acte explicite; découpe les marqueurs Article/Art, garde pages/context/hash. Robustesse aux scans, tableaux, variations typographiques et structure juridique non évaluée sur corpus annoté.

Aucun modèle d'embedding, index vectoriel, reranker ou LLM connecté. NestJS fait du FTS `plainto_tsquery('french',...)`, pas du retrieval hybride ni créole dédié. Métriques Recall/MRR/nDCG testées sur fixtures; dataset de préparation: 0/15 questions validées juridiquement. Aucune métrique de qualité réelle.

Contrats citation et filtre de sources existent mais aucun générateur ne fournit des citations réelles. Prompt injection/corpus poisoning non testé. 503 est un échec prudent, mais pas une réponse utile qui s'abstient faute de sources.
