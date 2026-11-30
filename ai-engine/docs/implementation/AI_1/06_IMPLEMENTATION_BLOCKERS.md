# AI.1 — Blocages et décisions requises

## Bloquants avant indexation productive

1. **Sources** — authentifier la publication et version de chaque instrument; déterminer statut et dates applicables; terminer OCR/transcription et validation visuelle; approuver segmentation et reviewer. Les artefacts actuels sont inéligibles.
2. **Corpus gold** — faire relire des requêtes FR/HT, passages pertinents et réponses/critères par des personnes compétentes. Aujourd’hui : 15 candidats, 0 validé.
3. **Contrat analyse** — choisir les champs structurés métier de qualifications/scénarios. `unknown[]` est conservé au niveau NestJS; AI.1 ne peut pas garantir le sens de ces objets.
4. **Modèle embedding** — approuver commit immutable, licence, runtime et mesure FR/HT; mesurer mémoire disponible le jour de l’essai. Aucun modèle n’a été chargé ni téléchargé.
5. **Base de données** — fournir environnement dev/jetable, confirmer extension/permissions pgvector et décider table/version, owner persistance, migrations et rollback. Production non sollicitée.
6. **Retrieval/génération** — déterminer où tourne retrieval hybride, choisir fournisseur LLM seulement après données et évaluation, fixer abstention et budgets latence/coût.
7. **Environnement reproductible** — compléter/structurer les dépendances verrouillées. Le virtualenv existe mais ne possède pas FastAPI/Pydantic/httpx; `requirements.txt` ne déclare pas `httpx` utilisé par la suite de tests.

## Risques à conserver comme garde-fous

- Aucun chunk non explicitement vérifié, en vigueur et éligible ne peut passer le batch E5.
- Le batch d’embedding AI.1 est en mémoire seulement; il ne persiste ni n’active un index.
- Le chargement E5 est local-only et exige un commit immuable; l’absence du paquet/cache doit échouer clairement.
- Les trois routes IA répondent 503 jusqu’à ce que chaque use-case et dépendance soit réellement raccordé.
- NestJS conserve auth/permissions, puis recharge chaque citation et valide source, juridiction, statut et dates. Ne pas accepter les métadonnées juridiques envoyées par le modèle.
- Pas de migration, production, frontend, déploiement, OCR automatique ni réponse juridique générée dans AI.1.

## Décisions requises pour le lot suivant

- Quel instrument vérifié constitue le corpus pilote?
- Qui approuve textes, statuts, traductions et cas gold FR/HT?
- Le retrieval hybride est-il exécuté par NestJS/PostgreSQL ou dans le service AI Engine avec accès backend strictement contrôlé?
- Quelle instance de développement permet la validation pgvector et migrations réversibles?
- Quel fournisseur et quelle forme de sortie d’analyse sont compatibles produit/sécurité?

Ces décisions peuvent être tranchées après l’achèvement documentaire de AI.1; elles n’empêchent pas les interfaces techniques de cette phase.
