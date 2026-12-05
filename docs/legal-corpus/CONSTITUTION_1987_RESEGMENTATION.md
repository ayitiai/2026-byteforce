# Constitution de 1987 : nouveau découpage par article

Date : 5 décembre 2026 (pendant le hackathon). Branche : `fix/jury-p0`. **Non committé.**

**Statut : découpage terminé et testé — non utilisé par la démo** (décision du responsable : l'index précédent est restauré tant qu'un reclassement n'est pas ajouté).

## 1. Problème

L'index de 1987 utilisait la couche texte du PDF de la DGB, un OCR ancien de mauvaise qualité. Conséquences :
- **29 numéros d'articles absents** de la suite 1 à 298 ;
- **12 articles visés par la révision de 2011 introuvables** sous leur numéro : 12.1, 15, 68, 111.6, 127, 129.6, 149, 149.1, 227, 264.2, 267.2 et 292 ;
- le fragment « 147 » contenait aussi le texte des articles 148 et 149 (vacance présidentielle). C'est l'origine des réponses erronées sur le Président et du blocage de l'amendement de 2011.

## 2. Méthode

1. **Nouvel OCR** du PDF vérifié (SHA-256 `aa09a9c5…1221`), avec Tesseract 5.4 (modèle `fra` tessdata_best) à 300 dpi.
   - Confiance moyenne : **92,4 %** sur les 50 pages.
   - Fichiers : `ai-engine/data/document-artifacts/constitution-haiti-1987/run-20261205-ocr/`.
2. **Même segmenteur, mêmes règles prudentes** : un en-tête illisible est étiqueté « non identifié », jamais deviné. Deux ajouts seulement, dans `app/demo/segmentation.py` :
   - `strip_header_noise` retire 1 à 3 signes de ponctuation parasites avant « Article » en début de ligne (« , Article 45: », « “- Article 96: », « » Article 44: »). Le texte n'est pas modifié ailleurs.
   - `apply_header_corrections` attribue un numéro aux en-têtes non identifiés, **à partir d'une table vérifiée sur l'image de la page** (`header-corrections.json`, 10 entrées). Chaque correction est marquée `repaired`, avec sa preuve dans les notes. Une correction qui ne correspond à rien, ou qui crée un doublon, provoque une erreur.
3. **Correction d'un bogue** dans `app/chunking/legal_chunker.py` : « Article premier-l » (le chiffre 1 lu comme la lettre l) donnait « 1-l » au lieu de 1-1, l'article sur la capitale.

**Table de corrections** (lue sur l'image de chaque page) :

| Page | OCR | Lu sur l'image | Article |
|---:|---|---|---|
| 8 | `35-3*` | 35-3 | 35-3 |
| 13 | `‘63-1` | 63-1 | 63-1 |
| 14 | `68 Le Mandat` | 68, sans séparateur imprimé | 68 |
| 15 | `"79` | 79 | 79 |
| 15 | `80-i` | 80-1 | 80-1 |
| 21 | `111—7` | 111-7 | 111-7 |
| 22 | `-113` | 113 | 113 |
| 22 | `1ll14-1` | 114-1 | 114-1 |
| 23 | `Article. 122` | 122 | 122 |
| 43 | `”?68-1` | **premier chiffre abîmé à l'impression** | 268-1, déduit de l'ordre et du contenu : **À VÉRIFIER** |

## 3. Résultat du découpage

Rapport : `docs/legal-corpus/evidence/constitution_1987_segmentation_comparison.json`.

| Mesure | Avant (couche texte) | Après (nouvel OCR + corrections) |
|---|---:|---:|
| Articles distincts | 438 | **499** |
| Numéros manquants dans la suite 1 à 298 | 29 | **0** |
| Doublons | — | **0** |
| En-têtes non identifiés | 19 | **1** (le préambule, normal) |
| Numéros réparés | 33 | 17 (10 vérifiés sur l'image, 7 « l/] → 1 » par la règle existante) |
| Articles visés par la révision de 2011 retrouvés | 71/83 | **83/83** |
| Les 12 articles manquants | absents | **tous présents** ; 147, 148, 149, 149-1 et 150 séparés |

Tests : `ai-engine/tests/test_demo_segmentation_corrections.py` (8 tests). Ils couvrent le bruit avant les en-têtes, les corrections, le refus des corrections invalides, la suite 1 à 298 complète, la séparation 147/149 et le 1-1. Suite complète du moteur : **172 tests, OK** (4 ignorés).

## 4. Effet sur la recherche et les réponses : régression sur la question phare

Évaluation de la recherche seule (15 questions étiquetées, sans LLM ; amendement de 2011 désactivé) :

| Index | Rappel@4 | Rang 1 | MRR |
|---|---:|---:|---:|
| Précédent (couche texte) | **0,933** | 0,600 | **0,733** |
| Nouveau découpage | 0,800 | 0,600 | 0,650 |

- **Réponse réelle** à « Quelles sont les conditions pour être élu Président de la République ? » avec le nouvel index : elle cite les articles 137 et 149 ainsi que le Code pénal, **pas l'article 135. La réponse est fausse.**
- **Cause.** L'article 149 (vacance, « élection d'un autre Président ») est désormais un article à part. Il obtient de meilleurs scores que l'article 135, qui sort des 2 places réservées à la Constitution dans une recherche globale. L'article 135 n'est que 4e en recherche vectorielle et a un score plein texte faible : il ne contient pas le mot « conditions ».
- **Remède mesuré** : un modèle de reclassement local, `BAAI/bge-reranker-v2-m3` (Apache 2.0, déjà en cache).

  | Question | Résultat après reclassement | Coût |
  |---|---|---|
  | Conditions pour être élu Président | 135 remonte en 2e position (derrière 134) | 22 s |
  | Durée du mandat | 134-1 enfin retrouvé | 14 s |
  | Choix du Premier ministre | 137 reste 1er | 9 s |
  | Capitale | — | 29 s |

  Il faut aussi compter environ 2 Go de RAM.

## 5. Décision et état actuel

Décision du responsable : **restaurer l'index précédent pour la démo.**

- **Base de démonstration** : restaurée depuis la sauvegarde du jour (`.local-backups/demo-schema-before-1987-reindex-20261205.dump`).
- **Vérification après restauration** :
  - rappel 0,933, MRR 0,733, identique à la référence ;
  - la question phare cite de nouveau l'article 135 ;
  - preuves : `retrieval_after_restore.txt` et `verification_after_restore.json`.
- **Constructeur d'index** :
  - par défaut, l'ancienne extraction : `build_demo_index.py constitution-haiti-1987` ;
  - le nouveau découpage reste disponible sous la même clé de source : `build_demo_index.py constitution-haiti-1987-reocr`.

## 6. Pour activer le nouveau découpage plus tard

1. Ajouter le reclassement derrière un interrupteur (`app/reranking/provider.py` contient déjà l'interface), sur les 10 à 20 meilleurs passages.
2. Reconstruire : `build_demo_index.py constitution-haiti-1987-reocr`.
3. Relancer `scripts/eval_retrieval_variants.sh` et `scripts/pre_event_verification.py`. Critères :
   - rappel ≥ 0,933 ;
   - article 135 cité sur la question phare ;
   - temps de réponse acceptable.
4. Seulement ensuite, réévaluer l'activation de l'amendement de 2011. Il n'a plus besoin de son contournement : tous les articles visés existent maintenant sous leur propre numéro.
5. Faire relire la correction 268-1 (page 43) sur une autre édition de la Constitution.
