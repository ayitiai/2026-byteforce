# BYTEFORCE — JuriPredict AI

**Ayiti AI Hackathon 2026** · December 4 – 6, 2026

**Frontier:** Open track / Piste ouverte

Theme: *AI beyond ideal conditions.* / *L’IA au-delà des conditions idéales.*

[ayiti.ai](https://www.ayiti.ai)

---

## JuriPredict AI — Comprendre le droit haïtien, sources à l'appui

Équipe **ByteForce** · Hackathon Ayiti AI 2026 (4 au 6 décembre 2026)

JuriPredict répond à des questions sur le droit haïtien, en français et en créole, **à partir des textes officiels indexés**. Chaque réponse cite l'article utilisé et signale son statut juridique. Quand les sources ne permettent pas de répondre, l'assistant le dit au lieu d'inventer.

## L'utilisateur

Le premier utilisateur visé est un **citoyen haïtien sans avocat** : un commerçant, un étudiant, un parent ou un membre de la diaspora. Il veut savoir ce que dit vraiment la Constitution ou le Code pénal sur sa situation. JuriPredict sert aussi d'outil de première recherche à des **étudiants en droit, des parajuristes et des associations** d'aide juridique.

JuriPredict **ne donne pas d'avis juridique** et ne remplace pas un avocat.

## Statut

*Mis à jour le 5 décembre 2026. Le 6 décembre : déploiement en ligne avec GPU (voir « Démo en ligne » ; les durées « sur CPU » ci-dessous concernent l'installation locale).*

| Fonctionne (vérifié) | Avec limites | Ne fonctionne pas encore |
|---|---|---|
| Recherche dans le corpus (moins de 1 s) ; citations contrôlées, aucune source inventée ; abstention hors corpus ; avertissements de statut juridique (Code pénal 2020 non en vigueur ; article de 1987 modifié en 2011 : « ce texte n'est pas la rédaction actuelle ») ; refus de répondre sur le droit pénal *actuellement applicable* (non indexé) ; cache des réponses isolé par utilisateur. Vérifié en réponse réelle le 4 décembre : article 135 cité pour « Quelles sont les conditions pour être élu Président de la République ? » ; **parcours connecté complet dans le navigateur testé avec succès par le responsable du projet le 5 décembre** (connexion, questions, sources, export) | Réponses en français : environ 1 min par question sur CPU, article attendu cité 4 fois sur 5 dans notre benchmark. **Questions en créole : à éviter en démonstration** ; sans crédit OpenAI, la réponse s'affiche en français avec un avertissement, mais la recherche se trompe souvent d'article (2 bonnes réponses sur 5 dans le benchmark). Voix créole (Lambbi), export Word/PDF, application installable (PWA) | texte amendé de 2011 indexé mais **désactivé par défaut** (il dégradait une réponse phare : [détails](docs/legal-corpus/CONSTITUTION_ARTICLE_MAPPING.md)) ; droit pénal **actuellement applicable** (Code de 1835) non indexé ; texte révisé du Code pénal de 2025 non obtenu ; aucune validation par un juriste |

Le détail est dans l'audit final : [docs/final-audit/](docs/final-audit/).

## Démo en ligne

**Application en ligne : <https://2026-byteforce.vercel.app>** (déployée le 6 décembre 2026). Une connexion par compte est nécessaire pour poser une question.

| Service | Hébergement | Adresse |
|---|---|---|
| Interface (React) | Vercel | <https://2026-byteforce.vercel.app> |
| API publique (NestJS) | Render | <https://two026-byteforce.onrender.com> (préfixe `/api/v1`) |
| Moteur IA (FastAPI, Qwen 2.5 3B, E5, Whisper) | Pod RunPod avec GPU (RTX 4000 Ada) | Privé : accessible seulement par l'API, avec un jeton de service |
| Corpus de démonstration et comptes | Supabase (PostgreSQL + Auth) | — |

En ligne, la réponse arrive en 3 à 11 s une fois le modèle chargé (environ 75 s pour la toute première question après un redémarrage). Le mode démonstration est actif : le corpus est marqué « non vérifié juridiquement » sur chaque réponse.

Questions vérifiées le 6 décembre 2026 sur le site en ligne : conditions pour être élu Président (art. 135), durée du mandat présidentiel (art. 134-3), peine pour le vol de récoltes ou d'animaux d'élevage. Limites constatées : [rapport qualité, §8](docs/rag-quality/RAPPORT_QUALITE_RECHERCHE_IA.md).

Installation locale (sans cloud) : [demo/README.md](demo/README.md) (démarrage en 4 commandes, puis contrôle avec `bash demo/check-demo.sh`).

## Ce qui a été fait avant le vendredi 4 décembre (18 h)

Le projet existait avant le hackathon, ce que le règlement autorise (« Code écrit avant l'événement : autorisé »).

- **Jusqu'au 3 décembre inclus (historique Git) :**
  - les trois services : interface React, API NestJS, moteur IA FastAPI ;
  - le corpus indexé : Constitution de 1987 et Code pénal de 2020 ;
  - la recherche hybride et le contrôle des citations ;
  - le streaming, la voix créole Lambbi, l'export Word/PDF et l'analyse de documents ;
  - un audit complet.
- **Du 3 décembre au soir au 4 décembre avant 18 h (commits du 4 décembre, faits avant le lancement) :**
  - correctifs de démonstration (P0) et application installable ;
  - transcription OCR de la loi constitutionnelle de 2011 et correspondance article par article avec 1987 ;
  - sélection de la version juridique : Code pénal selon la date (actif) ; Constitution amendée (prête mais désactivée par défaut, voir Statut) ;
  - cache isolé par utilisateur ;
  - rapports d'audit et de corpus.
- **Pendant le hackathon (à partir du 4 décembre, 18 h) :** voir les commits postérieurs et la section Statut.

## Architecture

```text
Navigateur (React) → API NestJS (/api/v1, Supabase Auth, rôles, MFA, limites de débit)
                   → Moteur IA privé FastAPI (boucle locale, jeton de service)
                       ├─ recherche hybride : E5 (vecteurs) + plein texte français + fusion RRF
                       ├─ génération locale : Qwen 2.5 3B via Ollama
                       └─ contrôle des citations, avertissements juridiques, abstention, cache
                   → PostgreSQL 17 + pgvector (corpus)
Voix créole : Lambbi (clé côté serveur) · Voix française et traduction : OpenAI (optionnel, clé côté serveur)
```

Documentation par service : [frontend](frontend/README.md) · [backend](backend/README.md) · [moteur IA](ai-engine/README.md).

## Outils utilisés

### Modèles

| Modèle | Usage | Licence |
|---|---|---|
| **Qwen 2.5 3B Instruct** (`qwen2.5:3b`, Ollama, Q4_K_M) | Génération des réponses, en local | **Qwen Research License Agreement** (Alibaba Cloud) : usage **non commercial** seulement (recherche ou évaluation) ; tout usage commercial exige une licence d'Alibaba Cloud. Attribution dans [NOTICE](NOTICE), texte complet dans [licenses/QWEN_RESEARCH_LICENSE.txt](licenses/QWEN_RESEARCH_LICENSE.txt). Les poids ne sont pas distribués dans ce dépôt (téléchargés par Ollama). |
| Qwen 2.5 1.5B Instruct (`qwen2.5:1.5b`) | Comparaison de modèles (réglages admin) ; alternative à licence permissive | Apache 2.0 |
| Llama 3.2 3B (`llama3.2:3b`) | Installé pour comparaison ; non utilisé par la démo | Llama 3.2 Community License |
| `intfloat/multilingual-e5-small` | Embeddings de recherche | MIT |
| faster-whisper `small` (Systran, d'après OpenAI Whisper) | Dictée française, en local ; secours de la transcription créole | MIT |
| Tesseract 5.4 + modèle `fra` (tessdata_best) | OCR des textes juridiques scannés (préparation du corpus) | Apache 2.0 |

### API externes (clés uniquement côté serveur)

| Service | Usage | Données envoyées |
|---|---|---|
| **Lambbi** (lambbi.xyz) : TTS `v3`, voix `female1` ; ASR créole | Lecture et dictée en créole haïtien | Texte des réponses, audio des questions en créole. Politique de conservation **non vérifiée**. |
| **OpenAI** : `gpt-5.4-mini-2026-03-17` (traduction), `gpt-4o-mini-tts`, `gpt-4o-mini-transcribe` | Traduction créole ↔ français ; voix française de la conversation vocale. **Optionnel** : le compte n'a actuellement plus de crédit, la démo fonctionne sans. | Question et réponse validée (pas de document, pas d'identité) ; audio des questions en français. Option `store: false` pour la traduction ; **aucune garantie de non-conservation n'a été vérifiée**. |
| **Anthropic (Claude API)** : `claude-sonnet-5-5`, `claude-opus-5-5` | Post-traitement des réponses déjà vérifiées : traduction kreyòl, version orale, mise en forme et analyse approfondie des réponses régénérées ([docs/integration-claude/](docs/integration-claude/ARCHITECTURE.md)). **Optionnel** : désactivé tant que `ANTHROPIC_API_KEY` n'est pas défini. | Question, réponse du RAG et passages cités (pas d'identité, pas le corpus complet). |
| **Supabase Auth** | Comptes, connexion, double authentification | Identifiants de connexion |

### Jeux de données (corpus juridique)

| Document | Source | Statut |
|---|---|---|
| Constitution du 29 mars 1987 | PDF de la Direction générale du Budget (budget.gouv.ht), SHA-256 `aa09a9c5…1221` | Source vérifiée (hash) ; OCR non relu ; non validée par un juriste |
| Loi constitutionnelle du 9 mai 2011 (*Moniteur* n° 96, 19 juin 2012) | PDF de la DGB, SHA-256 `3932f6a3…4ccb` | Source vérifiée ; OCR du 3 décembre non relu ; texte consolidé **dérivé, non officiel** |
| Code pénal, décret du 11 mars 2020 (*Moniteur* spécial n° 10, 24 juin 2020) | Copie fournie au projet ; publication également sur FAOLEX | Texte publié **non en vigueur** ; OCR non relu |

Ce sont des textes officiels publics. Aucun droit de redistribution distinct n'a été établi. Détail : [docs/legal-corpus/](docs/legal-corpus/) et [ai-engine/docs/legal-verification/](ai-engine/docs/legal-verification/).

### Bibliothèques principales

| Composant | Bibliothèques |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, Tailwind CSS 4, Zustand, TanStack Query, Zod, React Hook Form, lucide-react, Recharts, docx, jsPDF, supabase-js |
| Backend | NestJS 12, TypeORM, pg, class-validator, Helmet, @nestjs/throttler, Passport/JWT, argon2, bcrypt, supabase-js |
| Moteur IA | FastAPI, Pydantic, Uvicorn, asyncpg, httpx, sentence-transformers, Transformers, PyTorch, faster-whisper, CTranslate2, pypdf, pypdfium2, pytesseract |
| Infrastructure | PostgreSQL 17 + pgvector (Docker), Ollama, Supabase |

Les versions exactes sont dans `frontend/package.json`, `backend/package.json` et `ai-engine/requirements*.txt`.

### Outils de développement

Un assistant de code IA a servi pendant le développement : écriture et revue de code, tests, audits et documentation. L'équipe a relu, testé et intégré chaque modification.

## Résilience (sans réseau, sans courant)

- **Sans Internet**, la recherche et la génération tournent en local (Ollama, PostgreSQL) : une question obtient sa réponse. Seuls la connexion Supabase, la voix Lambbi et OpenAI s'arrêtent.
- L'interface installée (PWA) s'ouvre hors ligne et affiche un bandeau : rien n'est inventé sans connexion.
- **Sans courant** : un portable sur batterie suffit à faire tourner la démonstration (CPU seulement, sans GPU).

## Équipe ByteForce

| Membre | Rôle |
|---|---|
| Jhonsley Desulma | Tech lead du projet |
| Ralph Meus | Ingénieur IA et données |
| Gassendy John Rene | Développeur backend |
