# Guide d’intégration

## Responsabilités

- Frontend : vues, validation d’entrée, états UI, navigation et consommation des contrats frontend documentés dans `API_CONTRACT.md`.
- Backend : API publique versionnée, authentification/autorisation, CORS, secrets, validation et adaptation entre les contrats frontend et les services internes.
- AI Engine : endpoint interne `POST /api/v1/answers`, récupération documentaire, génération prudente et validation des citations.

## Branchement progressif

1. Publier un schéma partagé/OpenAPI pour `/analyze`, `/search`, `/articles/{id}` et `/explain`, y compris erreurs et limites.
2. Implémenter ces routes côté Backend et un adaptateur Backend vers l’AI Engine. Les différences de payload doivent être explicites et versionnées.
3. Tester contre des documents et citations vérifiés en environnement de développement.
4. Configurer `VITE_API_BASE_URL` et désactiver `VITE_USE_MOCKS` seulement après validation des contrats. Les clés privées restent côté serveur; aucune clé LLM dans `VITE_*`.
5. Faire évoluer l’authentification et la persistance après décision d’équipe; le mode mock reste sans dépendance à ces services.

Le chat `/api/v1/answers` demeure un contrat distinct du résultat structuré `/api/v1/analyze`. L’adaptateur Backend, et non une modification implicite du frontend, traduit les schémas validés.
