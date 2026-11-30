# Embeddings

Aucun adaptateur d'embedding n'est branché au pipeline, aucun modèle n'a été chargé et aucun poids n'a été téléchargé. Le choix reste ouvert conformément au protocole: comparer BGE-M3 et Qwen3-Embedding-0.6B uniquement sur des questions validées juridiquement et un matériel mesuré.

Le contrôle ponctuel donne `torch 2.15.0+cpu`, sans CUDA/GPU, 16,8 Go de RAM dont 7,66 Go disponibles, et 134,6 Go libres sur C:. Le calcul disponible est donc CPU seulement; les mesures peuvent changer et ne garantissent pas qu'un modèle donné tient en mémoire. Docker n'est pas démarré. Aucun coût ni dimension n'est supposé. Aucun modèle n'a été chargé ou téléchargé, car aucune question d'évaluation n'est validée. Avant un essai contrôlé, vérifier l'empreinte mémoire CPU du modèle local, version exacte, dimension produite et latence; épingler et enregistrer ces métadonnées avec chaque embedding.
