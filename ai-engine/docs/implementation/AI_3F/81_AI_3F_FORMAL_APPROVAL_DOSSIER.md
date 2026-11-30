# JURIPREDICT
# DOSSIER FORMEL DE DÉCISION ET D’APPROBATION
## AI.3F — Legal Metadata Persistence & Retrieval Eligibility

**Document ID :** JP-AI3F-GOV-001  
**Version :** 1.2 (révision documentaire suite à l'audit indépendant 84 — voir §16)  
**Référence de proposition :** AI.3F-SCHEMA-PROPOSAL-1.2  
**Statut :** `PENDING_HUMAN_APPROVAL` — statut de phase `AI_3F_BLOCKED_APPROVAL` inchangé  
**Projet :** JuriPredict  
**Composant :** Private AI Engine / NestJS Backend / PostgreSQL  
**Classification :** Technical Governance — Internal  
**Date de préparation :** 30 novembre 2026  
**Autorité d'approbation :** À désigner

---

# 1. Objet du dossier

Ce dossier établit le cadre formel nécessaire à la réouverture contrôlée de la phase AI.3F.

Il vise à obtenir les décisions humaines nécessaires avant toute modification du schéma de persistance des métadonnées juridiques et toute implémentation locale nécessitant des opérations sur une base de données.

Les objectifs sont les suivants :

1. Définir le modèle de persistance des versions documentaires juridiques.
2. Formaliser le système de décisions juridiques et de preuves.
3. Définir les règles de validation de l'éligibilité RAG.
4. Déterminer les responsabilités et les permissions des acteurs.
5. Encadrer l'intégration entre NestJS, PostgreSQL et FastAPI.
6. Recueillir, le cas échéant, l'autorisation distincte d'une implémentation et de tests exclusivement locaux (§11.4); le présent dossier n'accorde lui-même aucune autorisation.
7. Préserver les conditions de sécurité, de traçabilité et de récupération des données.

**Règle fondamentale :** aucune recommandation technique contenue dans ce document ne constitue, à elle seule, une autorisation de modifier une base de données, d'exécuter une migration ou de rendre une source juridique admissible au RAG.

# 2. Historique et état du projet

## 2.1 Progression technique

| Phase | État rapporté | Résultat |
|---|---|---|
| AI.1 | Terminée | Architecture et contrats initiaux |
| AI.2 | Terminée | Modèle E5 et benchmark technique |
| AI.2B | Partiellement terminée | Persistance vectorielle locale et préparation de sauvegarde |
| AI.3 | Partiellement terminée | Recherche dense, lexicale et fusion hybride |
| AI.3B | Partiellement terminée | Contrat de métadonnées juridiques |
| AI.3C | Partiellement terminée | Diagnostic d'intégration |
| AI.3D | Partiellement terminée | Client NestJS et revalidation en mémoire |
| AI.3E | Partiellement terminée | Revue du schéma et des règles de gouvernance |
| AI.3F | Bloquée | Approbations humaines absentes |

Ces résultats correspondent aux rapports de phase fournis. Ils ne constituent pas une nouvelle vérification indépendante du code ou de l'environnement.

## 2.2 État de l'architecture

L'architecture cible demeure :

- **Frontend React :** interface utilisateur.
- **NestJS Backend :** API publique, authentification, autorisation, validation des sources et orchestration.
- **PostgreSQL / Supabase :** persistance des sources, métadonnées, décisions et embeddings.
- **FastAPI AI Engine :** service privé de recherche et de traitement IA.

Le frontend ne doit pas accéder directement à PostgreSQL ni au service FastAPI.

FastAPI ne doit pas disposer de permissions permettant d'approuver, de rejeter ou de révoquer une décision juridique.

NestJS demeure responsable de la validation des résultats du moteur de recherche.

## 2.3 Blocages connus

Deux sujets doivent être suivis séparément.

**Blocage 1 — Approbation AI.3F**

Aucune approbation formelle identifiant une version précise du schéma, un approbateur et des preuves n'a été établie dans le dossier examiné.

**Blocage 2 — Récupération AI.2B.7B**

La répétition de restauration précédente a échoué sur l'extension `supabase_vault`, indisponible dans l'image PostgreSQL générique utilisée.

Les checksums de l'archive ont été vérifiés, mais une restauration complète n'a pas été démontrée.

Ces deux blocages ne doivent pas être fusionnés en une seule décision.

# 3. Proposition de modèle de persistance

**Référence : AI.3F-SCHEMA-PROPOSAL-1.2** (même identifiant que l'en-tête; toute approbation de cette section cite la version 1.2 du dossier)

Cette section présente une proposition à examiner. Elle ne constitue pas un schéma approuvé ni une spécification SQL définitive.

## 3.1 Principe : versions documentaires immuables

Chaque enregistrement `legal_source` représente une version documentaire identifiable.

Lorsqu'un document est remplacé, corrigé ou publié dans une nouvelle édition :

- créer une nouvelle version documentaire ;
- calculer et conserver son SHA-256 ;
- associer les nouveaux chunks à cette version ;
- créer de nouvelles relations avec les décisions applicables ;
- conserver l'historique des versions précédentes.

Une approbation portant sur une version ne doit pas être automatiquement transférée à une autre version.

## 3.2 Entités existantes et objets proposés

Les noms ci-dessous distinguent les classes TypeORM du dépôt, leurs tables observées dans les migrations, et les objets proposés qui ne sont pas implémentés. La présence d'un contrat ou d'un rapport de conception ne prouve pas l'existence d'une table.

| Objet / classe TypeORM | Table PostgreSQL | État vérifié dans le dépôt | Portée |
|---|---|---|---|
| LegalSource | public.legal_source | Implémenté dans entities/legal-source.entity.ts et 1794871317453-KnowledgeBaseModel.ts. | Enregistrement actuel mutable. Les champs existants ne constituent pas seuls une version juridique v1 approuvée. Proposition AI.3E : une ligne source devient l'enregistrement d'une version documentaire immuable. |
| LegalSourceChunk | public.legal_source_chunk | Implémenté dans entities/legal-source-chunk.entity.ts et 1794871317453-KnowledgeBaseModel.ts. | FK actuelle source-id vers legal_source.id, cardinalité source 1 → chunks 0..N; la FK utilise ON DELETE CASCADE. |
| LegalChunkEmbedding | public.legal_chunk_embeddings | Implémenté dans entities/legal-chunk-embedding.entity.ts et 1794879000000-LegalChunkEmbeddings.ts. | FK actuelle chunk_id vers legal_source_chunk.id, cardinalité chunk 1 → embeddings 0..N; suppression du chunk RESTRICT. Modèle, révision, prétraitement, chunker et checksum existent. |
| LegalSourceReviewDecision (nom de classe proposé) | legal_source_review_decision (nom de table proposé) | Proposé, absent des entités/migrations actuelles. | Événements append-only de provenance, applicabilité, qualité, revue de chunk, effet relationnel et éligibilité; AI.3E prévoit chunk_id facultatif dans cette même table. |
| LegalSourceReviewEvidence (nom de classe proposé) | legal_source_review_evidence (nom de table proposé) | Proposé, absent des entités/migrations actuelles. | Références de preuve rattachées à une décision; aucune preuve d'approbation persistée de ce type n'existe actuellement. |
| LegalSourceVersionRelationship (nom de classe proposé) | legal_source_version_relationship (nom de table proposé) | Proposé, absent des entités/migrations actuelles. | Arêtes entre deux lignes LegalSource versionnées, pour amendement/supersession/consolidation et décision de leur effet. |
| LegalSourceVersion, LegalChunk, LegalChunkReviewDecision, LegalEmbedding | Aucun nom de classe/table correspondant n'est implémenté. | Noms abandonnés comme noms d'entités de base de cette proposition. | Employer les noms TypeORM actuels ci-dessus ou les noms proposés explicitement étiquetés; ne pas présenter ces alias génériques comme tables existantes. |

### Faits de schéma vérifiés dans le dépôt (révision 1.1)

Vérifiés par lecture des fichiers source le 30 novembre 2026, sans connexion à une base ni exécution de migration :

- `legal_source` (`backend/src/migrations/1794871317453-KnowledgeBaseModel.ts`, complétée par `1794875000000-LegalSourceVerificationMetadata.ts`) : colonnes `id, title, sourceType, domain, jurisdiction, language, version (varchar 50, nullable), officialUrl, inForce (défaut true), publishedAt, effectiveFrom, repealedAt, verifiedAt, verifiedBy, verificationStatus (défaut 'pending'), createdAt, updateAt`. **Aucune colonne** `sourceIdentifier`, `sourceSha256`, `schema_version`, statut d'extraction/OCR/segmentation, `legal_status`, `consolidation_status` ou `ragEligible` n'existe.
- `legal_source_chunk` : colonnes `id, "source-id", reference, content, chunkIndex, language, createdAt` + colonne générée `searchVector` (tsvector, `1794873886182-LegalSourceFullTextSearch.ts`) non mappée dans l'entité. Contrainte `UQ_legal_source_chunk_source_reference (source-id, reference)`; FK `FK_legal_source_chunk_source_id … ON DELETE CASCADE`. Aucune colonne de hash, page, méthode d'extraction ou revue.
- Le comportement CASCADE est **verrouillé par un test** : `backend/src/modules/legal-source/entities/legal-source-entities.spec.ts` (« links each chunk to its source with a cascade FK ») attend `onDelete === 'CASCADE'`. Tout passage à RESTRICT exigera la mise à jour approuvée de ce test.
- `legal_chunk_embeddings` (`1794879000000-LegalChunkEmbeddings.ts`) : `chunk_id` FK `ON DELETE RESTRICT` (l. 38–39); contrainte d'unicité `uq_legal_chunk_embeddings_config (chunk_id, embedding_model, model_revision, preprocessing_version, chunker_version, chunk_checksum)` (l. 40–41 — écrite `UQ_…` sans guillemets dans la migration, donc stockée en minuscules par PostgreSQL; l'entité l. 16 et le repository l. 77 utilisent la forme minuscule); CHECK dimension = 384, normalisation = 'l2', checksum hexadécimal 64. Aucune colonne `source_sha256` ni `document_version`.
- L'importeur `backend/src/modules/legal-source/import/legal-source-import.service.ts` retrouve une source existante par `title + sourceType + jurisdiction + version` (l. 63–72), **met à jour la ligne en place** (l. 75–83), **supprime** ses chunks (l. 84) puis les **recrée** (l. 103–113). Ce comportement contredit le modèle de versions immuables proposé et devra être refondu après approbation.
- **Interaction importeur / embeddings (déduite du code, non exécutée) :** la suppression des chunks (importeur l. 84), comme une suppression de source propagée par CASCADE (`1794871317453` l. 26), serait refusée par la FK `ON DELETE RESTRICT` de `legal_chunk_embeddings` dès qu'un chunk possède un embedding. La ré-importation d'une source déjà vectorisée échouerait donc. Ce point est une donnée d'entrée de la décision sur la refonte de l'importeur et la stratégie CASCADE → RESTRICT (D-01/D-02).
- `LegalChunkEmbeddingRepository.getByChunk` (`repository/legal-chunk-embedding.repository.ts`) filtre sur chunk/modèle/révision/prétraitement/chunker mais **pas** sur `chunk_checksum`, alors que l'unicité l'inclut : plusieurs lignes peuvent correspondre et `LIMIT 1` n'est pas déterministe.

### Choix de version documentaire

Conformément à AI.3E 66 et 68, le modèle proposé utilise chaque ligne LegalSource/public.legal_source comme une version documentaire immuable. Un sourceIdentifier stable, le numéro de version documentaire et le SHA-256 exact identifient cette version; une nouvelle version est une nouvelle ligne legal_source et reçoit de nouveaux chunks. L'identifiant stable regroupe conceptuellement plusieurs lignes-version, mais aucune table parent distincte n'est proposée par défaut.

Une table legal_source_version distincte n'est donc pas dans le modèle de base : AI.3E la déconseille comme duplication 1:1 des champs titre/type/juridiction/version/URL/dates déjà portés par legal_source. La réouverture de cette alternative nécessiterait une décision technique explicite, un motif non redondant et une migration/lecture cohérente approuvées. Le schéma actuel reste mutable et l'importeur existant met à jour les sources; l'immutabilité est une exigence proposée, pas un fait.

### Relations proposées et contraintes d'intégrité

| Parent → enfant | Cardinalité logique proposée | Intégrité référentielle et liaison de version/hash | État |
|---|---|---|---|
| LegalSource → LegalSourceChunk | Une version source → 0..N chunks; chaque chunk → exactement 1 version source. | Conserver la FK legal_source_chunk.source-id → legal_source.id. Pour la proposition append-only, remplacer à terme CASCADE par RESTRICT, après refonte de l'importeur et revue des données dépendantes. Le chunk doit lier son hash/version exacts au parent; nouveaux octets exigent une nouvelle ligne source et de nouveaux chunks. | FK implémentée avec CASCADE; hash/provenance et immutabilité proposés et non approuvés. |
| LegalSource → LegalSourceReviewDecision | Une version source → 0..N décisions; chaque décision → exactement 1 version source. | FK source_id avec ON DELETE RESTRICT; décision porte le SHA-256 exact et la version de contrat. Une décision n'est valable que pour le hash/contrat auquel elle se rapporte. | Entité/table absente; modèle AI.3E proposé. |
| LegalSourceChunk → LegalSourceReviewDecision (revue de chunk) | Un chunk → 0..N décisions de revue de chunk; chaque décision de chunk → exactement 1 chunk et sa source. | chunk_id facultatif sur la table de décisions proposée; contrainte composite ou validation référentielle équivalente pour garantir que le chunk appartient au même source_id. La décision de chunk porte le hash exact du document; textSha256 identifie le contenu du chunk. | Non implémenté; proposé par AI.3E 66–67. Aucune table séparée legal_chunk_review_decision n'est étayée par le modèle retenu. |
| LegalSourceReviewDecision → LegalSourceReviewEvidence | Une décision → 1..N preuves pour une décision complétée; chaque preuve → exactement 1 décision. | FK decision_id avec ON DELETE RESTRICT; référence non vide, hash sujet exact lorsqu'il s'agit d'une preuve liée au fichier. Présence et validité du contenu probant requièrent revue humaine, pas seulement une contrainte SQL. | Entités/tables absentes; proposées, append-only. |
| LegalSource version → LegalSourceVersionRelationship → LegalSource version liée | Une version → 0..N arêtes sortantes et 0..N entrantes; chaque arête relie exactement deux versions, avec sens et type contrôlé. | Deux FKs vers legal_source.id, ON DELETE RESTRICT; interdire auto-lien et doublon, rattacher une décision d'effet juridique portant sur les versions/hash concernés; validation applicative des cycles/contradictions et approbation juridique des effets. **Écart de correspondance à trancher :** le contrat v1 désigne le texte lié par une chaîne `related_source_identifier` sans version (`legal-document-metadata-v1.ts` l. 116–120; `models.py` l. 133–138), alors que l'arête proposée relie deux lignes-version par FK. La règle de résolution identifiant → version précise fait partie de D-01/D-02. | Entité/table absente; proposée par AI.3E 66/68. |
| LegalSourceChunk → LegalChunkEmbedding | Un chunk → 0..N embeddings (configurations ou générations); chaque embedding → exactement 1 chunk. | FK chunk_id existe avec ON DELETE RESTRICT. La fraîcheur exige checksum exact du texte et concordance du parent source/hash/version. Option AI.3E : stocker sourceSha256/version sur l'embedding ou prouver ces valeurs par jointure stricte au parent; choix à approuver. | FK et champs de configuration/checksum implémentés; liaison source/hash/version et décision de fraîcheur absentes. |

Les décisions de provenance, d'applicabilité, d'extraction/OCR, de segmentation, d'effet des relations, de chunk et d'éligibilité sont des types d'événements proposés dans legal_source_review_decision; aucun statut ne doit être écrit dans une autorité séparée ou mutable sans décision approuvée. Une révocation ou correction est un nouvel événement qui référence la décision précédente, pas une mise à jour de celle-ci. Toute modification de bytes, version, chunk ou configuration invalidant un embedding exige une nouvelle revue/reconstruction; aucune approbation ne se transfère automatiquement.

## 3.3 Métadonnées documentaires attendues

Les informations suivantes doivent être examinées pour intégration au contrat de persistance :

- Identifiant stable de la source.
- Identifiant de version.
- Hash SHA-256.
- Version du contrat de métadonnées.
- Autorité ou organisme émetteur.
- Référence officielle de publication.
- URL ou référence de provenance.
- Type de document juridique.
- Juridiction.
- Date de publication.
- Date d'entrée en vigueur, lorsqu'elle est établie.
- Date de fin d'applicabilité, lorsqu'elle est établie.
- Statut juridique vérifié.
- État de vérification de la provenance.
- État d'extraction.
- État OCR.
- État de segmentation.
- État de revue humaine.
- Références aux preuves documentaires.

Les noms définitifs des champs, leurs types, leurs contraintes et leurs relations doivent être validés dans la spécification TypeORM et les migrations correspondantes.

# 4. Gouvernance des décisions juridiques

## 4.1 Principe d'historique append-only

Les décisions juridiques doivent être conservées sous forme d'événements historiques.

Une décision existante ne doit pas être modifiée silencieusement pour représenter une nouvelle décision.

Une révocation ou une décision corrective doit créer un nouvel événement relié à la décision précédente.

## 4.2 Informations attendues pour une décision

Chaque événement devrait identifier :

- Le sujet concerné : source ou chunk.
- Le hash exact du document concerné.
- La version du contrat de métadonnées.
- Le type de décision.
- Le résultat de la décision.
- Le numéro de révision.
- Le principal authentifié ayant effectué l'action.
- La date et l'heure.
- Les références aux preuves.
- La justification.
- La décision antérieure concernée, si applicable.

L'ordre des décisions doit être établi à partir d'une révision monotone et non uniquement à partir des timestamps.

## 4.3 Vocabulaire des décisions à approuver

La version 1.0 mélangeait des **états** et des **événements**. La révision 1.1 les sépare et les aligne sur les énumérations réellement présentes dans le contrat v1 (`backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`, l. 4–17, 36–43 et 179; équivalents Python dans `ai-engine/app/legal_metadata/models.py`).

**A. Énumérations existantes du contrat v1 (implémentées, en mémoire seulement)**

| Champ du contrat | Valeurs existantes | Remarque |
|---|---|---|
| `ReviewDecisionV1.status` (`REVIEW_STATUSES`) | `pending`, `approved`, `rejected` | Utilisé pour applicabilité, extraction, OCR, chunk et effet juridique des relations. |
| `EligibilityDecisionV1.decision` (TS l. 38) | `pending`, `eligible`, `rejected` | La règle « `rag_eligible = true` si et seulement si `decision = eligible` » n'est imposée qu'en Python (`models.py` l. 243). Le TypeScript exige seulement les deux conditions à la fois dans `isRagEligibleMetadataV1` (l. 104). |
| `extraction.extraction_status` (`EXTRACTION_STATUSES`, TS l. 9) | `not_started`, `pending`, `completed`, `failed` | Porte V1-EXT. |
| `extraction.ocr_status` (`OCR_STATUSES`, TS l. 10) | `not_required`, `pending`, `completed`, `failed` | Porte V1-EXT. |
| `extraction.segmentation_status` (`SEGMENTATION_STATUSES`, TS l. 11) | `not_started`, `pending`, `completed`, `failed` | Porte V1-EXT. |
| `ChunkProvenanceV1.extraction_method` (TS l. 179; Py `ExtractionMethod` l. 87–92) | `native_text`, `ocr`, `manual_transcription`, `mixed`, `unknown` | Porte V1-CHUNK. |
| `provenance.verification_status` (`SOURCE_VERIFICATION_STATUSES`) | `pending`, `verified`, `rejected` | Distinct du champ historique `legal_source.verificationStatus`. |
| `applicability.legal_status` (`LEGAL_STATUSES`) | `pending_legal_review`, `in_force`, `not_yet_effective`, `repealed`, `superseded`, `unknown`, `rejected` | `superseded` est ici un **statut juridique du texte**, pas un événement de décision. |
| `applicability.consolidation_status` | `separate_act`, `in_progress`, `reviewed_consolidation`, `rejected` | — |
| `DocumentRelationshipV1.relationship` | `amends`, `amended_by`, `supersedes`, `superseded_by`, `consolidates`, `consolidated_from` | Relations entre textes, chacune avec sa propre `legal_effect_review`. |

**B. Extensions proposées (non implémentées, à approuver séparément)**

- **État proposé :** `on_hold` — absent du contrat v1; son ajout exige une nouvelle version de contrat ou une règle de correspondance explicite.
- **Événements proposés :** `revocation` (nouvel événement append-only qui référence la décision révoquée et rend le sujet non admissible) et `supersession` d'une **décision** (une décision plus récente remplace la précédente pour le même sujet/hash). Ces événements ne sont pas des valeurs de `status` du contrat actuel.
- **Collision de termes à lever :** `superseded` désigne déjà un statut juridique de texte et une relation `superseded_by`. Le vocabulaire des événements de décision ne doit pas réutiliser ce terme sans qualification.

**C. Transitions** — aucune transition n'est implémentée ni approuvée. Le responsable juridique doit approuver : les états admissibles par type de décision, les événements autorisés, les transitions (par ex. `pending → approved`, `approved → révoqué`), leurs conséquences sur l'éligibilité, et la règle de sélection de la décision courante (révision monotone, cf. AI.3E 67).

Le vocabulaire définitif, les transitions autorisées et leurs conséquences juridiques doivent être validés par une personne compétente en matière juridique.

Une décision technique d'indexation ne doit jamais être interprétée comme une approbation juridique.

## 4.4 Autorité de décision

Les permissions proposées sont :

- `sources:verify`
- `corpus:review`
- `legal:approve`
- `legal:revoke`

Ces permissions ne sont pas considérées comme existantes ou accordées à ce stade.

L'existence d'un rôle `legal_expert` ou d'une permission `legal:read` ne prouve pas qu'un utilisateur est habilité à approuver ou révoquer une source.

L'approbation doit être effectuée par un acteur autorisé, authentifié et identifiable.

Les ingénieurs IA, les workers d'embedding, les importateurs, FastAPI et les administrateurs ordinaires ne doivent pas pouvoir créer des décisions juridiques au nom d'un réviseur.

# 5. Règles d'éligibilité RAG

## 5.1 Principe

Une source ne devient admissible au RAG que si toutes les conditions exigées sont vérifiées.

La présence d'un document dans PostgreSQL, d'un embedding dans pgvector ou d'un résultat dans FastAPI ne prouve pas son admissibilité juridique.

## 5.2 Traçabilité des contrôles v1

Cette matrice distingue la validation du contrat en mémoire de sa persistance. « Contrat exécuté » ne signifie ni donnée juridiquement approuvée ni vérification DB-backed. Les références AI.3B/AI.3D et aux lignes de code sont des artefacts de conception/implémentation; les éléments explicitement absents demeurent à créer après approbations.

| ID | Contrôle et métadonnées requises | Contrat / rapport source | Implémentation existante (référence exacte) | État de vérification et preuve manquante | Approbation requise |
|---|---|---|---|---|---|
| V1-PROV | Provenance : source_identifier, official_source_url, issuing_institution, original_filename, acquisition_date, verification_status, reviewer/date, références de preuve. | AI.3B 44, 45, 49–50; `models.py` SourceProvenanceV1. | Python Pydantic et miroir NestJS valident les formes et gates du contrat; le service AI.3D exige une provenance vérifiée. | Contrat/code présent; aucune source v1 ni décision/provenance persistée. Il manque les pièces officielles et la revue humaine propres à chaque source. | Validation juridique/provenance par source; approbation technique du mapping persistant. |
| V1-HASH | Identité/intégrité : SHA-256 lowercase du fichier exact, lié à source_identifier et document_version; hash du sujet pour les revues. | AI.3B 44, 46; AI.3E 66–67; AI.3D 61. | Validateurs de contrat contrôlent le format; AI.3D compare le hash candidat au snapshot lookup et au chunk. | Validations synthétiques seulement; `legal_source` ne persiste pas le hash source et aucun adaptateur ne fournit de hash DB. Le hash identifie les octets, pas leur authenticité. | Ingénierie pour colonnes/contraintes; revue humaine d'authenticité et de provenance. |
| V1-LEGAL | Applicabilité : jurisdiction HT, document_type, publication/effective/repeal dates, legal_status, consolidation_status, relations amendment/supersession et leur legal_effect_review. | AI.3B 44, 45, 49; AI.3D 61; AI.3E 66, 70. | Modèle Python vérifie statuts, consolidation et revues relationnelles; le revalidator compare dates/statut et les revues présentes dans le snapshot. | Règles en code/contrat et fixtures seulement; dates legacy existent mais `inForce` n'est pas équivalent. Pas d'avis légal ou de décisions persistées pour le corpus. | Approbation juridique de la sémantique et de chaque source/ relation; technique pour persistance. |
| V1-DEC | Décision : revue de provenance/applicabilité/qualité/chunk/éligibilité; statuts selon sous-type; reviewer et timestamp pour décisions terminées; séparation décision eligible et revue approved. | AI.3B 44; AI.3E 67; AI.3F 75, 77. | Contrat Pydantic/TypeScript et revalidator vérifient les snapshots synthétiques et heures de revue. Aucun endpoint d'approbation n'existe selon 72/75. | États validés en mémoire, aucune table/route/service de décision. Vocabulaire et transitions doivent être décidés. | Juridique pour sens/transition; sécurité et technique pour autorité et service. |
| V1-REV | Ordre/historique : revision monotone par sujet et type de décision, décision antérieure référencée en cas de révocation/correction; timestamp conservé comme donnée d'audit, pas comme ordre seul. | AI.3E 67; AI.3F 75, 77. Ce champ est une exigence de persistance, pas un champ du contrat metadata v1 actuel. | Aucun allocateur, verrou transactionnel ou champ de révision dans les entités/migrations ou le contrat v1. | Conception seulement; aucune transaction concurrente ou preuve de monotonie. | Ingénierie/DB pour modèle et concurrence; juridique/sécurité pour révocation et audit. |
| V1-EVID | Preuves : kind, référence non vide, subject_sha256; reviewer/time pour revue terminée; preuve hash-bound pour les décisions de provenance, droit, extraction/OCR, relation, chunk et éligibilité. | AI.3B 44–46; `models.py` EvidenceReference/ReviewDecision/LegalDocumentMetadataV1; AI.3E 66–67. | Les modèles valident présence et correspondance de hashes dans les fixtures; AI.3D revalidator exige états/revues valides du snapshot. | Aucune table ni ligne de preuve; la validation des références ne certifie pas leur authenticité ni leur suffisance. | Juridique sur suffisance et provenance; sécurité/données sur identité, accès et rétention; technique pour FK/intégrité. |
| V1-EXT | Extraction/OCR/segmentation : extraction completed; OCR not_required ou completed et, si OCR completed, revue approved; extraction review approved; segmentation completed; language/page_count et chunk review. | AI.3B 44–46; Python `models.py` ExtractionQualityV1; AI.3D 61. | Contrat Python et NestJS vérifient gates; AI.3D revalidator vérifie les revues de snapshot, dont OCR si nécessaire. | Contrat/fixtures seulement; aucun statut ni résultat qualité n'est persisté dans les entités/migrations et aucun artefact de qualité n'a été revu pour approuver ces champs. | Technique/qualité pour workflow; approbation humaine des résultats requis pour toute source. |
| V1-CHUNK | Provenance du passage : chunk_id/document_id, source_identifier, source_sha256, document_version, article_reference, page_start/end, language, extraction_method, text_sha256 et revue du chunk avec preuve. | AI.3B 46; `models.py` ChunkProvenanceV1; AI.3E 66; AI.3D 61. | Revalidator compare IDs, hash/version, contenu SHA-256, page/article/langue et revue avec snapshot injecté. | Table actuelle n'a que source-id, reference, content, chunkIndex, language; pas de hash/pages/méthode/revue. Aucune lookup DB-backed. | Technique pour schéma/importeur; reviewer corpus pour approbation de segmentation/chunk. |
| V1-EMB | Identité/fraîcheur : chunk_id, source hash/version, SHA-256 du texte du chunk, correspondance à l'embedding du chunk courant. | AI.3B 46; AI.3E 65, 66, 70; AI.3D 61. | Fonctions contrat/revalidation comparent ces valeurs dans les fixtures; entity embedding a FK chunk et chunk_checksum. | Le lien source/hash/version n'est pas persisté. `LegalChunkEmbeddingRepository.getByChunk` ne filtre pas par checksum malgré l'unicité qui l'inclut; correction et preuve par tests sont nécessaires après autorisation. | Technique pour stratégie exacte de liaison et adaptation repository; sécurité/données pour conservation/historique. |
| V1-MODEL | Modèle : embedding_model et model_revision concordants entre passage et snapshot; configuration de génération (preprocessingVersion, chunkerVersion, dimension, normalization) traçable pour fraîcheur. | AI.3B 46–47; AI.3E 65, 70; AI.3D 61. | TypeORM persiste modèle/révision/dimension/normalisation/prétraitement/chunker; revalidator compare modèle/révision du passage. | La recherche compare configuration dans repository, mais l'adaptateur d'éligibilité n'existe pas; code `getByChunk` n'inclut pas checksum. Pas de test contre DB ou preuve de configuration courante. | Technique/IA pour identité et invalidation; approbation locale séparée pour tests d'intégration. |
| V1-FAIL | Fail-closed : candidate inconnu, parent/décision/preuve/chunk/embedding manquant, contrat inconnu, divergence de hash/date/statut ou erreur de lookup rejette toute la réponse. | AI.3B 47; AI.3D 61, 63–64; AI.3F 76–79. | `retrieval-eligibility.service.ts` valide réponse, exige snapshot de chaque ID, rejette erreurs et mismatch; transport/intégration NestJS ont tests unitaires rapportés en 64. | Mécanique in-memory testée antérieurement; pas d'adaptateur DB, de tests de rôle/RLS ou d'intégration DB-backed. Réussite des tests unitaires ne prouve pas eligibility persistée. | Approbation de conception technique; autorisation d'implémentation/test local isolé distincte. |

Les références d'implémentation décrivent du code local; elles ne constituent pas une preuve d'approbation juridique, de persistance, de droits effectifs, de déploiement ou d'éligibilité de sources réelles. Les rapports AI.3F 76–79 sont des plans; ils ne doivent pas être cités comme exécution de leurs tests.

### 5.2.1 Références exactes du code (révision 1.1)

Chemins relatifs à `backend/src/modules/legal-source/`; numéros de ligne relevés le 30 novembre 2026.

| Contrôle | Fonction / symbole | Emplacement |
|---|---|---|
| V1-PROV, V1-HASH, V1-LEGAL (dont consolidation et relations), V1-EXT, V1-DEC, V1-EVID | `isRagEligibleMetadataV1` : hash 64 hex + `original_filename` + `document_version`; provenance `verified` avec réviseur/date et preuve liée au hash; `legal_status = in_force` + revue d'applicabilité approuvée; consolidation ≠ `in_progress`/`rejected`; chaque `legal_effect_review` de relation approuvée et liée au hash; extraction et segmentation `completed`; OCR `not_required` ou `completed` + revue OCR approuvée; revues d'extraction et de chunk approuvées; `page_count ≥ 1`; décision `eligible` avec `rag_eligible`, réviseur, date et preuve liée au hash | `contracts/legal-document-metadata-v1.ts` l. 88–106 |
| V1-EVID | `isApproved` (statut `approved` + réviseur + date + `hashBound`), `hashBound` (au moins une preuve dont `subject_sha256` = hash source) | `contracts/legal-document-metadata-v1.ts` l. 108–114 |
| V1-CHUNK | `isChunkEligibleMetadataV1` : parent admissible, `source_identifier`/`source_sha256`/`document_version` identiques au parent, revue de chunk approuvée et liée au hash | `contracts/legal-document-metadata-v1.ts` l. 193–208 |
| V1-EMB | `isEmbeddingCurrentMetadataV1` : chunk admissible; `chunk_id`, `source_sha256`, `document_version` concordants; `chunk_sha256 = text_sha256`; modèle et révision non vides | `contracts/legal-document-metadata-v1.ts` l. 210–226 |
| V1-FAIL | `RetrievalEligibilityService.revalidate` : contrat de réponse, lookup, unicité et exhaustivité des snapshots; toute erreur → `BadGatewayException` `ai_engine_untrusted_retrieval` pour **toute** la réponse | `retrieval-eligibility.service.ts` l. 41–75, 155–160 |
| V1-LEGAL, V1-CHUNK, V1-MODEL | `isUsablePassage` : juridiction HT, dates ISO et bornes publication/entrée en vigueur/abrogation vs `asOf`, `legal_status = in_force`, revues approuvées à `asOf`, titre/type/langue/article/page, SHA-256 du contenu = `text_sha256`, modèle/révision du passage = embedding | `retrieval-eligibility.service.ts` l. 78–133 |
| Équivalent Python (non strictement identique) | `LegalDocumentMetadataV1` (classe l. 256; validateur `eligible_document_has_all_approved_gates` l. 265–301), `chunk_is_eligible` (l. 338–346), `embedding_is_current` (l. 349–355) | `ai-engine/app/legal_metadata/models.py` |

Le comportement Python n'est équivalent au TypeScript que pour des objets déjà validés par Pydantic. `chunk_is_eligible` se fie à `parent.eligibility.rag_eligible` au lieu de recalculer toutes les portes du parent, et `embedding_is_current` ne revérifie ni l'admissibilité du chunk ni la présence du modèle et de la révision. Les fonctions TypeScript recalculent ces portes (l. 198 et 215).

**Limites vérifiées :**

- `EmbeddingProvenanceV1` ne contient ni `preprocessing_version` ni `chunker_version`; le revalidator ne compare que modèle et révision. La configuration complète persistée dans `legal_chunk_embeddings` n'entre donc pas encore dans le contrôle de fraîcheur — décision requise (V1-MODEL).
- `RetrievalEligibilityLookup` (`retrieval-eligibility.service.ts` l. 30–32) n'a **aucune implémentation** dans le dépôt. `RetrievalEligibilityService` n'est enregistré dans aucun module NestJS, et `RetrievalIntegrationService` (`backend/src/modules/public-api/ai-engine/retrieval-integration.service.ts`) n'est pas déclaré dans `PublicApiModule`. La revalidation n'est donc exercée que par les tests unitaires (`retrieval-eligibility.service.spec.ts`, `retrieval-integration.service.spec.ts`), non ré-exécutés dans cette révision.

## 5.3 Interdictions

Il est interdit de déduire une approbation à partir :

- du titre du document ;
- de son URL ;
- d'un champ historique `inForce` ;
- d'un ancien `verificationStatus` ;
- de l'existence d'un embedding ;
- d'un nombre de documents retournés par FastAPI ;
- d'un champ mutable `ragEligible` utilisé comme unique autorité.

Le moteur de recherche peut proposer des candidats. NestJS doit vérifier leur admissibilité à partir des informations persistées.

# 6. Architecture de revalidation

Le processus cible proposé est :

1. NestJS reçoit la demande de recherche.
2. NestJS valide la requête.
3. NestJS appelle le service privé FastAPI.
4. FastAPI retourne des candidats et leurs références.
5. NestJS vérifie strictement le contrat de réponse.
6. NestJS récupère les métadonnées persistées.
7. Le repository vérifie la source, sa version, ses décisions et ses preuves.
8. Le système vérifie la provenance du chunk et la correspondance de l'embedding.
9. Le service de revalidation AI.3D accepte ou rejette chaque candidat.
10. Seuls les résultats admissibles peuvent être transmis aux étapes suivantes.

Une erreur de base de données, une décision absente, un hash différent ou une version non reconnue doit conduire à un refus.

**Aucune génération de réponse juridique ne doit être activée par la seule réussite de cette intégration.** La validation des réponses, des citations et du corpus constitue une étape distincte.

# 7. Sécurité, rôles et accès aux données

## 7.1 Matrice de permissions proposée

| Acteur | Lecture | Écriture documentaire | Décisions juridiques |
|---|---|---|---|
| Frontend | Via NestJS | Non | Non |
| NestJS | Accès contrôlé | Selon permission | Selon permission dédiée |
| Réviseur juridique | Via NestJS | Selon responsabilité | Selon autorisation |
| Importer | Accès limité | Versions et chunks | Non |
| Embedding worker | Données strictement nécessaires | Embeddings | Non |
| FastAPI | Projection limitée en lecture | Non | Non |
| Administrateur ordinaire | Selon RBAC | Selon autorisation | Non par défaut |

La matrice finale doit être confrontée aux rôles réels et aux permissions effectives de l'environnement.

**Statut de cette matrice : normative et proposée, non observée.** Les migrations `1794871317453-KnowledgeBaseModel.ts`, `1794878000000-EnforceBackendOnlyDataAccess.ts` et `1794879000000-LegalChunkEmbeddings.ts` activent RLS et révoquent les droits de `PUBLIC`, `anon` et `authenticated` sur les tables juridiques, sans politique. Cela ne prouve pas les privilèges effectifs : selon AI.3E `69_RLS_SECURITY_REVIEW.md`, l'identité TypeORM `postgres` est `BYPASSRLS`, et aucun rôle de moindre privilège pour NestJS, FastAPI, l'importeur ou le worker d'embedding n'a été créé ni vérifié. Aucun grant de cette matrice n'a été testé.

## 7.2 Exigences de sécurité

- Utiliser le principe du moindre privilège.
- Vérifier les permissions effectives, pas uniquement les définitions théoriques.
- Protéger les décisions et preuves contre UPDATE et DELETE ordinaires.
- Utiliser des transactions pour les opérations sensibles.
- Empêcher les révisions concurrentes incohérentes.
- Utiliser des clés étrangères et contraintes adaptées.
- Conserver les références d'identité durables, sans enregistrer les tokens ou l'intégralité des claims.
- Exiger les mécanismes d'authentification renforcée prévus pour les actions sensibles.
- Auditer toute procédure exceptionnelle de type break-glass.
- Maintenir `synchronize: false`.

FastAPI ne doit disposer d'aucune permission DML sur les tables de décisions et de preuves.

## 7.3 RLS et tests de permissions

Les tests devront être exécutés avec des rôles locaux distincts et des identifiants séparés.

Les tests doivent vérifier :

- Les permissions effectives.
- L'activation et le mode de fonctionnement des politiques RLS.
- Les refus de lecture et d'écriture non autorisés.
- L'absence de droits UPDATE et DELETE sur les décisions.
- Les permissions limitées du worker d'embedding.
- L'accès en lecture seule de FastAPI.
- La séparation entre autorité juridique et administration technique.

Un test réalisé avec le superuser PostgreSQL ne constitue pas une preuve suffisante du respect du moindre privilège.

Les résultats locaux ne doivent pas être présentés comme une validation des mécanismes propres à Supabase en production.

# 8. Plan de validation technique après approbation

Aucun test de cette section n'est autorisé par le présent document tant que les approbations correspondantes ne sont pas obtenues.

## 8.1 Étape 1 — Validation des entités

- Vérifier les métadonnées TypeORM.
- Vérifier les relations.
- Vérifier les contraintes.
- Vérifier la cohérence entre les entités et les migrations.
- Vérifier les instructions de migration sans connexion à une base de données.

## 8.2 Étape 2 — Nouvelle base locale isolée

Créer une nouvelle instance PostgreSQL/pgvector jetable.

Conditions :

- Ne pas utiliser la base AI.2B.5.
- Ne pas réutiliser la cible de restauration AI.2B.7B.
- Ne pas utiliser Supabase distant.
- Ne pas utiliser de données personnelles ou de secrets réels.
- Utiliser uniquement des fixtures synthétiques.
- Désactiver toute sortie réseau non nécessaire.

## 8.3 Étape 3 — Tests de persistance

Tester :

- L'immutabilité des versions.
- L'historique append-only.
- L'intégrité des preuves.
- Les contraintes de hash.
- Les clés étrangères.
- Les transactions.
- Les rollbacks.
- Les allocations de révision concurrentes.
- Les transitions de décision autorisées.

## 8.4 Étape 4 — Tests de permissions

Tester avec des rôles distincts :

- FastAPI en lecture seule.
- NestJS avec ses permissions minimales.
- Réviseur avec autorisation spécifique.
- Worker d'embedding.
- Importer documentaire.
- Utilisateur sans permission.

## 8.5 Étape 5 — Tests de revalidation

Tester les scénarios suivants :

- Source approuvée et valide.
- Source sans décision.
- Source rejetée.
- Source révoquée.
- Source avec hash différent.
- Source avec version obsolète.
- Chunk sans provenance.
- Embedding lié à une autre version.
- Modèle d'embedding différent.
- Métadonnées contradictoires.
- Base de données indisponible.

Les résultats non vérifiables doivent être refusés.

## 8.6 Étape 6 — Intégration

Exécuter progressivement :

1. NestJS avec FastAPI simulé.
2. Repository TypeORM avec PostgreSQL local.
3. Service de revalidation avec données persistées.
4. Intégration complète NestJS → FastAPI → PostgreSQL → revalidation.
5. Répétition d'intégration isolée sans route publique ni génération juridique.

La réussite des tests ne constitue pas une approbation juridique du corpus.

# 9. Sauvegarde et restauration — AI.2B.7B

Ce sujet est une condition de préparation opérationnelle avant AI.3G.

## 9.1 État connu

- L'archive a passé les contrôles SHA-256 rapportés.
- La restauration a échoué sur `supabase_vault`.
- La transaction de restauration a été annulée.
- Une restauration complète n'a pas été démontrée.
- Les fichiers d'archive et la cible de répétition doivent être conservés.
- Selon `ai-engine/docs/implementation/AI_2B/36_BACKUP_DEPENDENCY_ANALYSIS.md` (AI.2B.7C), l'échec résulte d'une incompatibilité de capacité de la cible (extension `supabase_vault` 0.3.2 absente de l'image PostgreSQL 17.12 générique), non d'une corruption d'archive.
- L'en-tête de l'archive annonce 607 entrées TOC alors que le listing en contenait 600 numérotées; cet écart reste **non résolu** (rapport 36).
- Aucune ligne Vault n'a été inspectée. Une archive logique ne garantit ni la restauration du plan de contrôle Supabase ni celle des clés de chiffrement Vault; des secrets chiffrés restaurés sans leur clé seraient inexploitables.
- Au moment de l'export, la base source ne contenait aucune table métier JuriPredict : `public` ne contenait que `migrations`, vide (`AI_2B/34_BACKUP_EXPORT_REPORT.md` l. 29; constat initial du préflight `33_REMOTE_SCHEMA_PREFLIGHT.md`, repris par le rapport 36 l. 11 et 20).

## 9.2 Décisions nécessaires

Les responsables opérationnels doivent déterminer :

1. Si la récupération complète des composants gérés par Supabase est obligatoire.
2. Si les données et dépendances Vault doivent être restaurées dans le cadre de l'objectif de récupération.
3. Quelle stratégie compatible peut être utilisée pour une répétition isolée.
4. Quels éléments ne sont pas couverts par l'archive actuelle.
5. Quels critères permettent de déclarer la restauration réussie.

Une alternative à périmètre limité doit être explicitement documentée et approuvée.

Il est interdit de supprimer des entrées Vault du TOC ou de modifier l'archive pour faire apparaître une restauration partielle comme une restauration complète.

## 9.3 Autorité de validation

La validation de cette section relève des responsables opérationnels et sécurité désignés.

L'approbation du schéma AI.3F ne remplace pas cette validation.

# 10. Décisions soumises à approbation

Les décisions suivantes doivent être examinées séparément.

| ID | Décision | Responsable attendu | État |
|---|---|---|---|
| D-01 | Approbation du modèle de versions documentaires | Responsable technique | En attente |
| D-02 | Approbation des entités et relations TypeORM | Responsable technique | En attente |
| D-03 | Approbation du modèle append-only | Responsable technique / sécurité | En attente |
| D-04 | Approbation du vocabulaire juridique et des transitions | Responsable juridique | En attente |
| D-05 | Approbation de l'autorité des réviseurs | Responsable juridique / sécurité | En attente |
| D-06 | Approbation des rôles, RLS et permissions | Responsable sécurité | En attente |
| D-07 | Approbation de l'adaptateur de métadonnées | Responsable technique | En attente |
| D-08 | Approbation des règles d'éligibilité RAG | Responsable juridique / IA | En attente |
| D-09 | Autorisation de l'implémentation locale isolée | Autorité technique désignée | En attente |
| D-10 | Approbation de l'objectif de restauration | Responsable opérationnel | En attente |

Une décision doit être considérée comme approuvée uniquement lorsqu'une preuve formelle est enregistrée.

# 11. Registre formel des approbations

Chaque approbation doit être enregistrée individuellement.

## 11.1 Fiche d'approbation technique

- Nom de l'approbateur :
- Fonction :
- Organisation :
- Révision examinée :
- Décision : APPROVED / REJECTED / NEEDS_REVISION
- Date :
- Périmètre :
- Réserves :
- Références des preuves :
- Signature ou validation traçable :

## 11.2 Fiche d'approbation juridique

- Nom du responsable juridique :
- Fonction :
- Autorité ou compétence :
- Révision examinée :
- Vocabulaire des décisions validé :
- Règles d'approbation et révocation validées :
- Conditions d'applicabilité validées :
- Décision :
- Date :
- Réserves :
- Références des preuves :
- Signature ou validation traçable :

## 11.3 Fiche d'approbation sécurité

- Nom du responsable sécurité :
- Fonction :
- Révision examinée :
- Matrice de permissions validée :
- Règles RLS validées :
- Protection append-only validée :
- Gestion des identités validée :
- Isolation FastAPI validée :
- Décision :
- Date :
- Réserves :
- Références des preuves :
- Signature ou validation traçable :

## 11.4 Autorisation d'implémentation locale

Cette autorisation est distincte des approbations de conception.

- Autorité :
- Révision exacte autorisée :
- Base locale isolée autorisée :
- Périmètre des changements :
- Tests autorisés :
- Dépendances autorisées :
- Restrictions réseau :
- Données autorisées :
- Durée de validité :
- Date :
- Décision :
- Signature ou validation traçable :

**Cette autorisation ne couvre pas :**
- Les migrations Supabase distantes.
- Les modifications de production.
- Les modifications de données réelles.
- L'activation des routes publiques.
- La génération de réponses juridiques.
- La déclaration d'une source comme juridiquement approuvée.

# 12. Conditions de levée du blocage AI.3F

Le statut pourra passer de `AI_3F_BLOCKED_APPROVAL` à `AI_3F_APPROVED_FOR_LOCAL_IMPLEMENTATION` uniquement lorsque :

- [ ] Une révision exacte du schéma est identifiée.
- [ ] L'approbation technique est enregistrée.
- [ ] L'approbation juridique est enregistrée.
- [ ] L'approbation sécurité est enregistrée.
- [ ] Les décisions ouvertes sont résolues ou explicitement acceptées avec réserves.
- [ ] L'autorisation d'implémentation locale isolée est accordée.
- [ ] Les restrictions de périmètre sont documentées.

Après implémentation, un nouveau rapport de tests devra établir les résultats réels.

Le statut ne pourra devenir `AI_3F_ACCEPTED` qu'après démonstration des critères d'acceptation correspondants.

# 13. Conditions avant AI.3G

AI.3G ne doit pas commencer avant :

- La validation des résultats de persistance.
- La validation des décisions append-only.
- La validation des permissions et de la revalidation DB-backed.
- La production d'un rapport d'intégration complet.
- La résolution formelle de la stratégie de récupération AI.2B.7B.
- La revue des preuves de restauration selon l'objectif approuvé.

Aucune source ne doit être déclarée admissible au RAG simplement parce que les tests techniques sont réussis.

# 14. Registre des preuves

Les documents suivants constituent les références de travail à conserver :

Chemins relatifs à `ai-engine/docs/implementation/`, confirmés présents dans le dépôt le 30 novembre 2026.

La troisième colonne cite la **ligne de statut** du document lorsqu'elle existe (entre guillemets ou en code). Sinon, elle l'indique comme « pas de ligne de statut » et donne une description entre crochets, qui n'est pas une citation.

| Référence | Document | Ligne de statut du document |
|---|---|---|
| AI.2B-34 | `AI_2B/34_BACKUP_EXPORT_REPORT.md` (AI.2B.7A) | « Final status: `EXPORT_COMPLETED` » |
| AI.2B-34bis | `AI_2B/34_BACKUP_RECOVERY_ASSESSMENT.md` (AI.2B.7) — numéro 34 en double dans le dépôt | « Status: `REVIEW_REQUIRED` » |
| AI.2B-35 | `AI_2B/35_BACKUP_RESTORATION_REHEARSAL.md` (AI.2B.7B) | « Final status: `BLOCKED` » [échec sur `supabase_vault`] |
| AI.2B-36 | `AI_2B/36_BACKUP_DEPENDENCY_ANALYSIS.md` (AI.2B.7C) | « Final status: `DEPENDENCY_UNDERSTOOD` » [écart TOC 607/600 non résolu] |
| AI.3B-44 à 50 | `AI_3B/44_LEGAL_METADATA_SPECIFICATION.md` … `50_AI_3B_ACCEPTANCE_REPORT.md` | 50 : « Status: PARTIAL » |
| AI.3C-51 à 57 | `AI_3C/51_CONTRACT_COMPATIBILITY_AUDIT.md` … `57_AI_3C_ACCEPTANCE_REPORT.md` | 57 : « Status: `AI_3C_PARTIAL` » |
| AI.3D-61 | `AI_3D/61_ELIGIBILITY_REVALIDATION_SPECIFICATION.md` | Pas de ligne de statut [spécification] |
| AI.3D-63 | `AI_3D/63_LOCAL_INTEGRATION_TEST_REPORT.md` | Pas de ligne de statut [tests locaux rapportés] |
| AI.3D-64 | `AI_3D/64_AI_3D_ACCEPTANCE_REPORT.md` | « Status: `AI_3D_PARTIAL` » |
| AI.3E-65 | `AI_3E/65_EXISTING_SCHEMA_INVENTORY.md` | « Read-only source inventory » |
| AI.3E-66 | `AI_3E/66_V1_METADATA_PERSISTENCE_MODEL.md` | « Recommendation: additive, version-per-source-row model; design only » |
| AI.3E-67, 68, 70 | `67_ELIGIBILITY_DECISION_AUDIT_MODEL.md`, `68_TYPEORM_COMPATIBILITY_REVIEW.md`, `70_REVALIDATION_PERSISTENCE_MAPPING.md` | Pas de ligne de statut [documents de conception] |
| AI.3E-69 | `AI_3E/69_RLS_SECURITY_REVIEW.md` | Pas de ligne de statut [revue des sources RLS/grants] |
| AI.3E-71 | `AI_3E/71_HUMAN_SCHEMA_APPROVAL_CHECKLIST.md` | « Approval status: pending » |
| AI.3E-72 | `AI_3E/72_AI_3E_ACCEPTANCE_REPORT.md` | « Status: `AI_3E_PARTIAL` » |
| AI.3F-73 | `AI_3F/73_SCHEMA_APPROVAL_GATE.md` | « Decision: `AI_3F_BLOCKED_APPROVAL` » [décision de gate, pas un plan] |
| AI.3F-74 à 79 | `AI_3F/74_TYPEORM_PERSISTENCE_IMPLEMENTATION.md` … `79_LOCAL_INTEGRATION_TEST_REPORT.md` | [Plans et conceptions de tests; 79 : « No AI.3F tests were executed »] |
| AI.3F-80 | `AI_3F/80_AI_3F_ACCEPTANCE_REPORT.md` | « Status: `AI_3F_BLOCKED_APPROVAL` » |
| AI.3F-82 | `AI_3F/82_AI_3F_DOSSIER_CONSISTENCY_AUDIT.md` | « Verdict : `READY_WITH_RESERVATIONS` » (audit de la version 1.0) |
| AI.3F-83 | `AI_3F/83_AI_3F_DOSSIER_REVISION_REPORT.md` | Rapport de révision 1.0 → 1.1 (voir son erratum) |
| AI.3F-84 | `AI_3F/84_AI_3F_DOSSIER_V1_1_INDEPENDENT_AUDIT.md` | §1 Verdict : « `READY_WITH_RESERVATIONS` » (audit de la version 1.1; corrections intégrées en 1.2) |

Code source cité : `backend/src/modules/legal-source/entities/*.ts`, `contracts/legal-document-metadata-v1.ts`, `retrieval-eligibility.service.ts`, `import/legal-source-import.service.ts`, `repository/legal-chunk-embedding.repository.ts`; `backend/src/migrations/1794871317453`, `1794873886182`, `1794875000000`, `1794878000000`, `1794879000000`; `ai-engine/app/legal_metadata/models.py`, `lifecycle.py`.

# 15. Déclaration finale

Le présent dossier constitue une proposition formelle de gouvernance et de décision.

Il ne certifie pas :

- L'approbation du schéma.
- La conformité juridique d'une source.
- La réussite d'une restauration complète.
- La conformité des permissions dans un environnement distant.
- Le fonctionnement de la revalidation persistée.
- L'admissibilité d'un document au RAG.

Le statut initial demeure :

**`AI_3F_BLOCKED_APPROVAL`**

La réouverture de la phase est conditionnée par des décisions humaines explicites, traçables et associées à une révision précise.

# 16. Historique des révisions

| Version | Date | Nature | Effet sur les approbations |
|---|---|---|---|
| 1.0 | 30 novembre 2026 | Dossier initial, audité par 82 (`READY_WITH_RESERVATIONS`). | Aucun. |
| 1.1 | 30 novembre 2026 | Révision documentaire (rapport 83). Ajouts attestés par 83 : faits de schéma vérifiés (sous-section de 3.2), vocabulaire états/événements aligné sur le contrat v1 (4.3), références exactes au code (5.2.1), statut proposé de la matrice de permissions (7.1), précisions de récupération (9.1), registre de preuves avec chemins exacts (14). **Base v1.0 non reconstructible :** l'audit 82 décrit une v1.0 dont la §3.2 listait `legal_source_version`, `legal_chunk` et `legal_embedding` comme entités et dont la §5.2 était une liste synthétique. Le texte trouvé au début de la révision 1.1 contenait déjà la table d'entités réécrite, la sous-section « Choix de version documentaire », la table des relations et la matrice §5.2 complète. Aucune copie de la v1.0 ni historique de versions n'existait alors. On ne peut donc pas établir si ces parties ont été modifiées entre l'audit 82 et la révision 1.1, ni par qui. Elles doivent être considérées comme **révisées depuis la v1.0 auditée par 82**, et elles ont été revérifiées par l'audit 84. | Aucun. |
| 1.2 | 30 novembre 2026 | Corrections documentaires de l'audit indépendant 84, après revérification des numéros de ligne contre le code. F-01 : identifiant de proposition aligné (§3). F-02 : historique ci-dessus corrigé. F-03 : statuts du registre cités tels quels (§14). F-04 : plages de lignes corrigées (§3.2, §4.3, §5.2.1). F-05 : casse de la contrainte d'unicité. F-06 : énumérations d'extraction, OCR, segmentation et `extraction_method` ajoutées; lieu d'application de la règle `rag_eligible` ⇔ `eligible` précisé. F-07 : équivalence Python qualifiée. F-08 : écart `related_source_identifier` → version rattaché à D-01/D-02. F-09 : interaction importeur / FK RESTRICT documentée. F-10 : attribution du constat « aucune table métier » corrigée (§9.1). F-11 : objectif 6 reformulé (§1). Aucune modification du modèle proposé, des décisions D-01 à D-10 ni des fiches d'approbation. Depuis la v1.2, l'historique est aussi tracé par Git. | Aucun. Toute approbation doit citer la version 1.2, le commit Git et l'empreinte SHA-256 du fichier; elle ne s'applique pas automatiquement à une version ultérieure. |

---

**Fin du document — JP-AI3F-GOV-001**
