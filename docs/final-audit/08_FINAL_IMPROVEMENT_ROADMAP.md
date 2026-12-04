# 08 — Feuille de route finale

Date : 3 décembre 2026, veille du jury.

Équipe de trois personnes :
- **A** : responsable du projet et de la démo (seul à détenir les comptes et identifiants) ;
- **B** : IA et RAG ;
- **C** : frontend et backend.

Les correctifs marqués **FAIT** sont sur la branche `fix/jury-p0`, **non committés**. Cette branche part de `feat/voice-conversation`, elle-même issue de `main` + 1 commit. Le point de départ reproductible est le commit `4ef1f54`.

## P0 — Indispensable avant le jury

| ID | Tâche | Statut | Preuve | Resp. | Effort | Fichiers | Critère d'acceptation | Test | Retour arrière |
|---|---|---|---|---|---|---|---|---|---|
| P0-0 | **Parcours connecté complet dans le navigateur** : connexion, question en français, ouverture d'une source, question hors corpus, question en créole, export Word et PDF, voix | **À FAIRE (bloquant)** | Jamais testé connecté (rapport 06) | A | 30 min | — | Chaque étape de la liste du §4 réussit | Liste du §4, captures d'écran | — |
| P0-1 | Masquer l'analyse de documents pour le jury | **FAIT** | Raisonnement juridique faux (historique) | C | Fait | `services/runtimeOptions.js`, `Composer.jsx`, `ChatPage.jsx`, `demo/start-frontend.sh`, `.env.example` | Ni trombone, ni collage, ni glisser-déposer de fichier ; la variable servie vaut `"false"` | `Composer.noDocuments.test.jsx` ; variable servie par Vite vérifiée | Retirer `VITE_DOCUMENT_ANALYSIS=false` du script |
| P0-2 | Choisir la branche de démo | **À DÉCIDER** | Suggestions créoles et voix hors de `main` | A | 10 min | Git | La démo tourne depuis une seule branche connue | `check-demo.sh` | Revenir sur `main` |
| P0-3 | Couper la traduction locale des réponses en créole | **FAIT** | 1 traduction acceptée sur 5, et incohérente ; 24 à 151 s | B | Fait | `ai-engine/app/demo/answer.py`, `app/main.py`, `demo/start-ai-engine.sh`, test | Une question en créole obtient une réponse en français avec `language_fallback`, sans appel de traduction locale | Test unitaire + mesure réelle : **54 s au lieu de 74 s** pour la même question, avertissement présent | `AI_ENGINE_LOCAL_CREOLE_TRANSLATION=true` |
| P0-4 | Libellé honnête pendant la traduction en créole (« peut prendre plusieurs minutes ») | **FAIT** | Durée mesurée | C | Fait | `StreamingAnswer.jsx`, `i18n.ht.js` | Libellé affiché pendant l'étape `translating_answer` | Tests frontend | Rétablir l'ancien libellé |
| P0-5 | Arrêter les conteneurs étrangers exposés (`freellm`, Supabase `wilair-portfolio`) | **À FAIRE** | `docker ps` (rapport 03, S1) | A | 2 min | — | Plus aucun port en 0.0.0.0 hors JuriPredict | `docker ps` | `docker start …` |
| P0-6 | Arrêt et redémarrage fiables | **FAIT** | Processus orphelins sur les ports 3000 et 5174 | C | Fait | `demo/stop-demo.sh`, `demo/README.md` | Les ports 5174, 3000 et 8000 sont libérés | Exécuté : 3 processus arrêtés, ports libres, redémarrage OK, `check-demo.sh` OK | Supprimer le script |
| P0-7 | Préchauffer le cache avec les questions de la démo, 30 min avant (le cache dure 1 h) | **À FAIRE le jour J** | Cache à 0,01 s | A | 10 min | — | Les questions de démo répondent instantanément, avec la mention « réutilisée » | Les poser une fois | — |
| P0-8 | N'utiliser que des questions éprouvées pendant la démo | **À FAIRE** | Rapport 05 §6 | A + B | 15 min | `demo/JURY_DEMONSTRATION_SCRIPT.md` | Le script ne contient que des questions vérifiées par ce benchmark | Relecture | — |
| P0-10 | Champ de la page d'accueil : vrai assistant au lieu d'une analyse simulée | **FAIT** | `analyzeCaseMock` atteint depuis la page d'accueil en mode développement | C | Fait | `pages/HomePage.jsx`, `e2e/analysis.spec.js` | La question ouvre `/assistant` avec le texte saisi ; aucune « qualification possible » simulée | e2e (bureau et mobile) | `git checkout` du fichier |
| P0-9 | Crédit OpenAI (traduction créole et voix française) | **BLOQUÉ** (achat) | `429 credit_balance_exhausted` | A | — | — | Une réponse en créole affiche « traduite par un service externe (OpenAI) » | Une question en créole | Retirer la clé : repli honnête |

**Hors du périmètre des correctifs automatiques** (décision ou action du responsable) :
- fusion des branches ;
- crédit OpenAI ;
- vérification du projet Supabase distant et des permissions admin ;
- signature de l'attestation d'authenticité.

## P1 — Améliorations à forte valeur (après P0, si le temps le permet)

| ID | Tâche | Resp. | Effort | Fichiers | Critère d'acceptation |
|---|---|---|---|---|---|
| P1-1 | Recherche en créole : la question « durée du mandat » renvoie au Code pénal (complicité) | B | ½ à 1 j | `answer.py` (`route_corpora`, `_translate_for_search`), jeu d'évaluation | `ht-const-mandate` cite l'article 134-1 |
| P1-2 | Questions à plusieurs sources : rappel de 1/4 | B | 1 j | Recherche (équilibrage, `top_k`) | Les 2 articles attendus sont cités dans les 2 cas |
| P1-3 | Masquer ou marquer « bientôt » les réglages « style » et « public », sans effet sur le moteur | C | 1 h | Page Paramètres | Aucun réglage visible sans effet |
| P1-4 | `npm audit fix` dans le backend (`cross-spawn`) | C | 30 min | `backend/package-lock.json` | `npm audit --omit=dev` : 0 vulnérabilité critique ; tests OK |
| P1-5 | Avertissement du cache sans durée (fuite d'information entre utilisateurs, S2) | B | 30 min | `answer.py` | Le message ne révèle plus la date d'une autre requête |
| P1-6 | Numéros d'article manquants dans le Code pénal (15 %) | B | 2 à 3 j | Chunking et OCR | Moins de 5 % de fragments `unresolved` |
| P1-7 | Corriger les 2 tests AuthPage en échec | C | 1 h | `AuthPage.test.jsx` | Frontend : 264/264 tests |
| P1-8 | Route de santé NestJS | C | 1 h | `public-api` | `/api/v1/health` → 200 |
| P1-9 | Mention des fournisseurs externes (OpenAI, Lambbi) dans la page de confidentialité | A + C | 1 h | Page confidentialité | Données envoyées et conservation non garantie décrites |

## P2 — Après le hackathon

- Corpus complet, avec la révision de 2011 et le droit pénal en vigueur ; validation par un juriste.
- Corrections OCR à grande échelle.
- GPU hébergé (voir `docs/architecture/GPU_HOSTING_COMPARISON.md`).
- Rôles de base de données en production ; reprise après sinistre.
- Gouvernance des sources ; observabilité ; tests d'intrusion.
- Contexte conversationnel (envoyer l'historique au moteur).
- Regroupement des chemins de dictée et de lecture vocale.
- `pip-audit` du moteur IA ; vérification de la conservation des données par les fournisseurs.

## 4. Liste de contrôle de la démonstration (P0-0)

| # | Étape | Résultat attendu | Si ça échoue |
|---|---|---|---|
| 1 | `bash demo/stop-demo.sh`, puis démarrage des 4 services et `bash demo/check-demo.sh` | Tout `[OK]` | Relancer le service en échec ; voir `demo/README.md` |
| 2 | Connexion | Accès à `/assistant` | Session expirée : se reconnecter (préparer le mot de passe) |
| 3 | « Quelles sont les conditions pour être élu Président de la République ? » | Article 135 cité, avertissement « article modifié en 2011 » | Montrer la réponse préchauffée (cache) |
| 4 | Ouvrir la source | Fiche de l'article 135, page, statut « à vérifier » | — |
| 5 | « Quel est le taux de la TVA en Haïti en 2026 ? » | Abstention explicite | — |
| 6 | « Quelle ville est la capitale de la République d'Haïti ? » | Article 1-1 | — |
| 7 | Question en créole « Kiyès ki chwazi Premye Minis la ? » (article 137 cité dans ce benchmark) | Sans crédit OpenAI : réponse en français + avertissement « n'a pas pu être traduite » | Expliquer le repli honnête |
| 8 | Bouton « Lire » sur une réponse en créole (Lambbi) | Lecture après jusqu'à 1 min au démarrage à froid | La voix du navigateur prend le relais (automatique) |
| 9 | Télécharger la réponse en Word et en PDF | Fichiers ouverts, citations présentes | Ne pas montrer |
| 10 | (Optionnel) Conversation vocale, branche `feat/voice-conversation` | Tour complet en 1 à 2 min | Ne pas montrer si l'étape 8 a échoué |

**Ne pas montrer :**
- l'analyse de documents (masquée) ;
- les questions à plusieurs sources ;
- la question créole sur la durée du mandat ;
- le Code pénal présenté comme droit applicable.

## 5. Plan de secours

| Incident | Réponse |
|---|---|
| Ollama en panne | `check-demo.sh` le signale. Relancer Ollama, puis le moteur (préchauffage : 35 à 48 s). Pendant ce temps, montrer les réponses déjà en cache. |
| Génération lente | Annoncer environ 1 min ; utiliser les questions préchauffées (P0-7). |
| OpenAI sans quota | Comportement attendu : réponse en français signalée. Le dire. |
| Lambbi froid ou en échec | Délai jusqu'à 120 s, puis voix du navigateur automatiquement. |
| Coupure réseau | Tout le RAG est local : questions et réponses fonctionnent. Seuls la connexion Supabase, Lambbi et OpenAI s'arrêtent. **Se connecter avant le jury.** |
| Session expirée | Se reconnecter ; les conversations restent dans le navigateur. |
| Échec du streaming | Le frontend se replie sur `/answers` (réponse complète sans progression). |

## 6. Vérification des correctifs (3 décembre, après redémarrage sur `fix/jury-p0`)

| Contrôle | Résultat |
|---|---|
| `demo/stop-demo.sh` | 3 processus arrêtés (ports 5174, 3000 et 8000), ports libres |
| Redémarrage et `check-demo.sh` | « Prêt pour la démonstration », toutes les lignes `[OK]` ; préchauffage du moteur en 48 s |
| Réglage `creole_translation` | `gpt-5.4-mini-2026-03-17` (plus de `+local`) |
| Question créole « Konbyen tan manda Prezidan an dire ? » | **54 s** (avant : 74 s ; pire cas avant : 224 s) ; avertissement `language_fallback` ; plus de texte incohérent. **Source toujours fausse** (Code pénal, complicité) → P1-1 ; question exclue de la démo. |
| Variable `VITE_DOCUMENT_ANALYSIS` servie par Vite | `"false"` |
| Tests | Moteur IA 142 OK (4 ignorés) ; backend 266/266, `tsc` OK ; frontend 262/264 (2 échecs AuthPage, déjà présents sur `main`), lint sans erreur, build OK |
