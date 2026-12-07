# Héberger le moteur IA sur RunPod (GPU), backend sur Render

Ce guide déploie le moteur IA de JuriPredict sur un pod GPU RunPod, avec le backend NestJS sur Render. C'est un **déploiement de démonstration** : le corpus n'est pas validé juridiquement, et chaque réponse porte l'avertissement « démonstration, non vérifiée ».

```
Navigateur ──► Vercel (frontend React)
                 │ HTTPS
                 ▼
             Render (backend NestJS, NODE_ENV=staging, mode démo)
               │  └──► Supabase : authentification + schéma demo (vérification des citations)
               │ HTTPS + jeton de service
               ▼
             RunPod, pod GPU, un seul conteneur :
               moteur IA FastAPI :8000  ◄── proxy HTTPS RunPod
               PostgreSQL 17 + pgvector (127.0.0.1, corpus)     ┐ données sur
               Ollama qwen2.5:3b sur GPU (127.0.0.1)            ┘ le volume /workspace
```

Le corpus est chargé **deux fois, depuis le même export** (`deploy/corpus/demo-corpus.sql.gz`) :

- **dans le pod**, où il sert à la recherche ;
- **dans Supabase**, où le backend vérifie chaque citation renvoyée par le moteur.

Les identifiants des passages sont donc identiques des deux côtés.

## Étape 1 — Construire et publier l'image

**Option recommandée : GitHub Actions.** L'image fait environ 13 Go, trop lourd à envoyer depuis une connexion domestique.

1. GitHub → onglet **Actions** → **RunPod image** → **Run workflow** (tag `latest`). Comptez 30 à 60 minutes.
2. Le workflow publie `ghcr.io/<organisation>/juripredict-runpod:latest`.
3. Rendez le paquet accessible à RunPod. Au choix :
   - GitHub → Packages → `juripredict-runpod` → Package settings → **Change visibility → Public**. L'image ne contient aucun secret : code, textes juridiques publics et modèles publics.
   - Ou gardez-le privé : dans RunPod, **Settings → Container Registry Auth**, ajoutez un jeton GitHub qui a le droit `read:packages`.

**Option locale** (Docker en bon état et bonne connexion) :

```bash
docker build -t juripredict-ai-engine ai-engine
docker build -f deploy/runpod/Dockerfile -t ghcr.io/<organisation>/juripredict-runpod:latest .
docker push ghcr.io/<organisation>/juripredict-runpod:latest
```

## Étape 2 — Créer le secret et le pod RunPod

1. **Jeton de service :** générez-le avec `openssl rand -hex 32` et conservez-le dans un gestionnaire de mots de passe. Dans RunPod, **Secrets → Create Secret**, nom `juripredict_ai_token`, valeur = ce jeton.

2. **Template** (My Templates → New Template) :

   | Champ | Valeur |
   |---|---|
   | Container Image | `ghcr.io/<organisation>/juripredict-runpod:latest` |
   | Container Disk | 20 Go |
   | Volume Disk | 20 Go, Volume Mount Path `/workspace` |
   | Expose HTTP Ports | `8000` |
   | Expose TCP Ports | (vide) |
   | Variables d'environnement | `AI_ENGINE_SERVICE_TOKEN` = `{{ RUNPOD_SECRET_juripredict_ai_token }}` |
   | (optionnel) | `OPENAI_API_KEY`, seulement si vous achetez des crédits pour la traduction créole |
   | (optionnel) | `AI_ENGINE_QUERY_UNDERSTANDING=claude` et `ANTHROPIC_API_KEY` (secret RunPod) : compréhension de la question par Claude avant la recherche (`docs/integration-claude/`). Réglages : `AI_ENGINE_CLAUDE_MODEL` (`claude-sonnet-5-5`), `AI_ENGINE_CLAUDE_EFFORT` (`low`), `AI_ENGINE_CLAUDE_TIMEOUT_SECONDS` (`15`), `AI_ENGINE_CLAUDE_MAX_RETRIES` (`1`), `AI_ENGINE_QUERY_CLARIFICATION` (`true`). `AI_ENGINE_QUERY_EXPANSION=claude` ajoute l'expansion de la recherche (second appel Claude par question). `AI_ENGINE_EVIDENCE_VALIDATION=claude` ajoute la validation des preuves (troisième appel ; `AI_ENGINE_EVIDENCE_MODEL`, `AI_ENGINE_EVIDENCE_TIMEOUT_SECONDS` = `25`) |

3. **Déployer le pod** (Pods → Deploy) avec ce template :
   - Choisissez un GPU d'au moins 8 Go de VRAM ; Qwen 2.5 3B en utilise environ 3 Go. Une RTX A4000, une RTX 3090, une RTX 4000 Ada ou équivalent suffit : prenez la moins chère disponible.
   - **Secure Cloud** est plus fiable pour une démonstration devant un jury ; Community Cloud est moins cher.

4. **Premier démarrage** (environ 5 à 10 minutes). L'onglet Logs du pod doit afficher :

   ```
   First start: creating the database cluster on /workspace/pgdata and loading the corpus
   Corpus loaded: constitution-haiti-1987 — 460 passages, 460 embeddings
   Corpus loaded: constitution-haiti-amendment-2011-derived — 82 passages, 82 embeddings
   Corpus loaded: penal-code-2020 — 1011 passages, 1011 embeddings
   PostgreSQL ready (127.0.0.1:5432)
   Ollama ready with qwen2.5:3b
   Application startup complete.
   ```

   Le modèle reste sur le volume `/workspace` ; la base PostgreSQL, elle, est sur le disque du conteneur, car le volume RunPod refuse le changement de propriétaire (`chown`) qu'exige PostgreSQL. Le corpus (3,4 Mo) est donc rechargé en quelques secondes à chaque démarrage d'un conteneur neuf, et le pod est prêt en environ une minute.

5. **Vérifier :**
   - Ouvrez `https://<POD_ID>-8000.proxy.runpod.net/healthz` ; la réponse doit être un JSON avec un statut. Les routes `/internal/...` répondent 401 sans le jeton.
   - Dans le terminal web du pod, `nvidia-smi` doit lister le GPU.
   - `OLLAMA_HOST=127.0.0.1:11434 ollama ps` doit indiquer `100% GPU` après une première question.

## Étape 3 — Charger le corpus dans Supabase (une seule fois)

En mode démo, le backend vérifie les citations dans le schéma `demo` de **sa** base, c'est-à-dire Supabase. Depuis la racine du dépôt, dans Git Bash, avec Docker en marche :

```bash
SUPABASE_DB_URL='postgresql://postgres.<ref>:<mot_de_passe>@<hôte>:5432/postgres' \
PG_SSL_CA_PATH='C:/chemin/vers/prod-ca-2021.crt' \
bash deploy/supabase/load-demo-corpus.sh
```

Le script :

- vérifie le certificat (TLS `verify-full`) et l'empreinte de l'export ;
- **refuse de s'exécuter si le schéma `demo` existe déjà** ;
- charge le corpus en une seule transaction ;
- retire tout accès aux rôles `anon` et `authenticated` et active la RLS (le schéma n'est pas exposé par l'API Supabase) ;
- contrôle les nombres de passages.

Les textes gardent leur statut `unreviewed` / `not_verified`. Les tables officielles (`legal_source`, …) ne sont pas touchées.

## Étape 4 — Configurer le backend sur Render

Dans Render → service backend → **Environment**, ajoutez ou modifiez :

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `staging` (avec `production`, le mode démo est désactivé par conception) |
| `AI_ENGINE_DEMO_MODE` | `unverified_local_demo` |
| `AI_ENGINE_BASE_URL` | `https://<POD_ID>-8000.proxy.runpod.net` |
| `AI_ENGINE_ALLOWED_HOSTS` | `<POD_ID>-8000.proxy.runpod.net` |
| `AI_ENGINE_ALLOWED_PORTS` | `443` |
| `AI_ENGINE_ALLOW_LOCALHOST` | `false` |
| `AI_ENGINE_SERVICE_TOKEN` | le même jeton que le secret RunPod |
| `AI_ENGINE_ANSWER_TIMEOUT_MS` | `90000` (le proxy RunPod coupe vers 100 s) |
| `AI_ENGINE_ANALYSIS_TIMEOUT_MS` | `90000` |
| `PG_SSL_CA_PATH` | `/etc/secrets/prod-ca-2021.crt`, avec le fichier secret du même nom |
| `CORS_ORIGINS` | l'URL HTTPS du frontend Vercel |

À savoir :

- **Ne mettez pas `DB_SSL=false`.**
- Avec `NODE_ENV=staging`, la documentation Swagger du backend est publique sur `/api-docs` ; elle ne contient aucun secret.
- Puis **Manual Deploy → Deploy latest commit**.

Côté **Vercel**, `VITE_API_BASE_URL` doit valoir l'URL HTTPS du backend Render.

## Étape 5 — Test de bout en bout

1. Connectez-vous sur le site Vercel.
2. Posez la question « Quelles sont les conditions pour être élu Président de la République ? ».
3. Attendu : une réponse en quelques secondes, qui cite l'article 135 et porte l'avertissement de démonstration.

**En cas d'erreur :**

| Symptôme | Cause et correction |
|---|---|
| `AI_ENGINE_BASE_URL host is not in AI_ENGINE_ALLOWED_HOSTS` | `AI_ENGINE_ALLOWED_HOSTS` doit être l'hôte exact, sans `https://` |
| `AI Engine cited a passage that is not in the demo corpus` | L'étape 3 n'a pas été faite, ou elle a été faite depuis un autre export que celui de l'image |
| 401 côté moteur | Le jeton Render et le secret RunPod diffèrent |
| Délai dépassé | Le pod tourne sans GPU, ou le modèle n'est pas encore chargé (première question) |

## Coûts et cycle de vie du pod

- RunPod facture le GPU à l'heure tant que le pod tourne. **Arrêtez-le (Stop) en dehors des démonstrations.** Le volume `/workspace` est conservé (stockage facturé à part, faible).
- **Stop puis Start** garde le même `POD_ID`, donc rien à changer sur Render.
- **Terminate** puis un nouveau pod change le `POD_ID` : mettez alors à jour `AI_ENGINE_BASE_URL` et `AI_ENGINE_ALLOWED_HOSTS` sur Render. Le corpus est rechargé automatiquement sur le nouveau volume.
- **Après une réindexation**, il faut tout refaire avec le nouvel export : `bash deploy/corpus/export-corpus.sh`, reconstruction de l'image, nouveau volume, puis rechargement de Supabase. Pour ce dernier, supprimez d'abord le schéma `demo` après vérification. Sinon les identifiants des passages ne correspondent plus.

## Garde-fous conservés

- PostgreSQL et Ollama n'écoutent qu'en `127.0.0.1` dans le pod ; seul le moteur est exposé, et toutes ses routes sauf `/healthz` exigent le jeton de service.
- Le moteur refuse toujours une base non locale ou un LLM non local (code inchangé).
- `AI_ENGINE_CONSTITUTION_AMENDMENT=false` ; aucun texte n'est marqué validé.
- Aucun secret dans l'image ni dans le dépôt. Le mot de passe PostgreSQL du pod est généré à la création de la base et reste dans le conteneur (`/var/lib/juripredict/.pg-password`).
