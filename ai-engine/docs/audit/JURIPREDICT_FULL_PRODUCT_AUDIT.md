# JuriPredict AI — Audit global du produit

**Date :** 3 décembre 2026.

**Périmètre :**
- `main` @ `3e5b2ea` ;
- branche `feat/ai-response-streaming` @ `0d56efa`, non fusionnée.

**Méthode :**
- audit **en lecture seule** : code, migrations, tests ;
- statistiques de la base de démo locale en transaction lecture seule ;
- mesures locales et documentation des fournisseurs.

**Rien n'a été modifié :** ni code, ni données, ni migration, ni `.env`, ni gouvernance.

**Rapports détaillés :**
- [Architecture](JURIPREDICT_ARCHITECTURE_MAP.md)
- [RAG](JURIPREDICT_RAG_READINESS_REPORT.md)
- [Découpage](JURIPREDICT_CHUNK_QUALITY_REPORT.md)
- [Performance et fiabilité](JURIPREDICT_PERFORMANCE_RELIABILITY_REPORT.md)
- [Intégrations](JURIPREDICT_API_INTEGRATIONS_REPORT.md)
- [Feuille de route](JURIPREDICT_CONTINUITY_ROADMAP.md)
- [Scores (JSON)](JURIPREDICT_AUDIT_SCORE.json)

**Gouvernance :** AI.3F reste `AI_3F_BLOCKED_APPROVAL`. Cet audit est un avis technique, ni une décision humaine ni une validation juridique.

## 1. État des fonctionnalités

| Fonctionnalité | État | Preuve |
|---|---|---|
| Connexion (email, OAuth), double authentification pour l'admin | ✅ | Supabase Auth ; `AuthGuard` (`getUser` + `getClaims`) ; `MfaGuard` ; tests |
| Questions-réponses sourcées (FR) | ✅ démo locale | `/api/v1/answers` → moteur IA (schéma `demo`) ; mesures et benchmarks |
| Questions et réponses en créole | ⚠️ | Traduction de la question ; réponse souvent mêlée de français (`language_fallback`) |
| Citations (document, article, page, extrait) | ✅ | `verifyDemoCitations` ; toujours « non vérifié » en démo |
| Abstention hors corpus | ✅ | Garde « droit étranger » déterministe ; abstention du modèle |
| Avertissements de statut juridique | ✅ | `not_in_force`, `amended_article`, note d'applicabilité |
| Dictée vocale (Whisper local) | ✅ FR / ⚠️ créole non évalué | `/voice/transcribe` |
| Lecture audio | ⚠️ | Voix du navigateur, sans voix créole |
| Réponses progressives (streaming) | ⚠️ | Branche non fusionnée, désactivée par défaut ; parcours connecté non testé |
| Cache des réponses | ✅ | Tests ; avertissement `cached_answer` |
| Admin : modèles, réglages IA, test de recherche, benchmarks, utilisateurs, audit | ✅ | Routes NestJS et moteur ; tests |
| Admin : entraînement, déploiement, jeux de données, documents, ingestion, validation juridique, sessions | ❌ visibles mais renvoient 404 | Routes non implémentées |
| Mode « Standard » (pré-entraîné), `/analyze`, `/explain`, intake juridique | ❌ | 503 ou `UnavailableAIProvider` |
| Conversations vocales (panneau) | ❌ | Aucun adaptateur enregistré |
| Historique des conversations | ⚠️ | Navigateur uniquement (localStorage) |
| RAG sur Supabase (cible) | ❌ | Tables vides ; le moteur ne s'y connecte pas |

## 2. Score global de finalisation : **57 / 100**, prototype avancé mais incomplet

| Domaine | Score | Max | Justification |
|---|---|---|---|
| Architecture et séparation | 10 | 15 | Trois niveaux nets, moteur privé, contrats stricts. Deux pipelines RAG, trois mécanismes d'éligibilité, pipeline cible non alimenté. |
| Backend et API | 8 | 12 | DTO validés, garde d'authentification, RBAC, AAL2, limitation de débit, 236 tests. Pas de retry ni de circuit breaker ; `/analyze`, `/explain` et l'intake inopérants. |
| Frontend et UX | 5 | 8 | Interface complète, i18n créole, 242 tests, streaming prêt. Nombreuses pages admin en 404 ; fonctionnalités visibles mais non branchées. |
| Base de données et sécurité | 7 | 12 | RLS refusant tout par défaut, droits révoqués, migrations appliquées, TLS strict. Rôle `postgres` en `BYPASSRLS` ; sauvegarde et restauration non prouvées. |
| Ingestion et extraction | 5 | 12 | Pipeline OCR et empreintes en place. OCR non relu ; 24 % des articles pénaux non adressables ; textes non en vigueur ou non amendés. |
| Découpage et métadonnées | 8 | 15 | Découpage par article, suffixes, pages, empreintes. 170 passages non attribués ; métadonnées de publication et de statut absentes. |
| Recherche, génération, citations | 7 | 12 | Recherche hybride, filtre de citations, abstention. Précision des citations 50 à 57 % ; évaluation minuscule et non validée. |
| Performance, fiabilité, observabilité | 3 | 8 | Mesures détaillées. 60 à 120 s sur CPU ; aucune surveillance ni alerte. |
| Tests, documentation, déploiement | 4 | 6 | 600 tests environ, documentation abondante. Aucun déploiement, aucun dépôt distant, pas de CI. |
| **Total** | **57** | **100** | **Confiance moyenne** |

## 3. Synthèse exécutive

1. **Score de finalisation :** 57/100, prototype avancé mais incomplet.
2. **Maturité de l'architecture :** bonne conception (séparation, moteur privé, contrats stricts, sécurité d'accès) ; exécution incomplète : le pipeline cible n'est pas alimenté et la démo locale porte toute la logique mûre.
3. **Performance mesurée (portable, CPU) :**
   - recherche : 0,03 à 0,25 s ;
   - réponse complète en français : 48 à 105 s ; en créole : 105 à 255 s ;
   - premier token en streaming : 32 à 46 s ;
   - estimation sur GPU L4 : 4 à 8 s, non mesurée.
4. **Le RAG est-il prêt ?** **Opérationnel en environnement de test** (score RAG **52/100**). Il n'est pas prêt pour un pilote : statut juridique des textes, OCR non relu, Supabase vide, évaluation non validée.
5. **Les textes sont-ils bien extraits ?**
   - Lisibles, mais **non fidèles** au sens juridique : OCR non relu.
   - Bruit visible dans la Constitution (« Baiti », « Ministrt »).
   - La normalisation, elle, n'altère aucune lettre.
6. **Les passages sont-ils bien découpés ?** Majoritairement oui :
   - aucun dépassement de 512 tokens ;
   - suffixes conservés (`1-1`, `12-2`) ;
   - pages liées.
   Mais :
   - 170 passages non attribués ;
   - 14 passages multi-articles ;
   - découpages déséquilibrés ;
   - 252 numéros d'articles pénaux non adressables.
7. **Les références sont-elles fiables ?**
   - Elles sont traçables : identifiant de passage, page, extrait. Aucune valeur `verified: true` en dur.
   - Mais **non fiables juridiquement**, pour trois raisons : texte OCR, Code pénal non en vigueur, Constitution sans l'amendement de 2011.
8. **Les réponses sont-elles sourcées ?**
   - Oui : chaque citation est une source fournie au modèle et résolue en base. Article attendu cité 4/4, abstention 2/2.
   - Mais seulement 50 à 57 % des citations sont pertinentes, sur un échantillon minuscule.
9. **Français et créole :** le français est correct. Le créole est **partiel** : recherche via traduction automatique, réponses mêlées de français, reconnaissance vocale créole non évaluée, pas de voix créole.
10. **Cinq priorités absolues :**
    1. dépôt distant (P0-1) ;
    2. statut juridique des corpus et validation R-JUR (P0-2) ;
    3. relecture de l'OCR et adressage de tous les articles (P0-3, P1-3) ;
    4. RAG sur Supabase avec éligibilité unifiée (P1-1, P1-2) ;
    5. jeu d'évaluation validé (P1-4).
11. **Intégrations recommandées :**
    - GPU L4 (AWS `us-east-1`, même région que Supabase) pour le moteur ;
    - Lambbi pour la synthèse vocale créole ;
    - une abstraction par fournisseur.
    Pas de LLM externe tant que la confidentialité n'est pas tranchée.
12. **Lambbi est-il adapté ?** **Oui pour un pilote de synthèse vocale créole**, côté serveur. La reconnaissance vocale est à comparer à Whisper. Conditions :
    - limite par IP partagée entre tous les utilisateurs (30 transcriptions par 10 min) ;
    - pas d'option `correct` ni `translate` (DeepSeek en Chine) ;
    - conservation API à obtenir par écrit ;
    - pas de SLA.
13. **Mise en forme des réponses :** option déterministe. Schéma JSON enrichi produit par le LLM local, validation serveur, composants frontend, et repli sur la réponse validée actuelle.
14. **Avant une bêta :**
    - P0-1, P0-2 et P0-3 au moins pour les articles cités ;
    - P1-1 à P1-4 ;
    - streaming fusionné ;
    - pages inopérantes masquées ou marquées ;
    - moteur sur GPU.
15. **Avant la production :**
    - tout ce qui précède ;
    - rôle applicatif sans `BYPASSRLS` ;
    - exercice de restauration ;
    - observabilité et alertes ;
    - tests de charge ;
    - accord de traitement des données avec les fournisseurs ;
    - **approbation AI.3F et validations juridiques signées**.

## 4. Tableau de synthèse

| Indicateur | Résultat | Preuve | Limites | Confiance |
|---|---|---|---|---|
| Score global du produit | **57/100** | §2 | Pondération imposée ; jugement d'auditeur | Moyenne |
| Score architecture | 10/15 | Rapport d'architecture | — | Haute |
| Score RAG | **52/100**, opérationnel en test | Rapport RAG | Échantillons petits | Moyenne |
| Qualité des corpus | Insuffisante pour le droit applicable | Registre juridique, OCR | Aucune source primaire consultée directement | Haute |
| Qualité du découpage | Correcte, avec défauts identifiés | Statistiques sur 1 471 passages | Fidélité mot à mot non comparée au PDF page par page | Haute |
| Fiabilité des citations | Traçables ; pertinence 50 à 57 % ; non validées juridiquement | Benchmarks A/B | 6 questions | Moyenne |
| Performance | 48 à 255 s sur CPU ; premier token 32 à 46 s | Journaux, évidences | Une seule machine | Haute (local) |
| Sécurité | Bonne en accès ; faible en privilèges base | RLS, droits, tests | — | Haute |
| Continuité | Faible : pas de dépôt distant, restauration non prouvée | `git remote` vide | Plan Supabase non inspecté | Haute |
| Préparation à la production | **Non prêt** | Blocages C-1 à C-5 | — | Haute |

## 5. Conclusion

- **Fonctionne :**
  - authentification et MFA ;
  - questions-réponses sourcées en démo locale (français) ;
  - abstention et avertissements de statut ;
  - recherche hybride ;
  - filtre de citations ;
  - cache ;
  - dictée Whisper en français ;
  - admin RAG et LLM ;
  - RLS refusant tout par défaut.
- **Fonctionne partiellement :**
  - créole (recherche via traduction, réponses mêlées) ;
  - streaming (branche) ;
  - lecture audio (pas de voix créole) ;
  - historique (navigateur seulement).
- **Ne fonctionne pas :**
  - RAG sur Supabase ;
  - `/analyze`, `/explain`, intake, mode « Standard », conversations vocales ;
  - plusieurs pages admin (404) ;
  - surveillance et alertes.
- **Non vérifié :**
  - sauvegardes Supabase ;
  - concurrence ;
  - temps de chargement en production ;
  - reconnaissance vocale créole ;
  - suite e2e Playwright ;
  - parcours connecté avec streaming.
- **À corriger avant de poursuivre :**
  - P0-1 : dépôt distant, immédiat ;
  - puis la phase 1 documentaire (statut juridique, OCR relu, adressage des articles) avant tout investissement supplémentaire dans le modèle. La qualité des réponses est aujourd'hui limitée d'abord par les **textes**, pas par le LLM.

Aucune correction n'a été engagée. Les actions recommandées attendent une décision.
