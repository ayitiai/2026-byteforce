# Spécification future du moteur IA

Document de préparation uniquement : aucune application AI Engine n’est créée ici.

Le service futur est en Python/FastAPI et expose en interne `POST /api/v1/answers`. Il utilise BAAI/bge-m3, PostgreSQL avec pgvector et recherche lexicale, ainsi qu’une API externe d’inférence LLM; BAAI/bge-reranker-v2-m3 est optionnel. Ne pas entraîner de modèle de fondation, télécharger automatiquement de grands modèles ni présumer d’un GPU local.

Pipeline attendu : ingestion et extraction des textes, segmentation par article avec métadonnées et provenance, embeddings, recherche filtrée par juridiction, génération structurée, validation des citations et abstention/incertitude quand les sources ne suffisent pas. Priorité au corpus haïtien vérifié.

`POST /api/v1/answers` n’est pas interchangeable avec le contrat frontend `/api/v1/analyze`: le premier est un contrat interne question/réponse et le second nourrit une UI de qualifications, scénarios, limites et questions de clarification. Le Backend possède l’API publique et écrit l’adaptateur. Les champs, la gestion des citations et les règles de transformation restent à approuver entre équipes; ne pas déduire une qualification de la prose de `answer` sans schéma convenu.
