# 04 — Benchmark de performance

Date : 3 décembre 2026, soirée.

| Élément | Valeur |
|---|---|
| Script | [`ai-engine/scripts/final_audit_benchmark.py`](../../ai-engine/scripts/final_audit_benchmark.py) |
| Données brutes | [`evidence/benchmark_raw.json`](evidence/benchmark_raw.json) |
| Scores calculés | [`evidence/benchmark_scored.txt`](evidence/benchmark_scored.txt) |

**Toutes les mesures de ce rapport ont été reproduites pendant cet audit.** Les valeurs « historiques » sont signalées comme telles.

## 1. Configuration mesurée (VÉRIFIÉ)

| Élément | Valeur |
|---|---|
| Processeur | Intel Core i5-6300U, 2 cœurs physiques / 4 logiques |
| Mémoire | 15,7 Go (3,4 Go libres au début) |
| GPU | Aucun utilisable (Intel HD 520) ; Ollama `size_vram: 0` |
| Système | Windows 10 Pro 19045 ; Docker 4 CPU / 2 Go |
| LLM | `qwen2.5:3b`, Q4_K_M, contexte 4096, température du réglage courant |
| Embeddings | `intfloat/multilingual-e5-small` |
| Réglages RAG | `top_k` 4, ancrage des citations activé, 150 mots par réponse (réglages courants, inchangés) |
| Traduction | `OpenAI` configuré mais **sans crédit** → repli sur le modèle local |
| Chemin mesuré | Moteur IA `/internal/v1/answers/stream`, directement, sans passer par NestJS ni par le navigateur |
| Cache | Vidé au début (les réglages courants ont été réappliqués sans modification) |

Chaque question a été posée **une seule fois** sans cache : n = 1 par question.

Les médianes portent sur des questions *différentes* d'un même groupe, pas sur des répétitions de la même question. Le P95 n'est donné que pour n ≥ 10.

## 2. Résultats par scénario

| Scénario | n | Médiane totale | Min – max | Premier jeton (médiane) | Cache | Échecs |
|---|---:|---:|---:|---:|---:|---:|
| Question nouvelle en français (5 questions) | 5 | **64 s** | 49 – 92 s | 42 s | 0,01 s | 0 |
| Question nouvelle en créole (5 questions) | 5 | **113 s** | 74 – **224 s** | 36 s | 0,02 s | 0 |
| Question à plusieurs sources (2) | 2 | 112 s | 84 – 140 s | 68 s | — | 0 |
| Hors corpus (2) | 2 | 0 s et 57 s | 0,01 – 57 s | 52 s (1 cas) | 0,01 s | 0 |
| Question ambiguë (1) | 1 | 67 s | — | 34 s | — | 0 |
| **Les 15 questions** | 15 | **74 s** | 0 – 224 s (P95 ≈ 199 s) | 42 s (P95 ≈ 52 s) | — | **0** |

Remarques :
- « Hors corpus France » (0,01 s) : abstention immédiate par la garde « droit étranger », sans appel au LLM.
- « Hors corpus TVA » (57 s) : abstention après génération.
- **Cache** : 3 questions répétées, servies en 0,01 à 0,02 s, toutes avec l'avertissement `cached_answer`.

**Fiabilité technique : 15/15 réponses complètes**, sans erreur ni délai dépassé.

## 3. Décomposition par étape (journal du moteur, 13 réponses générées)

| Étape | n | Médiane | Min – max |
|---|---:|---:|---:|
| Embedding de la question (E5) | 13 | 0,1 s | 0,0 – 0,6 s |
| Recherche hybride (vecteurs + plein texte + RRF) | 13 | 0,1 s | 0,0 – 0,4 s |
| **Génération (Qwen 3B, CPU)** | 13 | **66 s** | 42 – 136 s |
| Validation des citations (ancrage E5) | 13 | 1,2 s | 0,0 – 4,9 s |
| Traduction de la question créole (modèle local) | 5 | 5,2 s | 4,6 – 6,7 s |
| **Traduction de la réponse en créole (modèle local)** | 5 | **49 s** | 24 – **151 s** |

**Conclusion.**
- **La génération par le LLM sur CPU représente l'essentiel de la latence.** La recherche coûte moins de 1 s.
- Pour le créole, la traduction locale de la réponse ajoute jusqu'à 2,5 min. Elle a aussi échoué en qualité (voir le rapport 05).
- La validation des citations coûte environ 1 s (historique : environ 2 s ; cohérent).

Non mesurés séparément : le nombre de jetons du prompt et de la réponse, et le débit en jetons/s. Ollama ne les renvoie pas dans le flux. Valeur historique : environ 6,4 jetons/s en génération et 24 jetons/s pour la lecture du prompt (commentaires du code, mesures antérieures).

## 4. Démarrage à froid (journal du moteur)

| Étape | Valeur | Statut |
|---|---|---|
| Préchauffage du moteur (chargement d'E5 et de Qwen, première génération courte) | **35 s** | VÉRIFIÉ (`demo_warm_up done ms=35092`) |
| Première réponse après le démarrage | Comparable aux réponses suivantes (Qwen est déjà chargé) | VÉRIFIÉ (`check-demo.sh` : « Qwen en mémoire ») |
| Démarrage NestJS (compilation et lancement) | Environ 60 à 90 s observés au redémarrage | VÉRIFIÉ (observation, non chronométré) |

## 5. Streaming

| Mesure | Valeur |
|---|---|
| Premier jeton visible (médiane, 14 réponses avec texte) | **42 s** (9 à 84 s) |
| Fin de réponse (médiane) | 74 s |
| Validation des citations après le dernier jeton | ≈ 1 s (médiane) |

**Le streaming ne réduit pas le temps total.** Il réduit le temps avant le **premier signe de vie** : les étapes s'affichent dès la première seconde, le texte apparaît vers 40 s, et la réponse complète arrive vers 1 min en français.

Le texte provisoire est remplacé par la réponse validée à l'événement `complete` (vérifié dans le code et les tests). Le parcours via NestJS et le navigateur **n'a pas été mesuré** : il faut une session connectée.

## 6. Voix (historique, non remesuré)

Les crédits sont limités : environ 2 min 50 s chez Lambbi, aucun chez OpenAI. Rien n'a été consommé pour cet audit.

| Mesure | Valeur | Statut |
|---|---|---|
| Lambbi TTS, démarrage à froid | 56 à 71 s | HISTORIQUE |
| Lambbi TTS, à chaud | Quelques secondes | HISTORIQUE |
| Lambbi ASR | Fonctionnel lors d'un test direct | HISTORIQUE |
| OpenAI TTS | `429 credit_balance_exhausted` | VÉRIFIÉ (3 décembre) |

## 7. Ce qu'il faut dire au jury

- « Une question nouvelle en français prend environ **1 minute** sur ce portable sans GPU. Le texte commence à s'afficher au bout d'environ 40 secondes. »
- « Une question déjà posée revient **instantanément**, avec la mention qu'il s'agit d'une réponse réutilisée. »
- « En créole, comptez **environ 2 minutes**, jusqu'à près de 4 dans le pire cas mesuré. » Ce délai devient ≈ 1 min après le correctif P0-3 (rapport 08), qui supprime la traduction locale.
- Ne **pas** affirmer que le streaming accélère la réponse ; il la rend progressive.
- Sur un GPU hébergé, la génération passerait sous les 10 s. C'est une estimation tirée de la comparaison GPU (`docs/architecture/GPU_HOSTING_COMPARISON.md`), **non mesurée ici**.
