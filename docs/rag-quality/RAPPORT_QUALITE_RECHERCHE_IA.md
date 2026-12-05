# JuriPredict — Rapport sur la qualité de la recherche IA (RAG)

Date : 5 décembre 2026. Branche : `fix/jury-p0` (non commité au moment du rapport).

Version de référence (« avant ») : HEAD `d52d8a0`. Version mesurée (« après ») : l'arbre de travail actuel.

Toutes les mesures se trouvent dans `docs/rag-quality/evidence/` et peuvent être reproduites avec les scripts `ai-engine/scripts/eval_retrieval_quality.py` et `ai-engine/scripts/live_answer_check.py`.

## 1. Audit du pipeline (avant)

| Étape | Constat |
|---|---|
| Traduction créole → français | Qwen 2.5 3B (CPU) traduit mal le créole. Exemple mesuré : « Eske lapolis gen dwa arete mwen san manda? » devient « Combien d'adresses ont-elles reçues de ma demande? ». La recherche se faisait **uniquement** sur cette traduction. |
| Recherche hybride | E5-small (dense) + plein texte français + RRF : solide en français (R@5 = 1,0). |
| Questions multi-articles | Une seule requête : un seul article (le plus proche) dominait les passages. |
| Références d'articles | « articles 24-2, 26 et 27 » : seul le premier numéro était reconnu. |
| Bruit d'index | Les parties 4 à 15 du chunk pénal « 1056 » sont la table des matières (lignes de points de conduite) et remontaient sur presque toutes les questions. |
| Routage de corpus | « prizon » envoyait vers le Code pénal, alors que les garanties de détention sont constitutionnelles. |
| Filtre de citations | Il ne gardait qu'une source quand la réponse était surtout écrite depuis S1 : les sources secondaires d'une question à plusieurs volets étaient supprimées. |

## 2. Diagnostic créole

- **Cause principale :** la mauvaise traduction automatique, et non l'index. Avec la traduction du modèle, le Recall@5 créole n'était que de 0,244.
- **Correctif :** une glose déterministe créole → termes juridiques français (`creole_gloss`) :
  - elle tolère l'absence d'accents, les apostrophes et le code-switching ;
  - elle sert **seulement à la recherche** et n'atteint jamais le contexte du modèle ;
  - la question originale est toujours recherchée aussi ;
  - la traduction du modèle n'est conservée que si elle partage un terme juridique avec la glose (`translation_is_consistent`).
- **Gain de latence :** quand une glose existe, la traduction locale (environ 5 s) n'est plus appelée pour la recherche.

## 3. Diagnostic multi-articles

- Les sous-questions explicites (`;`, `,` + mot interrogatif, `et/ak/epi` + mot interrogatif) deviennent des **facettes**.
- Chaque facette est recherchée séparément, puis toutes les requêtes sont fusionnées par RRF pondéré (`reciprocal_rank_fusion_many`).
- Le meilleur passage de chaque facette est **garanti** dans le contexte, et la taille du contexte augmente avec le nombre de facettes (8 au maximum).
- Toutes les références d'une liste d'articles sont extraites, en français et en créole (« atik 24-2 ak 26 »).
- **Citations :** une source citée par le modèle est conservée si elle est la plus proche d'une des facettes. Une réponse multi-volets garde donc une source par volet.
- Aucune relation juridique n'est déduite automatiquement entre les articles.

## 4. Architecture améliorée

```
question ─► plan_search ─┬─ glose créole (poids 1,0) / question FR (1,0)
                         ├─ formulation originale (0,6)
                         ├─ traduction du modèle si cohérente (0,5)
                         └─ facettes / sous-questions (0,75, place garantie)
            │
            ▼  route_corpora (constitution / pénal)
   recherche hybride par requête (dense E5 + plein texte FR, hors table des matières, articles exacts épinglés)
            │
            ▼  RRF pondéré multi-requêtes + garantie par facette
   contexte (top_k + facettes − 1, ≤ 8) ─► Qwen 2.5 3B ─► ancrage des citations (par affirmation + par facette)
```

Technologies et API inchangées. Aucune nouvelle dépendance, aucun service payant, aucune donnée de production modifiée.

## 5. Fichiers modifiés

| Fichier | Changement |
|---|---|
| `ai-engine/app/demo/query_expansion.py` (nouveau) | Normalisation, sous-questions, glose créole, `SearchPlan` / `plan_search` |
| `ai-engine/app/demo/answer.py` | Recherche par plan, traduction seulement si nécessaire, contexte selon les facettes, ancrage des citations par facette, routage de « prizon » |
| `ai-engine/app/demo/retrieval.py` | Listes de références d'articles (FR/HT), exclusion des tables des matières |
| `ai-engine/app/retrieval/fusion.py` | `reciprocal_rank_fusion_many` (RRF pondéré à N listes) |
| `ai-engine/app/demo/evaluation.py`, `ai-engine/app/api/routes/internal_admin.py` | Métriques de recherche ; le test de recherche admin accepte `language` et `translated_query` |
| `ai-engine/data/evaluations/retrieval_gold_v1.json` (nouveau) | Jeu de test de 27 cas |
| `ai-engine/scripts/eval_retrieval_quality.py`, `ai-engine/scripts/live_answer_check.py` (nouveaux) | Scripts de mesure avant/après |
| `ai-engine/tests/*` | Tests : glose, plan, facettes, listes d'articles, filtre TOC, traduction conditionnelle, ancrage par facette |

Tests : **197 OK** (4 ignorés), contre 194 avant l'ajout de l'ancrage par facette.

## 6. Jeu de test

`retrieval_gold_v1.json` contient 27 cas :

- **15 en créole :** arrestation sans mandat, motifs, droits, détention sans jugement, 48 h, vol, faute de frappe, code-switching, âge du président, Premier ministre, mandat, capitale, trois pouvoirs, légalité pénale, etc.
- **6 multi-articles :** dont 3 articles explicites, une question croisée constitution + pénal, et des questions FR/HT à 3–4 facettes.
- **7 en français.**

Les cibles sont des numéros d'articles ou des motifs de contenu, définis par corpus. Elles ont été **étiquetées par l'équipe ; la revue par un juriste est en attente**.

## 7. Résultats avant / après

Recherche seule, sur les 27 cas, avec la même traduction en cache pour les deux versions :

| Groupe | Métrique | Avant | Après |
|---|---|---|---|
| Créole (15) | Recall@5 | 0,244 | **0,867** |
| Créole | nDCG@10 | 0,144 | **0,753** |
| Multi-articles (6) | Recall dans le contexte | 0,361 | **0,708** |
| Multi-articles | nDCG@10 | 0,289 | **0,580** |
| Français (7) | Recall@5 | 1,0 | 1,0 (aucune régression) |
| Tous (27) | Recall@5 / Recall@10 | 0,451 / 0,469 | **0,852 / 0,870** |
| Tous | Précision@5 | 0,119 | **0,274** |
| Tous | MRR | 0,302 | **0,593** |
| Tous | nDCG@10 | 0,319 | **0,709** |
| Tous | Latence de recherche (moy.) | 1,1 s | 2,1 s |

Réponses réelles (génération incluse, Qwen 2.5 3B sur CPU, cache désactivé) :

| Question | Avant | Après |
|---|---|---|
| ht arrestation sans mandat | 0/1 | 0/1 (cite le pénal 771 sur l'évasion : **réponse hors sujet**) |
| ht vol | 1/1 | 1/1 |
| ht 48 h devant le juge | 0/1 | **1/1** (art. 26, 26-1) |
| fr articles 24-2, 26 et 27 | 0/3 (abstention) | **3/3** |
| fr question croisée constitution + pénal | 1/2 | 0/2 |
| fr conditions de la présidence | 1/1 | 1/1 (art. 135) |
| ht choix du Premier ministre | 0/1 | **1/1** (art. 137) |
| **Total des cibles couvertes** | **3/10** | **7/10** |

Temps de réponse : 53 à 114 s par question, dans les deux versions. C'est le coût de la génération sur CPU.

## 8. Problèmes non résolus

1. **Arrestation sans mandat (créole) :** la recherche trouve 24-2, mais le modèle 3B a répondu depuis un article pénal sur l'évasion. Le modèle choisit mal parmi les passages ; il faudrait un reranker ou une meilleure consigne de génération.
2. **Question croisée :** l'article 24-x a été perdu et l'article pénal cité (476) ne correspond pas au motif « le vol est puni / passible ».
3. **Recherche non résolue :** durée du mandat présidentiel (134-1), légalité pénale (art. 3), question multi-arrestation en français (le préambule capte la facette « droits »), âge + Premier ministre (135 passe derrière 147).
4. **Numérotation de l'index pénal :** elle n'est pas fiable (OCR de mise en page), ce qui limite la précision des citations pénales.
5. **Réponses créoles :** elles restent en français avec un avertissement `language_fallback` tant qu'aucun traducteur externe n'est crédité.
6. **Couverture de la glose :** elle est limitée à un lexique d'environ 90 entrées, donc un créole hors lexique dépend encore de la traduction du modèle.
7. **Reranker non activé :** l'option gratuite et locale `bge-reranker-v2-m3` serait trop lente sur CPU pour la démo.
8. **Gold set :** il n'est pas encore validé par un juriste.

## 9. Score qualité /100

| Domaine | Score | Justification |
|---|---|---|
| Compréhension du créole | **14/20** | Recall@5 créole : 0,244 → 0,867. En réponses réelles, 3 cibles créoles sur 4, mais l'arrestation reçoit une réponse fausse. La réponse est rendue en français. |
| Pertinence | **14/20** | nDCG@10 global : 0,319 → 0,709. Français à 1,0 sans régression. Précision@5 encore basse (0,274). |
| Multi-articles | **12/20** | Recall dans le contexte : 0,361 → 0,708. Question à 3 articles : 0/3 → 3/3. Question croisée : 0/2. |
| Citations | **13/20** | Les citations ne proviennent que des passages récupérés (aucune invention). Cibles couvertes en réponse réelle : 7/10. Une citation hors sujet (arrestation). Numérotation pénale peu fiable. |
| Robustesse / performance | **12/20** | 197 tests OK. Échec sûr (abstention, citations du modèle conservées en cas d'erreur d'embedding). Recherche à 2 s. Génération à 53–114 s sur CPU. |
| **Total** | **65/100** | Avant, avec le même barème : environ 40/100 (créole 5, pertinence 10, multi 7, citations 9, robustesse 11). |
