# 04 — Spécification d'ingestion et d'extraction documentaire

**Version :** 1.0 · **Statut :** préparation et essais contrôlés uniquement

## 1. Inventaire des fichiers effectivement reçus

| Fichier | Taille | Pages/lignes | Format réel | Couche texte | SHA-256 | Usage |
|---|---:|---:|---|---|---|---|
| `code-penal-haiti-2022(1).pdf` | 42 780 820 octets | 214 pages | Scan PDF image ; première page = Le Moniteur, Spécial n°10, mercredi 24 juin 2020 | Pas de couche texte exploitable | `0a29240986269f0a370585b416755d613811b3e90e6386ad4e89a6c562c893fe` | Source pénale candidate / document historique 2020 ; pas droit courant sans validation |
| `5f45d4ae19a58461335480.pdf` | 6 994 547 octets | 32 pages | Scan PDF image ; Le Moniteur n°96, mardi 19 juin 2012 | Pas de couche texte exploitable | `3932f6a3a9c808f978839aed820456b12e9a39578c7da84574bf8da8efa74ccb` | Arrêté, loi constitutionnelle reproduite et correspondances |
| `Texte collé(9).txt` | 26 374 octets | 980 lignes selon le service de fichiers | Texte UTF-8 | Oui | `b28bb845f48d273f596784bf3fb2dde04a5b9f9bff580b3d477cf9eaaf515d62` | Cahier des charges des phases 1–5 ; **exclure du corpus juridique** |

Les métadonnées de fichiers ont été relevées dans l'environnement d'analyse le 24 novembre 2026. Les chemins de travail originaux sont :

- `/mnt/data/code-penal-haiti-2022(1).pdf`
- `/mnt/data/5f45d4ae19a58461335480.pdf`
- `/mnt/data/Texte collé(9).txt`

Ne pas supposer que ces chemins existent dans un autre poste ou dépôt.

## 2. Observation détaillée — Code pénal

### Identification

La page de couverture (PDF p. 1) porte : *Le Moniteur*, Journal officiel de la République d'Haïti, 175e année, Spécial n° 10, Port-au-Prince, mercredi 24 juin 2020, titre « Décret — Code pénal ». La notice REDOP identifie l'acte comme un décret du 11 mars 2020 publié le 24 juin 2020 et décrit le scan comme un PDF de 214 pages.

**Alerte de nommage :** le nom du fichier `code-penal-haiti-2022(1).pdf` contient 2022, mais le numéro du *Moniteur* est daté de 2020. Dans le registre et dans les identifiants, utiliser les dates de l'acte et de publication, pas le nom de fichier.

### Structure observée sur l'échantillon

- PDF p. 1 : couverture et début des visas/considérants.
- PDF p. 4 : considérants, début du décret, Livre premier, Dispositions générales, Titre premier, Loi pénale, chapitre I ; Articles 1 à 7 visibles.
- Les articles sont mis en page par numéro suivi d'un paragraphe et parfois d'alinéas ; garder la relation exacte entre numéro et texte.

### État d'extraction

`pdftotext` ne fournit qu'un résultat de quelques caractères parasites ; le document est image-only pour l'usage d'extraction. OCR requis sur la totalité des pages seulement après validation de la méthode et des droits.

## 3. Observation détaillée — Moniteur n° 96 de 2012

### Identification et segmentation du numéro

La page PDF 1 identifie *Le Moniteur*, 167e année, n° 96, Port-au-Prince, mardi 19 juin 2012. Le sommaire cite l'arrêté annulant l'arrêté du 3 juin 2011 et la loi constitutionnelle portant amendement de la Constitution de 1987 (reproduction pour erreurs matérielles).

Segmentation visuelle provisoire :

- PDF pp. 1–3 : arrêté du 19 juin 2012 ; la page 3 comporte ses articles 1–3 ;
- PDF p. 4 : page de garde de la loi constitutionnelle ;
- PDF pp. 5–21 : texte de la loi constitutionnelle ; des exemples visibles incluent les dispositions du préambule, les articles relatifs à la nationalité/citoyenneté, au quota de représentation et à l'éducation ;
- PDF pp. 22–32 : correspondances et pièces attachées ; la page 22 est une lettre du Bureau de l'Assemblée nationale datée du 17 mai 2011, la page 32 une lettre de la Cour de cassation datée du 15 juin 2012.

Ce numéro doit être représenté comme un **gazette issue parent** comprenant plusieurs **acts enfants** et des **annexes de contexte**, pas comme un seul article juridique monolithique.

## 4. Essai OCR contrôlé

Un essai Tesseract, langue `fra`, a été réalisé sur trois images échantillons :

1. Code pénal, PDF p. 4 ;
2. numéro 96/2012, PDF p. 5 ;
3. numéro 96/2012, PDF p. 32.

Constats :

- Sur le Code pénal, les numéros `Article 1`, `Article 2`, etc. sont extraits séparément de leurs paragraphes dans le flux OCR, ce qui crée un risque de mauvaise association entre le label et son contenu.
- Sur les pages 2012, des en-têtes, la date et certains mots sont mal reconnus ; la page 32 contient des signatures, cachets et une typographie manuscrite qui ne doivent pas être considérés comme du texte automatiquement fiable.
- Les accents sont parfois conservés mais la disposition en colonnes/alignements peut être aplatie.

**Conclusion OCR :** qualité suffisante pour aider la recherche de zones et le repérage initial, insuffisante pour publier une transcription normative sans contrôle. Aucune extraction complète n'a été lancée.

## 5. Pipeline cible

1. Enregistrer le fichier original en lecture seule dans un stockage contrôlé.
2. Vérifier extension, type MIME, taille, pages, chiffrement et empreinte SHA-256.
3. Détecter PDF natif, scanné ou hybride.
4. Extraire les métadonnées PDF et produire des rendus page par page.
5. Pour les pages avec couche texte de qualité : extraire texte + blocs + coordonnées ; OCR seulement sur les zones sans texte.
6. Pour les pages scannées : prétraitement non destructif (orientation, deskew, contraste) puis OCR `fra`; conserver l'image source et le texte OCR brut.
7. Classer les pages selon la confiance OCR et le type de mise en page.
8. Détecter la hiérarchie juridique (livre, titre, chapitre, section, article, alinéa) avec règles par type d'acte et contrôle visuel.
9. Comparer les numéros et la continuité des articles avec la page source ; détecter les omissions et doublons.
10. Faire contrôler le texte des articles par un réviseur humain, particulièrement les numéros, montants, dates, durées, négations, sanctions et renvois.
11. Conserver `raw_text`, `normalized_text`, `ocr_text`, `human_corrected_text` comme versions distinctes, avec auteur/date et hash.
12. Marquer `ready_for_indexing` seulement après contrôle documentaire et validation de source/statut selon la politique.

## 6. Outils candidats

- PyMuPDF (`fitz`) : inventaire, rendu, métadonnées, blocs et coordonnées.
- pdfplumber : extraction de texte avec disposition lorsque PDF natif.
- Tesseract (langue française) : essai OCR contrôlé ; comparer à PaddleOCR si les résultats restent insuffisants.
- ImageMagick/OpenCV : prétraitement non destructif, après création d'une copie de travail.
- SHA-256 : identité et contrôle d'intégrité.

Ne pas télécharger les gros modèles de production ou exécuter une ingestion massive dans cette phase de préparation.

## 7. Règles de nettoyage

- Conserver les accents français et la ponctuation.
- Ne jamais supprimer les numéros d'articles, alinéas, notes ou renvois.
- Corriger les césures uniquement avec journal de transformation.
- Distinguer en-têtes/pieds de page du corps normatif, tout en conservant la page source.
- Ne pas corriger silencieusement une erreur OCR probable.
- Stocker le texte original OCR et le texte validé séparément.
- Maintenir une correspondance offsets caractère ↔ page/zone de l'image.
- Conserver les tableaux, listes numérotées, formules de peine, dates et montants dans leur structure.

## 8. Métadonnées minimales d'une page et d'un extrait

`file_id`, `sha256`, `document_id`, `document_version_id`, `pdf_page`, `printed_page_label`, `page_image_uri`, `extraction_method`, `ocr_engine`, `ocr_model_version`, `ocr_confidence`, `language`, `text_block_id`, `char_start`, `char_end`, `review_status`, `reviewer_id`, `reviewed_at`.

## 9. Critères d'acceptation avant indexation

- Aucun fichier original modifié.
- 100 % des pages numérotées et rattachées à un hash.
- Détection des pages manquantes, doubles ou mal orientées.
- Références d'articles et alinéas contrôlées.
- Les erreurs OCR critiques sont corrigées ou le passage est exclu.
- Chaque citation peut ouvrir le PDF à la page exacte.
- La version juridique et l'état de validation sont séparés de l'état technique d'extraction.
- Aucune page non vérifiée n'est affichée comme citation juridique vérifiée.

## 10. Inventaire légal manquant

À obtenir : Constitution 1987 originale ; texte révisé de 2025 du Code pénal ; texte révisé de 2025 du Code de procédure pénale ; acte officiel de report/transitoire de décembre 2025 ; code pénal de 1835/édition applicable ; textes d'abrogation et de coordination utiles.

Références externes :
- Notice REDOP Code 2020 : https://redop.charesso.org/document/redop0112-code-penal-decret-publie-le-24-juin-2020/
- Notice REDOP amendement 2012 : https://redop.charesso.org/document/redop0003-loi-constitutionnelle-portant-amendement-de-la-constitution-de-1987-re/
- Catalogue officiel DGB : https://budget.gouv.ht/cadre-reglementaire/Constitution
