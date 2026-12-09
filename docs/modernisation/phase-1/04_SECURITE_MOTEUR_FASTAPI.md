# Phase 1 — Rapport 04 : état de sécurité du moteur FastAPI

Date : 9 décembre 2026 · Méthode : lecture du code et de la configuration versionnés (`696597f`) · **Aucune infrastructure modifiée, aucun test d'intrusion, aucun accès aux consoles RunPod ou Render.**

Légende : **CONFIRMÉ** (vu dans le code), **RISQUE** (déduit, non démontré), **À VÉRIFIER** (dépend d'un réglage hors dépôt).

## 1. Situation actuelle

```
Navigateur ──HTTPS──► NestJS (Render) ──HTTPS + Bearer──► proxy RunPod ──► uvicorn 0.0.0.0:8000 (FastAPI)
                                                                              │ même conteneur :
                                                                              ├─ PostgreSQL 17 127.0.0.1:5432 (superutilisateur postgres)
                                                                              └─ Ollama 127.0.0.1:11434 (qwen2.5:3b)
```

| Élément | Constat | Statut | Preuve |
|---|---|---|---|
| Exposition | Le moteur écoute sur `0.0.0.0:8000`. Il est joignable par quiconque connaît l'URL `https://<POD_ID>-8000.proxy.runpod.net` | CONFIRMÉ | `deploy/runpod/start.sh`, `deploy/runpod/README.md` |
| Authentification | Un seul jeton statique (`AI_ENGINE_SERVICE_TOKEN`), comparé à temps constant (`hmac.compare_digest`). Le moteur refuse de démarrer sans jeton, et répond 503 si le jeton n'est pas configuré | CONFIRMÉ | `start.sh`, `app/api/routes/internal.py` |
| Couverture | Le jeton est exigé sur toutes les routes `/internal/v1/*`, y compris l'administration. Seule `/healthz` est publique | CONFIRMÉ | `internal*.py`, `main.py` |
| Administration | Le même jeton donne accès à l'administration : `PATCH /admin/rag/settings` (modèle actif, température, top-k, ancrage des citations, pour **tous** les utilisateurs), au lancement d'évaluations et au test de recherche. Le modèle est limité aux modèles déjà installés dans Ollama | CONFIRMÉ | `internal_admin.py` |
| Documentation | Swagger, ReDoc et OpenAPI sont désactivés (`docs_url=None`, etc.) | CONFIRMÉ | `main.py` |
| Entrées | Pydantic `extra="forbid"` ; question ≤ 10 000 caractères ; audio et documents ≤ 10 Mo ; garde anti-zip-bomb DOCX (20 Mo de XML) | CONFIRMÉ | `contracts/internal.py`, `demo/speech.py`, `demo/documents.py` |
| Limite de débit | **Aucune** dans le moteur. La seule limite est celle de NestJS (100 requêtes/min par IP, en mémoire), et un appel direct au moteur la contourne | CONFIRMÉ | `main.py` ; audit S-6 |
| Concurrence | Sémaphore uniquement sur les embeddings ; un verrou sur la transcription. Aucun plafond de requêtes LLM simultanées : la file d'Ollama absorbe tout | CONFIRMÉ | `embedding/runtime.py`, `demo/speech.py` |
| Processus | uvicorn tourne sous l'utilisateur non privilégié `engine` (`gosu engine`). Le conteneur démarre en `root` pour PostgreSQL | CONFIRMÉ | `start.sh`, `Dockerfile` (`USER root`) |
| Base de données | PostgreSQL n'écoute que sur 127.0.0.1. Mot de passe aléatoire de 32 octets, jamais affiché. **Mais le moteur s'y connecte en superutilisateur `postgres`** : une injection SQL, même improbable (requêtes paramétrées), aurait tous les droits | CONFIRMÉ | `start.sh` (`AI_ENGINE_DATABASE_URL=postgresql://postgres:…`) |
| Ollama | Sur loopback uniquement, sans authentification (normal sur loopback). Au démarrage, `ollama pull` télécharge le modèle s'il est absent, sans vérifier d'empreinte | CONFIRMÉ | `start.sh` |
| Intégrité du corpus | SHA-256 vérifié au chargement initial. Aucune vérification ensuite, mais la base est rechargée à chaque nouveau conteneur | CONFIRMÉ | `start.sh`, audit S-5 |
| En-têtes proxy | `--proxy-headers` avec la valeur par défaut d'uvicorn (seul 127.0.0.1 est de confiance). Les adresses clientes vues par le moteur sont donc celles du proxy RunPod | À VÉRIFIER | `start.sh` |
| Journaux | Pas de journalisation du jeton ni du contenu des questions dans le code lu. Identifiant de corrélation borné (≤ 128 caractères ASCII) | CONFIRMÉ (lecture) | `main.py`, `claude/*` |
| Côté appelant | NestJS n'appelle que les hôtes et ports en liste blanche, en HTTPS, sans suivre les redirections | CONFIRMÉ | `ai-engine-destination.ts` |
| Conteneur unique | Moteur, LLM, base et transcription partagent un conteneur, un disque et un GPU. Si l'un s'arrête, le pod entier s'arrête (`wait -n`) : c'est voulu, cela évite un état à moitié fonctionnel | CONFIRMÉ | `start.sh` |

## 2. Analyse des risques

| # | Risque | Vraisemblance | Impact | Commentaire |
|---|---|---|---|---|
| R1 | **Fuite du jeton** (variable Render, poste de développeur, capture d'écran, journal tiers) | Moyenne | **Élevé** | Avec le jeton, un tiers peut changer le modèle et les réglages de tous les utilisateurs, vider le GPU (déni de service économique), lancer des évaluations, et utiliser le moteur comme LLM gratuit. Aucune rotation ni révocation n'est outillée |
| R2 | Saturation volontaire ou accidentelle | Moyenne | Moyen | Un appel occupe le GPU de 3 à 11 s. Sans limite ni file bornée côté moteur, quelques clients suffisent à dégrader le service |
| R3 | Superutilisateur PostgreSQL | Faible | Élevé | Les requêtes sont paramétrées (asyncpg). Le risque vient d'une future régression, pas du code actuel |
| R4 | Conteneur unique | Moyenne | Moyen | Plusieurs points de défaillance dans un seul processus de supervision. Une compromission du moteur donne l'accès à la base et au LLM. Le redémarrage recharge le corpus et perd l'état des évaluations |
| R5 | Découverte de l'URL | Élevée | Faible seule | L'URL du proxy RunPod est prévisible (`<POD_ID>-8000`). `/healthz` confirme la présence du service. Sans le jeton, rien d'autre n'est accessible |
| R6 | Modèle téléchargé sans empreinte | Faible | Moyen | `ollama pull` fait confiance au registre Ollama. Une étiquette modifiée côté registre changerait le modèle servi |
| R7 | Panne non détectée | Moyenne | Moyen | Gel du backend constaté le 9 décembre 2026, cause inconnue. Pas de supervision externe du moteur hors `/healthz` |

## 3. Corrections proposées (aucune appliquée)

Ordre conseillé : d'abord ce qui réduit l'impact d'une fuite du jeton, sans changer l'hébergement.

### Étape 1 — dans le code du moteur (petites modifications, testables en CI, déployables séparément)

| # | Mesure | Effet | Effort |
|---|---|---|---|
| C1 | **Jeton d'administration distinct** (`AI_ENGINE_ADMIN_TOKEN`) pour `/internal/v1/admin/*`. Le jeton de service n'y donne plus accès | Une fuite du jeton de service ne permet plus de changer les réglages globaux | S |
| C2 | **Rotation sans coupure** : le moteur accepte une liste de deux jetons (actuel et suivant) | Rotation périodique et révocation immédiate en cas de fuite | S |
| C3 | **Plafond de concurrence LLM** (sémaphore) et **file bornée** : 429 ou 503 propre au-delà | Le GPU ne peut plus être noyé ; comportement prévisible | S |
| C4 | **Limite de débit dans le moteur** par jeton (et par `cache_scope` utilisateur) | Défense en profondeur si NestJS est contourné | S–M |
| C5 | **Rôle PostgreSQL en lecture seule** pour le moteur (`SELECT` sur `demo`, rien d'autre) ; le superutilisateur sert seulement au chargement | Supprime R3 | S (dans `start.sh` et `01-prepare.sql`) |
| C6 | **Empreinte du modèle** : comparer le digest Ollama de `qwen2.5:3b` à une valeur épinglée au démarrage ; refuser de démarrer sinon | Supprime R6 | S |
| C7 | `/healthz` minimal sans détails (déjà le cas), et supervision externe (UptimeRobot ou équivalent) qui alerte | Réduit R7 | S |

### Étape 2 — authentification entre services (moyen terme)

- **C8 — JWT court signé par NestJS** (HS256 ou EdDSA, durée de 60 s). Il porte `sub` (utilisateur haché), `role`, `aud=ai-engine`, `exp` et un `jti`. Le moteur vérifie la signature et l'expiration. Un jeton intercepté ne vaut que 60 s, et le moteur peut appliquer une autorisation (seul `role=admin` accède à `/admin`, en complément de C1).
- Coût : une clé partagée ou une paire de clés, de la logique de signature côté NestJS, de la vérification côté moteur. Aucune nouvelle infrastructure.

### Étape 3 — exposition réseau (exige une décision d'infrastructure et une autorisation séparée)

| Option | Principe | Avantages | Limites |
|---|---|---|---|
| **N1 — Tunnel privé** (Tailscale, WireGuard ou Cloudflare Tunnel) entre Render et le pod ; port 8000 non exposé par RunPod | Le moteur n'a plus d'adresse publique | Supprime R5 et la plupart des scénarios de R1 | Agent de tunnel à exécuter des deux côtés. Render ne permet pas toujours un agent WireGuard : à valider (Cloudflare Tunnel côté pod + Access côté appelant est souvent plus simple) |
| **N2 — Liste d'IP sortantes** | Filtrer sur les IP sortantes statiques de Render | Simple | Le proxy RunPod ne filtre pas par IP source : il faudrait un relais (Caddy, déjà présent dans `deploy/caddy`) devant le moteur. Les IP statiques Render dépendent de l'offre |
| **N3 — Serverless ou endpoint privé RunPod** | Inférence en endpoint, moteur ailleurs | Isole le GPU | Refonte de l'architecture (Architecture B de l'audit) |

**Recommandation :**

- C1, C2, C3, C5 et C6 tout de suite : petites modifications, aucun changement d'infrastructure ;
- C8 ensuite ;
- N1 à décider avec la refonte vers l'Architecture B (moteur sans état, GPU d'inférence séparé, PostgreSQL géré). La séparation en conteneurs supprime R4.

## 4. Séparation du conteneur unique (cible, pour mémoire)

Dans la cible de l'audit (Architecture B) :

- moteur sans état, en plusieurs réplicas ;
- PostgreSQL géré, avec un rôle en lecture seule pour le moteur ;
- service d'inférence GPU séparé, joignable uniquement depuis le moteur ;
- transcription dans un autre service.

Chaque frontière a son propre jeton ou réseau. Cette séparation relève de la phase de migration ; elle n'est pas autorisée à ce stade.

## 5. Ce qui n'a pas été vérifié

- Les réglages réels du pod RunPod : ports exposés, variables, Secure ou Community Cloud.
- Les variables Render.
- Les journaux du proxy RunPod. La politique de conservation de RunPod pour les en-têtes `Authorization` est inconnue.
- La présence éventuelle du jeton dans des journaux tiers (Render, RunPod).
- Un test d'intrusion. Il faut une autorisation explicite et un périmètre écrit.
