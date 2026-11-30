# AI.1 — Évaluation des prérequis PostgreSQL / pgvector

## État constaté

- Le backend utilise TypeORM/PostgreSQL. Les entités `LegalSource` et `LegalSourceChunk` et une recherche FTS `to_tsvector('french', ...)` avec index GIN existent.
- La migration FTS indique que pgvector sera considéré ultérieurement; aucune extension, colonne vectorielle ou index pgvector n’a été créé par cette phase.
- `ai-engine` n’a ni driver PostgreSQL/ORM ni configuration d’accès DB. La base reste propriété du backend.
- Les documents préparés ne sont pas éligibles; ne pas créer de vecteurs ou lancer une migration pour ce corpus actuellement.

## Vérifications préalables requises (sans connexion production)

Dans un environnement de développement isolé, vérifier : version PostgreSQL/Supabase, extension `vector` autorisée et version, permissions `CREATE EXTENSION`, version pgvector, dimension maximale, quotas disque/CPU/mémoire, connexion SSL/pooler, sauvegarde/restauration, migrations et mécanisme de rollback. Aucun de ces points n’est présumé à partir du dépôt.

Exécuter ces contrôles seulement sur une base jetable/dev autorisée; la phase AI.1 n’a interrogé aucune base et ne modifie aucune migration.

## Modèle de stockage à évaluer

Conserver le registre source et chunk comme références canoniques. Comparer deux options dans une migration future :

1. table `legal_source_embedding` append/versionnée : `chunk_id`, model ID/révision, dimension, hash texte, vecteur et timestamps. Bon cloisonnement des modèles/réindexations; jointure supplémentaire.
2. colonne/vector table versionnée dédiée par génération de modèle. Simple pour une génération homogène, mais peut multiplier tables/migrations.

Ne pas mélanger des dimensions ou révisions de modèle dans un index vectoriel unique. La dimension E5 384 est une configuration de l’adaptateur, à confirmer avec le modèle exact avant le schéma.

Le pipeline SQL/RPC doit joindre les chunks à leur source et appliquer avant classement : vérification, `inForce`, juridiction, `publishedAt`, `effectiveFrom`, `repealedAt`, corpus et date demandée. RLS/privileges doivent maintenir l’accès backend-only déjà employé pour les tables légales. NestJS garde la validation finale.

## Index et performance

- Mesurer d’abord exact scan et volume attendu; ne pas créer HNSW/IVFFlat sans benchmark.
- Choisir distance cosine avec vecteurs E5 normalisés, ou démontrer la mesure choisie; l’opérateur et l’index doivent correspondre.
- Vérifier stabilité des filtres de statut/juridiction sous ANN; sur-échantillonner si filtres + index approx perdent le rappel.
- Évaluer FTS français et dense séparément, puis RRF; planifier index GIN/ANN et coût d’écriture.
- Concevoir la migration additive/down, extension préexistante, index concurrent si nécessaire, fenêtre de locks, backfill par lots, contrôle de complétude et rollback.

## Décision AI.1

**Pas de migration et pas de connexion DB dans cette phase.** Le propriétaire de la persistance, le support pgvector de l’instance cible, le modèle exact, la taille d’index et les gates de corpus restent non confirmés. Un prochain lot DB doit fournir une base de développement isolée et un corpus explicitement approuvé.
