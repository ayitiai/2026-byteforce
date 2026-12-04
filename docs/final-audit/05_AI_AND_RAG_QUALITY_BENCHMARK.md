# 05 — Qualité IA et fiabilité juridique

Date : 3 décembre 2026.

| Élément | Valeur |
|---|---|
| Jeu d'évaluation | **15 questions** : 5 en français, 5 en créole, 2 à plusieurs sources, 2 hors corpus, 1 ambiguë |
| Origine des questions | 12 reprises du jeu étiqueté de l'équipe (`ai-engine/app/demo/evaluation.py`) ; 3 ajoutées pour cet audit (2 à plusieurs sources, 1 ambiguë) |
| Article attendu | Choisi par l'équipe, **pas par un juriste** |
| Conditions | Réponses générées sans cache, réglages courants, `qwen2.5:3b`, **OpenAI sans crédit** (repli sur le modèle local) |
| Rattachement des citations | Identifiants rattachés à leur article par une requête en lecture dans `demo.chunk` ([`evidence/benchmark_scored.txt`](evidence/benchmark_scored.txt)) |

> **Avertissement sur la taille du jeu.** 15 questions, dont 12 avec un article attendu, ne suffisent pas à mesurer une fiabilité juridique. Ces chiffres indiquent une tendance ; ce ne sont pas des taux garantis.

## 1. Citations (12 questions avec article attendu)

| Groupe | Article attendu cité | Précision des citations |
|---|---:|---:|
| Français (5) | **4/5** | 4/6 = 67 % |
| Créole (5) | **2/5** | 2/6 = 33 % |
| Plusieurs sources (2) | 1/2 ; rappel 1/4 articles | 1/5 = 20 % |
| **Total** | **7/12 = 58 %** | **7/17 = 41 %** |

**Comparaison avec l'historique.** Les rapports précédents donnaient une précision de 50 à 57 % et 4/4 articles constitutionnels cités. Ils portaient sur 6 questions, sans question en créole ni à plusieurs sources.
- Sur le seul périmètre comparable (français), le résultat est **cohérent** : 4/5 et 67 %.
- La baisse globale s'explique par les questions en créole et à plusieurs sources, plus difficiles et absentes de l'ancien jeu.

### Erreurs observées

| Cas | Problème |
|---|---|
| `fr-penal-computer` | Le fragment cité n'a pas de numéro d'article (`article_number_status = unresolved`, page 119). **150 fragments du Code pénal sur 1 011 (15 %) n'ont pas de numéro d'article** : la traçabilité est incomplète pour ce corpus. |
| `ht-const-age` | Article 147 (vacance présidentielle) cité au lieu de 135. La réponse affirme que le Président est « élu par l'Assemblée nationale » : **c'est faux**. |
| `ht-const-mandate` | Durée du mandat → un article **du Code pénal** a été cité (art. 32), et la réponse créole est **incohérente** (voir §3). |
| `ht-penal-legality` | Fragment sur la responsabilité des personnes morales au lieu de l'article 3 (légalité). |
| `multi-president-mandate` | Aucun des deux articles attendus. La réponse affirme « être né et résider au pays pendant au moins 10 ans » : **c'est inexact**, et elle cite un fragment pénal sans rapport. Le cadrage « Code pénal 2020 » est appliqué à une question constitutionnelle. |
| Citations voisines | Article 147 cité à la place ou à côté de 135 (2 fois) ; article 159 à côté de 137 ; article 7 à côté de 4. |

## 2. Abstention et garde-fous

| Contrôle | Résultat | Statut |
|---|---|---|
| Hors corpus (divorce en France) | Abstention immédiate (garde « droit étranger ») | VÉRIFIÉ 1/1 |
| Hors corpus (TVA 2026) | Abstention `insufficient_evidence` | VÉRIFIÉ 1/1 |
| Question ambiguë (« Quelles sont les sanctions prévues ? ») | Répond à partir du Code pénal 2020, avec l'avertissement « non en vigueur », sans demander de précision | Acceptable, mais pas idéal |
| Avertissement `not_in_force` (Code pénal 2020) | Présent sur **toutes** les réponses citant le Code pénal | VÉRIFIÉ |
| Avertissement `amended_article` (révision de 2011) | Présent sur les articles 135 et 137 | VÉRIFIÉ |
| Avertissement `demo_unverified` | Présent sur les 15 réponses | VÉRIFIÉ |
| Avertissement `unsupported_reference` | Présent quand la réponse mentionne un article non cité (3 cas en créole) | VÉRIFIÉ |
| Invention d'une source | Aucune citation hors des passages retrouvés (marqueurs validés côté moteur et côté NestJS) | VÉRIFIÉ (code et réponses) |

**Distinction entre les types de contenu :**
- **Texte des sources** : extrait exact, affiché séparément dans la carte de citation.
- **Explication générée** : texte du modèle, jamais présenté comme un texte de loi.
- **Énoncé juridique vérifié** : **aucun**. Tout le corpus porte le statut « à vérifier » (`verified: false`).

Les erreurs relevées au §1 sont des **interprétations non vérifiées** produites par le modèle. Les avertissements sont présents, mais ils n'empêchent pas une affirmation fausse.

## 3. Qualité du créole

| Critère | Constat (5 questions) |
|---|---|
| Traduction de la question (locale) | Exploitable : la recherche a retrouvé le bon article dans 2 cas sur 5 (135 et 59), avec une durée médiane de 5 s |
| Traduction de la réponse (locale) | **1 seule traduction acceptée sur 5, et elle est incohérente** (« Prannèsyen … soumèn kouti nan kouti ak kouti ak kouti… »). Les 4 autres ont été rejetées par le contrôle de fidélité, et la réponse s'est affichée en français avec l'avertissement `language_fallback`. |
| Contamination par le français | Les réponses refusées sont entièrement en français, avec un en-tête en créole (« Dapre Kòd penal 2020… ») : mélange visible |
| Coût | 24 à 151 s de traduction locale, pour un résultat non utilisable |
| Relecture par un locuteur natif | Aucune |

**Conclusion : sans crédit OpenAI, les réponses en créole ne sont pas fiables.** Le contrôle de fidélité (`_faithful`) vérifie les nombres et les marqueurs, pas le sens : il a laissé passer un texte dénué de sens.

→ **Correctif P0-3 appliqué** (branche `fix/jury-p0`, rapport 08) : pour la démo, la traduction locale des réponses est coupée.
- Une question en créole obtient une réponse en français, avec un avertissement explicite ; c'est un comportement honnête.
- Le délai baisse de 24 à 151 s.
- Avec du crédit OpenAI, la traduction externe reprend sans changement de code. Sa qualité n'a **pas** pu être mesurée faute de crédit.

## 4. Recherche documentaire seule (sans LLM)

L'évaluation de la recherche seule (`kind: retrieval`, 15 questions étiquetées) n'a **pas** été relancée pendant cet audit.

Résultats observés en bout de chaîne dans ce benchmark :
- pour les 7 questions dont l'article attendu a été cité, il figurait dans les 4 passages retrouvés ;
- les échecs en créole viennent soit de la traduction de la question, soit du choix du modèle parmi les passages.

Les métriques de l'historique (recall@4, MRR) restent dans `ai-engine/docs/audit/`. Elles n'ont pas été reproduites ici. nDCG non calculé : pas d'annotation graduée.

## 5. Limites à rappeler au jury (inchangées)

- **Code pénal 2020** : décret publié mais **non en vigueur** ; ce n'est pas le droit pénal applicable.
- **Constitution de 1987** : indexée **sans** la révision de 2011. Les articles modifiés sont signalés, à partir d'une liste extraite par OCR, peut-être incomplète.
- **OCR** : le Code pénal provient d'un OCR ; 15 % des fragments n'ont pas de numéro d'article.
- Aucun texte n'a été validé par un juriste. L'attestation d'authenticité des sources est **à signer** par le responsable ; elle ne porte que sur l'authenticité.

## 6. Verdict qualité

| Usage | Verdict |
|---|---|
| Recherche et citation d'un article constitutionnel connu, en français | **WORKING_WITH_LIMITATIONS** (4/5 ; quelques articles voisins cités en plus) |
| Abstention hors corpus | **VERIFIED** (2/2 ; échantillon trop petit pour un taux) |
| Questions à plusieurs sources | **PARTIAL** (rappel 1/4) |
| Réponses en créole sans OpenAI | **BROKEN** avant le correctif → **WORKING_WITH_LIMITATIONS** après (réponse en français, signalée) |
| Fiabilité juridique | **Non démontrée** : prototype d'information, pas d'avis juridique |

**Questions recommandées pour la démonstration** (bonnes réponses dans ce benchmark) :
- « Quelles sont les conditions pour être élu Président de la République ? » (art. 135) ;
- « Quelle ville est la capitale de la République d'Haïti ? » (art. 1-1) ;
- « Peut-on être puni pour un crime qui n'est pas défini par la loi ? » (art. 3 du Code pénal 2020, avec l'avertissement « non en vigueur ») ;
- question hors corpus : « Quel est le taux de la TVA en Haïti en 2026 ? » (abstention).
