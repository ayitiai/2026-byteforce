# 01 — Base de référence de la version (audit final avant jury)

Date : 3 décembre 2026, veille du jury.
Méthode : lecture seule (Git, fichiers, ports, conteneurs, modèles). Aucun reset, aucune suppression, aucun push. Aucun secret n'a été lu dans ce rapport : seuls les **noms** de variables sont indiqués.

Légende des statuts :
- **VÉRIFIÉ** : constaté directement pendant cet audit.
- **HISTORIQUE** : repris d'un rapport antérieur, sans nouvelle vérification.
- **HYPOTHÈSE** : déduction non vérifiée.

## 1. État Git

| Élément | Constat | Statut |
|---|---|---|
| Branche courante | `feat/voice-conversation` @ `4ef1f54` | VÉRIFIÉ |
| `main` | `b489222`, fusion de `feat/openai-creole-translation` | VÉRIFIÉ |
| Arbre de travail | Propre au début de l'audit. Seuls ajouts : les rapports `docs/final-audit/` et le script `ai-engine/scripts/final_audit_benchmark.py` | VÉRIFIÉ |
| Branches non fusionnées | `feat/creole-suggestions` (1 commit d'avance) et `feat/voice-conversation` (1 commit d'avance) | VÉRIFIÉ |
| Branche fusionnée conservée | `feat/openai-creole-translation` (0 commit d'avance) | VÉRIFIÉ |
| Dépôt distant | Aucun (`git remote -v` vide). Il sera créé le 4 décembre, à la demande du responsable. | VÉRIFIÉ |

**Écart avec ce qui avait été annoncé.** Toutes les fonctionnalités récentes ne sont **pas** sur `main` :
- les suggestions de questions en créole ne sont que sur `feat/creole-suggestions` ;
- la conversation vocale ne se trouve que sur `feat/voice-conversation`.

Une démonstration lancée depuis `main` n'aura donc ni l'une ni l'autre.

Historique de `main` (de la plus récente à la plus ancienne) :
1. traduction OpenAI ;
2. analyse de documents ;
3. export Word/PDF ;
4. voix créole Lambbi ;
5. streaming ;
6. audit global ;
7. citations et cache ;
8. stabilisation de la démo.

## 2. Pile réelle (versions lues dans les manifestes)

La pile réelle diffère sur certains points de celle décrite dans le cahier d'audit.

| Couche | Réel | Écart avec le cahier d'audit |
|---|---|---|
| Frontend | React **19.3**, React Router **7.18**, Vite 8.3, Tailwind 4, Zustand, supabase-js 2.118. JavaScript sans TypeScript. | Le cahier indiquait React 18. |
| Backend | NestJS **12**, TypeORM 1.1, Throttler 6.7, Helmet 8, supabase-js 2.119 | — |
| Moteur IA | FastAPI ; Ollama `qwen2.5:3b` (Q4_K_M, contexte 4096) ; E5-small multilingue ; faster-whisper | — |
| Base de la démo | Docker `pgvector/pgvector:0.8.7-pg17`, port 127.0.0.1:55433, base `juripredict_demo_test` | — |

Corpus indexé (schéma `demo`) :

| Corpus | Fragments indexés |
|---|---:|
| `PENAL_RAG` | 1 011 |
| `CONSTITUTIONAL_RAG` | 460 |

## 3. Services en cours d'exécution (VÉRIFIÉ)

| Service | Écoute | Exposition |
|---|---|---|
| Frontend Vite | `[::1]:5174` | Locale uniquement |
| API NestJS | `127.0.0.1:3000` | Locale uniquement |
| Moteur IA FastAPI | `127.0.0.1:8000` | Locale uniquement, jeton de service |
| Ollama | `127.0.0.1:11434` | Locale uniquement |
| PostgreSQL de la démo | `127.0.0.1:55433` | Locale uniquement |

**Conteneurs sans rapport avec JuriPredict sur la même machine.** Ils appartiennent à un autre projet :
- `freellm`, exposé sur **0.0.0.0:8080** ;
- une pile Supabase locale `wilair-portfolio` (ports 54321, 54322 et 54324 sur 0.0.0.0).

Ces conteneurs consomment de la RAM. Pendant le jury, ils rendent aussi des services accessibles depuis le réseau local.
→ **Recommandation : les arrêter avant la démonstration.**

Modèles Ollama installés : `qwen2.5:3b` (actif), `qwen2.5:1.5b`, `llama3.2:3b`.

## 4. Configuration (noms seulement)

**`.env.demo`** (racine, chargé par `demo/_common.sh`). Toutes ces variables sont renseignées :
- base de données : `POSTGRES_PASSWORD`, `POSTGRES_USER`, `POSTGRES_DB`, `AI_ENGINE_DATABASE_URL` ;
- moteur IA : `AI_ENGINE_SERVICE_TOKEN`, `AI_ENGINE_DEMO_MODE` ;
- modèle d'embedding : `AI_ENGINE_EMBEDDING_MODEL_ID`, `AI_ENGINE_EMBEDDING_MODEL_REVISION`, `AI_ENGINE_EMBEDDING_CACHE_DIR` ;
- Ollama et Whisper : `AI_ENGINE_OLLAMA_BASE_URL`, `AI_ENGINE_OLLAMA_MODEL`, `AI_ENGINE_WHISPER_MODEL` ;
- fonctions : `AI_STREAMING_ENABLED` ;
- fournisseurs externes : `LAMBBI_API_KEY`, `OPENAI_API_KEY`.

**`backend/.env`** (toutes renseignées) :
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` ;
- `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`, `DB_SSL_CA_PATH`.

Le script de démo remplace les variables de base de données par la base Docker locale.

**`frontend/.env`** existe. Les options de la démo sont imposées par `demo/start-frontend.sh` :
- `VITE_API_BASE_URL=http://127.0.0.1:3000` ;
- `VITE_AI_STREAMING=true` ;
- `VITE_VOICE_TTS=server` ;
- `VITE_VOICE_TRANSCRIPTION=server` ;
- `VITE_VOICE_ENABLED=true` (branche `feat/voice-conversation` seulement).

**Aucun secret n'est exposé au navigateur.** Aucune clé de fournisseur n'est une variable `VITE_*`. Seule la clé publique Supabase est lue côté navigateur, ce qui est son usage prévu.

## 5. Matériel (VÉRIFIÉ)

| Ressource | Valeur |
|---|---|
| Processeur | Intel Core i5-6300U, 2 cœurs physiques / 4 logiques, 2,4 GHz |
| Mémoire | 15,7 Go au total, **3,4 Go libres** au moment de la mesure |
| Carte graphique | Intel HD 520 intégrée : aucune accélération GPU pour Ollama (`size_vram: 0`) |
| Système | Windows 10 Pro 10.0.19045 |
| Docker | 4 CPU, environ 2 Go de RAM alloués |

## 6. Reproductibilité

**Démarrage.** Les scripts `demo/start-infra.sh`, `start-ai-engine.sh`, `start-backend.sh` et `start-frontend.sh` existent, ainsi que `check-demo.sh`.
- L'ordre de démarrage est documenté dans `demo/README.md`.
- Le préchauffage du moteur a pris **35 s**, d'après le journal du moteur.

**Fragilité observée pendant cet audit.** Après un arrêt par l'outil, les processus `node` du backend et de Vite sont restés actifs sur les ports 3000 et 5174. Le redémarrage a échoué tant qu'ils n'avaient pas été tués à la main.
→ **Il faut une procédure d'arrêt fiable avant le jury** (voir le rapport 08, tâche P0-6).

**Verdict de la base de référence :** **reproductible, avec deux réserves.**
1. Il faut décider de la branche à démontrer : fusionner les deux branches ou démontrer depuis `feat/voice-conversation`.
2. Il faut fiabiliser l'arrêt et le redémarrage des processus.
