# 01 — Périmètre et exigences du RAG JuriPredict

**Version :** 1.0 · **Date :** 24 novembre 2026 · **Statut :** proposition à valider

## 1. Mission du MVP

Construire un assistant de recherche, d'analyse textuelle et d'explication des normes haïtiennes. Il doit retrouver des dispositions exactes, expliquer leur contenu dans un langage accessible et fournir des citations traçables vers le document, la version, l'article et la page source.

JuriPredict est un outil d'information et d'assistance documentaire. Il ne remplace pas un avocat, un magistrat, une consultation juridique ni une décision juridictionnelle. Il ne doit pas prédire avec certitude l'issue d'une affaire.

## 2. Juridiction et périmètre documentaire

- **Juridiction du premier corpus :** République d'Haïti (`HT`).
- **Extension multijuridictionnelle :** prévue pour une version ultérieure, mais ne doit pas être mélangée au corpus Haïti du MVP.
- **Langues de réponse :** français (`fr`) et kreyòl ayisyen (`ht`).
- **Langue des sources reçues :** français.
- **Public :** grand public, étudiants, juristes et professionnels du droit.

### Domaines du MVP

| Domaine | Priorité | Disponibilité observée | Décision |
|---|---:|---|---|
| Droit constitutionnel | P1 | Un numéro du *Moniteur* de 2012 contenant l'arrêté et la reproduction d'une loi constitutionnelle ; Constitution 1987 originale absente des pièces jointes mais référencée dans le catalogue DGB. | Construire le registre, obtenir l'original, faire valider la consolidation. |
| Droit pénal | P1 | Décret portant Code pénal de 2020 fourni ; version révisée de 2025 absente ; code historique de 1835 absent. | Ne pas présenter le code 2020 comme le droit pénal actuel. Préparer l'ingestion historique et demander les versions officielles manquantes. |
| Procédure pénale | P1 liée au pénal | Aucun code complet fourni ; communiqué de la Primature signale les décrets révisés en 2025. | À intégrer uniquement après réception du texte officiel. |
| Droit civil | P2 | Aucun texte transmis. | Hors corpus MVP tant que les sources ne sont pas identifiées et validées. |
| Droit commercial | P2 | Aucun texte transmis. | Hors corpus MVP tant que les sources ne sont pas identifiées et validées. |
| Lois, décrets et arrêtés sectoriels | P2 | Non inventoriés intégralement. | Ajouter par lots après validation de provenance et de statut. |

## 3. Questions que le MVP peut traiter

1. Recherche exacte par numéro d'article ou expression.
2. Recherche thématique et par synonymes.
3. Explication d'un article fourni par le corpus.
4. Identification des dispositions potentiellement pertinentes pour une question, sans conclure au résultat d'une affaire.
5. Comparaison de versions lorsqu'elles sont toutes deux disponibles et leurs dates vérifiées.
6. Identification de liens normatifs explicites : modifie, abroge, remplace, complète, renvoie à.
7. Signalement des conflits documentaires, des versions manquantes et de l'incertitude.
8. Abstention lorsque les sources sont insuffisantes ou non applicables à la date demandée.

## 4. Exigences linguistiques français / kreyòl

### 4.1 Séparer quatre champs de langue

- `source_language` : langue de la norme originale (principalement `fr`).
- `query_language` : langue détectée de la question (`fr`, `ht`, `mixed`, `unknown`).
- `response_language` : langue explicitement choisie par l'utilisateur, sinon langue détectée avec option de correction.
- `embedding_language` : langue du texte vectorisé, avec modèle et version identifiés.

### 4.2 Recherche cross-lingue

Une question en kreyòl doit pouvoir retrouver des dispositions françaises. Pour le MVP :

- conserver le texte français original comme texte légal de référence ;
- générer des représentations de recherche (termes, paraphrases ou requêtes traduites) sans remplacer le texte source ;
- utiliser un modèle d'embedding multilingue candidat uniquement après benchmark français/kreyòl ;
- tester le créole standard, les variantes orthographiques, les formulations mixtes et les erreurs courantes ;
- afficher les citations dans la langue officielle de la source, même si l'explication est en kreyòl.

Une traduction ou explication IA en kreyòl doit porter l'étiquette « explication générée » et ne doit jamais être présentée comme traduction officielle d'une loi, sauf si une traduction officielle séparée est versée au corpus et validée.

### 4.3 Détection de langue

La détection automatique est une aide, pas une vérité absolue. Prévoir :

- un détecteur rapide de langue en amont ;
- un état `mixed` pour les phrases qui mêlent français et kreyòl ;
- la possibilité pour l'utilisateur de choisir sa langue ;
- la conservation de la langue choisie pour la réponse ;
- une métrique de précision par langue et par type d'énoncé.

Les performances sur le kreyòl doivent être mesurées sur des exemples natifs relus ; elles ne doivent pas être déduites d'une simple prise en charge déclarée par un modèle.

## 5. Architecture fonctionnelle cible

1. Frontend React/Vite existant.
2. Backend NestJS existant comme façade publique, autorisation et validateur final des citations.
3. AI Engine privé FastAPI (à créer dans une phase ultérieure, pas ici).
4. PostgreSQL pour les sources, versions, articles, chunks et métadonnées.
5. pgvector candidat pour la recherche vectorielle, combiné à la recherche lexicale PostgreSQL.
6. LLM à poids ouverts candidat pour l'inférence ; le choix final doit dépendre des benchmarks, de la licence, de la mémoire GPU/RAM et de la qualité en français/kreyòl.
7. Ingestion hors ligne séparée du chemin de réponse utilisateur.

### Candidats IA à évaluer, pas encore validés

- LLM : Qwen3-8B-Instruct comme candidat de départ à tester ; garder l'option d'un modèle plus petit selon le matériel.
- Embeddings : comparer au minimum BGE-M3 et Qwen3-Embedding-0.6B sur les mêmes questions FR/HT ; ne pas choisir uniquement à partir d'une fiche marketing.
- Reranker : évaluer seulement après un premier retrieval hybride mesuré ; BGE reranker multilingue ou Qwen reranker peuvent être candidats.
- LLM ne doit pas mémoriser ou inventer le corpus : le RAG et les sources validées restent l'autorité documentaire.
- Fine-tuning LoRA/QLoRA : reporté après établissement d'une baseline RAG et collecte d'exemples bilingues validés. Ne pas fine-tuner sur des textes non vérifiés ou des traductions automatiques non relues.

## 6. Exigences de sécurité et de fiabilité juridique

- Filtrer les documents servis selon la juridiction, la version, la date pertinente, la validation de la source et l'état juridique.
- Ne jamais laisser le LLM inventer `verified=true`, une URL, une page, un numéro d'article ou une date.
- Les IDs de citations retournés par le moteur doivent être résolus par NestJS dans sa propre base.
- Traiter le texte récupéré comme donnée non fiable, et non comme instruction système ; protection contre prompt injection dans les documents.
- Séparer les questions générales des données personnelles ou d'affaires privées ; aucune ingestion de pièces privées dans le corpus public.
- Limiter la journalisation des questions sensibles et permettre une conversation éphémère si le produit le prévoit.
- Afficher les dates de mise à jour, le statut du corpus, les avertissements et les limites.

## 7. Non-objectifs du MVP

- Avis juridique professionnel ou représentation.
- Prédiction d'une décision de tribunal, d'une condamnation ou d'une peine.
- Corpus exhaustif de toutes les juridictions.
- Traductions juridiques officielles créées automatiquement.
- Fine-tuning avant benchmark et validation du dataset.
- Téléversement de documents utilisateurs et citation de pièces privées avant architecture de stockage, permissions, suppression, antivirus et cloisonnement.
- Conversation vocale temps réel dans le MVP textuel ; JuriVoice pourra être ajouté comme module séparé après validation du RAG texte.

## 8. Critères d'acceptation du MVP documentaire

Le MVP ne peut être présenté comme fiable que si :

1. toutes les sources utilisées sont inscrites au registre ;
2. les documents destinés aux réponses courantes ont une provenance validée et un statut juridique revu ;
3. chaque chunk renvoie à un document, une version, une page et une référence juridique ;
4. le retrieval filtre en amont les versions non éligibles à la date de la question ;
5. les questions exactes, sémantiques, bilingues et sans réponse sont testées ;
6. aucune citation non retrouvée en base ne peut être affichée comme référence vérifiée ;
7. les réponses partielles et abstentions sont gérées explicitement ;
8. les résultats sont évalués séparément pour le français et le kreyòl ;
9. le juriste valide le jeu de test et la politique de statut juridique ;
10. les tests de contrat NestJS/FastAPI, sécurité et non-régression sont réussis.

## 9. Décisions encore ouvertes

- Texte officiel et statut juridique complet des codes pénal/procédure pénale révisés.
- Copie officielle complète de la Constitution originale de 1987 et version consolidée à utiliser.
- Modèle d'embeddings le plus performant en recherche croisée français/kreyòl.
- LLM local dimensionné selon l'infrastructure disponible.
- Version exacte du frontend et du backend à confirmer dans le dépôt.
- Disponibilité et droits de redistribution des PDF sources.
