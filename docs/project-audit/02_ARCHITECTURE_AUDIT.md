# Audit d'architecture

## Inventaire constaté

- **Frontend:** React 19, Vite 8, React Router 7, Zustand, Supabase JS; routes dans `frontend/src/App.jsx`.
- **Backend:** NestJS 12/TypeScript, TypeORM/PostgreSQL; modules users, legal-case, legal-analysis, legal-source, legal-intake, public-api, auth.
- **AI Engine:** FastAPI/Pydantic, API privée, extraction PDF, chunker et métriques; aucune persistance RAG connectée.
- **Données:** PDF/artefacts sous `ai-engine/data`, registre de préparation sous `JuriPredict_RAG_Preparation_Phases_1_5`.
- **Déploiement:** `frontend/vercel.json`; pas de preuve d'hébergement actif des autres modules.

## Flux

Navigateur → NestJS `/api/v1` → PostgreSQL pour recherche lexicale; NestJS → FastAPI privé pour réponses/analyse/explication. Ces dernières routes sont présentes mais répondent 503. Intake Backend séparé utilise `SimulatedAIProvider`. Auth navigateur Supabase/JWT guard est l'architecture codée, intégration réelle inconnue.

## Frontières et écarts

`/api/v1/search` est servi par NestJS avec PostgreSQL FTS, sans appel AI. Contrat privé AI limité à answers/analyze/explain. Métadonnées d'ingestion détaillées ne sont pas persistées dans les entités Backend inspectées. Pièces jointes et voix côté frontend sans parcours déployé validé.

## Git et dépendances

`git rev-parse --show-toplevel` n'a reconnu aucun dépôt à la racine, `frontend`, `backend`, `ai-engine` ni dossier corpus; branche, commit, remote et statut ne sont donc pas auditables. `node_modules`, `.venv`, `dist`, `__pycache__` et artefacts d'extraction présents. Frontend exige Node >=22.12.0; lockfiles npm et requirements Python présents. Aucune analyse CVE/SCA exécutée.
