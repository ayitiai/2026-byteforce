# Intégration de l'API Claude (Anthropic) — audit et architecture

Statut : **première partie implémentée le 7 décembre 2026, dans le backend NestJS**
(branche `feat/claude-integration`, non déployée tant que `ANTHROPIC_API_KEY`
n'est pas défini sur Render). Voir §0 ci-dessous. Le reste de ce document décrit
la conception d'origine.

## 0. Ce qui est implémenté, et l'écart avec la conception

**Emplacement retenu : le backend NestJS (SDK TypeScript officiel `@anthropic-ai/sdk`),
pas le moteur Python.** Raison : le backend dispose déjà des passages vérifiés de
chaque citation (texte exact, document, article), se redéploie en quelques
minutes sur Render, et ne demande ni reconstruction de l'image RunPod ni
nouveau pod (le 6 décembre, le GPU du pod a été perdu au redémarrage). Le §2.1
ci-dessous, qui plaçait le module dans le moteur, n'est donc pas suivi.

| Étape | Déclenchement | Modèle | Contrôle par le code |
|---|---|---|---|
| Traduction kreyòl | toute question en `ht` (depuis le 8 décembre 2026) : Claude traduit la question en français, le moteur répond en français, puis Claude traduit la réponse (abstentions comprises) ; aussi une réponse `ht` laissée en français (`language_fallback`) | `CLAUDE_MODEL` (`claude-sonnet-5-5`) | mêmes marqueurs `[n]`, mêmes nombres, aucun nombre ajouté ; sinon réponse française + `language_fallback` |
| Évaluation et révision (pack §8) | réponse **régénérée** (y compris `partial`) | `CLAUDE_MODEL` | notes 0–5 sur 10 critères et erreurs critiques ; la réponse révisée n'est retenue que si elle garde les mêmes marqueurs et les mêmes nombres ; la réponse du moteur reste visible (`original_answer`) |
| Audit des citations, incertitude, contrôle final (pack §7, §10, §11) | réponse **régénérée** (y compris `partial`) | `CLAUDE_MODEL_COMPLEX` (`claude-opus-5-5`), effort `medium` | chaque affirmation classée (VERIFIED, PARTIALLY_SUPPORTED, UNSUPPORTED, INCORRECT_CITATION, TEMPORALLY_INVALID) ; une référence à un passage non retrouvé devient UNSUPPORTED ; décision finale plafonnée par le code (corpus non vérifié : jamais APPROVED ; affirmation non soutenue ou contradiction : au moins REQUIRES_REVISION) ; REQUIRES_REVISION et BLOCKED ajoutent un avertissement visible ; `requires_human_review` toujours vrai |
| Version orale | `POST /api/v1/voice/speak` | `CLAUDE_MODEL` | mêmes nombres, plus aucun marqueur ; sinon le texte d'origine est lu |

La voix reste assurée par Lambbi (kreyòl) et OpenAI (français) : l'API Claude ne
fait ni transcription ni synthèse vocale.

**Dans le moteur Python (SDK officiel `anthropic` 2.18.0) : compréhension de la
question avant la recherche** (prompt « Query Understanding Engine » v1.0 de
l'équipe, inchangé, suivi du contexte de ce déploiement), sur **chaque**
question, désactivée par défaut (`AI_ENGINE_QUERY_UNDERSTANDING=claude` et
`ANTHROPIC_API_KEY` dans les secrets RunPod) :

| Usage | Contrôle par le code |
|---|---|
| Indices de recherche : concepts juridiques (en français, le corpus étant en français), références citées, questions de droit en facettes | ajoutés au plan de recherche existant après les requêtes de la question, jamais à la place ; jamais montrés ni donnés au modèle de génération ; une référence n'est gardée que si elle figure dans la question |
| Demande de précision (`clarification.required`) | réponse `partial`, code `clarification_required`, sans citation ; désactivable (`AI_ENGINE_QUERY_CLARIFICATION=false`) |
| Abstention si l'utilisateur nomme un autre pays (`explicitly_specified`) | une juridiction seulement déduite ne fait jamais s'abstenir |

**Puis l'expansion de la recherche** (prompt « Retrieval Query Expansion Engine »
v1.0 de l'équipe, inchangé ; `AI_ENGINE_QUERY_EXPANSION=claude`) : second appel
Claude, qui reçoit la question et l'analyse précédente. Ses requêtes s'ajoutent
au plan de recherche par priorité (haute 0,8, moyenne 0,65, basse 0,5 ; les
sous-questions deviennent des facettes) à la place des indices de l'analyse ; le
code rejette les requêtes ORIGINAL_QUERY, celles qui contiennent un numéro absent
de la question et les doublons, et plafonne le plan à 8 requêtes. Les filtres
proposés (juridiction, statut, admissibilité) sont seulement journalisés : le
moteur applique les siens. En cas d'échec, les indices de l'analyse sont utilisés.

**Puis la validation des preuves** (prompt « Evidence Validation Engine » v1.0 de
l'équipe, inchangé ; `AI_ENGINE_EVIDENCE_VALIDATION=claude`), entre la recherche et
la génération : Claude reçoit la question, l'analyse et les passages retrouvés avec
les métadonnées du moteur (statut juridique, vérification « NOT_VERIFIED »,
admissibilité, page, note d'applicabilité). Le code n'en retient que :

| Usage | Contrôle par le code |
|---|---|
| Retrait des passages jugés sans rapport (pertinence NONE) avant la génération | seulement des identifiants envoyés par le moteur ; jamais un passage dont l'utilisateur a nommé l'article ; abstention s'il ne reste aucun passage |
| Contradictions, couverture partielle ou insuffisante, besoin de revue humaine (PENDING_LEGAL_REVIEW, BLOCKED) | deviennent des avertissements (`contradiction`, `evidence_coverage`, `evidence_review`) ; les avertissements existants restent |
| Statut juridique, vérification, admissibilité proposés par le modèle | ignorés : ceux du moteur s'appliquent (corpus jamais vérifié, Code pénal non en vigueur) |

La date vient de l'horloge du serveur, la question d'origine est conservée telle
quelle. En cas d'échec (timeout de 15 s, refus, sortie invalide), le pipeline
tourne exactement comme avant. Envoyé à Anthropic : la question, sa langue et la
date ; ni identité, ni document joint, ni passage du corpus.

Prompts : system prompt principal JuriPredict v1.0 (texte de l'équipe, inchangé) suivi du contexte de ce déploiement, commun à tous les appels et mis en cache ; consignes de tâche issues du pack JuriPredict v1.0. Correspondance : [PROMPT_PACK.md](PROMPT_PACK.md).

Code : `backend/src/modules/public-api/claude/claude-postprocessor.ts`, branché
dans `PublicApiService.finalizeAnswer` (après la vérification des citations) et
`PublicApiService.speak`. Affichage : panneau « Analyse approfondie (Claude) » et
« Réponse d'origine du moteur » dans `frontend/src/components/chat/Message.jsx`.

Garanties :
- sortie structurée (schéma JSON validé par le SDK), puis contrôles par le code ;
- refus (`stop_reason: refusal`), troncature, timeout ou erreur : la réponse du
  moteur est renvoyée telle quelle (fonctionnement dégradé) ;
- repli côté Anthropic sur un autre modèle en cas de refus (`fallbacks: "default"`) ;
- journaux : tâche, modèle, jetons, durée, résultat ; jamais le texte ;
- cache mémoire des traductions et versions orales (200 entrées) ;
- envoyé à Anthropic : la question, la réponse et les passages cités, jamais
  l'identité de l'utilisateur ni le corpus complet.

Non implémenté (suite) : routes publiques `/api/v1/ai/translate|verify|enhance|analyze`,
évaluation avant/après sur le jeu de test (§7), mesure réelle des coûts et de la
latence, mise à jour de l'avertissement juridique et de la politique de
confidentialité avant toute activation en production.

Principe directeur : **Claude ne remplace pas le RAG et ne crée pas un deuxième
moteur.** Le RAG reste seul responsable de la recherche des passages et de la
réponse de base. Claude travaille uniquement sur la réponse du RAG et sur les
passages que le RAG a réellement retrouvés.

---

## 1. Audit de l'existant

### 1.1 Chaîne actuelle

```
Navigateur (React/Vite, Vercel)
  └─ POST /api/v1/answers ─► Backend NestJS (Render)
        ├─ validation DTO (whitelist, forbidNonWhitelisted)
        ├─ portée de cache par utilisateur (cache_scope, SHA-256 opaque)
        └─ POST /internal/answers ─► AI Engine FastAPI (RunPod, jeton de service)
              ├─ plan de recherche (query_expansion.py), traduction de la question HT→FR
              ├─ recherche hybride E5 + pgvector (retrieval.py)
              ├─ génération LLM local Ollama (llm.py, answer.py)
              ├─ contrôle de citation (chaque [n] doit pointer vers un passage retrouvé)
              └─ réponse : answer, citations[], limitations[], warnings[]
        └─ finalizeAnswer : validation de la réponse + vérification de chaque
           citation contre le corpus démo (schéma `demo` Supabase)
```

### 1.2 Points d'ancrage déjà présents

| Élément | Emplacement | Utilité pour Claude |
|---|---|---|
| Traducteur externe optionnel (`to_french`, `to_creole`, `model`) | [ai-engine/app/demo/translation.py](../../ai-engine/app/demo/translation.py), branché dans [ai-engine/app/main.py](../../ai-engine/app/main.py) | Un traducteur Claude prend la même place, sans toucher au reste du pipeline. |
| Contrôle de fidélité d'une traduction (`_faithful`) | [ai-engine/app/demo/answer.py](../../ai-engine/app/demo/answer.py) | Rejette une traduction qui perd un marqueur `[n]` ou un nombre (article, âge, durée, montant). Réutilisé tel quel. |
| Repli `language_fallback` | `answer.py` | Sans traducteur, la réponse reste en français avec un avertissement : comportement dégradé déjà testé. |
| Vérification des citations côté backend | `public-api.service.ts` (`finalizeAnswer`, `verifyDemoCitations`) | Toute sortie enrichie repasse par la même vérification avant d'atteindre le navigateur. |
| Contrats stricts | `StrictContract` (`extra="forbid"`) côté moteur, DTO NestJS côté backend | Les nouveaux champs doivent être déclarés explicitement, rien ne passe en silence. |

### 1.3 Constats

- La traduction créole locale est désactivée (`AI_ENGINE_LOCAL_CREOLE_TRANSLATION=false`) :
  l'audit P0-3 a mesuré 1 bonne traduction sur 5. Aujourd'hui une demande en
  kreyòl reçoit la réponse en français avec un avertissement.
- Le rapport qualité ([docs/rag-quality/RAPPORT_QUALITE_RECHERCHE_IA.md](../rag-quality/RAPPORT_QUALITE_RECHERCHE_IA.md), §8.1)
  documente des phrases non soutenues par l'article cité (cas du vol). C'est
  exactement ce que l'étape de vérification doit détecter.
- `/explain` et `/analyze` du moteur sont des stubs (503) ; l'explication démo
  passe par le RAG.

---

## 2. Architecture cible

### 2.1 Emplacement : dans l'AI Engine (Python)

Le module vit dans le moteur, à côté du RAG, avec le **SDK Python officiel
`anthropic`** :

```
ai-engine/app/claude/
  client.py        # client Anthropic unique, timeout, retries, journalisation sans contenu
  translator.py    # ClaudeTranslator : même interface que le traducteur actuel
  verifier.py      # vérification réponse ↔ passages retrouvés (sortie structurée)
  enhancer.py      # réécriture contrôlée (structure, niveau de langage citoyen)
  contracts.py     # modèles Pydantic StrictContract des sorties Claude
  cache.py         # cache des traductions (clé : hash du texte + langue + modèle)
```

Pourquoi le moteur plutôt que le backend : les passages retrouvés, leurs
identifiants et le contrôle de fidélité y sont déjà ; la clé reste dans le même
périmètre que le LLM ; le backend continue de ne voir que le contrat d'API.

### 2.2 Flux

```
question ─► RAG existant (inchangé) ─► réponse FR + citations + passages
                                         │
                       ┌─────────────────┴──────────────────┐
                       ▼                                    ▼
             verifier (Claude)                      (si language = ht)
  chaque affirmation ↔ source_id retrouvé        translator (Claude) FR→HT
  → unsupported_claims, contradictions            → contrôle _faithful
                       │                                    │
                       └──────────► assemblage ◄────────────┘
                                         │
              enhancer (optionnel, régénération contrôlée)
              → nouvelle réponse re-vérifiée (verifier) ; rejetée si un
                marqueur, un nombre ou une source manque
                                         │
                                         ▼
                    backend finalizeAnswer (vérification inchangée) ─► navigateur
```

Règles d'assemblage :

1. La réponse du RAG est toujours conservée (`answer`). Claude ajoute, il n'efface pas.
2. Une sortie Claude qui échoue à un contrôle est **jetée**, jamais corrigée à la
   main ; la réponse du RAG est servie avec un avertissement.
3. Les références de Claude ne sont acceptées que si leur `source_id` figure
   dans les passages retrouvés pour cette requête.

### 2.3 Fonctionnement dégradé

| Situation | Comportement |
|---|---|
| `ANTHROPIC_API_KEY` absente | Module désactivé, comportement actuel à l'identique. |
| Timeout, 429, 5xx, réseau | Retries du SDK (2 max), puis réponse RAG seule + avertissement `postprocessing_unavailable`. |
| `stop_reason` = `refusal` ou `max_tokens` | Sortie ignorée, réponse RAG seule + avertissement. |
| Traduction non fidèle (`_faithful` = faux) | Réponse française + `language_fallback`, comme aujourd'hui. |

---

## 3. Configuration (variables d'environnement)

Toutes côté **AI Engine** (secrets RunPod). Jamais dans React, Vite, le
navigateur, les logs ni les réponses HTTP.

| Variable | Défaut | Rôle |
|---|---|---|
| `ANTHROPIC_API_KEY` | — (obligatoire pour activer) | Clé API ; absente = module désactivé. |
| `CLAUDE_MODEL` | `claude-sonnet-5-5` | Modèle principal : traduction, vérification. |
| `CLAUDE_MODEL_COMPLEX` | `claude-opus-5-5` | Modèle secondaire : analyses longues, multi-articles, contradictions. |
| `CLAUDE_EFFORT` | `low` | Effort de raisonnement (traduction/vérification courtes). |
| `CLAUDE_TIMEOUT_SECONDS` | `30` | Timeout par appel (le proxy RunPod coupe vers 100 s). |
| `CLAUDE_MAX_RETRIES` | `2` | Retries du SDK. |
| `CLAUDE_TRANSLATION_CACHE_TTL_SECONDS` | `86400` | Durée du cache des traductions. |
| `CLAUDE_FEATURES` | `translate` | Étapes actives : `translate`, `verify`, `enhance` (liste). |

Notes techniques pour l'implémentation (à revérifier contre la documentation
Anthropic au moment du code) :

- Sorties structurées via `output_config.format` (schéma JSON) plutôt que du
  texte libre à analyser.
- Sur `claude-sonnet-5-5`, la désactivation explicite du raisonnement renvoie une
  erreur 400 : régler la profondeur par `effort`, pas par `thinking`.
- Vérifier `stop_reason` avant de lire le contenu (gestion `refusal`).
- Le prompt système (règles juridiques ci-dessous) est stable : le mettre en
  cache (`cache_control`) pour réduire le coût des appels suivants.

---

## 4. Endpoints

Les conventions existantes sont conservées : préfixe public `/api/v1` côté
NestJS, routes `/internal/*` protégées par jeton de service côté moteur. Les
routes `/api/ai/*` proposées dans le cahier des charges deviennent donc :

| Backend public (NestJS) | Moteur interne (FastAPI) | Rôle |
|---|---|---|
| `POST /api/v1/ai/translate` | `POST /internal/ai/translate` | Traduction FR↔HT d'un texte juridique, contrôlée par `_faithful`. |
| `POST /api/v1/ai/verify` | `POST /internal/ai/verify` | Vérifie une réponse contre les passages retrouvés (par `source_id`). |
| `POST /api/v1/ai/enhance` | `POST /internal/ai/enhance` | Régénération contrôlée : structure, niveau citoyen, re-vérifiée. |
| `POST /api/v1/ai/analyze` | `POST /internal/ai/analyze` | Analyse juridique détaillée (modèle secondaire). |

`POST /api/v1/answers` reste le point d'entrée principal : le post-traitement y
est appliqué automatiquement selon `CLAUDE_FEATURES`. Les quatre routes servent
au Control Center, aux tests et aux usages ponctuels. Toutes exigent
l'authentification existante (Supabase) et le même rate limiting.

### 4.1 Contrat de réponse

```json
{
  "answer": "Réponse du RAG, inchangée [1].",
  "translated_answer": "Repons tradui an kreyòl [1]." ,
  "legal_analysis": "Analyse rattachée aux sources, ou null.",
  "supporting_articles": [
    { "source_id": "demo-chunk-…", "document": "Constitution 1987", "article": "135", "claim": "…" }
  ],
  "unsupported_claims": [ { "text": "…", "reason": "absent des passages retrouvés" } ],
  "contradictions": [ { "source_ids": ["…", "…"], "description": "…" } ],
  "missing_information": ["…"],
  "confidence_level": "high | medium | low",
  "requires_human_review": true,
  "disclaimer": "Vérification automatique : ne remplace pas l'avis d'un juriste."
}
```

Contraintes : `supporting_articles[].source_id` doit appartenir aux passages
retrouvés pour la requête (sinon l'élément est supprimé et compté en
`unsupported_claims`) ; `requires_human_review` vaut `true` dès qu'une affirmation
non soutenue, une contradiction ou un corpus non validé est présent ;
`translated_answer` est `null` si la traduction a échoué au contrôle de fidélité.
Les champs existants (`citations`, `limitations`, `warnings`) restent inchangés.

---

## 5. Règles juridiques (prompt système et contrôles)

Claude ne doit jamais :

- inventer un article de loi ni un numéro d'article ;
- compléter un texte manquant à partir de ses connaissances générales ;
- transformer une hypothèse en certitude ;
- modifier le sens d'un article en le traduisant ;
- masquer une contradiction entre sources ;
- supprimer une référence venant du RAG.

Ces règles sont dans le prompt système **et** vérifiées par du code, car un
prompt seul ne suffit pas : marqueurs `[n]` et nombres identiques, `source_id`
appartenant aux passages retrouvés, réponse du RAG conservée.

Corpus incomplet ou non validé : la limite est signalée explicitement
(`missing_information`, `limitations`) et l'étiquette « démo non vérifiée » reste.
La validation automatique ne remplace pas la validation par un juriste. Aucune
donnée juridique source n'est modifiée par ce module.

Flux de données : avec Claude activé, la question, la réponse du RAG et les
passages cités sont envoyés à Anthropic (pas l'identité de l'utilisateur, pas le
corpus complet). Aujourd'hui tout reste sur le pod. Ce changement doit figurer
dans l'avertissement juridique et la politique de confidentialité avant
l'activation en production.

---

## 6. Performance et coûts (estimation)

Tarifs `claude-sonnet-5-5` : 2 $ / million de jetons en entrée, 10 $ / million en
sortie (à reconfirmer à l'activation).

| Étape | Entrée ≈ | Sortie ≈ | Coût ≈ / requête | Latence visée |
|---|---|---|---|---|
| Traduction FR→HT | 1 500 jetons | 600 | 0,009 $ | 2–5 s |
| Vérification | 4 000 (réponse + passages cités) | 800 | 0,016 $ | 3–8 s |
| Régénération contrôlée | 4 000 | 1 000 | 0,018 $ | 4–10 s |

Mesures prévues :

- seuls les passages **cités** sont transmis, jamais le corpus ;
- cache des traductions (même texte, même langue, même modèle) ;
- prompt système mis en cache ;
- journalisation par requête : modèle, jetons (`usage`), latence, résultat des
  contrôles, sans le texte de la question ni de la réponse ;
- budget total sous le timeout du proxy RunPod (environ 100 s, réponse locale
  déjà 3–11 s à chaud).

---

## 7. Plan de tests et d'évaluation

Tests automatisés (pytest côté moteur, client Claude simulé ; quelques tests
réels optionnels derrière une variable) :

| Cas | Attendu |
|---|---|
| Question en français | Réponse RAG inchangée, vérification jointe. |
| Question en kreyòl | `translated_answer` fidèle (marqueurs et nombres identiques). |
| Traduction qui perd un `[n]` ou un nombre | Rejetée, `language_fallback`. |
| Question sur plusieurs articles | Chaque `supporting_articles[]` rattaché à un `source_id` retrouvé. |
| Sources contradictoires | `contradictions` non vide, `requires_human_review = true`. |
| Article introuvable | `missing_information` renseigné, aucun article inventé. |
| Réponse RAG incorrecte (cas du vol, rapport §8.1) | Phrase signalée dans `unsupported_claims`. |
| Sources insuffisantes | `confidence_level = low`, revue humaine requise. |
| `source_id` inventé par Claude | Élément supprimé et compté comme non soutenu. |
| API Claude indisponible / timeout / refus | Réponse RAG seule + avertissement, pas d'erreur 5xx. |
| Clé absente | Comportement identique à aujourd'hui. |

Évaluation avant/après : rejouer le jeu
`JuriPredict_RAG_Preparation_Phases_1_5/06_RAG_EVALUATION_DATASET.jsonl` (lecture
seule) et les questions du rapport qualité, sans puis avec Claude, et comparer :
qualité des traductions kreyòl (relecture humaine), taux de phrases non
soutenues détectées, faux positifs, latence p50/p95, coût par requête. Le
résultat va dans `docs/rag-quality/` à côté du rapport existant.

---

## 8. Plan de mise en œuvre

1. Module `app/claude/` + tests, désactivé par défaut (clé absente).
2. `ClaudeTranslator` branché à la place du traducteur externe actuel.
3. Vérification, puis régénération contrôlée, derrière `CLAUDE_FEATURES`.
4. Routes `/internal/ai/*` puis `/api/v1/ai/*` (DTO stricts, authentification).
5. Évaluation avant/après et rapport.
6. Reconstruction de l'image RunPod, activation sur un pod de test, puis en démo.
   L'avertissement juridique est mis à jour avant toute activation en production.
