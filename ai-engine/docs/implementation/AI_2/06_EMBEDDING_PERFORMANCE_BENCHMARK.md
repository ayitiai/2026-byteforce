# AI.2 — Benchmark CPU

Avant chargement, la session disposait de 16,82 Go RAM totale (6,19 Go disponibles) et 134,20 Go disque libres. Le cache local complet a ensuite été préparé et le modèle réel benchmarké ci-dessous.

`scripts/benchmark_embeddings.py` a été exécuté sur le modèle réel en CPU avec des textes synthétiques (30 requêtes simples et un batch de 24 passages). Il mesure le RSS du processus avant/après et échantillonne le maximum après chaque inférence; le maximum peut manquer un pic transitoire très bref.

Résultats observés :

- Chargement : 18,61 s.
- RSS avant/après chargement : 18,9 MB / 1 218 MB.
- Pic RSS échantillonné : 1 228 MB.
- Latence requête moyenne : 27,69 ms; p95 : 38,27 ms (30 échantillons).
- Batch de 24 passages : 0,231 s, soit 104,03 vecteurs/s.
- Dimension : 384; device : CPU.
- Checksum de configuration/tokenizer : `d9e21b245a04bdd416ede63939505be1433377bf02fbb5bcbd3006d51b5d317e`.

Ces mesures décrivent cette machine/session avec le cache chaud; elles ne constituent pas un SLO de production. P95 est un petit échantillon et ne mesure pas la concurrence ni une charge soutenue.

Commande après autorisation de télécharger le modèle et préparation du cache :

```powershell
$env:AI_ENGINE_RUN_REAL_MODEL_TESTS = 'true'
$env:AI_ENGINE_EMBEDDING_MODEL_ID = 'intfloat/multilingual-e5-small'
$env:AI_ENGINE_EMBEDDING_MODEL_REVISION = 'fd1525a9fd15316a2d503bf26ab031a61d056e98'
$env:AI_ENGINE_EMBEDDING_CACHE_DIR = '<cache local approuvé>'
.\.venv\Scripts\python.exe scripts\benchmark_embeddings.py
```
