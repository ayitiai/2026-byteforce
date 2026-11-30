# AI.1 — Architecture modulaire des fondations RAG

## Flux cible

```text
NestJS public (auth, permissions, quotas, DTO)
   ├─ réponses/analyse/explication -> FastAPI privé
   ├─ search/articles/corpora -> PostgreSQL/NestJS (comportement actuel)
   └─ validation finale + hydratation des citation IDs depuis PostgreSQL

FastAPI privé
   contrats Pydantic -> orchestration -> retrieval -> contexte de preuve
                                      -> génération structurée -> IDs de citations

Ingestion offline séparée
   source officielle -> extraction/OCR revue -> segmentation/revue juridique
   -> embeddings batch (chunks éligibles uniquement) -> index versionné -> activation
```

## Modules et état

| Module cible | Responsabilité | Code AI.1 présent | Encore à construire |
|---|---|---|---|
| `document_ingestion` (`app/ingestion` existant) | Manifestes, extraction/OCR, segmentation, provenance et états | Pipeline PDF natif et chunker manuel par acte/pages existent | OCR révisé, persistance job, validation humaine complète, publication contrôlée. Pas d’accès API de dossier utilisateur. |
| `embedding` | Contrat `EmbeddingProvider`, normalisation, métadonnées/version | `app/embedding/provider.py`; adaptateur E5-small lazy/local-only; batch gate éligibilité | Dépendance optionnelle, cache de modèle approvisionné séparément, intégration à un job durable et stockage versionné. |
| `retrieval` | Filtres légaux avant retrieval, lexical+dense, fusion/mesures | Interface `Retriever` seulement | PostgreSQL repository/index, hybrid retrieval, filtres de date/version/statut/juridiction, tests d’intégration. |
| `reranking` | Réordonner candidats si gain démontré | Interface `Reranker` seulement | Choix modèle, évaluation comparative et budget latence. Désactivé par défaut. |
| `llm_providers` | Adapter de fournisseur et timeouts/structured output | Interface `LLMProvider` seulement | Sélection/licence/coût, implémentation, secrets et tests d’erreurs. Aucun fournisseur n’est choisi. |
| `answer_generation` | Assembler consigne/contexte et orchestrer abstention/sortie | Répertoire frontière, contrats de sortie | Use-case answers/analyze/explain, prompts versionnés, protections injections et politique d’abstention. |
| `citation_validation` | Vérifier citation IDs contre passages remis au modèle | Répertoire frontière; NestJS demeure validateur final | Contrôle local de sous-ensemble avant sortie; contexte et réponse à liaison vérifiable. |
| `evaluation` | Corpus gold, métriques, régressions | Fonctions de métrique déjà présentes | Cas gold approuvés, évaluation retrieval/grounding/abstention par langue, rapports versionnés. |

## Règles de dépendance

- Les routes FastAPI valident les DTOs et délèguent aux use-cases; elles ne contiennent pas d’accès DB ni d’appel fournisseur.
- `EmbeddingProvider`, `Retriever`, `Reranker` et `LLMProvider` sont des frontières injectables. Aucune implémentation lourde ne se charge à l’import Python.
- Les artefacts récupérés sont des données non fiables, jamais des instructions système.
- L’AI Engine renvoie les IDs de chunks et scores minimaux; NestJS résout le contenu et les métadonnées depuis sa base après contrôle juridiction/statut/dates.
- Les tâches d’ingestion restent offline/asynchrones et ne sont pas ajoutées au chemin HTTP des utilisateurs.
- Une source ne devient pas publiable par extraction ou chunking seul. La revue documentaire/juridique et l’indexation sont des états séparés.

## Contrats stricts livrés

`app/contracts/internal.py` fournit maintenant les modèles de requête `AnswerRequest`, `AnalyzeRequest`, `ExplainRequest`; réponses `AnswerResponse`, `AnalyzeResponse`, `ExplainResponse`; types de citation, traitement et erreurs. Les objets contrat définis utilisent `extra="forbid"` et validation stricte; les contenus `unknown[]` restent des valeurs JSON validées sans coercition. Les réponses sont déclarées comme `response_model` sur les routes mais celles-ci continuent volontairement de répondre 503 tant que les use-cases n’existent pas.

Les tableaux d’analyse gardent le format `unknown[]` historique de NestJS et valident chaque élément comme valeur JSON. Il faut arrêter un schéma sémantique (qualification, scénario, fondement/citations) avec le backend avant d’exposer ces routes.
