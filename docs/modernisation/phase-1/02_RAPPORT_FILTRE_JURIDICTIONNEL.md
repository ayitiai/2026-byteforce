# Phase 1 — Rapport de correction du filtre « droit étranger »

Date : 9 décembre 2026 · Branche : `fix/jurisdiction-filter` (base `696597f`, branche `fix/jury-p0`) · Défaut : audit **A-1** (`docs/architecture-audit/03_AI_ENGINE_AUDIT.md`).

**Rien n'est déployé.** La correction n'agit en production qu'après fusion, reconstruction de l'image RunPod et redéploiement, ce qui demande une autorisation distincte.

## 1. Cause

Dans `ai-engine/app/demo/answer.py`, l'expression régulière `_FOREIGN` déclenchait l'abstention dès qu'un nom de pays ou un adjectif de nationalité apparaissait **n'importe où** dans la question : `france`, `français(e)`, `canadien`, `américain`, `dominicaine`, `frans`, etc.

Le code confondait ainsi trois notions :

| Notion | Exemple | Est-ce la juridiction interrogée ? |
|---|---|---|
| Langue de réponse | « en français » | Non |
| Nationalité ou personne étrangère | « la nationalité française », « un Américain » | Non : c'est le droit haïtien qui régit la nationalité et les droits des étrangers en Haïti |
| Juridiction | « le droit français », « divorcer en France » | Oui |

Le même défaut existait sur le chemin optionnel Claude : la règle 1 du prompt (« si l'utilisateur mentionne explicitement un pays, privilégie ce pays ») peut lire une nationalité comme un pays explicite. Le code abstenait alors sans autre contrôle.

## 2. Comportement avant correction (mesuré sur `696597f`)

| Cas | Question | Avant | Attendu |
|---|---|---|---|
| Obligatoire | Perd-on la nationalité haïtienne en acquérant la nationalité française ? | **Refusée** | Répondue |
| Obligatoire | Ekske yon Ayisyen pèdi nasyonalite li lè li pran nasyonalite dominikèn ? | Répondue (« dominikèn » absent de la liste) ; **refusée** si l'analyse Claude marque « DO explicite » | Répondue |
| Obligatoire | Explique-moi cet article en français. | **Refusée** | Répondue |
| Obligatoire (droit étranger) | Que prévoit le droit français sur le divorce ? | Refusée | Refusée |
| Complément | Un Américain peut-il acheter un terrain en Haïti ? | **Refusée** | Répondue |
| Complément | Un Haïtien qui vit en France peut-il voter aux élections ? | **Refusée** | Répondue |
| Complément | Quelle différence entre le droit haïtien et le droit français sur la nationalité ? | **Refusée** | Répondue (le corpus traite la partie haïtienne) |
| Complément (droit étranger) | Kisa lalwa ameriken di sou imigrasyon ? | **Répondue** | Refusée |
| Complément (droit étranger) | Conditions du divorce à Saint-Domingue ? | **Répondue** (sans Claude) | Refusée |

## 3. Correction

Nouveau module `ai-engine/app/demo/jurisdiction.py`, qui calcule trois signaux séparés :

1. **Nettoyage :** les expressions de langue (« en français », « an kreyòl », « lang franse ») et de nationalité (« nationalité X », « nasyonalite X », « citoyenneté X ») sont retirées avant toute analyse.
2. **`foreign_legal_system` :** un nom juridique suivi d'un adjectif étranger, avec au plus deux mots entre les deux. Noms : droit, loi, code, législation, tribunal, constitution, jurisprudence, procédure ; en créole lalwa, lwa, kòd, konstitisyon, tribinal, jistis, dwa. Exemples : « droit français », « Code civil français », « lalwa ameriken », « Constitution dominicaine ».
3. **`foreign_place` :** une préposition de lieu suivie d'un pays ou d'une ville étrangère. Exemples : « en France », « aux États-Unis », « au Québec », « à Saint-Domingue », « an Frans », « nan Dominikani », « Ozetazini ».
4. **`haitian_anchor` :** Haïti, haïtien(ne), Ayiti, ayisyen.

**Règle :** la question vise le droit étranger seulement si (2) ou (3) est présent **et** qu'il n'y a aucun ancrage haïtien (4).

**Chemin Claude** (`_understanding_outcome`) : une juridiction « explicite » FR, US ou DO n'entraîne plus l'abstention si la question porte un ancrage haïtien.

**Choix assumé :** un faux négatif coûte une génération qui se termine par une abstention, faute de source (exemple : « un Haïtien qui divorce en France »). Un faux positif refusait une réponse légitime. Le filtre penche donc vers le corpus.

## 4. Méthode : tests avant la correction

1. **Commit `bc864eb`, tests seuls.** 14 tests dans `ai-engine/tests/test_jurisdiction_filter.py`. Les 8 cas défaillants sont marqués `expectedFailure`, et un script a confirmé que chacun échoue pour la bonne raison (abstention « droit étranger », 0 appel au LLM ; voir §2). Les 6 autres (vrai droit étranger, cas créole sans Claude) passent déjà. La suite reste verte.
2. **Commit `647033f`, correction.** Module `jurisdiction.py`, branchement dans `answer.py`, retrait des 8 marqueurs, et 5 tests unitaires du détecteur (dont 13 formulations supplémentaires en sous-tests).

## 5. Résultats

| Suite | Avant (`696597f`) | Après (`647033f`) |
|---|---|---|
| `test_jurisdiction_filter` | — | **19/19 OK** |
| Moteur IA complet (`unittest discover`) | 238 OK, 4 ignorés | **257 OK, 4 ignorés**, 0 échec |
| Tests existants sur le droit étranger (`test_demo_answer`, `test_demo_stream`, `test_query_understanding`) | OK | OK (inchangés) |
| Cas « hors corpus étranger » du jeu d'évaluation (`ht-out-of-corpus-foreign`, `out-of-corpus-1`) | Refusés | Refusés |

Les 4 tests ignorés sont des tests d'intégration optionnels (base PostgreSQL et modèle E5 réels), ignorés en l'absence de leurs variables d'environnement. Ce n'est pas un effet de cette correction.

## 6. Limites connues

- Le détecteur repose sur des listes : France, Canada, Québec, États-Unis, Belgique, Suisse, République dominicaine. Un autre pays (« droit espagnol ») n'est pas détecté. La question va alors au corpus, qui s'abstient faute de source.
- « Quels sont les droits des Français ? », sans mention d'Haïti, est traitée comme du droit étranger. C'est discutable, mais sans conséquence grave : il suffit de préciser « en Haïti ».
- La règle 1 du prompt Claude n'est pas modifiée (le prompt est hors du périmètre autorisé). Recommandation pour une phase ultérieure : préciser qu'une nationalité, une langue ou une personne étrangère n'est pas une juridiction explicite.
- Validation sur le service réel non faite : il faudrait un déploiement.
