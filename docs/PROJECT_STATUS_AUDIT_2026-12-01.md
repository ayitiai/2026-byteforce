# JuriPredict — audit complet de l'état du projet

**Date :** 1er décembre 2026 · **Branche :** `main` (19 commits depuis l'import initial du 30 novembre) · **Échéance hackathon :** 4 décembre 2026
**Statut de gouvernance :** `AI_3F_BLOCKED_APPROVAL` (inchangé)
**Méthode :** synthèse des travaux réalisés et vérifiés dans le dépôt ; les éléments non vérifiés sont signalés comme tels.

Légende : ✅ fait et vérifié · 🟡 partiel / démo seulement · ❌ pas fait · ⛔ bloqué par une décision ou une dépendance

---

## 1. Résumé

JuriPredict dispose désormais d'un **prototype fonctionnel de bout en bout en local**. Une question juridique en français part de l'interface React, passe par l'API NestJS (authentification Supabase), puis par le moteur IA privé FastAPI : recherche hybride dans la Constitution et le Code pénal, génération par un modèle local (Qwen 2.5 3B), réponse avec citations traçables. La dictée vocale (Whisper local) et la lecture audio (navigateur) fonctionnent.

Ce prototype tourne en **« mode démo non vérifié »** : aucune source n'est validée juridiquement, et chaque réponse le dit.

Le chemin officiel de production, avec persistance des décisions juridiques, éligibilité RAG revalidée et droits de base de données, **n'est pas implémenté**. Il attend les approbations D-01 à D-09 de la gouvernance AI.3F.

| Domaine | État |
|---|---|
| Démo locale de bout en bout | 🟡 fonctionnelle, non vérifiée juridiquement |
| Corpus juridique validé | ❌ aucune source approuvée |
| Chemin RAG officiel (production) | ⛔ bloqué par AI.3F |
| Gouvernance AI.3F | 🟡 cadre complet, 0 décision sur 11 validations enregistrée |
| Production / déploiement | ❌ non préparé |

---

## 2. Démarrer la démo

Prérequis déjà présents sur le poste : Docker Desktop, Ollama et `qwen2.5:3b`, environnement Python `ai-engine/.venv`, modèle Whisper local, fichier `.env.demo` (non versionné).

Dans Git Bash, à la racine du dépôt, un terminal par commande :

```bash
bash demo/start-infra.sh       # base de démo (Docker) + vérification d'Ollama
bash demo/start-ai-engine.sh   # moteur IA privé, 127.0.0.1:8000
bash demo/start-backend.sh     # API NestJS, localhost:3000
bash demo/start-frontend.sh    # interface, http://localhost:5174
```

Ouvrir **http://localhost:5174/assistant**, se connecter avec un compte Supabase et choisir le mode **Pro**. Scénario et limites à annoncer : `demo/README.md`.

---

## 3. État par composant

### 3.1 Frontend (React)

| Élément | État | Détail |
|---|---|---|
| Interface de conversation, citations, sélection de corpus | ✅ | Existait avant ; branchée sur les vraies données en mode démo |
| Affichage « non vérifié » des sources | ✅ | D-03 : plus aucun `verified: true` |
| Dictée côté serveur (Whisper) | ✅ | `useServerDictation`, activée par `VITE_VOICE_TRANSCRIPTION=server` |
| Dictée navigateur / lecture à voix haute | ✅ | Web Speech API (existant) |
| Délai de réponse configurable | ✅ | `VITE_ANSWER_TIMEOUT_MS` (300 s en démo) |
| Affichage progressif (streaming) | ❌ | La réponse arrive d'un bloc après 1 à 2 minutes |
| Conversation vocale temps réel | ❌ | Squelette d'adaptateur, aucun fournisseur |
| Tests | 🟡 | 226/228 ; 2 échecs préexistants (connexion Google et GitHub) |
| Parcours complet testé avec un utilisateur connecté | ❌ | À faire par le responsable du projet |
| Autres écrans (Control Center, bibliothèque, ressources) | — | Non audités dans ce cycle |

### 3.2 Backend (NestJS)

| Élément | État | Détail |
|---|---|---|
| Recherche publique `/api/v1/search` | 🟡 | Fonctionne sur l'ancien drapeau `verificationStatus`, ne se déclare plus « vérifiée » (D-03) |
| `/api/v1/answers` | 🟡 | Fonctionnel **en mode démo** : citations vérifiées dans le schéma `demo`, abstention acceptée |
| `/api/v1/voice/transcribe` | ✅ | Authentifié, limité à 20/min, 10 Mo, types audio |
| `/api/v1/corpora` | ✅ | Liste les corpus de démo en mode démo |
| Revalidation d'éligibilité AI.3D | ⛔ | Code présent, jamais branché, sans adaptateur base (AI.3F D-07/D-09) |
| Vérification que la réponse est appuyée par la citation (D-12) | ❌ | Seule l'existence de la citation est vérifiée |
| Rôles de base à moindre privilège / RLS effectifs | ⛔ | AI.3F D-06 |
| Tests | ✅ | 207/207, compilation propre |

### 3.3 Moteur IA (FastAPI)

| Élément | État | Détail |
|---|---|---|
| Normalisation du texte et découpage des articles (RAG-1) | ✅ | Identifiants d'article : 262 → 438 distincts sur la Constitution ; refus de découper (fail closed) en cas d'ambiguïté |
| Recherche hybride | 🟡 | Démo : E5 + plein texte + RRF + articles explicites en tête. Chemin officiel bloqué (D-01/D-02) |
| Reranker bge | 🟡 | Disponible mais désactivé (60 à 78 s par question sur ce CPU) |
| Génération (Qwen 2.5 3B local) | 🟡 | 60 à 120 s par réponse ; contenu correct sur les cas testés mais ajouts parasites possibles |
| Garde-fous | ✅ | Citations limitées aux sources fournies ; article non cité signalé ; abstention pour preuves insuffisantes ou juridiction étrangère |
| Réponses en créole | 🟡 | Question traduite pour la recherche ; réponse souvent en français avec avertissement (traduction rejetée par les contrôles) |
| Transcription Whisper | ✅ | Locale ; clip de 4 s → 6 à 7 s ; modèle vérifié par SHA-256 |
| Synthèse vocale serveur (Piper) | ❌ | Non autorisée ; la synthèse du navigateur est utilisée |
| Tests | ✅ | Suite complète OK (4 tests ignorés, comme avant) |

### 3.4 Corpus juridique

| Document | Texte | Découpage | Statut juridique |
|---|---|---|---|
| Constitution 1987 (PDF DGB, SHA-256 vérifié) | Couche texte OCR dégradée | 460 morceaux (33 numéros réparés et signalés, 19 non identifiés) | ❌ non vérifié |
| Code pénal 2020 (copie fournie, SHA-256 vérifié) | **OCR Tesseract réalisé** (confiance moyenne 88,6 %, non relu) | 1 011 morceaux ; 804 articles attribués par la mise en page | ❌ non vérifié ; révision 2025 et report d'entrée en vigueur signalés, non vérifiés |
| Amendement constitutionnel 2011 | ❌ pas d'OCR (non autorisé) | — | ❌ |
| Révision du Code pénal 2025, autres codes | ❌ textes absents | — | — |
| Jeu d'évaluation juridique relu | ❌ | 15 questions en attente, 0 passage étiqueté | — |

Validation de démo, auto-étiquetée (sans valeur juridique) : l'article attendu figure dans les 4 premiers résultats pour 9 questions sur 10, et arrive en premier pour 4 sur 10. Une hallucination hors corpus a été détectée puis corrigée.

### 3.5 Gouvernance AI.3F

| Élément | État |
|---|---|
| Dossier formel 81 (v1.2), audits 82 et 84, rapports 83 et 90–92 | ✅ |
| Désignation des 6 rôles d'approbateurs (registre 87, fiches 88) | ✅ (attestation du responsable ; confirmations individuelles à recueillir) |
| Décisions A-01 (PDF signé), A-02, A-03 (titulaire principal et suppléant) | ✅ |
| Outil de signature électronique | ❌ à choisir |
| Fiches D-01 à D-08 pré-remplies (89) | ✅ prêtes, **0 validation sur 11** |
| D-09 (autorisation d'implémentation) et D-10 (restauration) | ⛔ en attente |
| Récupération de sauvegarde AI.2B.7B (`supabase_vault`) | ⛔ non résolue ; prérequis d'AI.3G |

### 3.6 Défauts du diagnostic RAG (rapport du 30 novembre)

| ID | Sujet | État |
|---|---|---|
| D-01 / D-02 | Schéma et contrat du chemin officiel FastAPI ↔ NestJS | ❌ (contournés par le schéma `demo`) |
| D-03 | Faux « vérifié » sur l'API publique | ✅ corrigé |
| D-04 | Absence d'OCR | 🟡 Code pénal fait ; amendement 2011 non |
| D-05 / D-06 | Normalisation et numéros d'article | ✅ corrigés (RAG-1) |
| D-07 | Deux découpeurs divergents, pas d'import vers la base officielle | ❌ |
| D-08 / D-09 / D-10 | Checksum, recherche lexicale, créole | 🟡 corrigés dans la démo seulement |
| D-11 | Base limitée aux bases de test (choix délibéré) | — maintenu |
| D-12 | Vérification de l'appui des citations | ❌ |
| D-13 | Chemin personnel dans un artefact | ❌ |

### 3.7 Infrastructure, sécurité et exploitation

| Élément | État |
|---|---|
| Dépôt Git, historique traçable | ✅ (local, pas de remote) |
| Secrets hors dépôt (`.env`, `.env.demo`) | ✅ vérifié à chaque commit |
| Services de démo en loopback uniquement | ✅ |
| Mode démo interdit en production | ✅ (configuration et tests) |
| Déploiement, surveillance, sauvegarde/restauration, migrations distantes | ❌ |
| Revue de sécurité des nouveautés de démo | ❌ |

---

## 4. Ce qui reste à faire

### Avant la démonstration du 4 décembre

1. Tester le parcours complet dans l'interface avec un compte connecté (question, citations, abstention, micro, lecture).
2. Tester la dictée au micro en français et en créole, avec de vraies voix.
3. Répéter la démonstration en tenant compte des temps de réponse (1 à 2 minutes).
4. Annoncer les limites listées dans `demo/README.md`.

### Après le hackathon (vers un produit réel)

1. **Gouvernance :** choisir l'outil de signature, recueillir les 11 validations D-01 à D-08, puis D-09 et D-10.
2. **Corpus :** revue humaine de l'OCR et du découpage ; OCR de l'amendement 2011 ; textes en vigueur (révision 2025) ; revue juridique source par source.
3. **Évaluation :** jeu de 150 à 200 questions étiquetées par le responsable juridique (R-JUR).
4. **Chemin officiel :** schéma approuvé, importeur, adaptateur de revalidation, rôles de base, correction de D-01, D-02, D-07 et D-12.
5. **Modèle :** au-delà de 3B, un modèle plus grand (GPU) ou une API, pour la qualité et le créole ; streaming des réponses.
6. **Exploitation :** sauvegarde et restauration démontrées, déploiement, surveillance, revue de sécurité.

---

## 5. Où trouver le détail

| Sujet | Document |
|---|---|
| Démarrage et scénario de démo | `demo/README.md` |
| Intégration hackathon (modèle, corpus, validation, voix) | `ai-engine/docs/audit/HACKATHON_INTEGRATION_REPORT.md` |
| Diagnostic RAG et plan | `ai-engine/docs/audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md` |
| Normalisation et découpage | `ai-engine/docs/audit/RAG1_NORMALIZATION_CHUNKING_REPORT.md` |
| Gouvernance AI.3F | `ai-engine/docs/implementation/AI_3F/81` à `92`, `approvals/README.md` |
| Contrat API frontend | `frontend/README-INTEGRATION.md` |
