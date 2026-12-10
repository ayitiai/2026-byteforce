# Guide d’integration Backend et RAG — JuriPredict

Ce guide est destine aux developpeurs frontend, backend et IA/donnees. Il decrit les points de branchement du frontend, les contrats attendus et les etapes proposees pour rendre l’assistant operationnel. Il ne signifie pas que l’API, le stockage, le corpus ou le moteur RAG sont deja deployes.

## 1. Etat actuel et perimetre

Le depot present est le frontend React/Vite (JavaScript) de la **Partie 1 — Frontend** du projet. Il contient la page d’accueil, l’assistant conversationnel, la base juridique, l’analyse de situation et les ressources. Les services appellent une API HTTP ; le serveur attendu (FastAPI) n’est pas inclus dans ce depot.

| Capacite | Etat dans le frontend |
| --- | --- |
| Assistant `/assistant` | Questions envoyees a `POST /api/v1/answers` (section 4.1). En mode simulation, une reponse de demonstration clairement marquee est affichee. Sans simulation et sans backend, une erreur explicite est montree ; aucune reponse IA n’est inventee. |
| Juridictions | Haiti (juridiction principale) ; France, Etats-Unis et Canada (juridictions comparatives). Seules les juridictions listees dans `VITE_AVAILABLE_JURISDICTIONS` sont selectionnables. |
| Corpus et moteurs | Corpus haitien : Constitution, Code penal, Code civil, Code fiscal. Deux RAG (francais `language: "fr"`, kreyol `language: "ht"`) et un mode pre-entraine sans recherche documentaire (`engine`). Selecteur dans l’en-tete de l’assistant et dans les parametres ; disponibilite via `VITE_AVAILABLE_ENGINES`. |
| Corpus (multi-corpus) | Selecteur « Textes a consulter » dans le composer (formule Pro uniquement) : recherche globale ou un/plusieurs corpus (`CONSTITUTIONAL_RAG`, `PENAL_RAG`, et tout corpus annonce par `GET /api/v1/corpora`). Disponibilite : endpoint de decouverte (section 4.7), sinon `VITE_AVAILABLE_CORPORA`. Les identifiants techniques ne sont jamais affiches. |
| Sources de l’assistant | Les citations/sources recues sont affichees avec corpus, article, chapitre, section, page, version, statut juridique, extrait (citation exacte ou reformulation) et lien (PDF ouvert a la page). Une fenetre « Details de la source » montre chaque date avec sa nature et le score de recherche, signale comme technique. Liens limites a http(s). Le frontend ne verifie pas leur authenticite. |
| Limites et avertissements | `limitations` (encadre « Limites ») et `warnings` (encadre « Avertissements », dont les contradictions) sont affiches. Un etat « Fiabilite » (`src/lib/reliability.js`), calcule uniquement a partir des donnees recues, et les avertissements propres a la reponse precedent le texte ; les limites et avertissements generaux le suivent. Une reponse `code: "insufficient_evidence"` est presentee comme un refus. Une reponse `partial` est affichee avec un avis. Une reponse Pro sans source affiche un avertissement explicite. |
| Mode vocal | Dictee (reconnaissance vocale du navigateur), lecture a voix haute et ecran de conversation vocale pret a etre branche (section 4.5). |
| Pieces jointes du chat | Selection et apercu local. Avec un backend, le navigateur envoie les fichiers en `multipart/form-data` (extension optionnelle du contrat). |
| Analyse `/resultat` | Page retiree de l’interface : l’adresse redirige vers `/assistant`.  |
| Ressources `/ressources` | Catalogue statique de ressources officielles et documentaires (Haiti, France, Etats-Unis, Canada et instruments internationaux) dans [src/data/legalResources.js](./src/data/legalResources.js), filtrable par pays, region, domaine, type, langue et public. Liens verifies automatiquement le 1er novembre 2026 ; contenu non valide juridiquement. Un endpoint backend pourra le remplacer en conservant les memes champs. |
| Recherche `/base-juridique` | Service `searchArticles` ; des articles de demonstration existent, avec des references marquees `XXX`. |
| Detail `/base-juridique/:id` | Attend un objet article, puis peut demander une explication via `explainText`. |
| Persistance des conversations | `localStorage` du navigateur, sans synchronisation de compte ni stockage serveur. |
| Client HTTP | [src/services/http.js](./src/services/http.js) centralise URL, en-tete `Authorization: Bearer <jeton Supabase>` (si une session existe), delai, annulation et messages d’erreur en francais (les details serveur ne sont montres que pour les erreurs 4xx). |
| Streaming, base de donnees et RAG | Non implementes dans ce depot. |

Les appels passent tous par [src/services/http.js](./src/services/http.js) : [src/services/chat.js](./src/services/chat.js) (reponses), [src/services/corpora.js](./src/services/corpora.js) (decouverte des corpus), [src/services/api.js](./src/services/api.js) (analyse, recherche, articles, explication) et [src/services/voice.js](./src/services/voice.js). Les donnees de demonstration sont dans [src/services/mocks.js](./src/services/mocks.js) et les formes echangees sont decrites en JSDoc dans [src/types/api.js](./src/types/api.js). Ne pas utiliser les references `XXX` comme sources juridiques.

### Correspondance avec l’organisation de fichiers de la Partie 1

Les noms de fichiers du cahier des charges ont ete conserves sous une autre forme (projet en JavaScript, decoupage plus fin) :

| Cahier des charges | Fichier dans ce depot |
| --- | --- |
| `components/ChatInput` | [src/components/chat/Composer.jsx](./src/components/chat/Composer.jsx) |
| `components/ChatMessage` | [src/components/chat/Message.jsx](./src/components/chat/Message.jsx) |
| `components/CitationCard` | [src/components/chat/CitationCard.jsx](./src/components/chat/CitationCard.jsx) |
| `components/JurisdictionSelector` | [src/components/chat/JurisdictionSelector.jsx](./src/components/chat/JurisdictionSelector.jsx) |
| `components/VoiceButton` | Bouton micro et bouton de conversation vocale dans `Composer.jsx` ; logique dans [src/hooks/useDictation.js](./src/hooks/useDictation.js) et [src/components/chat/VoiceConversation.jsx](./src/components/chat/VoiceConversation.jsx) |
| `pages/Home` | [src/pages/HomePage.jsx](./src/pages/HomePage.jsx) |
| `pages/Assistant` | [src/pages/ChatPage.jsx](./src/pages/ChatPage.jsx) |
| `services/api` | [src/services/chat.js](./src/services/chat.js) et [src/services/api.js](./src/services/api.js) |
| `types/api` | [src/types/api.js](./src/types/api.js) |
| `.env.example` | [.env.example](./.env.example) |

## 2. Vue cible

```text
React/Vite
  ├── POST /api/v1/answers -------------------┐   contrat commun (Partie 1)
  ├── POST /api/v1/voice/session              │   extension, a valider avec le backend
  ├── POST /api/v1/analyze                    ├── API backend (FastAPI)
  ├── POST /api/v1/search                     │     ├── Authentification et autorisation
  ├── GET  /api/v1/articles/{id}              │     ├── Conversations et documents
  └── POST /api/v1/explain -------------------┘     ├── Recherche lexicale + vectorielle
                                                       └── RAG -> LLM -> reponse structuree + sources
Corpus officiel -> ingestion -> articles/sections -> chunks -> embeddings
```

`POST /api/v1/answers` est le seul endpoint du contrat commun de la Partie 1. Les autres endpoints sont utilises par des pages complementaires du frontend : ils doivent etre valides avec l’equipe backend, ou les pages correspondantes restent en mode demonstration.

## 3. Configuration locale

Copier [.env.example](./.env.example) en `.env.local` a la racine du frontend :

```dotenv
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCKS=false
VITE_AVAILABLE_JURISDICTIONS=HT
VITE_AVAILABLE_ENGINES=rag-fr,rag-ht,pretrained
VITE_AVAILABLE_CORPORA=GLOBAL_MULTI_CORPUS_RAG
VITE_VOICE_ENABLED=false
```

- `VITE_API_BASE_URL` est l’URL du backend. En production, utiliser l’URL publique HTTPS du backend. L’ancien nom `VITE_API_URL` est encore lu si `VITE_API_BASE_URL` est absent.
- `VITE_USE_MOCKS` active la simulation pour tous les services (reponses, analyse, recherche, articles, explication) uniquement avec la valeur exacte `true`. Toute autre valeur, y compris une variable absente ou mal orthographiee, laisse la simulation desactivee. Un build de production ignore toujours `true` et journalise une erreur : aucune reponse simulee ne peut etre publiee. Chaque reponse simulee de l’assistant porte le badge « Reponse de demonstration ». Laisser la simulation desactivee des que le backend est disponible.
- `VITE_AVAILABLE_ENGINES` liste les moteurs deployes (`rag-fr`, `rag-ht`, `pretrained`) ; un moteur absent est affiche « bientot disponible » dans le selecteur.
- `VITE_AVAILABLE_CORPORA` liste les corpus declares interrogeables (`GLOBAL_MULTI_CORPUS_RAG`, `CONSTITUTIONAL_RAG`, `PENAL_RAG`) ; valeur par defaut `GLOBAL_MULTI_CORPUS_RAG` (recherche globale seule, comportement actuel de `/answers`). Les autres sont affiches « bientot disponibles ». Quand `GET /api/v1/corpora` repond, sa liste remplace cette configuration.
- `VITE_AVAILABLE_JURISDICTIONS` liste les juridictions dont les documents sont integres au corpus (`HT`, `FR`, `US`, `CA`, separes par des virgules). Les autres restent visibles comme « bientot disponibles ».
- `VITE_VOICE_ENABLED=true` active la conversation vocale (section 4.5). Sinon, le bouton de conversation vocale ouvre un ecran indiquant que le service vocal n’est pas connecte.
- Les variables `VITE_*` sont integrees au bundle navigateur : n’y mettre aucun secret, cle de modele ou identifiant prive.
- Configurer CORS cote serveur pour autoriser l’origine du frontend en developpement et en production (dont l’URL Vercel).

Lancer et valider le frontend :

```bash
npm install
npm run dev
npm run lint
npm run build
npm test           # Vitest
npm run test:e2e   # Playwright (lance son propre serveur Vite, simulation desactivee)
```

### Deploiement public (Vercel)

[vercel.json](./vercel.json) configure le build Vite (`dist/`) et redirige toutes les routes vers `index.html` pour que `/assistant/c/...` fonctionne au rechargement. Pour publier :

1. Importer le depot dans Vercel (le framework Vite est detecte).
2. Definir les variables d’environnement du projet Vercel : `VITE_API_BASE_URL` (URL publique HTTPS du backend), `VITE_USE_MOCKS=false` une fois le backend en ligne, `VITE_AVAILABLE_JURISDICTIONS`.
3. Ajouter l’URL Vercel aux origines CORS autorisees par le backend.

## 4. Contrats API consommes actuellement

Tous les endpoints ci-dessous utilisent le prefixe `VITE_API_BASE_URL` et `/api/v1`. Les exemples de reponse sont des schemas minimaux compatibles avec les consommateurs actuels. Le backend peut ajouter des champs, mais doit conserver ceux dont depend l’interface.

### 4.1 `POST /api/v1/answers` (contrat commun)

Requete. Les trois premiers champs constituent le contrat commun ; les suivants sont des extensions optionnelles que le backend peut ignorer, mais qui ne doivent pas provoquer de rejet (comportement par defaut de Pydantic) :

```json
{
  "question": "Explique la responsabilite civile en droit haitien.",
  "jurisdictions": ["HT"],
  "language": "fr",

  "conversation_id": "uuid-genere-par-le-client",
  "engine": "rag",
  "search_mode": "targeted",
  "corpora": ["CONSTITUTIONAL_RAG", "PENAL_RAG"],
  "filters": { "document_type": ["constitution"], "legal_status": [], "date_range": null },
  "ephemeral": true,
  "preferences": {
    "response_language": "fr-FR",
    "style": "accessible",
    "audience": "general"
  }
}
```

- `jurisdictions` : codes `HT`, `FR`, `US`, `CA` ; toujours au moins une juridiction, uniquement parmi celles declarees disponibles.
- `language` : `fr` ou `ht`, derive du reglage « Langue des reponses ». **Il selectionne le RAG** : `fr` interroge le corpus en francais, `ht` le corpus en kreyol ayisyen. La reponse doit etre redigee dans cette langue.
- La langue de l'interface (`interfaceLanguage`, `fr` ou `ht`) est un reglage local independant : elle traduit les libelles de l'application, mais n'est pas envoyee a l'API et ne change ni `language` ni le RAG choisi.
- `engine` (extension, affiche **Pro** pour `rag` et **Standard** pour `pretrained` dans l’interface) : `rag` (recherche dans la Constitution, le Code penal, le Code civil et le Code fiscal, avec citations) ou `pretrained` (modele pre-entraine sans recherche documentaire). En mode `pretrained`, renvoyer `citations: []` : le frontend affiche alors un avertissement « aucune source ne l’appuie ». Si le backend ignore ce champ, il doit utiliser `rag` par defaut.
- `search_mode` et `corpora` (extensions multi-corpus, envoyees uniquement avec `engine: "rag"`) : `global` avec `corpora: []` = tous les corpus que l’utilisateur a le droit d’interroger (le backend decide, il peut s’agir du Global Multi-Corpus RAG) ; `targeted` avec un ou plusieurs identifiants. Le frontend retire les corpus non disponibles avant l’envoi. Un backend qui ignore ces champs doit faire une recherche globale.
- `filters` (extension) : envoye seulement si au moins un filtre est renseigne (`document_type`, `legal_status`, `date_range: { from, to }`). Aucune interface de filtres n’est encore exposee ; le service les accepte deja.
- `conversation_id` permet au backend de reprendre le contexte.
- `regenerate` (extension, 6 décembre 2026) : présent et vrai quand l’utilisateur régénère une réponse (bouton « Régénérer » ou « Régénérer en kreyòl / en français »). Le backend contourne alors le cache de réponses du moteur pour obtenir une nouvelle génération ; ce champ n’est jamais transmis au moteur. « Régénérer en kreyòl / en français » renvoie la même question avec `language` (et `preferences.response_language`) dans l’autre langue, pour cette réponse seulement : la préférence enregistrée ne change pas.
- Demande de précision (extension, 7 décembre 2026, moteur avec `AI_ENGINE_QUERY_UNDERSTANDING=claude`) : `status: "partial"`, `code: "clarification_required"`, `answer` contient la question à poser à l'utilisateur, `citations` vide, `limitations` donne la raison. Ce n'est ni une réponse juridique ni une abstention ; l'interface l'affiche sans l'avis « aucune source » ni « réponse partielle ».
- Post-traitement Claude (extension, 7 décembre 2026, backend uniquement, actif seulement si `ANTHROPIC_API_KEY` est défini) : la réponse peut contenir `original_answer` (la réponse du moteur quand Claude l’a réécrite : mise en forme d’une réponse régénérée ou traduction kreyòl d’une réponse restée en français), `analysis` (réponses régénérées : `legal_analysis`, `claims[]` {`text`, `status` parmi `VERIFIED|PARTIALLY_SUPPORTED|UNSUPPORTED|INCORRECT_CITATION|TEMPORALLY_INVALID`, `source_numbers`, `reason`}, `supporting_articles[]` {`source_number`, `source_id`, `document`, `article`, `claim`, `status`}, `unsupported_claims[]` {`text`, `reason`, `status`}, `situation` (`SUFFICIENT|PARTIAL|CONFLICTING|UNVALIDATED|NO_SOURCE|AMBIGUOUS`), `final_status` (`APPROVED|APPROVED_WITH_LIMITATIONS|REQUIRES_REVISION|BLOCKED`), `limitations_to_disclose[]`, `contradictions[]` {`source_numbers`, `description`}, `missing_information[]`, `confidence_level` `high|medium|low`, `requires_human_review` toujours vrai, `disclaimer`, `model`) `review` (réponses régénérées : `scores` de 0 à 5 pour `relevance`, `legal_accuracy`, `source_fidelity`, `reasoning`, `citations`, `temporal_consistency`, `clarity`, `completeness`, `uncertainty_handling`, `consistency` ; `critical_errors[]`, `weaknesses[]`, `model`) et `postprocessing` {`provider: 'claude'`, `tasks` parmi `translate|structure|analyze|review`, `models`}. Un `final_status` `REQUIRES_REVISION` ou `BLOCKED` ajoute un avertissement `claude_requires_revision` ou `claude_blocked`. Chaque `source_number` renvoie à une citation réellement retrouvée (numérotation des marqueurs `[n]`). Depuis le 8 décembre 2026, une question en kreyòl est envoyée au moteur en français (question traduite par Claude) et la réponse est traduite en kreyòl ; si cette traduction échoue, la réponse reste en français avec `language_fallback`. Une traduction remplace l’avertissement `language_fallback` par `machine_translation`. En cas d’échec de Claude, la réponse du moteur est renvoyée telle quelle, sans ces champs. `POST /api/v1/voice/speak` lit la version orale préparée par Claude (sans marqueurs, en kreyòl si demandé) quand l’étape `voice` est active ; sinon le texte reçu.
- `ephemeral` (extension) : present et vrai pour une conversation ephemere. Le backend ne doit ni stocker cette conversation ni l’utiliser pour l’entrainement ou les statistiques. `preferences` peut alors etre vide si l’utilisateur a desactive sa personnalisation pour ces conversations.
- Avec des fichiers joints (extension optionnelle), la requete est envoyee en `multipart/form-data` : les memes champs, les tableaux et objets etant serialises en JSON (`json.loads` cote FastAPI), plus un champ `files` repete pour chaque fichier (PDF, DOCX, TXT, MD, CSV, PNG, JPG, WEBP ; 20 Mo max. par fichier cote client). Ne pas forcer `Content-Type` cote client.

Reponse :

```json
{
  "status": "success",
  "answer": "La reponse generee a partir des documents verifies.",
  "jurisdictions": ["HT"],
  "citations": [
    {
      "document": "Titre exact du document",
      "article": "Numero exact provenant du corpus",
      "jurisdiction": "HT",
      "version": "Edition ou version du texte",
      "date": "2020-05-01",
      "source_url": "https://url-officielle",
      "excerpt": "Passage retrouve dans le document source.",
      "verified": true
    }
  ],
  "limitations": ["Limite ou information manquante."],
  "engine": "rag",
  "language": "fr"
}
```

Reponse multi-corpus (extension ; tous les champs ajoutes sont optionnels, `citations` reste accepte) :

```json
{
  "status": "success",
  "request_id": "req-123",
  "conversation_id": "uuid",
  "answer": "Reponse generee...",
  "language": "fr",
  "search_mode": "global",
  "corpora_used": ["CONSTITUTIONAL_RAG"],
  "sources": [
    {
      "source_id": "source-001",
      "document_id": "doc-const-1987",
      "corpus_id": "CONSTITUTIONAL_RAG",
      "document_title": "Constitution haitienne",
      "document_type": "constitution",
      "jurisdiction": "HT",
      "article_number": "24",
      "chapter": "Chapitre II",
      "section": "Titre III",
      "page": 12,
      "content_excerpt": "Passage retrouve dans le document.",
      "quote_type": "direct",
      "document_version": "version-identifiee",
      "publication_date": "1987-03-29",
      "effective_date": null,
      "amendment_date": null,
      "indexed_at": "2026-11-01",
      "legal_status": "to_be_verified",
      "verification_status": "unverified",
      "source_url": "https://source-officielle/constitution.pdf",
      "source_reference": "reference-documentaire",
      "relevance_score": 0.92
    }
  ],
  "limitations": [],
  "warnings": [{ "type": "contradiction", "message": "Deux passages divergent." }],
  "processing": { "retrieval_mode": "hybrid", "retrieved_documents": 5 }
}
```

Les valeurs ci-dessus sont des exemples de format, pas des donnees juridiques.

- `sources` est prioritaire sur `citations` quand il est non vide. Chaque source est normalisee par `normalizeCitation` ([src/lib/citations.js](./src/lib/citations.js)), qui accepte les deux orthographes (`document`/`document_title`, `article`/`article_number`, `excerpt`/`content_excerpt`, `version`/`document_version`, `id`/`source_id`).
- Dates : `publication_date`, `effective_date`, `amendment_date` et `indexed_at` sont affichees chacune avec son libelle et ne sont jamais confondues ; `indexed_at` n’est pas une date juridique. L’ancien champ `date` est affiche comme « date (nature non precisee) ».
- `legal_status` : `in_force`, `repealed`, `amended`, `historical`, `to_be_verified`, `unknown`. Le frontend n’en deduit aucun ; une valeur absente n’est pas affichee, une valeur inconnue devient « Statut inconnu ». N’envoyer `in_force` ou `repealed` que si une source fiable l’etablit.
- `quote_type` : `direct` (passage textuel, affiche entre guillemets) ou `paraphrase` (affiche comme reformulation, distincte du texte officiel).
- `relevance_score` : affiche uniquement dans les details, comme mesure technique de recherche, jamais comme degre de certitude.
- `source_url` : seuls les liens `http(s)` sont rendus ; pour un PDF avec `page`, le lien ouvre `#page=N`.
- `warnings` : chaines ou objets `{ type, message }` ; `type: "contradiction"` et `"outdated"` ont un libelle dedie.
- `status: "partial"` : la reponse est affichee avec un avis « Reponse partielle » ; `answer` peut alors etre vide si des sources sont presentes.
- `corpora_used`, `search_mode`, `request_id` et `processing` sont conserves avec le message. Les corpus utilises sont affiches par leur nom (« Textes consultes »).

- `status` : `success`, ou `error` avec un champ `message` affiche a l’utilisateur. Une reponse `error` n’est jamais presentee comme une reponse juridique.
- `answer` est obligatoire et non vide quand `status` vaut `success`.
- `citations` : `document`, `article` et `source_url` comme dans le contrat commun ; `jurisdiction`, `version`, `date` (ISO 8601 de preference), `excerpt`, `verified` et `id` sont affiches s’ils sont presents. Chaque citation doit reposer sur un passage reellement retrouve. N’envoyer `verified: true` que si le processus de validation le justifie. Sans source, renvoyer un tableau vide et l’expliquer dans `limitations`.
- `limitations` : chaines affichees dans l’encadre « Limites de cette reponse ».
- `engine` et `language` (optionnels) : moteur et langue reellement utilises, conserves avec le message ; l’avertissement « sans sources » s’affiche quand `engine` vaut `pretrained`. A defaut, le frontend retient ceux demandes.
- `id` (optionnel) : identifiant du message cote serveur.

Codes HTTP recommandes : `400` entree invalide, `401/403` session absente ou non autorisee, `404` service non configure, `413` fichier trop volumineux, `422` format invalide, `429` limite de debit, `5xx` erreur de service. Le frontend affiche un message en francais par categorie ([src/services/http.js](./src/services/http.js)), suivi du code (« (erreur 503) »). Le champ `detail` (format FastAPI) n’est ajoute que pour les erreurs `4xx` (sauf `401`) ; il n’est jamais montre pour une `5xx`. Un champ `code: "corpus_unavailable"` (quel que soit le statut, ou dans une reponse `status: "error"`) declenche le message « corpus indisponible » et propose de relancer en recherche globale. Sur `401`, l’interface propose de se reconnecter au lieu de reessayer :

```json
{ "detail": "Explication non sensible de l’erreur.", "code": "corpus_unavailable" }
```

Le streaming SSE/WebSocket n’est pas encore gere : commencer avec une reponse JSON complete.

Contrat de streaming (non implemente cote frontend, a definir avec le backend) : `POST /api/v1/answers` devrait alors repondre en `text/event-stream` avec des evenements `delta` (fragment de `answer`), `citations` (liste finale), `done` (`request_id`, `status`) et `error` (`message`, `status`), et un mecanisme d’annulation (`AbortController` cote client, fermeture cote serveur). Tant que ce contrat n’est pas publie, le frontend n’affiche aucune reponse partielle et ne simule pas de flux : il attend la reponse JSON complete decrite ci-dessus. Le rendu Markdown des reponses est deja en place (`src/components/chat/Markdown.jsx`, sans HTML brut) afin de rester compatible avec les reponses actuelles comme avec un futur flux incremental.

### 4.1 bis `POST /api/v1/answers/stream` (réponses progressives, facultatif)

**Activation.** L'interface utilise cette route si les deux conditions sont réunies : `VITE_AI_STREAMING=true`, et la question n'a pas de pièce jointe.

**Requête.** Même corps et même jeton que la section 4.1. L'appel passe par `services/http.js` (`apiStream`), avec `fetch` en streaming : `EventSource` ne peut envoyer ni corps ni jeton.

**Réponse.** Le serveur renvoie des Server-Sent Events :

| Événement | Contenu | Traitement par l'interface |
|---|---|---|
| `start` | — | Requête acceptée |
| `stage` | `{stage}` | Affiche l'étape en cours |
| `token` | `{text}` | Texte **provisoire**, affiché dans `StreamingAnswer`, marqueurs de sources masqués, jamais stocké comme message |
| `complete` | même corps que la section 4.1 | Seule réponse retenue, normalisée par `toAnswer` |
| `error` | `{code, message}` | Erreur affichée, aucune réponse retenue |

**Repli.**
- **Vers `/api/v1/answers`** : si le serveur répond 404 (streaming désactivé), ou si le réseau échoue **avant** le premier événement.
- **Sans repli** :
  - 401 : reconnexion ;
  - flux interrompu après son démarrage : erreur `stream_incomplete` avec « Réessayer ».

### 4.2 `POST /api/v1/analyze`

Utilise par l’analyse de situation et la page de resultat :

```json
{ "query": "Description des faits" }
```

Reponse attendue, calquee sur `mockAnalysis` et les composants de resultat :

```json
{
  "case_summary": "Resume prudent des faits fournis.",
  "possible_qualifications": [
    {
      "name": "Qualification envisageable",
      "relevance": "medium",
      "sources": [
        {
          "document": "Code penal haitien",
          "article": "numero exact",
          "article_id": "identifiant-stable-article"
        }
      ]
    }
  ],
  "scenarios": [
    { "title": "Scenario A", "description": "Analyse conditionnelle." }
  ],
  "limitations": ["Limite ou fait manquant."],
  "clarification_questions": ["Question de clarification."]
}
```

Les valeurs de pertinence reconnues par l’interface sont `high`, `medium` et `low`. Toute source doit pointer vers un identifiant retourne par le corpus et consultable par `GET /api/v1/articles/{id}`. Le resultat est une analyse assistee, pas une prediction certaine de jugement.

### 4.3 `POST /api/v1/search`

Requete :

```json
{ "query": "terme ou expression" }
```

Reponse : tableau JSON d’articles :

```json
[
  {
    "id": "article-123",
    "document_title": "Constitution haitienne",
    "document": "Constitution",
    "article_number": "numero exact",
    "title": "Titre",
    "chapter": "Chapitre",
    "content": "Texte du passage juridiquement source.",
    "file_url": "https://source-officielle",
    "relevance": "high"
  }
]
```

Le frontend applique actuellement le filtre par type de document dans le navigateur. Les prochains travaux peuvent deplacer ce filtre et la pagination vers l’API avec un contrat versionne.

En mode demonstration du backend (`PUBLIC_API_DEMO_MODE`), la recherche et le detail d’article lisent le corpus `demo` (Constitution, Code penal), le meme que celui annonce par `GET /api/v1/corpora` et utilise pour les reponses. Chaque article reste `verified: false` / `verification_status: "unverified"` et ajoute deux champs optionnels : `applicability_note` (pourquoi le texte peut ne pas etre le droit applicable : OCR non relu, texte non en vigueur…) et `page` (premiere page du PDF). `article_number` peut etre vide quand l’article n’a pas ete identifie : `title` porte alors le libelle complet (« Page PDF 12… »). L’interface affiche `applicability_note` sauf si `VITE_SHOW_ANSWER_NOTICES` vaut `'false'`, et n’intitule un article « Texte officiel » que si `verified` vaut `true` ou `verification_status` vaut `"verified"`.

### 4.4 `GET /api/v1/articles/{id}` et `POST /api/v1/explain`

Le detail d’article utilise l’identifiant stable retourne par la recherche ou l’analyse. Il doit retourner les champs article de la reponse de recherche. L’explication envoie :

```json
{ "text": "Texte de l’article a expliquer" }
```

Reponse minimale :

```json
{ "explanation": "Explication clairement distinguee du texte original." }
```

Garder le texte officiel et l’explication generee visuellement distincts. L’explication ne doit pas modifier la source ni ajouter de citations sans provenance.

Extensions (6 décembre 2026) : la requête peut ajouter `language` (`"fr"` | `"ht"`, langue de l’explication) et `reference` (libellé du texte, par exemple `"Constitution de 1987, Article 135"`, 200 caractères max.). En mode démo, le backend fait expliquer le texte par le pipeline RAG ancré (le moteur n’a pas de route d’explication dédiée) : la réponse ajoute alors `citations` (passages du corpus utilisés, vérifiés comme ceux d’une réponse), `limitations` et éventuellement `warnings`. L’interface propose « Expliquer ce texte en détail » dans la fiche d’une source citée.

### 4.5 Conversation vocale

**Fournisseur branché (3 décembre 2026) : `juripredict-pipeline`.** Le backend répond à `POST /api/v1/voice/session` avec `{ provider: "juripredict-pipeline", language, stt, tts, max_turn_seconds }`. L'adaptateur [src/lib/pipelineVoiceAdapter.js](./src/lib/pipelineVoiceAdapter.js) gère ensuite chaque tour :

1. Il enregistre la question jusqu'à une pause d'environ 1,4 s, avec un tour de 60 s au maximum.
2. Il envoie l'audio à `POST /api/v1/voice/transcribe?language=…&channel=conversation`. Le créole est transcrit par Lambbi, le français par OpenAI, avec Whisper local en secours.
3. Il obtient la réponse par le `POST /api/v1/answers` habituel : sources, contrôle des citations, avertissements.
4. Il fait lire la réponse par `POST /api/v1/voice/speak`, en secours par la voix du navigateur. En français, les avertissements sont lus après la réponse.

Le micro est coupé pendant la préparation et la lecture de la réponse. La réponse est enregistrée dans la conversation avec les mêmes champs qu'une réponse écrite (citations, avertissements) et `channel: 'voice'`. La dictée du compositeur n'est pas concernée : en français, elle reste sur Whisper local.

Le contrat générique ci-dessous reste valable pour un autre fournisseur.

**a) Backend : `POST /api/v1/voice/session`.** Le backend cree la session aupres du fournisseur choisi et garde ses cles. Le navigateur ne doit jamais recevoir de cle d’API permanente, seulement un jeton ephemere ou une URL signee.

Requete envoyee par le frontend :

```json
{
  "conversation_id": "uuid-ou-null",
  "jurisdictions": ["HT"],
  "language": "fr-FR",
  "engine": "rag",
  "preferences": { "response_language": "fr-FR", "style": "accessible", "audience": "general" }
}
```

Reponse minimale :

```json
{
  "session_id": "voice-session-123",
  "provider": "nom-du-fournisseur",
  "expires_at": "2026-11-01T12:00:00Z"
}
```

Le backend ajoute les champs dont l’adaptateur du fournisseur a besoin (`client_token`, `ws_url`, formats audio…). `provider` est obligatoire : il selectionne l’adaptateur cote frontend. Codes d’erreur : `404` service non configure, `401/403` non autorise, `429` limite atteinte, `5xx` indisponible.

**b) Frontend : un adaptateur dans [src/lib/voiceAdapters.js](./src/lib/voiceAdapters.js).** Il s’enregistre avec `registerVoiceAdapter(provider, connect)`. `connect(session, handlers)` gere le micro et la lecture audio, avec le SDK du fournisseur ou un WebSocket. Il renvoie `{ setMuted(muted), end() }` et signale ce qui se passe via les fonctions suivantes :

| Fonction | Role |
| --- | --- |
| `onStatus('listening' \| 'thinking' \| 'speaking')` | Etat affiche a l’utilisateur. |
| `onTranscript({ role: 'user' \| 'assistant', text, final, answer? })` | Transcription. Les textes intermediaires (`final: false`) s’affichent en direct ; les textes finaux sont enregistres dans la conversation avec `channel: 'voice'`. `answer` (optionnel) : reponse normalisee de `services/chat.js`, stockee comme une reponse ecrite. |
| `onCitations(citations)` | Sources de la derniere reponse, au format des citations du chat. Uniquement des passages reellement recuperes. |
| `onLevel({ input, output })` | Niveaux audio de 0 a 1 (optionnel) pour animer l’indicateur. |
| `onError(message)` | Message d’erreur non sensible, affiche avec un bouton « Reessayer ». |
| `onEnd()` | Fin de session cote fournisseur. |

Si `provider` n’a pas d’adaptateur enregistre, l’interface affiche une erreur explicite. Pour garder l’historique coherent, l’agent vocal doit utiliser le meme corpus et les memes regles de citation que `POST /api/v1/answers`. Il doit aussi recevoir `conversation_id` pour reprendre le contexte d’une conversation ecrite.

**c) Dictee par le serveur : `POST /api/v1/voice/transcribe?language=fr|ht`** (ajout du 1er decembre 2026, mode demo local). Avec `VITE_VOICE_TRANSCRIPTION=server`, le bouton micro du compositeur enregistre l’audio dans le navigateur (`MediaRecorder`), l’envoie a l’arret et place le texte transcrit dans le brouillon (hook `useServerDictation`). La transcription est faite par Whisper en local sur le serveur : l’audio n’est envoye ni a l’editeur du navigateur ni a un service externe, et il n’est pas conserve.

- Requete : corps binaire audio (`Content-Type: audio/webm`, `audio/ogg`, `audio/wav`, `audio/mpeg` ou `audio/mp4`), 10 Mo au maximum, enregistrement limite a 60 s cote frontend, jeton Supabase obligatoire.
- Reponse : `{ "text": "…", "language": "fr", "duration_seconds": 4.2, "processing_seconds": 3.1, "model": "faster-whisper-small" }`.
- Erreurs : `401` non authentifie, `415` format audio refuse, `413` audio trop long, `400` langue autre que `fr`/`ht`, `503` service non configure (hors mode demo) ou modele absent.
- Sans cette variable (valeur par defaut `browser`), la dictee reste celle du navigateur (Web Speech API).

Variables ajoutees (lues dans `src/services/runtimeOptions.js`) : `VITE_VOICE_TRANSCRIPTION` (`browser` | `server`) et `VITE_ANSWER_TIMEOUT_MS` (delai de `POST /api/v1/answers`, 30 s par defaut, minimum 10 s ; la demo locale utilise 300 s car le modele tourne sur CPU).

En mode demo, `POST /api/v1/answers` peut aussi renvoyer une **abstention** : `status: "partial"`, `code: "insufficient_evidence"`, `citations: []` et un texte qui dit qu’aucune reponse fiable n’a ete produite. Les citations de demo ont toujours `verified: false`, `verification_status: "unverified"` et `legal_status: "to_be_verified"`.

### 4.6 Control Center (`/api/v1/admin/*`)

L'interface d'administration consomme une API propre, encore à construire. Le contrat proposé, les exigences de sécurité (validation du JWT, rôle dans `app_metadata`, `aal2`, audit) et la matrice des permissions sont dans [docs/ADMIN.md](docs/ADMIN.md).

### 4.7 `GET /api/v1/corpora` (decouverte des corpus, optionnel)

Appele une fois a l’ouverture de l’assistant (avec le jeton de session s’il existe). Tant que l’endpoint repond `404`, la configuration `VITE_AVAILABLE_CORPORA` est utilisee ; une autre erreur conserve la configuration et est journalisee. Aucun corpus n’est presente comme disponible sans l’une de ces deux sources.

```json
{
  "corpora": [
    { "id": "GLOBAL_MULTI_CORPUS_RAG", "status": "available" },
    { "id": "CONSTITUTIONAL_RAG", "label": "Constitution", "description": "Constitution haitienne", "document_type": "constitution", "status": "available", "document_count": 1, "last_synced_at": "2026-11-01T10:00:00Z" },
    { "id": "PENAL_RAG", "label": "Code penal", "status": "maintenance" },
    { "id": "CIVIL_RAG", "label": "Code civil", "status": "planned" }
  ]
}
```

- `status` : `available`, `indexing`, `maintenance`, `unavailable`, `planned` ; seule `available` rend un corpus selectionnable. Toute autre valeur est traitee comme `unavailable`.
- L’entree `GLOBAL_MULTI_CORPUS_RAG` donne la disponibilite de la recherche globale.
- Un corpus inconnu du frontend est ajoute dynamiquement s’il a un `label` (sinon il est ignore : les identifiants ne sont jamais affiches).
- Cote Control Center, `GET /api/v1/admin/corpora` alimente la page « Corpus » et l’etat des corpus de la vue d’ensemble (voir [docs/ADMIN.md](docs/ADMIN.md)). Aucune action d’ecriture n’est exposee tant que les endpoints et permissions ne sont pas confirmes.

### 4.8 Ecarts entre le contrat multi-corpus propose et le contrat commun

| Proposition multi-corpus | Choix du frontend | Raison |
| --- | --- | --- |
| `query` | `question` conserve | Contrat commun de la Partie 1 ; a renommer uniquement par accord backend. |
| `search_mode: "global"` + liste de corpus | `global` avec `corpora: []` | Le backend connait les corpus autorises ; le frontend ne restreint pas. |
| `sources` | `sources` ou `citations` | Compatibilite avec le contrat commun et l’historique local. |
| `relevance_score` | affiche comme score technique | Ce n’est pas une mesure de certitude juridique. |
| Identifiants `*_RAG` | jamais affiches | L’interface n’emploie pas le terme « RAG ». |

L’adaptateur se trouve dans `toAnswer` ([src/services/chat.js](./src/services/chat.js)) et `normalizeCitation` : un renommage de champ cote backend se corrige a ces deux endroits.

## 5. Travaux Backend/API

1. **Formaliser le contrat** : publier un schema OpenAPI commun, les DTO/Pydantic schemas, les codes d’erreur, les limites de requete et les versions.
2. **Configurer l’application** : URL et port, CORS par origine autorisee, logs sans donnees personnelles inutiles, timeouts, limitation de debit et gestion uniforme des erreurs.
3. **Implementer les endpoints** : chat, analyse, recherche, lecture d’article et explication, avec validation stricte des entrees.
4. **Ajouter auth si necessaire** : sessions ou jetons securises, autorisation par utilisateur et isolation stricte des conversations. Ne jamais faire confiance a un `conversation_id` fourni par le client sans verifier les droits.
5. **Persister** : utilisateurs, conversations, messages, documents, versions de textes, articles/sections, chunks, metadonnees de provenance, embeddings, citations et retours utilisateur. Fixer la politique de retention et de suppression.
6. **Remplacer le stockage local** : introduire un service frontend de conversations pour lister, charger, creer, renommer, archiver et supprimer cote API. Garder `localStorage` comme mode invite/de secours seulement si le produit le souhaite.
7. **Tester les contrats** : tests de schema, cas sans source, source introuvable, requete invalide, absence de session, gros fichiers, timeout et erreurs du fournisseur LLM.

Le client partage [src/services/http.js](./src/services/http.js) ajoute `Authorization: Bearer <access_token Supabase>` a chaque appel quand une session existe (aucun en-tete sinon). Le backend doit valider ce JWT (signature, expiration, audience) et ne jamais faire confiance a un role envoye par le client. Si un autre mecanisme est retenu (cookie `HttpOnly`), il se change a cet unique endroit.

## 6. Travaux Corpus/RAG

1. **Choisir les sources** : Constitution et Code penal en priorite MVP ; documenter pour chaque texte l’editeur/source officielle, la date, la langue, la juridiction, le statut et les droits de reutilisation.
2. **Valider les fichiers** : conserver l’original, enregistrer son empreinte et sa provenance, detecter scans/OCR, encoder correctement le francais et le kreyol, et faire verifier les extractions par une personne.
3. **Structurer** : extraire les textes en documents, chapitres, articles et paragraphes. Garder des identifiants stables et les liens entre articles, version du texte, page et fichier source.
4. **Versionner et dedupliquer** : distinguer editions/amendements, dates d’effet et doublons ; ne jamais ecraser silencieusement une version juridique anterieure.
5. **Chunker** : privilegier les limites juridiques (article/paragraphes), eviter de melanger plusieurs articles dans un passage, conserver le contexte du chapitre lorsque necessaire et stocker les offsets/pages.
6. **Indexer** : creer les embeddings avec modele et version enregistres ; combiner recherche semantique et lexicale pour les numeros d’articles, noms de textes et termes precis. Filtrer par juridiction, document, langue, version et statut.
7. **Recuperer et generer** : fournir au generateur uniquement les passages recuperes, leurs metadonnees et identifiants. Demander une reponse structuree avec citations liees aux IDs recuperes, incertitudes, limites et questions de clarification.
8. **Valider les citations** : verifier cote serveur que chaque citation retournee correspond a un passage recupere ; conserver les scores et les versions a des fins d’evaluation, sans les presenter comme une certitude juridique.
9. **Evaluer** : constituer un jeu de questions et de reponses de reference revu par des personnes qualifiees ; mesurer rappel des sources, precision des citations, pertinence, abstention quand le corpus est insuffisant, latence et regressions.
10. **Surveiller** : suivre erreurs, latences, couts et taux de non-reponse sans journaliser les faits confidentiels par defaut. Prevoir reindexation reproductible et retour a une version de corpus connue.

Le backend doit refuser ou nuancer une reponse lorsque les sources sont absentes ou insuffisantes. Le RAG reduit certains risques d’hallucination, mais ne garantit ni l’exactitude ni un avis juridique professionnel.

## 7. Traitement des documents

Le chat accepte actuellement les extensions PDF, DOCX, TXT, MD, CSV et images (PNG, JPG, WEBP) jusqu’a 20 Mo, mais le fichier n’est pas traite par le frontend. Pour les activer :

- definir limites configurees cote serveur (taille, nombre, types MIME et formats reellement detectes) ;
- analyser les fichiers dans un environnement controle, extraire le texte/OCR et retourner erreurs de traitement et pages concernees ;
- stocker les fichiers de maniere privee, autorisee, chiffree si necessaire, avec politique de retention et suppression ;
- proteger contre les fichiers malveillants, archives et contenus actifs ; ne pas exposer de lien public par defaut ;
- associer l’extraction aux messages et citations tout en signalant le contenu utilisateur comme non verifie ;
- mettre a jour l’interface pour afficher le statut d’upload, extraction, echec et suppression depuis le serveur.

Le chat envoie chaque fichier via `files`. Ne pas s’attendre a ce qu’un fichier soit present dans l’historique API apres rechargement : le frontend ne persiste actuellement que son nom, sa taille et son type.

## 8. Ordre d’integration recommande

1. Le backend publie OpenAPI et une API locale avec fixtures juridiques verifiees.
2. Le frontend desactive la simulation (`VITE_USE_MOCKS=false`) et valide `/answers`, puis recherche, article, explication et analyse.
3. Le backend branche le corpus structure, puis la recherche lexicale/vectorielle et le RAG ; les citations sont verifiees et renvoient a un article consultable.
4. Brancher `POST /api/v1/answers` en JSON, tester les erreurs et l’abstention, puis connecter le stockage des conversations.
5. Implementer l’authentification et les permissions, puis tester l’isolation des donnees entre utilisateurs.
6. Ajouter les uploads et leur pipeline securise uniquement apres accord sur le format multipart et le cycle de vie des documents.
7. Ajouter le streaming, le partage public ou les notifications seulement avec des contrats et controles d’acces dedies.
8. Executer `npm run lint`, `npm run build`, les tests API et les tests E2E des parcours principaux avant de deployer.

## 9. Definition de termine

- Tous les textes et numeros d’articles sont issus du corpus verifie, jamais des donnees de demonstration.
- Une citation est ouvrable, identifie son document/version/article et correspond a un passage effectivement retrouve.
- La reponse indique ses limites et peut s’abstenir si les sources sont insuffisantes.
- Les fichiers, conversations et citations sont controles par les permissions et les politiques de retention.
- Les erreurs serveur ne sont pas converties en reponses juridiques fictives.
- Les contrats sont testes de bout en bout avec versions de schemas partagees entre frontend et backend.
