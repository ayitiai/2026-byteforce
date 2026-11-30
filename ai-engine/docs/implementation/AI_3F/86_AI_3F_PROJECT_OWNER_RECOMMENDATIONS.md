# JURIPREDICT AI

## NOTE DE RECOMMANDATIONS TECHNIQUES ET DE GOUVERNANCE

### Décisions D-01 à D-10 — Phase AI.3F

**Référence :** JP-AI3F-GOV-003
**Document de référence :** JP-AI3F-GOV-002
**Dossier examiné :** 81_AI_3F_FORMAL_APPROVAL_DOSSIER.md — v1.2
**Commit de référence :** 134bfd5
**SHA-256 :** 70733730721fd06bb03ad3f2dce5faf540a6104a18b0df4b4cb7726e82d9b0c4
**Statut actuel :** AI_3F_BLOCKED_APPROVAL

---

### 1. Objet

La présente note formalise les orientations recommandées par le responsable du projet pour les dix décisions de gouvernance de la phase AI.3F.

Elle sert de base de travail aux approbateurs désignés. Elle ne constitue ni une approbation technique définitive, ni une validation juridique, ni une autorisation d'implémentation.

### 2. Recommandations par décision

#### D-01 — Modèle de versions documentaires

**Orientation proposée : favorable sous réserves.**

1. Chaque enregistrement `legal_source` représente une version documentaire immuable.
2. L'importeur doit créer une nouvelle source et de nouveaux chunks pour chaque nouvelle version du contenu.
3. Le modèle append-only doit remplacer la suppression et la recréation des chunks.
4. La relation source-chunk pourra passer de `ON DELETE CASCADE` à `RESTRICT`, après adaptation de l'importeur et des tests concernés.
5. Les références `related_source_identifier` devront être résolues vers une version précise.

**Réserve :** aucune modification du comportement de suppression ne doit être effectuée avant validation de R-TECH.

#### D-02 — Entités et relations TypeORM

**Orientation proposée : favorable sous réserves.**

Approuver le principe des trois entités :

- `LegalSourceReviewDecision`
- `LegalSourceReviewEvidence`
- `LegalSourceVersionRelationship`

Recommandations complémentaires :

- Garantir qu'un chunk associé à une décision appartient à la source concernée.
- Conserver une traçabilité explicite entre source, version, chunk et embedding.
- Documenter les colonnes exactes avant toute migration.
- Privilégier des migrations additives et réversibles.
- Maintenir `synchronize: false`.
- Interdire toute migration distante dans le périmètre AI.3F.

**Réserve :** la spécification détaillée des migrations doit être examinée par R-TECH et R-SEC avant écriture.

#### D-03 — Modèle append-only des décisions et preuves

**Orientation proposée : favorable sous réserves.**

- Interdire les UPDATE et DELETE ordinaires sur les décisions et preuves.
- Enregistrer les corrections et révocations sous forme de nouveaux événements.
- Utiliser une révision monotone par sujet et type de décision.
- Effectuer l'allocation sous verrou transactionnel.
- Conserver les timestamps comme informations d'audit, sans les utiliser comme mécanisme principal d'ordonnancement.
- Stocker une référence durable à l'identité du principal authentifié.

**Mécanisme recommandé :** privilèges SQL minimaux associés à des triggers de protection.

**Réserve :** une procédure break-glass documentée, contrôlée et auditée devra être approuvée avant D-09.

Validation obligatoire : R-TECH et R-SEC.

#### D-04 — Vocabulaire juridique et transitions

**Orientation proposée : à soumettre à validation juridique.**

Recommandations :

1. Conserver les états existants du contrat v1 :

   - Revue : `pending`, `approved`, `rejected`.
   - Éligibilité : `pending`, `eligible`, `rejected`.
   - Provenance : `pending`, `verified`, `rejected`.

2. Introduire `on_hold` uniquement après définition de ses conséquences et publication d'une nouvelle version du contrat.

3. Représenter une révocation comme un événement distinct qui référence la décision révoquée.

4. Éviter le terme `superseded` pour les décisions de revue. Retenir provisoirement `replaced_by_new_decision` comme nom de relation ou d'événement, sous réserve de validation juridique et technique.

5. Formaliser les transitions autorisées et leurs conséquences sur l'admissibilité RAG.

**Réserve majeure :** aucune transition juridique ne doit être activée sans validation de R-JUR.

#### D-05 — Autorité des réviseurs

**Orientation proposée : favorable sous réserves.**

Permissions proposées :

- `sources:verify`
- `corpus:review`
- `legal:approve`
- `legal:revoke`

Principes :

- Seules les personnes juridiquement qualifiées peuvent détenir les permissions d'approbation et de révocation juridique.
- Un administrateur technique ne reçoit aucune autorité juridique par défaut.
- L'authentification renforcée MFA/AAL2 doit être obligatoire pour les décisions juridiques.
- Toute habilitation doit être nominative, traçable et révocable.
- Les conflits d'intérêts doivent être déclarés.

**Réserve :** R-JUR doit établir les critères de qualification et R-SEC doit valider leur application technique.

Validation obligatoire : R-JUR et R-SEC.

#### D-06 — Rôles de base de données, RLS et permissions

**Orientation proposée : favorable sous réserves.**

- Abandonner l'identité applicative `postgres` disposant de privilèges excessifs.
- Introduire des rôles distincts pour NestJS, FastAPI, les workers, l'importeur et les opérations administratives.
- Appliquer le principe du moindre privilège.
- Maintenir FastAPI en lecture seule sur les décisions et preuves.
- Tester les droits effectifs avec des rôles distincts sur une instance PostgreSQL locale isolée.
- Vérifier explicitement RLS et les possibilités de contournement.

**Réserve :** les tests locaux ne constituent pas une validation de la configuration Supabase distante.

Validation obligatoire : R-SEC.

#### D-07 — Adaptateur de métadonnées

**Orientation proposée : favorable sous réserves.**

Approuver :

- L'implémentation de `RetrievalEligibilityLookup.findByChunkIds`.
- L'alimentation du revalidator à partir des données persistées.
- Le rejet complet d'une réponse lorsque la revalidation échoue.
- La correction de `LegalChunkEmbeddingRepository.getByChunk` pour inclure `chunk_checksum`.
- L'enregistrement des services `RetrievalEligibilityService` et `RetrievalIntegrationService` dans les modules NestJS.

**Recommandation supplémentaire :** intégrer `preprocessing_version` et `chunker_version` dans l'identité de fraîcheur des embeddings, avec évolution du contrat de métadonnées si nécessaire.

**Limites :** aucun endpoint public, aucune génération de réponse juridique et aucune activation du RAG public dans cette décision.

Validation obligatoire : R-TECH.

#### D-08 — Règles d'éligibilité RAG

**Orientation proposée : favorable sous réserves de validation juridique et IA.**

Les contrôles V1-PROV à V1-FAIL doivent constituer un ensemble minimal de conditions d'éligibilité.

Principes recommandés :

- `in_progress` et `rejected` excluent une source.
- `separate_act` et `reviewed_consolidation` peuvent être admis sous conditions.
- Les relations d'amendement et de remplacement doivent faire l'objet d'une revue de leur effet juridique.
- Les décisions doivent être liées à l'empreinte SHA-256 de la version examinée.
- Les dates de publication, d'entrée en vigueur et d'abrogation doivent être évaluées par rapport à la date de la requête.
- La règle `rag_eligible` ⇔ `decision = eligible` doit être cohérente en TypeScript et Python.
- Les interdictions définies au §5.3 du dossier 81 doivent être conservées.

**Réserve majeure :** l'ensemble des règles doit être validé par un juriste qualifié et par le responsable IA.

Validation obligatoire : R-JUR et R-IA.

#### D-09 — Autorisation d'implémentation locale isolée

**Orientation proposée : NON ACCORDÉE À CE STADE.**

Une autorisation pourra être envisagée uniquement après :

1. Validation de D-01 à D-08.
2. Acceptation écrite des éventuelles réserves.
3. Désignation de A-IMPL.
4. Définition du périmètre et des dépendances autorisés.
5. Définition des restrictions réseau et des tests autorisés.

Périmètre envisagé :

- Nouvelle instance PostgreSQL/pgvector jetable.
- Fixtures synthétiques uniquement.
- Entités et migrations.
- Importeur.
- Adaptateur de métadonnées.
- Tests locaux.

Exclusions absolues :

- Supabase distant.
- Production.
- Données réelles.
- Routes publiques.
- Génération de réponses juridiques.
- Déclaration d'admissibilité de sources.

La décision finale appartient exclusivement à A-IMPL.

#### D-10 — Objectif de restauration AI.2B.7B

**Orientation proposée : à soumettre à R-OPS et R-SEC.**

Recommandations :

- Définir le périmètre de récupération des services gérés par Supabase.
- Déterminer si Vault et les clés doivent être intégrés à l'objectif de récupération.
- Organiser une répétition sur une cible compatible et jetable.
- Expliquer l'écart de 607 entrées annoncées contre 600 listées.
- Définir les critères de réussite.
- Définir les objectifs RPO et RTO à partir des besoins opérationnels et des capacités réelles.

Aucune valeur RPO/RTO ne doit être inventée ou considérée comme approuvée dans cette note.

**Réserve :** AI.3G reste bloquée tant que les exigences de restauration ne sont pas validées et démontrées.

### 3. Synthèse des validations requises

| Décision | Approbateur(s) |
| -------- | -------------- |
| D-01     | R-TECH         |
| D-02     | R-TECH         |
| D-03     | R-TECH + R-SEC |
| D-04     | R-JUR          |
| D-05     | R-JUR + R-SEC  |
| D-06     | R-SEC          |
| D-07     | R-TECH         |
| D-08     | R-JUR + R-IA   |
| D-09     | A-IMPL         |
| D-10     | R-OPS          |

### 4. Portée de la présente note

Cette note exprime les orientations proposées par le responsable du projet. Elle ne remplace pas les fiches individuelles du registre JP-AI3F-GOV-002.

Chaque approbateur doit examiner les sources, remplir sa propre fiche, déclarer ses conflits d'intérêts et produire une validation traçable.

### 5. Décision du responsable du projet

Nom : \_\_\_\_\_\_Jhonsley Desulma\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Fonction : Responsable du projet JuriPredict AI

Décision sur la présente note : \_\_\_\_\_\_\_\_\_Oui\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Date : \_\_\_\_\_\_\_\_\_\_\_\_\_Le 30 novembre 2026\_\_\_\_\_\_\_\_\_\_\_\_\_

Signature ou validation traçable : \_\_\_\_\_\_\_Desulma \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

**Statut de phase maintenu : `AI_3F_BLOCKED_APPROVAL`.**

---

*Révision du 30 novembre 2026 : nom du signataire écrit dans l'ordre « Jhonsley Desulma », orthographe officielle confirmée par le responsable du projet. Aucun autre changement.*
