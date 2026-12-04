# Constitution : vérification des sources (1987 et loi constitutionnelle de 2011)

Date : 3 décembre 2026. Branche : `fix/jury-p0`.

**Ce document vérifie l'authenticité et l'extraction. Il ne contient aucune conclusion juridique.** Aucune revue par un juriste haïtien n'a eu lieu.

## 1. Fichiers sources

| | Constitution du 29 mars 1987 | Loi constitutionnelle du 9 mai 2011 (reproduction de 2012) |
|---|---|---|
| Publication officielle | *Le Moniteur* n° 36, 28 avril 1987 (référence historique, catalogue E-17/E-18) | *Le Moniteur* n° 96, mardi 19 juin 2012 : « Loi constitutionnelle — Reproduction pour erreurs matérielles » |
| Hébergeur | Direction générale du Budget (DGB), `budget.gouv.ht/cadre-reglementaire/Constitution` | DGB, même page |
| URL | `…/5f4/5d6/08d/5f45d608db0a3669745147.pdf` | `…/5f4/5d4/ae1/5f45d4ae19a58461335480.pdf` |
| Copie du dépôt | `ai-engine/data/source-originals/constitution/constitution-haiti-1987-dgb.pdf` | `ai-engine/data/source-originals/constitution/constitution-haiti-amendment-2011-dgb.pdf` |
| Taille | 26 893 544 octets | 6 994 547 octets |
| SHA-256 | `aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221` | `3932f6a3a9c808f978839aed820456b12e9a39578c7da84574bf8da8efa74ccb` |
| Pages | 50 | 32 |
| Couche texte | Oui, de qualité dégradée (OCR d'origine) | **Aucune** (32 pages image) |
| Signature numérique | Non vérifiée | Non vérifiée |

**Vérification d'authenticité du 3 décembre 2026 : VERIFIED.**
- Les deux PDF ont été retéléchargés depuis la DGB.
- Leurs empreintes SHA-256 sont **identiques octet par octet** aux copies du dépôt, conservées depuis le 25 novembre 2026.
- Les originaux n'ont pas été modifiés.

**Limite de cette vérification.** Le site de la DGB est une source institutionnelle. Ce n'est pas le Journal officiel lui-même : l'édition imprimée du *Moniteur* n'a pas été consultée. Un PDF « Constitution 1987 amendée » (`frontend/public/resources/legal/haiti-constitution-1987-amended-copy.pdf`, 26 pages) existe aussi dans le dépôt. Il **n'est pas** byte-identique à la publication de la DGB et n'a pas de provenance établie : il n'est pas utilisé comme source.

## 2. Distinction historique (révision constitutionnelle)

| Étape | Date | Référence | Statut dans JuriPredict |
|---|---|---|---|
| Vote de l'Assemblée nationale | 9 mai 2011 | Texte du *Moniteur* n° 96, p. 21 (« Donné à l'Assemblée Nationale, le 9 mai 2011 ») | Vérifié par OCR |
| Première publication | 13 mai 2011, *Moniteur* n° 58 | Citée dans l'arrêté de 2012 ; **non obtenue** | Non utilisée |
| Arrêté rapportant la publication (erreurs matérielles) | 3 juin 2011 | Cité ; **non obtenu** | Non utilisé |
| **Reproduction pour erreurs matérielles** | **19 juin 2012, *Moniteur* n° 96** | **PDF de la DGB, vérifié** | **Source principale de la révision** |
| Contestation de conformité par des sénateurs | 26 juin 2012 | Communiqué (catalogue E-23) | Signalée, non tranchée |

**Entrée en vigueur indiquée par le texte**, p. 20 de l'OCR : « Le présent amendement après publication au Journal Officiel Le Moniteur entre en vigueur après l'installation du futur Président de la République le 14 mai 2011. » L'effet de cette clause, combinée à la reproduction de 2012, est une **question pour le juriste**.

## 3. Extraction du texte

| | 1987 | 2011/2012 |
|---|---|---|
| Méthode | Couche texte du PDF (OCR d'origine, non relu) | **Tesseract 5.4.0, modèle `fra` (tessdata_best), 300 dpi**, nouveau run `run-20261203-ocr` |
| Confiance | Non mesurée (texte natif) | Moyenne par page 91,4 % ; médiane 92,5 % ; **corps du texte (p. 6 à 20) médiane 93,2 %, minimum 88,4 % (p. 18)** ; aucune page sous 70 % |
| Pages dépendant de l'OCR | Toutes (OCR intégré au PDF) | 32/32 |
| Fichiers | `ai-engine/data/document-artifacts/constitution-haiti-1987/run-20261125/` | `ai-engine/data/document-artifacts/constitution-haiti-amendment-2011/run-20261203-ocr/` (texte par page, cache par page, manifeste) |
| Revue | Non relue | `ocr_review_status: unreviewed` |

**Contrôle visuel** des pages 12 et 13 du *Moniteur* n° 96 (articles 134, 134bis, 134.2, 135, 137, 141, 149, 149.1, 149.2, 159) :
- **article 137** : transcription identique à l'image ;
- **article 135** : identique, à deux erreurs d'OCR près. « trente-cing » doit se lire « trente-cinq », et « ot politiques » doit se lire « et politiques ». « denie publics » figure tel quel dans l'image.

**Ces erreurs ne sont pas corrigées dans le texte** (règle : aucune réparation silencieuse). Elles sont consignées ici et dans `OCR_AND_EXTRACTION_QUALITY_REPORT.md`.

**Qualité de l'index de 1987** : 460 fragments, dont 407 avec un numéro d'article lu, 33 avec un numéro réparé et 20 sans numéro. **12 articles visés par la révision sont absents de l'index de 1987** sous leur numéro : 12.1, 15, 68, 111.6, 127, 129.6, 149, 149.1, 227, 264.2, 267.2 et 292. Leur texte est probablement fusionné dans un fragment voisin. Par exemple, le fragment « Article 147 » contient le texte de la vacance présidentielle (art. 149 de 1987). C'est ce qui explique les citations « 147 » du benchmark final.

## 4. Statuts

| Dimension | 1987 | 2011/2012 |
|---|---|---|
| Authenticité de la source | SOURCE_VERIFIED (hash identique à la DGB) | SOURCE_VERIFIED (hash identique à la DGB) |
| Fidélité du texte | EXTRACTION_PENDING (OCR d'origine non relu, segmentation imparfaite) | EXTRACTION_PENDING (OCR neuf, contrôle visuel partiel : 2 pages) |
| Applicabilité juridique | LEGAL_REVIEW_PENDING | LEGAL_REVIEW_PENDING |
