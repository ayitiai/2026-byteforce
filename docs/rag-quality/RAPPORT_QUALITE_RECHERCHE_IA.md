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
9. **Peines du vol : phrases sans source (constaté le 6 décembre 2026 sur le pod RunPod).** Le moteur cite un passage réel, mais une partie de la réponse ne vient d'aucun passage cité. Le contrôle des citations vérifie que chaque passage cité existe dans le corpus ; il ne vérifie pas que chaque phrase s'appuie sur un passage cité. Les cas, détaillés ci-dessous, sont dans `evidence/live_answers_theft_runpod.json`.
10. **Formulation longue mal comprise.** « Quelles sont les peines prévues pour le vol dans le Code pénal haïtien ? » ne fait pas remonter les articles sur le vol (459, 490, 491, 493, 495…), alors qu'ils sont dans le corpus. Les mots « peines », « prévues », « Code pénal » et « haïtien » attirent des passages hors sujet, et la plupart des articles sur le vol ont un numéro mal extrait (« Article non identifié »). Le résultat varie : abstention « sources insuffisantes », ou réponse qui dit que le vol n'est pas traité. Les questions courtes (« Quelle est la peine pour le vol ? ») retrouvent les bons articles.
11. **Haute trahison : fausse affirmation d'absence (constaté le 6 décembre 2026 sur le site déployé).** La réponse affirme qu'« il n'y a pas d'article spécifique au Code pénal qui traite de la haute trahison », alors que le corpus contient le titre « De la trahison et de l'espionnage » du Code pénal (art. 608 à 619). La recherche ne les a pas retrouvés, et le modèle a conclu à leur absence. C'est le même défaut qu'au point 9 : une phrase sans appui dans les passages cités, ici une conclusion « rien n'existe » tirée de passages incomplets. Détail au §8.1 bis.

### 8.1 Cas « peines du vol » : réponses comparées aux articles cités

Méthode : moteur du pod RunPod (qwen2.5:3b sur GPU, corpus `deploy/corpus/demo-corpus.sql.gz`), appel direct de `/internal/v1/answers` en français, sans cache, puis lecture du texte de chaque passage cité dans l'export du corpus.

| Question | Passages cités | Constat |
|---|---|---|
| Quelles sont les peines prévues pour le vol dans le Code pénal haïtien ? | « Article 996 » (extraction, partie 1/4), hors sujet | ❌ Recherche ratée : réponse « le vol n'est pas mentionné ». Via le site, la même question a donné une abstention. |
| Quelle est la peine pour le vol ? | Article 495 (vol avec arme : 15 à 20 ans) | ⚠️ La partie « vol avec arme » est juste. La phrase « vol simple : 1 à 3 ans et 50 000 à 100 000 gourdes » ne vient pas de l'article cité ; le passage extrait sous l'en-tête « 459 » prévoit 2 à 3 ans et 75 000 à 100 000 gourdes. Le modèle a mélangé des passages. |
| Le vol est passible de quelle peine ? | Article 495 | ⚠️ Même mélange que la question précédente. |
| Quelle peine pour un vol commis avec violence ? | En-têtes extraits « 459 » et « 495 » | ⚠️ Perpétuité (violences mortelles, tortures) et 2 à 3 ans : appuyés par les passages cités. La dernière phrase (suivi socio-judiciaire, stage sur les stupéfiants) ne vient d'aucun passage cité. |
| Quelle est la peine pour le vol de récoltes ou d'animaux d'élevage ? | En-tête extrait « 4585 » (probablement 458) | ✅ Conforme au passage : 1 à 3 ans, 25 000 à 50 000 gourdes, mêmes peines pour l'acheteur de mauvaise foi. |

**Ce qu'il faudrait pour corriger** (non fait avant le gel du code, car il faut modifier le moteur et reconstruire l'image RunPod) :

- contrôler chaque phrase de la réponse contre les passages cités, avec un modèle de vérification ou une comparaison des montants et des durées. Une phrase sans appui serait retirée, ou la réponse passerait en abstention ;
- renuméroter les articles du Code pénal à partir de la mise en page, et non de l'OCR, pour que les articles sur le vol soient cités sous leur vrai numéro ;
- retirer de la requête de recherche les mots trop généraux (« peines prévues », « Code pénal haïtien ») ou leur donner moins de poids.

### 8.1 bis Cas « haute trahison » : réponse comparée au corpus

Méthode : réponse obtenue sur le site déployé (Vercel → Render → pod RunPod, mode Pro, français) le 6 décembre 2026, puis lecture en lecture seule des passages du corpus démo (schéma `demo` de Supabase) contenant « trahison » ou portant les numéros cités.

Réponse obtenue :

> Le crime de Haute Trahison est condamné par l'article 21 de la Constitution de la République d'Haïti du 29 mars 1987. L'article 21-1 prévoit une peine de travaux forcés à perpétuité sans commutation de peine pour ce crime. Cependant, il n'y a pas d'article spécifique au Code pénal qui traite de la haute trahison. Les articles 736 et 63 du Code pénal traitent d'autres infractions, mais ne concernent pas la haute trahison.

| Affirmation | Passage du corpus | Constat |
|---|---|---|
| Art. 21 de la Constitution sur la haute trahison | Constitution, art. 21 : définition (porter les armes dans une armée étrangère contre la République, servir une nation en conflit avec elle, vol des biens de l'État par un fonctionnaire, violation de la Constitution par ceux chargés de la faire respecter) | ✅ Appuyé. Nuance : l'article **définit** le crime, il ne le « condamne » pas. |
| Art. 21-1 : travaux forcés à perpétuité sans commutation | Constitution, art. 21-1 : texte identique | ✅ Appuyé. |
| Aucun article du Code pénal sur la haute trahison | Code pénal, art. 608 (intérêts fondamentaux de la nation, titre « De la trahison et de l'espionnage ») et art. 609 (les faits des art. 610 à 619 constituent la trahison s'ils sont commis par un Haïtien, un fonctionnaire ou un agent de la force publique) | ❌ Faux. Le Code pénal emploie « trahison » et non « haute trahison » ; la recherche n'a pas fait le lien. |
| Art. 736 et 63 du Code pénal : autres infractions | Art. 736 : non-dénonciation de crime. Art. 63 : confiscation (une peine, pas une infraction) | ⚠️ Hors sujet ; ces passages n'auraient pas dû être retenus. |

Articles pertinents non mentionnés : Constitution art. 186 (mise en accusation du Président, du Premier ministre et des ministres pour haute trahison par la Chambre des députés) et art. 42-1 (militaire accusé de haute trahison jugé par le tribunal de droit commun).

Le texte constitutionnel cité est la version originale de 1987 (OCR dégradé). L'effet de la loi constitutionnelle de 2011 sur ces articles n'a pas été vérifié.

Le score du §9 n'est pas révisé : ce défaut (phrase sans appui dans les passages cités) est déjà compté dans la révision du 6 décembre 2026. Ce cas confirme qu'il faut aussi interdire au modèle de conclure à l'absence d'un texte à partir des seuls passages retrouvés : une absence doit être formulée « non trouvé dans les passages consultés », pas « n'existe pas ».

### 8.2 Questions vérifiées pour la démonstration

Les réponses à ces questions ont été comparées au texte des passages cités le 6 décembre 2026 :

- « Quelles sont les conditions pour être élu Président de la République ? » : article 135.
- « Quelle est la durée du mandat du Président de la République ? » : article 134-3.
- « Quelle est la peine pour le vol de récoltes ou d'animaux d'élevage ? » : passage pénal extrait sous l'en-tête « 4585 ».

À éviter devant un public : les questions générales sur « la peine pour le vol », et la question sur le vol avec violence, pour les raisons du tableau 8.1 ; les questions sur la haute trahison qui portent sur le Code pénal, pour les raisons du §8.1 bis.

## 9. Score qualité /100

| Domaine | Score | Justification |
|---|---|---|
| Compréhension du créole | **14/20** | Recall@5 créole : 0,244 → 0,867. En réponses réelles, 3 cibles créoles sur 4, mais l'arrestation reçoit une réponse fausse. La réponse est rendue en français. |
| Pertinence | **14/20** | nDCG@10 global : 0,319 → 0,709. Français à 1,0 sans régression. Précision@5 encore basse (0,274). |
| Multi-articles | **12/20** | Recall dans le contexte : 0,361 → 0,708. Question à 3 articles : 0/3 → 3/3. Question croisée : 0/2. |
| Citations | **11/20** | Les citations ne proviennent que des passages récupérés : aucun passage n'est inventé. Cibles couvertes en réponse réelle : 7/10. Une citation hors sujet (arrestation). Numérotation pénale peu fiable. Révisé de 13 à 11 le 6 décembre 2026 : des phrases de réponse sans appui dans les passages cités (peines du vol, §8.1). |
| Robustesse / performance | **12/20** | 197 tests OK. Échec sûr (abstention, citations du modèle conservées en cas d'erreur d'embedding). Recherche à 2 s. Génération à 53–114 s sur CPU. |
| **Total** | **63/100** | Score initial 65/100, ramené à 63 après le constat du §8.1. Avant les améliorations, avec le même barème : environ 40/100 (créole 5, pertinence 10, multi 7, citations 9, robustesse 11). |
