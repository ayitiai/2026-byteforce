# Exigences de déploiement

- Garder FastAPI sur un réseau privé; NestJS seul l'appelle. Ne pas publier le port, PostgreSQL, ni le token dans le navigateur.
- Secret `AI_ENGINE_SERVICE_TOKEN` long, injecté par le gestionnaire de secrets; token identique côté Nest uniquement. TLS au segment déployé si le réseau privé ne fournit pas une protection équivalente; aucun log de prompt/texte juridique/token.
- Ajouter TLS, limites de corps/pages, quotas, health/liveness et délais adaptés avant staging. La route `/healthz` n'indique que la vie du processus; les routes métier sont actuellement 503.
- PostgreSQL de développement isolé requis pour migrations; pgvector à valider et migration additive/réversible avant usage. Aucun serveur DB local n'était disponible pour ce lot.
- Les artefacts d'extraction peuvent contenir des données juridiques sensibles; stockage à accès restreint, rétention et chiffrement à définir avant traitement de dossiers utilisateur. L'ingestion actuelle ne prend que des PDF documentaires locaux et n'accepte aucune pièce via l'API.
- Aucun déploiement staging, modèle externe ou migration de base n'a été effectué.
