# JuriPredict AI — Cartographie de l'architecture réelle

**Date :** 3 décembre 2026. **Base auditée :** `main` @ `3e5b2ea`, plus la branche `feat/ai-response-streaming` (`0d56efa`, non fusionnée).

**Méthode :** lecture du code, des migrations et des tests, mesures locales en lecture seule. Aucun code n'a été modifié.

## 1. Organisation du dépôt

| Dossier | Contenu réel |
|---|---|
| `frontend/` | React 19 + Vite, JavaScript/JSX (pas de TypeScript, par décision). Assistant, bibliothèque, ressources, Control Center `/admin`. |
| `backend/` | NestJS (TypeScript), TypeORM, Supabase Auth. API publique `/api/v1`. |
| `ai-engine/` | FastAPI (Python 3.13), moteur privé : embeddings E5, recherche, génération Ollama, Whisper, OCR et indexation (scripts). |
| `supabase/` | `config.toml` de la pile locale de tests e2e uniquement. Ce n'est pas un second projet. |
| `demo/` | Scripts de démo locale, dossier jury. |
| `docs/` | Audits, rapports hackathon, architecture. |
| `ai-engine/docs/` | Gouvernance AI.3F (81 à 92), vérification juridique, audits. |

## 2. Architecture réelle (démo locale actuelle)

```mermaid
flowchart LR
    subgraph Navigateur
        FE[React / Vite<br/>localhost:5174]
    end
    subgraph Cloud
        SA[(Supabase Auth)]
        SDB[(Supabase Postgres us-east-1<br/>12 tables, RLS sans politique,<br/>VIDE : aucun corpus)]
    end
    subgraph Poste local
        API[NestJS 127.0.0.1:3000<br/>AuthGuard, RBAC, AAL2]
        ENG[FastAPI privé 127.0.0.1:8000<br/>jeton de service]
        PG[(Postgres Docker 127.0.0.1:55433<br/>schéma demo : 2 sources,<br/>1 471 passages, 1 471 embeddings<br/>+ tables public migrées, vides)]
        OL[Ollama 127.0.0.1:11434<br/>qwen2.5:3b, 1.5b, llama3.2:3b]
        E5[E5-small, en processus]
        WH[faster-whisper small, en processus]
    end
    FE -- "login PKCE (clé anon)" --> SA
    FE -- "Bearer JWT" --> API
    API -- "getUser + getClaims" --> SA
    API -- "TypeORM (démo : base locale)" --> PG
    API -. "TypeORM (cible : Supabase, rôle postgres)" .-> SDB
    API -- "HTTP + jeton de service,<br/>liste d'hôtes et de ports" --> ENG
    ENG -- "lecture seule, boucle locale *_test uniquement" --> PG
    ENG --> E5
    ENG --> WH
    ENG -- "JSON schema, stream" --> OL
```

**Écart principal avec l'architecture cible :**
- Le RAG fonctionne **uniquement** sur le schéma `demo` d'une base Docker locale.
- La base Supabase a son schéma, mais aucun corpus ni embedding.
- Le moteur IA refuse toute base qui n'est pas locale et nommée `*_test`.

## 3. Flux d'une question

```mermaid
sequenceDiagram
    participant UI as React
    participant N as NestJS
    participant F as FastAPI
    participant DB as Postgres (demo)
    participant L as Ollama
    UI->>N: POST /api/v1/answers (ou /answers/stream si activé)
    N->>N: AuthGuard, DTO, limite de débit
    N->>F: POST /internal/v1/answers[/stream]
    F->>F: garde « droit étranger », cache, routage de corpus
    opt créole
        F->>L: traduction de la question en français
    end
    F->>DB: recherche hybride (E5 + plein texte, RRF), équilibrée entre corpus
    F->>L: 4 passages, sortie JSON contrainte
    F->>F: citations ⊆ sources, filtre de citations E5, avertissements de statut, abstention
    F-->>N: AnswerResponse
    N->>DB: résolution des citations (demo.chunk), jamais « vérifié »
    N-->>UI: réponse et sources
```

## 4. Dépendances et couplages

| Couplage | Constat | Risque |
|---|---|---|
| NestJS ↔ FastAPI | Contrat strict des deux côtés : Pydantic `StrictContract` et types TS `AIAnswerResponse`. UUID de passages obligatoires. Codes d'erreur traduits par NestJS. | Faible. Duplication manuelle des schémas, sans génération de code. |
| Trois mécanismes d'éligibilité des sources | `RetrievalEligibilityService` (route privée `/retrieve`) ; contrôle hérité `verificationStatus = 'validated'` (route `/answers` hors démo) ; `verifyDemoCitations` (démo, toujours non vérifié) | **Moyen** : règles divergentes possibles entre routes |
| Deux pipelines RAG | `app/retrieval` (schéma `public`, cible, non alimenté) et `app/demo` (schéma `demo`, seul opérationnel) | **Élevé** : la logique mûrie en démo (routage, équilibrage, filtre, avertissements) n'existe pas dans le pipeline cible |
| Fournisseur IA de `legal-intake` | `UnavailableAIProvider` ; `AI_PROVIDER`, `AI_API_KEY` et `AI_MODEL` sont configurables mais inutilisés | Faible : fonctionnalité non branchée |
| Configuration | NestJS : `registerAs('configuration')`. Moteur : `Settings` et `DemoSettings` par variables d'environnement. Frontend : `config.js` et `runtimeOptions.js` (`VITE_*`, aucun secret). | Faible |
| Indépendance des services | Chaque service démarre et se teste seul. Le moteur peut être remplacé derrière son contrat. | Évolutivité correcte |

## 5. Risques architecturaux

1. **Pipeline cible non alimenté.** Il faut faire converger `app/demo` vers `app/retrieval`, sur Supabase, avant toute mise en service réelle.
2. **NestJS se connecte avec le rôle `postgres` (`BYPASSRLS`).** La RLS ne protège donc pas contre une faille applicative.
3. **Règles d'éligibilité non unifiées.**
4. **Moteur à un seul processus, sur CPU.** La concurrence n'est pas mesurée ; Ollama traite les générations en série.
5. **Pas de retry ni de circuit breaker** vers le moteur IA ou Supabase. `AI_MAX_RETRIES` est défini mais inutilisé.
