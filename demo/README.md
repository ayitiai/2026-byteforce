# JuriPredict — démonstration locale (hackathon)

Cette démonstration fait tourner tout le système **sur un seul poste**. Le corpus n'est **pas vérifié juridiquement** et chaque réponse le signale. Rien n'est déployé en production.

| Composant | Rôle | Adresse |
|---|---|---|
| PostgreSQL 17 + pgvector (Docker, conteneur `juripredict-demo-pg`) | Index de démo, schéma `demo` séparé | `127.0.0.1:55433` |
| Ollama + `qwen2.5:3b` | Génération des réponses, en local | `127.0.0.1:11434` |
| Moteur IA FastAPI (privé) | Recherche hybride, génération, transcription Whisper | `127.0.0.1:8000` |
| API NestJS (publique) | Authentification Supabase, vérification des citations | `localhost:3000` |
| Frontend React | Interface de démonstration | `http://localhost:5174` |

Le statut de gouvernance AI.3F reste `AI_3F_BLOCKED_APPROVAL`. Le schéma `demo` interdit, par contraintes `CHECK`, tout statut « revu » ou « vérifié ».

## 1. Prérequis (déjà installés sur le poste de démo)

- Docker Desktop, Ollama avec le modèle `qwen2.5:3b`, Tesseract (installé pour l'OCR, inutile pendant la démo).
- Environnement Python du moteur IA (`ai-engine/.venv`, versions dans `ai-engine/requirements-demo.txt`) ; modèle E5-small en cache local et Whisper « small » dans le dossier indiqué par `AI_ENGINE_WHISPER_MODEL` (téléchargement : `bash demo/download-whisper.sh`).
- Fichier `.env.demo` à la racine du dépôt (non versionné : mot de passe de la base locale, jeton de service du moteur IA).
- Un compte Supabase existant pour se connecter dans l'interface (`/api/v1/answers` exige l'authentification).

## 2. Démarrage (Git Bash, un terminal par commande)

```bash
bash demo/start-infra.sh       # démarre la base de démo et vérifie Ollama + le modèle
bash demo/start-ai-engine.sh   # moteur IA privé (attendre « Application startup complete »)
bash demo/start-backend.sh     # API NestJS (attendre « Nest application successfully started »)
bash demo/start-frontend.sh    # interface sur http://localhost:5174
```

Ouvrir `http://localhost:5174/assistant`, se connecter, choisir le mode **Pro**.

## 3. Scénario de démonstration

1. **Question juridique (français).** « Quelles sont les conditions pour être élu Président de la République ? » avec le corpus Constitution.
   - Attendu : réponse fondée sur l'article 135, avec citations numérotées.
   - Bandeau « Mode démonstration : corpus non vérifié juridiquement ».
   - Durée : **environ 1 à 2,5 minutes** (modèle sur CPU).
2. **Citations traçables.** Ouvrir une source : document, article, page PDF, extrait, statut « à vérifier », lien vers le PDF officiel de la DGB pour la Constitution.
3. **Code pénal.** « Comment la loi pénale doit-elle être interprétée ? » (article 4).
4. **Abstention.** « Quelle est la procédure de divorce par consentement mutuel en France ? » : le système doit dire qu'il ne peut pas répondre de façon fiable, sans inventer.
5. **Question vocale.** Cliquer sur le micro, poser la question à voix haute, arrêter. Le texte transcrit localement par Whisper apparaît dans le champ ; l'envoyer.
6. **Lecture audio.** Sur la réponse, bouton « Lire à voix haute » (synthèse vocale du navigateur).

## 4. Limites à annoncer honnêtement

- **Corpus non vérifié :**
  - la Constitution de 1987 vient d'une couche texte OCR dégradée ; l'amendement de 2011 n'est pas indexé ;
  - le Code pénal de 2020 vient d'un OCR automatique non relu, et son applicabilité n'est pas vérifiée : le registre du corpus mentionne une révision de 2025 et un report d'entrée en vigueur.
- **Attribution des articles du Code pénal :** elle est déduite de la mise en page (colonnes). 142 passages restent « article non identifié ».
- **Petit modèle local (3 milliards de paramètres) :**
  - il peut paraphraser imparfaitement ou ajouter des éléments issus d'autres passages cités ;
  - un article mentionné sans être cité est signalé par un avertissement.
- **Créole haïtien :**
  - la question est traduite en français par le modèle pour la recherche ;
  - la qualité des réponses en créole et de la transcription vocale en créole **n'a pas été validée** par un locuteur natif.
- **Lecture audio :** elle utilise la voix du navigateur, sans voix créole dédiée.
- **Pas de streaming :** la réponse s'affiche quand elle est complète.
- **Reranker bge désactivé :** il prend environ 60 s par question sur ce CPU.

## 5. Arrêt

Fermer les quatre terminaux (Ctrl+C), puis `docker stop juripredict-demo-pg`. L'index est conservé dans le volume Docker `juripredict-demo-pgdata`.

## 6. Reconstruire l'index

```bash
set -a; . ./.env.demo; set +a; cd ai-engine
.venv/Scripts/python.exe scripts/build_demo_index.py constitution-haiti-1987 penal-code-2020:layout
```

Les artefacts OCR utilisés sont dans `ai-engine/data/document-artifacts/penal-code-2020/run-20261130-ocr*/` ; les PDF sources sont vérifiés par SHA-256 avant toute indexation.
