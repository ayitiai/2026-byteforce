# AI.3F — Registre des approbateurs et fiches de décision D-01 à D-10

**Document ID :** JP-AI3F-GOV-002
**Annexe de :** JP-AI3F-GOV-001 (`81_AI_3F_FORMAL_APPROVAL_DOSSIER.md`)
**Version examinée par toutes les fiches :** dossier 81 **v1.2**, commit Git `134bfd5`, SHA-256 `70733730721fd06bb03ad3f2dce5faf540a6104a18b0df4b4cb7726e82d9b0c4`
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL` — inchangé

> **Ce document est un formulaire vierge.** Il ne contient aucune désignation, aucune décision et aucune approbation. Il a été préparé par un agent IA, qui ne peut ni être désigné approbateur, ni remplir une fiche, ni enregistrer une décision au nom d'une personne. Une fiche n'a de valeur qu'une fois remplie et validée de façon traçable par la personne désignée (voir §4).

---

# 1. Registre des approbateurs

## 1.1 Rôles requis

Les rôles viennent du dossier 81 §10. Les noms sont à renseigner par le responsable du projet.

| Rôle | Décisions | Compétence minimale requise | Nom | Fonction / organisation | Date de désignation | Désigné par |
|---|---|---|---|---|---|---|
| **R-TECH** — Responsable technique | D-01, D-02, D-03, D-07 | Maîtrise de NestJS/TypeORM/PostgreSQL et connaissance de l'architecture JuriPredict | | | | |
| **R-JUR** — Responsable juridique | D-04, D-05, D-08 | Compétence reconnue en droit haïtien (statut à préciser : avocat, juriste qualifié…) et capacité à évaluer la provenance, l'applicabilité et les relations entre textes | | | | |
| **R-SEC** — Responsable sécurité / données | D-03, D-05, D-06 | Sécurité applicative et base de données (RLS, rôles, moindre privilège), protection des données | | | | |
| **R-IA** — Responsable IA / recherche | D-08 | Connaissance du pipeline d'embedding et de recherche (modèle E5, fusion hybride, fraîcheur) | | | | |
| **R-OPS** — Responsable opérationnel | D-10 | Sauvegarde et restauration Supabase/PostgreSQL, objectifs de récupération | | | | |
| **A-IMPL** — Autorité technique désignée | D-09 | Autorité pour engager le projet sur une implémentation locale; idéalement distincte de la personne qui implémentera | | | | |

## 1.2 Règles de séparation des responsabilités

1. **R-JUR doit être une personne juridiquement qualifiée.** Un rôle applicatif `legal_expert`, une permission `legal:read` ou un statut d'administrateur ne suffisent pas (dossier 81 §4.4).
2. Les ingénieurs IA, les workers d'embedding, l'importeur, FastAPI, un agent IA ou un administrateur ordinaire ne peuvent pas approuver une décision juridique (81 §4.4).
3. Il est recommandé que R-SEC soit distinct de R-TECH pour D-03 et D-06. Si une même personne cumule les deux rôles, ce cumul doit être déclaré dans chaque fiche concernée.
4. Une même personne peut cumuler R-TECH et A-IMPL. Le cumul doit alors être déclaré dans la fiche D-09.
5. Les décisions à double responsable (D-03, D-05, D-08) exigent **les deux validations**. Une seule ne suffit pas.
6. Chaque approbateur déclare tout conflit d'intérêts dans sa fiche, par exemple s'il est l'auteur du code ou du schéma qu'il approuve.

## 1.3 Rôles vacants

Tant qu'un rôle est vacant, les décisions qui en dépendent restent **En attente**. Aucune décision ne peut être prise par défaut ou par délégation implicite.

---

# 2. Dépendances entre décisions

```text
D-04 (vocabulaire) ──┐
D-01 (versions) ─────┼──> D-02 (entités) ──> D-03 (append-only) ──┐
D-05 (autorité) ─────┴──> D-06 (rôles/RLS) ───────────────────────┤
D-08 (règles d'éligibilité) ──> D-07 (adaptateur) ────────────────┼──> D-09 (autorisation locale)
                                                                   │
D-10 (objectif de restauration) ── indépendante de D-09, mais prérequis d'AI.3G
```

- D-09 ne peut être accordée que si D-01 à D-08 sont **APPROVED** ou **APPROVED_WITH_RESERVATIONS** avec des réserves acceptées par écrit.
- D-10 ne conditionne pas l'implémentation locale. Elle conditionne le démarrage d'AI.3G (81 §13).

---

# 3. Fiches de décision

**Valeurs de décision autorisées :**
- `APPROVED`
- `APPROVED_WITH_RESERVATIONS` (les réserves doivent être listées)
- `NEEDS_REVISION` (les corrections attendues doivent être listées)
- `REJECTED`

Les cases « Option retenue » sont à cocher par l'approbateur. Une case non cochée signifie que le point n'est pas tranché.

---

## D-01 — Modèle de versions documentaires

**Responsable :** R-TECH
**Sections examinées :** 81 §3.1, §3.2 (« Choix de version documentaire », faits vérifiés, relations)

**Questions à trancher :**
1. Chaque ligne `legal_source` représente une version documentaire **immuable**, identifiée par `sourceIdentifier` stable + `document_version` + SHA-256 exact.
   - [ ] Oui, sans table parent `legal_source_version`
   - [ ] Non, autre modèle (à décrire)
2. Refonte de l'importeur. Aujourd'hui, il met la source à jour en place et supprime puis recrée ses chunks (`legal-source-import.service.ts` l. 63–113). La refonte proposée crée une nouvelle ligne de source et de nouveaux chunks pour chaque nouveau contenu.
   - [ ] Approuvée
   - [ ] Autre (à décrire)
3. FK source → chunk : `ON DELETE CASCADE` actuel, verrouillé par `legal-source-entities.spec.ts` l. 93–100.
   - [ ] Passer à RESTRICT après la refonte de l'importeur (le test sera mis à jour)
   - [ ] Conserver CASCADE (justification)
4. Interaction connue : la suppression de chunks est bloquée par la FK RESTRICT des embeddings, ce qui empêche la réimportation d'une source déjà vectorisée.
   - [ ] Résolue par le modèle append-only (aucune suppression)
   - [ ] Autre traitement (à décrire)
5. Correspondance de `related_source_identifier` (une chaîne sans version) avec une version précise.
   - [ ] Règle de résolution à décrire : ____
   - [ ] Reportée à D-02

**Champs :**
- Nom : … — Fonction : … — Cumul de rôles / conflit d'intérêts : …
- Décision : …
- Réserves : …
- Preuves examinées : …
- Date : … — Validation traçable : …

---

## D-02 — Entités et relations TypeORM

**Responsable :** R-TECH
**Sections examinées :** 81 §3.2, §3.3

**Questions à trancher :**
1. Les trois nouvelles entités proposées, `LegalSourceReviewDecision` / `legal_source_review_decision`, `LegalSourceReviewEvidence` / `legal_source_review_evidence` et `LegalSourceVersionRelationship` / `legal_source_version_relationship` :
   - [ ] Approuvées telles que nommées
   - [ ] Renommage (à préciser)
2. Revue de chunk : `chunk_id` facultatif dans la table des décisions (pas de table séparée), avec garantie que le chunk appartient à la même source.
   - [ ] Approuvé
   - [ ] Autre
3. Liaison entre l'embedding et la source/version :
   - [ ] Colonnes `source_sha256` et `document_version` stockées sur `legal_chunk_embeddings`
   - [ ] Jointure stricte vers le parent
4. Nouvelles colonnes sur `legal_source` et `legal_source_chunk` (hash, provenance, statuts, pages, méthode d'extraction, `text_sha256`) : la liste exacte sera produite dans une spécification de migration soumise à revue avant écriture.
   - [ ] Approuvé sur ce principe
5. Stratégie de migration : additive et réversible, `synchronize: false`, aucune exécution distante.
   - [ ] Approuvée

**Champs :** identiques à D-01.

---

## D-03 — Modèle append-only des décisions et preuves

**Responsables :** R-TECH **et** R-SEC (deux validations requises)
**Sections examinées :** 81 §4.1, §4.2, §7.2

**Questions à trancher :**
1. Aucun UPDATE ni DELETE ordinaire sur les décisions et les preuves. Une révocation ou une correction prend la forme d'un nouvel événement qui référence le précédent.
   - [ ] Approuvé
2. L'ordre est donné par une révision monotone par sujet et par type de décision, allouée sous verrou transactionnel. Les timestamps sont conservés pour l'audit mais ne servent pas à ordonner.
   - [ ] Approuvé
3. Mécanisme d'application :
   - [ ] Droits SQL seuls
   - [ ] Droits SQL + triggers de refus
   - [ ] Autre
4. Procédure exceptionnelle (break-glass) : conditions, auteur, audit.
   - [ ] À définir dans un document séparé avant D-09
5. Identité stockée : référence durable du principal authentifié, sans tokens ni claims complets.
   - [ ] Approuvé

**Champs R-TECH :** Nom … / Décision … / Réserves … / Date … / Validation …
**Champs R-SEC :** Nom … / Décision … / Réserves … / Date … / Validation …

---

## D-04 — Vocabulaire juridique et transitions

**Responsable :** R-JUR
**Sections examinées :** 81 §4.3 (A, B et C)

**Questions à trancher :**
1. Les états existants du contrat v1 sont repris tels quels : `pending/approved/rejected` pour les revues, `pending/eligible/rejected` pour l'éligibilité, `pending/verified/rejected` pour la provenance.
   - [ ] Approuvé
   - [ ] Modification (nouvelle version du contrat requise)
2. Ajout de l'état `on_hold`.
   - [ ] Oui (nouvelle version du contrat)
   - [ ] Non
3. Événement de **révocation** : il rend le sujet non admissible et référence la décision révoquée.
   - [ ] Approuvé
   - [ ] Autre
4. Remplacement d'une décision par une décision plus récente : choisir un nom qui ne soit pas `superseded`, ce terme étant déjà employé comme statut juridique et comme relation.
   - [ ] Nom retenu : ____
5. Transitions autorisées (à compléter) :

| De | Vers | Autorisée ? | Conséquence sur l'éligibilité |
|---|---|---|---|
| pending | approved | | |
| pending | rejected | | |
| approved | révoqué | | |
| rejected | approved (nouvelle décision) | | |
| … | … | | |

**Champs :** identiques à D-01, avec en plus « Autorité ou compétence juridique : … ».

---

## D-05 — Autorité des réviseurs

**Responsables :** R-JUR **et** R-SEC (deux validations requises)
**Sections examinées :** 81 §4.4, §7.1

**Questions à trancher :**
1. Permissions proposées, qui n'existent pas aujourd'hui : `sources:verify`, `corpus:review`, `legal:approve`, `legal:revoke`.
   - [ ] Approuvées
   - [ ] Modifiées (préciser)
2. Qui peut détenir `legal:approve` et `legal:revoke` : critères de qualification, liste nominative ou processus d'habilitation.
   - [ ] À décrire : ____
3. Authentification renforcée (AAL2/MFA) obligatoire pour toute décision juridique.
   - [ ] Oui
   - [ ] Non (justification)
4. Un administrateur ne reçoit aucune autorité juridique par défaut.
   - [ ] Confirmé
5. Révocation d'une habilitation de réviseur : procédure et effet sur les décisions déjà prises.
   - [ ] À décrire : ____

**Champs R-JUR :** … **Champs R-SEC :** …

---

## D-06 — Rôles de base de données, RLS et permissions

**Responsable :** R-SEC
**Sections examinées :** 81 §7.1 (matrice proposée, non observée), §7.2, §7.3

**Questions à trancher :**
1. Matrice des acteurs (frontend, NestJS, réviseur, importeur, worker d'embedding, FastAPI, administrateur).
   - [ ] Approuvée
   - [ ] Modifiée
2. Remplacement de l'identité TypeORM `postgres` (`BYPASSRLS`, selon AI.3E 69) par des rôles de moindre privilège distincts.
   - [ ] Approuvé
   - [ ] Autre
3. FastAPI : projection en lecture seule, sans aucun droit DML sur les décisions et les preuves.
   - [ ] Approuvé
4. Plan de test des droits effectifs avec des rôles locaux distincts. Un test lancé en superuser ne vaut pas preuve.
   - [ ] Approuvé
5. Les résultats locaux ne valent pas validation de Supabase distant.
   - [ ] Reconnu

**Champs :** identiques à D-01.

---

## D-07 — Adaptateur de métadonnées (revalidation adossée à la base)

**Responsable :** R-TECH
**Sections examinées :** 81 §5.2.1, §6

**Questions à trancher :**
1. Implémentation TypeORM de `RetrievalEligibilityLookup.findByChunkIds` à partir des tables approuvées en D-02, en lecture seule, avec rejet de toute la réponse en cas d'erreur.
   - [ ] Approuvée
2. Correction de `LegalChunkEmbeddingRepository.getByChunk` pour filtrer sur `chunk_checksum`.
   - [ ] Approuvée
3. Identité de fraîcheur de l'embedding :
   - [ ] Modèle + révision + hashes (contrat v1 actuel)
   - [ ] En plus `preprocessing_version` et `chunker_version` (nouvelle version du contrat)
4. Enregistrement de `RetrievalEligibilityService` et `RetrievalIntegrationService` dans les modules NestJS, **sans route publique** et sans génération de réponse.
   - [ ] Approuvé
   - [ ] Reporté

**Champs :** identiques à D-01.

---

## D-08 — Règles d'éligibilité RAG

**Responsables :** R-JUR **et** R-IA (deux validations requises)
**Sections examinées :** 81 §5.1, §5.2 (V1-PROV … V1-FAIL), §5.2.1, §5.3

**Questions à trancher :**
1. Les contrôles V1-PROV à V1-FAIL constituent l'ensemble **minimal** des conditions d'éligibilité.
   - [ ] Approuvé
   - [ ] Contrôles ajoutés : ____
2. Consolidation : `in_progress` et `rejected` excluent la source; `separate_act` et `reviewed_consolidation` sont admis.
   - [ ] Approuvé
3. Chaque relation d'amendement ou de supersession doit avoir une revue d'effet juridique approuvée et liée au hash.
   - [ ] Approuvé
4. Application des dates (publication, entrée en vigueur, abrogation) par rapport à la date de la requête.
   - [ ] Approuvé
5. Règle `rag_eligible` ⇔ `decision = eligible`, aujourd'hui imposée seulement en Python :
   - [ ] À imposer aussi en TypeScript
   - [ ] Non
6. Interdictions de 81 §5.3 (titre, URL, `inForce`, ancien `verificationStatus`, existence d'un embedding, booléen mutable).
   - [ ] Confirmées

**Champs R-JUR :** … **Champs R-IA :** …

---

## D-09 — Autorisation d'implémentation locale isolée

**Responsable :** A-IMPL
**Sections examinées :** 81 §8, §11.4, §12
**Prérequis :** D-01 à D-08 enregistrées comme APPROVED ou APPROVED_WITH_RESERVATIONS (réserves acceptées).

**Champs (repris de 81 §11.4) :**
- Révision exacte autorisée : dossier 81 v1.2, commit `134bfd5` (ou ultérieur : ____ )
- Base locale isolée autorisée : nouvelle instance PostgreSQL/pgvector jetable. Exclues : la base AI.2B.5, la cible de restauration AI.2B.7B et Supabase distant.
- Périmètre des changements : entités, migrations, importeur, adaptateur, tests (selon D-01 à D-08)
- Tests autorisés : …
- Dépendances autorisées : …
- Restrictions réseau : …
- Données autorisées : fixtures synthétiques uniquement
- Durée de validité : …
- Cumul de rôles déclaré : …
- Décision : … — Date : … — Validation traçable : …

**Ne couvre pas :**
- migrations Supabase distantes ;
- production ;
- données réelles ;
- routes publiques ;
- génération de réponses juridiques ;
- déclaration d'admissibilité d'une source.

---

## D-10 — Objectif de restauration (AI.2B.7B)

**Responsable :** R-OPS (validation R-SEC recommandée pour la partie Vault/clés)
**Sections examinées :** 81 §9; `AI_2B/34_BACKUP_EXPORT_REPORT.md`, `35_BACKUP_RESTORATION_REHEARSAL.md`, `36_BACKUP_DEPENDENCY_ANALYSIS.md`
**Rappel :** décision indépendante du schéma AI.3F, mais prérequis d'AI.3G.

**Questions à trancher (81 §9.2) :**
1. La récupération complète des composants gérés par Supabase est-elle obligatoire ?
   - [ ] Oui
   - [ ] Non (périmètre limité, à décrire)
2. Les données et dépendances Vault, y compris les clés, font-elles partie de l'objectif ?
   - [ ] Oui
   - [ ] Non
3. Stratégie de répétition compatible :
   - [ ] Image Supabase locale compatible
   - [ ] Projet Supabase jetable
   - [ ] Autre
4. Éléments non couverts par l'archive actuelle, y compris l'écart de TOC 607/600 à expliquer : …
5. Critères de réussite de la restauration : …
6. Objectifs RPO/RTO : …

**Interdits rappelés :** modifier l'archive, retirer les entrées Vault du TOC, réutiliser la cible de répétition retenue.

**Champs :** identiques à D-01.

---

# 4. Enregistrement des décisions

1. L'approbateur remplit sa fiche lui-même. Personne d'autre ne la remplit à sa place, et un agent IA ne la remplit jamais.
2. **Forme retenue (décision A-01, option B, 30 novembre 2026) : un PDF signé électroniquement par l'approbateur.**
   - La signature doit produire un certificat ou une piste d'audit vérifiable. Un nom tapé, une image de signature ou un scan ne suffisent pas.
   - Le PDF est déposé dans `ai-engine/docs/implementation/AI_3F/approvals/`, selon la procédure de `approvals/README.md`.
   - Son empreinte SHA-256 est reportée dans la fiche.
   - Le commit qui dépose le PDF atteste seulement son dépôt ; c'est la signature du PDF qui atteste la décision.
   - L'outil de signature reste à fixer par le responsable du projet.
3. Chaque fiche cite la version exacte du dossier (v1.2, commit, SHA-256). Si le dossier change, les fiches déjà remplies ne s'appliquent pas automatiquement à la nouvelle version.
4. Le tableau de 81 §10 n'est mis à jour qu'après enregistrement de la preuve correspondante.
5. Le statut ne passe à `AI_3F_APPROVED_FOR_LOCAL_IMPLEMENTATION` que lorsque toutes les conditions de 81 §12 sont remplies.

# 5. Suivi

| ID | Responsable(s) | Rôle(s) désigné(s) ? | Décision | Date | Preuve |
|---|---|---|---|---|---|
| D-01 | R-TECH | Non | En attente | | |
| D-02 | R-TECH | Non | En attente | | |
| D-03 | R-TECH + R-SEC | Non | En attente | | |
| D-04 | R-JUR | Non | En attente | | |
| D-05 | R-JUR + R-SEC | Non | En attente | | |
| D-06 | R-SEC | Non | En attente | | |
| D-07 | R-TECH | Non | En attente | | |
| D-08 | R-JUR + R-IA | Non | En attente | | |
| D-09 | A-IMPL | Non | En attente | | |
| D-10 | R-OPS (+ R-SEC) | Non | En attente | | |

*La colonne « Rôle(s) désigné(s) ? » reflète l'état initial. Les désignations à jour sont dans le registre 87, et le suivi des décisions dans les fiches 89.*

# 6. Historique des révisions

| Date | Modification |
|---|---|
| 30 novembre 2026 | Version initiale (formulaire vierge). |
| 30 novembre 2026 | §4.2 : forme de validation fixée par la décision A-01, option B (PDF signé électroniquement, déposé dans `approvals/`, SHA-256 reporté). Document d'options : `92_AI_3F_A01_A03_DECISION_OPTIONS.md`. |
