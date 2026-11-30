# Phase 8.4 — Preuves de tests frontend

Date : 28 novembre 2026  
Projet : `frontend`

## Scénarios couverts par les tests existants

- Client d’administration : Bearer Supabase, paramètres serveur, session absente, réponses 401/403/404, validation serveur, erreur réseau, multipart et méthodes POST/PATCH/DELETE.
- Pages : liste utilisateurs, recherche serveur, pagination serveur, détail utilisateur, corpus, sources juridiques et erreur 404 du dashboard.
- Mutations et React Query : erreurs d’action, succès après réponse API et invalidation de la collection après succès.
- Formulaires : courriel d’invitation invalide et contraintes de paramètres d’entraînement/déploiement.
- Le client n’importe plus les mocks d’administration; les tests de mutation retournent des 404 explicites lorsque la route n’existe pas.

## Exécution

Résultats observés dans l’environnement local :

- `npm.cmd test` : **réussi**, 37 fichiers de test et 220 tests.
- `npm.cmd run build` : **réussi**, Vite a généré le build de production.
- Tests contre backend de test : non exécutés; aucun backend de test n’est configuré.

Une exécution initiale a révélé quatre traductions haïtiennes manquantes dans les textes d’administration; elles ont été ajoutées. La suite complète a ensuite réussi. Le test de liste utilisateur vérifie aussi que le filtre `status`, annoncé indisponible par l’inventaire, n’est pas envoyé par l’interface.

Les tests Vitest utilisent des réponses `fetch` simulées, identifiées par leurs tests unitaires. Ils ne prouvent pas la disponibilité du service distant. Les seules routes considérées disponibles sont celles de l’inventaire backend de phase 8.

