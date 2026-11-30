# JuriPredict AI — Préparation du RAG juridique (phases 1 à 5)

**Version :** 1.0  
**Date de préparation :** 24 novembre 2026  
**Périmètre initial :** droit de la République d'Haïti  
**Langues de travail :** français et kreyòl ayisyen  
**Nature :** spécifications et préparation documentaire — aucun moteur RAG n'est développé dans ce lot.

## Objet du dossier

Ce dossier transforme les instructions de préparation fournies dans `Texte collé(9).txt` en livrables exploitables par l'équipe JuriPredict et par un assistant IA de développement (Codex). Il couvre :

1. périmètre juridique et exigences du MVP ;
2. registre des sources et politique de validation ;
3. inventaire des documents, stratégie d'extraction et OCR ;
4. spécification du legal chunking ;
5. dataset candidat et protocole d'évaluation.

## Ordre de lecture

1. `01_RAG_SCOPE_AND_REQUIREMENTS.md` — ce que le MVP doit et ne doit pas faire.
2. `02_LEGAL_CORPUS_REGISTER.csv` — inventaire des actes à obtenir, présents ou manquants.
3. `03_LEGAL_SOURCE_VALIDATION_POLICY.md` — comment qualifier l'authenticité, la version et l'applicabilité.
4. `04_DOCUMENT_INGESTION_SPEC.md` — inventaire réel des trois fichiers transmis et méthode d'extraction.
5. `05_LEGAL_CHUNKING_SPEC.md` — structure de découpage préservant articles, alinéas et pages.
6. `06_RAG_EVALUATION_DATASET.jsonl` — questions candidates, non validées.
7. `07_RAG_EVALUATION_PROTOCOL.md` — méthode de test, métriques et seuils provisoires.
8. `RAPPORT_FINAL.md` — bilan et décisions ouvertes.

## Fichiers reçus et utilisés

| Fichier | Nature | Constat principal |
|---|---|---|
| `code-penal-haiti-2022(1).pdf` | Source juridique candidate | Le nom du fichier contient « 2022 », mais la page de couverture identifie **Le Moniteur, Spécial n° 10, mercredi 24 juin 2020**. Il s'agit du décret daté du 11 mars 2020 selon la notice documentaire REDOP. PDF de 214 pages, scanné. |
| `5f45d4ae19a58461335480.pdf` | Source juridique candidate | **Le Moniteur, n° 96, mardi 19 juin 2012**, 32 pages. Contient un arrêté (pp. PDF 1–3), la reproduction pour erreurs matérielles de la loi constitutionnelle (texte principal à partir de la p. PDF 5) et des correspondances/annexes (pp. PDF 22–32). |
| `Texte collé(9).txt` | Spécification de mission | Prompt de préparation des phases 1 à 5 ; ce fichier n'est pas une source juridique et ne doit pas être ingéré dans le corpus juridique. |

Les chemins `/mnt/data/...` sont les chemins de travail de cette session. Ils ne signifient pas que les fichiers ont déjà été ajoutés au dépôt Git JuriPredict. Copier les fichiers dans un dépôt ne doit se faire qu'après contrôle des droits et de la politique de stockage.

## Constat juridique important — Code pénal

Le PDF transmis n'est **pas** une édition 2022 : il reproduit le numéro spécial du *Moniteur* du 24 juin 2020, relatif au décret du 11 mars 2020. La Primature a communiqué le 26 juin 2025 sur l'adoption en Conseil des ministres de décrets révisant les décrets de 2020. Le PNUD a indiqué le 16 juillet 2026 que les nouveaux codes révisés devaient entrer en vigueur en janvier 2027 et remplacer les textes alors appliqués depuis 1835. Un rapport des Nations Unies de 2026 reprend également l'échéance du 1er janvier 2027. Une décision de report prise en décembre 2025 a été rapportée par la presse, mais le texte officiel correspondant doit être obtenu et vérifié.

**Conséquence pour JuriPredict :** le PDF 2020 est à conserver comme version historique/prédécesseur et comme document de test d'extraction. Il ne doit pas alimenter les réponses présentées comme décrivant le droit pénal actuellement applicable. Il manque au minimum : le texte officiel des décrets révisés de 2025, les textes officiels de report/transitoires pertinents et le code antérieur de 1835 actuellement applicable jusqu'à la date d'entrée en vigueur annoncée. L'échéance annoncée est une information de calendrier, pas une preuve que l'entrée en vigueur s'est déjà produite.

## État de l'audit du dépôt

Le dépôt source complet n'a pas été joint à ce tour. Il n'a donc pas été possible de vérifier les versions réelles des dépendances, les routes API, les entités TypeORM, les migrations, l'adaptateur AI Engine ou les fichiers de documentation dans le dépôt. La spécification jointe décrit React 18, tandis que l'audit technique partagé antérieurement signalait React 19/Vite 8 et NestJS 12. **Cette divergence doit être résolue en inspectant `package.json`, les lockfiles et le code du dépôt avant toute implémentation.** Ne pas mettre à niveau ou rétrograder les dépendances sur la seule base d'un document.

## Résultats des essais PDF

- Les deux PDF sont des scans image sans couche texte exploitable par `pdftotext`.
- Le Code pénal a 214 pages selon les métadonnées du fichier local ; le document est numérisé et nécessite OCR.
- Le numéro du *Moniteur* de 2012 contient 32 pages et nécessite OCR.
- Un essai OCR contrôlé a été effectué sur trois pages échantillons avec le modèle français de Tesseract. Les en-têtes, les dates et la séparation des numéros d'articles ont montré des erreurs. L'OCR ne peut donc pas être publié tel quel comme texte légal fiable ; une validation visuelle humaine est requise.
- Aucune ingestion massive, aucun embedding, aucun index vectoriel et aucune migration de base n'ont été exécutés.

## Statuts à ne pas confondre

- `verification_status` : authenticité et provenance de la source.
- `legal_status` : état juridique et applicabilité temporelle.
- `ingestion_status` : état du traitement technique.

Un PDF lisible, un document authentifié ou un chunk indexé ne devient pas automatiquement une norme actuellement applicable.

## Décisions ouvertes avant l'implémentation

1. Obtenir et vérifier la Constitution du 29 mars 1987 (publication officielle de 1987) depuis la collection de la Direction générale du Budget.
2. Obtenir le code pénal de 1835 et vérifier précisément sa version/édition historique applicable jusqu'à l'entrée en vigueur du nouveau code.
3. Obtenir les décrets révisés du Code pénal et du Code de procédure pénale adoptés en 2025, leurs numéros et publications au *Moniteur*.
4. Obtenir le texte officiel du report de décembre 2025 et de toute disposition fixant l'entrée en vigueur au 1er janvier 2027.
5. Faire valider la situation juridique et la chronologie par un juriste haïtien.
6. Confirmer dans le dépôt l'état réel de React, NestJS, PostgreSQL/Supabase et le contrat AI Engine.
7. Tester et comparer les embeddings français/kreyòl avant de fixer le modèle.
8. Faire valider le créole juridique et les questions candidates par des locuteurs compétents et des juristes.

## Sources externes consultées (consultation : 24 novembre 2026)

- Primature — communiqué sur les décrets révisant les textes pénaux de 2020, décision du Conseil des ministres du 24 juin 2025, publié le 26 juin 2025 : https://communication.gouv.ht/communiques/communique-de-presse-de-la-primature-6/
- PNUD Haïti — lancement du programme national de mise en œuvre et échéance annoncée de janvier 2027, 16 juillet 2026 : https://www.undp.org/fr/haiti/actualites/apres-pres-de-deux-siecles-dapplication-haiti-prepare-la-mise-en-oeuvre-de-ses-nouveaux-codes-penal-et-de-procedure-penale
- Rapport ONU S/2026/800 — préparatifs et entrée en vigueur annoncée en janvier 2027 : https://digitallibrary.un.org/record/4130199/files/S_2026_800-FR.pdf
- Direction générale du Budget — collection institutionnelle listant la Constitution du 29 mars 1987 et la loi constitutionnelle du 9 mai 2011 publiée le 19 juin 2012 : https://budget.gouv.ht/cadre-reglementaire/Constitution
- REDOP — notice archivistique du Code pénal publié le 24 juin 2020 (214 pages, acte daté du 11 mars 2020) : https://redop.charesso.org/document/redop0112-code-penal-decret-publie-le-24-juin-2020/
- REDOP — notice de la loi constitutionnelle reproduite en 2012 : https://redop.charesso.org/document/redop0003-loi-constitutionnelle-portant-amendement-de-la-constitution-de-1987-re/
- Library of Congress — compte rendu du report de l'entrée en vigueur du nouveau Code pénal en 2022 : https://www.loc.gov/item/global-legal-monitor/2022-07-28/haiti-new-criminal-code-comes-into-force/
- Le Nouvelliste — compte rendu du report annoncé en 2024 : https://lenouvelliste.com/article/248793/lentree-en-vigueur-du-nouveau-code-penal-repoussee-au-mois-de-juin-2025
- Gazette Haïti — compte rendu du report de décembre 2025 ; à utiliser comme piste, pas comme substitut du décret officiel : https://ftp.gazettehaiti.com/index.php/node/13192

---

**Règle de passage à la phase de développement :** ne démarrer l'indexation destinée aux utilisateurs qu'après réception des textes pertinents, validation de leur statut juridique, vérification des transcriptions et adoption d'un dataset d'évaluation relu par un juriste.
