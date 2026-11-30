# AI.2 — Preuves de test

Les catégories sont conservées séparées :

- **Mocks/unitaires** : adaptateur contre `FakeEncoder` (préfixes, lot, entrées vides/longueur, dimension et NaN, révision, cache absent), validateur vectoriel et contrôles d’éligibilité. Aucun test mock ne compte comme modèle réel ou persistance PostgreSQL.
- **Intégration modèle réel** : `tests/test_real_embedding_integration.py`, opt-in uniquement, charge la révision épinglée depuis le cache local; vérifie le modèle réel CPU et le jeu synthétique FR/HT/EN. Non exécuté si le cache manque.
- **PostgreSQL/pgvector** : aucun test de persistance exécuté; aucun environnement isolé n’est configuré.
- **Réponses/RAG** : routes restent fail-closed 503; aucune génération ou qualité juridique revendiquée.

Preuves exécutées dans `ai-engine/.venv` :

- `python -m unittest discover -s tests -v` après installation : 25 tests réussis, dont l’intégration réelle opt-in; aucun test ignoré.
- Le modèle a ensuite été téléchargé dans le cache utilisateur Hugging Face après autorisation explicite.
- L’intégration réelle valide 384 dimensions, vecteurs finis et normalisés, query + passages, limite de longueur et exécution CPU.
- Benchmark réel et checksum : voir `06_EMBEDDING_PERFORMANCE_BENCHMARK.md`.
- `pip check` : aucune dépendance cassée.
- Intégration PostgreSQL : non exécutée faute de base isolée pgvector.
