# AI.1 — Plan et interface d’embedding

## Implémentation de fondation

- Interface : `app/embedding/provider.py` (`model_id`, `model_revision`, `dimension`, `embed_query`, `embed_documents`).
- Premier adaptateur : `app/embedding/multilingual_e5_small.py`, identifiant `intfloat/multilingual-e5-small`, dimension configurée par défaut à 384.
- E5 utilise le préfixe `query: ` pour les requêtes et `passage: ` pour les passages, normalise les vecteurs, limite le lot et valide le nombre/dimension en sortie.
- Chargement volontairement paresseux. `from_local_cache()` demande un révisionnement immuable et `local_files_only=True`; si le paquet ou le modèle n’est pas présent, il lève `EmbeddingProviderNotReady`. Aucun poids n’est téléchargé par le code.
- `app/embedding/batch.py` prépare les vecteurs en mémoire et retourne `chunk_id`, `model_id`, `model_revision`, dimension et embedding. Il ne persiste rien et ne marque pas les chunks indexés.

## Gate anti-indexation juridique

Le batch refuse un chunk sauf si `verification_status == "verified"`, `legal_status == "in_force"`, `ingestion_status == "chunked"`, et que les reviewers source et extraction sont nommés, avec `chunk_id` et `text_original` non vides. Il ne demande pas `retrieval_eligible`, car ce statut inclut déjà l’indexation et créerait une dépendance circulaire avant le calcul des embeddings. Ces propriétés doivent provenir d’un registre approuvé, pas de métadonnées arbitraires utilisateur. Dans les artefacts actuels, aucune segmentation approuvée ne satisfait ces gates; aucun embedding productif n’est autorisé.

## Versionnement reproductible

La clé de modèle doit inclure le commit immutable choisi par l’équipe (`model_id@model_revision`), dimension, backend/precision, tokenizer/config et version du pipeline texte/préfixes. Ne pas utiliser `main`, `latest` ou un alias mutable. Une nouvelle révision ou préparation texte produit une nouvelle génération de vecteurs; ne pas écraser silencieusement un index actif.

Pour chaque job, conserver : snapshot source approuvé, hash chunk texte, langue, modèle/révision, dimension, préfixe, stratégie de normalisation, lot, date, compte succès/échec et request/job ID. Les textes bruts ne doivent pas apparaître dans les logs.

## Batch proposé

1. Charger un snapshot immuable des seuls chunks éligibles.
2. Vérifier invariants, hashes, modèle et dimension avant calcul.
3. Encoder par batch borné (défaut 32) avec CPU au démarrage; ajuster seulement après mesure mémoire/latence.
4. Écrire vecteurs par lots idempotents dans une table/index de staging séparé/versionné; les retries utilisent clé chunk+hash+model revision.
5. Comparer comptes et dimensions; exécuter contrôles de retrieval; publier atomiquement le snapshot.
6. Garder version précédente pour rollback selon politique de rétention.

Le writer, stockage et publication atomique ne sont pas implémentés dans AI.1.

## Prérequis mémoire et modèle

La note d’audit du 25 novembre 2026 rapportait environ 7,66 Go libres et `torch` CPU; cette mesure est ponctuelle et ne prouve pas la mémoire disponible aujourd’hui. Aucun test de chargement ni téléchargement n’a été fait. Le poids en mémoire doit être mesuré avec le commit exact, runtime et précision prévus; réserver de la mémoire pour tokenisation, batch et processus. Garder la charge CPU explicite et commencer avec batch petit. L’adaptateur fourni ne choisit pas CUDA ni ne charge le modèle au démarrage du serveur.

`sentence-transformers` n’est pas ajouté à `requirements.txt` et aucun poids n’est inclus. Une dépendance/runtime d’embedding optionnel et verrouillé doit être approuvé avant staging; l’installation du modèle n’est pas cette phase.

## Vérifications nécessaires avant usage

- Confirmer modèle/licence, commit, support linguistique FR/HT et qualité sur des requêtes gold locales.
- Mesurer dimension réelle du commit et vérifier chaque sortie finie, dimensionnée et normalisée.
- Comparer au baseline lexical NestJS; ne pas activer dense/hybride si aucun gain fiable n’est observé.
- Ajouter ultérieurement tests avec encoder factice et test GPU/CPU dédié; le test de chargement doit exiger un cache local préexistant.
