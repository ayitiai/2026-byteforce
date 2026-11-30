# Comparaison LLM et position d’architecture

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

**Décision :** aucune sélection finale n’est justifiée avant benchmark FR/HT, profil matériel, confidentialité et coût. Le prompt V3 nomme Qwen3-8B Instruct comme candidat local initial; c’est un candidat, pas une validation d’audit. Créer un port `LLMProvider`; n’adapter qu’un runtime pour le premier lot.

| Option | Avantages potentiels | Coûts/risques à mesurer | Rôle possible |
|---|---|---|---|
| OpenAI API | service hébergé, capacités structurées sur modèles compatibles, peu d’exploitation GPU locale | coût par tokens/modèle/outils, réseau/dépendance, rétention/région et partage données à vérifier; qualité kreyòl à tester | baseline cloud si policy autorise |
| Anthropic API | autre baseline de modèles hébergés et sorties/outils selon modèle | coûts et noms/modèles évoluent; conformité/rétention/latence et HT à mesurer | comparateur cloud |
| Google Gemini API | choix de modèles/contextes multimodaux; pages tarifaires et niveaux d’usage | prix selon modèle/mode; conditions du tier gratuit diffèrent du payant et traitement données à vérifier | comparateur cloud, pas choix implicite |
| Hugging Face Inference Providers / Endpoints | large catalogue open-weight, routage/providers ou endpoint dédié | coût par provider ou heure machine; versions, capacités JSON/tools, disponibilité et transfert données dépendent du provider | évaluation/déploiement open-model géré |
| Ollama/runtime compatible local | maîtrise données et modèle, coûts par requête sans facture token provider; Ollama annonce JSON schema et tool support pour modèles compatibles | matériel, consommation, capacité, patching, latence et débit sont à la charge du projet; compatibilité API n’implique pas comportement identique | cible locale initiale selon V3, après benchmark |

## Protocole de sélection

Comparer mêmes snapshots et prompts sur dataset validé : grounding, abstention, citations limitées aux chunks, qualité FR/HT/code-switching relue nativement, injection, p50/p95, débit, RAM/VRAM, disponibilité, coûts d’inférence + machines + opérations. Pin model ID/revision, quantification, tokenizer, runtime et prompt. Aucun fournisseur cloud ne devient source juridique. Pas de retry ou fallback silencieux vers modèle non mesuré.

## Références officielles consultées le 26 nov. 2026

Les tarifs et capacités changent; les pages sont des points de vérification, pas un calcul JuriPredict (aucune charge n’est connue) : [OpenAI pricing](https://platform.openai.com/pricing/), [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing/), [Hugging Face inference pricing](https://huggingface.co/docs/inference-providers/en/pricing), [HF Inference Endpoints pricing](https://huggingface.co/docs/inference-endpoints/pricing), [Ollama structured outputs](https://ollama.com/blog/structured-outputs), [Ollama tool support](https://ollama.com/blog/tool-support), [Claude model deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations).

Cette mission n’a pas vérifié les model cards/licences de Qwen3, Luma, embeddings ou checkpoints vocaux; ce contrôle demeure un gate avant téléchargement/déploiement. Les pages produit ne prouvent pas la qualité juridique ni la qualité kreyòl.
