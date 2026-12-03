# JuriPredict AI — Intégrations API, voix et mise en forme des réponses

**Date :** 3 décembre 2026.

**Ce qui a été fait :** les fichiers `.env` ont été lus uniquement pour les **noms** de variables ; aucune valeur n'est reproduite.

**Ce qui n'a pas été fait :** aucune intégration créée, aucun appel payant.

## 1. Inventaire des fournisseurs

| Fournisseur | Rôle | Consommateur | Variables | État | Risques et coût | Recommandation |
|---|---|---|---|---|---|---|
| Supabase Auth | Identité, OAuth, MFA | Frontend (clé anon), NestJS | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` | ✅ Opérationnel | Plan non inspecté | Conserver |
| Supabase Postgres | Données applicatives, futur corpus | NestJS (TypeORM) | `DATABASE_URL` ou `DB_*`, `DB_SSL_CA_PATH` | ✅ Schéma migré, **vide** | Rôle `postgres` trop privilégié | Rôle applicatif dédié, puis rôle RAG en lecture seule |
| Ollama (local) | Génération | Moteur IA | `AI_ENGINE_OLLAMA_BASE_URL`, `_MODEL`, `_TIMEOUT_SECONDS`, `_KEEP_ALIVE` | ✅ (qwen2.5:3b, 1.5b, llama3.2:3b) | CPU lent | Sur GPU en pilote |
| Hugging Face (modèles hors ligne) | Embeddings E5 | Moteur IA | `AI_ENGINE_EMBEDDING_MODEL_ID`, `_REVISION`, `_CACHE_DIR` | ✅ Révision épinglée, hors ligne | — | Conserver |
| faster-whisper (local) | Reconnaissance vocale | Moteur IA, via NestJS | `AI_ENGINE_WHISPER_MODEL` | ✅ Français ; **créole non évalué** | — | Comparer avec Lambbi |
| Synthèse vocale du navigateur | Lecture des réponses | Frontend | — | ✅ ; **pas de voix créole** | — | Remplacer pour le créole (Lambbi) |
| `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` | Analyse de l'intake juridique | NestJS `legal-intake` | `AI_PROVIDER`, `AI_API_KEY`/`API_KEY`, `AI_ENDPOINT`/`API_ENDPOINT`, `AI_MODEL` (par défaut `gpt-4o-mini`), `AI_TIMEOUT_MS`, `AI_MAX_RETRIES` | ❌ Configuration présente, fournisseur `UnavailableAIProvider` câblé | Variables en double (`API_KEY` / `AI_API_KEY`) | Supprimer les alias ; brancher via l'abstraction ci-dessous |
| NestJS Observe | Télémétrie | NestJS | `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`, `OBSERVE_ENABLED` | ⚠️ Optionnel, inactif | Envoi de données à un tiers | Décider avant activation |
| Lambbi | Voix créole (synthèse et reconnaissance) | — | — | Non intégré (étude §2) | Voir §2 | Pilote de la synthèse vocale |
| OpenAI (sorties structurées) | Mise en forme | — | — | Non intégré (étude §3) | Données hors infrastructure | Non recommandé par défaut |

### Architecture d'adaptateurs proposée

Un port par capacité, côté moteur IA (Python) ou NestJS selon l'usage :
- `GenerationProvider` : Ollama, vLLM, API ;
- `EmbeddingProvider` : E5 local ;
- `RerankProvider` ;
- `TranscriptionProvider` : Whisper local, Lambbi ;
- `SpeechProvider` : navigateur, Lambbi ;
- `WebSearchProvider` ;
- `StorageProvider`.

**Règles communes :**
- choix du fournisseur par configuration ;
- délais d'attente et erreurs normalisés ;
- secrets uniquement côté serveur ;
- journaux sans contenu utilisateur.

Le moteur a déjà ce motif pour le LLM (`OllamaClient`) et NestJS pour le moteur IA (`AIEngineClient`) ; il s'agit de le généraliser, pas de le réinventer.

### `.env.example` proposé (noms et valeurs fictives uniquement ; aucun fichier modifié)

```env
# --- backend (NestJS) ---
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_ANON_KEY=<anon-key>
DATABASE_URL=postgresql://<app_role>:<password>@<pooler-host>:5432/postgres
DB_SSL_CA_PATH=/path/to/supabase-ca.crt
CORS_ORIGINS=https://app.example.org
AI_ENGINE_BASE_URL=https://ai-engine.internal
AI_ENGINE_SERVICE_TOKEN=<random-48-chars>
AI_ENGINE_ALLOWED_HOSTS=ai-engine.internal
AI_ENGINE_ALLOWED_PORTS=443
AI_ENGINE_ANSWER_TIMEOUT_MS=60000
AI_STREAMING_ENABLED=false
# Voix (côté serveur uniquement, jamais VITE_*)
LAMBBI_API_KEY=
LAMBBI_BASE_URL=https://www.lambbi.xyz
LAMBBI_TTS_MODEL=v3
LAMBBI_TTS_VOICE=female1
LAMBBI_ASR_LANGUAGE=ht
LAMBBI_REQUEST_TIMEOUT_MS=60000

# --- ai-engine (FastAPI) ---
AI_ENGINE_SERVICE_TOKEN=<same-random-token>
AI_ENGINE_DATABASE_URL=postgresql://<rag_reader>:<password>@<pooler-host>:5432/postgres
AI_ENGINE_GENERATION_PROVIDER=ollama
AI_ENGINE_OLLAMA_BASE_URL=http://127.0.0.1:11434
AI_ENGINE_OLLAMA_MODEL=qwen2.5:3b
AI_ENGINE_EMBEDDING_MODEL_ID=intfloat/multilingual-e5-small
AI_ENGINE_EMBEDDING_MODEL_REVISION=<pinned-sha>
AI_ENGINE_TRANSCRIPTION_PROVIDER=whisper_local

# --- frontend (public, aucun secret) ---
VITE_API_BASE_URL=https://api.example.org
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
VITE_AI_STREAMING=false
```

**Note :** `LAMBBI_ASR_LANGUAGE` vaut `ht` plutôt que `auto`. Le mode `auto` choisit entre ht, en, fr et es : utile si des questions en français passent aussi par Lambbi.

## 2. Étude Lambbi (voix créole)

**Sources lues** (via un agent de lecture web) : <https://www.lambbi.xyz/en/docs>, `/en/pricing`, `/en/legal/terms`, `/en/legal/privacy`, `/en/legal/voice`, `/llms-full.txt`.

| Sujet | Documentation |
|---|---|
| Synthèse vocale | `POST /api/tts`, `Authorization: Bearer lb_…`, JSON `{text (1–1200 car.), voice (female1–6, man1–3, nouvo1–4), model (v1 par défaut, v2, v3), continues}`. Réponse **WAV** 24 kHz 16 bits mono. En-têtes `X-Audio-Seconds`, `X-Charged-Seconds`… Modèle `multilingual` pour en, fr, de, es, pt. |
| Reconnaissance vocale | `POST /api/asr` : audio brut (wav, mp3, mp4, ogg, webm), multipart (`file`) ou `{url}`. Environ **4,5 Mo par corps** de requête ; jusqu'à 1 h. `lang` (par défaut `ht` ; `auto` ; 25 codes). Options `punctuate`, `correct`, `translate`. Réponse : `text`, `heard`, `segments`, `seconds`, `charged`… |
| Limites | **90 synthèses et 30 transcriptions par 10 minutes, par adresse IP.** Dépassement : 429 avec `Retry-After`. |
| Erreurs | 400, 401 (`no_key`, `bad_key`), 402 (`no_credit`), 405, 413, 429, 502 (réessayer), 504 (démarrage à froid, jusqu'à environ 30 s ; délai client ≥ 60 s) |
| Tarifs | 3 min gratuites ; 100 min pour 9,90 $, 220 min pour 19,90 $, 600 min pour 49,90 $ par mois ; MonCash de 900 à 3 500 HTG ; facturé à la seconde ; échecs non facturés |
| Confidentialité | « Ne s'entraîne pas sur vos contenus ». Hébergement aux États-Unis (Vercel, Modal…). **Conservation des requêtes API non précisée.** La **correction** de la transcription et Lambbi AI passent par **DeepSeek (Chine)**. Suppression sur demande, réponse sous 30 jours. |
| Fiabilité | **Aucun SLA**, pas de page de statut. Solvexa Labs LLC (Delaware). |

### Adéquation

- **Synthèse vocale en créole : adaptée, et c'est le principal apport.** Les voix sont apprises sur de la parole créole réelle ; le navigateur n'en a aucune. Coût à la seconde d'audio : une réponse de 150 mots représente environ 60 s, soit ≈ 0,09 $.
- **Reconnaissance vocale : prometteuse pour le créole** (défaut `ht`), à comparer à Whisper local, dont la qualité en créole n'est pas mesurée. Elle n'est pas nécessaire pour le français.

**Contraintes de conception :**
- **La limite par IP s'applique à tout notre trafic**, puisque tous les appels partent du backend : 30 transcriptions par 10 minutes pour l'ensemble des utilisateurs. Il faut une file d'attente, un cache audio par réponse, et demander un quota contractuel au-delà du pilote.
- Découper le texte en phrases de 1 200 caractères au plus (`continues: true`) ; les réponses sont limitées à 150 mots, donc généralement un seul appel.
- **Ne jamais activer `correct` ni `translate`** pour des questions juridiques (traitement par DeepSeek en Chine) ; ne transmettre que le texte de la réponse, jamais l'identité.
- Clé uniquement côté backend (jamais `VITE_LAMBBI_API_KEY`), non journalisée, avec rotation et révocation.
- Délai de 60 s, une seule nouvelle tentative sur 502 ou 504 ; traiter 402 comme « crédit épuisé » avec alerte administrateur.
- La transcription reste modifiable par l'utilisateur avant l'envoi, comme aujourd'hui avec Whisper.

**Avant la production :** obtenir par écrit la conservation des données API et un accord de traitement des données.

**Verdict :** **adapté pour un pilote de la synthèse vocale créole** derrière NestJS. La reconnaissance vocale est à évaluer contre Whisper sur 50 enregistrements créoles réels. Lambbi est un **service vocal**, ni une source de droit ni un validateur.

## 3. Mise en forme des réponses

**État actuel.** Le LLM renvoie un JSON `{answer, used_sources, insufficient_evidence}`. La réponse est du texte libre, avec marqueurs `[n]` renumérotés. Le frontend l'affiche en Markdown contrôlé, avec sources, avertissements et limites dans des composants dédiés.

| Option | Fidélité juridique | Coût | Latence | Maintenance | Avis |
|---|---|---|---|---|---|
| 1. **Déterministe.** Étendre le schéma JSON du LLM local (`summary`, `legal_basis[{source_label, article}]`, `answer_markdown`, `interpretation`, `limitations`, `abstention`), puis valider et rendre par composants | **Maximale** : le texte reste produit à partir des sources, validé (citations ⊆ sources, numéros d'articles vérifiés contre les passages) | 0 | +5 à 15 s sur CPU (plus de tokens), négligeable sur GPU | Moyenne | **Recommandé** |
| 2. OpenAI, sorties structurées (JSON Schema) en seconde passe | Risque de **reformulation du fond** ; il faudrait revalider chaque citation | Payant par réponse | +1 à 3 s | Dépendance externe | Non par défaut : les questions juridiques des utilisateurs sortiraient de l'infrastructure |
| 3. Abstraction multi-fournisseurs de « mise en forme » (local ou API), avec validation commune | Dépend du fournisseur ; garde-fous communs | Variable | Variable | Plus complexe | Plus tard, si l'option 1 ne suffit pas |

**Recommandation : option 1.**
- Le même modèle produit un JSON plus structuré, toujours **à partir des passages**.
- Le serveur valide le résultat : citations ⊆ sources, articles présents dans les passages, réserves obligatoires conservées.
- Le frontend rend les sections : synthèse, base légale citée, interprétation, limites.
- **En cas d'échec de validation**, la réponse validée actuelle (texte libre) est affichée, sans perte de contenu.
