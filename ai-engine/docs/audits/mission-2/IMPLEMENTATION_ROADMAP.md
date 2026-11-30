# Feuille de route d’implémentation (séquence V3 conservée)

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

Les lots ci-dessous sont des propositions planifiées. Aucun lot d’implémentation n’a été lancé.

| Lot | Objectif et zones de fichiers | API / DB / dépendances | Tests et critères d’acceptation | Risques clés |
|---|---|---|---|---|
| 0 Audit | Mission 2, rapports dans `ai-engine/docs/audits/mission-2/` | Aucun changement code/DB | Inspection et traçabilité livrées | Docs historiques divergentes |
| 1 Contrats/langues | contrats TS/Pydantic, DTO, `LegalSource`/`LegalSourceChunk`, migration additive, docs | Champs fr/ht/mixed/unknown, confiance/préférence, lien original/traduction et statut; aucun pgvector | Tests DTO/Pydantic, fixtures croisées, migration up/down en DB jetable; compatibilité API, aucune traduction machine authoritative | Backfill faux, mismatch verified/validated, client frontend fr/ht |
| 2 FastAPI/provider | modules providers/services/config/tests/docs, adapter backend seulement si nécessaire | Garder routes privées, output distinct, auth S2S; modèle local configurable; secret/reseau prêts | provider absent fail-closed, timeouts, schemas, logs redacted, aucun download en CI | licence, matériel, mauvaise qualité HT |
| 3 Embeddings/pgvector | embedding adapter, jobs ingestion, migration et repository | Modèle/dimension réels d’abord, extension Supabase vérifiée, index/rollback explicites | dimension/revision, idempotence, filtre, migrations DB isolée, re-index/version | mémoire, index/locks, dimension supposée |
| 4 Retrieval/RRF | retrieval AI, query contracts, evals | lexical + dense, filtres avant génération; `/search` publique inchangée par défaut | Recall@k/MRR/nDCG langue/version/jurisdiction, HT→FR; reranker seulement si gain | dataset gold vide, translation noise |
| 5 Génération/citations/UI | generation schema, validation backend, frontend services/tests | mapping success/partial/abstained explicite; citation IDs seulement; NestJS hydrate | citation hors contexte refusée; schema profond; E2E frontend et seuils gold | hallucinations, rupture UI, PII |
| 6 Voix FR push-to-talk | adapters ASR/TTS FastAPI, façade NestJS, `services/voice.js`, hooks UI | endpoints privés voice v1 et capabilities dynamiques; même pipeline RAG; audio temporaire | WER/CER, latence, correction transcription, suppression et logs | audio PII, erreur transcription |
| 7 ASR HT expérimental | adapter ASR HT + eval set | aucun actif avant checkpoint/licence/corpus consentis | WER/CER natifs, bruit/locuteurs, validation lexique juridique; capability expérimentale | biais régional, modèle NC ou inadapté |
| 8 TTS HT/fine-tuning | interface TTS, dossier de préparation LoRA/QLoRA | `audio.available=false` si non validé; pas d’entraînement sans corpus consenti/gold | revue locuteurs natifs; versionner base/adapters/tokenizer/data; pas d’apprentissage du droit courant | consentement, droits, mémorisation |

## Détail séquencement et gates

**Lot 1** ne doit pas élargir les contrats sans stratégie de compatibilité frontend. Modéliser la traduction comme représentation reliée à l’original, jamais une source autonome par défaut. **Lot 2** ne peut activer la génération si retrieval n’a aucune preuve; provider seul ne produit pas de réponse juridique publique. **Lot 3** dépend d’un modèle embedding évalué et du support extension confirmé; pgvector dimension n’est pas choisie par cet audit. **Lot 4** dépend d’au moins un jeu gold. **Lot 5** dépend de retrieval stable et citation validator. Les lots voix dépendent de la chaîne texte et mesures de consentement/données.

À la fin de chaque lot : fournir fichiers changés, commandes exécutées, tests passés/échoués/non exécutés, migrations/rollback, variables d’environnement, risques et gate suivant. Rapport prévu ≠ action exécutée. Stopper après les rapports; attendre autorisation explicite pour toute implémentation.
