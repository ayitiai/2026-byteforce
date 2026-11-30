# Pipeline d'ingestion

La commande `python -m app.ingestion.cli <original.pdf> --metadata source.json --output derived.json` lit l'original sans le modifier. La métadonnée source doit identifier explicitement le document, la juridiction, la version et les statuts; la vérification et le statut juridique gardent des valeurs conservatrices par défaut.

Pour recréer les seuls artefacts de diagnostic d'un PDF associé à une attestation, exécuter `python ai-engine/scripts/build_review_artifacts.py --pdf <source.pdf> --attestation <review.json> --output-dir <dossier-versionné> --expected-pages <nombre>`. Le script refuse une empreinte SHA-256 différente ou un nombre de pages inattendu avant d'écrire les artefacts. Il ne lance ni OCR ni segmentation.

## Exécution pénal 2020 — 25 novembre 2026

Entrée : `frontend/public/resources/legal/haiti-penal-code-supplied-copy.pdf`; SHA-256 `0a29240986269f0a370585b416755d613811b3e90e6386ad4e89a6c562c893fe`, identique à l'empreinte du document dans l'attestation; 42 780 820 octets, 214 pages. La correspondance exacte du lien HaïtiLibre avec ces octets n'a pas été vérifiée.

Sortie reproductible dans `ai-engine/data/document-artifacts/penal-code-2020/run-20261125/` : `manifest.json`, `source.sha256`, 214 lignes page-identifiées dans `extracted-pages.jsonl`, `quality-report.json` et `segmentation.jsonl` vide (aucun segment affirmé). Aucune page n'a de texte natif extractible. L'OCR, la comparaison visuelle aux originaux, les erreurs de reconnaissance, le séquencement d'articles/alinéas et les doublons/gaps d'articles restent non évalués. Les pages 1–214 sont signalées pour revue; les pages 1, 4, 5 et 214 sont proposées comme échantillon visuel initial dès qu'un moteur local de rendu/OCR sera disponible.

Le rapport sépare le constat reproductible du pipeline de l'attestation du réviseur (« OCR/structure conformes »). L'authenticité demeure `pending`, le statut juridique `pending_legal_review`, et `ragEligible=false`.

Étapes implémentées : signature et taille, SHA-256 du fichier, ouverture stricte avec pypdf, rejet des fichiers chiffrés et limites de pages, extraction native page par page, SHA-256 de chaque texte. Un PDF dont chaque page rend du texte reçoit `extracted` et `ocr_status=not_required`; un PDF scanné/hybride reçoit `needs_review` et `ocr_status=pending_human_review`. Cette détection indique seulement la présence de texte, pas son exactitude ou sa qualité. L'absence de couche texte déclenche une alerte mais pas d'OCR. Les erreurs PDF sont renvoyées sans recopier le contenu dans les logs.

La transition vers `ready_for_chunking` exige une revue humaine nommée et toutes les pages doivent avoir une couche texte. Les pages scannées attendent une transcription/OCR séparément revue; aucun faux état `extracted` n'est attribué. L'état `chunked` n'est pas `indexed` : le manifeste maintient `index_status=not_indexed` et `retrieval_eligible=false`.

## Constitution haïtienne — 25 novembre 2026

Les documents DGB sont suivis séparément sous `constitution-haiti-1987` (50 pages; SHA-256 `aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221`) et `constitution-haiti-amendment-2011` (Le Moniteur no. 96, 19 juin 2012, PDF composite de 32 pages; SHA-256 `3932f6a3a9c808f978839aed820456b12e9a39578c7da84574bf8da8efa74ccb`). Les empreintes et extractions page par page sont consignées dans leurs manifestes et `source.sha256` respectifs sous `data/document-artifacts/`.

La Constitution DGB comporte une couche texte native sur 50/50 pages, mais sa qualité n'est pas validée visuellement; 428 marqueurs d'articles sont des candidats seulement et `segmentation.jsonl` reste vide. La publication DGB de l'amendement est une image sur 32/32 pages; l'OCR n'a pas été exécuté. Le tableau de correspondance est explicitement en attente dans `data/document-artifacts/constitution-amendment-crosswalk/run-20261125/amendment-crosswalk.json`. La copie frontale de 26 pages a une empreinte différente des deux fichiers DGB; elle n'est ni une version consolidée officielle ni une source d'extraction de ces artefacts. Aucun statut de l'attestation existante n'a été transféré. Les deux documents et la correspondance restent `rag_eligible=false`; aucun embedding ou index n'a été créé.

Une attestation humaine peut être enregistrée séparément des faits techniques dans `data/review-attestations/`. Elle ne remplace ni le fichier OCR dérivé, ni le manifeste d'actes/pages, ni la vérification de source/statut juridique. Les affirmations contradictoires restent en attente et exclues du retrieval.

États prévus/implémentés : `received`, `validated`, `extracting`, `extracted`, `needs_review`, `ready_for_chunking`, `chunked`, `failed`. Le processus actuel est déterministe mais en mémoire; la reprise/idempotence persistante et l'OCR restent à implémenter.
