# Rapport de vérification PostgreSQL en lecture seule

Date : 2026-11-29

## Méthode et portée

Vérification exécutée avec `backend/scripts/verify-postgres-readonly.mjs` via le `DataSource` TypeORM compilé. La session a démarré avec `BEGIN READ ONLY`; PostgreSQL a confirmé `transaction_read_only=on`. Toutes les inspections sont des `SELECT` ou `SHOW`, puis la transaction s'est terminée par `ROLLBACK`. Aucune migration, création d'extension, écriture ou modification de schéma n'a été exécutée.

## Certificat et TLS

- `DB_SSL_CA_PATH` est configurée; le fichier existe, est lisible et contient un certificat PEM.
- `postgresConnectionOptions` et le `DataSource` TypeORM contiennent le certificat chargé depuis ce fichier.
- `rejectUnauthorized` vaut strictement `true` dans les deux configurations.
- Le contrôle de connexion TLS strict a réussi; `SELF_SIGNED_CERT_IN_CHAIN` ne persiste pas après chargement du CA.
- `backend/.env` ne définit pas `NODE_TLS_REJECT_UNAUTHORIZED=0`. La commande de vérification a été exécutée avec cette variable absente. L'environnement parent de l'outil l'avait auparavant définie à `0`; elle a été retirée uniquement pour ce processus de vérification. Vérifier également le shell qui lance normalement NestJS et supprimer cette surcharge de son environnement.
- Aucune interception proxy n'est indiquée par le handshake réussi. La chaîne n'a pas nécessité de mode de contournement.

## Connexion PostgreSQL

| Élément | Résultat |
|---|---|
| Version | PostgreSQL 17.12, 64-bit, aarch64 Linux |
| Base courante | `postgres` |
| Rôle connecté | `postgres` |
| Mode de session | Lecture seule confirmé côté serveur |

Aucune chaîne de connexion, aucun nom d'hôte, mot de passe ou jeton n'est consigné dans ce rapport.

## pgvector

- Extension `vector` disponible dans `pg_available_extensions` : **oui**.
- Extension installée dans cette base (`pg_extension`) : **non**.
- Dimension/index pgvector : non applicable tant que l'extension n'est pas installée.
- Aucune commande `CREATE EXTENSION` n'a été lancée.

## Privilèges observés

Le rôle connecté est `postgres`. Il n'est pas déclaré superutilisateur, mais dispose de privilèges étendus : `CREATEDB`, `CREATEROLE`, réplication, `BYPASSRLS`, création de base, `TEMP` et `CREATE` dans `public`; `CONNECT` et `USAGE` dans `public` sont autorisés.

Le schéma `public` contient actuellement **0 table**. Les vérifications de privilèges de lecture/écriture sur les tables publiques retournent donc `false` faute de tables à inspecter; elles ne démontrent pas qu'un futur rôle applicatif aura ou n'aura pas ces droits. Le rôle utilisé par `DATABASE_URL` n'est pas un rôle applicatif à privilèges minimaux et contournerait la RLS s'il était utilisé sur des tables protégées. Créer un rôle distinct et valider ses grants relève d'une migration/administration future, non exécutée ici.

## Historique des migrations

- La table TypeORM attendue dans le schéma courant (`public.migrations`) est absente.
- Aucun enregistrement de migration TypeORM n'est donc consultable; les migrations de l'application ne semblent pas avoir été appliquées à ce schéma.
- Une table nommée `migrations` existe dans le schéma Supabase `storage`; elle n'est pas la table TypeORM de l'application et n'a pas été utilisée comme historique de celle-ci.

## Inconnues restantes

- État d'application des migrations TypeORM : aucune table `public.migrations` ne permet de le confirmer; le schéma public est vide.
- Grants effectifs sur les tables applicatives : aucune table publique n'existe encore.
- Installation et version pgvector : disponible mais non installée; aucune dimension vectorielle ni index n'existe.
- Rôle applicatif restreint : non présent/utilisé par la chaîne de connexion vérifiée; seul le rôle `postgres` a été inspecté.
