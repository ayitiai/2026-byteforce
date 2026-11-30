# Synthèse exécutive — audit JuriPredict AI

**Date : 28 novembre 2026.** Audit statique local et tests locaux uniquement. Aucun service externe, aucune base, aucun déploiement, OCR ou fournisseur LLM n'a été interrogé.

## Verdict

**A. Fondations techniques préparées.** Les trois applications et plusieurs garde-fous existent; les builds locaux passent et les tests locaux passent. Les routes principales du AI Engine renvoient explicitement 503; embeddings et génération LLM ne sont pas câblés. L'application juridique de bout en bout n'est pas opérationnelle.

## Réponses aux questions de décision

1. **Démarrage complet : non démontré.** Builds frontend/backend réussis; dépendances externes et configuration réelle non validées.
2. **Frontend → Backend : contrat partiellement compatible.** Routes principales correspondent nominalement; aucune E2E réelle.
3. **Routes utilisées opérationnelles : non.** `/answers`, `/analyze`, `/explain` côté AI répondent 503. `/search` est une recherche PostgreSQL full-text.
4. **Base correctement structurée : inconnue en runtime.** Modèles/migrations existent; non exécutés contre PostgreSQL.
5. **Isolation : code de propriété présent, non prouvée en base réelle.** RLS activée sans policies; rôle de connexion non confirmé.
6. **Authentification : code JWT/Supabase présent, pas validé contre un Supabase test.** MFA réelle non démontrée.
7–8. **Corpus et versions : pas d'authentification juridique complète.** Registre 8 entrées; six pending, deux verified mais statut légal `unknown` ou pending; artifacts inspectés `rag_eligible:false`.
9. **OCR : absent.** Documents scannés mis en revue, OCR non exécuté.
10. **Chunking : prototype structuré avec gate de revue; pas de validation de couverture juridique.**
11. **Embeddings : absents.** 12. **Retrieval : lexical PostgreSQL seulement.** 13. **LLM RAG : absent.**
14. **Citations : filtres/contrats en code, aucune génération réelle vérifiée.**
15. **Sources insuffisantes : le moteur échoue fermé en 503; abstention utile non implémentée/démontrée.**
16. **Admin : interface et guards présents, enforcement réel non validé.** 17. **Pièces jointes : multipart client présent, route serveur non confirmée.**
18. **Tests locaux reproductibles dans l'environnement présent; principalement unitaires/mock.**
19. **Déploiement : configuration Vercel/build existent; aucun déploiement vérifié.**
20. **Bloqueurs prod : moteur absent, corpus en revue, intégration/persistance externe et opérations non prouvées.**

## Forces

- L'AI Engine échoue fermé au lieu d'inventer une réponse (`ai-engine/app/api/routes/internal.py`).
- La recherche Backend filtre vérification, vigueur et dates (`backend/src/modules/legal-source/repository/legal-source-chunk.repository.ts`).
- Extraction PDF bornée, empreintes et revue humaine avant chunking.
- DTO stricts, Helmet, CORS, guards et contrôles de destination AI présents dans le code.

## Risques majeurs

- **P1:** moteur de réponse indisponible; intake backend utilise un classifieur simulé par mots-clés (`backend/src/modules/legal-intake/ai/simulated-ai.provider.ts`).
- **P1:** corpus actuel non admissible au RAG et statuts juridiques à confirmer par un juriste/source primaire.
- **P1:** RLS sans policies et rôle runtime DB non confirmé.
- **P2:** conversations juridiques persistées en localStorage (`frontend/src/stores/conversations.store.js`), exposées aux scripts de même origine/appareil partagé.
- **P2:** upload multipart sans endpoint compatible confirmé.

Preuves, commandes et limites : [15 — Audit Test Evidence](15_AUDIT_TEST_EVIDENCE.md). Registre exploitable : [14 — Findings Register](14_FINDINGS_REGISTER.csv).

## Maturité par domaine

Échelle 0 absent, 1 préparé/documenté, 2 partiel, 3 testé avec mocks, 4 testé en staging/dev réel, 5 opérationnellement validé. Notes locales, non certification.

| Domaine | Note | Justification courte |
|---|---:|---|
| Frontend | 3 | Routes, build et 212 tests locaux; aucun E2E réel |
| Backend | 3 | Modules/build/138 tests; aucune intégration DB réelle |
| Base de données | 2 | Entités/migrations/FTS, aucune DB interrogée |
| Authentification | 2 | Guards/config/tests, Supabase réel non validé |
| Autorisation et MFA | 2 | Guards/ownership/MFA configurables, pas d'E2E réel |
| Corpus juridique | 1 | Registre préparé, statuts principalement en attente |
| Ingestion documentaire | 2 | Extraction PDF native et artefacts locaux |
| OCR | 0 | Non exécuté/implémenté |
| Chunking juridique | 2 | Chunker règle/ revue humaine, pas corpus validé |
| Embeddings | 0 | Aucun modèle/index connecté |
| Retrieval | 2 | FTS implémenté, pas d'évaluation corpus réel |
| Recherche hybride | 0 | Non présente |
| Génération LLM | 0 | Routes AI retournent 503 |
| Citations | 2 | Contrats/filtres, pas de citations générées validées |
| Assistant conversationnel | 2 | UI/services, réponse réelle 503 |
| Historique | 2 | Stockage local testé, pas de sync serveur établie |
| Administration | 2 | UI/routes/guards partiels, réel non vérifié |
| Gestion fichiers | 1 | Client multipart préparé, endpoint non confirmé |
| Voix | 1 | Adaptateurs/specs présents, service réel inconnu |
| Sécurité | 2 | Contrôles en code, posture effective non testée |
| Tests | 3 | Suites unitaires locales passées; intégration absente |
| Déploiement | 1 | Config/build présents, déploiement non vérifié |
| Observabilité | 1 | correlation IDs/health minimal, monitoring cible inconnu |
| Gouvernance documentaire | 2 | Specs/registre/revue présents, validation juridique incomplète |
