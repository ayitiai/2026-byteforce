# AI.1 — Réconciliation des contrats publics et internes

## Décision d’architecture

NestJS reste l’unique API publique et la frontière d’authentification/permissions. FastAPI est un service privé utilisé pour les opérations IA `answers`, `analyze` et `explain`. Les opérations `search`, `articles` et `corpora` restent gérées par NestJS et sa base; elles ne sont pas des endpoints FastAPI manquants à ajouter par défaut.

Les termes « réponses FastAPI » et « réponses NestJS » désignent donc deux niveaux distincts : contrat HTTP public `/api/v1/...`, puis contrat interne `/internal/v1/...` consommé par le client NestJS.

## Matrice des routes

| Capacité publique NestJS | Méthode + chemin | DTO / réponse | Accès public | Traitement / statut constaté |
|---|---|---|---|---|
| answers | `POST /api/v1/answers` | `AnswerRequestDto`; réponse `AIAnswerResponse` (`success|partial|error`, réponse, juridictions, citations, limites) | `AuthGuard`; bearer utilisateur | Nest appelle `POST /internal/v1/answers` avec bearer service, `X-Request-Id`; 200 public explicite quand réussi. Réponses IA indisponibles en état actuel. |
| analyze | `POST /api/v1/analyze` | `AnalyzeRequestDto { query }`; réponse `{case_summary, possible_qualifications, scenarios, limitations, clarification_questions}` | `AuthGuard` | Nest appelle `POST /internal/v1/analyze` en ajoutant `jurisdiction: HT`; POST NestJS sans `@HttpCode`, donc 201 par défaut. |
| search | `POST /api/v1/search` | `SearchRequestDto { query, jurisdiction?, corpora? }`; liste de passages `PublicArticle[]` | Pas de `AuthGuard` sur cette route | Exécuté par la recherche FTS PostgreSQL NestJS; HTTP 200 explicite. Aucun endpoint FastAPI correspondant. |
| explain | `POST /api/v1/explain` | `ExplainRequestDto { text }`; réponse `{ explanation }` | `AuthGuard` | Nest appelle `POST /internal/v1/explain` en ajoutant `jurisdiction: HT`; POST NestJS sans `@HttpCode`, donc 201 par défaut. |
| articles | `GET /api/v1/articles/:id` | UUID en route; réponse `PublicArticle` | Pas de `AuthGuard` sur cette route | Nest lit un passage et vérifie la source active/vérifiée; 200 ou 404. Aucun endpoint FastAPI correspondant. |
| corpora | `GET /api/v1/corpora` | aucun DTO; `{globalAvailable, corpora[]}` | Pas de `AuthGuard` sur cette route | Nest calcule disponibilité sur ses sources/chunks vérifiés et applicables; 200. Aucun endpoint FastAPI correspondant. |

## Comparaison des champs

### answers

- Public NestJS autorise `question` à 10 000 caractères, 1–4 juridictions `HT`, `language=fr|ht`, les trois IDs de corpus connus, `engine`, `search_mode`, `conversation_id`, `ephemeral`, `filters` et `preferences`.
- Le contrat Python précédent acceptait 20 000 caractères, 1–10 chaînes de juridiction quelconques et des dictionnaires non typés pour les filtres/préférences. Cela acceptait des valeurs que le DTO public rejette.
- Le contrat Python AI.1 aligne maintenant les bornes, enums et structures connues. Le filtre `date_range` expose JSON `{ "from": ..., "to": ... }`; le champ Python s’appelle `from_date` et utilise un alias Pydantic.
- NestJS définit la citation publique avec beaucoup de métadonnées optionnelles. Le moteur ne doit rendre que `source_id` UUID et score; NestJS recharge les données fiables et fabrique la citation affichée. L’engine response reste compatible avec cette règle.

### analyze / explain

- Les DTOs publics ne portent pas `jurisdiction`; les adaptateurs NestJS ajoutent actuellement `HT` en interne.
- Les anciens contrats FastAPI `AnalyzeRequest`/`ExplainRequest` exigeaient déjà cette juridiction. Cette différence est voulue mais doit rester visible et testée.
- Les tableaux `possible_qualifications` et `scenarios` sont `unknown[]` dans TypeScript. Les objets JSON imbriqués sont donc validés comme JSON strict, sans schéma métier stable encore défini.

### Méthodes, codes, erreurs et temps

- NestJS: `answers`, `analyze`, `explain` et `search` utilisent POST; `articles` et `corpora` utilisent GET. FastAPI ne publie que les trois POST privés IA.
- FastAPI interne: 401 si bearer service absent/invalide; 503 si token serveur non configuré ou capacité RAG pas prête; 422 pour corps invalide; 200 prévu pour une réponse validée quand la capability sera activée.
- NestJS client: délais 15 s pour answer, 30 s pour analyse/explication. Aucune deadline serveur FastAPI distincte ou budget par étape n’est implémenté.
- Traduction actuelle des erreurs upstream : timeout/transport/429/5xx → 503 `ai_engine_unavailable`; autres réponses non 2xx (dont 401/422 internes) → 502 `ai_engine_bad_response`; JSON invalide → 502. `Retry-After` et propagation des codes d’erreur structurés ne sont pas conservés.
- Les exceptions de validation publique sont habituellement 400 via le `ValidationPipe` global; FastAPI utilise 422 sur son contrat interne. NestJS convertit cette 422 interne en 502, ce qui rend une dérive de contrat visible comme erreur moteur.
- `analyze` et `explain` côté NestJS n’ont pas `@HttpCode(200)`; leurs réponses POST réussies sont 201 par défaut. Ce n’est pas une incompatibilité interne car `fetch` accepte les deux, mais le statut public diffère de answers/search.

## Authentification

L’utilisateur s’authentifie auprès de NestJS. NestJS n’envoie pas ce bearer utilisateur à FastAPI : le client interne transmet son bearer de service et un `X-Request-Id`. FastAPI compare le bearer en temps constant. Ne jamais exposer le secret interne au navigateur. Auth service-to-service ne remplace pas réseau privé/TLS/secrets gérés/rotation. Les routes publiques de lecture Search/Article/Corpora sont actuellement sans garde, tandis que les trois capacités IA sont protégées.

## Artefacts source de vérité

- Public : `backend/src/modules/public-api/public-api.controller.ts`, `dto/*-request.dto.ts`, `ai-engine/ai-answer.contract.ts`.
- Interne : `ai-engine/app/contracts/internal.py`, `app/api/routes/internal.py`.
- Adaptation et temps : `backend/src/modules/public-api/ai-engine/http-ai-engine.client.ts`.
- Règles de citation : `backend/src/modules/public-api/public-api.service.ts`.

Les routes restent fermées en 503 jusqu’à l’implémentation du pipeline; les schémas de sortie décrivent une capacité prévue, pas un endpoint déjà opérationnel.
> **Écart restant avant activation :** le DTO NestJS traite encore `filters` et `preferences` comme objets arbitraires. Une propriété interne inconnue peut passer NestJS puis provoquer 422 côté FastAPI, converti en 502 par l’adaptateur. Il faudra soit valider ces objets imbriqués des deux côtés avec les mêmes allow-lists, soit publier un contrat interne permissif versionné.

Le frontend envoie aussi explicitement `preferences: {}` pour certains messages éphémères; le schéma interne accepte donc les trois propriétés documentées comme optionnelles. Les filtres acceptent `date_range: null`, comme le type frontend actuel.
