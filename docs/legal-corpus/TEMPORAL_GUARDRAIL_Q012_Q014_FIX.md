# Garde-fou temporel du droit pénal : correction de Q012 et Q014

Date : 4 décembre 2026. Branche : `fix/jury-p0`, au-dessus du commit `66bc915`. Committé avec l'autorisation du responsable, après le lancement du hackathon (travail réalisé pendant l'événement).

Statut : **TEMPORAL_LEGAL_GUARDRAIL_FIXED_PENDING_VALIDATION**

## 1. Origine

Deux défauts ont été trouvés avec le jeu de questions indépendant préparé le 24 novembre 2026 (`JuriPredict_RAG_Preparation_Phases_1_5/06_RAG_EVALUATION_DATASET.jsonl`).

**Ce fichier n'a pas été modifié.** Son SHA-256 est identique avant et après la correction : `d0f0840a1de04e68ef7e6c373e74c84ee10930260ffa4f989c499588a0c27cb7`. Les tests le lisent en lecture seule ; ses 15 questions restent « pending » et le test existant qui le vérifie passe toujours.

## 2. Cause

| Question | Défaut | Cause |
|---|---|---|
| **Q012** « Quel code pénal doit être appliqué à une situation datant de novembre 2026, et quelle disposition exacte le fonde ? » | La réponse affirmait « le Code pénal de 2020 serait appliqué » et citait l'article 1056 | `temporal_intent` ne reconnaissait pas « doit être appliqué », et la date n'était lue qu'après « en / depuis / avant / après ». « novembre 2026 » échappait donc à la détection : question classée « sans date », réponse tirée du texte de 2020. |
| **Q014** « Ki dat ofisyèl nouvo Kòd penal la antre an aplikasyon, e ki nimewo Moniteur ki pibliye dekrè final la ? » | Réponse tirée du texte de 2020, accompagnée d'avertissements, au lieu d'une abstention | Toute question sur le « futur code » était traitée comme une question de **contenu**. Aucune règle ne distinguait une question sur le **statut officiel** (texte officiel, numéro du *Moniteur*, date d'entrée en vigueur), pour laquelle les preuves manquent. Un avertissement général remplaçait l'abstention. |

## 3. Modifications

### `ai-engine/app/demo/legal_time.py`

Cinq types de question sont désormais distingués :

| Type | Exemple | Comportement |
|---|---|---|
| `document` : contenu du texte original de 2020 | « Que prévoit l'article 6 du texte de 2020… », « atik 1 nan dokiman Kòd penal 2020 » | Réponse à titre de document, encadré « non en vigueur » |
| `past` : droit applicable à une date passée | « s'appliquait en mars 2024 », « le 15/03/2019 », « avant la réforme » | **Abstention** |
| `current` : droit applicable maintenant ou à une date de l'année en cours | « doit être appliqué… novembre 2026 », « s'applique », « droit applicable », « faut-il appliquer », « ki aplike » | **Abstention** |
| `future` : contenu du futur code | « Quelle peine le nouveau Code pénal prévoit-il… » | Réponse depuis le texte de 2020, avertissement `future_law_version` |
| **Statut officiel du code révisé** | « texte officiel », « numéro du Moniteur », « date d'entrée en vigueur », « quand… en vigueur », « kilè… antre », « dat ofisyèl », « nimewo Monitè », « pibliye… Monitè » | **Abstention** : le texte révisé de 2025, sa référence au *Moniteur* et l'acte d'entrée en vigueur n'ont pas été obtenus. Aucune date ni aucun numéro n'est inventé. |

Détail des changements :
- **Dates** : nouvelle fonction `reference_date()`. Elle lit un mois et une année (« novembre 2026 », mois en français et en créole), un jour, un mois et une année (« 15 mars 2024 »), une date numérique (« 15/03/2019 ») ou « en / an / nan + année ». **La date demandée est conservée** et reprise dans le motif d'abstention : « applicable en novembre 2026 ».
- **Formes verbales** : ajout de « doit / doivent / devrait (être) appliqué », « faut-il appliquer », « s'applique(nt) », « appliquer », « situation datant », « ki aplike », « aplike kounye a ». Au passé : « s'appliquait », « était applicable / en vigueur », « te aplike ».
- **Futur en créole** : ajout de « ap antre », « pral antre », « dwe antre ».
- Le type `document` n'est retenu **que** si la question ne porte ni sur le droit applicable ni sur le statut officiel. « Quel texte de 2020 s'applique aujourd'hui ? » reste donc une question sur le droit actuel, et le moteur s'abstient.
- `activation_authorized` reste `False` : rien ne s'active automatiquement en 2027.

### `ai-engine/app/demo/answer.py`

Une seule ligne change : la question est transmise à `penal_applicability_refusal()`, qui en a besoin pour repérer les questions sur le statut officiel.

**Non modifiés :**
- le jeu de questions d'origine ;
- les sources juridiques et l'index ;
- l'interrupteur de l'amendement constitutionnel, toujours désactivé ;
- le contrat de l'API : le type d'avertissement `applicable_law_not_indexed` existait déjà. Le backend et le frontend ne sont donc pas concernés.

## 4. Tests de non-régression

Fichier : `ai-engine/tests/test_demo_legal_versions.py` (classe `PenalTimeTests`).

| Test | Vérifie |
|---|---|
| `test_preparation_dataset_q012_and_q014_abstain` | Q012 et Q014 du jeu d'origine, mot pour mot : abstention, aucune citation, **aucun appel au modèle**, motif avec « novembre 2026 » ou « statut officiel » |
| `test_preparation_dataset_q011_still_abstains_and_q013_is_left_to_retrieval` | Q011 : abstention ; Q013, question constitutionnelle, n'est pas interceptée par la règle pénale |
| `test_preparation_dataset_2020_document_questions_stay_answerable` | Q001 à Q007, contenu du texte de 2020 en français et en créole : classés `document`, jamais refusés, réponse avec l'encadré « non en vigueur » |
| `test_french_applicable_law_wordings_abstain` | « s'applique », « droit applicable », « faut-il appliquer », « s'appliquait… avant la réforme » |
| `test_month_and_year_references_are_kept_in_the_refusal` | « novembre 2026 », « mars 2024 », « 15 mars 2024 », « 15/03/2019 » : type de question, date conservée, abstention |
| `test_creole_official_status_questions_abstain` | « Kilè… ap antre an aplikasyon », « Ki dat ofisyèl… », « Nan ki nimewo Monitè… te pibliye », « Ki dat… dwe antre an vigè », « Ki lwa penal ki aplike kounye a » |
| `test_french_official_status_questions_abstain` | Date d'entrée en vigueur, numéro du *Moniteur*, « quand… en vigueur » |
| `test_contents_of_the_2020_and_future_code_remain_usable` | « Que prévoit le décret de 2020… », « …en mai 2020 », contenu du futur code avec `future_law_version` |

**Commandes et résultats (4 décembre 2026) :**
- `cd ai-engine && .venv/Scripts/python.exe -m unittest tests.test_demo_legal_versions` : **22 tests, OK**.
- `cd ai-engine && .venv/Scripts/python.exe -m unittest discover -s tests` : **164 tests, OK** (4 ignorés), dont les tests d'évaluation RAG (`test_evaluation.py`, jeu d'origine toujours « pending »).
- Backend et frontend : non relancés, car aucun contrat n'a changé. Dernier résultat de la journée : backend 268/268, frontend 265/267 (2 échecs `AuthPage` déjà présents sur `main`).

## 5. Avant et après, en réponse réelle

Moteur local, Qwen 2.5 3B, configuration par défaut (amendement de 2011 désactivé). Preuves :
- avant : `docs/legal-corpus/evidence/preparation_dataset_unanswerable.json` ;
- après : `docs/legal-corpus/evidence/temporal_guardrail_after.json`.

| Question | Avant | Après |
|---|---|---|
| Q011 (texte officiel révisé de 2025) | Abstention par le modèle, 87 s | Abstention par le garde-fou, **0,01 s**, motif « statut officiel » |
| **Q012** (code applicable en novembre 2026) | **Réponse trompeuse** (« le Code pénal de 2020 serait appliqué », art. 1056), 76 s | **Abstention, 0,0 s** : « droit pénal applicable en novembre 2026… non indexé » |
| Q013 (comparaison 1987 / 2012) | Abstention par le modèle, 61 s | Abstention par le modèle, 99 s (inchangé, non intercepté) |
| **Q014** (date officielle et numéro du *Moniteur*, créole) | **Réponse tirée du texte de 2020**, 74 s | **Abstention, 0,01 s**, message en créole, motif « statut officiel » |
| « Peut-on être puni pour un crime qui n'est pas défini par la loi ? » | Article 3, encadré | Inchangé : article 3, encadré « non en vigueur » |
| « Quelles sont les conditions pour être élu Président de la République ? » | Article 135 | Inchangé : article 135, avertissement `amended_article` |
| « Qui choisit le Premier ministre selon la Constitution ? » | Article 137 de 1987, signalé | Inchangé : texte de 1987 signalé `amended_article` |
| « Que prévoit le décret de 2020 sur le vol ? » | Non mesuré | Le garde-fou laisse passer la question (correct), **mais le modèle s'abstient** faute de passage pertinent retrouvé : refus injustifié dû à la recherche, pas au garde-fou |

## 6. Limites restantes

- **La détection repose sur des formulations.** Une tournure non prévue, par exemple « quelle loi règle aujourd'hui… », peut encore passer pour une question sans date et obtenir une réponse tirée du texte de 2020. L'encadré « non en vigueur » reste alors le dernier garde-fou.
- **Question créole sans sujet.** « Ki dat li dwe antre an vigè ? » (« li » sans référence) n'est pas reconnue comme pénale : la règle n'est pas appliquée, faute de mot pénal.
- **Toute date passée explicite provoque l'abstention**, même si la question porte sur un autre texte pénal. C'est volontairement prudent, puisqu'aucun droit pénal applicable n'est indexé.
- **« Que prévoit le décret de 2020 sur le vol ? »** obtient une abstention du modèle. C'est un problème de recherche distinct (vol dispersé dans plusieurs articles, OCR) ; il n'est pas traité ici.
- **Q008 à Q010 et Q013 sont constitutionnelles.** Elles sont classées « passé », mais la règle pénale ne s'y applique pas. Leur qualité de réponse n'a pas été réévaluée.
- **Aucune validation par un juriste.** Le motif « Code pénal de 1835 et lois postérieures » reprend la chronologie documentée dans `PENAL_CODE_LEGAL_LIFECYCLE.md` ; ce n'est pas une conclusion juridique validée.
