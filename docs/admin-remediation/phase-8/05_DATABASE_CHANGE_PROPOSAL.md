# Proposition de changements de données

## Conclusion à cette phase

**Nouvelles structures SQL justifiées maintenant : 0.** Aucun parcours admin réellement branché ni besoin métier validé ne prouve qu'une table supplémentaire est nécessaire. Ne pas créer une table pour chaque page ou collection.

Les 9 entités/tables actuelles couvrent les domaines persistés identifiés : utilisateur/rôle/liaison, dossiers/révisions, sources/chunks, analyses/étapes. `metrics`, activité et santé peuvent être des projections calculées; sessions sont gérées par Supabase; registry IA, jobs, abonnements ou observabilité peuvent appartenir à des systèmes externes. La source de vérité doit être fixée avant modélisation.

## Zones à décider avant migration

| Besoin candidat | Décision préalable | Table nouvelle justifiée ? |
|---|---|---|
| Journal d'audit des mutations admin | Définir source, intégrité, rétention, données minimales, export/suppression et exigences de preuve; vérifier si fournisseur observability couvre déjà | **Pas encore**; candidat éventuel si aucun journal durable existant ne satisfait exigences |
| Paramètres plateforme | Distinguer configuration secrète/de déploiement, préférences non sensibles et paramètres versionnés; secrets restent dans gestionnaire dédié | Non établi |
| Documents/jobs RAG | Les artifacts locaux et ingestion script n'établissent pas besoin de DB admin; définir lifecycle, idempotence, retry, traces et stockage objet | Non établi |
| Abonnements | Identifier fournisseur billing et données répliquées nécessaires | Non établi; privilégier intégration externe |
| Conversations/feedback | Décider rétention, consentement, anonymisation, suppression et accès opérationnel | Non établi; ne pas persister par simple besoin de dashboard |
| Models/deployments/evaluations | Identifier registry/orchestrateur externe ou propriété de l'application | Non établi |

## Structures existantes à réutiliser

- `user`, `roles`, `user-role` pour identité/profils historiques; attention, AuthGuard actuel lit les claims `app_metadata`, pas les tables SQL. Choisir une source RBAC cohérente.
- `legal_source`, `legal_source_chunk`, y compris metadata vérification et FTS pour catalogue/recherche; pas de table `corpus`/`legal_review` distincte aujourd'hui.
- `legal_case`, revisions, analyses/actions pour données métier; l'UI actuelle n'a pas de route admin dédiée à dossiers.

## Migrations existantes et risques

7 fichiers TypeORM avec `up/down`; le `down` initial drop des tables; RLS down accorde `ALL` à `anon/authenticated` et désactive RLS. Pas de policy SQL détectée. DataSource `synchronize:false`. Aucune migration exécutée ni état PostgreSQL consulté. Toute proposition future doit ajouter migration additive/versionnée, index/FK/checks justifiés, backfill réversible ou documenté, et test sur base jetable. Aucune action base n'a été faite dans cette phase.
