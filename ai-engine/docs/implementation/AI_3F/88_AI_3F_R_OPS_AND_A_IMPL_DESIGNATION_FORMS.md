# JURIPREDICT AI

## FICHES DE DÉSIGNATION — R-OPS ET A-IMPL

### Gouvernance de la phase AI.3F

**Référence :** JP-AI3F-GOV-005
**Complète :** JP-AI3F-GOV-004 (`87_AI_3F_APPROVER_DESIGNATION_REGISTER.md`)
**Dossier de référence :** 81 v1.2 — commit `134bfd5`
**Responsable du projet :** Jhonsley Desulma
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL`

> **Fiches remplies par le responsable du projet le 30 novembre 2026.** R-OPS : Jean Kenley (cumul R-SEC). A-IMPL : Beaudry Jean (cumul R-TECH). Ces désignations et cumuls sont reportés dans le registre 87 §3. Désigner une personne ne vaut ni approbation de D-09 ou de D-10, ni autorisation d'implémentation.

---

### 1. Fiche R-OPS — Responsable opérationnel

**Décision attribuée :** D-10 — Objectif de restauration AI.2B.7B (dossier 81 §9; registre 85, fiche D-10).

**Mission :**
- définir le périmètre de récupération : services gérés par Supabase, Vault et clés ;
- choisir une stratégie de répétition compatible sur une cible jetable ;
- faire expliquer l'écart de TOC (607 entrées annoncées, 600 listées) ;
- fixer les critères de réussite et les objectifs RPO/RTO.

**Compétences exigées (à cocher par le responsable du projet) :**
- [x] PostgreSQL : `pg_dump` / `pg_restore`, archives custom, TOC, extensions
- [x] Supabase : services gérés, extension `supabase_vault`, schémas `auth`, `storage`, `vault`
- [x] Sauvegarde, restauration et répétitions isolées
- [x] Gestion des secrets et des clés de chiffrement
- [ x] Définition d'objectifs RPO/RTO

**Règles de désignation :**
1. R-OPS doit connaître les rapports `AI_2B/34_BACKUP_EXPORT_REPORT.md`, `35_BACKUP_RESTORATION_REHEARSAL.md` et `36_BACKUP_DEPENDENCY_ANALYSIS.md`.
2. Il est recommandé que R-OPS soit distinct de R-SEC, qui co-valide la partie Vault et clés de D-10 (registre 85). Tout cumul doit être déclaré.
3. R-OPS ne peut ni modifier l'archive originale, ni retirer des entrées Vault du TOC, ni réutiliser la cible de répétition retenue.

**Champs :**

Nom complet : \_Jean Kenley\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Fonction / organisation : \_Software engineer/ Ayiti AI\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Expérience pertinente (en années, avec exemples) : \_\_\_\_\10 ans_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Cumul de rôles (R-SEC, R-TECH, autre) : \_\R-SEC_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Conflits d'intérêts déclarés : \_\_\_\_\_\_\_\Non_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Date de désignation (JJ/MM/AAAA) : \_\_\_\_\_\_\_Le 03 novembre 2026\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Désigné par : Jhonsley Desulma, responsable du projet

Acceptation de la mission (par la personne désignée) : \_\_\_\oui_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Signature ou validation traçable : \_\_\_\jkenley_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

---

### 2. Fiche A-IMPL — Autorité d'implémentation

**Décision attribuée :** D-09 — Autorisation d'implémentation locale isolée (dossier 81 §8, §11.4, §12; registre 85, fiche D-09).

**Mission :** autoriser ou refuser explicitement l'implémentation locale isolée, uniquement lorsque D-01 à D-08 sont enregistrées comme `APPROVED` ou `APPROVED_WITH_RESERVATIONS` et que les réserves ont été acceptées par écrit. A-IMPL fixe aussi :
- le périmètre et la durée de validité ;
- les dépendances et les tests autorisés ;
- les restrictions réseau.

**Compétences exigées (à cocher par le responsable du projet) :**
- [x] Capacité à engager le projet sur un périmètre technique
- [x] Compréhension de l'architecture JuriPredict (NestJS, PostgreSQL/pgvector, FastAPI privé)
- [x] Connaissance des risques des migrations et des tests de base de données
- [x] Lecture des dossiers 81, 85 et 86

**Règles de désignation :**
1. Il est recommandé qu'A-IMPL soit distinct de la personne qui implémentera.
2. Le cumul avec R-TECH est autorisé (registre 85, §1.2 règle 4), mais il doit être déclaré ci-dessous et dans la fiche D-09.
3. Si le responsable du projet se désigne lui-même, le cumul avec R-IA et l'auteur de la note 86 doit être déclaré.
4. L'autorité d'A-IMPL ne couvre jamais :
   - Supabase distant ;
   - la production ;
   - les données réelles ;
   - les routes publiques ;
   - la génération de réponses juridiques ;
   - la déclaration d'admissibilité d'une source.

**Champs :**

Nom complet : \_\Beaudry Jean _\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Fonction / organisation : \_\_\Ai enginner/ Lambbi_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Périmètre d'autorité : implémentation locale isolée AI.3F, selon D-01 à D-08 approuvées

Cumul avec R-TECH : [ x] Oui [ ] Non

Autres cumuls / conflits d'intérêts déclarés : \_\_\_\_\_\non_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Implémentera lui-même le code : [] Oui [x] Non

Date de désignation (JJ/MM/AAAA) : \_\_\_\_\_\_\_le 15 nov 2026\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Désigné par : Jhonsley Desulma, responsable du projet

Acceptation de la mission (par la personne désignée) : \_\_\_\_\_\_\_\_\oui_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Signature ou validation traçable : \_\_\_\_\_\_js.beadry\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

---

### 3. Après remplissage

1. Reporter les noms dans le tableau de synthèse du registre 87 (§3).
2. Enregistrer la fiche par un commit, ou joindre un document signé dont on reporte l'empreinte SHA-256.
3. La phase reste `AI_3F_BLOCKED_APPROVAL` tant que les conditions du dossier 81 §12 ne sont pas remplies.

**Fin du document.**
