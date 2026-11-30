# Contrats API frontend

Les méthodes publiques du frontend sont centralisées dans `src/services/api.js`; le transport HTTP existant est `src/services/http.js`. Les données de démonstration résident dans `src/services/mocks.js`. Le parcours structuré utilise explicitement `analyzeCaseMock` depuis l’accueil et lors de la réanalyse des faits, pour rester en mock exclusivement. Le mode mock général est activé en développement par `VITE_USE_MOCKS=true`; il est refusé en production.

| Méthode | Contrat frontend | Requête | Réponse |
|---|---|---|---|
| `analyzeCase(facts)` | `POST /api/v1/analyze` | `{ "query": string }` | `{ case_summary, possible_qualifications, scenarios, limitations, clarification_questions }` |
| `searchArticles(query)` | `POST /api/v1/search` | `{ "query": string }` | Tableau d’articles avec `id`, titre, document, numéro, texte et source |
| `getArticle(id)` | `GET /api/v1/articles/{id}` | Identifiant URL encodé | Objet article correspondant à la recherche |
| `explainText(text)` | `POST /api/v1/explain` | `{ "text": string }` | `{ "explanation": string }` |
| chat | `POST /api/v1/answers` | Contrat question/juridictions/langue décrit dans `README-INTEGRATION.md` | `status`, `answer`, `citations`/`sources`, `limitations` et métadonnées |

Les deux familles d’analyse sont distinctes. Le frontend d’analyse attend des qualifications et scénarios; `/answers` répond à une question conversationnelle et retourne une réponse et des citations. Ne pas renommer leurs champs ni supposer leur équivalence. Le Backend doit exposer les contrats frontend et adapter les appels/réponses à l’endpoint interne AI `/api/v1/answers` après accord sur le schéma AI.

Les mocks peuvent contenir `article_number: "XXX"` et des textes illustratifs. Ils ne représentent jamais une référence vérifiée. Les erreurs de transport restent des erreurs et ne doivent jamais être converties en avis juridique.
