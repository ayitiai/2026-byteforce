# AI Engine — gap analysis

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

## Inventaire et décisions

| Zone | Fait vérifié | Décision |
|---|---|---|
| `main.py` | FastAPI 0.1.0, `/healthz`, middleware request id, docs désactivées | Préserver; séparer liveness de readiness quand des providers réels existent |
| `api/routes/internal.py` | 3 routes privées, Bearer vérifié constant-time, 401/503, 503 `rag_pipeline_not_ready` | Préserver paths et fail-closed; n’activer qu’une capability testée |
| `contracts/internal.py` | Pydantic 2 strict à la racine; `dict` libres en filtres/preferences; answer `fr|ht`, analyses jurisdiction scalaire | Evoluer par version; typage profond et correspondance TS/Python |
| `core/config.py` | Token, limites PDF, log level uniquement | Ajouter config typée providers, timeouts, concurrency et DB au lot concerné |
| Ingestion | PDF signature/size/pages/encryption, SHA-256, pypdf native extraction; scans nécessitent revue | Conserver comme offline; OCR seulement par pipeline auditable ultérieur |
| Chunker | segmentation explicite par acte/pages, regex Article/Livre/Titre/Chapitre/Section, page/hash/context | Garder prototype; parser robuste doit être validé contre le document original |
| Retrieval/LLM/DB/Voice | aucune intégration constatée | Nouveaux ports: LLMProvider, EmbeddingProvider, VectorStore, Retriever, optional Reranker, ASR/TTS |
| Dépendances | FastAPI, Pydantic, pypdf, Uvicorn épinglés | Ajouter libs par capability, lock complet et versions revues; CI n’aspire pas de poids |
| Tests | auth, validation, fail-closed, ingestion, chunking, métriques | Étendre aux contrats, filtre, citation, provider errors et évaluation; aucun test exécuté ici |
| Déploiement | README Uvicorn; pas de Dockerfile/compose vu | Décrire runtime et health/readiness avant production; déploiement privé obligatoire |

## Pourquoi ces choix

Le fail-closed actuel évite une fausse réponse juridique et constitue le comportement sûr tant que corpus, modèle et retrieval ne sont pas approuvés. La validation de source indépendante du chunking est bonne, mais la condition `retrieval_eligible` requiert indexation et statut vérifié/en vigueur. Les artefacts locaux ne prouvent pas une écriture PostgreSQL. Le moteur ne devrait pas acquérir autorité juridique ni accès général aux dossiers : NestJS reste autorité d’identité et citation.

## Architecture interne proposée

Routes → Pydantic strict par endpoint → use-case distinct (Answer/Analyze/Explain) → langue/préférence → Retriever avec filtres préalables → contexte de chunks non fiable → `LLMProvider` → sortie structurée validée et citation IDs contrôlés contre le contexte → NestJS résout ces IDs dans DB et construit la réponse publique. Pour ingestion: job offline séparé; manifeste/hash/revue → parse → chunks → embeddings versionnés → index transactionnel contrôlé → validation avant activation.

## Gaps à fermer

1. Réponse Pydantic absente et contrats incompatibles : FastAPI n’a pas encore d’output contract; NestJS attend success/partial/error et `citations`, V3 décrit complete/partial/abstained et `citation_chunk_ids`.
2. Langue/multi-juridiction : actuel answers fr/ht + jurisdictions[], analyze/explain scalaire; V3 exige mixed/unknown et confidence. Le backend ajoute HT aux deux dernières opérations.
3. Pas d’accès DB, d’embeddings, vector store, retrieval, génération, reranking, OCR ou voix.
4. Mécanisme S2S repose sur token statique; compléter par réseau privé/TLS/egress/rotation. Healthz indique uniquement process.
5. Structure d’évaluation/code existe, mais les labels gold sont vides; impossible de démontrer qualité sans validation source/juriste.
6. Le frontend inclut fichiers et session vocale, alors que docs backend disent file payload non accepté et voix future; contrats doivent être résolus avant implémentation.

## Readiness minimum

Output et input profondément validés; provider absent => réponse indisponible; IDs citations appartiennent à la liste de chunks remise au LLM; filtres statut/version/juridiction/date s’appliquent avant génération; NestJS confirme chaque citation; aucun payload sensible dans logs; model/runtime/prompt/corpus versions tracées; tests contractuels et RAG gold passés avant activation. Le statut `chunked` seul n’est jamais indexé/eligible.
