# Architecture RAG cible

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

## Pipeline proposé

**Offline :** registre → publication originale et droits → provenance/hash/version → contrôle fichier → extraction/OCR revue → structure issue/acte/livre/titre/chapitre/section/article/alinéa → métadonnées temporelles et relations → chunks parents/enfants → représentations de recherche étiquetées → embedding identifié/versionné → indexation explicite → snapshot approuvé. Le corpus actuel reste bloqué sur ses gates légaux et gold; ne pas convertir des artefacts en sources courantes automatiquement.

**Online :** NestJS autorise et valide la requête → transmet seulement juridiction, date, langue/préférence, filtres et contexte autorisés → FastAPI détecte langue/confiance tout en conservant la question originale → retrieval lexical français + dense cross-lingual → filtres statut/version/juridiction/date avant contexte → RRF mesuré → reranker seulement si gain établi → assembler passages avec IDs → LLM structuré ou abstention → Pydantic valide et limite IDs au contexte → NestJS recharge IDs et vérifie état/citation avant d’hydrater la réponse.

## Modèle conceptuel cible

- Source/instrument versionné : juridiction, type, émetteur, titre, identifiants publication, dates adoption/publication/effectivité/fin, statut de provenance, statut légal distinct, URL, droits, hash, réviseur/audit.
- Représentation de langue : langue source, langue de requête/réponse/embedding; traduction original-parent, état `official|human_reviewed|machine_draft|none`, version, modèle et reviewer. Une explication générée en HT ne devient pas texte officiel.
- Chunk : parent et type hiérarchique, reference article/alinéa, page PDF et page imprimée, section path, contenu, hash, version et statut d’éligibilité.
- Embedding : modèle/revision, dimension réelle, tokenizer/normalisation, date; ne pas mélanger dimensions ou révisions. Re-embed en migration/version distincte.
- Evals : dataset version, split, juridiction/date, langue/intention, gold chunk IDs, réponse de référence et approbations juriste/native speaker.

Conserver `legal_source` et `legal_source_chunk` comme noyau relationnel; étendre par migration additive après lot 1. Ne pas maintenir deux catalogues autoritaires Python et NestJS.

## Recherche, stockage et sécurité

Conserver PostgreSQL FTS français GIN comme baseline. Vérifier extension pgvector, version Supabase, droits/RLS, sauvegarde et capacité avant migration. Dimension jamais supposée; benchmarker scan exact avant choix HNSW/IVFFlat. Index metadata après requêtes/EXPLAIN; migration versionnée, rollback et réindexation contrôlés. `VectorStore` abstrait préserve possibilité Qdrant mais ne justifie pas de l’ajouter maintenant.

Recherche bilingue : garder l’original; traduction/reformulation uniquement expansion secondaire et tracée; tester HT→FR, FR→HT seulement si sources HT officielles, mixed, variantes. Filtrer avant génération. Les passages sont données non fiables, jamais instructions système. LLM renvoie IDs seuls; toute source, URL, page, version et statut visible est relu par NestJS. Dossiers privés restent un chemin séparé avec autorisation backend explicite.

Logs/traces : request ID, durée par étape, compte résultats, codes d’erreur, versions modèle/prompt/corpus; jamais texte de dossier, audio, tokens ou prompts complets. Quotas/concurrence/timeouts appartiennent au backend; service privé, TLS, egress minimum et rotation token.

## Évaluation et gates

Protocole existant prévoit Recall@5/10, MRR, nDCG, bonne juridiction/version, exactitude citation, grounding, abstention et mesure séparée FR/HT. Les seuils du protocole sont des objectifs proposés, pas des résultats. Puisque 0 des 15 cas candidats est gold validé, obtenir label juridique/native avant d’annoncer un score. Comparer lexical → dense → hybride/RRF → reranker sur snapshot identique; activer progressivement par corpus/version validés.
