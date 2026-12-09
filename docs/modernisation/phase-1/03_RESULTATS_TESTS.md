# Phase 1 — Rapport 03 : résultats complets des suites de tests

Date : 9 décembre 2026 · Poste local Windows 10, Python 3.13.17, Node 24 · Base commune : `696597f`

## 1. Synthèse

| Suite | Avant (`696597f`) | Après (CI + correctif fusionnés) | Échecs | Ignorés |
|---|---|---|---|---|
| Moteur IA (unittest) | 238 tests OK | **257 tests OK** (+19 tests de juridiction) | 0 | 4 (intégrations activées à la demande) |
| Backend (Jest) | 318/318, 49 suites | 318/318 (inchangé) | 0 | 0 |
| Frontend (Vitest) | 328/328, 55 fichiers | 328/328 (inchangé) | 0 | 0 |
| Lint, build, i18n | Backend lint (avertissements seulement) et build OK ; frontend oxlint, i18n:check et build OK | Idem | 0 | — |
| Évaluation du retrieval (27 cas) | Référence mesurée | Identique : 0 régression | 0 | — |

« Après » correspond à la fusion de `ci/github-actions` et `fix/jurisdiction-filter`, faite dans un worktree jetable. La fusion est propre, sans conflit.

## 2. Moteur IA

| Exécution | Contexte | Résultat |
|---|---|---|
| Venv propre, `requirements-ci.txt` seul, worktree propre de `696597f` | Reproduit la CI | `Ran 238 tests` — `OK (skipped=4)` |
| Fusion CI + correctif | Environnement local | `Ran 257 tests` — `OK (skipped=4)` |
| Résumé de CI (`test-summary.mjs`) sur ce journal | Ce qu'affichera GitHub | 253 réussis, 0 échec, 4 ignorés, total 257 |

Tests ignorés, tous volontaires (activation explicite nécessaire) :

- `test_real_embedding_integration` : vrai modèle E5 en cache local ;
- `test_retrieval_postgres_integration` (3 tests) : base locale explicite et E5 réel.

Ces chaînes sont couvertes de bout en bout par le job `retrieval-eval`.

## 3. Filtre de juridiction (preuve avant et après)

| Commit | Contenu | Résultat de `tests.test_jurisdiction_filter` |
|---|---|---|
| `bc864eb` | Tests de régression ajoutés **avant** le correctif ; défauts marqués `expectedFailure` | `Ran 14 tests` — `OK (expected failures=8)` : les 8 défauts sont reproduits, les 6 refus légitimes passent déjà |
| `647033f` | Correctif ; marqueurs retirés ; 5 tests de signaux ajoutés | `Ran 19 tests` — `OK` |

Cas imposés par la décision :

| Question | Attendu | Résultat |
|---|---|---|
| « Perd-on la nationalité haïtienne en acquérant la nationalité française ? » | Répondre (droit haïtien) | Répond |
| « Ekske yon Ayisyen pèdi nasyonalite li lè li pran nasyonalite dominikèn ? » | Répondre | Répond |
| « Explique-moi cet article en français. » | Répondre (langue de réponse) | Répond |
| Droit français seul : « Que prévoit le droit français sur le divorce ? » et « Que dit le Code civil français sur l’adoption ? » | Refuser | Refuse |

Le détail se trouve dans le rapport 02 (branche `fix/jurisdiction-filter`).

## 4. Backend et frontend

| Vérification | Résultat |
|---|---|
| Backend, worktree propre : `npm ci`, `npm run lint`, `npm run build`, `npm test -- --ci` | 0 / 0 / 0 ; `Tests: 318 passed, 318 total` ; `Test Suites: 49 passed` |
| Backend, rapport JSON lu par le script de résumé | 318 réussis, 0 échec, 0 ignoré |
| Frontend, worktree propre : `npm ci`, lint, `i18n:check`, Vitest, build | 0 / 0 / 0 ; 328/328 ; build 0 |
| Frontend, rapport JSON lu par le script de résumé | 328 réussis, 0 échec, 0 ignoré |

**Instabilité observée (une fois) :** 327/328 pendant une exécution où trois installations et trois suites tournaient en parallèle sur le poste. Test en cause : `AppShell.test.jsx`, « groups the history by date… ». Le premier chargement paresseux de route a dépassé 5 s. Relancé seul (15/15), puis en suite complète (328/328), il passe. Le code n'est pas en cause. Le test n'a pas été modifié (voir rapport 01, §4).

## 5. Évaluation du retrieval

Conditions :

- snapshot `4a83d288…` vérifié (empreinte et comptes : 460 + 82 + 1 011 passages) ;
- E5-small, révision `fd1525a9…` ;
- conteneur pgvector jetable sur 127.0.0.1 ;
- traductions créoles depuis le cache versionné, sans LLM.

| Groupe | Cas | Recall@5 | Recall@10 | Context recall | Precision@5 | MRR | nDCG@10 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Tous | 27 | 0,852 | 0,870 | 0,861 | 0,274 | 0,593 | 0,709 |
| Créole | 15 | 0,867 | 0,867 | 0,867 | 0,280 | 0,589 | 0,753 |
| Français | 7 | 1,000 | 1,000 | 1,000 | 0,257 | 0,679 | 0,760 |
| Multi-articles | 6 | 0,667 | 0,750 | 0,708 | 0,333 | 0,569 | 0,580 |

Ces chiffres reproduisent exactement les mesures historiques. Ils constituent la référence `retrieval_baseline_v1.json`.

Contrôles de la porte de régression :

| Entrée | Résultat attendu | Obtenu |
|---|---|---|
| Résultat de référence | 0 régression, code 0 | ✅ |
| Résultat dégradé (`fr-theft-penalty` R@5 → 0) | Échec | 3 régressions, code 1 ✅ |
| Manifeste avec une autre empreinte de snapshot | Échec | 1 régression (« regenerate the baseline »), code 1 ✅ |

## 6. Ce qui n'a pas été exécuté

- Le workflow sur GitHub Actions : il faut pousser la branche, ce qui n'est pas autorisé à ce stade.
- L'évaluation des réponses générées (LLM) : elle demande un GPU et relève du benchmark soumis à autorisation financière.
- Les tests de bout en bout dans un navigateur et les tests de charge.
