# Feuille de route

1. **Audit et préservation** : conserver React/Vite, routes, stores, UI, authentification et tests en place; ne pas migrer de stack sans besoin concret.
2. **Parcours frontend** : relier la saisie d’analyse aux résultats structurés, prendre en charge les états de chargement, erreur, insuffisance et accès direct.
3. **Contrats et mocks** : garder les données dans `services/mocks.js`, les appels dans `services/api.js`, et documenter séparément les schémas frontend et AI.
4. **Validation juridique UI** : vérifier attribution des sources, distinction du texte officiel, incertitude, avertissement et absence de faux numéros authentiques.
5. **Intégration Backend** : convenir des schémas, erreurs, CORS, sécurité et adaptateur vers l’AI Engine avant le raccordement réel.
6. **Intégration AI et corpus** : livrer ingestion, retrieval, citation et abstention; aucun de ces services n’est créé durant la préparation frontend.
7. **Qualité** : tests ciblés des routes et états, puis build et parcours navigateur complet avant livraison.

Les changements de stack, le stockage serveur, les décisions de schéma entre équipes et le déploiement nécessitent une décision explicite avant réalisation.
