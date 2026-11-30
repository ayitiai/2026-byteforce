# Audit sécurité

## Contrôles visibles

Helmet, CORS allowlist, validation DTO stricte, guards auth/role/MFA sur routes choisies; contrôles d'appartenance dans les services case/analysis; AI token en comparaison constante et fail-closed; destination/timeout/redirect contrôlés dans client Nest→AI; limites PDF et aucune OCR automatique.

## Risques / limites

- Migration RLS active RLS et révoque rôles PostgREST sans `CREATE POLICY`; documentation mentionne rôle backend `postgres` BYPASSRLS. Configuration active non interrogée.
- Conversations locales persistées; une XSS ou session partagée pourrait exposer un récit juridique. Aucune XSS observée.
- Upload serveur et contrôles (taille/MIME/scan/ACL/rétention) non démontrés.
- MFA Supabase, issuer/audience/claims JWT, tokens et routes protégées non testés avec service réel.
- Prompt injection, corpus poisoning, egress/TLS, logs production, sauvegardes, scan dépendances/secrets non vérifiés.
- `backend/.env` est présent localement; contenu non lu. Sa présence ne prouve pas qu'il soit commité.

Valider rôle DB least privilege, isolation IDOR et MFA en staging isolé; définir stockage local/upload; scanner lockfiles selon politique. Voir findings CSV.
