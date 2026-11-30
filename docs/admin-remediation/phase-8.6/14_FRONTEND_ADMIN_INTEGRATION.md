# Phase 8.6.5 ? Connexion de l?administration frontend

## R?sultat

Les pages admin qui disposent d?un endpoint Nest utilisent le client REST commun et le jeton Bearer de la session Supabase. Les ressources connect?es sont `users`, `corpora`, `legal-sources`, `metrics`, `activity` et `audit-logs`. Le d?tail utilisateur et les vues m?triques overview/analytics sont inclus. Le filtre utilisateurs transmet d?sormais `status` avec les valeurs accept?es `active`, `invited` et `suspended`. La vue d?audit affiche `resourceType` et `resourceId`, noms r?ellement renvoy?s par l?API. Le KPI `citationRate` est d?crit comme un taux d?analyses ayant une source li?e.

Aucun endpoint absent n?a ?t? simul? et aucune mutation d?administration non impl?ment?e n?a ?t? ajout?e. Les cl?s API fournisseur/backend manquantes ne sont pas requises pour cette connexion REST et n?ont pas ?t? consult?es ni modifi?es.

## Authentification et erreurs

`frontend/src/admin/core/resources.js` appelle l?API REST avec le jeton fourni par `frontend/src/services/auth.js`. La couche partag?e g?re l?expiration/renouvellement du jeton, les d?lais, l?annulation et les erreurs HTTP. Les pages utilisent les ?tats de chargement et d?erreur existants; elles ne substituent pas des donn?es de d?monstration en cas d??chec. Le backend reste responsable de RBAC, permissions et AAL2.

## Limites de preuve

Les tests frontend utilisent des r?ponses simul?es et v?rifient le comportement d?interface et les chemins. Les tests PostgreSQL E2E document?s c?t? backend valident s?par?ment les services et contr?les serveur. Aucun test de navigateur connect? ? un vrai projet Supabase/Nest n?a ?t? fait ici; `CONNECTED` dans le registre signifie que le frontend appelle une route impl?ment?e, pas que l?environnement de production est valid?.

Voir `15_FRONTEND_RESOURCE_STATUS.csv` pour les 28 ressources et `16_FRONTEND_TEST_RESULTS.md` pour les r?sultats de test.
