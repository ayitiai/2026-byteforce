# JuriPredict — Backlog d'implémentation

> Fichier cible : `docs/juripredict-backlog.md`
> Référence : `docs/legal-case-specification.md`
> Stack : NestJS · TypeScript · TypeORM · Supabase PostgreSQL

---

## 1. Conventions

**Identifiants :** `T-<sprint>.<numéro>` (ex. `T-2.3`). Chaque tâche référence les User Stories (`US-xxx`) de la spécification.

**Tailles :** S (≤ ½ jour) · M (≈ 1 jour) · L (2 à 3 jours). Une tâche L doit être découpée si possible.

**Définition de « terminé » (DoD) pour toute tâche :**
- Le code respecte `AGENTS.md`.
- Les critères d'acceptation des US concernées sont satisfaits.
- Tests unitaires ajoutés ou mis à jour ; tests e2e si un endpoint est touché.
- Swagger à jour pour tout endpoint modifié.
- Migration fournie si le schéma change (jamais de synchronisation automatique).
- Aucun contenu de dossier dans les logs.
- Revue et validation avant de passer à la tâche suivante.

**Règle de travail avec OpenCode :** une tâche (ou une US) à la fois, validation humaine entre chaque.

## 2. Hypothèses retenues (à confirmer, voir spécification §13)

| Décision | Hypothèse de travail |
|----------|----------------------|
| Analyse dans le MVP | P0, avec plan d'action |
| Traitement de l'analyse | Asynchrone |
| Langue au lancement | Français ; créole en Phase 2 |
| Prédiction d'issue | Exclue du MVP |
| Corpus | Restreint aux domaines prioritaires, sources officielles vérifiées |
| Suppression | À la demande de l'utilisateur, politique de rétention à finaliser avant lancement |

Si une hypothèse change, seules les tâches indiquées en « impacte » sont à revoir.

## 3. Vue d'ensemble

| Sprint | Objectif | Livrable | Epics |
|--------|----------|----------|-------|
| 0 | Audit et cadrage | Rapport technique, décisions | Tous |
| 1 | Modèle de données | `LegalCase` + révisions + migrations | 02, 03, 04 |
| 2 | API dossiers | CRUD fonctionnel | 02, 03, 04 |
| 3 | Sécurité et qualité de base | API sécurisée et testée | 02, 11 |
| 4 | AI Intake | Création assistée par IA | 01, 08, 09 |
| 5 | Base de connaissances | Récupération de passages sourcés | 07 |
| 6 | Analyse et plan d'action | **MVP Guidance** | 05, 08 |
| 7 | Fiabilité | Historique, feedback, évaluation | 10, 12 |
| 8 | Précision | Clarification, créole, suivi des étapes | 06, 09 |

---

## Sprint 0 — Audit et cadrage

**Objectif :** comprendre l'existant et verrouiller les règles avant d'écrire du code.

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-0.1 | Auditer le module `LegalCase` existant (entité, DTO, controller, service, repository, guards, migrations, config TypeORM) | — | M | — | Rapport technique écrit, sans modification de code |
| T-0.2 | Comparer l'existant avec la spécification v2 | — | S | T-0.1 | Tableau écarts / réutilisable / à refaire |
| T-0.3 | Vérifier la configuration TypeORM : `synchronize` désactivé hors développement, stratégie de migrations | US-020 | S | T-0.1 | Décision consignée |
| T-0.4 | Vérifier l'authentification (Supabase Auth ou custom) et la récupération de l'identité propriétaire | US-001 | S | T-0.1 | Mécanisme documenté |
| T-0.5 | Choisir le fournisseur IA, la région d'hébergement et les conditions de rétention des données | US-048, US-049 | M | — | ADR rédigé |
| T-0.6 | Définir la politique de suppression et de rétention | US-010 | S | — | ADR rédigé |
| T-0.7 | Créer `AGENTS.md` et le dossier `docs/decisions/` | — | S | — | Fichiers présents |
| T-0.8 | Établir la liste des domaines prioritaires et des sources officielles du corpus ; désigner le vérificateur juridique | US-034 | M | — | Liste validée |

**Sortie du sprint :** architecture validée et décisions ouvertes tranchées ou planifiées.

---

## Sprint 1 — Modèle de données

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-1.1 | Créer les enums `LegalCategory`, `LegalJurisdiction`, `LegalCaseStatus` | US-011, US-013, US-014 | S | S0 | Enums exportés, utilisés par l'entité |
| T-1.2 | Créer l'entité `LegalCase` : titre, description, catégorie, juridiction (`HT`), statut (`pending`), langue, urgence, métadonnées d'intake (catégorie proposée, confirmée, version du prompt), dates, `archivedAt` | US-001, US-006 | M | T-1.1 | Entité conforme, relation avec `UserEntity` |
| T-1.3 | Créer l'entité `LegalCaseRevision` (versions de description) | US-007 | M | T-1.2 | Révision initiale créée avec le dossier |
| T-1.4 | Migrations (création des tables, index sur propriétaire, statut, date de création) | — | M | T-1.2, T-1.3 | Migration appliquée et réversible |
| T-1.5 | Tests de l'entité et des contraintes (non-null, valeurs d'enum, relations) | — | S | T-1.4 | Tests verts |

---

## Sprint 2 — API dossiers

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-2.1 | DTO de création, modification et listing avec validation (bornes de description, interdiction de `status`, `jurisdiction`, `ownerId`) | US-001, US-007, US-014 | M | S1 | DTO rejetant les champs interdits |
| T-2.2 | `LegalCaseRepository` (requêtes filtrées par propriétaire, pagination, tri décroissant, exclusion des archivés) | US-005 | M | S1 | Requêtes testées |
| T-2.3 | `LegalCaseService` : création (juridiction et statut serveur, propriétaire issu de l'authentification) | US-001, US-013, US-014 | M | T-2.1, T-2.2 | Dossier créé avec valeurs serveur |
| T-2.4 | Consultation d'un dossier et liste paginée | US-005, US-006 | M | T-2.3 | Endpoints opérationnels |
| T-2.5 | Modification avec création de révision à chaque changement de description | US-007 | M | T-2.3 | Révision créée, ancien texte conservé |
| T-2.6 | Archivage et restauration (actions métier dédiées) | US-008, US-009 | M | T-2.3 | Règles propriétaire et état respectées |
| T-2.7 | Correction de catégorie (conserver la proposition initiale) | US-012 | S | T-2.5 | Proposition initiale préservée |
| T-2.8 | Documentation Swagger des endpoints | — | S | T-2.4 à T-2.7 | Swagger complet |

---

## Sprint 3 — Sécurité et qualité de base

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-3.1 | `AuthGuard` sur toutes les routes du module | US-001 | S | S2 | Accès anonyme refusé |
| T-3.2 | Contrôle de propriété centralisé (guard ou service dédié) | US-005 à US-009 | M | T-3.1 | Accès au dossier d'autrui refusé (réponse non révélatrice) |
| T-3.3 | Tests e2e d'isolation entre deux utilisateurs sur tous les endpoints | — | M | T-3.2 | Aucun accès croisé possible |
| T-3.4 | Rate limiting global et configuration des plafonds | US-048 | S | T-3.1 | Limites actives et testées |
| T-3.5 | Journalisation sûre (aucun contenu de dossier dans les logs) et filtre d'exceptions | US-050 | M | S2 | Revue des logs effectuée |
| T-3.6 | Suppression d'un dossier selon la politique T-0.6 | US-010 | M | T-3.2, T-0.6 | Suppression effective des données liées |
| T-3.7 | Vérification RLS Supabase cohérente avec les contrôles backend | US-051 | M | T-3.2 | Politiques documentées et testées |
| T-3.8 | Pipeline de tests (unitaires + e2e) en intégration continue | — | M | — | Pipeline vert |

---

## Sprint 4 — AI Intake

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-4.1 | Interface `AIProvider` et implémentation pour le fournisseur retenu (timeouts, nombre d'essais, gestion d'erreurs) | US-002 | L | T-0.5 | Fournisseur interchangeable par injection |
| T-4.2 | Gestion des prompts versionnés (registre, identifiant de version enregistré avec chaque résultat) | US-057 | M | T-4.1 | Version tracée |
| T-4.3 | Schéma de sortie de l'Intake et validation stricte (catégorie, confiance, langue, urgence) | US-002, US-011 | M | T-4.1 | Sortie invalide rejetée proprement |
| T-4.4 | `LegalIntakeService` et `POST /legal-cases/intake` (sans persistance) | US-002 | M | T-4.3 | Suggestions retournées |
| T-4.5 | Minimisation des données envoyées (aucune identité du compte) et traitement de l'entrée comme donnée non fiable | US-048, US-044 | M | T-4.4 | Revue de la charge utile envoyée |
| T-4.6 | Détection de base de l'urgence et réponse associée | US-039 | M | T-4.4 | `urgencyLevel` renseigné |
| T-4.7 | Flux de confirmation : création du dossier avec valeurs confirmées | US-003 | M | T-4.4, S2 | Proposition et valeur confirmée distinguées |
| T-4.8 | Gestion d'échec : conservation de la description, réessai, saisie manuelle | US-004 | M | T-4.4 | Aucun travail perdu en cas de panne |
| T-4.9 | Rate limiting et plafond de coût spécifiques à l'Intake | US-048 | S | T-4.4 | Limites actives |
| T-4.10 | Tests avec fournisseur simulé (réponses valides, invalides, timeout) | — | M | T-4.8 | Tests verts |

---

## Sprint 5 — Base de connaissances

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-5.1 | Modèle `LegalSource` et `LegalSourceChunk` (titre, type, date, statut en vigueur, source, domaine, version) | US-034, US-037 | M | S1 | Migration appliquée |
| T-5.2 | Pipeline d'import du corpus (découpage par article ou section) | US-034, US-035 | L | T-5.1, T-0.8 | Premiers textes importés |
| T-5.3 | Indexation de recherche (full-text, et vectorielle si retenue, p. ex. `pgvector`) | US-035 | L | T-5.2 | Recherche fonctionnelle |
| T-5.4 | Service de récupération de passages avec identifiants citables | US-036 | M | T-5.3 | Passages retournés avec références |
| T-5.5 | Gestion des versions et des textes abrogés | US-037 | M | T-5.1 | Textes non en vigueur non cités |
| T-5.6 | Détection des lacunes (aucun passage pertinent) | US-038 | S | T-5.4 | Signalement `ungrounded` possible |
| T-5.7 | Vérification juridique du corpus importé par le vérificateur désigné | US-034 | M | T-5.2 | Validation consignée |

*Impacte si l'hypothèse « corpus restreint » change : T-5.2, T-5.3, T-5.7.*

---

## Sprint 6 — Analyse et plan d'action (MVP Guidance)

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-6.1 | Entité `LegalAnalysis` (statut, résultat structuré, traçabilité : modèle, prompt, révision, version du corpus) | US-017, US-020 | M | S1 | Migration appliquée |
| T-6.2 | Schéma de résultat d'analyse (explication, plan d'action, risques, quand consulter un avocat, sources, `groundingStatus`, disclaimer) et validation stricte | US-016 | M | T-6.1, T-4.2 | Sortie invalide rejetée |
| T-6.3 | File de traitement asynchrone et worker (états `pending`, `processing`, `completed`, `failed`) | US-017 | L | T-6.1 | Cycle de vie réel respecté |
| T-6.4 | Idempotence et contrôle des doublons de requêtes | US-017 | M | T-6.3 | Double clic sans double analyse |
| T-6.5 | Endpoint `POST /legal-cases/:id/analyses` (propriétaire, description exploitable, déclenchement explicite) | US-015 | M | T-6.3 | Retourne `analysisId` et statut |
| T-6.6 | Orchestration : récupération des passages, génération, validation du schéma | US-016 | L | T-5.4, T-6.2 | Analyse complète de bout en bout |
| T-6.7 | Vérification des sources : toute référence non retrouvée dans les passages est retirée ; calcul de `groundingStatus` | US-016, US-038 | M | T-6.6 | Aucune source inventée dans les sorties |
| T-6.8 | Garde-fous : réponse d'urgence prioritaire, limites de l'IA, hors périmètre | US-040, US-042, US-043 | M | T-6.6, T-4.6 | Comportements testés |
| T-6.9 | Relance d'analyse liée à la révision courante ; indication « potentiellement obsolète » | US-018 | M | T-6.5 | Anciennes analyses conservées |
| T-6.10 | Consultation de l'état et du résultat d'une analyse | US-017 | S | T-6.5 | Endpoint opérationnel |
| T-6.11 | Gestion des échecs, délais d'expiration et analyses bloquées | US-017 | M | T-6.3 | Échec propre, dossier intact |
| T-6.12 | Tests e2e du parcours complet (décrire → confirmer → analyser → résultat) | — | M | T-6.10 | Parcours vert |

**Jalon : MVP Guidance** — l'utilisateur obtient une explication et un plan d'action sourcés, ou un signalement clair de la limite.

---

## Sprint 7 — Fiabilité

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-7.1 | Historique : liste et détail des analyses d'un dossier | US-019 | M | S6 | Isolation par propriétaire testée |
| T-7.2 | Journal d'audit des actions sensibles | US-050 | M | S3 | Actions tracées sans contenu sensible |
| T-7.3 | Feedback utilisateur sur une analyse (utile / pas utile + motif) | US-054 | M | S6 | Retours enregistrés |
| T-7.4 | Jeu de référence de situations types validé par des juristes | US-053 | L | T-0.8 | Jeu validé |
| T-7.5 | Exécution automatisée du jeu de référence à chaque changement de prompt, modèle ou corpus | US-053 | M | T-7.4 | Résultats comparés et seuil défini |
| T-7.6 | Indicateurs : taux d'échec, latence, coût par analyse, part d'analyses `grounded`, retours négatifs | US-056 | M | S6 | Tableau de suivi disponible |
| T-7.7 | File de revue humaine des cas signalés | US-055 | M | T-7.3 | Cas remontés et traités |
| T-7.8 | Export des données utilisateur | US-052 | M | S3 | Export complet et sécurisé |

---

## Sprint 8 — Précision

| ID | Tâche | US | Taille | Dépend de | Critères de fin |
|----|-------|----|--------|-----------|-----------------|
| T-8.1 | Entité et flux de clarification (questions issues de `missingInformation`, limite de tours) | US-031, US-032 | L | S6 | Questions et réponses stockées |
| T-8.2 | Analyse tenant compte des précisions et indiquant ce qui a changé | US-033 | M | T-8.1 | Différence visible entre analyses |
| T-8.3 | Support du créole : détection, réponses, jeu de référence dédié | US-045, US-046, US-047 | L | T-7.4 | Qualité validée par des locuteurs natifs |
| T-8.4 | Suivi des étapes du plan d'action (`LegalActionStep`) | US-018b | M | S6 | Étapes cochables et persistées |
| T-8.5 | Statuts pilotés par l'utilisateur (`in_progress`, `completed`) | US-014 | S | S2 | Transitions contrôlées côté serveur |

---

## Phases suivantes (hors sprints détaillés)

| Phase | Contenu |
|-------|---------|
| Phase 3 | Conversations (EPIC-13), recherche et filtres (EPIC-14), rappels de délais |
| Phase 4 | Génération de documents guidés, orientation vers avocats et aide juridique (EPIC-15) |
| Phase 5 | Autres juridictions, canaux additionnels, mode faible bande passante |

---

## Annexe A — Prompt OpenCode du Sprint 0 (audit uniquement)

```
Nous allons commencer le développement de JuriPredict, une solution IA où
l'utilisateur explique sa situation juridique en langage naturel et l'IA lui
explique ce qu'il doit faire (droit haïtien pour le MVP).

Lis attentivement :
- AGENTS.md
- docs/legal-case-specification.md
- docs/juripredict-backlog.md

Agis comme un Senior Backend Engineer spécialisé en NestJS, TypeScript,
TypeORM et Supabase.

Pour cette première intervention, réalise uniquement l'audit technique du
Sprint 0 (tâches T-0.1 à T-0.4). Ne crée aucun fichier et ne modifie aucun code.

Vérifie :
1. L'entité LegalCase et ses relations avec UserEntity.
2. Les enums et statuts existants.
3. Les DTO et leurs validations (en particulier : le client peut-il envoyer
   status, jurisdiction ou ownerId ?).
4. Le controller, le service et le repository.
5. L'authentification et la vérification de propriété.
6. Les migrations et la configuration TypeORM (synchronize en production ?).
7. La gestion des logs et des erreurs (du contenu de dossier fuit-il ?).
8. Les éventuels problèmes de conception.

Compare l'existant avec la spécification v2 et présente :
- un rapport technique détaillé ;
- un tableau « conforme / à modifier / manquant » ;
- les risques identifiés ;
- le premier ensemble de tâches à implémenter, avec leurs dépendances.

Attends ma validation avant toute modification.
```

## Annexe B — Modèle de prompt pour les tâches suivantes

```
Lis AGENTS.md, docs/legal-case-specification.md et docs/juripredict-backlog.md.

Réalise uniquement la tâche T-<x.y> : <intitulé>.
User Stories concernées : <US-xxx>.

Contraintes :
- Respecte les critères d'acceptation de la spécification.
- Ne touche pas aux autres tâches.
- Ajoute les tests unitaires (et e2e si un endpoint est concerné).
- Mets à jour Swagger et fournis une migration si le schéma change.
- N'enregistre aucun contenu de dossier dans les logs.

Avant d'écrire du code, présente ton plan et attends ma validation.
À la fin, liste les fichiers modifiés et la façon de vérifier le résultat.
```