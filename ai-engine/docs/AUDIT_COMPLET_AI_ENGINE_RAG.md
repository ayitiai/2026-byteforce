# Audit complet — AI Engine et préparation du système RAG

**Date : 29 novembre 2026**  
**Périmètre :** `ai-engine/`, raccordement NestJS sous `backend/src/modules/public-api/ai-engine/` et `public-api.service.ts`, préparation documentaire et évaluations présentes dans le dépôt.  
**Méthode :** revue statique des sources, contrats, artefacts et rapports déjà consignés. Aucun service externe, modèle, base de production ni environnement de déploiement n’a été interrogé. Les tests n’ont pas été exécutés dans cette passe.

## 1. Résumé exécutif

Le dépôt contient **un socle de service AI Engine et des outils de préparation documentaire**, mais **pas encore un système RAG qui puisse répondre**. Les routes privées existent et sont protégées par un jeton de service, mais elles renvoient toutes `503 rag_pipeline_not_ready`. L’ingestion PDF et le découpage par article sont des étapes hors ligne, contrôlées et non persistantes. Aucun embedding, index vectoriel, retrieval dans l’AI Engine, fournisseur de génération, assemblage de contexte ou réponse citée n’est branché.

Le backend NestJS est déjà préparé à appeler le moteur et garde un rôle utile de façade publique : authentification, recherche lexicale, découverte de corpus et vérification des citations reçues. Ce raccordement ne rend pas le moteur fonctionnel à lui seul. Les contrats Python n’ont pas de schémas de sortie et ne correspondent donc pas encore à une implémentation complète des réponses attendues par NestJS.

Le **blocage le plus important est la disponibilité et la qualité des sources**. Les artefacts examinés sont explicitement inéligibles au RAG. Les documents pénal et amendement constitutionnel sont des scans sans texte natif exploitable; le texte natif de la Constitution 1987 a des anomalies et aucune segmentation approuvée. Le jeu d’évaluation préparé contient 15 cas candidats, mais 0 cas juridiquement validé. Il faut donc construire la chaîne technique et obtenir un corpus ainsi que des cas d’évaluation validés avant toute activation de réponses juridiques.

**État global :** préparation technique utile; service joignable théoriquement; réponses RAG indisponibles; corpus RAG approuvé non démontré; aucune preuve de qualité juridique mesurée.

## 2. Inventaire : ce qui est déjà présent

| Domaine | Présent dans le dépôt | État réel / limite |
|---|---|---|
| Service privé | FastAPI, `/healthz`, middleware d’identifiant de requête, docs OpenAPI désactivées | Le health check prouve seulement que le processus répond; aucune readiness métier. |
| Protection interne | Bearer token configuré par environnement, comparaison constante, routes privées | Authentifie le service appelant; ne constitue pas à lui seul une isolation réseau/TLS/rotation en production. |
| Contrats entrants | Pydantic strict sur propriétés inconnues à la racine; limites de longueur et formats pour `answers`, `analyze`, `explain` | `filters` et `preferences` restent des dictionnaires libres; la juridiction est un texte générique; pas de schémas de sortie côté FastAPI. |
| Routes moteur | `/internal/v1/answers`, `/analyze`, `/explain` | Authentifient puis renvoient volontairement 503. Pas de génération ni réponse simulée. |
| Ingestion PDF | Contrôle signature, taille, nombre de pages, chiffrement; SHA-256 fichier/page; extraction texte native via pypdf | Pas d’OCR; les données sont en mémoire ou artefacts locaux, pas de registre persistant. |
| Contrôle humain | Statuts d’ingestion; reviewer nommé requis avant découpage; source vérifiée/en vigueur + état chunké et indexé requis pour `retrieval_eligible` | L’indexation n’est pas implémentée; le gate empêche actuellement l’éligibilité. |
| Chunking | Prototype explicite par acte/plage de pages; repérage par regex d’articles et en-têtes; pages, contexte, hashes et statut gardés | Ce n’est pas un parseur juridique complet; pas de validation visuelle ni segmentation approuvée des documents actuels. |
| Mesures | Fonctions Recall@k, MRR, nDCG; garde-fous pour ignorer cas non validés | Aucun score RAG possible tant qu’il n’y a ni retrieval ni labels gold. |
| Backend NestJS | Client HTTP privé, token, `X-Request-Id`, timeouts, destination autorisée; client indisponible par défaut | Appel réel conditionné par configuration; toutes les capacités du moteur distant restent indisponibles actuellement. |
| Citations | NestJS recharge les IDs dans sa base et vérifie statut, juridiction et dates avant de bâtir les métadonnées | Bonne frontière d’autorité; le contrat et les règles de validation de sortie doivent être consolidés avec le futur moteur. |
| Recherche existante | Recherche lexicale PostgreSQL FTS en français dans NestJS; corpus répondent selon les sources/chunks validés et en vigueur de la base | Pas de recherche sémantique, pas de fusion hybride, couverture HT non établie par le seul code. |
| Déploiement | Instructions d’exécution locale Uvicorn et principes de service privé | Aucun Dockerfile/config de déploiement AI Engine repéré; aucune preuve de staging ou de service en ligne. |

## 3. Corpus et données actuellement disponibles

Les artefacts de `ai-engine/data/document-artifacts/` sont des **résultats de préparation**, pas un corpus prêt à interroger. Les rapports de qualité marquent les sources `rag_eligible=false` et les segmentations sont vides ou non validées.

| Source suivie | Faits consignés | Blocage avant usage RAG |
|---|---|---|
| Code pénal, décret 2020 / Moniteur spécial no 10 | PDF 214 pages; 0/214 pages avec couche texte native; empreinte du fichier enregistrée | OCR/transcription et contrôle visuel absents; authenticité et applicabilité juridique à confirmer; aucune segmentation d’articles validée. |
| Constitution haïtienne 1987 (copie DGB) | PDF 50 pages; couche texte native sur 50/50; 428 marqueurs d’articles candidats | Qualité non validée visuellement; une anomalie est signalée page 2; 0 segment/article accepté; question de version/consolidation ouverte. |
| Amendement constitutionnel 2011 / Moniteur 2012 no 96 | PDF composite 32 pages; 0/32 pages avec texte natif | OCR, séparation des actes et analyse de l’effet des amendements absents; document non assimilable sans revue à une Constitution consolidée. |
| Jeu d’évaluation bilingue préparatoire | 15 questions candidates repérées dans les rapports/tests | 0 cas gold approuvé; pas de réponses de référence ni chunk IDs validés; métriques non calculables. |

L’existence d’un document, d’une attestation humaine ou d’un hash ne prouve pas à elle seule son authenticité, son statut en vigueur, la fidélité de la transcription ou l’applicabilité à une question donnée. Les rapports de préparation demandent explicitement une revue juridique pour ces points.

## 4. Ce qui manque pour construire le système RAG

### Bloquants fonctionnels

1. **Contrat interservices complet** : fixer et tester les schémas de requête/réponse TS↔Pydantic pour les trois routes, les états `success/partial/error` ou `abstained`, les IDs de citations, les limites, erreurs et identifiants de requête. Le moteur n’a actuellement aucun modèle de sortie. `analyze`/`explain` ont aussi des formes différentes entre Backend, moteur et propositions d’architecture.
2. **Corpus publiable** : confirmer les publications et versions faisant autorité, dates d’effet/abrogation et juridiction; réaliser transcription/OCR lorsque requis, comparer aux originaux et faire approuver la segmentation. Garder séparés les textes originaux, traductions et brouillons machine.
3. **Persistance des sources et chunks** : choisir une autorité de registre unique et le flux de synchronisation. Aujourd’hui l’AI Engine ne lit ni n’écrit en base; ses artefacts ne sont pas reliés automatiquement aux entités PostgreSQL NestJS.
4. **Embeddings et stockage vectoriel** : sélectionner un modèle FR/HT adapté et licencié, mesurer sa dimension réelle, versionner modèle/normalisation; vérifier pgvector et capacités/droits de l’environnement Supabase; concevoir migrations additives, réversibilité et réindexation.
5. **Retrieval** : implémenter recherche lexicale et dense, filtres de juridiction/statut/version/date/langue appliqués avant génération, fusion des rangs (ex. RRF), déduplication et traçabilité des chunk IDs. Reranking uniquement si une évaluation montre un gain.
6. **Génération fondée sur preuves** : définir un port de fournisseur LLM, prompt versionné, sortie structurée, abstention si preuves insuffisantes, limites et gestion des erreurs/timeouts/coûts. Aucun fournisseur/modèle n’est choisi ou configuré aujourd’hui.
7. **Validation de citations de bout en bout** : le modèle ne doit renvoyer que des IDs de passages présents dans son contexte; NestJS doit rester responsable de recharger et de reconstruire la référence et le statut. Les sorties externes doivent être validées à l’exécution, pas seulement castées en TypeScript.
8. **Évaluation gold** : produire des questions/requêtes par langue, juridiction et date, chunk IDs pertinents, réponses ou critères de référence et approbations compétentes; définir seuils de rappel, citations soutenues, mauvaise juridiction, abstention, latence et régression.

### Préparation d’exploitation et sécurité

- Readiness séparée de `/healthz`, limites de corps/concurrence, timeouts et quotas; erreurs et logs sans texte juridique sensible.
- Secret de service robuste et géré, réseau privé, TLS selon le déploiement, egress minimal, rotation et règles de déploiement documentées.
- Observabilité par `request_id`, durées par étape, versions du corpus/modèle/prompt et codes d’erreur, sans récits utilisateur ni prompts complets.
- Gestion du stockage, rétention, sauvegarde, contrôle d’accès et suppression pour artefacts et index.
- Déploiement reproductible avec verrouillage des dépendances et versions/runtime; procédures de migration, rollback, réindexation et restauration.
- Tests unitaires, contrats croisés, intégration Postgres/pgvector et tests de filtres/citations/échecs. La présente revue ne les a pas exécutés.

## 5. Écarts précis d’architecture/contrats à résoudre

- Le backend attend un objet `AIAnswerResponse` avec statut `success|partial|error`, `answer`, `jurisdictions`, `citations` et `limitations`; le service FastAPI ne définit encore que les requêtes et renvoie une erreur 503.
- Le backend attend pour l’analyse des champs structurés tels que `case_summary`, `possible_qualifications`, `scenarios`, `limitations` et `clarification_questions`; le moteur n’a aucun schéma de réponse.
- NestJS ajoute actuellement `jurisdiction: HT` aux requêtes `analyze` et `explain`, alors que les contrats correspondants côté backend ont un champ `query`/`text` seul et l’architecture de préparation décrit d’autres formes. Il faut trancher explicitement le contrat plutôt que laisser dériver les versions.
- Le filtre de citation NestJS vérifie que les citations appartiennent à des sources connues, validées, en vigueur, datées et de la juridiction demandée. Ajouter aussi un garde-fou moteur garantissant que les IDs cités faisaient partie du contexte récupéré pour cette requête.
- La recherche publique existante vit dans NestJS. Ajouter une route privée de retrieval au moteur modifierait l’architecture et les contrats; décider si NestJS reste propriétaire de la recherche lexicale ou si le retrieval hybride est exécuté par l’AI Engine avec accès contrôlé aux données.
- La recherche actuelle indexe le français (`to_tsvector('french', ...)`); aucune preuve d’un index lexical créole ou de représentations/traductions créoles validées.

## 6. Risques classés

| Niveau | Risque | Pourquoi il compte | Condition de levée |
|---|---|---|---|
| P0 | Réponse juridique sans corpus et gold validés | Peut citer une version inexacte, incomplète ou hors vigueur | Corpus revu et sources éligibles; réponses sourcées; évaluation humaine approuvée. |
| P0 | Les réponses IA ne sont pas opérationnelles | Toutes les routes du moteur renvoient 503 | Pipeline complet raccordé; health/readiness et contrats validés; déploiement contrôlé. |
| P1 | OCR/segmentation insuffisants | Une erreur de caractère, article ou page peut changer le sens et invalider la citation | Transcription vérifiée par échantillonnage puis couverture complète, segmentation et provenance approuvées. |
| P1 | Dérive des contrats TS/Python | Erreurs runtime, réponse mal interprétée ou champs perdus | Fixtures partagées et tests contractuels pour chaque endpoint. |
| P1 | Aucune mesure de qualité juridique | Impossible de savoir si le retrieval retrouve la bonne loi ou si la réponse s’abstient correctement | Jeu gold suffisant, évaluations reproductibles et critères de lancement convenus. |
| P1 | État “chunked” confondu avec “indexé” | Un document préparé n’est pas nécessairement recherchable ni valide | Modèle d’états séparant revue, indexation et publication; contrôles d’éligibilité en lecture et écriture. |
| P2 | Préparation de production absente | Disponibilité, sécurité des secrets, coûts et reprise non démontrés | Déploiement privé documenté, alertes, limites, sauvegarde et rotation testées. |
| P2 | FR/HT et analyse structurée encore partiels | Langue et formats diffèrent selon routes; HT non évalué | Contrats bilingues cohérents et données d’évaluation HT/FR relues. |

## 7. Plan recommandé pour construire le RAG

### Lot 0 — Décisions de contrat et critères de lancement

- Choisir le propriétaire du retrieval et du registre canonique des sources.
- Stabiliser les réponses de `answers`, `analyze`, `explain`, statuts, IDs de citation, abstention et erreurs; générer/partager des fixtures TypeScript/Python.
- Définir l’état de corpus éligible et les seuils de sécurité/qualité. Garder l’API publique stable ou versionner explicitement les changements.

**Gate :** les deux côtés acceptent les mêmes exemples valides/invalides; décisions de corpus et d’architecture sont documentées.

### Lot 1 — Corpus initial approuvé

- Sélectionner un premier instrument et obtenir sa publication source/identité juridique confirmée.
- Produire une extraction/transcription contrôlée, conserver page et empreintes; relire texte et segmentation article par article.
- Renseigner langue, juridiction, dates et statut; enregistrer reviewer et version.
- Préparer le jeu gold FR et HT en coordination avec des relecteurs qualifiés; ne pas attribuer de score aux cas non approuvés.

**Gate :** corpus restreint mais traçable, segmenté et explicitement éligible; jeu d’évaluation approuvé.

### Lot 2 — Persistance et indexation versionnée

- Définir la synchronisation manifeste→NestJS/Postgres et migrations additives.
- Sélectionner embedding, mesurer dimension/coût/qualité, vérifier extension pgvector et capacité sur l’environnement cible.
- Construire une commande/job d’indexation idempotent, versionner l’embedding et publier un snapshot validé.

**Gate :** compte de sources/chunks indexés reproductible; réindexation et rollback documentés; filtres de statut testés.

### Lot 3 — Retrieval avant génération

- Implémenter lexical+dense puis fusion RRF; filtrer juridiction, version, dates, statut et langue avant de rendre les passages.
- Comparer lexical seul, dense et hybride sur les mêmes questions gold, séparément par langue.
- Ajouter des traces non sensibles et règles d’abstention lorsque aucun résultat acceptable n’est trouvé.

**Gate :** seuils de retrieval atteints, aucun passage hors juridiction/statut et résultats reproductibles.

### Lot 4 — Génération structurée et citations

- Ajouter le fournisseur LLM derrière une interface, JSON validé, contexte explicitement non fiable et IDs citations bornés aux passages remis.
- Faire vérifier chaque citation par NestJS et n’afficher que ses métadonnées DB.
- Traiter temps d’arrêt, timeout, sortie mal formée, absence de preuve et limites sans réponse inventée.

**Gate :** contrats croisés, tests d’échec et jeux de cas grounding/citations/abstention acceptés.

### Lot 5 — Déploiement contrôlé

- Déployer en privé, readiness, secrets, alertes, quotas, coûts et politiques de conservation définis.
- Activer d’abord sur un environnement de staging et un corpus restreint; suivre les métriques sans stocker les récits.
- Élargir le corpus ou le trafic seulement après revue des résultats.

**Gate :** équipe peut diagnostiquer, désactiver, revenir à une version d’index antérieure et expliquer l’origine de chaque citation.

La voix, les fichiers utilisateurs, l’administration d’ingestion et l’historique conversationnel sont des extensions distinctes. Elles ne sont pas des prérequis au premier RAG texte et requièrent leurs propres contrats, contrôles et données.

## 8. Conclusion

**Ce qui est déjà construit :** un service privé minimal fail-closed, un transport NestJS prévu pour l’appeler, des validations PDF et métadonnées, un prototype de chunking et des métriques génériques. La recherche lexicale et la vérification backend des sources existent dans NestJS.

**Ce qui reste pour le RAG :** finaliser les contrats, obtenir un corpus juridiquement et textuellement approuvé, persister les chunks, choisir et indexer les embeddings, implémenter retrieval hybride, génération structurée et abstention, valider les citations, établir des évaluations gold et préparer un déploiement privé mesurable.

**Décision de disponibilité :** le code inspecté ne permet pas encore de présenter l’AI Engine comme opérationnel ni les documents préparés comme un corpus RAG disponible. Le comportement 503 actuel est cohérent avec cette situation et doit rester tant que les gates précédents ne sont pas satisfaits.

## 9. Sources internes principales

- `ai-engine/README.md`
- `ai-engine/app/main.py`, `app/api/routes/internal.py`, `app/contracts/internal.py`, `app/core/config.py`
- `ai-engine/app/ingestion/pdf_pipeline.py`, `app/document_processing/models.py`, `app/chunking/legal_chunker.py`
- `ai-engine/docs/IMPLEMENTATION_AUDIT.md`, `INGESTION_PIPELINE.md`, `EVALUATION_REPORT.md`, `DEPLOYMENT_REQUIREMENTS.md`
- `ai-engine/docs/audits/mission-2/AI_ENGINE_GAP_ANALYSIS.md`, `RAG_TARGET_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`
- `ai-engine/data/document-artifacts/*/run-20261125/quality-report.json` et `segmentation.jsonl`
- `backend/src/modules/public-api/ai-engine/ai-answer.contract.ts`, `http-ai-engine.client.ts`, `ai-engine-client.factory.ts`
- `backend/src/modules/public-api/public-api.service.ts`
- `backend/src/modules/legal-source/repository/legal-source-chunk.repository.ts` et migrations FTS/vérification de sources

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit du 29 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).
