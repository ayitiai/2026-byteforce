# Architecture de retrieval

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Il affirme que la recherche vectorielle et la fusion hybride ne sont pas implémentées et que FastAPI n'a pas d'accès PostgreSQL ; c'est inexact depuis AI.3. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

La baseline existante est le PostgreSQL Full Text Search du Backend NestJS, avec filtrage des sources vérifiées et applicables avant retour des résultats. Elle est déjà exposée par `POST /api/v1/search`; elle n'appelle pas l'AI Engine. L'AI Engine n'a encore ni accès PostgreSQL ni route privée de recherche convenue au contrat.

Le retrieval vectoriel et la fusion hybride ne sont pas implémentés. Le schéma actuel `legal_source_chunk` ne contient pas de vecteur; aucune extension pgvector, dimension, index ou migration n'a été validée. Quand une base locale isolée sera accessible, tester séparément lexical, dense, puis fusion après filtre juridiction/version/statut. Les documents historiques et en attente doivent rester exclus du retrieval public courant.

Il n'y a aucun reranker ni score de benchmark. Ne pas annoncer la recherche hybride comme active.
