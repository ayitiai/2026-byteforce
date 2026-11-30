# AI.2 — Blocages restants

1. **PostgreSQL isolé** : URL/identifiants d’une DB jetable ou dev avec pgvector absents. La persistance réelle, migration TypeORM additive et tests interconnexion restent en attente; aucune connexion production.
2. **Corpus légal** : les documents/chunks préparés ne sont pas éligibles sans validation juridique et extraction/segmentation revues. Aucun embedding de corpus n’est créé.
3. **Verrouillage transitif** : les exigences directes sont épinglées; un lockfile de résolution complet avec hashes reste à produire pour une reproduction byte-for-byte multi-environnements.
4. **Qualité retrieval** : aucune évaluation juridique/gold approuvée; la génération de vecteurs ne prouve pas la qualité sémantique, le retrieval hybride ou une capacité RAG.

Ne pas lever ces blocages en activant un accès distant, en téléchargeant implicitement un modèle ou en créant des documents juridiques de test.
