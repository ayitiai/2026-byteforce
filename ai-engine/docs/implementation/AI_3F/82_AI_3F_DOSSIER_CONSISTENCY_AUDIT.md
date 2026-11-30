# AI.3F — Audit de cohérence du dossier formel 81

**Verdict : `READY_WITH_RESERVATIONS`**  
**Statut de phase : `AI_3F_BLOCKED_APPROVAL` — inchangé**  
**Périmètre :** audit documentaire et lecture seule du dépôt. Aucune base ni aucun endpoint distant n'a été consulté.

## 1. Résumé exécutif

Le dossier 81 reprend correctement le statut bloqué, distingue les décisions de conception des approbations accordées et décrit avec justesse l'échec de restauration AI.2B.7B sur `supabase_vault`. Les rapports AI.3F 73–80 sont présents et leurs conclusions sont globalement cohérentes avec le dossier. Les entités et migrations TypeORM existantes ne contiennent pas le modèle de persistance juridique proposé ; aucun adaptateur TypeORM ne connecte encore le revalidator AI.3D aux données persistées.

Le dossier peut être soumis à une première revue humaine comme **proposition**, avec réserves visibles. Il ne devrait pas servir de base à une signature d'approbation ou à l'implémentation avant correction des écarts de nommage du schéma et ajout de références précises aux preuves. En particulier, il faut aligner la liste d'entités sur les recommandations AI.3E et expliciter le modèle de relations entre versions juridiques et la couverture des contrôles AI.3B/AI.3D.

Aucune approbation technique, juridique, sécurité ou opérationnelle n'a été créée ou inférée. L'autorisation d'implémentation locale demeure absente. Le prérequis de récupération AI.2B.7B avant AI.3G demeure distinct et non résolu.

## 2. Fichiers et artefacts examinés

- `ai-engine/docs/implementation/AI_3F/73_SCHEMA_APPROVAL_GATE.md` à `80_AI_3F_ACCEPTANCE_REPORT.md` (huit rapports).
- `ai-engine/docs/implementation/AI_3E/65_EXISTING_SCHEMA_INVENTORY.md` à `72_AI_3E_ACCEPTANCE_REPORT.md` (revue AI.3E et checklist).
- `ai-engine/docs/implementation/AI_3D/58_ARCHITECTURE_INTEGRATION_MAP.md` à `64_AI_3D_ACCEPTANCE_REPORT.md`.
- `ai-engine/docs/implementation/AI_3B/44_LEGAL_METADATA_SPECIFICATION.md` à `50_AI_3B_ACCEPTANCE_REPORT.md`.
- `ai-engine/docs/implementation/AI_2B/34_BACKUP_EXPORT_REPORT.md`, `35_BACKUP_RESTORATION_REHEARSAL.md`, `36_BACKUP_DEPENDENCY_ANALYSIS.md`.
- Entités : `backend/src/modules/legal-source/entities/legal-source.entity.ts`, `legal-source-chunk.entity.ts`, `legal-chunk-embedding.entity.ts`.
- Migrations TypeORM dans `backend/src/migrations/`, notamment `1794871317453-KnowledgeBaseModel.ts`, `1794875000000-LegalSourceVerificationMetadata.ts`, `1794878000000-EnforceBackendOnlyDataAccess.ts`, `1794879000000-LegalChunkEmbeddings.ts`.
- Contrats et code : `backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`, `retrieval-eligibility.service.ts`, `legal-source-import.service.ts`; `ai-engine/app/legal_metadata/models.py` et `lifecycle.py`.
- Dossier audité : `ai-engine/docs/implementation/AI_3F/81_AI_3F_FORMAL_APPROVAL_DOSSIER.md`.

Les rapports documentent des vérifications antérieures ; cet audit n'a pas répété leurs tests ni leurs opérations. Les migrations ont été examinées comme fichiers source, sans exécution.

## 3. Matrice de cohérence documentaire

| Élément | État constaté | Correspondance avec 81 |
|---|---|---|
| AI.3F 73–80 | Les huit fichiers existent. Les rapports 73–78 décrivent le blocage et les plans; 79 dit qu'aucun test AI.3F n'a été exécuté; 80 maintient `AI_3F_BLOCKED_APPROVAL`. | Conforme sur le statut et les travaux non réalisés. Le registre de preuves de 81 les énumère tous. |
| AI.3E 65–72 | Les documents existent; le modèle est une recommandation, la checklist 71 est en attente et 72 est `AI_3E_PARTIAL`. | Conforme au fait qu'aucune approbation n'a été obtenue. La référence générique « AI.3E — Revue du schéma » devrait pointer explicitement vers les fichiers 65–72. |
| AI.3D 58–64 | Transport NestJS et revalidation en mémoire implémentés et testés selon 64; aucune persistance autoritative ni validation réseau déployée. | Conforme dans son intention; la référence « rapport d'intégration » est imprécise et doit citer 63 et 64. |
| AI.3B 44–50 / AI.3C 51–57 | Contrat v1 et diagnostics d'intégration décrits dans ces séries. | Le registre de preuves omet AI.3B et AI.3C. Ajouter les références pour retracer les règles de métadonnées et de contrat reprises par 81. |
| AI.2B.7B/7C | Checksums d'archive rapportés comme valides; restauration schéma interrompue sur `supabase_vault` non disponible; transaction annulée; restauration complète non démontrée. | Conforme. Le registre cite 34–36; 81 rappelle séparément que la cible de répétition et les archives doivent être conservées. |

## 4. Schéma actuel et schéma proposé

| Sujet | Schéma/code existant constaté | Proposition 81 | Évaluation |
|---|---|---|---|
| Source | `LegalSource` / `legal_source` possède titre, type, domaine, juridiction, langue, version nullable (50 caractères), URL, `inForce`, dates et champs historiques de vérification. | Version documentaire immuable, identifiant stable, SHA-256, statut légal/provenance et métadonnées d'extraction. | Proposition cohérente avec AI.3E; ces champs ne sont pas persistés actuellement. Ne pas assimiler `inForce` ou `verificationStatus` à une approbation juridique v1. |
| Identité/version | Les chunks référencent une source existante. AI.3E 66 et 68 recommandent que chaque ligne `legal_source` soit une version et déconseillent une table parallèle 1:1 dupliquant ses champs. | La table 3.2 inclut `legal_source_version` parmi les entités, tout en signalant la décision ouverte. | Écart important à résoudre avant approbation : présenter cette table comme une alternative explicite, pas comme élément du modèle de base. |
| Relations juridiques | Le contrat v1 porte les relations d'amendement et de supersession. AI.3E 66 propose une structure `legal_source_version_relationship`. Aucune entité/migration correspondante n'existe actuellement. | La section 3.2 ne liste pas cette entité, alors que les sections 5–6 impliquent le contrôle des relations juridiques. | Omission à corriger : décider et documenter la persistance des relations d'amendement, supersession et consolidation. |
| Chunks | `LegalSourceChunk` / `legal_source_chunk` a une FK vers la source, référence, contenu, index et langue; la FK source utilise actuellement `ON DELETE CASCADE`. | La table emploie le nom générique `legal_chunk`, avec provenance, hash, revue et pages proposés. | Utiliser les noms réels/visés (`legal_source_chunk`) ou indiquer explicitement leur renommage. La cascade existante doit être traitée dans la revue de migration; l'immutabilité n'est pas une propriété déjà démontrée. |
| Embeddings | `LegalChunkEmbedding` / `legal_chunk_embeddings` contient vecteur, modèle, révision, dimension, normalisation, versions de prétraitement/segmentation et checksum du chunk. | La table est nommée `legal_embedding`; les exigences demandent une liaison exacte au chunk et à la version. | Écart de nommage et de granularité : distinguer table actuelle, modèle proposé et éventuel changement de nom. Le lien source/hash de version n'est pas stocké comme une décision immuable aujourd'hui. |
| Décisions et preuves | Aucune entité TypeORM/migration `legal_source_review_decision`, `legal_source_review_evidence` ou décisions de chunk n'a été trouvée dans l'inventaire AI.3E ni les migrations examinées. | Événements append-only et références de preuve proposés. | Décrit correctement un besoin, mais entièrement non implémenté. Les noms sont une proposition, pas des tables présentes. |
| Import | L'importeur existant met à jour une source identifiée par champs métier et remplace ses chunks dans une transaction. | Nouvelles versions et chunks append-only. | Le dossier doit souligner que l'importeur actuel n'applique pas le modèle proposé; sa refonte est un prérequis, pas un comportement actuel. |

Les rapports AI.3F 74–78 sont des plans et conceptions de tests. Ils ne constituent pas les entités, migrations, adaptateur, tests de base de données ou observations de permissions qu'ils décrivent pour l'avenir.

## 5. Implémentation existante et travaux planifiés

- **Présent :** le contrat de métadonnées v1 existe en Python et son miroir NestJS existe. Le revalidator AI.3D vérifie les snapshots fournis par l'interface `RetrievalEligibilityLookup`, compare les hash/version/contenu/modèle et rejette la réponse si les données sont absentes ou incohérentes.
- **Absent :** l'interface n'a pas d'adaptateur TypeORM raccordé aux tables de décision/preuve; aucune persistance des approbations v1 n'existe. Les migrations actuelles ne matérialisent pas le schéma proposé.
- **Comportement non établi :** l'éligibilité persistée, l'allocation monotone de révision, le verrouillage transactionnel, l'append-only réel, les refus effectifs de droits et l'intégration DB-backed n'ont pas été exécutés/démontrés dans AI.3F.
- **Contrôles v1 à citer explicitement dans 81 :** le modèle vérifie aussi l'état de consolidation et les revues juridiques des relations déclarées d'amendement/supersession, ainsi que l'évidence liée au hash pour chaque revue. La liste 5.2 est synthétique; la compléter ou renvoyer précisément à AI.3B/AI.3D permet d'éviter qu'elle soit prise pour la liste exhaustive.
- **Embedding :** 81 mentionne modèle, révision et configuration. Le modèle TypeORM existant garde aussi `preprocessingVersion`, `chunkerVersion`, dimension, normalisation et checksum. Préciser quels attributs déterminent la fraîcheur afin de concilier le tableau de 81 et AI.3E 65/70.

## 6. Sécurité et gouvernance juridique

Les permissions `sources:verify`, `corpus:review`, `legal:approve` et `legal:revoke` sont explicitement qualifiées de propositions dans 81 et dans AI.3E/75; aucun endpoint juridique d'approbation/révocation n'a été trouvé selon le rapport 75. Le dossier a raison de ne pas considérer un rôle `legal_expert`, une permission de lecture, FastAPI ou un administrateur comme preuve d'autorité juridique.

Les migrations sources appliquent RLS et des révocations pour des rôles clients sur des tables listées, mais AI.3E 65/69 précise que cela ne prouve pas les privilèges effectifs en environnement actif. Les documents antérieurs signalent l'identité TypeORM `postgres` avec `BYPASSRLS` et l'absence de rôle AI Engine de moindre privilège démontré. En conséquence, la matrice de 81 est normative/proposée, pas la description des grants actuellement observés. L'indiquer près de la matrice et lier le constat AI.3E 69 évitera une lecture ambiguë.

L'expression « décisions » dans le vocabulaire 4.3 mélange des états (`pending`, `approved`, `rejected`, `on_hold`) et des événements/relations (`revoked`, `superseded`). Le contrat v1 a aussi ses propres champs et enums (par ex. décision d'éligibilité `pending/eligible/rejected`, statut légal, état de revue). Faire approuver séparément états, événements, transitions et sémantique juridique, en les alignant au contrat, avant de figer le schéma.

## 7. Sauvegarde et préparation de restauration

La section 9 de 81 est cohérente avec 34–36 sur les points démontrés : l'archive a passé les checksums rapportés; la restauration schéma s'est arrêtée sur l'extension `supabase_vault` absente de l'image PostgreSQL générique; la transaction a annulé le travail; une restauration complète n'est pas démontrée. Le rapport 36 explique qu'il s'agit d'une dépendance d'extension et rappelle que l'archive logique ne garantit pas le rétablissement du plan de contrôle Supabase ni des clés Vault.

Le dossier ne prétend pas que des lignes Vault ont été récupérées ou que Vault était vide, ce qui est correct. Avant de finaliser son registre de preuves, ajouter un lien direct à `36_BACKUP_DEPENDENCY_ANALYSIS.md` (AI.2B.7C) et rappeler que le rapport 36 conserve une incertitude sur les entrées TOC (607 annoncées, 600 listées). La stratégie de récupération demeure ouverte et ne doit pas être confondue avec l'approbation du schéma AI.3F.

## 8. Verdict de préparation à l'approbation

**`READY_WITH_RESERVATIONS` pour une revue humaine initiale du document comme proposition.** Les champs d'approbation vierges, le statut `PENDING_HUMAN_APPROVAL` et les décisions D-01 à D-10 en attente sont appropriés à un dossier soumis à discussion. Ce verdict ne signifie pas que le schéma est prêt à signer ou à implémenter.

Les points suivants doivent être clarifiés dans 81 avant toute approbation formelle de schéma :

1. Résoudre `legal_source_version` contre le choix AI.3E « ligne source = version ».
2. Ajouter/traiter l'entité de relations juridiques et aligner les noms proposés des chunks et embeddings aux noms réels/cibles.
3. Lier les conditions d'éligibilité aux contrôles complets du contrat v1, dont consolidation, relations juridiques et preuves hash-bound.
4. Distinguer vocabulaire d'état, événements de révocation/supersession et transitions approuvées.
5. Ajouter les références AI.3B/AI.3C et des liens de fichiers précis aux documents d'approbation et de restauration.
6. Faire confirmer la stratégie de restauration selon un objectif de récupération explicite avant AI.3G, sans modifier l'archive ni la cible retenue.

Les approbations technique, juridique et sécurité restent à recueillir séparément; l'autorisation d'implémentation locale isolée est une décision distincte. Aucun des formulaires vierges ne constitue une preuve signée.

## 9. Corrections prioritaires pour le dossier 81

| Priorité | Correction recommandée | Niveau | Approbation humaine requise ? |
|---|---|---|---|
| P1 | Reformuler `legal_source_version` comme alternative à trancher et non entité de base; ajouter la décision sur `legal_source_version_relationship`. | HIGH | Oui, responsable technique et juridique. |
| P1 | Remplacer/annoter `legal_chunk` et `legal_embedding` par les noms TypeORM existants ou les étiqueter comme noms cibles proposés; documenter la cascade source→chunk actuelle et la stratégie de changement. | HIGH | Oui, responsable technique; sécurité pour suppression/rétention. |
| P1 | Compléter la matrice d'éligibilité ou la référencer au contrat v1 : consolidation, relations juridiques examinées, preuves liées au hash, fraîcheur selon checksum et configuration exacte de l'embedding. | HIGH | Oui, responsables juridique et IA. |
| P2 | Séparer les états de revue/éligibilité des événements `revoked`/`superseded`; définir transitions et signification avant migration. | HIGH | Oui, responsable juridique. |
| P2 | Remplacer les références génériques AI.3E/AI.3D par les fichiers 65–72 et 63–64, et inclure AI.3B/AI.3C dans le registre. | MEDIUM | Non pour l'édition; oui pour approbation ultérieure. |
| P2 | Ajouter lien AI.2B.7C/rapport 36 au paragraphe restauration et préciser l'incertitude TOC et les limites Vault/data/key. | MEDIUM | Oui, responsables opérationnels/sécurité pour accepter l'objectif de récupération. |
| P3 | Près de la matrice permissions et du plan de validation, rappeler explicitement que ce sont des exigences proposées, tandis que grants/RLS réels, rôles et tests locaux ne sont pas vérifiés/exécutés. | MEDIUM | Oui pour l'acceptation sécurité; pas pour le libellé. |

## 10. Prochaine étape

Mettre à jour 81 avec les corrections documentaires P1–P2 puis le faire examiner par les responsables technique, juridique, sécurité/données et opérationnel. Enregistrer chaque décision sur la révision exacte, avec réserves et preuve traçable; conserver le statut bloqué jusqu'à cette preuve et jusqu'à une autorisation locale distincte. Traiter AI.2B.7B selon son propre objectif de récupération et une répétition isolée compatible dûment autorisée avant AI.3G. Cet audit n'autorise aucune implémentation, connexion DB, migration ou restauration.

## 11. Restrictions observées

- Aucun code TypeScript, Python, SQL ou fichier de configuration n'a été modifié.
- Aucune entité ou migration n'a été modifiée ou exécutée.
- Aucune base, endpoint distant, PostgreSQL, Docker ou service applicatif n'a été démarré ou contacté.
- Aucun package n'a été installé; aucune archive ni cible de restauration n'a été modifiée.
- Aucune approbation n'a été créée/simulée; aucun statut AI.3F ou d'éligibilité juridique n'a changé.
- Le seul changement apporté est la rédaction documentaire de 81 (copie fidèle du texte fourni) et la création du présent audit 82.
