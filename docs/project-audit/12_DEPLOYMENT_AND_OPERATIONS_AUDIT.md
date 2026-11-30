# Déploiement et opérations

`frontend/vercel.json` existe et build local passe. Configuration exige URL Backend HTTPS en production et désactive mocks de production. Backend prend PORT/CORS et TLS DB par configuration; Swagger hors prod. AI Engine a un service token et `/healthz`. Aucun déploiement/URL cible n'a été vérifié; hébergeur Backend/AI non confirmé dans l'inventaire.

TLS effectif, réseau privé, DNS/egress, backups/restore, alertes, rotation secrets, rétention/suppression, monitoring, rollback et réponse incident non démontrés. Avant prod: config staging sans divulguer secrets, rôles minimaux, health/readiness, migration isolée, exercice restore, logs sans narratifs et alertes erreurs/latence/coûts.
