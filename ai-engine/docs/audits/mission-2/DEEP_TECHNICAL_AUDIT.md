# JuriPredict — audit technique approfondi (Mission 2)

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

Date : 26 novembre 2026. Audit statique en lecture seule. Aucun code, contrat ou schéma n’a été modifié; aucune migration, installation, commande de test ou connexion DB n’a été lancée. Les rapports de ce dossier sont les seuls nouveaux fichiers.

## Synthèse

Le dépôt possède déjà les frontières prévues : React/Vite, NestJS comme API publique et PostgreSQL/TypeORM comme source relationnelle. Un service privé FastAPI existe aussi; ses routes answers/analyze/explain valident les requêtes mais renvoient intentionnellement `503 rag_pipeline_not_ready`. L’ingestion PDF et le chunking sont des outils de préparation offline; ils ne font ni OCR ni indexation. Il n’existe pas encore de fournisseur LLM, embeddings, retrieval, accès DB ou génération RAG dans l’AI Engine.

Le backend garde une recherche PostgreSQL FTS française, expose l’API de recherche publique et résout les identifiants de citations IA en DB avant de reconstruire les métadonnées. Il dispose d’un client HTTP privé avec Bearer, correlation ID, timeouts et validation de destination. Le code frontend a des intégrations de chat et de voix, mais certaines surfaces (fichiers multipart et session vocale) dépassent les contrats backend décrits dans les docs; vérifier leur état serveur réel avant branchement.

La préparation juridique RAG définit provenance, statuts, chunking hiérarchique, langues et protocole de mesure. Son jeu comporte 15 exemples candidats, mais le protocole indique 0 question validée juridiquement, sans réponses gold, chunk IDs ou splits. Les rapports de préparation disent aussi que des textes et statuts juridiques importants restent à confirmer. Le système ne doit donc pas être présenté comme un moteur de droit courant, même après ajout technique d’un modèle.

**Prochaine étape exacte : Lot 1 du prompt V3 — contrats bilingues et métadonnées de langue/traduction.** Le lot 0 d’audit est terminé par les rapports présents ici. Le lot 1 ne peut être codé qu’après validation du plan et arbitrage des champs/compatibilité; aucune autorisation d’implémentation n’est déduite de la Mission 2.

## Constats vérifiés

| Élément | État observé | Décision d’audit |
|---|---|---|
| FastAPI | `/internal/v1/answers`, `/analyze`, `/explain`; `/healthz`; Swagger désactivé; Bearer constant-time; correlation ID | Préserver le socle et le fail-closed |
| Contrats Python | Pydantic v2, `extra=forbid`; answers langue `fr|ht`, jurisdiction list; analyze/explain jurisdiction string; dict libres pour filtres/preferences | Aligner sur TS et V3, ajouter validation imbriquée, évolution versionnée |
| LLM/NLP/DB | Aucun provider, modèle chargé, embedding, retrieval, ORM/driver DB ou accès PostgreSQL dans `requirements.txt` et code inspecté | Construire par ports/adapters après les contrats et les gates data |
| Ingestion | Validation PDF, SHA-256, extraction texte page par page; scan => needs_review; reviewer nommé avant chunking; OCR absent | Garder le contrôle humain; ne pas auto-publier |
| Chunking | Découpage article par regex, segmentation manuelle acte/pages, hashes/pages/structure contextuelle | Proto pilote; parser plus robuste et comparaison humain/scan avant usage juridique |
| Backend AI client | NestJS appelle mêmes 3 chemins, Bearer + X-Request-Id, timeout 15/30s, redirect manuel, pas de retry; fail-closed si config absente | Préserver; contract tests et décisions retry/erreurs avant prod |
| Validation sortie | NestJS vérifie champs de premier niveau et reconstruit les citations via DB; objets imbriqués parfois permissifs (`unknown[]`) | Ajouter schéma runtime profond et tests d’identifiants/contexte |
| Corpus PostgreSQL | `legal_source` et `legal_source_chunk`; FTS `tsvector` français + GIN; filtre jurisdiction, validation, vigueur et dates | Conserver baseline lexicale; pgvector seulement migration distincte après modèle/dimension mesurés |
| Données bilingues | Langue chaîne `fr` par défaut au niveau source/chunk; pas de statut/lien de traduction, détection, confidence ou langue embedding | Ajouter métadonnées en lot 1 sans déclarer traduction machine officielle |
| Tests/config | AI Engine a tests auth, 422/503, ingestion/chunking et métriques; requirements épingle quatre packages; pas de Dockerfile/compose dans `ai-engine/` | Ce sont tests de socle, pas preuve de RAG; CI sans téléchargement lourd |

## Frontières recommandées

- NestJS reste propriétaire des guards, ownership, quotas, DTO publics, accès aux dossiers et validation finale/hydratation des citations.
- FastAPI orchestre providers et retrieval sur les seuls passages autorisés, renvoie des IDs de chunks + état de réponse; il ne certifie ni `verified` ni les permissions.
- PostgreSQL reste le référentiel des sources, versions, statut et citations. Ne pas créer un second catalogue Python concurrent.
- Ingestion et embeddings restent jobs hors ligne avec provenance, version, revue et activation explicite; le chemin user ne téléverse/ingère jamais directement.

## Éléments à préserver

Contrats answers/analyze/explain distincts; service privé et token absent => indisponibilité; `synchronize:false` et migrations TypeORM; FTS PostgreSQL; source/chunk IDs; vérification des citations côté backend; politiques de revue humaine, hash, status, temporalité et abstention. Garder `503` jusqu’à readiness réelle.

## Limites

Inspection statique seulement. Le workspace racine ne se comporte pas comme un dépôt Git reconnu; `git status` du sous-dossier frontend a échoué sur « dubious ownership » et aucune configuration n’a été changée. Aucune suite de tests/build/lint, base Supabase, réseau de production, charge, latence, coût complet ou licence de model card n’a été vérifiée. Les probabilités des risques sont qualitatives.

Sources de dépôt : prompt V3, architecture V3, `ai-engine/README.md` et `ai-engine/docs/*`, contrat et sécurité backend AI, modules `public-api`/`legal-source`, migrations `1794871317453`, `1794873886182`, `1794875000000`, docs API frontend, dossier de préparation RAG phases 1–5.
