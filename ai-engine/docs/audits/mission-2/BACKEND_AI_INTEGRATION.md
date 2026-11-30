# Intégration NestJS ↔ FastAPI

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

## Contrat actuel constaté

NestJS expose les routes publiques `/api/v1/answers`, `/analyze`, `/search`, `/articles/:id`, `/explain`, `/corpora`. Les trois routes d’IA sont authentifiées par `AuthGuard`; recherche et passages concernent le corpus public. Le `AIEngineClient` possède trois opérations, appelle les chemins internes identiques, transmet Bearer + `X-Request-Id`, délais 15 s answers/30 s analyze-explain, pas de retry et redirections manuelles. FastAPI vérifie le token et renvoie 503 tant que pipeline absent.

Le backend vérifie les UUID citations, relit les chunks et sources dans PostgreSQL, contrôle validation/en vigueur/dates/juridiction, puis hydrate les métadonnées. Ne jamais accepter comme autorité un champ `verified`, URL, page, article ou statut écrit par le LLM.

## Écart des payloads

| Opération | Contrat backend observé | V3 / gap |
|---|---|---|
| answers | réponse `success|partial|error`, answer, jurisdictions, citations, limitations, etc.; requête fr/ht | V3 décrit `complete|partial|abstained`, detected/response language, confidence, `citation_chunk_ids`, translation note; définir mapping explicite |
| analyze | entrée query; adapter ajoute jurisdiction HT; réponse case summary/qualifications/scenarios/limitations/questions | Pydantic Python répond à une autre enveloppe; concevoir schema séparé, pas cast depuis answer |
| explain | texte; adapter ajoute HT; réponse explanation non vide | clarifier citations/grounding séparément sans casser la route |

Le type TS n’assure pas validation runtime. Le backend valide le top-level mais structures nested restent permissives. Le contrat Python a dict libres pour filtres/preferences. Utiliser schemas versionnés, fixtures croisées, `extra=forbid` et validation imbriquée.

## Propriété recommandée

| Sujet | Propriétaire |
|---|---|
| Identité, rôle, ownership, dossier/pièce, consentement, quotas, DTO publics | NestJS |
| Statut canonique de source et décision que la citation peut être retournée | PostgreSQL/service backend |
| Orchestration LLM/retrieval sur passages autorisés | FastAPI privé |
| Vérification finale et hydratation des citations | NestJS |
| Ingestion/embedding | Job contrôlé à privilèges minimaux, hors requête utilisateur |
| Fichier/audio utilisateur | stockage autorisé par backend; ID d’objet vérifié, pas URL ou nom navigateur fourni au moteur |

La Mission 2 note que le frontend contient multipart chat et `voice/session`; les specs backend inspectées disent que l’upload n’est pas accepté dans le contrat actuel et que voix est future. Ce rapport ne conclut pas qu’une route serveur existe; vérifier la route réelle avant évolution.

## Sécurité, erreurs, délais, streaming

Garder réseau privé/TLS, allowlist, egress/DNS contrôlés (l’application ne pinne pas DNS), token serveur secret manager/rotation; aucun token moteur dans Vite. Le backend doit créer/valider le correlation ID. Ajouter limites de corps/concurrence. 422 est erreur de contrat, panne/timeout modèle 503, sortie invalide 502/500 générique, 401/403 S2S alerte serveur; politiques 429/503 documentées. Aucun retry automatique non idempotent; retries limités uniquement après politique et budget global. Aucun streaming de réponse n’est attesté. Voix V3 demande push-to-talk d’abord; WS duplex est futur.

## Tests d’intégration à exécuter dans futurs lots

Fixtures contractuelles des trois opérations; schéma incomplet/inconnu; 401/422/503; timeout/redirection; ID chunk hors contexte/inconnu/non UUID/source périmée/autre juridiction; abstention; réponse HT avec source FR; logs sans payload/token; e2e navigateur→NestJS→FastAPI→NestJS sur DB isolée. Ce sont critères planifiés, pas résultats obtenus dans cet audit.
