# AI.2 — Éligibilité des documents

`embed_approved_chunks` réutilise les champs de revue de l’ingestion et refuse par défaut : source non vérifiée, statut juridique autre qu’en vigueur, RAG non explicitement activé, extraction/chunking non achevé, absence d’identité ou de date d’un reviewer (y compris revue d’extraction), identifiants instables, langue inconnue, contenu vide ou hash SHA-256 absent/invalide. Il calcule uniquement les lots validés; il ne publie ni n’active d’index.

Le modèle `EmbeddingRecord` exige les statuts `verified`, `approved`, `rag_eligible=True`, les hashes source et chunk, une dimension égale à la longueur du vecteur, des nombres finis et une norme L2. Les fixtures techniques trilingues sont synthétiques et restent des tests isolés; elles ne sont pas insérées comme documents légaux. Aucun corpus réel n’est actuellement approuvé pour indexation.

Les tests d’éligibilité sont des tests unitaires du garde-fou; ils ne prouvent ni l’approbation effective d’une source ni son admissibilité juridique.
