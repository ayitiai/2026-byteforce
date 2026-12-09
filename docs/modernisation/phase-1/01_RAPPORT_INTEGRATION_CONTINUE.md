# Phase 1 — Rapport 01 : intégration continue

Date : 9 décembre 2026 · Branche : `ci/github-actions` (base `696597f`) · Commits : `4e6f04a`, `31ec744`, `cc26d84`, `66fe50b`, `c2b4070`

## 1. Ce qui a été livré

Le fichier `.github/workflows/ci.yml` définit le workflow **CI**. Il se déclenche à chaque `push`, à chaque `pull_request` et manuellement. Il a les permissions `contents: read` et **n'utilise aucun secret**.

| Job | Étapes | Échoue si |
|---|---|---|
| `ai-engine` | Python 3.13 ; `pip install -r requirements-ci.txt` ; `unittest discover -v` | un test échoue ou ne peut pas être importé |
| `backend` | Node 24 ; `npm ci` ; lint ; build ; Jest (`--ci --json`) ; `npm audit --omit=dev --audit-level=high` | erreur de lint, de compilation ou de test ; vulnérabilité élevée en production |
| `frontend` | Node 24 ; `npm ci` ; lint ; couverture i18n ; Vitest (rapport JSON) ; build de production ; `npm audit` | idem, plus une clé de traduction manquante |
| `retrieval-eval` | pgvector 0.8.7 / PG 17 éphémère ; chargement du snapshot du corpus ; E5 à la révision épinglée ; `eval_retrieval_quality.py` (27 cas) ; `check_retrieval_baseline.py` | **toute baisse** d'une métrique de groupe ou d'un cas par rapport à la référence |

Fichiers ajoutés :

- `ai-engine/requirements-ci.txt` : dépendances de test légères. Les tests simulent les modèles : ni torch, ni téléchargement de modèle.
- `.github/scripts/test-summary.mjs` : écrit dans le résumé du run (`$GITHUB_STEP_SUMMARY`) le nombre de tests réussis, échoués, ignorés et en échec attendu, et le nom de chaque test échoué. Il n'écrit ni variable d'environnement ni contenu de requête.
- `ai-engine/data/evaluations/retrieval_baseline_v1.json` : référence mesurée sur `696597f`, liée à l'empreinte du snapshot (`4a83d288…`) et à la révision E5 (`fd1525a9…`).
- `ai-engine/scripts/check_retrieval_baseline.py` : compare le résultat à la référence avec une tolérance de 0,005. Il signale les améliorations sans échouer, et écrit un rapport Markdown dans le résumé du run.

## 2. Correspondance avec la décision

| Exigence | Réponse |
|---|---|
| Automatiser les suites moteur, backend, frontend | Jobs `ai-engine`, `backend`, `frontend` |
| Intégrer l'évaluation du retrieval | Job `retrieval-eval` (jeu `retrieval_gold_v1.json`, 27 cas dont 15 en créole) |
| Documenter réussis / échoués / ignorés | Tableau par job dans le résumé du run ; journal `unittest.log` et résultat d'évaluation conservés comme artefacts |
| Échouer en cas de régression | Tout test rouge ; toute baisse du retrieval (groupes `all`, `creole`, `french`, `multi_article` et chaque cas) |
| Ne jamais exposer de secrets | Aucun secret référencé. Le mot de passe PostgreSQL est un jeton jetable (`ci-throwaway`) d'un service local au runner, sans port public. Les traductions créoles viennent du cache versionné : aucun appel à un LLM |

Le chargement du corpus est vérifié de trois façons :

- SHA-256 de l'archive comparé à `MANIFEST.json` ;
- nombre de sources égal au manifeste ;
- nombre de passages et d'embeddings égal au manifeste pour chaque source.

Un écart arrête le job avant l'évaluation.

## 3. Exécutions sur GitHub Actions (dépôt `ayitiai/2026-byteforce`)

| Run | Commit | Moteur IA | Backend | Frontend | Évaluation du retrieval | Résultat |
|---|---|---|---|---|---|---|
| [48304824226](https://github.com/ayitiai/2026-byteforce/actions/runs/48304824226) | `66fe50b` | ✅ | ✅ | ✅ | ❌ à l'étape « Run the evaluation » | Échec |
| [48305919121](https://github.com/ayitiai/2026-byteforce/actions/runs/48305919121) | `c2b4070` | ✅ | ✅ | ✅ | ✅ aucune régression | **Réussi** |

**Cause du premier échec :**

- `eval_retrieval_quality.py` importe `app.demo.answer`, qui importe `app.claude.*`, qui importe `anthropic` dès le chargement du module.
- Le job d'évaluation n'installait que `requirements-embedding.txt`, où `anthropic` n'est pas déclaré : le script s'arrêtait à l'import, avant toute évaluation.
- En local, le venv contenait toutes les dépendances : le défaut n'était pas visible.
- Confirmation dans un venv vierge : `ModuleNotFoundError: No module named 'anthropic'`.

**Correctif (`c2b4070`) :**

- Le job installe aussi `requirements-ci.txt`.
- Vérification dans un venv vierge : tous les imports du script se résolvent.
- Le second run a validé de bout en bout : installation de torch CPU, téléchargement d'E5 à la révision épinglée, chargement du snapshot avec contrôle d'empreinte et des comptes, évaluation des 27 cas, comparaison à la référence.

## 3 bis. Preuves de validation locales (avant la première exécution sur GitHub)

Chaque étape a d'abord été rejouée localement :

| Vérification | Résultat |
|---|---|
| Moteur dans un venv propre (Python 3.13.17), `requirements-ci.txt` seul, worktree propre de `696597f` | **238 tests, OK, 4 ignorés** |
| Backend dans un worktree propre : `npm ci`, lint, build, Jest | ci 0, lint 0, build 0 ; **318/318 (49 suites)** |
| Frontend dans un worktree propre : `npm ci`, lint, i18n, Vitest, build (avec `VITE_API_BASE_URL` factice) | 0 / 0 / 0 ; **328/328 (55 fichiers)** ; build 0. Voir la limite 4 |
| Évaluation du retrieval (conteneur pgvector jetable sur 127.0.0.1, base `*_test`) | Métriques historiques reproduites exactement |
| `check_retrieval_baseline.py` sur ce résultat | « Regressions: 0 », code de sortie 0 |
| `check_retrieval_baseline.py` sur un résultat dégradé simulé (`fr-theft-penalty` R@5 → 0) | 3 régressions, code de sortie 1 |
| `check_retrieval_baseline.py --manifest` avec une empreinte de snapshot modifiée | 1 régression (« corpus snapshot … is not the baseline's »), code de sortie 1 |
| Contrôles shell du chargement (empreinte, sources, comptes) | Cas nominal accepté ; source inconnue détectée |
| `test-summary.mjs` sur un journal avec échec et sur un rapport absent | Tableau correct ; test échoué nommé ; avertissement « no report » |
| `test-summary.mjs` sur les vrais rapports (moteur après fusion avec `fix/jurisdiction-filter`, Jest, Vitest) | 253 réussis + 4 ignorés = 257 ; 318/318 ; 328/328. Une première version comptait les lignes « … ok » et sous-estimait le moteur (164) : des journaux s'intercalent. Elle a été corrigée pour lire la ligne finale d'unittest |
| Syntaxe YAML | `yaml.safe_load` : 4 jobs |

Les 4 tests ignorés sont des tests d'intégration activés à la demande. Ils exigent un artefact d'extraction, le vrai modèle E5 ou une base locale explicite :

- `test_constitution_segmentation` ;
- `test_real_embedding_integration` ;
- `test_retrieval_postgres_integration`.

Le job `retrieval-eval` couvre cette chaîne de bout en bout.

## 4. Limites et points d'attention

1. **Actions sur Node 20.** GitHub signale que `actions/checkout@v4`, `setup-python@v5`, `cache@v4` et `upload-artifact@v4` ciblent Node 20, déprécié ; elles sont exécutées sous Node 24. Ce n'est qu'un avertissement, sans effet sur le résultat. Passer aux versions majeures suivantes lors d'une prochaine maintenance.
2. **Le workflow tourne sur chaque branche poussée.** C'est le cas sur le fork `hack509` comme sur `ayitiai/2026-byteforce`. Il consomme des minutes Actions : environ 4 jobs, dont un d'environ 10 minutes au premier run. Il ne déploie rien, et le workflow existant `runpod-image.yml` n'est pas modifié.
3. **`npm audit --audit-level=high`** peut faire échouer un build sans changement de code si un avis de sécurité est publié. C'est voulu : c'est une porte de sécurité.
4. **Test frontend sensible à la charge.** Un essai a donné 327/328 alors que trois installations et trois suites tournaient en parallèle sur le même poste. Le test en cause est `AppShell.test.jsx`, « groups the history by date… ». Le premier chargement paresseux d'une route a dépassé le délai de 5 s. Relancé seul puis en suite complète : 328/328. Le test n'a pas été modifié (hors périmètre). Si ce cas réapparaît en CI, il faut précharger les routes dans ce fichier de test, pas relancer automatiquement les tests (une relance masquerait de vraies régressions).
5. **Référence de retrieval.** La référence est figée sur le snapshot actuel. Une amélioration voulue du retrieval (reranker, nouveau corpus) exige de **régénérer la référence dans le même commit**, avec la nouvelle empreinte de snapshot. Avec `--manifest`, que la CI passe toujours, le script échoue si l'empreinte du snapshot ou la révision E5 de `MANIFEST.json` diffère de celle de la référence.
6. **Hors périmètre de cette CI :**
   - `pip-audit` (dépendances Python) ;
   - recherche de secrets (gitleaks) ;
   - SAST.

   Ils sont recommandés en étape suivante. Le constat S-12 de l'audit reste donc partiellement ouvert.
7. **Évaluation des réponses (LLM) non intégrée.** Elle exige un GPU et Ollama. Elle relève du benchmark soumis à autorisation financière séparée.

## 5. Activation

Le workflow est actif sur `ayitiai/2026-byteforce` : la branche `ci/github-actions` y a été poussée (dépôt d'équipe uniquement, pas le fork `hack509`). Il s'applique à toutes les branches dès que `ci/github-actions` est fusionnée dans `main`. Pour rendre la CI bloquante, il faut ensuite déclarer les jobs `AI engine — unit tests`, `Backend — lint, build, tests`, `Frontend — lint, i18n, tests, build` et `Retrieval evaluation — regression gate` comme vérifications obligatoires dans la protection de la branche `main`. Ce réglage se fait dans GitHub, par un administrateur du dépôt.
