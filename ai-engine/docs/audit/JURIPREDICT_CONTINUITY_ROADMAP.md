# JuriPredict AI — Plan de continuité et priorités

**Date :** 3 décembre 2026.

Ce plan est **technique**. Il ne vaut ni approbation AI.3F (toujours `AI_3F_BLOCKED_APPROVAL`), ni décision D-01 à D-10, ni validation juridique.

## 1. Améliorations priorisées

### P0 — Critique

| # | Problème | Impact | Solution | Modules | Critère d'acceptation | Tests |
|---|---|---|---|---|---|---|
| P0-1 | Dépôt Git sans dépôt distant | Perte totale possible | Dépôt privé (GitHub ou GitLab), branche `main` protégée | — | Poussé, protections actives | — |
| P0-2 | Textes non en vigueur ou non amendés présentés comme corpus | Réponses juridiquement inexactes | Indexer l'amendement de 2011 (OCR relu) ; obtenir les codes révisés de 2025 ; validation par R-JUR | corpus, registre | Chaque source porte un statut validé et signé | Benchmark des articles amendés |
| P0-3 | OCR non relu | Citations fausses | Relecture humaine tracée (original, relu, auteur, date) | `build_demo_index.py`, schéma | 100 % des passages cités dans le benchmark relus | Comparaison avec le PDF sur échantillon |
| P0-4 | NestJS en rôle `postgres` (`BYPASSRLS`) | Aucune défense en profondeur | Rôle applicatif dédié, droits minimaux | migrations, `DATABASE_URL` | `rolbypassrls = false`, tests e2e verts | e2e et RLS |
| P0-5 | Pas d'exercice de restauration | Continuité non prouvée | Activer le PITR Supabase et faire une restauration de test | ops | Procédure exécutée et chronométrée | Exercice |

### P1 — Haute

| # | Problème | Solution | Modules | Critère d'acceptation |
|---|---|---|---|---|
| P1-1 | RAG uniquement sur le schéma `demo` local | Porter routage, équilibrage, filtre de citations et avertissements dans le pipeline cible ; rôle RAG en lecture seule ; TLS vers Supabase (B-3, B-4) | `app/retrieval`, `app/demo`, migrations | Mêmes métriques de benchmark sur Supabase qu'en démo |
| P1-2 | Trois mécanismes d'éligibilité des sources | Un seul `RetrievalEligibilityService`, appliqué à `/answers`, `/answers/stream` et `/retrieve` | `public-api`, `legal-source` | Tests communs ; aucune citation non éligible |
| P1-3 | 252 articles pénaux et 29 constitutionnels non adressables | En-têtes OCR élargis, réattribution tracée, découpage des 14 passages multi-articles | `layout_segmentation.py`, `legal_chunker.py` | Couverture ≥ 98 % des numéros attendus |
| P1-4 | Évaluation non validée | 180 questions validées par R-JUR (protocole du rapport RAG §6) | `evaluation.py`, scripts | Métriques publiées avec intervalles |
| P1-5 | Latence sur CPU | Pilote GPU L4 (`us-east-1`), benchmark avant engagement | ops | Réponse ≤ 10 s au P90 |
| P1-6 | Métadonnées juridiques manquantes | Colonnes `publication_reference`, `publication_date`, `legal_status`, `extraction_version` ; relations `amended_by` et `revised_by` | schéma, ingestion | Champs renseignés pour 100 % des sources |

### P2 — Importante

- Fusionner le streaming après le test connecté.
- Réponses structurées (option 1 du rapport d'intégrations).
- Observabilité : journaux JSON, identifiant de corrélation de bout en bout, métriques de latence et d'erreurs, alertes.
- Retry et circuit breaker vers Supabase.
- Reranker sur GPU.
- Persistance serveur des conversations, avec politique de conservation.
- Pages admin restantes (renvoient 404) : implémenter ou masquer.

### P3 — Évolution

- Lambbi pour la synthèse vocale créole, puis comparaison de la reconnaissance vocale avec Whisper.
- Nouveaux corpus (Code civil, Code fiscal).
- Granularité à l'alinéa.
- Mode « pré-entraîné ».
- Analyse de cas (`/analyze`, `/explain`, aujourd'hui en 503).

## 2. Phases

| Phase | Prérequis | Livrables | Critères d'acceptation | Parallélisable |
|---|---|---|---|---|
| **0. Stabilisation** | — | P0-1 ; streaming fusionné ou abandonné ; inventaire validé (cet audit) | Dépôt distant ; démo reproductible | Oui |
| **1. Fiabilisation documentaire** | Phase 0 ; R-JUR disponible | P0-2, P0-3, P1-3, P1-6 ; registre validé | Corpus relu, statut signé par document | Relecture et corrections du découpeur en parallèle |
| **2. Fiabilisation du RAG** | Phase 1 (corpus) ; autorisation des migrations | P1-1, P1-2, rôle RAG, index sur Supabase, P1-4 (jeu) | Benchmark sur Supabase ≥ résultats de démo | Constitution du jeu de questions en parallèle de la phase 1 |
| **3. Génération fiable** | Phase 2 | Réponses structurées, validation renforcée, gestion des conflits et des versions | Exactitude des références ≥ 95 % ; 0 citation hors sources sur le jeu | Séquentiel |
| **4. Qualité produit** | Phase 3 | Streaming, pages admin, accessibilité, performances frontend | Tests e2e verts ; Lighthouse ≥ 90 | En parallèle des phases 2 et 3 |
| **5. Intégrations** | Phase 2 | Adaptateurs de fournisseurs, secrets centralisés, pilote Lambbi | Chaque intégration testée, avec mode dégradé | En parallèle de la phase 4 |
| **6. Préparation à la production** | Phases 1 à 5 ; **approbation AI.3F** | P0-4, P0-5, observabilité, procédures d'exploitation, revue de sécurité | Exercice de restauration ; tests de charge sur GPU ; validations signées | Séquentiel |

**Séquences obligatoires :**
1. corpus validé, puis index cible, puis benchmark validé, puis production ;
2. rôle applicatif, puis ouverture à des utilisateurs réels ;
3. AI.3F approuvé, puis tout chargement de corpus en production.
