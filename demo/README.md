# JuriPredict — démonstration locale (hackathon)

Cette démonstration fait tourner tout le système **sur un seul poste**. Le corpus n'est **pas vérifié juridiquement**, et chaque réponse le signale. Rien n'est déployé en production.

| Composant | Rôle | Adresse |
|---|---|---|
| PostgreSQL 17 + pgvector (Docker, conteneur `juripredict-demo-pg`) | Index de démo, dans un schéma `demo` séparé | `127.0.0.1:55433` |
| Ollama + `qwen2.5:3b` | Génération des réponses, en local, sur CPU | `127.0.0.1:11434` |
| Moteur IA FastAPI (privé) | Recherche hybride, génération, transcription Whisper | `127.0.0.1:8000` |
| API NestJS (publique) | Authentification Supabase, vérification des citations | `127.0.0.1:3000` |
| Frontend React | Interface de démonstration | `http://localhost:5174` |

Le statut de gouvernance AI.3F reste `AI_3F_BLOCKED_APPROVAL`. Le schéma `demo` interdit, par des contraintes `CHECK`, tout statut « revu » ou « vérifié ».

**Documents liés :**
- `JURY_DEMONSTRATION_SCRIPT.md` : déroulé minuté ;
- `JURY_QA.md` : questions probables du jury ;
- `TECHNICAL_ARCHITECTURE.md` : schémas ;
- `../docs/hackathon/02_STABILIZATION_REPORT.md` : mesures et état de préparation.

## 1. Prérequis (déjà installés sur le poste de démo)

- **Outils :** Docker Desktop, Ollama avec le modèle `qwen2.5:3b`, Tesseract (utilisé pour l'OCR, inutile pendant la démo).
- **Moteur IA :** environnement Python `ai-engine/.venv` (versions dans `ai-engine/requirements-demo.txt`).
  - Modèle E5-small en cache local.
  - Whisper « small » dans le dossier indiqué par `AI_ENGINE_WHISPER_MODEL` (téléchargement : `bash demo/download-whisper.sh`).
- **Fichier `.env.demo`** à la racine du dépôt. Il n'est pas versionné : il contient le mot de passe de la base locale et le jeton de service du moteur IA.
- **Un compte Supabase existant**, pour se connecter dans l'interface : `/api/v1/answers` exige l'authentification. Un visiteur non connecté reçoit un message 401 explicite.

## 2. Démarrage (Git Bash, un terminal par commande)

```bash
bash demo/start-infra.sh       # base de démo, puis vérification d'Ollama et du modèle
bash demo/start-ai-engine.sh   # moteur IA privé ; attendre « demo_warm_up done » (~25 s)
bash demo/start-backend.sh     # API NestJS ; attendre « Nest application successfully started »
bash demo/start-frontend.sh    # interface sur http://localhost:5174
bash demo/check-demo.sh        # contrôle final, sans rien modifier : tout doit être [OK]
```

Au démarrage, le moteur IA charge E5 et Qwen en arrière-plan. La première question ne paie donc pas ce temps : 34 s d'embedding évités. Qwen reste en mémoire 30 minutes après chaque question (`AI_ENGINE_OLLAMA_KEEP_ALIVE`).

Ensuite :
1. ouvrir `http://localhost:5174/assistant` ;
2. se connecter ;
3. choisir le mode **Pro**.

**Répétition :** poser une fois chaque question du scénario 15 minutes avant de passer. Ollama garde en cache le prompt de la dernière question : une question identique, reposée juste après, répond en **environ 30 s au lieu de 85–90 s**.

## 3. Scénario de démonstration

Le déroulé minuté est dans `JURY_DEMONSTRATION_SCRIPT.md`.

1. **Question constitutionnelle.** « Quelles sont les conditions constitutionnelles pour être élu Président de la République d'Haïti ? »
   - Attendu : réponse fondée sur l'article 135, avec citation numérotée.
   - Avertissements attendus :
     - bandeau « Mode démonstration » ;
     - « article 135 dans sa version de 1987, modifié par la loi constitutionnelle de 2011 ».
   - Durée mesurée : **85–90 s** pour une première fois, **31 s** pour une question répétée.
2. **Citations traçables.** Ouvrir la source : document, article, page PDF, extrait, statut « à vérifier », lien vers le PDF de la DGB.
3. **Code pénal.** « Quelle est la peine prévue pour le vol ? »
   - La réponse commence par « Selon le Code pénal de 2020 (décret publié mais non en vigueur…) ».
   - Elle porte l'avertissement `not_in_force`.
   - Durée mesurée : 72 s.
4. **Hors corpus.** « Quelles sont les conditions légales du divorce en France ? » : abstention **immédiate**, sans contenu inventé.
5. **Question vocale.** Cliquer sur le micro, poser la question, arrêter. Le texte transcrit localement par Whisper apparaît dans le champ, en environ 5 s pour 4 s d'audio. Il faut ensuite l'envoyer.
6. **Lecture audio.** Sur la réponse, bouton « Lire à voix haute » (synthèse vocale du navigateur).

**À éviter devant le jury :**
- les suggestions d'accueil « contrat selon le droit civil » et « procédure judiciaire », hors corpus ;
- le créole en ouverture : à présenter seulement comme fonctionnalité expérimentale (environ 135 s).

## 4. Comportements de fiabilité (déterministes, hors du modèle)

| Situation | Comportement |
|---|---|
| Question visant un autre pays (France, Canada, États-Unis…) | Abstention sans appel au modèle |
| Question qui nomme un seul corpus (« constitution… », « pénal, peine, vol, crime… ») | Recherche limitée à ce corpus |
| Recherche globale | Meilleurs passages **de chaque** corpus, pour éviter que les longues pages OCR du Code pénal masquent la Constitution |
| Source du Code pénal citée | Phrase d'introduction « décret publié mais non en vigueur », plus l'avertissement `not_in_force` |
| Article constitutionnel cité parmi ceux modifiés en 2011/2012 | Avertissement `amended_article`. La liste vient de l'OCR du *Moniteur* n° 96, non relue par un juriste. |
| Article mentionné mais absent des passages cités | Avertissement `unsupported_reference`, statut « partiel » |
| Modèle sans source exploitable | Abstention (`insufficient_evidence`) |

## 5. Limites à annoncer honnêtement

- **Corpus non vérifié :**
  - **Constitution :** texte original de 1987, issu d'une couche texte OCR dégradée. L'amendement de 2011 (publié en 2012) n'est pas indexé.
  - **Code pénal :** décret de 2020 **publié mais non en vigueur** au 1er décembre 2026, selon les sources consultées. Il a été révisé par un décret adopté le 24 juin 2025, absent du corpus. L'entrée en vigueur des codes révisés est annoncée pour le 1er janvier 2027. Le texte vient d'un OCR automatique non relu.
- **Attribution des articles du Code pénal :** elle est déduite de la mise en page (colonnes). 150 passages restent « article non identifié ».
- **Petit modèle local (3 milliards de paramètres) :**
  - il peut paraphraser imparfaitement ;
  - il recopie les erreurs OCR du texte, par exemple « fiaitien » pour « haïtien ».
- **Créole haïtien :**
  - la question est traduite en français pour la recherche ;
  - la réponse mélange souvent créole et texte d'article en français : l'avertissement « réponse présentée en français » s'affiche alors ;
  - qualité non validée par un locuteur natif.
- **Pas de streaming :** la réponse s'affiche une fois complète. Pendant l'attente, l'interface montre la phase en cours et le temps écoulé.
- **Reranker bge désactivé :** il prend environ 60 s par question sur ce CPU.

## 6. Réglages (variables de `.env.demo`, toutes facultatives)

| Variable | Défaut | Effet |
|---|---|---|
| `AI_ENGINE_OLLAMA_KEEP_ALIVE` | `30m` | Durée de maintien de Qwen en mémoire |
| `AI_ENGINE_DEMO_TOP_K` | `4` | Passages fournis au modèle |
| `AI_ENGINE_DEMO_FIRST_PASSAGE_CHARS` | `1200` | Longueur maximale du meilleur passage (l'article 135 fait 1 174 caractères) |
| `AI_ENGINE_DEMO_PASSAGE_CHARS` | `600` | Longueur maximale des autres passages |

## 6 bis. Réponses progressives (streaming)

**Activation.** Le streaming est désactivé par défaut. Pour l'activer, ajouter `AI_STREAMING_ENABLED=true` à `.env.demo`, ou lancer `AI_STREAMING_ENABLED=true bash demo/start-backend.sh`. Pour le désactiver, relancer le backend sans cette variable. L'interface revient alors d'elle-même à la route classique, aucun autre changement n'est nécessaire.

**Ce que voit l'utilisateur :**
- Les étapes s'affichent dès la première seconde : recherche des articles, lecture par le modèle, vérification des citations.
- Le texte apparaît pendant sa rédaction, dans un cadre pointillé marqué « texte provisoire, citations non vérifiées ». Les marqueurs de sources y sont masqués.
- La réponse finale validée remplace ensuite ce cadre, avec ses citations vérifiées et ses avertissements juridiques.
- Une coupure en cours de route affiche une erreur avec « Réessayer », jamais une réponse partielle.

**Mesures sur ce portable** (questions jamais posées) :
- le premier texte arrive à 32-46 s, au lieu de 64-68 s sans streaming ;
- le temps total est inchangé.

## 6 ter. Voix créole (Lambbi)

**Activation.** Ajouter `LAMBBI_API_KEY=lb_…` à `.env.demo`. Cette clé reste côté serveur. Puis relancer le backend.

**Ce qui change :**
- « Lire à voix haute » lit les réponses **en créole** avec une voix créole Lambbi.
- La dictée en créole passe par Lambbi.
- Le français reste sur la voix du navigateur et sur Whisper.

**En cas de panne Lambbi** (crédit épuisé, limite atteinte, service indisponible) : la lecture repasse sur la voix du navigateur, et la dictée sur Whisper.

**Coût et limites :**
- 3 minutes gratuites, puis forfait payant ;
- limites partagées par tout le serveur : 90 lectures et 30 dictées par 10 minutes ;
- répéter la même réponse ne coûte rien, grâce au cache.

**Délai de la voix.** Mesuré : 56 à 71 s au démarrage à froid, alors que la génération elle-même prend environ 3 s. L'interface prévient l'utilisateur. Le serveur attend jusqu'à 120 s (`LAMBBI_REQUEST_TIMEOUT_MS`).

**Astuce.** Lancer une lecture créole juste avant de passer devant le jury, pour « réveiller » le service.

## 6 quater. Traduction créole (OpenAI)

**Activation.** Il suffit que `OPENAI_API_KEY` soit présent dans `.env.demo`. La clé est lue par le moteur IA seulement.

**Fonctionnement.** Le modèle local rédige en français, puis la réponse validée est traduite en créole. La question en créole est traduite en français pour la recherche. Le modèle est `gpt-5.4-mini-2026-03-17`, modifiable avec `OPENAI_TRANSLATION_MODEL`.

**Ce qui est envoyé à OpenAI :** uniquement la question et la réponse. Ni identité, ni document joint, ni passage du corpus. Les données ne sont pas conservées pour l'entraînement (`store: false`).

**Contrôles.** Une traduction qui perd un marqueur `[n]` ou un nombre est refusée. Le modèle local prend alors le relais, puis, en dernier recours, la réponse s'affiche en français avec un avertissement.

**Prérequis.** Le compte OpenAI doit avoir du **crédit**. Sans crédit, l'API répond `429 insufficient_quota` et le moteur utilise la traduction locale.

## 6 quinquies. Conversation vocale

**Activation.** `VITE_VOICE_ENABLED=true` est défini dans `demo/start-frontend.sh`. Le bouton de conversation vocale ouvre le panneau.

**Déroulement d'un tour :**
1. vous parlez ;
2. après une pause d'environ 1,5 s, la question est transcrite (créole : Lambbi ; français : OpenAI) ;
3. JuriPredict répond avec ses sources et ses garde-fous ;
4. la réponse est lue à voix haute (créole : Lambbi ; français : OpenAI) ;
5. l'écoute reprend.

OpenAI ne rédige jamais la réponse : il sert seulement à écouter et à parler.

**Durée.** Comptez 1 à 2 minutes par tour sur ce portable. Le micro est coupé pendant ce temps.

**Secours.**
- Transcription : sans crédit OpenAI ou Lambbi, Whisper local transcrit.
- Lecture : la voix du navigateur prend le relais.
- Au 3 décembre 2026, le compte OpenAI n'a **plus de crédit** (`credit_balance_exhausted`). Le français passe donc par Whisper et la voix du navigateur.

**Dictée** (bouton micro du compositeur) : inchangée. Le créole passe par Lambbi, le français par Whisper local.

## 7. Arrêt

Fermer les quatre terminaux (Ctrl+C), puis lancer `bash demo/stop-demo.sh` : sous Windows, des processus `node` ou `python` restent parfois actifs sur les ports 5174, 3000 ou 8000 et empêchent le redémarrage. Lancer `bash demo/stop-demo.sh` avant de relancer la démo. Pour arrêter la base, lancer `docker stop juripredict-demo-pg`. L'index est conservé dans le volume Docker `juripredict-demo-pgdata`.

**Analyse de documents.** Elle est désactivée pour le jury (`VITE_DOCUMENT_ANALYSIS=false` dans `start-frontend.sh`) : un test a produit un raisonnement juridique faux. Pour la réactiver, retirer cette variable.

## 8. Reconstruire l'index

```bash
set -a; . ./.env.demo; set +a; cd ai-engine
.venv/Scripts/python.exe scripts/build_demo_index.py constitution-haiti-1987 penal-code-2020:layout
```

Les PDF sources sont vérifiés par SHA-256 avant toute indexation. Les artefacts OCR utilisés sont dans `ai-engine/data/document-artifacts/penal-code-2020/run-20261130-ocr*/`.

**Évaluation de la recherche** (sans le modèle) : `scripts/validate_demo_rag.py` et `scripts/eval_global_retrieval.py`.
