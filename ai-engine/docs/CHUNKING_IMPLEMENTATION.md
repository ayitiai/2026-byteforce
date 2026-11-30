# Chunking juridique

Le premier chunker ne fusionne que des pages passées dans un segment d'acte explicitement saisi par un réviseur (`act_id`, titre, page PDF de début/fin). Il reconnaît les marqueurs textuels explicites `Article N` et `Art. N`, conserve le texte, les bornes de pages PDF, la hiérarchie `LIVRE/TITRE/CHAPITRE/SECTION`, et calcule une empreinte du texte. Il refuse l'état pré-revue, l'absence d'article détecté et une plage de pages invalide.

Les numéros de pages imprimés ne sont pas inférés. Les alinéas, tables, numéros séparés en marge par OCR et articles illisibles exigent une étape ultérieure de segmentation/revue humaine. Le chunker n'est donc pas considéré complet pour le scan pénal ou le numéro composite du *Moniteur* de 2012. Le réviseur doit créer des segments d'actes distincts; un seul numéro de *Moniteur* ne doit pas être traité comme un acte unique.

Le champ `retrieval_eligible` reste faux tant qu'aucune indexation et validation de source/en vigueur n'existe. Aucune taille de tokens n'est fixée avant le benchmark.

## Version `legal-article-regex-v2` (RAG-1, 30 novembre 2026)

- **Normalisation préalable** (`app/document_processing/normalization.py`, `legal-text-normalize-v1`). Elle préserve le nombre de lignes : NFC, espaces insécables et caractères invisibles, séquences d'espaces, lignes vides. Elle ne modifie jamais une lettre ni un chiffre.
- **En-têtes reconnus** : `Article premier`, `Article 1er`, sous-articles `12-1`, `12- 2`, `60.-2`, suffixes `bis/ter/quater`.
- **Séparateur obligatoire après le numéro** (`:`, `.`, `;`, `-` suivi d'un espace ou d'une majuscule, ou fin de ligne). Les renvois (« Article 5 de la loi ») ne sont donc pas pris pour des en-têtes.
- **Réparations limitées au numéro**, toujours signalées (`article_number_repaired`), avec l'en-tête brut conservé (`article_header_raw`) :
  - caractères `l I J ] | !` lus à la place du chiffre 1 ;
  - espaces parasites dans le numéro ;
  - mot-clé dégradé (`Art:lcle`, `Art-icle`).
- **Aucune réparation devinée** : un en-tête illisible (`2Y2`, `~7-1`, `35-3"`) est signalé.
- **Refus du découpage (fail closed)** si un numéro est dupliqué ou si une ligne ressemblant à un en-tête n'est pas analysable. `analyze_article_markers` produit le rapport destiné à la revue humaine.
- **Champs des chunks** : `text_original` reste le texte extrait, avec l'en-tête inclus. S'y ajoutent `text_normalized`, `text_normalized_sha256` et `normalizer_version`.

Mesures et limites : `docs/audit/RAG1_NORMALIZATION_CHUNKING_REPORT.md`.
