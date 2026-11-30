# Matrice de traçabilité des exigences

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

État « observé » = code/document lu, non test d’acceptation exécuté.

| Exigence | Source | Observé | Manque / dépendance | Priorité / lot |
|---|---|---|---|---|
| NestJS seule façade publique; AI Engine privé | Prompt V3 §1; backend integration contract | Client HTTP NestJS et routes FastAPI privées | Vérifier réseau déployé, TLS, secret rotation, egress | P0 / 2 |
| Trois contrats distincts | Prompt V3 §6; frontend API contract | Routes et interfaces séparées | Réponse Pydantic absente; schémas imbriqués TS permissifs; fixtures communes | P0 / 1–2 |
| Langues fr/ht/mixed/unknown et confiance/préférence | Prompt V3 §4; RAG scope | UI fr/ht, DB `language`, API fr/ht | Détecteur et champs query/response/embedding/selected, tests natifs | P1 / 1 |
| Original/traduction et statut non officiel | Prompt V3 §5; ingestion spec | Langue simple, pas de lien traduction | relation, statut traduction, provenance/reviewer, migration additive | P1 / 1 |
| Source/version/page/hash et structure issue-act-article-alinéa | Ingestion/chunking specs | Artefacts Python préservent une partie des pages, hash et contexte | stockage relationnel complet et parser confirmé | P1 / 1,3 |
| Filtrer selon juridiction, version, dates, vérification | Validation policy; V3 §5–6 | FTS backend filtre juridiction, `validated`, `inForce`, dates | statuts plus riches, dates as-of, amendements/dispositions partielles, gold juridique | P0 / 1,4 |
| OCR revue avant index | V3 §5; ingestion spec | OCR absent, scan en revue, reviewer requis | workflow OCR comparé à l’original, revue légale | P1 / avant 3 |
| Embedding bilingue versionné et dimension vérifiée | V3 §3; RAG scope | Aucun modèle chargé | A/B BGE/Qwen sur gold, matériel, dimension réelle, revision | P1 / 3 |
| PostgreSQL + pgvector | V3 §3; migration FTS | FTS français GIN, aucun pgvector | extension/version Supabase, migration/rollback, index basé sur mesures | P1 / 3 |
| Retrieval hybride / RRF, filtres avant génération | V3 §3; evaluation protocol | Recherche NestJS FTS seule; pas AI retrieval | dense/cross-lingual, RRF, versions/langues, benchmark | P1 / 4 |
| Reranker après baseline | V3 §3 | absent | gain recall/precision vs latence établi | P2 / 4+ |
| LLM JSON strict, IDs du contexte, abstention | V3 §6 | aucun LLM; FastAPI 503 | Provider adapter, Pydantic output, contexte restreint, abstention | P1 / 2,5 |
| NestJS résout citations, ignore `verified` LLM | V3 §6; backend integration contract | IDs UUID et chunks rechargés; backend reconstruit métadonnées | tests source/chunk IDs, contexte, statut temporel et validation nested | P0 / 5 |
| Ownership privé reste côté NestJS | Mission 2 §3; security docs | routes d’AI authentifiées; API corpus public séparée | contrat pièces privées inexistantes; vérification case/file ownership avant transmission | P0 / si fichiers, 5+ |
| Timeout, erreurs, corrélation, S2S | integration/network security | Bearer, X-Request-Id, 15/30s, pas retry | DNS/egress côté réseau, taxonomy errors, logs redacted, contrat timeout | P1 / 2 |
| Confidentialité audio/transcriptions | V3 §7.5; retention policy | aucune route voix FastAPI constatée | stockage temporaire/suppression/consentement/absence logs | P1 / 6 |
| Voix push-to-talk et capacités réelles | V3 §7 | UI adapter/flag, routes non constatées | routes NestJS + FastAPI, ASR/TTS actifs seulement si configurés | P2 / 6 |
| ASR HT expérimental / TTS HT après native validation | V3 §7.2–7.3 | aucun provider voix moteur | corpus consentis, benchmark locuteurs natifs, licences | P2 / 7–8 |
| Dataset gold, splits, mesures par langue | Evaluation protocol | 15 candidats; 0 validé selon docs | juristes/native speakers, chunks, réponses, splits gelés | Gate / avant 3–5 |
| Dépendances et modèles pinned; pas de download CI | V3 §2, §10 | requirements 4 versions exactes | lock transitif, model revisions/licences, procédures cache et déploiement | P1 / 2–3 |

Les specs de préparation expriment les exigences, pas un fonctionnement implémenté. La matrice n’attribue aucun résultat de test ou benchmark.
