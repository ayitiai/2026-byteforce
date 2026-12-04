# 06 — Audit fonctionnel du produit

Date : 3 décembre 2026.

**Statuts utilisés :**
- **VERIFIED** : vérifié de bout en bout pendant cet audit ;
- **WORKING_WITH_LIMITATIONS** : fonctionne, avec des limites connues ;
- **PARTIAL** : fonctionne en partie ;
- **BROKEN** : ne fonctionne pas ;
- **NOT_TESTED** : non testé pendant cet audit ;
- **DISABLED** : désactivé.

**Limite majeure de cet audit.** **Aucun parcours connecté n'a été testé dans un navigateur** : il faut les identifiants du responsable, et aucun compte n'a été créé sur le projet Supabase distant. Les fonctions servies par NestJS ne sont donc vérifiées que :
- par les tests automatisés ;
- par le moteur IA appelé directement ;
- par le refus des requêtes sans connexion (401).

**Un 401 ne prouve pas que la fonction marche une fois connecté.**

## 1. Assistant juridique

| Fonction | Statut | Preuve |
|---|---|---|
| Connexion Supabase | NOT_TESTED (navigateur) | Code et tests unitaires ; validation du jeton vérifiée dans le code |
| Envoi d'une question en français | WORKING_WITH_LIMITATIONS | Moteur direct 15/15 sans erreur ; parcours navigateur NOT_TESTED |
| Réponse juridique en français | WORKING_WITH_LIMITATIONS | Article attendu cité 4/5 (rapport 05) |
| Question en créole | WORKING_WITH_LIMITATIONS | 2/5 justes. Avant le correctif P0-3, traduction locale incohérente ou rejetée ; après, réponse en français signalée (§2) |
| Recherche dans le corpus | VERIFIED | Moins de 1 s, passages pertinents pour les questions françaises |
| Vérification des citations | VERIFIED | Marqueurs validés et ancrage E5 ; aucune citation inventée |
| Avertissements d'applicabilité | VERIFIED | `not_in_force`, `amended_article`, `demo_unverified` présents sur 15/15 |
| Abstention hors corpus | VERIFIED (2/2) | Divorce en France, TVA 2026 |
| Continuité de la conversation | PARTIAL | Historique conservé dans le navigateur ; le moteur ne reçoit **pas** les messages précédents : chaque question est traitée seule |
| États de chargement | WORKING_WITH_LIMITATIONS | Étapes du streaming affichées (code et tests) ; navigateur NOT_TESTED |
| Reprise après erreur | WORKING_WITH_LIMITATIONS | Messages d'erreur en français, bouton « Réessayer » (code et tests) |
| Champ de question de la page d'accueil | **BROKEN → corrigé** | Constat découvert pendant la mise à jour du frontend. Sur le serveur de démo (mode développement), une question tapée sur la page d'accueil menait à une **analyse simulée** (`analyzeCaseMock`, page `/resultat`), sans mention « démonstration ». Elle ouvre désormais le vrai assistant, avec la question déjà saisie ; e2e vérifié. |
| Cache | VERIFIED | Réponse en 0,01 s avec l'avertissement « réponse réutilisée » |

## 2. Langues et traduction

| Fonction | Statut | Preuve |
|---|---|---|
| Traduction OpenAI | **BLOCKED** | Compte sans crédit (`429 credit_balance_exhausted`, vérifié) |
| Comportement sans quota | VERIFIED | Repli sans plantage |
| Qualité du repli local | **BROKEN** | 1 traduction acceptée sur 5, et elle est incohérente ; 24 à 151 s |
| Après le correctif P0-3 | Voir l'annexe (vérification après redémarrage) | Réponse en français avec l'avertissement `language_fallback`, sans traduction locale |
| Conservation des numéros d'article | VERIFIED | Le contrôle `_faithful` rejette toute traduction qui perd un nombre ou un marqueur |
| Signalement de la source de la traduction | VERIFIED | Avertissement `machine_translation` (« par un service externe (OpenAI) » ou local) |
| Mélange français / créole | PARTIAL | En-tête du Code pénal en créole suivi d'une réponse en français |

## 3. Voix

| Fonction | Statut | Preuve |
|---|---|---|
| Synthèse vocale Lambbi (créole) | WORKING_WITH_LIMITATIONS | Test direct réussi (historique) ; démarrage à froid de 56 à 71 s ; ≈ 2 min 50 s de crédit |
| Transcription Lambbi (créole) | WORKING_WITH_LIMITATIONS | Test direct réussi (historique) ; repli sur Whisper local |
| Dictée en français (Whisper local) | NOT_TESTED (navigateur) | Tests unitaires |
| Conversation vocale (`feat/voice-conversation`) | NOT_TESTED (navigateur) | 94 tests backend et 7 tests de l'adaptateur ; voix française OpenAI **sans crédit** → Whisper et voix du navigateur |
| Accès sans connexion | VERIFIED | 401 sur `voice/speak`, `voice/transcribe` et `voice/session` |
| Permission du micro, lecture audio | NOT_TESTED | Navigateur requis |
| Prononciation et fidélité en créole | NOT_TESTED | Aucune relecture par un locuteur natif |

## 4. Export Word et PDF

| Fonction | Statut | Preuve |
|---|---|---|
| Génération Word et PDF | WORKING_WITH_LIMITATIONS | Tests unitaires de `answerDocument.js` (structure, citations, avertissements) ; génération entièrement dans le navigateur |
| Caractères créoles (ò, è) dans le PDF | NOT_TESTED | Rendu visuel non vérifié |
| Mise en page, ouverture dans Word | NOT_TESTED | Navigateur requis |
| Authentification | Sans objet | Aucun appel au serveur : l'export porte sur une réponse déjà affichée |

## 5. Analyse de documents

| Critère | Constat |
|---|---|
| Ancrage dans le corpus (RAG) | Oui : même pipeline ; le document n'est jamais une source [S#] |
| Document traité comme donnée non fiable | Oui pour les citations. Mais le texte du document est placé dans le prompt : une consigne cachée peut orienter l'explication. |
| Citations vérifiables | Oui (corpus uniquement) |
| Faits extraits vs conclusions | Consigne présente dans `DOCUMENT_RULES`, non garantie par le modèle 3B |
| Affirmations juridiques non fondées | **Constatées** : raisonnement juridique faux lors du test historique |
| Formats non pris en charge | Refusés (415). PDF trop longs, DOCX trop gros et fichiers vides également refusés. |

**Statut : PARTIAL → DISABLED pour le jury.** Le correctif P0-1 masque la pièce jointe (`VITE_DOCUMENT_ANALYSIS=false` dans `demo/start-frontend.sh`). La fonction reste dans le code et peut être réactivée.

## 6. Streaming

| Critère | Constat | Statut |
|---|---|---|
| Le moteur IA envoie les jetons au fil de l'eau | Premier jeton à 42 s (médiane), étapes dès le début | VERIFIED (15 réponses) |
| NestJS relaie le flux | `answerStream`, avec signaux de maintien | Tests (`public-api.stream.spec.ts`) ; flux réel via NestJS NOT_TESTED |
| React affiche progressivement | `StreamingAnswer` | Tests ; navigateur NOT_TESTED |
| Authentification conservée | Route protégée (401 sans jeton) | VERIFIED (refus) |
| Annulation | `task.cancel()` côté moteur ; `AbortController` côté navigateur | Code |
| Citations validées avant d'apparaître comme vérifiées | `finalizeAnswer` sur l'événement `complete` ; le texte provisoire ne montre aucune citation | Code et tests |
| La réponse finale remplace le texte provisoire | Oui | Tests |
| Repli sans streaming | 404 → `/answers` | Tests |
| Compatibilité avec le cache | Une réponse en cache arrive directement en `complete` (0,01 s) | VERIFIED |

**Statut global : WORKING_WITH_LIMITATIONS** (moteur vérifié ; chaîne complète dans le navigateur à tester).

## 7. Administration

| Fonction | Statut | Preuve |
|---|---|---|
| Accès admin (rôle, permissions, MFA) | NOT_TESTED (navigateur) | Correctif livré plus tôt ; la liste de permissions du compte dépend d'une action SQL du responsable, non confirmée |
| Réglages RAG/LLM | VERIFIED (API interne) | Utilisés par ce benchmark (lecture et réapplication) |
| Évaluations | WORKING_WITH_LIMITATIONS | Exécution en arrière-plan, historique en mémoire |

## 8. Inventaire résumé

| Statut | Fonctions |
|---|---|
| VERIFIED | Recherche, validation des citations, avertissements, abstention (2/2), cache, streaming côté moteur, refus sans connexion, réglages RAG |
| WORKING_WITH_LIMITATIONS | Réponses en français, créole après correctif, voix Lambbi, export (tests), streaming de bout en bout |
| PARTIAL | Continuité de la conversation, questions à plusieurs sources, mélange des langues |
| BROKEN | Traduction locale en créole (neutralisée par le correctif P0-3) |
| BLOCKED | Traduction et voix OpenAI (crédit) |
| DISABLED (jury) | Analyse de documents |
| NOT_TESTED | **Tout parcours connecté dans le navigateur** : connexion, question, ouverture d'une source, voix, export, admin |

## Annexe — vérification après correctifs

Voir la fin du rapport 08 (§ « Vérification des correctifs »).
