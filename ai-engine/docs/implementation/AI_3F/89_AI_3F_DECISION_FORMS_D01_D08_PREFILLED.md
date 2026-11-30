# JURIPREDICT AI

## FICHES DE DÉCISION D-01 À D-08 — PRÉ-REMPLIES

### Gouvernance de la phase AI.3F

**Référence :** JP-AI3F-GOV-006
**Modèle :** JP-AI3F-GOV-002 (`85_AI_3F_APPROVER_REGISTER_AND_DECISION_FORMS.md`)
**Orientations reprises de :** JP-AI3F-GOV-003 (`86_AI_3F_PROJECT_OWNER_RECOMMENDATIONS.md`)
**Désignations reprises de :** JP-AI3F-GOV-004 (`87_AI_3F_APPROVER_DESIGNATION_REGISTER.md`)
**Version examinée :** dossier 81 **v1.2**, commit `134bfd5`, SHA-256 `70733730721fd06bb03ad3f2dce5faf540a6104a18b0df4b4cb7726e82d9b0c4`
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL`

> **Mode d'emploi.** Le texte marqué « → Orientation note 86 » reprend la recommandation du responsable du projet. Ce n'est pas une décision : aucune case n'est cochée. L'approbateur coche lui-même l'option qu'il retient, qu'elle suive ou non l'orientation, puis remplit les champs Décision, Réserves, Justification (obligatoire, dossier 81 §4.2), Preuves examinées, Date et Validation traçable (registre 85, §4). Une fiche sans ces champs remplis par l'approbateur n'a aucune valeur.
>
> **Validation (décision A-01).** Chaque fiche remplie est validée par un PDF signé électroniquement par l'approbateur, déposé dans `approvals/`, avec son SHA-256 reporté dans le champ « Validation traçable ». Le premier PDF signé de chaque approbateur contient la clause d'acceptation (décision A-02). La procédure est décrite dans `approvals/README.md`.

**Valeurs de décision :** `APPROVED` · `APPROVED_WITH_RESERVATIONS` · `NEEDS_REVISION` · `REJECTED`

---

## D-01 — Modèle de versions documentaires

**Approbateur :** R-TECH — Gassendy John Rene (principal; suppléant Beaudry Jean seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §3.1, §3.2
**Orientation générale (note 86) :** favorable sous réserves.

1. Chaque ligne `legal_source` représente une version documentaire immuable (`sourceIdentifier` + `document_version` + SHA-256).
   - [ ] Oui, sans table parent `legal_source_version` — **→ Orientation note 86**
   - [ ] Non, autre modèle : ____
2. Refonte de l'importeur : nouvelle source et nouveaux chunks pour chaque nouvelle version.
   - [ ] Approuvée — **→ Orientation note 86**
   - [ ] Autre : ____
3. FK source → chunk (aujourd'hui `CASCADE`, verrouillée par `legal-source-entities.spec.ts` l. 93–100).
   - [ ] Passer à RESTRICT après adaptation de l'importeur et des tests — **→ Orientation note 86**
   - [ ] Conserver CASCADE : ____
4. Suppression de chunks bloquée par la FK RESTRICT des embeddings.
   - [ ] Résolue par le modèle append-only (plus de suppression ni de recréation) — **→ Orientation note 86**
   - [ ] Autre : ____
5. Résolution de `related_source_identifier` vers une version précise.
   - [ ] Règle de résolution : ____ — **→ Orientation note 86 : résolution obligatoire vers une version précise (règle exacte non fixée par la note)**
   - [ ] Reportée à D-02

**Réserve proposée (note 86) :** aucune modification du comportement de suppression avant validation de R-TECH.

- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-02 — Entités et relations TypeORM

**Approbateur :** R-TECH — Gassendy John Rene (principal; suppléant Beaudry Jean seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §3.2, §3.3
**Orientation générale (note 86) :** favorable sous réserves.

1. Entités `LegalSourceReviewDecision`, `LegalSourceReviewEvidence`, `LegalSourceVersionRelationship`.
   - [ ] Approuvées telles que nommées — **→ Orientation note 86 (approbation du principe)**
   - [ ] Renommage : ____
2. `chunk_id` facultatif dans la table des décisions, avec garantie d'appartenance du chunk à la source.
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Autre : ____
3. Liaison entre l'embedding et la source/version.
   - [ ] Colonnes `source_sha256` et `document_version` sur `legal_chunk_embeddings`
   - [ ] Jointure stricte vers le parent
   - *Note 86 : exige une traçabilité explicite source/version/chunk/embedding, sans choisir entre ces deux options.*
4. Colonnes exactes documentées dans une spécification de migration revue avant écriture.
   - [ ] Approuvé sur ce principe — **→ Orientation note 86**
5. Migrations additives et réversibles, `synchronize: false`, aucune migration distante dans le périmètre AI.3F.
   - [ ] Approuvée — **→ Orientation note 86**

**Réserve proposée (note 86) :** la spécification détaillée des migrations doit être examinée par R-TECH et R-SEC avant écriture.

- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-03 — Modèle append-only des décisions et preuves

**Approbateurs (deux validations requises) :** R-TECH — Gassendy John Rene (principal; suppléant Beaudry Jean seulement sur indisponibilité écrite, registre 87 §3) **et** R-SEC — Meus Ralphe (principal; suppléant Jean Kenley seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §4.1, §4.2, §7.2
**Orientation générale (note 86) :** favorable sous réserves.

1. Aucun UPDATE ni DELETE ordinaire; corrections et révocations sous forme de nouveaux événements.
   - [ ] Approuvé — **→ Orientation note 86**
2. Révision monotone par sujet et type de décision, allouée sous verrou transactionnel; timestamps conservés pour l'audit seulement.
   - [ ] Approuvé — **→ Orientation note 86**
3. Mécanisme d'application.
   - [ ] Droits SQL seuls
   - [ ] Droits SQL minimaux + triggers de protection — **→ Orientation note 86**
   - [ ] Autre : ____
4. Procédure break-glass.
   - [ ] Documentée, contrôlée, auditée et approuvée avant D-09 — **→ Orientation note 86**
5. Référence durable à l'identité du principal authentifié, sans tokens.
   - [ ] Approuvé — **→ Orientation note 86**

**Validation R-TECH**
- Nom du signataire : Gassendy John Rene (si suppléant Beaudry Jean : motif d'indisponibilité du principal ____)
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____
**Validation R-SEC**
- Nom du signataire : Meus Ralphe (si suppléant Jean Kenley : motif d'indisponibilité du principal ____)
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-04 — Vocabulaire juridique et transitions

**Approbateur :** R-JUR — Cavana Antoine
**Sections examinées :** 81 §4.3 (A, B et C)
**Orientation générale (note 86) :** à soumettre à validation juridique.

1. États du contrat v1 conservés (revue `pending/approved/rejected`; éligibilité `pending/eligible/rejected`; provenance `pending/verified/rejected`).
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Modification (nouvelle version du contrat) : ____
2. État `on_hold`.
   - [ ] Oui, maintenant (nouvelle version du contrat)
   - [ ] Non à ce stade; à introduire seulement après définition de ses conséquences et publication d'une nouvelle version du contrat — **→ Orientation note 86**
3. Révocation comme événement distinct qui référence la décision révoquée.
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Autre : ____
4. Nom de l'événement de remplacement d'une décision (le terme `superseded` est exclu).
   - [ ] Nom retenu : ____ — **→ Orientation note 86 : `replaced_by_new_decision` (provisoire, sous réserve de validation juridique et technique)**
5. Transitions autorisées et conséquences sur l'admissibilité RAG. *La note 86 demande de les formaliser sans les fixer : ce tableau est à remplir par R-JUR.*

| De | Vers | Autorisée ? | Conséquence sur l'éligibilité |
|---|---|---|---|
| pending | approved | | |
| pending | rejected | | |
| approved | révoqué | | |
| approved | replaced_by_new_decision | | |
| rejected | approved (nouvelle décision) | | |
| … | … | | |

**Réserve majeure proposée (note 86) :** aucune transition juridique activée sans validation de R-JUR.

- Autorité ou compétence juridique : Avocat (attestation du responsable du projet, registre 87 §5.1)
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-05 — Autorité des réviseurs

**Approbateurs (deux validations requises) :** R-JUR — Cavana Antoine **et** R-SEC — Meus Ralphe (principal; suppléant Jean Kenley seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §4.4, §7.1
**Orientation générale (note 86) :** favorable sous réserves.

1. Permissions `sources:verify`, `corpus:review`, `legal:approve`, `legal:revoke`.
   - [ ] Approuvées — **→ Orientation note 86**
   - [ ] Modifiées : ____
2. Détention de `legal:approve` et `legal:revoke`.
   - [ ] Critères : ____ — **→ Orientation note 86 : personnes juridiquement qualifiées uniquement; habilitation nominative, traçable et révocable; critères de qualification établis par R-JUR**
3. MFA / AAL2 obligatoire pour toute décision juridique.
   - [ ] Oui — **→ Orientation note 86**
   - [ ] Non : ____
4. Aucune autorité juridique par défaut pour un administrateur technique.
   - [ ] Confirmé — **→ Orientation note 86**
5. Révocation d'une habilitation : procédure et effet sur les décisions déjà prises.
   - [ ] Procédure : ____ — *La note 86 exige que l'habilitation soit révocable, sans décrire la procédure.*

**Réserve proposée (note 86) :** R-JUR établit les critères de qualification; R-SEC valide leur application technique.

**Validation R-JUR**
- Nom du signataire : Cavana Antoine
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____
**Validation R-SEC**
- Nom du signataire : Meus Ralphe (si suppléant Jean Kenley : motif d'indisponibilité du principal ____)
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-06 — Rôles de base de données, RLS et permissions

**Approbateur :** R-SEC — Meus Ralphe (principal; suppléant Jean Kenley seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §7.1, §7.2, §7.3
**Orientation générale (note 86) :** favorable sous réserves.

1. Matrice des acteurs.
   - [ ] Approuvée — **→ Orientation note 86 (rôles distincts pour NestJS, FastAPI, workers, importeur et opérations administratives)**
   - [ ] Modifiée : ____
2. Abandon de l'identité applicative `postgres` (`BYPASSRLS`) au profit de rôles de moindre privilège.
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Autre : ____
3. FastAPI en lecture seule, sans DML sur les décisions et les preuves.
   - [ ] Approuvé — **→ Orientation note 86**
4. Tests des droits effectifs avec des rôles distincts sur une instance PostgreSQL locale isolée, avec vérification explicite de RLS et des contournements possibles.
   - [ ] Approuvé — **→ Orientation note 86**
5. Les tests locaux ne valent pas validation de Supabase distant.
   - [ ] Reconnu — **→ Orientation note 86 (réserve)**

- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-07 — Adaptateur de métadonnées

**Approbateur :** R-TECH — Gassendy John Rene (principal; suppléant Beaudry Jean seulement sur indisponibilité écrite, registre 87 §3)
**Sections examinées :** 81 §5.2.1, §6
**Orientation générale (note 86) :** favorable sous réserves.

1. Implémentation TypeORM de `RetrievalEligibilityLookup.findByChunkIds`, revalidator alimenté par les données persistées, rejet complet en cas d'échec.
   - [ ] Approuvée — **→ Orientation note 86**
2. Correction de `LegalChunkEmbeddingRepository.getByChunk` (filtre `chunk_checksum`).
   - [ ] Approuvée — **→ Orientation note 86**
3. Identité de fraîcheur de l'embedding.
   - [ ] Modèle + révision + hashes (contrat v1 actuel)
   - [ ] En plus `preprocessing_version` et `chunker_version`, avec évolution du contrat si nécessaire — **→ Orientation note 86**
4. Enregistrement de `RetrievalEligibilityService` et `RetrievalIntegrationService` dans les modules NestJS.
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Reporté

**Limites proposées (note 86) :** aucun endpoint public, aucune génération de réponse juridique, aucune activation du RAG public.

- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## D-08 — Règles d'éligibilité RAG

**Approbateurs (deux validations requises) :** R-JUR — Cavana Antoine **et** R-IA — Jhonsley Desulma
**Sections examinées :** 81 §5.1, §5.2, §5.2.1, §5.3
**Orientation générale (note 86) :** favorable sous réserves de validation juridique et IA.

1. Contrôles V1-PROV à V1-FAIL = ensemble minimal des conditions d'éligibilité.
   - [ ] Approuvé — **→ Orientation note 86**
   - [ ] Contrôles ajoutés : ____
2. Consolidation : `in_progress` et `rejected` excluent la source; `separate_act` et `reviewed_consolidation` admis.
   - [ ] Approuvé — **→ Orientation note 86 (admission « sous conditions » ; conditions à préciser : ____ )**
3. Revue d'effet juridique approuvée et liée au hash pour chaque relation d'amendement ou de remplacement.
   - [ ] Approuvé — **→ Orientation note 86**
4. Dates de publication, d'entrée en vigueur et d'abrogation évaluées par rapport à la date de la requête.
   - [ ] Approuvé — **→ Orientation note 86**
5. Règle `rag_eligible` ⇔ `decision = eligible`.
   - [ ] À imposer aussi en TypeScript (cohérence TypeScript / Python) — **→ Orientation note 86**
   - [ ] Non
6. Interdictions de 81 §5.3.
   - [ ] Confirmées — **→ Orientation note 86**

**Réserve majeure proposée (note 86) :** validation obligatoire par un juriste qualifié et par le responsable IA.

**Validation R-JUR**
- Nom du signataire : Cavana Antoine
- Cumul / conflits d'intérêts : ____
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____
**Validation R-IA**
- Nom du signataire : Jhonsley Desulma
- Conflits déclarés (registre 87) : responsable du projet; auto-désignation; auteur de la note 86, y compris l'orientation sur D-08
- Décision : ____
- Réserves retenues : ____
- Justification : ____
- Preuves examinées : ____
- Date : ____ — Validation traçable : PDF signé `approvals/____` — SHA-256 : ____

---

## Suivi

| ID | Approbateur(s) | Décision | Date | Preuve |
|---|---|---|---|---|
| D-01 | Gassendy John Rene (R-TECH) | En attente | | |
| D-02 | Gassendy John Rene (R-TECH) | En attente | | |
| D-03 | Gassendy John Rene (R-TECH) + Meus Ralphe (R-SEC) | En attente | | |
| D-04 | Cavana Antoine (R-JUR) | En attente | | |
| D-05 | Cavana Antoine (R-JUR) + Meus Ralphe (R-SEC) | En attente | | |
| D-06 | Meus Ralphe (R-SEC) | En attente | | |
| D-07 | Gassendy John Rene (R-TECH) | En attente | | |
| D-08 | Cavana Antoine (R-JUR) + Jhonsley Desulma (R-IA) | En attente | | |

D-09 (A-IMPL : Beaudry Jean) et D-10 (R-OPS : Jean Kenley) ne sont pas couvertes par ce document. D-09 suppose que D-01 à D-08 soient enregistrées. Les noms ci-dessus sont les titulaires principaux (registre 87 §3, décision A-03). Un suppléant ne signe que sur indisponibilité écrite et motivée du principal.

## Historique des révisions

| Date | Modification |
|---|---|
| 30 novembre 2026 | Version initiale : orientations de la note 86, approbateurs du registre 87. |
| 30 novembre 2026 | Corrections A-06 et A-07 du rapport 90 : ajout d'un champ « Justification » à chaque fiche et à chaque validation; nom du signataire, preuves examinées et réserves ajoutés à chaque validation des fiches doubles (D-03, D-05, D-08). Aucune orientation, aucune case et aucune décision modifiées. |
| 30 novembre 2026 | Application des décisions du document 92. A-01 B : champ « Validation traçable » orienté vers un PDF signé dans `approvals/` avec son SHA-256. A-03 B : titulaire principal prérempli pour R-TECH et R-SEC, suppléant seulement sur indisponibilité écrite. Aucune orientation, aucune case et aucune décision modifiées. |

**Fin du document.**
