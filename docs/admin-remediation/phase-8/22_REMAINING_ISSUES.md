# Phase 8.5 — Problèmes restant à traiter

## P0 — avant toute validation opérationnelle

1. **Créer ou confirmer une base locale jetable dédiée** `*_test`, définir uniquement `TEST_DATABASE_URL` selon `backend/test/e2e-env-setup.ts`, appliquer les migrations sur cette base, puis exécuter les E2E backend. Ne jamais utiliser `.env` ou une base distante pour cette campagne.
2. **Vérifier l’application des migrations** dans les environnements concernés avec un accès en lecture autorisé; rapporter séparément test, staging et production. Aujourd’hui : 8 fichiers présents, 0 application vérifiée.
3. **Confirmer le compte PostgreSQL runtime et ses droits.** Vérifier `BYPASSRLS`, grants, policies et capacité d’insertion dans `admin_audit_log`. Aucun privilège effectif n’est connu. Ajouter et tester le modèle RLS/policies approprié avant de revendiquer l’isolation.
4. **Valider Supabase sur un projet de test :** token absent/invalide/expiré, user standard, rôle admin, permission manquante, MFA non vérifiée et AAL2. Confirmer également révocation/invalidation des claims `app_metadata`.
5. **Ajouter un E2E admin réel** qui traverse React → Nest → Supabase/Auth → PostgreSQL sur l’environnement isolé et vérifie les quatre lectures admin, la pagination et les codes 401/403/404. Les tests UI actuels interceptent `fetch` et sont mockés.
6. **Aligner la politique AAL2** : la matrice prévoit plusieurs GET sans MFA, mais le `MfaGuard` global l’exige pour tous les GET admin. Valider la politique, puis synchroniser contrat, guards et tests.

## P1 — cohérence et couverture fonctionnelle

7. **Raccorder les endpoints manquants seulement après validation du périmètre produit.** 47 formes API sont nécessaires après exclusion documentée des deux actions sessions fournisseur; quatre routes admin Nest existent, donnant 8,51 % de raccordement statique. Métriques/dashboard, activité, documents/upload, RAG, reviews, paramètres, audit lecture, monitoring et autres collections sont bloqués.
8. **Filtre `status` utilisateur :** backend et DTO sont maintenant alignés et testés unitairement (`active`, `invited`, `suspended`; autres valeurs rejetées); la page frontend ne propose toujours pas ce filtre et la base n’a pas validé la migration. Voir `docs/admin-remediation/phase-8.6/10_BACKEND_RESOURCE_IMPLEMENTATION.md`.
9. **Décider une source de rôles unique.** Les guards utilisent les claims signés `app_metadata`; les tables `roles`/`user-role` restent séparées et non lues par l’autorisation Nest.
10. **Traiter les contrôles RLS dans des tests PostgreSQL réels** : lecture/écriture autorisées, rôles sans accès, utilisateur d’un autre propriétaire et comportement admin. La présence de `ENABLE ROW LEVEL SECURITY` ne suffit pas.

## P2 — qualité de livraison

11. Réparer le harnais E2E admin : fournir une session Supabase de test ou un provider auth isolé qui laisse le client atteindre l’intercepteur, sans relâcher les contrôles de production. Mettre à jour les assertions d’invitation retirée et le sélecteur PDF non unique. Dernière exécution : 47/64 passent, 12 échouent, 5 sont ignorés.
12. Corriger les six avertissements lint frontend et les douze avertissements lint backend.
13. Compléter les preuves de déploiement : HTTPS/TLS, CORS effectif, DNS/réseau AI privé, secrets du gestionnaire, sauvegarde/restauration et analyse de dépendances. Aucune de ces propriétés n’a été validée sur un environnement hébergé.

## Risques hérités hors intégration admin

Les audits initiaux signalent toujours des routes d’analyse/réponse AI en 503, un intake heuristique, absence d’OCR/embeddings/RAG vérifiés, corpus non démontré éligible, conversations locales et upload multipart sans route backend confirmée. Ces sujets ne sont pas couverts par les quatre endpoints admin et restent ouverts.

