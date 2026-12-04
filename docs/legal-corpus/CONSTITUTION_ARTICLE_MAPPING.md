# Constitution : correspondance article par article 1987 → 2011/2012

Date : 3 et 4 décembre 2026.

**Statut : MACHINE_EXTRACTED — LEGAL_REVIEW_PENDING.** Cette correspondance est produite automatiquement à partir de l'OCR. Ce n'est **pas** une consolidation officielle, et aucune ligne n'a été validée par un juriste.

| Élément | Emplacement |
|---|---|
| Tableau complet (CSV, une ligne par article) | [`docs/legal-review/CONSTITUTION_1987_2011_ARTICLE_COMPARISON.csv`](../legal-review/CONSTITUTION_1987_2011_ARTICLE_COMPARISON.csv) |
| Données (JSON) | `ai-engine/data/document-artifacts/constitution-amendment-crosswalk/run-20261203/amendment-mapping.json` |
| Script reproductible | `ai-engine/scripts/build_constitution_amendment_mapping.py` |
| Sources | [`CONSTITUTION_SOURCE_VERIFICATION.md`](CONSTITUTION_SOURCE_VERIFICATION.md) |

## 1. Méthode

1. OCR du *Moniteur* n° 96 (19 juin 2012), pages 6 à 20 : corps de la loi constitutionnelle, de son article 1er à la clause d'entrée en vigueur.
2. Repérage de toutes les formules de modification :
   - « L'article X se lit désormais comme suit » ;
   - « Il est ajouté un article X » ;
   - « Les articles … sont abrogés » / « L'article X … est abrogé » ;
   - intitulés du nouveau chapitre « Article 190bis… / 190ter… ».
3. Pour chaque formule : texte modifié copié **tel que l'OCR l'a produit**, page du *Moniteur*, texte et page de 1987 depuis l'index existant.
4. Les articles de 1987 sans formule détectée sont classés « inchangé (non détecté) ».

**Règles :**
- aucun texte juridique corrigé ;
- un numéro d'article réparé à cause d'une erreur d'OCR (`Z11` → 211, `11,1` → 11.1, `J190ter.4`, `190ter,10`) est marqué `OCR_NUMBER_CORRECTED_NEEDS_CHECK`.

## 2. Résultat

| Type | Nombre | Exemples |
|---|---:|---|
| **AMENDED** (rédaction remplacée) | **55** (dont le préambule) | Préambule, 1, 12, 16, 18, 32 à 32.9, 63, 68, 74, 78, 87.5, 90.1, 91, 92, 92.1, 92.3, 95, 96, 98.3, 127, 129.6, 134, 134.2, **135**, **137**, 141, **149**, 149.1, 159, 165, 192, 211, 217, 218, 220, 223, 227, 227.3, 263 à 266, 267.1 à 267.3 |
| **ADDED** (nouvel article) | **28** | 11.1, 17.1, 31.1.1, 90.2, 94.3, 119.1, 134bis, 149.2, 172.1, 184.2, **190bis à 190ter.10 (Conseil constitutionnel, 13 articles)**, 207.2bis, 234.1, 253.1, 256.1, 295.1 |
| **REPEALED** (abrogé) | **29** | 12.1, 12.2, 13, 14, 15, 16.1, 29.1, 111.5 à 111.7, 183, 183.1, 206, 206.1, 227.1, 228.2, 229, 285, 285.1, 286, 287, 288, 291 à 295, 293.1, 297 |
| UNCHANGED (aucune formule détectée) | 367 | Absence de modification **non confirmée** |

L'ancienne liste de travail (`LEGAL_DOCUMENT_VERSION_COMPARISON.md` §3.1) ne comptait que 41 articles modifiés. Elle omettait notamment le préambule, l'article 1er, l'article 127, l'article 159, l'article 211, tous les articles ajoutés et toutes les abrogations.

**Contrôle indépendant** (comptage direct des formules dans l'OCR, 4 décembre) :

| Type | Comptage direct | Correspondance |
|---|---:|---:|
| « se lit désormais » | 55 | 55 |
| « ajouté un article » | 15 | — |
| Intitulés du Conseil constitutionnel | 13 | — |
| Total des ajouts | 28 | 28 |
| Abrogations : 11 formules couvrant… | 29 articles | 29 |

Un renvoi (« conformément à l'article 190bis.1 », p. 11) n'est pas un intitulé : il est correctement exclu.

**Contrôle visuel** sur l'image des pages 12 et 13 :
- article 137 : identique ;
- article 135 : 2 erreurs d'OCR (« trente-cing », « ot »), voir `CONSTITUTION_SOURCE_VERIFICATION.md`.

## 3. Changements de fond repérés (à confirmer par un juriste)

| Article | 1987 (index) | 2012 (*Moniteur* n° 96) |
|---|---|---|
| 137 | Choix du Premier ministre parmi le parti majoritaire ; « Dans les deux cas, le choix doit être ratifié par le Parlement » | « Majorité **absolue** », établie sur les résultats électoraux ; **la phrase sur la ratification n'apparaît plus** dans l'article |
| 135 | Conditions d'éligibilité du Président | Ajoute notamment « ne détenir aucune autre nationalité au moment de l'inscription », « 35 ans **accomplis** » |
| 149 | Vacance : le Président de la Cour de cassation assure l'intérim | Vacance : le **Conseil des ministres**, sous la présidence du Premier ministre, exerce le pouvoir exécutif ; élection par l'Assemblée nationale si la vacance survient à partir de la 4e année |
| 190bis à 190ter.10 | — | Création du **Conseil constitutionnel** |

## 4. Utilisation dans le moteur : désactivée par défaut

Le texte dérivé est indexé comme une **source séparée** de la base de démonstration (`constitution-haiti-amendment-2011-derived`, 82 fragments). Le texte de 1987 n'est pas modifié.

**Activation** : `AI_ENGINE_CONSTITUTION_AMENDMENT=true`.

**Règles de version** (`ai-engine/app/demo/constitution_versions.py`) :
- sans demande contraire, un article modifié est remplacé par sa rédaction de 2012 et un article abrogé n'est pas utilisé ;
- la question « version originale de 1987 » obtient le texte de 1987 ;
- les avertissements disent de quelle version vient chaque article cité.

**Pourquoi c'est désactivé par défaut (vérification réelle du 4 décembre, avant les commits)** :

| Question (réponse réelle, Qwen 2.5 3B) | Résultat avec le texte de 2012 activé |
|---|---|
| « Que dit l'article 135 de la Constitution ? » | Correct : art. 135 version 2012 |
| « Qui choisit le Premier ministre selon la Constitution ? » | Correct : art. 137 version 2012 (majorité absolue, sans ratification) |
| **« Quelles sont les conditions pour être élu Président de la République ? »** | **Incorrect** : cite le fragment « 147 » de 1987, qui contient en réalité le texte de la vacance, et **invente des conditions** (« élu par l'Assemblée nationale », « avoir exercé le mandat pendant cinq ans ») |

Évaluation de la recherche seule (15 questions étiquetées, sans LLM) :

| Configuration | Rappel@4 | Rang 1 | MRR |
|---|---:|---:|---:|
| Sans texte de 2012 (référence) | 0,933 | 0,600 | 0,733 |
| Texte de 2012 recherché directement | 0,867 | 0,400 | 0,556 |
| Texte de 2012 en remplacement seulement (version retenue) | 0,933 | 0,333 | 0,578 |

Données brutes : `docs/legal-corpus/evidence/`.

**Cause.** Le fragment « Article 147 » de l'index de 1987 contient, par erreur de segmentation, le texte de l'article 149 (vacance). Ce fragment remonte devant l'article 135 sur les questions générales relatives au Président. Plus largement, **12 articles visés par la révision sont absents de l'index de 1987** sous leur propre numéro (12.1, 15, 68, 111.6, 127, 129.6, 149, 149.1, 227, 264.2, 267.2, 292).

**Pour l'activer sans risque, il faut d'abord :**
1. re-segmenter le texte de 1987, ou mieux, refaire son OCR, pour séparer ces 12 articles ;
2. relire l'OCR de 2012 ;
3. faire valider la correspondance par un juriste ;
4. relancer `ai-engine/scripts/pre_event_verification.py`.

**En attendant (configuration par défaut)**, une réponse qui cite un article de 1987 modifié ou abrogé en 2011 porte l'avertissement `amended_article` : « version originale de 1987… ce texte n'est pas la rédaction actuelle ».
