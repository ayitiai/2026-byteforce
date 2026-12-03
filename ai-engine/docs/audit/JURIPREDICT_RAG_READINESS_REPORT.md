# JuriPredict AI — Préparation du moteur RAG

**Date :** 3 décembre 2026.

**Conclusion : RAG opérationnel en environnement de test**, c'est-à-dire en démonstration locale. Il n'est **pas** prêt pour un pilote contrôlé : voir les blocages critiques (§3).

## 1. Niveaux de maturité, distingués

| Niveau | État | Preuve |
|---|---|---|
| Pipeline d'ingestion développé | ✅ | `scripts/ocr_document.py`, `build_demo_index.py`, segmentations par page et par mise en page, SHA-256 contrôlé avant indexation |
| Documents présents en base | ✅ démo / ❌ cible | 2 sources dans `demo.source` ; **0** dans Supabase (`public`, tables vides) |
| Passages enregistrés | ✅ démo | 1 471 (460 + 1 011) |
| Embeddings générés | ✅ démo | 1 471 / 1 471, liés à la révision du modèle et à l'empreinte du passage |
| Recherche fonctionnelle | ✅ démo | Hybride E5 + plein texte français, fusion RRF, articles cités en tête, routage, équilibrage entre corpus |
| Réponses exactes et sourcées | ⚠️ partiel | Article attendu cité 4/4 ; précision des citations 50 à 57 % ; OCR non relu ; textes non validés juridiquement |

## 2. Score de maturité RAG

| Critère | Poids | Score | Justification |
|---|---|---|---|
| Authenticité, provenance et qualité des sources | 20 | **9** | Empreintes SHA-256, registre de vérification (8 documents) et catalogue de preuves (E-01 à E-27). **Code pénal 2020 non en vigueur** ; Constitution sans l'amendement de 2011 ; aucune source primaire consultée directement ; aucune validation par R-JUR. |
| Extraction et fidélité du texte | 20 | **8** | OCR automatique non relu ; bruit élevé dans la Constitution (24 marqueurs pour 1 000 mots) ; 24 % des numéros d'articles du Code pénal non attribuables. La normalisation n'altère aucune lettre (vérifié). |
| Découpage, structure juridique et métadonnées | 20 | **11** | Découpage par article, suffixes conservés, pages et empreintes. 170 passages non attribués, 14 passages multi-articles, découpages déséquilibrés, métadonnées de publication et de statut absentes. |
| Indexation et cohérence des embeddings | 15 | **11** | 1 embedding par passage, révision épinglée, empreinte vérifiée, aucune troncature à 512 tokens. Index **seulement local**, pas d'index ANN : recherche séquentielle, suffisante pour 1 471 passages. |
| Recherche et récupération | 15 | **9** | Recherche seule, en mode global, sur 10 questions annotées par l'équipe : hit@4 = 1,0, hit@1 = 0,5, MRR = 0,68 à 0,70. Créole via traduction automatique de la question. Échantillon trop petit, non validé humainement. |
| Évaluation, citations et validation | 10 | **4** | Filtre de citations (précision de 36 % à 50-57 %), abstention 2/2, avertissements `not_in_force` et `amended_article`. Jeu de 21 questions annoté par l'équipe seule ; pas de vérité de référence validée. |
| **Total** | **100** | **52** | |

**Confiance : moyenne.** Les métriques de recherche et de génération reposent sur 6 à 12 questions.

## 3. Blocages critiques (indépendants du score)

1. **Statut juridique des textes.** Le Code pénal indexé n'est pas en vigueur, et la Constitution est indexée sans l'amendement de 2011. Le système l'affiche, mais il ne peut pas répondre sur le droit applicable.
2. **Fidélité non garantie.** Aucun OCR n'a été relu ; 29 articles de la Constitution et 252 du Code pénal ne sont pas adressables par numéro.
3. **Le pipeline cible n'existe pas en données.**
   - Supabase ne contient aucun corpus ;
   - le moteur IA ne peut pas s'y connecter (points B-3 et B-4 de la revue Supabase) ;
   - le pipeline `app/retrieval` ne bénéficie pas des améliorations de `app/demo`.
4. **Pas d'évaluation validée.** Sans questions de référence relues par un juriste, aucun taux de fiabilité ne peut être annoncé.
5. **Gouvernance.** AI.3F reste `AI_3F_BLOCKED_APPROVAL` : 0 validation sur 11 ; décisions D-01 à D-10 en attente.

## 4. Recherche et multilingue

- **Questions en créole.** Elles sont traduites en français par le LLM avant la recherche. La recherche plein texte française ne voit pas le créole, et la tolérance d'E5 au créole n'est pas mesurée.
  - Résultat sur 2 questions annotées : article attendu retrouvé dans les 4 premiers passages.
  - 7 questions créoles ajoutées le 3 décembre, en recherche seule : **non encore mesurées**.
- **Réponses en créole.** Elles sont souvent mêlées de français ; l'avertissement `language_fallback` s'affiche alors.
- **Filtres disponibles :** corpus (Constitution / Code pénal), routage par mots-clés, équilibrage.
  - Aucun filtre de date d'applicabilité ou de version.
  - Pas de reranker : `bge` est désactivé, environ 60 s sur ce CPU.

## 5. Génération

| Élément | État |
|---|---|
| Construction du contexte | ✅ 4 passages plafonnés (1 200 et 600 caractères) |
| Prompt système juridique | ✅ Sources uniquement, citations, abstention, Code pénal « prévoyait » |
| Citations vérifiables | ✅ UUID de passage, page, extrait ; résolues par NestJS depuis la base |
| Validation des citations | ✅ Sources fournies uniquement ; article mentionné non cité signalé ; filtre E5 |
| Hors corpus | ✅ Garde « droit étranger » déterministe ; abstention si les preuves manquent |
| Texte légal / interprétation | ⚠️ Non séparés dans la structure de réponse (texte libre) |
| Version du document | ⚠️ Avertissements déterministes `not_in_force` et `amended_article`, sans modèle de versions |
| Conflits entre sources | ❌ Non gérés |
| `verified: true` | ✅ **Aucune valeur codée en dur.** En démo, les citations sont toujours `verified: false`, `unverified`, `to_be_verified`. |
| Éligibilité commune aux routes | ❌ Trois mécanismes distincts : `/retrieve` (`RetrievalEligibilityService`), `/answers` hors démo (contrôle hérité), démo (`verifyDemoCitations`) |

## 6. Protocole de benchmark proposé (aucun résultat n'est fabriqué ici)

**Jeu :** 180 questions, chacune avec la ou les dispositions attendues, relues par R-JUR avant tout calcul.

| Catégorie | Nombre |
|---|---|
| Constitution FR, article unique | 30 |
| Code pénal FR, article unique (statut « non en vigueur » à afficher) | 30 |
| Plusieurs articles | 20 |
| Questions créoles, miroir des précédentes | 40 |
| Références explicites (« article 12-2 », « article premier ») | 15 |
| Hors corpus haïtien (droit civil, fiscal…) | 15 |
| Autre juridiction (France, Canada…) | 10 |
| Questions piégées (article inexistant, fausse prémisse) | 10 |
| Formulations familières ou fautives | 10 |

**Métriques :**
- Recall@K et Precision@K (K = 1, 4, 10) ; MRR ; nDCG@10 ;
- exactitude des références (article et numéro exacts) ;
- fidélité des citations (passage contenant l'affirmation, jugée par un humain sur un échantillon) ;
- taux de réponses non soutenues ;
- taux d'abstention correcte et taux d'abstention injustifiée ;
- latence ;
- résultats séparés pour le français et le créole.

**Outillage existant :** `app/demo/evaluation.py` (benchmark admin), `scripts/compare_llms.py`, `compare_settings.py`, `eval_global_retrieval.py`. Il faut ajouter Precision@K et nDCG, et charger le jeu validé.
