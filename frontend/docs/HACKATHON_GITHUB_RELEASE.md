# Guide de publication GitHub le jour du hackathon

Ce guide prépare une publication conforme sans modifier les dates/auteurs Git ni masquer le travail antérieur. Il ne crée aucun dépôt et n’effectue aucun push. La publication dépend de la date et des règles finales des organisateurs.

## Avant le jour autorisé

- Conserver `frontend/` comme dépôt source de référence et garder son dossier `.git` intact. L’historique actuel comprend 14 commits (HEAD `5fbc806`, branche `main`) et un remote `origin` existant; ne pas le remplacer ou le pousser sans décision conforme au règlement.
- Relire `HACKATHON_PREPARATION_INVENTORY.md` avec l’équipe; compléter attribution, provenance, licences et date des fichiers locaux. Les changements locaux relevés sont préexistants à cette préparation, mais leur date de réalisation n’est pas prouvée par Git.
- Ne jamais placer de fichier `.env` réel dans l’index Git. Garder uniquement des modèles `.env.example` sans secret. Utiliser la commande `git check-ignore -v .env` et `git ls-files -- .env` pour vérifier qu’un secret local est ignoré et non suivi.
- Préparer les textes de provenance, crédits, licences de dépendances, corpus, documents, visuels et modèles. Ne pas diffuser les PDF juridiques tant que leur droit de redistribution et leur provenance ne sont pas confirmés.
- Ne pas supprimer le `.bak`, les rapports, fichiers de travail ou changements locaux par automatisme. Revoir chacun avec son auteur/équipe et décider explicitement s’il est inclus, exclu ou conservé hors publication.

## Procédure le jour de l’événement

1. **Vérifier le règlement final.** Archiver une copie ou un lien daté des règles officielles. Confirmer l’heure exacte d’ouverture, exigences de commit/publication, règles concernant code, données, modèles, outils génératifs, licences et dépôts préexistants.
2. **Vérifier l’admissibilité de chaque module.** Faire confirmer par les organisateurs si le frontend préexistant, son historique, le backend, le moteur RAG, les données et les composants tiers sont autorisés. Déclarer les éléments antérieurs sans les présenter comme créations du hackathon.
3. **Décider du dépôt officiel.** À partir de l’heure autorisée seulement, créer le dépôt GitHub officiel si les règles l’exigent et si les permissions le permettent. Le remote existant `origin` ne signifie pas qu’un nouveau dépôt est requis. Ne pas créer un dépôt privé/public supplémentaire avant cette décision.
4. **Configurer membres et permissions.** Ajouter les membres avec les comptes confirmés, donner le niveau minimal nécessaire, activer protections exigées (branche, revue, secrets scanning si disponible), choisir visibilité conformément aux règles. Ne pas partager de jetons dans le chat ou dans le code.
5. **Préparer exactement les fichiers publiables.** Examiner `git status --short`, `git diff --check`, `git diff --stat` et les fichiers non suivis. Ajouter de manière sélective seulement les fichiers autorisés; exclure `.env`, secrets, `node_modules`, `dist`, caches, résultats locaux et artefacts non demandés. Vérifier manuellement les PDF/images, `.bak`, journaux et rapports avant inclusion.
6. **Identifier les composants préexistants.** Le propriétaire a demandé que le futur dépôt complet parte des fichiers de travail du frontend sans importer son historique Git autonome préexistant. Conserver les fichiers et signaler fidèlement cette décision si une déclaration de provenance est requise; ne pas réattacher l’ancien remote.
7. **Ajouter les développements réellement réalisés pendant la compétition.** Tenir un journal factuel daté. Effectuer les commits avec les auteurs réels, messages descriptifs et historique normal; ne pas antidater, réécrire, squasher pour cacher ou fabriquer des commits.
8. **Exécuter les contrôles.** À partir d’une installation reproductible (`npm ci`), exécuter `npm run lint`, `npm test`, `npm run build` et `npm run test:e2e`. Vérifier les parcours sur les services de compétition réellement disponibles; ne pas confondre mocks avec IA/RAG fonctionnel. Consigner les échecs et les limites.
9. **Vérifier l’état de publication.** Refaire `git status`, `git diff --check`, revue des fichiers staged (`git diff --cached --name-status` et `git diff --cached`), détection de secrets, licence/provenance des actifs et noms d’auteurs. Confirmer branche, dépôt cible, visibilité, permissions et date autorisée.
10. **Effectuer le push officiel.** Seulement après validation des règles et revue d’équipe, pousser la branche/contenu convenu vers le dépôt officiel. Aucun push ne fait partie de la préparation actuelle.
11. **Conserver les preuves de provenance.** Conserver l’inventaire des fichiers importés, la décision de ne pas reprendre l’historique Git autonome, le SHA du commit de publication, le journal daté des travaux de compétition, les versions/tests et décisions des organisateurs. Ne pas stocker de secrets ou données personnelles dans ces preuves.

## Politique de fichiers

Le `.gitignore` du module exclut `.env`, variantes `.env.*` sauf modèles `*.example`, dépendances, builds, logs, caches, couverture et artefacts Playwright. Les ignores n’annulent pas le suivi d’un fichier déjà commité; toujours vérifier l’index Git. Les fichiers préexistants non suivis ne sont pas automatiquement indésirables: il faut décider leur admissibilité puis les ajouter explicitement ou les laisser hors commit.

## Points bloquants à clarifier auprès des organisateurs

- Date/heure autorisée et définition exacte de « publication » (création, push, rendre public, soumission).
- Autorisation du code et historique antérieurs; obligation de divulgation, licence ou plafond de réutilisation.
- Obligation d’un dépôt neuf, format mono-repo, branche/visibilité, comptes officiels et gestion des membres.
- Licences autorisées pour corpus, PDFs, modèles, poids, données, images, dépendances et code généré.
- Règles sur services externes, API commerciales, clés, données personnelles et hébergement.

