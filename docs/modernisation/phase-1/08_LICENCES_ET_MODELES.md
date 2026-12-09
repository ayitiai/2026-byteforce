# Phase 1 — Rapport 08 : licence de Qwen2.5-3B, alternatives et proposition de benchmark

Date : 9 décembre 2026 · **Aucun modèle n'a été remplacé, téléchargé ou sélectionné.** Ce rapport n'est pas un avis juridique : l'interprétation des licences doit être confirmée par un conseil.

## 1. Licence du modèle en service : `qwen2.5:3b`

### 1.1 Constats

| Source | Ce qu'elle dit | Niveau |
|---|---|---|
| `licenses/QWEN_RESEARCH_LICENSE.txt` (dépôt, version du 19 septembre 2024) | §1.i : « Non-Commercial » signifie **« for research or evaluation purposes only »**. §2.a : droits accordés **« FOR NON-COMMERCIAL PURPOSES ONLY »**. §2.b : **« If you are commercially using the Materials, you shall request a license from us »** (Alibaba Cloud) | Texte de licence (primaire) |
| Fiche Hugging Face `Qwen/Qwen2.5-3B-Instruct` | Métadonnées `license: other`, `license_name: qwen-research`, lien vers le fichier LICENSE du dépôt | Éditeur |
| Rapport technique Qwen2.5 et blog Alibaba Cloud | Les tailles 0.5B, 1.5B, 7B, 14B et 32B sont sous **Apache 2.0**. La **3B** (Qwen Research) et la **72B** (Qwen License) font exception | Éditeur |
| Registre Ollama `qwen2.5:3b` | Mentionne une « Qwen license » commune à la 3B et à la 72B : **incohérent** avec le fichier LICENSE de la 3B | Distributeur |

Autres obligations de la licence :

- §3 : en cas de redistribution des poids, fournir la licence et l'avis « Qwen is licensed under the Qwen RESEARCH LICENSE AGREEMENT… » ;
- §4.b : mention « Built with Qwen » si des sorties servent à entraîner un modèle distribué ;
- §5.c : la licence prend fin en cas d'action en contrefaçon contre l'éditeur.

### 1.2 Conclusion

- **Confirmé :** Qwen2.5-3B est sous licence **non commerciale** (recherche ou évaluation). L'audit l'avait relevé ; c'est vérifié sur le texte de la licence et sur la fiche de l'éditeur. L'indication du registre Ollama est moins précise. Le fichier LICENSE de l'éditeur prévaut.
- Une démonstration de hackathon peut relever de l'« évaluation ». **Un service ouvert au public dans un cadre commercial n'est pas couvert.** Avant tout usage commercial, il faut :
  - soit une **licence commerciale demandée à Alibaba Cloud** (§2.b) ;
  - soit un **modèle sous licence permissive**, choisi par benchmark (§3 et §4).
- Le moins coûteux à essayer est **Qwen2.5-7B-Instruct** (même famille, mêmes prompts, Apache 2.0), sous réserve du benchmark et de la VRAM.

### 1.3 Autres composants à confirmer

Les licences suivantes sont annoncées mais n'ont pas été vérifiées dans ce rapport. Il faut les relever sur la fiche officielle avant une mise en production commerciale :

- E5-small : MIT d'après le README du projet ;
- faster-whisper et les poids Whisper ;
- Ollama ;
- pgvector ;
- les dépendances npm et pip (inventaire des licences à automatiser, par exemple avec `pip-licenses` et `license-checker`).

## 2. Alternatives compatibles avec un usage commercial (aucune sélection)

| Candidat | Taille | Licence (source) | Conditions notables | Statut de vérification |
|---|---|---|---|---|
| Qwen2.5-7B / 14B-Instruct | 7B / 14B | Apache 2.0 (rapport technique, blog éditeur) | Aucune restriction d'usage ; préserver la notice | Éditeur |
| Qwen3-4B / 8B / 14B | 4B à 14B | Apache 2.0 (blog Qwen3, avril 2025) | Mode « réflexion » à désactiver ou borner. Attention : toutes les versions « Qwen3.x » ne sont pas sous Apache (certaines grandes variantes ont une licence propre) | Éditeur, à reconfirmer par fiche |
| Mistral Small 3.2 (24B, 2506) | 24B | Apache 2.0 (sources secondaires ; fiche officielle à relire) | Le modèle est **déprécié sur l'API Mistral** (avril 2026) ; les poids restent publiés | À confirmer |
| Phi-4-mini-instruct | 3,8B | MIT (fiche Hugging Face) | Une diffusion par un tiers (NVIDIA NIM) ajoute ses propres conditions : utiliser les poids d'origine | Éditeur |
| Llama 3.2 3B-Instruct | 3B | Llama 3.2 Community License | Usage commercial permis ; licence spéciale au-delà de 700 millions d'utilisateurs mensuels ; attribution « Built with Llama » ; politique d'usage acceptable | Texte de licence (famille 3.2) |
| Gemma 3 (4B / 12B) | 4B / 12B | Gemma Terms of Use | Usage commercial permis, mais politique d'usages interdits et conditions propres : **relecture juridique nécessaire** | Non vérifié dans ce rapport |
| API Claude (`claude-haiku-5-5`, `claude-sonnet-5-5`) | — | Conditions commerciales de l'API | Données envoyées à un tiers ; déjà intégré au post-traitement | Contrat fournisseur |

**Aucun de ces modèles n'a de qualité mesurée en créole haïtien ou en droit haïtien.** Les classements généraux ne permettent pas de choisir. Seul le benchmark sur des questions juridiques validées peut le faire (décision du 9 décembre).

## 3. Protocole de benchmark (rappel de l'audit 04 §8, précisé)

- **Jeu :**
  - `retrieval_gold_v2`, environ 150 cas relus par un juriste et un locuteur natif (rapport 06, R1) ;
  - plus un jeu muté pour évaluer le vérificateur (rapport 07, §5).
  - **Tant que ce jeu n'est pas relu, le benchmark ne doit pas être lancé** : un classement sur un jeu non validé n'aurait pas de valeur.
- **Génération isolée :** mêmes passages fournis à chaque modèle (recherche figée sur la version de corpus de référence).
- **Métriques :**
  - article attendu cité ;
  - précision des citations ;
  - **affirmations soutenues** (vérificateur et annotation humaine de 50 réponses par modèle) ;
  - abstention correcte et abstention à tort ;
  - JSON valide ;
  - latence p50 et p95 ;
  - VRAM maximale ;
  - qualité du créole notée de 1 à 5 par un locuteur natif.
- **Candidats proposés :**
  - `qwen2.5:3b` (référence) ;
  - Qwen2.5-7B ;
  - Qwen3-8B ;
  - Qwen3-14B ;
  - Phi-4-mini ;
  - Mistral Small 3.2 (si la licence est confirmée) ;
  - une API (Claude Haiku) comme plafond de qualité.
- **Règle de décision (proposée) :** retenir le plus petit modèle sous licence permissive qui remplit trois conditions :
  - pas pire que la référence sur l'article attendu cité ;
  - au moins 10 points de plus sur les affirmations soutenues ;
  - p95 ≤ 12 s sur le GPU cible.

## 4. Proposition de coût — **à autoriser séparément**

Hypothèses :

- environ 150 cas × 3 répétitions × environ 10 s ≈ 1,3 h de génération par modèle, plus le chargement ;
- 6 modèles locaux ;
- 2 h pour le juge du vérificateur ;
- 30 % de marge.

| Poste | Volume | Prix unitaire (à revérifier le jour de la commande) | Estimation |
|---|---|---|---|
| GPU 24 Go (L4 ou RTX 4000 Ada / A5000), **Secure Cloud** | ≈ 12 h | L4 ≈ 0,70 à 0,80 $/h (relevés tiers du 3 décembre 2026, `docs/architecture/GPU_HOSTING_COMPARISON.md`) ; RTX 4000 Ada en Secure Cloud : prix à relever | **≈ 10 $** |
| Option GPU 48 Go (pour Mistral Small 24B avec un long contexte) | ≈ 3 h | ≈ 1 à 2 $/h (non vérifié) | ≈ 3 à 6 $ |
| Stockage réseau pour les poids (environ 60 Go) | 1 semaine | Selon le fournisseur | < 5 $ |
| API Claude (plafond de qualité et juge J3) | ≈ 450 réponses + 450 vérifications ≈ 2 millions de jetons | Grille officielle à relever | À chiffrer le jour même |
| **Plafond demandé (GPU)** | | | **50 $**, arrêt automatique des pods à la fin |
| Annotation humaine (juriste et locuteur natif) | 50 réponses × 7 modèles + relecture du jeu | Hors GPU | **Poste dominant**, à chiffrer avec l'équipe |

Conditions proposées :

- pods créés et arrêtés par script ;
- aucune donnée utilisateur réelle ;
- jeu d'évaluation uniquement ;
- résultats versionnés dans le dépôt ;
- **aucun changement du modèle servi** sans décision distincte après lecture des résultats.

## 5. Sources consultées (9 décembre 2026)

- Texte de licence : `licenses/QWEN_RESEARCH_LICENSE.txt` (dépôt).
- [Qwen2.5-3B-Instruct, fiche et métadonnées](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct/raw/main/README.md) · [Qwen2.5-3B, historique du fichier LICENSE](https://huggingface.co/Qwen/Qwen2.5-3B/commits/main/LICENSE).
- [Rapport technique Qwen2.5](https://arxiv.org/html/2412.15115v1) · [Blog Alibaba Cloud, Qwen2.5](https://www.alibabacloud.com/blog/601786) · [Registre Ollama, qwen2.5:3b](https://registry.ollama.ai/library/qwen2.5:3b).
- [Blog Qwen3](https://qwenlm.github.io/blog/qwen3/) · [Simon Willison, Qwen 3](https://simonwillison.net/2025/Apr/29/qwen-3/) · [eWeek, licences Qwen3.8](https://www.eweek.com/news/alibaba-qwen3-8-27b-license-apac-china/).
- [Mistral Small 3.2, fiche Hugging Face](https://huggingface.co/mistralai/Mistral-Small-3.2-24B-Instruct-2506) · [Mistral, documentation du modèle](https://docs.mistral.ai/models/model-cards/mistral-small-3-2-25-06) · [VentureBeat](https://venturebeat.com/ai/mistral-just-updated-its-open-source-small-model-from-3-1-to-3-2-heres-why).
- [Phi-4-mini-instruct, fiche Hugging Face](https://huggingface.co/microsoft/Phi-4-mini-instruct/blob/main/README.md) · [NVIDIA, fiche du modèle](https://build.nvidia.com/microsoft/phi-4-mini-instruct/modelcard).
- [Llama 3.2, licence (Meta)](https://raw.githubusercontent.com/meta-llama/llama-models/refs/heads/main/models/llama3_2/LICENSE) · [Llama 3.2, page licence](https://developer.meta.com/ai/llama3_2/license/).
