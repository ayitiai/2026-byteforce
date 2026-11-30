# Tests et qualité

| Module | Commande | Résultat |
|---|---|---|
| Frontend | `npm.cmd test -- --reporter=dot` | 35 fichiers, 212 tests passés |
| Backend | `npm.cmd test -- --runInBand` | 28 suites, 138 tests passés |
| AI Engine | `python -m unittest discover -v` | 15 tests passés |
| Frontend | `npm.cmd run build` | réussi |
| Backend | `npm.cmd run build` | réussi |
| Frontend | `npm.cmd run lint` | code 0, six avertissements |

Lint: `ResultPage.jsx` déclaration inutilisée, `Welcome.jsx` paramètre inutilisé, quatre clés en double dans `i18n.ht.js`. Première tentative `npm` bloquée par policy PowerShell; `npm.cmd` fonctionne. `pytest` absent du venv; unittest standard exécuté. Aucun rapport de couverture. Pas d'E2E, DB réelle, Supabase, réseau AI ou tests de charge. Les suites ne certifient pas une qualité juridique.
