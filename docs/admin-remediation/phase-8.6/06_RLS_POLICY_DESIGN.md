# Phase 8.6.3 — Conception RLS et contrôle des accès

Date : 28 novembre 2026. Audit du dépôt et vérification PostgreSQL locale isolée lorsque l'exécution des tests aboutit. Aucun accès distant ni secret d'environnement n'est utilisé.

## Décision d'architecture

Le chemin de données constaté est le suivant : React s'authentifie via Supabase Auth; les appels protégés arrivent à NestJS; `AuthService.validateToken` vérifie le token auprès de Supabase (`getUser` et `getClaims`, avec `sub` concordant); `AuthGuard` construit le principal; les guards NestJS contrôlent rôles, permissions et, sur les routes annotées, AAL2; TypeORM se connecte à PostgreSQL avec `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`.

La DataSource ne transmet pas de claims JWT PostgreSQL (`request.jwt.claims`, `auth.uid()` ou contexte équivalent). Les entités `roles` et `user-role` ne sont pas consultées par les guards comme source d'autorité. Les rôles et permissions d'administration sont issus des claims vérifiés de `app_metadata`; `user_metadata` n'est pas une source fiable. Aucun client frontend n'utilise directement Supabase Data API pour les tables examinées dans le code observé. La décision est donc une architecture backend uniquement : les rôles `PUBLIC`, `anon` et `authenticated` n'ont ni privilèges de table ni policy; NestJS est l'unique point d'accès applicatif. Aucune policy par utilisateur ou administrateur ne serait fiable sans identité PostgreSQL vérifiée et transmise à chaque transaction.

Le rôle qui exécute les migrations possède implicitement les tables qu'il crée. Si le rôle runtime TypeORM est différent et n'est ni propriétaire ni doté de grants dédiés, les lectures/écritures backend échoueront; les migrations inspectées n'accordent pas explicitement les droits à un rôle applicatif distinct. Ce point reste **NON VÉRIFIÉ** tant que le nom/attributs du rôle runtime ne sont pas contrôlés dans l'environnement de déploiement. Ne pas compenser par des grants larges ou un compte privilégié sans décision opérationnelle explicite.

`backend/src/database/data-source.ts` révèle uniquement le nom de variable du rôle (`DB_USER`), pas sa valeur effective. Les commentaires des migrations historiques déclarent un compte backend `postgres` avec `BYPASSRLS`; ceci n'est pas une preuve de la configuration actuellement déployée. Le rôle effectif, `rolsuper`, `rolbypassrls`, la propriété des tables et les grants en base déployée sont **NON VÉRIFIÉS**. La base temporaire est créée avec `postgres`; les résultats de son introspection ne caractérisent que ce test. Si le backend réel est propriétaire ou possède `BYPASSRLS`, RLS ne le protège pas : l'authentification, les guards, les permissions, les contrôles d'accès aux ressources et les requêtes paramétrées restent obligatoires côté NestJS. Prévoir à terme un rôle applicatif dédié sans `BYPASSRLS` et sans propriété des tables, après validation du modèle de privilèges et des besoins de migration.

## Politique par table

Toutes les 11 tables sont des données internes au backend. RLS est activée; les privilèges de table sont révoqués à `PUBLIC`, `anon` et `authenticated`; aucune policy n'est créée. Pour ces rôles, SELECT/INSERT/UPDATE/DELETE sont refusés au niveau des privilèges, avant même l'évaluation RLS. Les lectures/écritures autorisées sont celles effectuées depuis le backend après ses contrôles d'accès et avec les grants du rôle DB effectif.

| Table | Usage et autorisation métier | SELECT / INSERT / UPDATE / DELETE | Rôles directs Supabase | Chemin backend / contrôle de ressource |
|---|---|---|---|---|
| `user` | Comptes et données personnelles; administrateur autorisé pour les lectures admin | Backend selon endpoint; table protégée aux clients | Aucun privilège, aucune policy | Guards admin, permission `users:read`, AAL2 sur données personnelles; projection limitée et actorId tiré du principal |
| `user-role` | Association de rôles locale; non utilisée comme source des guards observés | Aucun accès direct; mutations à implémenter seulement par flux privilégié contrôlé | Aucun | Pas de route de gestion constatée; ne pas confondre avec claims Supabase `app_metadata` |
| `roles` | Référentiel local de rôles | Aucun accès direct | Aucun | Pas une source d'autorisation observée; aucun endpoint de mutation constaté |
| `legal_case` | Récit juridique sensible appartenant à un utilisateur | Backend selon le propriétaire authentifié; opérations selon services | Aucun | `LegalCaseService` et repository filtrent par `user-id`; guards auth; contrôle IDOR au niveau requête |
| `legal_case_revision` | Historique de dossier, héritant de son propriétaire via `legal-case-id` | Backend uniquement et sous le propriétaire du dossier | Aucun | Autorisation doit remonter au dossier parent; cascade FK ne constitue pas une autorisation |
| `legal_analysis` | Analyse liée au propriétaire et au dossier | Backend uniquement sous le propriétaire | Aucun | FK composite garantit cohérence propriétaire/dossier; contrôles du service restent requis |
| `legal_action_step` | Étapes d'une analyse | Backend uniquement sous le propriétaire de l'analyse/dossier | Aucun | Autorisation par relation vers l'analyse; aucune policy utilisateur DB |
| `legal_source` | Corpus juridique géré côté backend/admin | Pas d'accès direct; administration via route admin en lecture | Aucun | `GET /admin/legal-sources`: AuthGuard, rôle autorisé, `legal:read`; journal d'audit |
| `legal_source_chunk` | Contenu découpé pour recherche/récupération backend | Pas d'accès direct | Aucun | Accès par services de sources; aucune exposition directe des récits ou données DB par Data API |
| `admin_audit_log` | Journal append-only des consultations admin dans le service actuel | INSERT par service backend; SELECT réservé aux contrôles opérationnels à définir; UPDATE/DELETE refusés par défaut hors maintenance contrôlée | Aucun | `AdminService.recordRead` utilise l'acteur du principal vérifié. Les quatre routes admin écrivent une entrée; aucun endpoint de lecture du journal observé |
| `migrations` | Historique TypeORM | CLI de migration seulement | Aucun | Rôle de migration contrôlé hors chemin client; état déployé non inspecté |

Pour les tables utilisateur, A/B ne s'applique pas au client direct : A et B sont tous deux refusés avant accès à une ligne. Les scénarios d'accès propriétaire et d'IDOR doivent être validés sur les services NestJS et leurs guards; RLS ne filtre pas individuellement ces requêtes quand le rôle backend la contourne.

## PostgreSQL et objets privilégiés

L'inspection des huit migrations présentes et de celles ajoutées depuis ne relève aucun `CREATE POLICY`, `CREATE FUNCTION`, `SECURITY DEFINER`, trigger applicatif ou vue PostgreSQL. L'exception est l'usage des fonctions natives PostgreSQL (UUID, recherche plein texte) et les objets internes générés par les extensions. Aucun grant EXECUTE personnalisé ni fonction exposée n'est défini par ces migrations. Les clés étrangères, contraintes et cascades assurent l'intégrité référentielle, pas l'autorisation.

La migration 8.6.3 réactive explicitement RLS (opération idempotente) et révoque les privilèges de table des trois rôles clients sur toutes les tables protégées. Le rollback automatique échoue volontairement avec une erreur claire : lever ces contrôles demanderait une migration corrective révisée, jamais une désactivation RLS implicite.

## Références de code

- Authentification : `backend/src/modules/auth/auth.service.ts`, `backend/src/common/guard/auth.guard.ts`.
- RBAC : `backend/src/common/guard/roles.guard.ts`, `backend/src/common/guard/permissions.guard.ts`, `backend/src/modules/admin/admin.controller.ts`.
- Connexion : `backend/src/database/data-source.ts`, `backend/src/database/postgres-tls.ts`.
- Ressources : services et repositories dans `backend/src/modules/legal-case`, `backend/src/modules/legal-analysis`, `backend/src/modules/legal-source`.
- Journal admin : `backend/src/modules/admin/admin.service.ts`.
- Migration ajoutée : `backend/src/migrations/1794878000000-EnforceBackendOnlyDataAccess.ts`.
