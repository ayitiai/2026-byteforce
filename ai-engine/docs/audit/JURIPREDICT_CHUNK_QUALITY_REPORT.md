# JuriPredict AI — Qualité de l'extraction et du découpage

**Date :** 3 décembre 2026.

**Données :** schéma `demo` de la base locale (`juripredict_demo_test`), lu en transaction **lecture seule**.

**Mesures :**
- tokens comptés avec le tokenizer E5 réel (`intfloat/multilingual-e5-small`, révision épinglée) ;
- extraits limités à environ 150 caractères ;
- aucun texte corrigé, aucune donnée modifiée.

## 1. Extraction

| Indicateur | Constitution 1987 | Code pénal 2020 |
|---|---|---|
| Source | PDF de la DGB, empreinte SHA-256 vérifiée avant indexation | Copie fournie, 214 pages, SHA-256 vérifiée |
| Nature | Scan dont la couche texte est issue d'un OCR ancien | Scan sans couche texte exploitable |
| Méthode | `embedded_text_layer` | `tesseract_ocr_fra` (Tesseract 5.4, tessdata_best), puis segmentation par la géométrie des mots |
| OCR relu par un humain | **Non** | **Non** |
| Bruit OCR (marqueurs heuristiques pour 1 000 mots) | **24,0** | 3,5 |
| Exemples de défauts | « Baiti » pour Haïti ; « Article p mier-1: t a Ville » ; « Premier Ministrt parnd les l-1embres » | « comes » pour crimes ; « empnsonnement » ; « ouvértés » |
| Normalisation | `legal-text-normalize-v1` : 116 des 122 écarts avec l'original sont des suppressions de trait d'union conditionnel (`\xad`). Les 6 autres viennent des articles découpés en plusieurs parties, dont l'original contient l'article entier. **Aucune lettre modifiée hors découpage.** | Identique |
| Ordre des pages | Chaque passage garde `page_start` et `page_end` ; 0 page manquante | Idem |

**Conclusion.** L'extraction est **utilisable en démonstration**, avec avertissement. Elle **n'est pas fidèle** au sens juridique : le texte cité peut contenir des erreurs de reconnaissance non relues.

## 2. Découpage (`legal-article-regex-v2`)

| Indicateur | Constitution | Code pénal |
|---|---|---|
| Passages | 460 | 1 011 |
| Tokens : moyenne / médiane | 73,8 / 56,5 | 167,8 / 131 |
| Tokens : P90 / P95 / max | 133 / 183 / 474 | 339 / 458 / 478 |
| Passages tronqués par E5 (plus de 512 tokens) | **0** | **0** |
| Passages courts (moins de 30 tokens) | 41 (articles courts, réels) | 26 |
| Passages vides | 0 | 0 |
| Doublons (empreinte / texte) | 0 / 0 | 0 / 1 groupe |
| Statut de l'article | 407 analysés, 33 réparés, **20 non attribués** | 861 déduits de la mise en page, **150 non attribués** |
| Articles découpés en plusieurs parties | 5 | 106 |
| Passages contenant plusieurs en-têtes d'article | 0 | **14** |
| Articles distincts identifiés | 438, dont 176 à suffixe (`1-1`, `12-2`, `107-1`…) | 804 |
| **Couverture des numéros principaux** | 269 sur 1 à 298 : **29 absents** | 804 sur 2 à 1 056 : **252 absents (24 %)**, dont les articles **1** et **9** |
| Contexte de structure (titres, chapitres) | 458 / 460 | 1 011 / 1 011 |
| Passage sans embedding / avec plusieurs | 0 / 0 | 0 / 0 |

### Cas juridiques exigés

| Cas | Résultat |
|---|---|
| Article premier / article 1 | ✅ « Article premier » est normalisé en `1` (Constitution) |
| `1` et `1-1` distincts | ✅ Constitution : `1` et `1-1` coexistent |
| `12`, `12-1`, `12-2` | ✅ Les suffixes sont conservés ; jamais de réduction de `12-1` à `12` |
| « article 12, paragraphe 1 » ou « alinéa 2 » | ❌ **Pas de granularité sous-article.** L'alinéa reste dans le passage de l'article, ce qui est correct, mais il n'est pas adressable. |
| Titres et chapitres | ✅ `structure_context` (tableau), mais **pas de champ `section_title` dédié** |
| Code pénal, article 1 | ❌ L'en-tête OCR « Article 1“.- » n'est pas reconnu : le passage est « non attribué » |

## 3. Métadonnées obligatoires

| Champ | Présent | Commentaire |
|---|---|---|
| `document_id` / `source_id` | ✅ | UUID de `demo.source` |
| `source_version` | ⚠️ | `document_version` en texte libre |
| `document_title`, `document_type`, `jurisdiction`, `language` | ✅ | Niveau source |
| `article_number`, statut | ✅ | Avec statut d'attribution |
| `section_title` | ⚠️ | Seulement `structure_context` |
| `page_start` / `page_end` | ✅ | — |
| `source_hash` | ✅ | `source_sha256` |
| `chunk_hash` | ✅ | `text_sha256`, lié à l'embedding (`chunk_checksum`) |
| `chunker_version`, normaliseur | ✅ | — |
| `extraction_method` | ✅ | — |
| `extraction_version` | ❌ | Seulement dans les manifestes OCR, pas en base |
| `publication_reference`, `publication_date` | ❌ | Seulement dans le titre en texte libre |
| `legal_status` | ⚠️ | Note d'applicabilité en texte libre. Le statut « non en vigueur » est porté par du code, pas par une colonne. |
| `review_status` | ✅ | `unreviewed` ; contrainte `CHECK` interdisant « vérifié » |

## 4. Échantillons (10)

| # | Document, page | Référence | Extrait | Problème | Gravité | Correction proposée |
|---|---|---|---|---|---|---|
| 1 | Constitution, p. 2 | Art. 1-1 (réparé) | « Article p mier-1: t a Ville de Port- au-Prince est s a capitale » | OCR dégradé ; numéro reconstruit | Moyenne | OCR relu ; conserver « réparé » visible |
| 2 | Constitution, p. 3 | Art. 12 | « Tout_ Etranget … obt nir a nat· onalité h tienne » | Lettres manquantes ou parasites | Moyenne | Relecture humaine |
| 3 | Constitution, p. 26 | Art. 137 (réparé) | « Article 13 7: … Premier Ministrt parnd les l-1embres » | Numéro scindé par l'OCR, mots altérés | Moyenne | Relecture ; tests de non-régression sur les en-têtes |
| 4 | Constitution, p. 1 | Préambule (non attribué, 2 parties) | « Directeur Lund· el t'ara1ssa n le t Jeudi JOU OFFIC El E… » | En-tête du *Moniteur* mêlé au préambule | Faible | Exclure les en-têtes de page |
| 5 | Code pénal, p. 4 | **Non attribué** (en-tête « Article 1“.- ») | « Les infractions pénales sont classées… en comes, délits » | **Article 1 introuvable par numéro**, et « comes » pour crimes | **Haute** | Élargir la reconnaissance des en-têtes ; relecture |
| 6 | Code pénal, p. 18 | Non attribué (« Article $1.- ») | « La peine d'affichage de la décision prononcée… » | Numéro illisible | Haute | Relecture ; attribution manuelle tracée |
| 7 | Code pénal, p. 18 | Non attribué (« Article 52 ») | « Lorsqu'elle est encourue à titré de peine complémentaire… » | En-tête correct mais rejeté (séquence) | Moyenne | Revoir le contrôle de séquence |
| 8 | Code pénal, p. 20 | Art. 95 | « Le placement sous surveillance électronique mobile… » | Plusieurs en-têtes d'article dans un passage (14 cas) | Moyenne | Couper sur chaque en-tête validé |
| 9 | Code pénal, p. 132 | Art. 654, parties 1/2 et 2/2 | Partie 2 : « accessibles au public. » (22 caractères) | Découpage déséquilibré (1 872 + 22 caractères), fragment sans contexte | Moyenne | Découpage équilibré, avec chevauchement |
| 10 | Code pénal, p. 4 et 120 | Art. 4 ; art. 588 | « La loi pénale est d'interprétation stricte. » ; « …d'un empnsonnement de un (1) an… » | Art. 4 correct ; art. 588 avec erreur OCR dans la peine | Faible / moyenne | Relecture des passages pénaux cités |

## 5. Recommandations

1. **P1.** Relecture humaine des OCR, en commençant par les articles les plus demandés : Constitution titres I à V, Code pénal livre I. Conserver texte original, texte relu et auteur de la relecture.
2. **P1.** Reconnaissance des en-têtes du Code pénal : guillemets et caractères parasites (« Article 1“ », « $1 »), contrôle de séquence moins strict, puis réattribution des 150 passages non attribués, chaque décision étant tracée.
3. **P1.** Couper les 14 passages qui contiennent plusieurs articles ; équilibrer les découpages en parties (fusionner une partie de moins de 100 caractères avec la précédente, ou ajouter un chevauchement).
4. **P2.** Colonnes `publication_reference`, `publication_date`, `legal_status`, `extraction_version` et `section_title`, plus un identifiant d'alinéa si l'on veut citer à l'alinéa.
5. **P2.** Tests de non-régression des en-têtes sur des échantillons réels (premier, 1, 1-1, 12-2, « 13 7 », « 1“.- »).
