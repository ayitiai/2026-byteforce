# Rapport de stabilisation — démo jury JuriPredict

**Date :** 1er décembre 2026 · **Base :** `main` @ `fbfb9e3` + modifications locales **non commitées** (aucune autorisation de commit pour cette mission).
**État initial :** `01_INITIAL_TECHNICAL_ASSESSMENT.md` · **Preuves brutes :** `docs/hackathon/evidence/`.

## 1. Modifications réalisées

| # | Modification | Fichiers | Constat traité |
|---|---|---|---|
| M-01 | Mesure par étape (traduction, embedding, recherche, génération) et métriques Ollama (jetons, durées) dans les journaux du moteur IA | `ai-engine/app/demo/answer.py`, `llm.py` | C-01 |
| M-02 | Préchargement en arrière-plan d'E5 et de Qwen au démarrage, `keep_alive` Ollama de 30 min (configurable) | `ai-engine/app/main.py`, `llm.py`, `config.py` | C-01, C-07 |
| M-03 | Routage de corpus quand la question en nomme un seul (« constitution », « pénal, peine, vol, crime… », formes créoles comprises) | `answer.py` (`route_corpora`) | C-02 |
| M-04 | Recherche globale équilibrée : meilleurs passages de chaque corpus, puis fusion par score | `answer.py` (`_search`) | C-02 |
| M-05 | Passages plafonnés selon le rang (1 200 caractères pour le premier, 600 pour les suivants), coupe sur un mot avec la marque « […] » | `answer.py`, `config.py` | C-01 |
| M-06 | Code pénal de 2020 : introduction imposée « décret publié mais non en vigueur », avertissement `not_in_force`, règle dans le prompt système, nouvelle note d'applicabilité | `answer.py`, `build_demo_index.py`, base locale (2 lignes de `demo.source`, colonne `applicability_note` uniquement) | C-03 |
| M-07 | Avertissement `amended_article` quand un article constitutionnel cité figure dans la liste des dispositions modifiées en 2011/2012 | `answer.py` (`AMENDED_2012_ARTICLES`) | C-04 |
| M-08 | Descriptions de corpus explicites : « texte original sans l'amendement de 2011 », « texte publié, non en vigueur » | `backend/src/modules/public-api/public-api.service.ts` | C-03, C-04 |
| M-09 | Indicateur d'attente : phase de traitement et secondes écoulées. Le compteur est masqué aux lecteurs d'écran, seule la phase est annoncée ; traductions créoles ajoutées. | `frontend/src/pages/ChatPage.jsx`, `frontend/src/lib/i18n.ht.js` | C-05 |
| M-10 | Variable `HOST` facultative dans NestJS (comportement inchangé si absente). La démo écoute sur `127.0.0.1`, et le frontend de démo appelle `http://127.0.0.1:3000`. | `backend/src/main.ts`, `demo/start-backend.sh`, `demo/start-frontend.sh` | C-06 |
| M-11 | Script de contrôle avant démo, en lecture seule : services, 401, ports en boucle locale, modèle en mémoire | `demo/check-demo.sh` | C-08 |
| M-12 | Tests ajoutés : statut juridique, routage, équilibrage ; la doublure de dépôt respecte désormais le filtre de corpus | `ai-engine/tests/test_demo_answer.py` (12 → 20 tests) | — |
| M-13 | Script d'évaluation de la recherche globale | `ai-engine/scripts/eval_global_retrieval.py` | — |
| M-14 | Dossier jury : README de démo, script, questions-réponses, architecture | `demo/*.md` | — |

**Non modifié :**
- les PDF et artefacts OCR ;
- le contenu des passages indexés ;
- la sécurité (AuthGuard, jeton de service, RBAC, AAL2, RLS) ;
- les statuts de gouvernance (AI.3F reste `AI_3F_BLOCKED_APPROVAL`) ;
- l'infrastructure distante.

Aucune migration n'a été exécutée, aucun volume supprimé.

## 2. Mesures avant / après

Toutes les mesures sont faites sur le même poste (i5-6300U, CPU seul), par appels directs au moteur IA. Journaux complets : `evidence/engine_stage_timings.log`.

| Question | Avant | Après | Remarque |
|---|---|---|---|
| Q1 « conditions constitutionnelles pour être élu Président… » | **137,5 s** : embedding 34,0 s, génération 103,3 s | **90,3 s** (1ʳᵉ fois après redémarrage) ; **31,0 s** (question répétée) | Passages : avant, 2 pages pénales hors sujet, article 135 en 4ᵉ position ; après, l'article 135 est en 1ʳᵉ position. 31 s grâce au cache de prompt d'Ollama. |
| Q1 sans le mot « constitutionnelles » | Article 135 **non retrouvé** (évaluation de la recherche) | **84,7 s**, réponse fondée sur l'article 135 | Effet de M-04 |
| « Quelle est la peine prévue pour le vol ? » | — | **72,5 s** | Avertissement `not_in_force` présent ; introduction imposée ajoutée ensuite (M-06), vérifiée par test unitaire |
| « divorce en France » | ~0 s | **0,0 s**, abstention | Inchangé |
| Question en créole (président) | ~200 s (session précédente) | **135,1 s** | Avertissement `language_fallback` : réponse mêlée de français |
| Transcription de 4 s d'audio (FR) | 5,0 s | 5,0 s | Inchangé |
| Démarrage du moteur IA | E5 chargé à la 1ʳᵉ question | Préchargement de 23–24 s en arrière-plan | L'API répond pendant le préchargement |

**Lecture honnête :**
- **Gain principal :** la suppression des 34 s de chargement à froid d'E5.
- **Génération :** elle passe de 103 s à environ 85–90 s. Une part de cet écart tient à la variabilité de la machine. Le nombre de jetons du prompt est resté proche (1 556 contre 1 573), car le passage de l'article 135 est désormais complet (1 174 caractères, contre 1 000 auparavant). Le gain de qualité prime ici sur le gain de vitesse.
- **Gain de fiabilité de la recherche** (`evidence/global_retrieval_balance_eval.txt`, 10 questions annotées par l'équipe, en mode global) :

| Métrique | Avant | Après |
|---|---|---|
| hit@4 | 0,70 | **1,00** |
| hit@1 | 0,50 | 0,50 |
| MRR@4 | 0,55 | **0,683** |

  Petit échantillon : c'est un indicateur.

## 3. Tests

| Suite | Commande | Résultat | Nature |
|---|---|---|---|
| Moteur IA | `ai-engine/.venv/Scripts/python.exe -m unittest discover -s tests` | **102 OK, 4 ignorés** | Unitaires avec doublures. Les 4 ignorés sont des intégrations qui exigent une base ou un modèle dédiés. |
| API NestJS | `npm test` | **207/207**, 38 suites | Unitaires et contrôleurs, avec dépendances simulées |
| API NestJS, typage | `npx tsc --noEmit -p tsconfig.build.json` | OK | Code de production |
| API NestJS, lint | `npm run lint` | Code de sortie 0 ; 17 avertissements, tous dans des `*.spec.ts`, préexistants | — |
| Frontend | `npx vitest run` | **226/228** | Les 2 échecs (connexion Google/GitHub) dépendent de `frontend/.env`. Avec `VITE_SUPABASE_URL` vide : 5/5. Préexistants. |
| Frontend, lint et build | `npm run lint`, `npm run build` | OK : 2 avertissements préexistants, build en 4,3 s | — |
| Bout en bout réel | `ai-engine/scripts/ask_demo_engine.py`, appels authentifiés au moteur IA | Voir §2 | **Intégration réelle** : PostgreSQL, E5, Qwen, Whisper |
| Navigateur (Playwright) | `/`, `/assistant`, `/connexion`, puis une question en invité | Pages OK, 0 erreur console. `GET /api/v1/corpora` 200 depuis le navigateur. Question en invité : 401 et message « vous n'êtes pas connecté·e », sans réponse inventée. | **Intégration réelle**, sans compte |

**Non testé :** une question complète posée **dans l'interface par un utilisateur connecté**. Ce test exige les identifiants Supabase du responsable de projet, que nous n'avons pas utilisés.

## 4. Liste de contrôle finale

| Élément | Statut | Preuve |
|---|---|---|
| Services démarrés et contrôlés | **PASS** | `bash demo/check-demo.sh` : tous `[OK]` |
| Services privés en boucle locale (8000, 3000, 55433, 11434) | **PASS** | `check-demo.sh`, `netstat` |
| Authentification exigée (réponses, voix) | **PASS** | 401 sans jeton ; 401 en invité dans le navigateur |
| CORS limité à l'origine de démo | **PASS** | `Access-Control-Allow-Origin: http://localhost:5174` |
| Question constitutionnelle, article 135 cité | **PASS** | `evidence/answer_final_president.json` |
| Signal « article 135 modifié en 2011/2012 » | **PASS** | Avertissement `amended_article` dans les réponses Q1 |
| Code pénal présenté comme non en vigueur | **PASS** (moteur) | Avertissement `not_in_force` mesuré ; introduction couverte par un test unitaire |
| Abstention hors corpus | **PASS** | `evidence/answer_final_france.json` (0,0 s) |
| Citations traçables (passage, page, extrait) | **PARTIAL** | Identifiants de passage renvoyés et vérifiés. L'affichage détaillé dans l'interface connectée n'a pas été vu dans cette session (vu lors de sessions précédentes). |
| Questions successives | **PASS** | 3 puis 3 questions enchaînées sans erreur ni redémarrage |
| Entrée vocale FR (Whisper local) | **PASS** | Extrait de 4 s transcrit correctement en 5,0 s |
| Entrée vocale créole | **NOT TESTED** | Pas d'enregistrement créole disponible ; aucune voix française ou créole installée sur le poste |
| Sortie vocale (navigateur) | **NOT TESTED** | Exige l'interface connectée et une écoute humaine |
| Réponse en créole | **PARTIAL** | 135 s, contenu correct mais mêlé de français, avec avertissement `language_fallback` |
| Indicateur d'attente | **PASS** (unitaire et build) | Pas de capture en session connectée |
| Parcours complet connecté dans l'interface | **NOT TESTED** | Identifiants requis : à faire par l'équipe à T-15 min |
| Latence acceptable pour un jury | **PARTIAL** | 85–90 s pour une question nouvelle ; script de démo construit autour de cette attente |
| Tests automatisés | **PASS** | §3 (échecs frontend préexistants et liés à l'environnement) |

## 5. Risques restants

| Risque | Probabilité | Mitigation |
|---|---|---|
| Réponse lente devant le jury | Élevée | Explication pendant l'attente ; répétition à T-15 min pour le cache ; plan B avec l'historique, présenté honnêtement |
| Erreur OCR visible dans une réponse (« fiaitien ») | Élevée | La reconnaître ; renvoi à la page du PDF |
| Liste des articles modifiés incomplète (OCR non relu) | Moyenne | Commentaire dans le code ; la limitation générale de la Constitution reste affichée |
| Le routage par mots-clés envoie une question vers le mauvais corpus | Faible | Ne joue que si un seul corpus est nommé ; sinon, recherche globale équilibrée |
| Session Supabase expirée | Faible | Message 401 explicite ; reconnexion |

## 6. Suites recommandées (hors périmètre de la démo)

1. **P1 :** valider le parcours connecté complet à T-15 min avec le compte de démonstration.
2. **P2 :** authentifier avant de valider le corps de requête dans FastAPI (C-11).
3. **P2 :** corriger le typage des tests backend (C-10).
4. **P2 :** rendre les tests d'authentification frontend indépendants de `.env` (C-09).
5. **Après le hackathon :**
   - indexer l'amendement de 2011 et les codes révisés ;
   - faire valider le corpus par R-JUR ;
   - héberger sur un serveur avec GPU.

## 7. Addendum — comparaison des LLM (3 décembre 2026)

**Méthode.** Benchmark « réponses » de l'admin, exécuté par `ai-engine/scripts/compare_llms.py`, avec les mêmes réglages pour chaque modèle (température 0,1, 4 passages).
- **6 questions :** constitution FR ×2, pénal FR, constitution en créole, 2 questions hors corpus.
- **Machine :** i5-6300U, CPU seul ; un seul modèle en mémoire à la fois.
- **Résultats bruts :** `evidence/llm_comparison.json`.

| Métrique | `qwen2.5:3b` (actif) | `qwen2.5:1.5b` | `llama3.2:3b` |
|---|---|---|---|
| Article attendu cité (4 questions) | **4/4** | 3/4 | 3/4 |
| Précision des citations | 36 % | 25 % | 33 % |
| Abstention correcte hors corpus (2) | **2/2** | 1/2 | **2/2** |
| Questions en erreur | **0** | 1 (réponse tronquée à 1 000 tokens) | 1 (délai de 240 s dépassé, créole) |
| Temps moyen par réponse | 84 s | **48 s** | 59 s |

**Lecture :**
- **`qwen2.5:3b` reste le meilleur choix** : seul modèle sans erreur, qui cite toujours l'article attendu et s'abstient correctement. Son temps moyen est gonflé par la question en créole (208 s).
- **`qwen2.5:1.5b` est écarté malgré sa vitesse.** Sur « Quel est le taux de la TVA en Haïti en 2026 ? », hors corpus, il a **répondu** en citant des articles du Code pénal sans rapport, au lieu de s'abstenir.
- **`llama3.2:3b` est correct en français, mais il échoue en créole** (délai dépassé).

**Point d'amélioration commun.** La précision des citations est faible (25 à 36 %) : les modèles citent aussi des passages voisins (articles 147, 137, 94-2). C'est la prochaine cible pour améliorer le RAG.

**Limites.** L'échantillon est très petit (6 questions annotées par l'équipe) : ces chiffres sont des indicateurs, pas une validation.

**Correctifs apportés pendant la comparaison :**
- activer un LLM décharge le précédent (la saturation mémoire faisait échouer les appels) ;
- une question en erreur ne stoppe plus le benchmark et apparaît dans la colonne « Questions en erreur » ;
- le script réessaie de restaurer le modèle d'origine.

## 8. Addendum — précision des citations, questions créoles, latence (3 décembre 2026)

Toutes les mesures portent sur `qwen2.5:3b`, avec le benchmark « réponses » (6 questions). Résultats bruts : `evidence/citation_grounding_ab.json` et `evidence/latency_ab.json`.

### 8.1 Vérification des citations (activée par défaut)

**Constat.** Le modèle cite presque toutes les sources fournies : il met lui-même `[S1]…[S4]` dans le texte alors que la réponse ne reprend que l'article 135. Ses propres citations ne sont donc pas fiables.

**Correctif** (`_ground_citations`, après génération, avec le modèle E5 déjà chargé) :
- la source principale est le passage le plus proche de la réponse entière ;
- un autre passage n'est gardé que s'il explique une phrase de la réponse avec un écart d'au moins 0,03 ;
- en cas d'erreur, les citations du modèle sont conservées ;
- coût : environ 2 s par réponse ;
- réglable dans Admin → Configuration IA.

| | Sans vérification | Avec vérification |
|---|---|---|
| Article attendu cité | 4/4 | **4/4** |
| Précision des citations | 36 % | **50 %** (57 % lors de la mesure suivante) |
| Abstention correcte | 2/2 | 2/2 |

Le cas créole reste faible : la réponse du modèle contient elle-même une phrase hors sujet (sur le Premier ministre). La vérification garde alors l'article correspondant. C'est une limite de la génération en créole, pas du filtre.

### 8.2 Questions en créole
- 7 questions ajoutées, soit 9 au total : 7 dans le corpus, 2 hors corpus. Articles attendus vérifiés dans le texte indexé ; formulations à faire relire par un locuteur natif.
- Nouveau benchmark « Réponses en créole » dans l'admin.
- Le garde-fou « autre pays » reconnaît maintenant « Frans » en plus de « Lafrans ».

### 8.3 Latence

| Levier | Résultat | Décision |
|---|---|---|
| Threads Ollama (2, 3 ou 4) | ≈ 25 tokens/s en lecture, ≈ 6,4 tokens/s en écriture, quel que soit le réglage | Aucun gain : limite matérielle |
| Réponses de 110 mots et passages secondaires de 500 caractères | Temps moyen des réponses réussies 66 s → 41 s, mais **2 réponses sur 4 emballées** (1 000 tokens, tronquées) ; article attendu 2/4 au lieu de 4/4 | **Rejeté** |
| Réduire à 3 passages | Perte de l'article attendu sur 2 questions sur 10 (mesure de recherche) | Rejeté sans test de génération |
| Cache des réponses (même question, mêmes réglages, 1 h) | Réponse instantanée au lieu de 60 à 120 s, avec un avertissement `cached_answer` visible | **Adopté** ; les benchmarks ne l'utilisent jamais |

**Formule observée :** temps ≈ tokens du prompt ÷ 25 + tokens de la réponse ÷ 6,4. Sur ce portable, la seule voie pour descendre nettement sous la minute pour une question nouvelle est un matériel plus rapide (GPU) ou l'affichage progressif (streaming), non réalisé.


## 9. Addendum — réponses progressives (streaming), 3 décembre 2026

**Branche :** `feat/ai-response-streaming`, non fusionnée.

**Activation :** `AI_STREAMING_ENABLED=true` côté backend ; désactivé par défaut.

**Chaîne :**
1. React (`fetch` en streaming avec le jeton Supabase) ;
2. NestJS `POST /api/v1/answers/stream` (AuthGuard, validation, 10 requêtes/min) ;
3. FastAPI privé `POST /internal/v1/answers/stream` (jeton de service) ;
4. Ollama `stream: true`.

**Traitement des réponses :**
- Le texte de `answer` est extrait au fil de l'eau du JSON produit par le modèle, et envoyé en `token` **provisoire**.
- À la fin, le pipeline existant s'exécute sans changement : filtre de citations, `not_in_force`, `amended_article`, traduction créole, contrat `AnswerResponse`.
- NestJS applique ensuite la même `finalizeAnswer` que `/answers`.

**Mesures** (`evidence/streaming_*.json`, questions jamais posées, `qwen2.5:3b`) :

| Question | Premier texte visible | Temps total |
|---|---|---|
| Durée du mandat (streaming) | 46,0 s (étapes dès 0,1 s) | 64,2 s |
| Conseil électoral (classique, prompt comparable) | 63,8 s | 63,8 s |
| Interprétation de la loi pénale (streaming) | 31,9 s | 68,3 s |
| Premier ministre, prompt déjà en cache Ollama (non représentatif) | 2,1 s | 21,3 s |

**Lecture :**
- le streaming ne rend pas l'inférence plus rapide : le temps total est inchangé ;
- il affiche le texte 18 à 36 s avant la fin, et l'étape en cours dès le départ ;
- le premier token dépend de la lecture du prompt (environ 25 tokens/s).

**Tests :**
- **Moteur IA :** 9 nouveaux tests :
  - extraction de `answer` au fil des fragments, échappements compris ;
  - troncature, erreur du modèle, flux coupé, HTTP 500, délai dépassé, génération vide ;
  - séquence d'événements et filtre de citations appliqué au résultat final ;
  - abstention sans token ;
  - erreur sans `complete` ;
  - annulation à la déconnexion.
- **Backend :** 236/236, dont 13 nouveaux :
  - 401, 404 si désactivé, 400 ;
  - format SSE et en-têtes ;
  - erreur après démarrage, déconnexion du client ;
  - non-régression de `/answers` ;
  - validation finale identique, flux interrompu ou expiré ;
  - erreurs relayées sans détail interne ;
  - analyseur SSE.
- **Frontend :** 242/244, les 2 échecs connus dépendant de `.env` ; 13 nouveaux tests :
  - progression, remplacement par la réponse finale ;
  - erreur, flux interrompu ou coupé ;
  - repli sur 404 ou réseau, pas de repli sur 401 ;
  - annulation ;
  - affichage provisoire sans marqueurs.

**Vérifié en réel :**
- moteur en streaming (ci-dessus) ;
- 401 sans jeton sur la route NestJS ;
- navigateur en invité : appel à la route de streaming, erreur 401 claire, pas de repli ni de texte partiel.

**Non vérifié :**
- le parcours complet **connecté** dans le navigateur (identifiants requis) ;
- donc l'affichage progressif réel dans l'interface et le passage par NestJS avec un vrai jeton (couverts par les tests d'intégration simulés).
