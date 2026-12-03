# JuriPredict AI — Performance, fiabilité, sécurité et continuité

**Date :** 3 décembre 2026.

**Légende :** **[M]** mesure locale réelle · **[E]** estimation · **[ND]** non disponible.

**Machine :** Intel i5-6300U (2 cœurs, 4 threads), 16 Go de RAM, sans GPU.

## 1. Performance

| Indicateur | Valeur | Type | Source |
|---|---|---|---|
| Bundle frontend principal | 316 Ko (97 Ko gzip) ; page de l'assistant 391 Ko (110 Ko gzip) ; 71 fichiers JS en chargement différé | [M] | `npm run build` |
| Chargement du frontend | non mesuré en conditions réelles (serveur Vite de dev uniquement) | [ND] | — |
| Recherche hybride (embedding de la question + SQL) | 30 à 250 ms | [M] | journaux `stages=` |
| Chargement d'E5 à froid | 34 s, supprimé par le préchargement au démarrage | [M] | rapport de stabilisation §2 |
| Lecture du prompt par le LLM | ≈ 25 tokens/s, soit 30 à 60 s pour 1 000 à 1 500 tokens | [M] | journaux Ollama |
| Génération | ≈ 6,4 tokens/s, soit 20 à 45 s | [M] | idem ; aucun gain avec 2, 3 ou 4 threads |
| Réponse complète, question nouvelle en français | 48 à 105 s | [M] | évidences `docs/hackathon/evidence` |
| Réponse en créole | 105 à 255 s (traduction de la question, réponse, traduction de la réponse) | [M] | benchmarks |
| Premier token (streaming, branche non fusionnée) | 32 à 46 s, contre 64 à 68 s pour une réponse complète | [M] | `streaming_q_*.json` |
| Filtre de citations | 0,5 à 2,3 s | [M] | journaux |
| Cache des réponses | instantané, mêmes question et réglages, 1 h | [M] | tests et journaux |
| Transcription Whisper (4 s d'audio) | 5,0 s | [M] | — |
| OCR du Code pénal (214 pages) | plusieurs heures sur ce CPU | [M] approximatif | sessions précédentes |
| Requêtes simultanées | non mesurées ; Ollama traite les générations en série | [ND] | — |
| Mémoire | Qwen 3B ≈ 2 Go en mémoire vive ; plusieurs modèles résidents saturent la machine | [M] | incident du 3 décembre |
| Coût par réponse | ≈ 0 $ en local ; sur GPU AWS L4, ≈ 0,80 $/h, soit < 0,01 $ par réponse de 5 à 10 s | [E] | `docs/architecture/GPU_HOSTING_COMPARISON.md` |
| Sur GPU | 4 à 8 s par réponse | [E] | idem, non mesuré |

### Points faibles et améliorations

| Point faible | Amélioration | Priorité |
|---|---|---|
| 60 à 120 s par réponse sur CPU | Moteur sur GPU (L4), puis benchmark | P1 |
| Attente perçue | Streaming (prêt sur la branche) | P2 |
| Créole lent (3 appels au LLM) | Modèle meilleur en créole ou traduction dédiée ; mesurer Lambbi pour la voix | P2 |
| Pas de mesure de concurrence | Test de charge local sur GPU avant pilote | P2 |
| Pas de reranker | Reranker sur GPU, puis réévaluation | P2 |

## 2. Fiabilité

| Élément | État |
|---|---|
| Délais d'attente | ✅ Moteur IA (15 s, 300 s en démo), Ollama 240 s, flux SSE 300 s, frontend `ANSWER_TIMEOUT_MS` |
| Retry | ❌ Aucun (`AI_MAX_RETRIES` défini mais inutilisé). Correct pour une génération coûteuse ; à prévoir sur Supabase. |
| Circuit breaker | ❌ |
| Panne du LLM | ✅ 503 explicite, aucune réponse inventée ; erreur `llm_unavailable` |
| Limitation de débit | ✅ Throttler NestJS : `/answers/stream` 10/min, transcription 20/min, routes admin |
| Journaux | ⚠️ Journaux applicatifs texte. Durées par étape et métriques Ollama côté moteur. Le texte des questions n'est pas journalisé. Pas de JSON structuré partout, pas de corrélation de bout en bout. |
| Surveillance et alertes | ❌ Rien en place. `@nestjs/observe` est câblé en option (`OBSERVE_*`) mais pas activé. |
| Préchargement des modèles | ✅ E5 et Qwen au démarrage ; `keep_alive` 30 min ; `demo/check-demo.sh` |

## 3. Sécurité

| Élément | État |
|---|---|
| Secrets frontend | ✅ Seulement l'URL Supabase et la clé `anon` |
| Clés | ✅ Aucune clé service-role. Mot de passe de la base changé le 1er décembre. |
| RLS Supabase | ✅ 12 tables, RLS active, aucun droit `anon` ou `authenticated` ; droits par défaut révoqués (migration du 3 décembre) |
| Identité applicative | ❌ NestJS se connecte avec `postgres` (`BYPASSRLS`, `CREATEROLE`) : privilèges excessifs |
| Admin | ✅ Rôle et permissions explicites dans `app_metadata` ; double authentification exigée pour les écritures ; journal d'audit |
| Services privés | ✅ Moteur, Ollama et Postgres en boucle locale ; NestJS sur `127.0.0.1` en démo |
| TLS | ✅ TLS strict vers Supabase avec CA, jamais `NODE_TLS_REJECT_UNAUTHORIZED=0` |
| Données personnelles | ⚠️ Conversations dans le navigateur (localStorage) ; pas de politique de conservation côté serveur (pas de persistance serveur) |

## 4. Continuité

| Élément | État | Preuve |
|---|---|---|
| Sauvegarde PostgreSQL | **Non vérifiée** : dépend du plan Supabase, non inspecté | — |
| Restauration | **Aucun exercice réalisé** : aucune restauration ne peut être déclarée fiable | — |
| Documents originaux | ✅ PDF dans le dépôt Git, empreintes SHA-256 | `ai-engine/data/source-originals`, `frontend/public/resources` |
| Versions des corpus | ⚠️ Versions du découpeur et du normaliseur, artefacts OCR horodatés ; pas de version juridique | — |
| Reconstruction des embeddings | ✅ Reproductible : `build_demo_index.py` à partir des artefacts | — |
| Retour arrière applicatif | ✅ Git (local, **sans dépôt distant**). ⚠️ Risque de perte du dépôt. | — |

### Objectifs proposés

| Objectif | Pilote | Production |
|---|---|---|
| RPO (perte maximale) | 24 h | 1 h (PITR Supabase) |
| RTO (délai de restauration) | 8 h | 2 h |
| Sauvegarde | Quotidienne, plus avant chaque migration | Continue (PITR) et quotidienne |
| Conservation | 7 jours | 30 jours, plus une copie mensuelle hors fournisseur |
| Procédure de restauration | Restauration dans un projet de test, puis vérification du schéma (`test-database.mjs verify`) et des comptes | Exercice trimestriel documenté |
| Reconstruction de l'index | Relancer l'indexation depuis les artefacts ; contrôler les empreintes ; lancer le benchmark de recherche | Idem, plus la comparaison des métriques |
| Retour à une version précédente | Étiquette Git par version ; migrations sans retour arrière automatique, donc correctifs en avant | Idem, plus déploiement bleu/vert |

**Priorité P0 :** pousser le dépôt Git vers un dépôt distant privé. Aujourd'hui, tout le travail n'existe que sur un portable.
