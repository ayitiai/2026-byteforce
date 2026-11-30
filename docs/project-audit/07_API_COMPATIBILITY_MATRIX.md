# Matrice de compatibilité API

| Parcours | Appel Frontend / Backend | Cible | Statut constaté |
|---|---|---|---|
| Corpus | GET `/api/v1/corpora` | NestJS + DB | Route présente, non testée sur DB réelle |
| Recherche | POST `/api/v1/search` | NestJS PostgreSQL FTS | Code présent; aucune DB réelle |
| Article | GET `/api/v1/articles/:id` | NestJS + DB | Code présent; aucune DB réelle |
| Analyse | POST `/api/v1/analyze` `{query}` | NestJS → AI `/analyze` | Contrat présent; AI 503 |
| Explication | POST `/api/v1/explain` `{text}` | NestJS → AI `/explain` | Contrat présent; AI 503 |
| Chat | POST `/api/v1/answers` JSON | NestJS → AI `/answers` | Contrat partiel présent; AI 503 |
| Fichiers chat | multipart `files` | Endpoint serveur/storage | Incompatible/non démontré |
| Admin/users | endpoints ressources | controllers spécifiques | Audit exhaustif route par route non prouvé; staging requis |
| Intake | formulaire | Nest legal-intake | Provider heuristique simulé |

L'adaptateur HTTP transmet bearer service et request ID; destination contrôlée, timeout et redirects manuels visibles dans le code. Aucun endpoint réseau n'a été appelé: payload/réponse d'intégration et codes réels restent non vérifiés.
