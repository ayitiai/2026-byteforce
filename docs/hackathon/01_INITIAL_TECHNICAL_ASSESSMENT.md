# Évaluation technique initiale — démo jury JuriPredict

**Date :** 1er décembre 2026 · **Branche :** `main` (dernier commit `fbfb9e3`) · **Échéance hackathon :** 4 décembre 2026
**Portée :** état du système **avant** les corrections de stabilisation. Les corrections et mesures « après » sont dans `02_STABILIZATION_REPORT.md`.

## 1. Méthode

- Inspection du dépôt : `git status`, scripts `demo/`, code du moteur IA, de l'API NestJS et du frontend.
- Sondes HTTP sur les services en cours d'exécution.
- Requêtes réelles au moteur IA, avec mesure par étape (journalisation ajoutée pour ce diagnostic).
- Navigation automatisée (Playwright) sur le frontend.

## 2. Inventaire des services observés

| Service | Adresse d'écoute observée | État |
|---|---|---|
| PostgreSQL 17 + pgvector (conteneur `juripredict-demo-pg`, base `juripredict_demo_test`, schéma `demo`) | `127.0.0.1:55433` | OK |
| Ollama, `qwen2.5:3b` Q4_K_M, **CPU uniquement** (`size_vram: 0`) | `127.0.0.1:11434` | OK |
| Moteur IA FastAPI (privé) | `127.0.0.1:8000` | OK : `/healthz` 200, jeton de service exigé |
| API NestJS (publique) | **`0.0.0.0:3000`** | Fonctionne, mais **exposée sur toutes les interfaces** |
| Frontend Vite | `[::1]:5174` | OK |

**Poste de démo :** Intel Core i5-6300U, 2 cœurs / 4 threads, 16 Go de RAM, pas de GPU.

**Index :**

| Document | Passages | Détail |
|---|---|---|
| Constitution de 1987 | 460 | 407 analysés, 33 réparés, 20 non attribués |
| Code pénal de 2020 | 1 011 | 861 attribués par la mise en page, 150 non attribués |

## 3. Constats

| # | Constat | Priorité |
|---|---|---|
| C-01 | **La question jury tarde trop.** « Quelles sont les conditions constitutionnelles pour être élu Président… » : **137,5 s**. Détail : embedding 34,0 s (modèle E5 chargé à la première question) ; génération 103,3 s, dont 65,3 s d'évaluation du prompt (1 556 jetons) et 37,8 s de production (228 jetons). | P0 |
| C-02 | **Recherche globale bruitée.** Pour la question jury, les 4 passages sont 2 pages OCR du Code pénal hors sujet (1 904 et 1 789 caractères), l'article 146 et l'article 135. L'article pertinent n'arrive qu'en 4ᵉ position. Pour « Quelles sont les conditions pour être élu Président de la République ? », l'article 135 **n'est pas retrouvé**. | P0 |
| C-03 | **Avertissement trop faible sur le Code pénal.** Il dit « applicabilité non vérifiée », alors que le registre de vérification établit que le décret de 2020 **n'est pas en vigueur** au 1er décembre 2026. Le modèle écrit « le vol simple **est puni** », comme s'il s'agissait du droit applicable. | P0 |
| C-04 | **Article 135 cité dans sa version de 1987 sans signal clair.** Cet article est modifié par la loi constitutionnelle de 2011 (*Moniteur* n° 96, 2012). La seule mention est une note générique en limitation. | P0 |
| C-05 | **Attente sans retour d'information.** Pendant 1 à 2 minutes, l'interface affiche seulement « En attente de la réponse du service… », sans indication de durée : la page semble figée. | P1 |
| C-06 | **API NestJS sur `0.0.0.0:3000`.** Elle est joignable depuis le réseau local, par exemple le Wi-Fi du hackathon. L'authentification reste exigée (401), mais l'exposition est inutile pour une démo locale. | P1 |
| C-07 | **Modèles non préchargés.** Ollama décharge le modèle après 5 minutes d'inactivité (comportement par défaut), et E5 n'est chargé qu'à la première question. | P1 |
| C-08 | **Pas de procédure de vérification avant passage devant le jury** : aucun contrôle en une commande. | P1 |
| C-09 | **Deux tests frontend en échec** (connexion Google/GitHub). Ils dépendent de l'environnement local : `frontend/.env` configure Supabase. Sans cette configuration, les 5 tests du fichier passent. Ce n'est pas une régression. | P2 |
| C-10 | **Erreurs de type dans les fichiers de test backend.** `tsc -p tsconfig.json` en signale dans les `*.spec.ts` et `test/*.ts`. `tsconfig.build.json` passe et les tests Jest passent (207/207). | P2 |
| C-11 | **Validation avant authentification sur FastAPI.** Une requête sans jeton mais au corps invalide reçoit 422 au lieu de 401 : la validation de schéma passe d'abord. Service en boucle locale uniquement, aucune donnée exposée. | P2 |
| C-12 | **Suggestions d'accueil hors corpus** (droit civil, procédure judiciaire). Il ne faut pas les choisir devant le jury. | P2 |
| C-13 | **Créole :** la réponse mélange souvent créole et texte d'article en français, ce qui déclenche l'avertissement `language_fallback`. Durée mesurée lors d'une session précédente : environ 200 s. | P1 (limite à annoncer) |

## 4. Points déjà conformes

- **Hors corpus.** « Quelles sont les conditions légales du divorce en France ? » : abstention immédiate, sans appel au modèle, aucun contenu inventé.
- **Authentification.** `POST /api/v1/answers` et `POST /api/v1/voice/transcribe` sans jeton renvoient 401. CORS est limité à `http://localhost:5174`.
- **Service privé.** Le moteur IA est en boucle locale, avec jeton de service comparé en temps constant ; le mode démo est refusé en production.
- **Transcription Whisper.** Un extrait de 4 s en français est transcrit en 5,0 s.
- **Citations.** Seules les sources fournies au modèle peuvent être citées ; un article mentionné sans être cité déclenche un avertissement.
- **Statuts.** Le schéma `demo` interdit tout statut « revu » ou « vérifié ». AI.3F reste `AI_3F_BLOCKED_APPROVAL`.

## 5. Plan d'action retenu

| Priorité | Action |
|---|---|
| P0 | Recherche plus fiable : routage par mention explicite du corpus, recherche globale équilibrée entre corpus. |
| P0 | Avertissements déterministes : « non en vigueur » pour le Code pénal, « article modifié en 2011/2012 » pour la Constitution. |
| P0 | Mesure par étape et réduction de la latence : préchargement, `keep_alive`, taille des passages. |
| P1 | Indicateur d'attente avec durée écoulée. |
| P1 | API NestJS limitée à `127.0.0.1` pour la démo. |
| P1 | Script de vérification avant démo. |
| P1 | Dossier jury : script, questions-réponses, architecture, rapport. |
| P2 | Documenter C-09 à C-12, sans correction risquée avant le 4 décembre. |
