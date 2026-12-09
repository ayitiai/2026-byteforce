# Modernisation de JuriPredict — phase 1

Travaux autorisés par la décision technique du 9 décembre 2026 (« audit accepté avec réserves »). Point de départ : `696597f`. `main` n'est pas modifiée.

| # | Livrable | Branche | Nature |
|---|---|---|---|
| 01 | [Rapport d'intégration continue](01_RAPPORT_INTEGRATION_CONTINUE.md) | `ci/github-actions` | Code + rapport |
| 02 | [Rapport de correction du filtre juridictionnel](02_RAPPORT_FILTRE_JURIDICTIONNEL.md) | `fix/jurisdiction-filter` | Code + tests + rapport |
| 03 | [Résultats complets des suites de tests](03_RESULTATS_TESTS.md) | `docs/modernisation-phase-1` | Rapport |
| 04 | [État de sécurité du moteur FastAPI](04_SECURITE_MOTEUR_FASTAPI.md) | `docs/modernisation-phase-1` | Analyse + propositions (rien appliqué) |
| 05 | [Plan détaillé de validation des datasets juridiques](05_PLAN_VALIDATION_DATASETS.md) | `docs/modernisation-phase-1` | Plan |
| 06 | [Plan de reconstruction du RAG](06_PLAN_RECONSTRUCTION_RAG.md) | `docs/modernisation-phase-1` | Plan |
| 07 | [Conception de la vérification des réponses](07_CONCEPTION_VERIFICATION_REPONSES.md) | `docs/modernisation-phase-1` | Conception |
| 08 | [Licence Qwen2.5-3B, alternatives, coût du benchmark](08_LICENCES_ET_MODELES.md) | `docs/modernisation-phase-1` | Étude + demande d'autorisation financière |

Les rapports 01 et 02 se trouvent sur leurs branches de code. Les liens ci-dessus fonctionnent une fois les trois branches fusionnées.

## Ce qui n'a pas été fait (conformément à la décision)

- Aucune base de production modifiée ; aucune migration.
- Aucun corpus supprimé ou remplacé ; aucun modèle remplacé ou sélectionné.
- Aucun déploiement ; aucune branche poussée.
- Aucun GPU loué.

## Décisions attendues

1. Pousser les branches, et vers quel dépôt. Le fork `hack509` déclenche les déploiements.
2. Déployer le correctif du filtre juridictionnel (autorisation de production).
3. Comportement du parcours pénal « futur code » à partir du 1er janvier 2027 (rapport 05 §4.2), **avant cette date**.
4. Mesures de sécurité C1 à C6 du rapport 04 (code du moteur, puis déploiement).
5. Désignation d'un juriste et d'un second relecteur (rapports 05 et 06).
6. Autorisation financière du benchmark GPU (rapport 08 §4 : plafond proposé de 50 $ de GPU).
