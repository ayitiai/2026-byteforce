# Architecture technique — démonstration JuriPredict

## 1. Vue d'ensemble

```mermaid
flowchart LR
    U[Navigateur<br/>React 19 + Vite<br/>localhost:5174]
    S[(Supabase Auth<br/>cloud)]
    N[API publique NestJS<br/>127.0.0.1:3000<br/>/api/v1]
    F[Moteur IA privé FastAPI<br/>127.0.0.1:8000<br/>/internal/v1]
    P[(PostgreSQL 17 + pgvector<br/>127.0.0.1:55433<br/>schéma demo)]
    O[Ollama · qwen2.5:3b<br/>127.0.0.1:11434]
    W[faster-whisper small<br/>dans le processus FastAPI]
    E[E5-small multilingue<br/>dans le processus FastAPI]

    U -- "connexion" --> S
    U -- "Bearer JWT Supabase" --> N
    N -- "vérifie le JWT" --> S
    N -- "Bearer jeton de service<br/>(boucle locale, hôtes et ports autorisés)" --> F
    F --> E
    F -- "lecture seule" --> P
    F -- "JSON schema" --> O
    F --> W
```

**Règles de frontière :**
- Le navigateur ne parle **jamais** au moteur IA ni à la base.
- Le moteur IA refuse toute requête sans le jeton de service. Il n'écoute que sur `127.0.0.1`.
- Le mode démo (`AI_ENGINE_DEMO_MODE=unverified_local_demo`) est refusé en production.
- L'URL Ollama doit être en boucle locale.
- Aucun secret dans le frontend : seules l'URL Supabase et la clé publique « anon » y figurent.

## 2. Parcours d'une question

```mermaid
sequenceDiagram
    participant UI as Frontend
    participant API as NestJS
    participant AI as FastAPI (démo)
    participant DB as PostgreSQL
    participant LLM as Qwen (Ollama)

    UI->>API: POST /api/v1/answers (JWT)
    API->>API: AuthGuard, validation, limite de taille
    API->>AI: POST /internal/v1/answers (jeton de service, délai max 300 s)
    alt question sur un autre pays
        AI-->>API: abstention immédiate (insufficient_evidence)
    else
        opt question en créole
            AI->>LLM: traduction FR pour la recherche
        end
        AI->>AI: routage de corpus (mention explicite) et embedding E5
        AI->>DB: recherche hybride (vecteurs + plein texte, fusion RRF, articles explicites en tête), équilibrée entre corpus si globale
        AI->>LLM: 4 passages numérotés [S1..S4], réponse JSON contrainte
        AI->>AI: contrôle des citations, renumérotation, avertissements de statut
        opt réponse attendue en créole mais rédigée en français
            AI->>LLM: traduction, conservée seulement si marqueurs et nombres identiques
        end
        AI-->>API: réponse, citations (chunk_id), avertissements, limites
    end
    API->>DB: résolution et vérification des citations (passage, page, extrait)
    API-->>UI: réponse + sources détaillées
```

## 3. Garde-fous et emplacement dans le code

| Garde-fou | Où |
|---|---|
| Abstention sur un droit étranger | `ai-engine/app/demo/answer.py` (`_FOREIGN`) |
| Routage de corpus et recherche globale équilibrée | `answer.py` (`route_corpora`, `_search`) |
| Citations limitées aux sources fournies, renumérotation | `answer.py` |
| Article mentionné sans être cité : `unsupported_reference` | `answer.py` |
| Code pénal de 2020 « publié mais non en vigueur » : phrase d'introduction et avertissement `not_in_force` | `answer.py` (`PENAL_FRAMING`, `NOT_IN_FORCE_WARNING`) |
| Article constitutionnel modifié en 2011/2012 : `amended_article` | `answer.py` (`AMENDED_2012_ARTICLES`) |
| Sortie JSON contrainte, rejet si tronquée ou malformée | `ai-engine/app/demo/llm.py` |
| Vérification des citations côté API publique | `backend/src/modules/public-api/public-api.service.ts` |
| Statuts « revu » ou « vérifié » interdits | `ai-engine/demo/schema.sql` (contraintes `CHECK`) |
| SHA-256 des PDF sources avant indexation | `ai-engine/scripts/build_demo_index.py` |

## 4. Données indexées

| Corpus | Source | Extraction | Passages |
|---|---|---|---|
| `CONSTITUTIONAL_RAG` | Constitution de 1987, PDF de la DGB | Couche texte du PDF, découpage par article (`legal-article-regex-v2`) | 460 |
| `PENAL_RAG` | Code pénal, décret du 11 mars 2020 (copie de 214 pages) | OCR Tesseract `fra`, attribution des articles d'après la géométrie des mots (deux colonnes) | 1 011, dont 150 non attribués |

Les embeddings sont liés au modèle et à sa révision (E5-small, révision `fd1525a9…`). Ils portent aussi une empreinte du texte.

## 5. Performance (portable i5-6300U, 2 cœurs, CPU seul)

| Étape | Avant | Après | Changement |
|---|---|---|---|
| Embedding de la question | 34 000 ms (chargement à froid) | 30–50 ms | Préchargement E5 au démarrage |
| Recherche hybride | 130–250 ms | 30–180 ms | — |
| Génération (question jury) | 103 s | 85–90 s (31 s si le prompt est en cache) | Moins de bruit, passages plafonnés, `keep_alive` 30 min |
| Bout en bout (question jury) | 137,5 s | 85–90 s | — |
| Transcription de 4 s d'audio | 5,0 s | 5,0 s | — |

La génération domine : environ 30 jetons/s en lecture du prompt et 6 à 7 jetons/s en écriture. Détail des mesures : `docs/hackathon/02_STABILIZATION_REPORT.md` et `docs/hackathon/evidence/`.
