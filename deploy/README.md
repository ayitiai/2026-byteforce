# Déploiement de démonstration JuriPredict

> **Moteur IA sur RunPod (GPU) et backend sur Render ?** Suivez [runpod/README.md](runpod/README.md). Ce document-ci décrit la variante « tout sur un seul serveur » (VPS).

Ce guide permet de déployer JuriPredict sur un seul serveur, pour une démonstration privée (jury, tests de l'équipe). Ce **n'est pas** une mise en production : le corpus n'est pas validé juridiquement.

## 1. Où est hébergé le corpus

Avant ce travail, le corpus indexé n'existait que dans le volume Docker local `juripredict-demo-pgdata`. Il est maintenant **versionné dans le dépôt** :

| Fichier | Contenu |
|---|---|
| `corpus/demo-corpus.sql.gz` (3,4 Mo) | Export `pg_dump` du schéma `demo` : sources, passages et embeddings E5 |
| `corpus/MANIFEST.json` | Empreinte SHA-256 de l'export, nombre de passages et d'embeddings par source, modèle et révision E5, versions de PostgreSQL et de pgvector, statut juridique |
| `corpus/export-corpus.sh` | Régénère l'export et le manifeste depuis la base locale |

L'export ne contient que les trois textes juridiques publics :

| Source | Passages | Embeddings |
|---|---|---|
| Constitution de 1987 | 460 | 460 |
| Amendement de 2011 (dérivé) | 82 | 82 |
| Code pénal de 2020 | 1 011 | 1 011 |

Il ne contient aucun utilisateur, aucune donnée applicative et aucun secret.

Au **premier démarrage** (volume `pgdata` vide), `db/initdb/` prépare la base puis charge le corpus :

1. Création de pgvector (schéma `extensions`), de `uuid-ossp`, des rôles `anon` et `authenticated` (NOLOGIN) et du marqueur de base isolée.
2. Vérification de l'empreinte SHA-256 de l'export, chargement, puis contrôle des nombres de passages et d'embeddings par rapport au manifeste. Une différence arrête l'initialisation.

Ce chargement a été testé le 5 décembre 2026 sur un conteneur vierge `pgvector 0.8.7 / PostgreSQL 17` : 460, 82 et 1 011 passages chargés, avec autant d'embeddings.

**Mettre à jour le corpus** (après une réindexation locale) :

```bash
bash deploy/corpus/export-corpus.sh
```

Il faut ensuite commiter l'export et le manifeste. Sur le serveur, le nouveau corpus n'est chargé que sur un volume vide : supprimez le volume `pgdata`, ce qui efface aussi les données applicatives de la pile.

**Reconstruire sans l'export** : `ai-engine/scripts/build_demo_index.py` réindexe depuis les artefacts de pages commités dans `ai-engine/data/document-artifacts/`.

### Pourquoi pas Supabase pour le corpus

- Le moteur IA refuse, par conception, toute base qui n'est pas sur loopback et dont le nom ne se termine pas par `_test`. C'est un garde-fou contre l'utilisation d'un corpus non validé sur une base officielle.
- Le backend désactive le mode démo quand `NODE_ENV=production`.
- Placer le corpus dans Supabase exige donc trois choses : la validation juridique des textes, une décision de gouvernance et une autorisation explicite de modifier le projet Supabase distant.

## 2. Architecture

```
Internet ──443──► web (Caddy : HTTPS automatique, site React, /api/* relayé)
                     │ 127.0.0.1:3000
                  backend (NestJS, NODE_ENV=staging, mode démo)
                     │ 127.0.0.1:8000 (jeton de service)
                  ai-engine (FastAPI, E5 + Whisper intégrés à l'image)
                     │ 127.0.0.1:5432        │ 127.0.0.1:11434
                  db (PostgreSQL 17 + pgvector)   ollama (qwen2.5:3b, CPU)
```

- Tous les services partagent l'espace réseau du service `db`, comme sur le portable de démonstration. La base, le LLM et le moteur IA ne sont joignables qu'en `127.0.0.1`.
- Seuls les ports 80 et 443 de Caddy sont publiés.
- Les garde-fous du code restent actifs sans modification.
- Au démarrage, le backend applique les migrations TypeORM commitées, uniquement sur cette base locale `*_test`.
- Supabase n'est utilisé que pour l'authentification, avec la clé publique `anon`.

## 3. Prérequis du serveur

- Linux avec Docker et Docker Compose v2.
- **8 Go de RAM minimum** (16 Go recommandés), 4 vCPU ou plus, **50 Go de disque**. Mesures du 5 décembre 2026 : image Ollama 8,6 Go, image ai-engine 4,4 Go (PyTorch CPU, E5, Whisper, Tesseract), backend 0,5 Go, web 0,2 Go, modèle Qwen 1,9 Go, plus de la marge pour les journaux et les mises à jour.
- Réservez la machine à JuriPredict : en test local, Docker Desktop (16 Go de RAM partagés avec d'autres conteneurs) a cessé de répondre pendant la génération.
- Un nom de domaine qui pointe vers le serveur, avec les ports 80 et 443 ouverts.
- Temps de réponse attendu : 1 à 2 minutes par question sur CPU.

## 4. Mise en route

```bash
cp deploy/.env.deploy.example deploy/.env.deploy   # puis remplir (non versionné)
docker compose --env-file deploy/.env.deploy -f deploy/docker-compose.yml up -d --build
docker compose --env-file deploy/.env.deploy -f deploy/docker-compose.yml logs -f db ollama
```

- Au premier démarrage, Ollama télécharge `qwen2.5:3b` (environ 2 Go).
- Sous Windows, si le build échoue avec `additional privileges requested`, ajoutez `COMPOSE_BAKE=false` devant la commande, ou construisez chaque image avec `docker build`.
- Dans Supabase (Authentication → URL Configuration), ajoutez `https://<DOMAIN>` aux URL de redirection autorisées.

**Vérifications :**

- `https://<DOMAIN>` affiche le site ;
- `docker compose ... logs db | grep "Corpus loaded"` affiche 3 lignes ;
- une question test (« Quelles sont les conditions pour être élu Président ? ») cite l'article 135.

## 5. Variante : frontend sur Vercel

Le dépôt garde `frontend/vercel.json`. Dans ce cas :

- définissez `VITE_API_BASE_URL=https://<DOMAIN>` dans Vercel ;
- ajoutez l'origine Vercel à `CORS_ORIGINS` du service `backend` ;
- ajoutez `https://<DOMAIN>` à `connect-src` dans `vercel.json`.

## 6. Ce qui reste interdit

- `AI_ENGINE_CONSTITUTION_AMENDMENT` reste à `false`.
- Aucun texte n'est marqué validé.
- Aucune clé privée dans une variable `VITE_*`.
- `deploy/.env.deploy` n'est jamais commité.
- Pas de `NODE_ENV=production` avec ce corpus : le mode démo s'y désactive volontairement.
