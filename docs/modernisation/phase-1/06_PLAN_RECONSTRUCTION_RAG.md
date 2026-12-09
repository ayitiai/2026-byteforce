# Phase 1 — Rapport 06 : plan de reconstruction du RAG

Date : 9 décembre 2026 · Statut : **plan**. Aucune base, aucun corpus et aucun modèle n'ont été modifiés.

## 1. Principes

1. **Construire à côté, jamais à la place.** Le corpus de démonstration actif (schéma `demo`, snapshot `4a83d288…`) reste intact et servi jusqu'à une bascule autorisée séparément. La reconstruction produit une **nouvelle version de corpus**, dans un nouveau schéma ou une nouvelle base.
2. **Un seul pipeline.** Le produit tourne aujourd'hui sur `app/demo/*`. Le pipeline officiel `app/retrieval/*` filtre déjà sur l'éligibilité juridique (revue de la source et des passages, `inForce`, `effectiveFrom`, `publishedAt`, `repealedAt`), mais il est inactif. La reconstruction fait converger les deux : les briques mesurées de la démo (glose créole, quotas par corpus, articles cités épinglés, ancrage des citations, garde temporelle) passent sur le schéma officiel.
3. **Mesurer avant et après chaque étape.** La porte de CI (rapport 01) protège la référence actuelle. Chaque étape régénère sa référence dans un commit relu.
4. **Aucun changement de modèle dans ce plan.**
   - E5-small reste à la révision épinglée.
   - `qwen2.5:3b` reste en service : son remplacement dépend du benchmark (rapport 08).
   - Un changement d'encodeur ou de reranker n'est envisagé que si une mesure le justifie.

## 2. Étapes

| # | Étape | Contenu | Dépend de | Sortie vérifiable | Autorisation |
|---|---|---|---|---|---|
| R0 | Référence figée | CI de retrieval (27 cas), référence `retrieval_baseline_v1.json` | — | **Fait** (branche `ci/github-actions`) | — |
| R1 | Jeu d'évaluation élargi | Passer de 27 à environ 150 cas : français, créole, multi-articles, temporels (« en 2024 », « après le 1er janvier 2027 »), hors juridiction, pièges (articles abrogés, numéros proches). **Relu par un juriste et un locuteur natif.** Version `retrieval_gold_v2` | Juriste désigné | Fichier versionné, revue signée | Non (documentaire) |
| R2 | Extensions de schéma | Ajouts uniquement, aucune suppression : table `corpus_version` (manifeste, empreintes, statut) ; validité **par article** (`provision_validity` : article, version, de, à, relation) ; `announced_effective_date` distinct de `effectiveFrom` ; table `act_relation` (`amends`, `repeals`, `replaces`, `postpones_effective_date`) ; journal des décisions de revue | Rapport 05 approuvé | Migration additive testée en CI sur base jetable | **Oui** : migration |
| R3 | Admission des documents | Circuit D0 à D5 du rapport 05 pour chaque acte. Priorités : Constitution 1987 (A) ; loi constitutionnelle 2011 consolidée ; Code pénal 2020 (relu, comme document historique) ; décret révisé 2025 dès obtention ; Code de 1835 | R2, juriste | Registre complet, toutes les portes signées | Non (documentaire) |
| R4 | Extraction et découpage | Un passage par article (spécification `05_LEGAL_CHUNKING_SPEC.md`), avec contexte structurel (livre, titre, chapitre). Les articles longs sont découpés en parties liées. Objectif : moins de 1 % d'articles sans numéro, contre environ 15 % aujourd'hui pour le pénal | R3 | Rapport d'extraction par document | Non |
| R5 | Indexation | Embeddings E5-small (même révision, même prétraitement `e5-prefix-normalize-v1`) ; plein texte français ; index HNSW quand le volume le justifie. Export avec manifeste (comme `deploy/corpus/MANIFEST.json`) | R4 | Nouvelle version de corpus, empreintes | Non (base jetable) |
| R6 | Recherche consciente du temps | Le filtre d'éligibilité reçoit une **date de référence** tirée de la question (date des faits ; à défaut, aujourd'hui). Il sélectionne la version de chaque article valide à cette date (validité par article de R2). La garde temporelle actuelle reste la protection de dernier recours | R2, R5 | Tests unitaires et cas temporels du jeu v2 | Non (code), déploiement soumis à autorisation |
| R7 | Améliorations mesurées | Candidats, chacun activé seulement s'il bat la référence sans régresser un cas : reranker (`bge-reranker-v2-m3` ou `Qwen3-Reranker-0.6B`, licences à confirmer) ; article entier plutôt que fragment ; expansion de requête créole mise en cache | R5, R1 | Comparaison avant/après en CI | GPU éventuel : voir rapport 08 |
| R8 | Vérification des réponses | Conception du rapport 07 : vérification affirmation par affirmation, fail-closed | R5 | Évaluation dédiée | Déploiement soumis à autorisation |
| R9 | Mode fantôme | La nouvelle version tourne **en parallèle sans être servie** : jeu v2 complet, plus un échantillon de questions réelles anonymisées si la politique de confidentialité le permet. On compare les citations, les abstentions et les écarts | R5 à R8 | Rapport de comparaison | **Oui** : infrastructure |
| R10 | Bascule | Changement de la version de corpus active, par configuration. Retour arrière immédiat possible vers la version précédente, conservée. Le backend (Supabase) recharge la même version, sinon les citations sont rejetées | R9 validé | Journal de bascule | **Oui** : production |

## 3. Critères d'acceptation pour la bascule (R10)

Ces critères sont mesurés sur le jeu v2 relu, avec la même méthode que la CI.

| Critère | Seuil proposé |
|---|---|
| Recall@5 global | ≥ la référence actuelle (0,852) ; **aucune régression par cas** sur les 27 cas historiques |
| Recall@5 créole | ≥ 0,867 (référence actuelle) |
| Article attendu cité, réponses françaises | ≥ 90 % |
| Citations d'un article non valide à la date de référence | **0** |
| Abstention correcte (hors juridiction, droit non indexé) | 100 % |
| Abstention à tort | ≤ 5 % |
| Affirmations soutenues (rapport 07, annotation humaine sur 50 réponses) | ≥ 95 % |
| Latence p95 de la recherche | ≤ 1,5 s (actuellement environ 2,9 s en moyenne en créole sur CPU : à mesurer sur GPU) |

## 4. Risques et parades

| Risque | Parade |
|---|---|
| Les textes officiels de 2025 restent introuvables | Le pénal reste en mode « document 2020 non applicable », avec refus pour le droit applicable. La reconstruction avance sur la Constitution |
| Pas de juriste disponible | Aucune porte D5 ne s'ouvre : rien n'entre dans le corpus actif. C'est voulu |
| Écart entre la base du moteur et celle du backend | Une même version de corpus avec un même manifeste. Le backend vérifie l'empreinte avant d'accepter des citations |
| Régression silencieuse du retrieval | Porte de CI par cas ; la référence n'est régénérée que dans un commit relu |
| Charge humaine sous-estimée | Ordre de priorité : Constitution d'abord, pénal ensuite. Publication par version, par corpus |

## 5. Ce qui n'est pas dans ce plan

- Le choix d'un nouveau LLM : benchmark et autorisation financière (rapport 08).
- Le choix d'un nouvel encodeur : seulement si R7 montre au moins 5 points de Recall@10 créole en plus (audit 04 §4).
- L'hébergement cible (Architecture B) : il fait l'objet du plan de migration de l'audit.
