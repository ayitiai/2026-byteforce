# Feuille de route

## Vague 0 — sécurité juridique

1. Garder AI réponses indisponibles tant que RAG ne fonctionne pas; étiqueter/désactiver le provider intake simulé en environnement réel.
2. Revue juriste/source primaire pour actes, versions, vigueur et droits; le registre ne prouve aucun corpus prêt.

## Vague 1 — données et accès

3. Base staging isolée: migration fraîche, schéma, rôle DB non privilégié, ownership/IDOR, RLS/MFA réels.
4. Politique de conservation localStorage et contrats d'upload privé (taille, type, accès, antivirus, rétention) avant fonctionnalité fichier.

## Vague 2 — RAG évalué

5. OCR contrôlé avec revue; créer dataset annoté juridiquement.
6. Embeddings/index/retrieval hybride, filtres juridiction/date, génération avec citations vérifiées, abstention et tests injection.

## Vague 3 — staging/exploitation

7. E2E Nest→AI/PostgreSQL/Auth, multipart et endpoints admin; deploy staging privé, TLS, backup/restore, alertes.
8. Accessibilité, langues et budget performance mesurés.

Efforts du registre sont ordres de grandeur: S 1–3 jours, M 4–10, L >10; hors disponibilité juriste/infra. Chaque finding possède dépendance et critère implicite de fermeture via preuve d'acceptation.
