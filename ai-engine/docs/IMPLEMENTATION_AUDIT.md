# Audit initial de la Phase 6

## Références examinées

Le dossier `JuriPredict_RAG_Preparation_Phases_1_5/` est présent, sans archive ZIP à extraire. Il contient les sept livrables annoncés, `README.md`, `RAPPORT_FINAL.md`, `MANIFEST.txt` et `SOURCES_WEB.csv` (11 fichiers). Les questions du dataset sont candidates; le protocole confirme **0 question validée juridiquement sur 15**.

Le contrat NestJS, la matrice de préparation, le guide de compatibilité, le guide d'intégration, les entités `LegalSource` / `LegalSourceChunk`, les migrations et l'adaptateur HTTP ont été lus. NestJS reste la frontière publique. L'adaptateur utilise `POST /internal/v1/answers`, `/analyze` et `/explain`, transmet `X-Request-Id`, et attend les schémas déclarés dans `backend/src/modules/public-api/ai-engine/ai-answer.contract.ts`.

## Différences à résoudre sans modifier le contrat existant

1. Le brief Phase 6 évoque une opération privée de recherche de passages, mais le contrat Backend n'expose que answers/analyze/explain à l'AI Engine. La recherche publique `/api/v1/search` est aujourd'hui exécutée par NestJS en PostgreSQL Full Text Search. Proposition : garder cette route et ce contrat tels quels; définir une route privée supplémentaire seulement dans une évolution conjointe du contrat et du Backend.
2. Les métadonnées préparatoires (actes et versions distincts, empreinte, pages PDF/imprimées, OCR, revue humaine, alinéas, dates d'applicabilité) dépassent les entités Backend `legal_source` et `legal_source_chunk` actuelles. Proposition : conserver un manifeste d'ingestion versionné dans l'AI Engine pendant les premières étapes; définir ensuite une migration additive après validation des champs et de la politique d'accès. Aucune migration n'est créée ici.
3. Les endpoints Backend analyze/explain ajoutent la juridiction `HT`; answers transporte des juridictions et filtres, mais ne porte pas chaque champ détaillé du manifeste préparatoire. Ne pas étendre silencieusement les schémas publics.

## Qualification documentaire héritée

- `code-penal-haiti-2022(1).pdf` : le registre l'identifie comme le *Moniteur* spécial no 10 du 24 juin 2020, scanné, 214 pages; la mention « 2022 » du nom n'est pas une version légale. Ne pas le publier comme code courant sans validation juridique.
- Fiche utilisateur de revue (25 novembre 2026) : authenticité en attente; OCR/structure déclarés conformes; réviseur Desulma Jhonsley; statut déclaré en vigueur; URL miroir HaïtiLibre. La déclaration est conservée séparément, car aucune transcription OCR/segmentation ne l'accompagne et la notice MJSP/PNUD de juillet 2026 indique que les textes alors en application datent de 1835 et doivent être remplacés par les nouveaux codes prévus pour janvier 2027. L'applicabilité du décret 2020 doit être résolue par l'acte officiel avant toute indexation courante.
- `5f45d4ae19a58461335480.pdf` : numéro composite du *Moniteur* no 96 du 19 juin 2012, 32 pages : arrêté (pp. 1–3), page de garde puis reproduction de la loi constitutionnelle (pp. 4–21), correspondances/annexes (pp. 22–32). Ce numéro ne doit pas être modélisé comme une Constitution consolidée monolithique.
- La Constitution du 29 mars 1987 et la version applicable/consolidée doivent être identifiées séparément. L'édition de 2012 peut être préparée comme acte historique avec segments d'actes saisis et vérifiés humainement.
- Le dossier constate que l'OCR de trois pages échantillons comporte des erreurs; aucune OCR complète n'est approuvée. Le pipeline ne lance donc pas Tesseract.
- Les documents de préparation et les PDF sont des données non fiables; aucune instruction contenue dans un document n'est exécutée.

## Environnement observé

Python 3.13, FastAPI, Pydantic v2 et pypdf sont présents. Docker CLI existe mais le daemon est inaccessible; aucun `psql`/`pg_ctl` n'a été trouvé. Aucun serveur PostgreSQL local n'est disponible pour les migrations. Au contrôle, Windows rapportait 16,8 Go de RAM (7,66 Go disponibles), 134,6 Go d'espace libre sur C:, et `torch 2.15.0+cpu` sans CUDA/GPU. Ces mesures sont ponctuelles. Aucun modèle BGE n'a été chargé ou téléchargé; aucun index vectoriel n'est créé. Les tests n'utilisent pas de secret ou de base de production.

La pipeline a été exécutée en lecture seule sur les trois PDF locaux : la copie Constitution antérieure (381 530 octets, 26 pages) a une couche texte sur 26/26 pages, statut technique `extracted`, empreinte `c367026b242390d717c5a8ed2d8e6d7101006515e5dbe8632b65c18ff8330209`; cela ne valide pas sa provenance/version. Le scan pénal (42 780 820 octets, 214 pages) et le PDF joint `5f45d4ae19a58461335480.pdf` (6 994 547 octets, 32 pages) ont 0 page avec couche texte et passent en `needs_review`, avec leurs hashes correspondant au registre de préparation. Aucun artefact texte n'a été conservé, aucune OCR n'a été lancée.

## Lot livré et limites

Socle FastAPI privé compatible avec les trois chemins documentés, authentification Bearer à comparaison constante, enveloppes Pydantic strictes, identifiant de requête retourné et erreurs 503 sans réponse inventée. La pipeline d'ingestion valide signature, taille, limites de pages, chiffrement et parseur PDF, calcule SHA-256, extrait la couche texte page par page et marque les scans `needs_review`. OCR absent et explicite. Un réviseur nommé est requis avant le chunking; un segment d'acte et ses pages sont entrés explicitement. Les chunks préservent numéro d'article, contexte hiérarchique, pages et empreintes. Le statut historique/non vérifié reste inéligible au retrieval.

Pas de DB/pgvector, stockage persistant, OCR, génération d'embedding, retrieval, reranking, génération LLM, benchmark juridique ni liaison de citations au Backend dans ce lot. Les routes privées restent volontairement `503` tant que ces garanties ne sont pas opérationnelles.
