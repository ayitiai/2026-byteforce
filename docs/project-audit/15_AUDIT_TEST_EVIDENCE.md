# Audit Test Evidence

**Date:** 28 novembre 2026. **Workspace:** `C:\workspace-development\juripredict-hackathon`. Pas d'appel Internet/service externe, migration, base, OCR, LLM ou déploiement.

Commandes: inventaire `Get-ChildItem`, `rg --files` et recherches ciblées; `git rev-parse --show-toplevel` sur racine et modules; lecture packages, routes, migrations, manifests et CSV. Résultats: aucun dépôt Git reconnu.

- Frontend `npm.cmd test -- --reporter=dot`: 35 fichiers / 212 tests passés.
- Backend `npm.cmd test -- --runInBand`: 28 suites / 138 tests passés.
- AI Engine `python -m unittest discover -v`: 15 tests passés.
- `.venv\Scripts\python.exe -m pytest -q`: impossible, pytest non installé.
- Frontend `npm.cmd run build`: passé; Backend même commande: passé.
- Frontend `npm.cmd run lint`: code 0, six warnings.
- `npm` PowerShell initialement bloqué par ExecutionPolicy; invocation `.cmd` réussie.

Les tests AI confirment auth bearer, 503 fail-closed, validation input, extraction/chunking sur fixtures et métriques sur dataset de test. Aucun test d'intégration externe. Claims JWT/MFA, PostgreSQL grants/policies, migrations runtime, compatibilité JSON réelle, OCR, embeddings, RAG, citations, upload, restore, sécurité dynamique, accessibilité et déploiement restent non vérifiés.
