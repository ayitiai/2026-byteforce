# AI.2 — PostgreSQL / pgvector

NestJS/TypeORM est propriétaire du schéma et des migrations (`backend/src/database/data-source.ts`, `backend/src/migrations`). `legal_source` et `legal_source_chunk` existent; leurs entités ne portent pas de vecteur. La migration FTS PostgreSQL documente explicitement un futur lot pgvector. Aucune migration concurrente AI Engine/Alembic/Supabase n’est ajoutée.

L’inspection statique n’a trouvé ni extension, ni colonne/table vectorielle, ni adapter DB dans l’AI Engine. Aucun accès à une base n’a été effectué; aucune base de test isolée avec pgvector n’a été fournie/configurée. Par conséquent, aucune persistance n’est revendiquée et aucune migration n’est appliquée.

`app/vector_store/models.py` définit le contrat strict de métadonnées/vector; `app/vector_store/repository.py` définit les opérations nécessaires (insert idempotent, lecture, révision explicite, désactivation avec acteur autorisé). Pour la migration additive future, NestJS doit posséder une table versionnée par configuration compatible, indexée sur dimension fixe, avec FK chunk, identifiants doc/passage, modèle/révision, checksums, approbations, éligibilité et timestamp. Il faut vérifier l’extension et les droits sur l’environnement isolé, définir les grants/RLS backend-only, puis écrire migration TypeORM et tests PostgreSQL avant raccordement. Ne pas créer de vecteur hétérogène dans un index partagé.

**Bloqueur exact :** sans URL d’une base PostgreSQL jetable/dev approuvée, disponibilité pgvector et identifiants limités, intégration de persistance et tests multi-connexion ne peuvent être exécutés sans inventer un environnement. Aucun accès production n’a été tenté.
