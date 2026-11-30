# AI.2 — Environnement Python

## État vérifié

- Environnement dédié : `ai-engine/.venv`, Python `3.13.17` (Windows x64).
- Ressources observées au contrôle : 16,82 Go RAM totale, 6,19 Go disponibles; 134,20 Go libres sur le volume du projet.
- Le virtualenv initial ne contenait que les outils de base et dépendances PDF. Les tests échouaient à l’import (`pydantic`, `httpx` manquants).
- Les versions directes sont épinglées dans `requirements.txt`, `requirements-test.txt` et `requirements-embedding.txt`; leur installation dans ce virtualenv a abouti.
- PyTorch CPU est utilisé; le fournisseur force `device="cpu"`. Aucun paquet système n’est modifié.

## Installation et commandes reproductibles

Depuis `ai-engine` :

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Versions directes installées : FastAPI 0.162.0, Pydantic 2.14.3, pypdf 7.0.0, Uvicorn 0.54.0, httpx 0.28.1, Sentence Transformers 6.2.0, PyTorch 2.15.0 CPU, Transformers 5.22.2, Tokenizers 0.23.3. `requirements-lock.txt` verrouille la résolution complète testée pour Windows x64/Python 3.13; `pip check` passe. Le fichier n’inclut pas de hashes de wheels.

## Limites

Le snapshot Hugging Face est dans le cache utilisateur local, séparé du virtualenv. L’application ne le télécharge jamais au démarrage.
