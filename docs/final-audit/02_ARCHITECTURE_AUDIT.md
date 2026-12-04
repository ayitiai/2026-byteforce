# 02 — Audit d'architecture

Date : 3 décembre 2026. Méthode : lecture du code des trois services. Les constats marqués **VÉRIFIÉ** l'ont été dans le code ou par une exécution pendant cet audit.

## 1. Chemin d'exécution réel

```text
Navigateur (React 19, http://localhost:5174)
  │  Supabase Auth (navigateur ↔ projet Supabase distant) → jeton d'accès (JWT)
  │  Authorization: Bearer <JWT>
  ▼
API publique NestJS 12 (127.0.0.1:3000, /api/v1)
  │  ThrottlerGuard global (100 req/min) + limites propres à chaque route
  │  AuthGuard : supabase.auth.getUser + getClaims (signature, expiration, sub identiques)
  │  Admin : RolesGuard + PermissionsGuard (app_metadata) + MfaGuard (aal2)
  │  Citations : complétées depuis la base (titre, article, page, statut), jamais par le modèle
  │  Authorization: Bearer <AI_ENGINE_SERVICE_TOKEN>  (boucle locale uniquement)
  ▼
Moteur IA FastAPI (127.0.0.1:8000, /internal/v1)
  │  jeton de service comparé par hmac.compare_digest
  │  1. traduction de la question créole → français (OpenAI si crédit, sinon modèle local)
  │  2. embedding E5-small de la question
  │  3. recherche hybride : vecteurs pgvector + plein texte français + fusion RRF,
  │     routage par corpus, équilibrage entre corpus, 4 passages
  │  4. génération JSON avec qwen2.5:3b (Ollama 127.0.0.1:11434), streamée ou non
  │  5. filtrage des citations : marqueurs [S#] valides + ancrage E5 (citation_grounding)
  │  6. avertissements : non en vigueur, article modifié en 2011, référence non prise en charge…
  │  7. traduction de la réponse → créole (OpenAI si crédit, sinon modèle local)
  │  8. cache en mémoire (1 h, 64 entrées, clé = question + réglages)
  ▼
PostgreSQL 17 + pgvector (Docker 127.0.0.1:55433, schéma demo : 1 471 fragments)

Voix (NestJS → fournisseurs externes, clés côté serveur) :
  créole  : Lambbi /api/tts et /api/asr (repli : Whisper local)
  français : OpenAI audio (conversation vocale uniquement ; repli : Whisper local, voix du navigateur)
Export Word/PDF : entièrement dans le navigateur (docx, jspdf), sans appel au serveur
Analyse de document : NestJS (multipart, 10 Mo) → moteur IA (extraction PDF/DOCX/TXT/MD, OCR des 3 premières pages) → même pipeline RAG
```

## 2. Frontend

| Domaine | Implémentation constatée | Statut |
|---|---|---|
| Routage | React Router 7 ; pages publiques dans `Layout`, application dans `AppShell` ; chargement différé (lazy) des routes | VÉRIFIÉ (code, tests) |
| Authentification | Supabase dans le navigateur ; jeton ajouté par `services/http.js` | VÉRIFIÉ (code) ; parcours connecté **NON TESTÉ** dans un navigateur |
| État | Zustand ; conversations dans `localStorage` (navigateur uniquement, aucune persistance serveur) | VÉRIFIÉ |
| Communication API | `apiRequest` / `apiStream` centralisés : délais, annulation, messages en français | VÉRIFIÉ |
| Chat et streaming | `useChat` ; le texte provisoire est remplacé par la réponse `complete` validée ; repli sur `/answers` si le serveur répond 404 | VÉRIFIÉ (code et tests unitaires) |
| Citations | `CitationCard`, `SourcePreview`, `normalizeCitation` ; statut juridique affiché, jamais déduit | VÉRIFIÉ (code) |
| Langues | Interface en français et en créole (`i18n.ht.js`) ; langue de réponse `fr` ou `ht` | VÉRIFIÉ |
| Voix | Dictée (navigateur ou serveur), lecture à voix haute (Lambbi pour le créole), conversation vocale (branche `feat/voice-conversation`) | Voir le rapport 06 |
| Export | `lib/answerDocument.js`, imports dynamiques | Tests unitaires ; **NON TESTÉ** dans un navigateur |
| Analyse de document | Pièce jointe dans le compositeur, **toujours visible**, sans option pour la masquer | VÉRIFIÉ — risque produit (rapport 06) |
| Admin | `/admin/*` en chargement différé, permissions par route, MFA exigée par défaut | VÉRIFIÉ (code) |

**Complexité et doublons :**
- deux chemins de dictée (`useDictation` dans le navigateur, `useServerDictation` via le serveur) ;
- deux chemins de lecture vocale (`lib/speech.js` pour le bouton « Lire », `pipelineVoiceAdapter.js` pour la conversation vocale). Les deux appellent `/voice/speak`, mais leurs règles de repli sont distinctes.

Ces doublons sont acceptables pour le jury ; un regroupement est à prévoir ensuite (P2).

**Réglages sans effet.** Les préférences « style » et « public » (Paramètres) sont envoyées au moteur. Elles figurent dans le contrat (`AnswerPreferences`), mais **le moteur de démo ne les utilise pas** (aucune occurrence dans `app/demo/answer.py`). Ce sont des contrôles visibles sans effet (rapport 07, UX).

## 3. Backend NestJS

| Domaine | Constat | Statut |
|---|---|---|
| Modules | `public-api`, `admin`, `auth`, `users`, `legal-source`, `legal-case`, `legal-intake`, `legal-analysis` | VÉRIFIÉ |
| Routes publiques | 11 dans `public-api.controller.ts` : `answers`, `answers/stream`, `search`, `explain`, `corpora`, `voice/speak`, `voice/transcribe`, `voice/session`, `documents/analyze`… | VÉRIFIÉ |
| Validation | `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) | VÉRIFIÉ |
| Authentification | `AuthGuard` : `getUser` + `getClaims`, sujet identique exigé ; `aal` pris dans des claims vérifiés | VÉRIFIÉ |
| Rôles et permissions | Rôles et permissions lus dans `app_metadata` uniquement (jamais `user_metadata`) ; liste explicite de permissions | VÉRIFIÉ |
| Limitation de débit | Globale (100/min) + par route (voix 10 à 30/min, documents 6/min) | VÉRIFIÉ |
| CORS | Liste blanche `CORS_ORIGINS` (démo : `http://localhost:5174`), `credentials: false` | VÉRIFIÉ |
| Client du moteur IA | Hôtes et ports en liste blanche, délai de réponse de 300 s en démo | VÉRIFIÉ |
| Streaming | `answerStream` → `finalizeAnswer` : citations ré-validées avant l'événement `complete` | VÉRIFIÉ (code et tests) |
| Santé | **Aucune route `/health` côté NestJS** (`/api/v1/health` → 404). `check-demo.sh` utilise `/api/v1/corpora`. | VÉRIFIÉ — manque mineur |
| Journalisation | Pas de journalisation du texte des questions repérée dans `public-api` | VÉRIFIÉ (recherche dans le code) |

**Contrats frontend ↔ backend.** Aucune incohérence bloquante trouvée.
- `voice/session` existe désormais, mais seulement sur la branche `feat/voice-conversation`.
- Sur `main`, le panneau vocal affiche « non connecté » parce que `VITE_VOICE_ENABLED` n'est pas défini : comportement honnête.

## 4. Moteur IA

| Domaine | Constat | Statut |
|---|---|---|
| Démarrage | Préchauffage (E5 + Qwen) en 35 s, d'après le journal | VÉRIFIÉ (journal) |
| LLM | `qwen2.5:3b` Q4_K_M, contexte 4096, sur CPU uniquement (`size_vram: 0`) | VÉRIFIÉ (`/api/ps`) |
| Recherche | Hybride E5 + plein texte + RRF, routage `route_corpora`, équilibrage entre corpus, 4 passages | VÉRIFIÉ (code) |
| Citations | Marqueurs [S#] validés, puis ancrage E5 (`GROUNDING_MARGIN` 0,03) | VÉRIFIÉ (code) |
| Abstention | `insufficient_evidence` (aucun passage pertinent) et garde « droit étranger » `_FOREIGN` | VÉRIFIÉ (code) ; voir le rapport 05 |
| Cache | En mémoire, clé = question normalisée + langue + corpus + modèle + température + réglages ; **sans l'utilisateur** (voir le rapport 03) | VÉRIFIÉ (code) |
| Streaming | Événements SSE `start`, `stage`, `token`, `complete`, `error`, plus des signaux de maintien ; annulation propagée à Ollama | VÉRIFIÉ (code et mesures du rapport 04) |
| Traduction | `OpenAITranslator` (schéma JSON strict, `store: false`), puis repli sur le modèle local, puis réponse en français avec avertissement | VÉRIFIÉ (code) ; OpenAI **sans crédit** |
| Documents | `extract_document` + `DOCUMENT_RULES` : le document n'est jamais une source | VÉRIFIÉ (code) ; qualité insuffisante (rapport 06) |
| Authentification interne | `hmac.compare_digest` sur `Bearer <jeton>` ; écoute sur 127.0.0.1 | VÉRIFIÉ |

**Couche fragile : la traduction locale en créole.** Sans crédit OpenAI, le modèle local de 3 milliards de paramètres traduit question et réponse. Une réponse en créole dure alors **environ 4 minutes** :
- traduction de la réponse : 147 à 170 s ;
- traduction de la question : 6 à 16 s.

Ces valeurs viennent du journal du moteur ; le rapport 04 donne les mesures complètes. C'est l'étape la plus coûteuse de tout le système.

## 5. Base de données et Supabase

| Environnement | Rôle | Statut |
|---|---|---|
| Docker local `juripredict-demo-pg` (`juripredict_demo_test`) | **Seule base utilisée par la démo** (schéma `demo` : corpus et vecteurs ; 12 tables `public` migrées) | VÉRIFIÉ |
| Projet Supabase distant | Authentification uniquement pour la démo. Migrations `EnforceBackendOnlyDataAccess` et `RevokeResidualApiRoleGrants` appliquées plus tôt dans la journée. | HISTORIQUE (sessions précédentes) |
| Pré-production / production | Inexistantes | VÉRIFIÉ (aucune configuration) |

- **RLS et droits.** Les migrations de révocation des droits des rôles `anon` et `authenticated` sont présentes et testées (fichiers `.spec.ts`). Leur application sur le projet distant est historique ; elle n'a pas été revérifiée ici, faute d'accès en lecture.
- **pgvector.** Il est utilisé dans la base locale.
- **Persistance du cache.** Il n'y en a pas : le cache est en mémoire et se perd au redémarrage.
- **Conversations.** Elles sont stockées dans le navigateur uniquement.

## 6. Couches inutiles, fragiles ou manquantes

| Couche | Problème | Priorité |
|---|---|---|
| Traduction locale en créole | 4 min par réponse ; qualité non vérifiée par un locuteur natif | P0 : informer l'utilisateur, ou utiliser OpenAI avec du crédit |
| Analyse de document | Raisonnement juridique faux constaté ; toujours exposée | P0 : masquer pour le jury |
| Arrêt et redémarrage de la démo | Processus orphelins sur les ports 3000 et 5174 | P0 : procédure documentée |
| Route de santé NestJS | Absente | P2 |
| Deux chemins de dictée et de lecture vocale | Doublon | P2 |
| Préférences style et public | Sans effet dans le moteur de démo | P1 : masquer ou indiquer « bientôt » |
