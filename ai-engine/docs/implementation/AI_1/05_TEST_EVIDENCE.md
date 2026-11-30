# AI.1 â€” Preuves dâ€™exÃ©cution des tests

## RÃ©sultats

Commande rÃ©ussie depuis `ai-engine/` avec Python systÃ¨me 3.13.17 :

```powershell
python -m unittest discover -s tests -v
```

**RÃ©sultat final : 15 tests exÃ©cutÃ©s, 15 rÃ©ussis, 0 Ã©chouÃ©.** Temps observÃ© au dernier passage : 0,441 s. La premiÃ¨re exÃ©cution complÃ¨te via le virtualenv a Ã©chouÃ© avant import des tests (`pydantic` et `httpx` absents de `ai-engine/.venv`). Le virtualenv local est donc incomplet; le Python systÃ¨me a les dÃ©pendances requises. Aucun paquet ni poids de modÃ¨le nâ€™a Ã©tÃ© installÃ©.

Les cas passent couvrent : mÃ©triques de ranking et blocage de cas sans labels, API interne protÃ©gÃ©e et fail-closed, health check minimal, docs OpenAPI coupÃ©es, validation de champ inconnu, validation/extraction PDF, revue nommÃ©e, chunking et exclusion des sources historiques/non indexÃ©es.

## ContrÃ´les manuels de schÃ©mas et interface AI.1

Avec le Python systÃ¨me, des exemples minimaux `AnswerRequest`, `AnswerResponse` et `AnalyzeResponse` valides ont Ã©tÃ© passÃ©s Ã  `model_validate`; ils se valident correctement. `python -m compileall -q app` a rÃ©ussi. Un encodeur factice confirme le format/dimension du rÃ©sultat E5 et lâ€™acceptation/refus des chunks Ã©ligibles et en attente; aucun vrai modÃ¨le nâ€™a Ã©tÃ© chargÃ©. Ce contrÃ´le ne remplace pas des tests de contrats automatisÃ©s sur les cas limites.

## Limites de preuve

- Les 15 tests sont ceux dÃ©jÃ  prÃ©sents avant les fondations AI.1; ils ne valident pas lâ€™adaptateur E5 ni les nouveaux champs imbriquÃ©s.
- Les tests existants prouvent que lâ€™API renvoie toujours 503 authentifiÃ©, et non quâ€™un RAG rÃ©pond.
- Aucun test Postgres, pgvector, migration, requÃªte externe, tÃ©lÃ©chargement de modÃ¨le ou benchmark lÃ©gal nâ€™a Ã©tÃ© exÃ©cutÃ©.
- Les rÃ©sultats dâ€™un Python systÃ¨me masquent le manque de dÃ©pendances du virtualenv reproductible. `httpx` est utilisÃ© par les tests mais absent de `requirements.txt`; le prochain lot doit sÃ©parer et verrouiller dÃ©pendances runtime/test/embedding.
- Aucun test de code backend NestJS nâ€™a Ã©tÃ© exÃ©cutÃ© dans cette phase; les contrats NestJS ont Ã©tÃ© inspectÃ©s statiquement.


