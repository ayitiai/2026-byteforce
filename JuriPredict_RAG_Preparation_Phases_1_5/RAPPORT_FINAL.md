# Rapport final — Préparation JuriPredict AI (phases 1 à 5)

**Date :** 24 novembre 2026  
**Verdict :** **Préparation partiellement terminée** (niveau 2 sur 3)

## A. Périmètre juridique

- Juridiction initiale : Haïti.
- Langues : français et kreyòl ayisyen.
- Domaines identifiés comme prioritaires : constitutionnel et pénal ; procédure pénale connexe aux nouveaux codes ; civil/commercial reportés.
- Fonctions cadrées : recherche d'article, explication, recherche thématique, comparaison de versions, recherche cross-lingue, traçabilité, abstention.
- Limites : aucun avis professionnel, aucune prédiction certaine de décision judiciaire, aucune réponse présentée comme droit courant à partir d'un document dont le statut n'est pas validé.

## B. Sources documentaires

### Documents fournis

1. Code pénal : le fichier portant le nom `code-penal-haiti-2022(1).pdf` est un scan de 214 pages du *Moniteur*, Spécial n° 10, 24 juin 2020. La notice REDOP indique un acte daté du 11 mars 2020. Le nom du fichier est trompeur sur l'année.
2. Numéro du *Moniteur* n° 96 du 19 juin 2012 : 32 pages ; arrêté pp. PDF 1–3, loi constitutionnelle reproduite à partir de la p. PDF 5, correspondances/annexes pp. PDF 22–32.
3. `Texte collé(9).txt` : cahier des charges de préparation, pas une source de droit.

### Versions ou sources manquantes

- Constitution du 29 mars 1987 originale (référencée par le catalogue DGB, mais non jointe).
- Code pénal historique de 1835/édition applicable à obtenir.
- Décrets révisés de 2025 portant Code pénal et Code de procédure pénale : décision d'adoption signalée par la Primature le 26 juin 2025, mais textes intégrals absents.
- Acte officiel de report de décembre 2025 et dispositions transitoires à obtenir.
- Copie officielle au *Moniteur*, numéros d'actes et dates exactes à confirmer.
- Autres codes, lois, décrets et arrêtés à inventorier selon disponibilité.

### Point de temporalité pénale

Les sources institutionnelles consultées indiquent que les nouveaux codes révisés étaient destinés à entrer en vigueur en janvier 2027 ; le PNUD indique qu'ils remplaceraient les textes appliqués depuis 1835. À la date de ce rapport (24 novembre 2026), le 1er janvier 2027 reste une date future annoncée. Le texte final et l'acte de report/transitoire doivent être vérifiés au *Moniteur* avant de paramétrer l'éligibilité temporelle.

## C. Extraction documentaire

- PDF examinés : 2 ; document texte de spécification : 1.
- Code pénal : 214 pages, 42 780 820 octets, scan image, pas de couche texte utilisable.
- Moniteur 2012 : 32 pages, 6 994 547 octets, scan image, pas de couche texte utilisable.
- Essai OCR : 3 pages échantillons avec Tesseract `fra`. Erreurs détectées dans les en-têtes, dates et associations numéro d'article/texte. OCR utilisable pour assister le repérage, pas pour publier du droit sans relecture.
- Aucune ingestion massive, aucun embedding, aucun index pgvector, aucune migration et aucune modification de base effectués.

## D. Chunking

Stratégie proposée : hiérarchie `issue → acte → livre/titre/chapitre/section → article parent → alinéa enfant`, conservation de la page PDF et de la page imprimée, métadonnées de version et d'état, annexes séparées. Les tests finaux compareront article entier, alinéa enfant avec parent et contexte adjacent structuré.

## E. Dataset

- Questions candidates préparées : 15.
- Questions françaises : 11.
- Questions kreyòl : 4.
- Questions candidates répondables à partir du contenu documentaire fourni : 11.
- Questions candidates sans réponse dans le corpus fourni : 4.
- Questions juridiquement validées : 0.
- Chunks ID et réponses de référence : à renseigner après ingestion et revue humaine.

Le volume de 50–100 questions n'a pas été artificiellement atteint, car les textes disponibles sont insuffisants et plusieurs statuts sont non résolus.

## F. Livrables créés

- `README.md`
- `01_RAG_SCOPE_AND_REQUIREMENTS.md`
- `02_LEGAL_CORPUS_REGISTER.csv`
- `03_LEGAL_SOURCE_VALIDATION_POLICY.md`
- `04_DOCUMENT_INGESTION_SPEC.md`
- `05_LEGAL_CHUNKING_SPEC.md`
- `06_RAG_EVALUATION_DATASET.jsonl`
- `07_RAG_EVALUATION_PROTOCOL.md`
- `RAPPORT_FINAL.md`

## G. Limites de cette préparation

- Le dépôt Git et le workspace source n'ont pas été joints ; les versions React/NestJS, les routes API, les migrations, les entités et les contrats existants n'ont pas pu être vérifiés dans le code.
- La spécification jointe mentionne React 18, alors qu'un audit partagé précédemment décrit React 19/Vite 8 : vérifier le dépôt avant toute décision.
- Les fichiers juridiques sont scannés ; seule une petite extraction OCR d'essai a été effectuée.
- Le corpus est trop limité pour lancer la construction d'un index courant ou annoncer une performance RAG.
- Les statuts juridiques doivent être revus par une personne compétente en droit haïtien.

## H. Décision de préparation

**Préparation partiellement terminée**

Les spécifications, le registre initial, les règles d'extraction, le chunking et les questions candidates sont fournis. **Le projet n'est pas encore prêt à indexer un corpus de droit courant ni à développer l'ensemble du pipeline RAG sans travail complémentaire.**

### Conditions prioritaires de passage au développement

1. Télécharger/obtenir la Constitution originale 1987 et le Code pénal historique de 1835.
2. Obtenir le texte officiel intégral des codes révisés 2025 et les actes de report/transitoires.
3. Faire valider la chronologie et l'applicabilité par un juriste haïtien.
4. Vérifier le dépôt et ses contrats techniques réels.
5. Corriger OCR et construire les premiers chunks sur un lot pilote contrôlé.
6. Faire valider les questions de référence et les formulations kreyòl.

## Sources externes consultées

- Primature (26 juin 2025) : https://communication.gouv.ht/communiques/communique-de-presse-de-la-primature-6/
- PNUD (16 juillet 2026) : https://www.undp.org/fr/haiti/actualites/apres-pres-de-deux-siecles-dapplication-haiti-prepare-la-mise-en-oeuvre-de-ses-nouveaux-codes-penal-et-de-procedure-penale
- Rapport ONU S/2026/800 : https://digitallibrary.un.org/record/4130199/files/S_2026_800-FR.pdf
- Direction générale du Budget : https://budget.gouv.ht/cadre-reglementaire/Constitution
- REDOP Code pénal 2020 : https://redop.charesso.org/document/redop0112-code-penal-decret-publie-le-24-juin-2020/
- REDOP amendement constitutionnel 2012 : https://redop.charesso.org/document/redop0003-loi-constitutionnelle-portant-amendement-de-la-constitution-de-1987-re/
- Library of Congress report Code pénal postponement 2022 : https://www.loc.gov/item/global-legal-monitor/2022-07-28/haiti-new-criminal-code-comes-into-force/
- Gazette Haïti, report annoncé décembre 2025, source secondaire à corroborer : https://ftp.gazettehaiti.com/index.php/node/13192
