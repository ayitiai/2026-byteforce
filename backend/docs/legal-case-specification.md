# Spécification — Module LegalCase (JuriPredict)

> Fichier cible : `docs/legal-case-specification.md`
> Stack : NestJS · TypeScript · TypeORM · Supabase PostgreSQL
> Statut : version initiale, à valider après l'audit technique du dépôt (Sprint 0)

---

## 1. Contexte et objectif

JuriPredict est une application d'assistance juridique. Le module **LegalCase** permet à un utilisateur authentifié de décrire un problème juridique en langage naturel, de l'organiser en dossier, puis de demander une analyse juridique approfondie assistée par IA.

**Périmètre du MVP : droit haïtien uniquement.**

## 2. Décisions structurantes

| # | Sujet | Décision |
|---|-------|----------|
| 1 | Création du dossier | Assistée par IA : l'utilisateur décrit son problème, l'IA propose un titre et une catégorie, l'utilisateur confirme ou corrige |
| 2 | Juridiction | Haïti (`HT`), définie côté serveur |
| 3 | Analyse juridique | Déclenchement **manuel** par l'utilisateur (bouton « Analyser mon problème ») |

### Deux opérations IA distinctes (ne jamais les confondre)

| Opération | Rôle | Déclenchement |
|-----------|------|---------------|
| **AI Intake** | Comprendre la description et proposer titre, catégorie, résumé et informations manquantes | À la création du dossier |
| **Legal Analysis** | Examiner le problème juridique, fournir explications et recommandations | Action explicite de l'utilisateur |

## 3. Parcours fonctionnel cible

1. **Décrire son problème** — saisie libre de la situation juridique.
2. **AI Intake** — l'IA extrait les informations utiles et propose titre + catégorie.
3. **Confirmation** — l'utilisateur vérifie et peut corriger les propositions.
4. **Création du dossier** — enregistrement avec propriétaire et juridiction `HT`.
5. **Consultation du dossier** — informations et statut.
6. **Analyse juridique manuelle** — clic sur « Analyser mon problème ».
7. **Résultat** — explication juridique, éléments identifiés, recommandations.

**Règle de résilience :** si l'AI Intake échoue, l'utilisateur conserve sa description et peut réessayer ou compléter manuellement. Une panne IA ne doit jamais entraîner une perte de travail.

## 4. Priorités et Epics

| Epic | Domaine | Priorité |
|------|---------|----------|
| EPIC-01 | Création et AI Intake | P0 |
| EPIC-02 | Gestion des dossiers | P0 |
| EPIC-03 | Classification juridique haïtienne | P0 |
| EPIC-04 | Gestion des statuts | P0 |
| EPIC-05 | Analyse juridique IA | P1 |
| EPIC-06 | Historique des analyses | P1 |
| EPIC-07 | Conversations juridiques | P2 |
| EPIC-08 | Recherche et suivi | P2 |

- **P0** : premier MVP fonctionnel
- **P1** : après validation du MVP
- **P2** : évolutions

---

## 5. Exigences fonctionnelles

### EPIC-01 — Création de dossier et AI Intake (P0)

**US-001 — Soumettre une description juridique**
En tant qu'utilisateur authentifié, je veux décrire mon problème juridique en langage naturel afin de créer un dossier.

Critères d'acceptation :
- L'utilisateur doit être authentifié.
- La description est obligatoire, avec une taille minimale et maximale définie.
- Le backend récupère automatiquement l'identité du propriétaire.
- La juridiction est `HT`.
- Le contenu original est conservé.
- Les données sont validées avant traitement.

**US-002 — Générer les métadonnées du dossier**
En tant qu'utilisateur, je veux que l'IA me propose un titre et une catégorie juridique.

Sortie structurée de l'AI Intake :

| Champ | Exemple |
|-------|---------|
| `suggestedTitle` | Refus de paiement de salaire |
| `suggestedCategory` | `labor_law` |
| `confidence` | 0.92 |
| `summary` | L'utilisateur indique que son employeur ne lui verse plus son salaire. |
| `missingInformation` | Existence d'un contrat de travail |

Critères d'acceptation :
- L'IA reçoit la description et le contexte de juridiction haïtienne.
- Elle retourne une réponse structurée, dont le format est validé par le backend.
- Une catégorie inconnue devient `unclassified`.
- Une faible confiance est signalée.
- L'IA ne doit pas inventer de références juridiques.
- Titre et catégorie restent modifiables par l'utilisateur.

> Le score de confiance est indicatif ; ce n'est pas une mesure de fiabilité juridique.

**US-003 — Confirmer les propositions de l'IA**
Critères d'acceptation :
- Le titre et la catégorie proposés sont affichés.
- L'utilisateur peut modifier le titre et la catégorie.
- La description originale reste inchangée.
- Le dossier n'est enregistré qu'après confirmation.

**US-004 — Gérer l'échec de l'AI Intake**
Critères d'acceptation :
- Une erreur fournisseur ne supprime pas la description.
- L'utilisateur peut réessayer.
- L'utilisateur peut saisir manuellement titre et catégorie.
- L'échec est enregistré sans divulguer de détails internes.
- Aucun dossier incomplet n'est créé en contournant les règles de validation.

### EPIC-02 — Gestion des dossiers (P0)

**US-005 — Consulter mes dossiers**
- Seuls les dossiers du propriétaire sont retournés.
- Les dossiers archivés sont exclus par défaut.
- Résultats paginés, triés par date de création décroissante.

**US-006 — Consulter un dossier**
Informations attendues : titre, description originale, catégorie, juridiction, statut, date de création, dernière modification, état de disponibilité d'une analyse, dernière analyse disponible (si elle existe).

**US-007 — Modifier un dossier**
- Champs modifiables : titre, description, catégorie.
- Champs non modifiables directement : identifiant, propriétaire, juridiction (imposée par le MVP), dates système, statut.
- Une modification de la description après une analyse doit être tracée, pour ne pas présenter une ancienne analyse comme correspondant à la description actuelle.

**US-008 — Archiver un dossier**
- Seul le propriétaire peut archiver.
- La date d'archivage est enregistrée.
- Le dossier est retiré de la liste active ; l'historique est conservé.

**US-009 — Restaurer un dossier**
- Seul le propriétaire peut restaurer.
- Seul un dossier archivé peut être restauré ; l'historique est conservé.

**US-010 — Supprimer un dossier** *(différé)*
Dépend de la définition d'une politique de suppression et de conservation des données. À ne pas implémenter immédiatement : les analyses et conversations futures doivent être prises en compte avant de choisir entre suppression physique et logique.

### EPIC-03 — Classification juridique haïtienne (P0)

```ts
export enum LegalCategory {
  CIVIL_LAW = 'civil_law',
  CRIMINAL_LAW = 'criminal_law',
  LABOR_LAW = 'labor_law',
  COMMERCIAL_LAW = 'commercial_law',
  FAMILY_LAW = 'family_law',
  REAL_ESTATE_LAW = 'real_estate_law',
  ADMINISTRATIVE_LAW = 'administrative_law',
  OTHER = 'other',
  UNCLASSIFIED = 'unclassified',
}
```

**US-011 — Classifier automatiquement**
- L'IA propose une catégorie ; le backend vérifie qu'elle appartient à l'enum.
- Une classification incertaine peut rester `unclassified`.
- La proposition est distinguée d'une catégorie confirmée.

**US-012 — Corriger une classification**
- Seul le propriétaire peut modifier la catégorie ; la modification est persistée.
- La classification initialement proposée peut être conservée dans les métadonnées d'AI Intake.

**US-013 — Définir la juridiction**

```ts
export enum LegalJurisdiction {
  HAITI = 'HT',
}
```

La juridiction est définie **côté serveur** et ne dépend jamais d'une valeur envoyée par le frontend.

> Cette classification est une organisation fonctionnelle du produit, pas une validation officielle des domaines du droit haïtien.

### EPIC-04 — Cycle de vie (P0)

```ts
export enum LegalCaseStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  ARCHIVED = 'archived',
}
```

**US-014 — Gérer le statut du dossier**
- Un dossier est créé avec `PENDING`.
- Le statut est géré côté serveur ; il ne peut pas être envoyé dans un DTO de modification.
- L'archivage est une action métier spécifique.
- L'état d'une analyse IA est indépendant de celui du dossier.
- Le dossier ne passe pas automatiquement à `COMPLETED` parce qu'une réponse IA a été générée.

### EPIC-05 — Analyse juridique par IA (P1)

**US-015 — Déclencher une analyse**
- Utilisateur authentifié et propriétaire du dossier.
- Le dossier possède une description exploitable.
- L'utilisateur déclenche explicitement l'opération.
- Le backend crée une nouvelle exécution d'analyse et retourne un identifiant et un état de traitement.

**US-016 — Générer une analyse structurée**

| Champ | Description |
|-------|-------------|
| `summary` | Résumé du problème |
| `identifiedFacts` | Faits identifiés |
| `legalIssues` | Questions juridiques potentielles |
| `applicableLaw` | Règles juridiques dont les sources ont été vérifiées |
| `explanation` | Explication accessible |
| `recommendations` | Pistes d'action |
| `missingInformation` | Informations nécessaires |
| `sources` | Références vérifiables |
| `disclaimer` | Limites de l'analyse |

L'analyse tient toujours compte du droit haïtien.

**Exigence majeure :** ne jamais laisser l'IA inventer une référence légale. Si les sources fiables ne sont pas disponibles, le système signale cette limite.

**US-017 — Gérer les états de l'analyse**

```ts
export enum LegalAnalysisStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}
```

- Le statut reflète le traitement réel.
- Une erreur ne détruit pas le dossier.
- L'utilisateur peut consulter l'état de l'analyse.
- Une nouvelle analyse n'écrase pas les précédentes.
- Les doublons de requêtes sont contrôlés.

**US-018 — Relancer une analyse**
- Une nouvelle exécution est créée ; l'ancienne reste consultable.
- La nouvelle analyse est associée à la version pertinente de la description.

### EPIC-06 — Historique des analyses (P1)

**US-019 — Consulter les analyses précédentes**
- Triées par date ; chaque analyse a son propre identifiant et peut être consultée individuellement.
- Un utilisateur ne peut jamais accéder aux analyses d'un autre utilisateur.

**US-020 — Garantir la traçabilité**
Conserver : identifiant de l'analyse, identifiant du dossier, version de la description analysée, fournisseur IA, identifiant du modèle, version du prompt, date de traitement, statut, résultat structuré.

### EPIC-07 — Conversations juridiques (P2)

- US-021 — Créer une conversation liée à un dossier
- US-022 — Envoyer un message à l'IA
- US-023 — Consulter l'historique des messages
- US-024 — Reprendre une conversation
- US-025 — Protéger conversations et messages par propriétaire

Les conversations sont rattachées à un dossier et conservent le contexte nécessaire, sans mélanger les conversations de plusieurs utilisateurs.

### EPIC-08 — Recherche et suivi (P2)

- US-026 — Rechercher par titre
- US-027 — Filtrer par catégorie
- US-028 — Filtrer par statut
- US-029 — Trier par date de création ou dernière modification
- US-030 — Consulter l'activité d'un dossier

---

## 6. Architecture technique

### 6.1 Composants backend (proposition cible)

| Domaine | Composants |
|---------|------------|
| Gestion LegalCase | `LegalCaseController`, `LegalCaseService`, `LegalCaseRepository` |
| AI Intake | `LegalIntakeService`, `AIProvider` |
| Classification | `LegalCategory`, `LegalJurisdiction` |
| Analyse IA | `LegalAnalysisController`, `LegalAnalysisService` |
| Conversations | `LegalConversationService`, `LegalMessageService` |
| Sécurité | `AuthGuard`, contrôles de propriété, `RolesGuard` si nécessaire |

> Proposition cible : à confronter aux modules déjà présents dans le dépôt avant implémentation.

### 6.2 Modèle de données

| Entité | Rôle |
|--------|------|
| `UserEntity` | Propriétaire des dossiers |
| `LegalCase` | Description, titre, catégorie, juridiction, statut |
| `LegalAnalysis` | Analyses successives |
| `LegalConversation` | Discussions |
| `LegalMessage` | Messages utilisateur et IA |

Priorité MVP : `UserEntity` et `LegalCase`.

**AI Intake :** pas d'entité dédiée pour le MVP. Les métadonnées utiles (catégorie proposée, confirmation, version du prompt) sont stockées dans `LegalCase`. Une entité `LegalIntake` pourra être créée plus tard pour conserver toutes les tentatives.

### 6.3 Flux de création en deux étapes

**Étape 1 — Suggestions**
`POST /legal-cases/intake` : l'utilisateur envoie sa description ; l'IA retourne titre, catégorie, résumé et informations manquantes. Rien n'est persisté.

**Étape 2 — Confirmation et persistance**
`POST /legal-cases` : l'utilisateur confirme ou corrige ; le backend enregistre le dossier dans Supabase PostgreSQL.

Avantages :
- L'utilisateur garde le contrôle de son dossier.
- Les suggestions IA ne deviennent pas automatiquement des vérités.
- La création est indépendante de l'analyse approfondie.
- L'AI Intake et la persistance se testent séparément.

## 7. Exigences non fonctionnelles

**Sécurité**
- Authentification requise sur tous les endpoints.
- Contrôle de propriété systématique sur chaque ressource.
- Juridiction et statut jamais pilotés par le client.

**Protection de l'AI Intake contre les abus**
- Authentification, limites de taille, rate limiting, contrôle des coûts.

**Fiabilité IA**
- Validation stricte du format des réponses IA.
- Aucune référence légale inventée ; limites signalées si les sources manquent.
- Erreurs fournisseur journalisées sans fuite de détails internes.

**Données**
- Migrations contrôlées ; synchronisation automatique TypeORM désactivée en production.
- Politique de suppression/conservation à définir avant US-010.

**Documentation et qualité**
- Endpoints documentés avec Swagger.
- Tests unitaires et e2e.

## 8. Plan d'implémentation

| Sprint | Travail | Livrable |
|--------|---------|----------|
| 0 | Audit du projet et validation des règles métier | Architecture validée |
| 1 | Entité, relations, enums et migrations | Modèle `LegalCase` |
| 2 | DTO, repository, service et CRUD | API `LegalCase` |
| 3 | Ownership, guards, validation et tests | API sécurisée |
| 4 | AI Intake et confirmation des suggestions | Création assistée par IA |
| 5 | `LegalAnalysis` et intégration IA | Analyse juridique manuelle |
| 6 | Historique des analyses et résilience | Suivi des analyses |

Conversations et recherche avancée : après ces sprints.

## 9. Conditions de validation du MVP

- [ ] Un utilisateur peut soumettre une description juridique.
- [ ] L'AI Intake génère un titre et une catégorie structurés.
- [ ] L'utilisateur peut corriger les suggestions.
- [ ] Le dossier est enregistré avec la juridiction `HT`.
- [ ] Le propriétaire est déterminé par l'authentification.
- [ ] Un utilisateur ne peut pas accéder aux dossiers d'un autre utilisateur.
- [ ] Le CRUD fonctionne correctement.
- [ ] Les statuts sont contrôlés côté serveur.
- [ ] L'archivage et la restauration fonctionnent.
- [ ] Les tests unitaires et e2e passent.
- [ ] Swagger documente les endpoints.
- [ ] Les migrations sont contrôlées et la synchronisation automatique est désactivée en production.

## 10. Méthode de travail avec OpenCode

Structure recommandée à la racine du projet :

```
predict/
├── AGENTS.md                         # règles permanentes de développement
├── docs/
│   ├── legal-case-specification.md   # ce document
│   └── legal-case-backlog.md         # tâches et ordre de réalisation
└── src/
```

Principe : traiter **une User Story à la fois**, avec ses critères d'acceptation, plutôt que de demander « développer tout LegalCase ».

**Première tâche : audit uniquement (aucune modification)**
Vérifier : entité `LegalCase` et relations avec `UserEntity`, enums et statuts, DTO et validations, controller/service/repository, authentification et vérification de propriété, migrations et configuration TypeORM, problèmes de conception. Comparer avec le backlog, présenter un rapport technique et proposer le premier lot de tâches. Attendre validation avant toute modification.