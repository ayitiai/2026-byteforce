# AI.3F — Rapport de synthèse des décisions D-01 à D-08

**Référence :** JP-AI3F-GOV-008
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL` — maintenu jusqu'à l'enregistrement effectif des validations requises
**Date :** 30 novembre 2026
**Sources :** dossier 81 v1.2 (`134bfd5`); note 86 (orientations); registre 87 (désignations); fiches 89 (`0a2e2bc`); rapport de contrôle 90

> Ce rapport présente les orientations favorables du responsable du projet et les conditions pour qu'elles deviennent des décisions valides. Il ne coche aucune case, ne remplit aucun champ de décision et ne vaut approbation d'aucune décision. Les approbateurs humains restent seuls responsables de leurs décisions et de leurs validations.

---

## 1. Conditions communes à toutes les décisions

Une validation n'est enregistrée que si :

1. **La forme de signature est fixée (anomalie A-01 du rapport 90, préalable bloquant).** Deux possibilités :
   - un commit fait par l'approbateur sous sa propre identité Git, dans un dépôt partagé ;
   - un document signé, déposé dans le dépôt, dont l'empreinte SHA-256 est reportée dans la fiche.
2. **La règle de désaccord entre co-titulaires est fixée (A-03)**, ainsi que le nom du signataire, pour R-TECH et R-SEC.
3. **La fiche cite la version examinée** : dossier 81 v1.2, commit `134bfd5`, SHA-256 `70733730…b0c4`.
4. **Les champs sont remplis par l'approbateur lui-même** : décision, réserves, justification, preuves examinées, conflits, date.
5. **Un point ouvert est traité ou noté en réserve.** Une décision qui laisse un point ouvert de la note 86 (rapport 90, A-12) sans le traiter doit porter `APPROVED_WITH_RESERVATIONS`, avec la réserve écrite.
6. **Une décision double porte deux validations de deux personnes différentes.**

---

## 2. Synthèse par décision

### D-01 — Modèle de versions documentaires

| Rubrique | Contenu |
|---|---|
| Orientation favorable (note 86) | Une ligne `legal_source` = une version immuable (identifiant stable + `document_version` + SHA-256). L'importeur crée une nouvelle source et de nouveaux chunks pour chaque nouvelle version. Le modèle append-only remplace la suppression/recréation. La FK source→chunk passe à RESTRICT après adaptation de l'importeur et des tests. |
| Réserves à traiter | (1) Fixer la règle de résolution de `related_source_identifier` vers une version précise, que la note 86 exige sans la définir. (2) Aucune modification du comportement de suppression avant validation R-TECH. (3) Le test `legal-source-entities.spec.ts` l. 93–100, qui verrouille CASCADE, devra être modifié dans le cadre autorisé par D-09. |
| Approbateur | R-TECH : Gassendy John Rene **ou** Beaudry Jean (signataire à indiquer; cumul A-IMPL à déclarer si Beaudry Jean signe) |
| Preuves à examiner | 81 §3.1–3.2; `legal-source-import.service.ts` l. 63–113; migration `1794871317453` l. 26; migration `1794879000000` l. 38–41; AI.3E 66 et 68 |
| Condition de validation finale | Une validation R-TECH conforme au §1. Une règle de résolution écrite, ou une réserve explicite. |

### D-02 — Entités et relations TypeORM

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Principe des trois entités `LegalSourceReviewDecision`, `LegalSourceReviewEvidence`, `LegalSourceVersionRelationship`. Chunk rattaché à sa source. Traçabilité source/version/chunk/embedding. Migrations additives et réversibles, `synchronize: false`, aucune migration distante. |
| Réserves à traiter | (1) Choisir la liaison embedding→version : colonnes sur l'embedding ou jointure stricte. La note 86 ne tranche pas. (2) Faire examiner la spécification détaillée des migrations par R-TECH **et** R-SEC avant toute écriture. |
| Approbateur | R-TECH : Gassendy John Rene **ou** Beaudry Jean |
| Preuves à examiner | 81 §3.2–3.3; AI.3E 66, 67, 68; entités actuelles `backend/src/modules/legal-source/entities/` |
| Condition de validation finale | Une validation R-TECH conforme au §1. Le choix de liaison est fait ou noté en réserve. La revue R-TECH + R-SEC de la spécification est inscrite comme condition préalable aux migrations. |

### D-03 — Modèle append-only des décisions et preuves

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Pas d'UPDATE ni de DELETE ordinaires. Corrections et révocations sous forme de nouveaux événements. Révision monotone sous verrou transactionnel. Timestamps conservés pour l'audit seulement. Référence durable au principal. Mécanisme : privilèges SQL minimaux + triggers de protection. |
| Réserves à traiter | Procédure break-glass documentée, contrôlée, auditée et **approuvée avant D-09**. Aucun document ne l'établit encore. |
| Approbateurs | R-TECH (Gassendy John Rene ou Beaudry Jean) **+** R-SEC (Meus Ralphe ou Jean Kenley), deux personnes différentes |
| Preuves à examiner | 81 §4.1–4.2, §7.2; AI.3E 67 (modèle de décision); AI.3F 75 (plan d'intégrité) |
| Condition de validation finale | Deux validations conformes au §1. La procédure break-glass est rédigée et approuvée par R-SEC avant D-09. |

### D-04 — Vocabulaire juridique et transitions

| Rubrique | Contenu |
|---|---|
| Orientation favorable | États du contrat v1 conservés. `on_hold` reporté à une future version du contrat. Révocation sous forme d'un événement distinct. Nom provisoire `replaced_by_new_decision` pour le remplacement d'une décision. |
| Réserves à traiter | (1) **Remplir le tableau des transitions** : états de départ et d'arrivée, autorisation, conséquence sur l'éligibilité. La note 86 ne le fait pas, et sans lui la décision reste incomplète. (2) Confirmer ou remplacer `replaced_by_new_decision`. (3) Aucune transition juridique activée sans validation R-JUR. |
| Approbateur | R-JUR : Cavana Antoine |
| Preuves à examiner | 81 §4.3 (A, B, C); contrat `legal-document-metadata-v1.ts` l. 4–17, 36–43, 179; `models.py` |
| Condition de validation finale | Une validation R-JUR conforme au §1, avec le tableau des transitions rempli par R-JUR. |

### D-05 — Autorité des réviseurs

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Permissions `sources:verify`, `corpus:review`, `legal:approve`, `legal:revoke`. Réservées aux personnes juridiquement qualifiées. Habilitation nominative, traçable et révocable. MFA/AAL2 obligatoire. Aucune autorité juridique par défaut pour un administrateur. Conflits déclarés. |
| Réserves à traiter | (1) R-JUR établit les critères de qualification. (2) Décrire la procédure de révocation d'une habilitation et son effet sur les décisions déjà prises. (3) R-SEC valide l'application technique. |
| Approbateurs | R-JUR (Cavana Antoine) **+** R-SEC (Meus Ralphe ou Jean Kenley) |
| Preuves à examiner | 81 §4.4, §7.1; module `backend/src/modules/auth` (RBAC et AAL2 existants); AI.3E 69 |
| Condition de validation finale | Deux validations conformes au §1, critères de qualification et procédure de révocation écrits. |

### D-06 — Rôles de base de données, RLS et permissions

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Abandon de l'identité `postgres` (`BYPASSRLS`). Rôles distincts pour NestJS, FastAPI, workers, importeur et administration. Moindre privilège. FastAPI en lecture seule sur les décisions et preuves. Tests des droits effectifs sur une instance locale isolée, avec vérification de RLS et des contournements. |
| Réserves à traiter | Les tests locaux ne valent pas validation de Supabase distant. La configuration distante relèvera d'une autorisation séparée. |
| Approbateur | R-SEC : Meus Ralphe **ou** Jean Kenley |
| Preuves à examiner | 81 §7.1–7.3; migrations `1794871317453`, `1794878000000`, `1794879000000`; AI.3E 69; AI.2B 18 et 25 (plans de rôles) |
| Condition de validation finale | Une validation R-SEC conforme au §1. |

### D-07 — Adaptateur de métadonnées

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Implémentation de `RetrievalEligibilityLookup.findByChunkIds`. Revalidator alimenté par la base, avec rejet complet en cas d'échec. Correction de `getByChunk` (`chunk_checksum`). Enregistrement des deux services dans les modules NestJS. Fraîcheur étendue à `preprocessing_version` et `chunker_version`. |
| Réserves à traiter | (1) L'extension de la fraîcheur exige une **version 2 du contrat de métadonnées**, en TypeScript et en Python. Son approbation doit être rattachée explicitement (rapport 90, A-08). (2) Aucun endpoint public, aucune génération de réponse, aucune activation du RAG public. |
| Approbateur | R-TECH : Gassendy John Rene **ou** Beaudry Jean |
| Preuves à examiner | 81 §5.2.1, §6; `retrieval-eligibility.service.ts`; `legal-chunk-embedding.repository.ts` l. 30–50; `public-api.module.ts`; AI.3D 61, 64 |
| Condition de validation finale | Une validation R-TECH conforme au §1. L'approbateur du contrat v2 est désigné. |

### D-08 — Règles d'éligibilité RAG

| Rubrique | Contenu |
|---|---|
| Orientation favorable | Contrôles V1-PROV à V1-FAIL comme socle minimal. Consolidation : `in_progress` et `rejected` excluent la source; `separate_act` et `reviewed_consolidation` sont admis sous conditions. Revue d'effet juridique liée au hash pour chaque relation. Dates évaluées à la date de la requête. Règle `rag_eligible` ⇔ `eligible` cohérente en TypeScript et Python. Interdictions de 81 §5.3 maintenues. |
| Réserves à traiter | (1) **Préciser les « conditions »** d'admission de `separate_act` et `reviewed_consolidation`. (2) La règle ⇔ en TypeScript relève du contrat v2 (A-08). (3) La validation R-IA est faite par l'auteur de l'orientation (conflit déclaré) : la validation R-JUR est la seule indépendante. |
| Approbateurs | R-JUR (Cavana Antoine) **+** R-IA (Jhonsley Desulma) |
| Preuves à examiner | 81 §5.1–5.3, §5.2.1; contrat l. 88–106, 193–226; `retrieval-eligibility.service.ts` l. 41–133; AI.3B 44–47 |
| Condition de validation finale | Deux validations conformes au §1, avec les conditions d'admission écrites par R-JUR. |

---

## 3. Tableau récapitulatif

| ID | Approbateur(s) | Réserve principale à lever | Validations requises |
|---|---|---|---|
| D-01 | R-TECH | Règle `related_source_identifier` → version | 1 |
| D-02 | R-TECH | Liaison embedding/version; revue de la spécification de migration | 1 |
| D-03 | R-TECH + R-SEC | Procédure break-glass approuvée avant D-09 | 2 |
| D-04 | R-JUR | Tableau des transitions | 1 |
| D-05 | R-JUR + R-SEC | Critères de qualification; procédure de révocation | 2 |
| D-06 | R-SEC | Distinction local / distant | 1 |
| D-07 | R-TECH | Approbation du contrat v2 | 1 |
| D-08 | R-JUR + R-IA | Conditions de consolidation; contrat v2 | 2 |
| | | **Total** | **11 (0 enregistrée)** |

---

## 4. Chemin vers D-09 puis AI.3G

| Étape | Contenu | Responsable | Statut visé |
|---|---|---|---|
| 0 | Trancher A-01 (signature), A-02 (acceptations R-OPS/A-IMPL), A-03 (règle co-titulaires) | Responsable du projet | — |
| 1 | Recueillir les 11 validations D-01 à D-08 | Approbateurs | — |
| 2 | Rédiger et faire approuver la procédure break-glass; désigner l'approbateur du contrat v2 | R-SEC; responsable du projet | — |
| 3 | D-09 : autorisation de l'implémentation locale isolée (périmètre, dépendances, tests, réseau, durée) | A-IMPL (Beaudry Jean, cumul R-TECH déclaré) | `AI_3F_APPROVED_FOR_LOCAL_IMPLEMENTATION` |
| 4 | Implémentation et tests locaux selon 81 §8 : entités, migrations, importeur, adaptateur, droits, revalidation | Équipe technique | — |
| 5 | Rapport de tests et d'intégration; acceptation | R-TECH, R-SEC | `AI_3F_ACCEPTED` |
| 6 | D-10 : objectif de restauration, puis répétition démontrée sur une cible compatible | R-OPS (Jean Kenley), R-SEC pour la partie Vault | — |
| 7 | Démarrage d'AI.3G | — | — |

**Le démarrage d'AI.3G exige donc plus que la validation de D-01 à D-08** (dossier 81 §13) :
- les résultats de persistance, d'append-only, de permissions et de revalidation adossée à la base doivent être validés, ce qui suppose les étapes 3 à 5 ;
- un rapport d'intégration complet doit être produit ;
- la stratégie de récupération AI.2B.7B doit être formellement résolue, et les preuves de restauration revues selon l'objectif approuvé (étape 6).

Aucune source ne devient admissible au RAG du seul fait que ces étapes réussissent. L'admission de chaque document juridique reste une revue juridique séparée.

**Statut : `AI_3F_BLOCKED_APPROVAL`.**
