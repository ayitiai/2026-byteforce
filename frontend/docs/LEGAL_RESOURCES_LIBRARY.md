# Bibliothèque des documents juridiques

Mise à jour : 25 novembre 2026.

## Implémentation

La section Ressources contient un catalogue distinct des liens généraux. Les PDF publics sont servis comme fichiers statiques depuis `frontend/public/resources/legal/`; la bibliothèque ne dépend donc ni du Backend ni du futur AI Engine.

La route `/ressources/document/:documentId` utilise le lecteur PDF natif du navigateur dans un `iframe` same-origin. Elle vérifie d’abord par requête `HEAD` que le fichier existe et est servi comme `application/pdf`, puis propose consultation intégrée, plein écran, nouvel onglet et téléchargement. Les commandes de pagination et de zoom sont celles du lecteur natif; les navigateurs mobiles qui n’intègrent pas les PDF peuvent ouvrir ou télécharger le fichier. Le catalogue utilise un identifiant fermé, jamais un chemin fourni par l’utilisateur.

## Documents fournis

| Document catalogué | Fichier | Taille | Pages | SHA-256 | Statut documentaire | Statut juridique |
|---|---|---:|---:|---|---|---|
| Constitution de 1987 amendée — édition officielle du *Moniteur* | Hébergée par l’OMRH | — | 22 | — | Source officielle vérifiée; publication répertoriée par le MEF | Texte indiqué en vigueur dans le répertoire du MEF |
| Constitution de 1987 amendée — copie fournie antérieurement | `haiti-constitution-1987-amended-copy.pdf` | 381 530 octets | 26 | `C367026B242390D717C5A8ED2D8E6D7101006515E5DBE8632B65C18FF8330209` | En attente; copie locale non comparée à l’édition officielle | Texte en vigueur; identité de la copie à confirmer |
| Code pénal — décret publié le 24 juin 2020 | `haiti-penal-code-supplied-copy.pdf` | 42 780 820 octets | 214 | `0A29240986269F0A370585B416755D613811B3E90E6386AD4E89A6C562C893FE` | Authenticité en attente; URL HaïtiLibre indiquée par le réviseur; attestation OCR/structure reçue sans artefact de revue | En attente : le statut « en vigueur » déclaré par le réviseur n’est pas confirmé |

Les PDF sont structurellement lisibles par un parseur PDF, leur signature commence par `%PDF-` et leur nombre de pages a été lu avec `pypdf`. Le SHA-256 a été calculé sur les originaux présents dans `Documents/`, puis les fichiers copiés pour distribution doivent conserver la même empreinte. Les dates dans les métadonnées PDF (2017-02-23 et 2022-05-22) sont des dates de création de fichier, pas des dates de publication ou d’entrée en vigueur.

La page officielle de la [Direction Générale du Budget / MEF](https://budget.gouv.ht/cadre-reglementaire/Constitution) répertorie la loi constitutionnelle du 9 mai 2011 portant amendement de la Constitution du 29 mars 1987, datée du 19 juin 2012. Le [PDF du *Moniteur* no 96 hébergé par l’OMRH](https://omrh.gouv.ht/Media/Publications/1-Constitution/Constitution1987Amend%C3%A9eJuin2012.pdf) compte 22 pages et est proposé dans le catalogue comme source officielle consultable. Le PDF joint par l’utilisateur n’a pas été authentifié comme identique à cette source; la copie locale antérieure reste donc « en attente » et n’est pas remplacée.

Une fiche de revue reçue le 25 novembre 2026 de Desulma Jhonsley confirme l’authenticité, le statut en vigueur et déclare OCR/structure conformes pour la collection référencée par le MEF. Elle ne précise pas l’édition PDF ni son empreinte. La source officielle est vérifiée; la copie locale de 26 pages reste à authentifier par comparaison de fichier, et le *Moniteur* composite de 32 pages reste `needs_review`. L’attestation est conservée séparément dans `ai-engine/data/review-attestations/constitution-1987-amended.json`.

Le nom du PDF pénal ne prouve pas sa version : la couverture identifie *Le Moniteur*, spécial no 10 du 24 juin 2020. Une fiche utilisateur datée du 25 novembre 2026 attribue à Desulma Jhonsley une conformité OCR/structure, mais aucun OCR dérivé ni manifeste de segmentation revu n’a été joint; ces déclarations sont conservées comme attestation, pas comme résultats techniques du pipeline. L’URL HaïtiLibre indiquée dans la fiche est un miroir non institutionnel; l’identité octet à octet du fichier n’a pas été vérifiée. Le statut « en vigueur » déclaré reste en attente : le [PNUD, avec le MJSP, indique que les nouveaux codes doivent remplacer les textes alors en application depuis 1835 et entrer en vigueur en janvier 2027](https://www.undp.org/fr/haiti/actualites/apres-pres-de-deux-siecles-dapplication-haiti-prepare-la-mise-en-oeuvre-de-ses-nouveaux-codes-penal-et-de-procedure-penale). Il faut retrouver l’acte officiel d’entrée en vigueur/report avant de changer ce statut.

## Textes officiels ajoutés et références d’archives

| Document | Source / publication | Statut affiché |
|---|---|---|
| Code fiscal comprenant le CGI et le LPF | [DGI — PDF du Moniteur spécial no 48-A](https://dgi.gouv.ht/wp-content/uploads/2026/10/Code-Fiscal.pdf), 30 septembre 2026 | En vigueur depuis le 1er octobre 2026 (article 540); consulté depuis la source officielle, non recopié |
| Code fiscal 2023 | [MEF — cadre réglementaire](https://www.mef.gouv.ht/cadre-reglementaire/decrets) | Archive remplacée par le décret de 2026; conservée pour les recherches historiques |
| Code des douanes 2023 | [MEF — décret du 21 mars 2023](https://www.mef.gouv.ht/cadre-reglementaire/decrets) | Publication liée par le MEF; applicabilité actuelle non confirmée. Le PDF comporte « À ne pas reproduire » et reste hébergé à la source |
| Code civil, édition 1864 | [Library of Congress — notice bibliographique](https://www.loc.gov/item/12004112/) | Référence historique non consolidée. Aucun Code civil haïtien consolidé récent n’a été trouvé dans les répertoires officiels consultés |

Les documents non fournis localement s’ouvrent directement chez leur éditeur ou dépositaire. Seuls les deux fichiers remis dans `Documents/` sont servis comme copies locales. Base juridique précise quels textes sont aussi indexés pour la recherche IA.

Les originaux restent conservés dans `Documents/`. La distribution statique constitue une copie de livraison; ne pas remplacer un fichier ni changer son statut sans vérifier sa provenance, recalculer son empreinte et obtenir la revue juridique requise.

## Statuts et RAG

Le catalogue sépare `legalStatus` de `verificationStatus`. La notice et le PDF officiels de la Constitution sont vérifiés dans les répertoires du MEF et de l’OMRH; la copie locale antérieure demeure à authentifier. Le Code fiscal 2026 est vérifié contre la source officielle et son article 540 fixe son entrée en vigueur. Les textes pénal et civil historique ne sont pas présentés comme des éditions consolidées actuelles. Tous les documents de cette bibliothèque portent `ragEligible: false`; leur présence ne les ajoute pas au corpus de recherche ou aux citations IA.

## Parcours utilisateur

Dans Ressources, utiliser la recherche (titre, mot-clé, version, type, provenance ou statut) et les filtres. Les fichiers locaux s’ouvrent dans le lecteur intégré; les textes officiels hébergés ailleurs s’ouvrent chez leur source. Dans Base juridique, les références sont visibles et les codes non indexés sont explicitement renvoyés vers la bibliothèque documentaire.

## Validation de cette livraison

- Frontend `npm run build`: réussi après la mise à jour du catalogue et de Base juridique; `dist/resources/legal/` contient uniquement les deux copies locales. Le PDF du Code fiscal 2026 est consulté directement à la DGI (source d’environ 91 Mo), et n’est pas recopié.
- Frontend `npm run test`: 35 fichiers, 200 tests réussis.
- Tests ciblés bibliothèque/visionneuse: 7 tests réussis lors de la livraison de la bibliothèque; ils n’ont pas été relancés après l’ajout des notices officielles et l’évolution de Base juridique.
- Playwright: les deux parcours documentaires ont affiché `ok` sur Desktop et Mobile, y compris la réponse HEAD du PDF et le téléchargement réel. Le processus Playwright est resté ouvert après les résultats et a dû être interrompu; son code de sortie final n’est donc pas déclaré réussi.
- Frontend `npm run lint`: code de sortie 0; les avertissements restants concernent des fichiers préexistants.
- `git diff --check`: réussi. Le working tree frontend contenait déjà d’autres modifications; elles ont été préservées.

## Ajouter ou remplacer un document

1. Confirmer le texte, l’institution éditrice, la publication, la version, l’entrée en vigueur et les éventuels amendements à partir du *Moniteur* ou d’une autre source institutionnelle.
2. Garder l’original PDF inchangé dans `Documents/` et le copier sous un nom stable, non ambigu, dans `frontend/public/resources/legal/`.
3. Vérifier signature PDF, pages, MIME, poids et SHA-256 du source et de la copie.
4. Ajouter les métadonnées connues dans `src/data/legalDocuments.js`. Laisser les dates inconnues nulles. Ne marquer verified/in force qu’après confirmation éditoriale et juridique.
5. Le remplacement d’une version crée un nouvel identifiant/fichier et préserve l’ancienne copie avec son statut historique; ne remplace pas en silence un document déjà diffusé.
6. Garder `ragEligible: false` tant qu’un processus séparé de validation et d’indexation juridique n’a pas été explicitement exécuté.

## Limites

Le catalogue est statique, sans téléchargement administrateur ni synchronisation Supabase. La taille du PDF pénal est d’environ 42,8 Mo; le lecteur natif et l’hôte doivent prendre en charge les requêtes par plages pour une expérience progressive. Cette capacité est à valider sur l’hébergement de production. Le Code fiscal 2026, le Code des douanes et l’édition officielle de la Constitution restent hébergés par leurs sources institutionnelles. La copie locale fournie de la Constitution n’a pas été authentifiée. Aucun nouveau document n’est ajouté au corpus IA ici.
