# Comparaison des offres GPU pour héberger le moteur IA

**Date :** 3 décembre 2026 · **Objet :** choisir où héberger le moteur IA (FastAPI, Ollama, E5, Whisper) après le hackathon.
**Statut :** aide à la décision. Rien n'est commandé, rien n'est déployé.

**À lire avant tout :**
- **Prix.** Ils viennent d'agrégateurs tiers relevés entre septembre et décembre 2026, pas des pages officielles des fournisseurs. Ils varient et doivent être confirmés avant tout engagement. Les montants mensuels sont calculés : prix horaire × heures.
- **Latences.** Ce sont des **estimations** tirées de benchmarks publics sur des modèles voisins. Aucune n'a été mesurée sur notre pipeline.

## 1. Ce dont le moteur a besoin

| Élément | Besoin |
|---|---|
| Mémoire GPU | `qwen2.5:3b` ≈ 2 Go ; `qwen2.5:7b` ≈ 4,7 Go ; E5-small et Whisper « small » < 2 Go. **8 Go suffisent** ; 16 à 24 Go permettent d'essayer un modèle de 7 à 14 milliards de paramètres. |
| RAM et CPU | 16 Go de RAM, 4 vCPU |
| Réseau | Moteur **privé** : jamais exposé à Internet, joignable uniquement par l'API NestJS (jeton de service) |
| Base de données | Supabase est hébergé dans **AWS `us-east-1` (Virginie du Nord)**. La recherche RAG y lit les passages, d'où l'intérêt d'être dans la même région. |
| Utilisateurs | Haïti : les régions de l'est des États-Unis sont les plus proches |
| Confidentialité | Questions juridiques des utilisateurs : il faut un fournisseur à infrastructure contrôlée. Les places de marché de machines de particuliers sont à exclure. |

## 2. Offres comparées

Les montants mensuels supposent deux usages :
- **Pilote :** 8 h/jour × 22 jours = 176 h ;
- **24/7 :** 730 h.

| Fournisseur | Offre | GPU (mémoire) | Région utile | Prix horaire | Pilote / mois | 24/7 / mois | Remarques |
|---|---|---|---|---|---|---|---|
| **AWS** | `g6.xlarge` | **L4 (24 Go)** | **us-east-1, même région que Supabase** | 0,80 $ | 142 $ | 588 $ | Spot ≈ 0,56 $/h ; réservé 1 an ≈ 0,62 $/h (≈ 455 $/mois en 24/7) |
| AWS | `g4dn.xlarge` | T4 (16 Go) | us-east-1 | 0,53 $ | 93 $ | 384 $ | Carte plus ancienne, environ 2 fois plus lente que la L4 |
| Google Cloud | `g2-standard-4` | L4 (24 Go) | us-east4 (Ashburn, même zone que us-east-1) | 0,70 $ | 124 $ | 514 $ | Engagement 1 an ≈ 0,45 $/h |
| DigitalOcean | Droplet GPU | RTX 4000 Ada (20 Go) | New York / Toronto | 0,76 $ | 134 $ | 555 $ | **Facturé même éteint** : il faut détruire la machine. Stock parfois épuisé. |
| OVHcloud | Instance GPU | L4 (24 Go) | Canada (selon disponibilité) | 0,87 à 1,00 $ | 153 à 176 $ | 635 à 730 $ | Prix divergents selon les sources |
| Hetzner | `GEX44` (dédié) | RTX 4000 SFF Ada (20 Go) | Allemagne / Finlande | — | — | **≈ 184 €** fixes, plus ≈ 79 € de mise en service | Le moins cher en 24/7. Engagement mensuel. Loin de Supabase et d'Haïti. Les sources varient de 184 à 253. |
| Lambda | Instance | A10 (24 Go) | États-Unis | 1,29 $ | 227 $ | 942 $ | Cher pour notre besoin |
| Modal | Serverless (à la seconde) | L4 / T4 | États-Unis | L4 ≈ 0,80 $, T4 ≈ 0,59 $ (plus CPU et RAM) | selon l'usage réel | — | Gratuit au repos, mais **démarrage à froid** et réécriture du déploiement (pas d'Ollama tel quel) |
| RunPod | Community / Secure | RTX 4000 Ada / L4 | variable | 0,20 $ / 0,69 $ | 35 $ / 121 $ | 146 $ / 504 $ | La **Community Cloud** tourne sur des machines de tiers : **à exclure** pour des questions juridiques. Secure Cloud acceptable, mais stock souvent épuisé. |

## 3. Temps de réponse attendus (estimations, à mesurer)

| Matériel | Génération (`qwen2.5:3b`) | Réponse complète estimée |
|---|---|---|
| Portable actuel (i5-6300U, CPU) — **mesuré** | 6,4 tokens/s ; lecture du prompt 25 tokens/s | **60 à 120 s** |
| T4 (16 Go) | ≈ 40 à 60 tokens/s | ≈ 8 à 15 s |
| L4 ou RTX 4000 Ada | ≈ 80 à 120 tokens/s | **≈ 4 à 8 s** |
| L4 avec `qwen2.5:7b` | ≈ 50 tokens/s (mesure publique : Llama 8B à 51 tokens/s sur L4 avec Ollama) | ≈ 8 à 12 s |

**Bases de l'estimation :**
- Llama 3.1 8B, 4 bits, sous Ollama : environ 51 tokens/s sur L4 et 65 tokens/s sur RTX 4000 Ada ([NoctHost](https://nocthost.com/gpu-llm-speed)).
- Un modèle de 3 milliards de paramètres génère environ 1,5 à 2 fois plus vite.
- La lecture du prompt sur GPU se compte en centaines de tokens par seconde.

**Aucune mesure publique trouvée** pour `qwen2.5:3b` sur T4 ou L4 : c'est la raison de l'étape 6.1.

Avec le streaming déjà développé, le premier mot s'afficherait alors en 1 à 3 s.

## 4. Analyse

- **Même région que Supabase (AWS us-east-1, ou GCP us-east4 voisin).**
  - Chaque requête au corpus ne prend alors que quelques millisecondes.
  - Le moteur peut rester privé dans un réseau isolé : groupe de sécurité ouvert seulement à NestJS.
  - Ces régions sont aussi les plus proches d'Haïti.
- **L4 plutôt que T4.** Pour environ 0,27 $/h de plus, la L4 est environ 2 fois plus rapide, et ses 24 Go laissent de la place pour un modèle plus grand si la qualité l'exige.
- **Hetzner.** Imbattable en 24/7 (≈ 184 €/mois), mais situé en Europe : environ 90 ms par requête vers Supabase, environ 120 à 150 ms vers Haïti. C'est acceptable pour ce cas, mais il faut un engagement mensuel, une mise en service, et l'infrastructure est à gérer soi-même.
- **Serverless (Modal).** Économique si le trafic est très faible. Mais le démarrage à froid (chargement du modèle) gâche la première question, et le moteur serait à redéployer sans Ollama. À réserver à plus tard.
- **À exclure :** les machines de particuliers (RunPod Community, places de marché de type Vast.ai), car les questions juridiques des utilisateurs y transiteraient.

## 5. Recommandation

1. **Pilote après le hackathon :** **AWS `g6.xlarge` (L4) dans `us-east-1`**, à la demande, démarré seulement pendant les heures d'usage. **≈ 142 $/mois** pour 8 h/jour en semaine.
2. **Passage en 24/7 :**
   - AWS en instance réservée un an : ≈ 455 $/mois ;
   - ou, si le budget prime, **Hetzner GEX44** : ≈ 184 €/mois, en acceptant l'Europe.
3. **Repli économique :** AWS `g4dn.xlarge` (T4) : ≈ 93 $/mois en pilote, ≈ 384 $/mois en 24/7, pour environ 8 à 15 s par réponse.

## 6. Avant tout engagement

1. **Mesurer avant de payer au mois.**
   - Louer une `g6.xlarge` à la demande pendant 1 à 2 heures (≈ 2 $).
   - Y lancer nos benchmarks existants : `ai-engine/scripts/compare_llms.py` et `compare_settings.py` (qualité et temps), et `measure_stream.py` (premier mot).
   - Comparer `qwen2.5:3b` et `qwen2.5:7b`.
2. **Prérequis techniques déjà identifiés** (`SUPABASE_INTEGRATION_REVIEW.md`) :
   - rôle Supabase en lecture seule pour le RAG (B-3) ;
   - connexion TLS vérifiée du moteur vers Supabase (B-4) ;
   - feu vert AI.3F avant tout chargement du corpus (B-5).
3. **Sécurité :**
   - moteur IA et Ollama sans IP publique, ou fermés par un groupe de sécurité limité à NestJS ;
   - secrets dans le gestionnaire du fournisseur ;
   - aucun journal contenant le texte des questions.
4. **Confirmer les prix** sur les pages officielles : ce document s'appuie sur des agrégateurs.

## Sources

- RunPod : [gpus.io](https://gpus.io/en/providers/runpod), [computeprices.com](https://computeprices.com/providers/runpod), [getdeploying.com](https://getdeploying.com/runpod), [freakyjolly.com](https://freakyjolly.com/runpod-pricing/), [gpuperhour.com (RTX 4000 Ada)](https://gpuperhour.com/rent/rtx-4000-ada), [gpuperhour.com](https://gpuperhour.com/providers/runpod), [aiminingco.com](https://www.aiminingco.com/provider/runpod/rtx-4000-ada), [gputracker.dev](https://gputracker.dev/provider/runpod), [gpurentalprices.com](https://gpurentalprices.com/providers/runpod), [madebyagents.com](https://www.madebyagents.com/hardware/gpu-rental-prices)
- AWS : [doit.com g6.xlarge](https://www.doit.com/compute/compute/aws/us-east-1/g6.xlarge), [doit.com g4dn.xlarge](https://www.doit.com/compute/compute/aws/us-east-1/g4dn.xlarge), [devzero.io g6.xlarge](https://www.devzero.io/instances/aws/g6.xlarge), [devzero.io g4dn.xlarge](https://www.devzero.io/instances/aws/g4dn.xlarge), [cloudprice.net](https://cloudprice.net/aws/ec2/instances/g6.xlarge), [gpuledger.dev](https://gpuledger.dev/instances/aws/g6-xlarge/), [instancefinder.com](https://instancefinder.com/aws/i/g6.xlarge.html), [idlefy.com](https://idlefy.com/cloud-costs/aws/g4dn.xlarge/), [devzero.io blog](https://www.devzero.io/blog/ec2-instance-pricing)
- Hetzner : [dev.to](https://dev.to/jangwook_kim_e31e7291ad98/hetzner-cloud-for-ai-projects-complete-gpu-server-setup-cost-breakdown-2026-58i4), [bex.co](https://bex.co/blog/2026/08/16/hetzner-rtx-pro-6000-blackwell-self-hosting-ai-inference-cost), [promptquorum.com](https://www.promptquorum.com/local-llms/eu-cloud-gpu-gdpr-2026), [comparisonhost.com](https://www.comparisonhost.com/reports/hosting-price-snapshot), [jiaweing.com](https://jiaweing.com/blog/the-state-of-renting-gpus), [vpsdex.com](https://vpsdex.com/en/activity/gpu-vps-24gb-cost-comparison-2026/), [dohohub.com](https://dohohub.com/providers/hetzner), [webnuz.com](https://www.webnuz.com/article/2026-04-04/Hetzner%20Cloud%20for%20AI%20Projects%20%20Complete%20GPU%20Server%20Setup%20&%20Cost%20Breakdown%202026), [effloow.com](https://effloow.com/articles/hetzner-cloud-ai-gpu-server-guide-2026)
- Google Cloud : [jarvislabs.ai](https://jarvislabs.ai/blog/l4-gpu-price), [northflank.com](https://northflank.com/blog/best-nvidia-l4-gpu-cloud-providers), [vpsbenchmarks.com](https://www.vpsbenchmarks.com/gpu_plans/google_compute_engine/g2-standard-4), [sparecores.com](https://sparecores.com/server/gcp/g2-standard-4), [getdeploying.com](https://getdeploying.com/gpus/nvidia-l4), [thundercompute.com](https://www.thundercompute.com/blog/google-cloud-gpu-instances), [deploybase.ai](https://deploybase.ai/articles/google-cloud-gpu-pricing), [cloudgpuprices.com](https://cloudgpuprices.com/vendors/google-cloud), [idlefy.com](https://idlefy.com/cloud-costs/gpu/l4/), [onesourcecloud.net](https://www.onesourcecloud.net/cms/google-cloud-gpu-pricing-enterprise-ai-cost-guide.html)
- Lambda : [modal.com](https://modal.com/resources/best-cloud-platforms-rent-a10-gpus), [gpus.io](https://gpus.io/en/providers/lambda), [deploybase.ai](https://deploybase.ai/articles/lambda-cloud-gpu-pricing), [gpufinder.dev](https://gpufinder.dev/providers/lambda), [costbench.com](https://costbench.com/software/ai-gpu-cloud/lambda-labs/), [computeprices.com](https://computeprices.com/providers/lambda), [finitizer.com](https://tools.finitizer.com/gpu-rental-prices/a10), [gpucloudprices.com](https://gpucloudprices.com/gpu/a10/), [themagicofai.com](https://themagicofai.com/pricing/models/lambda-a10/), [gpuvec.com](https://gpuvec.com/providers/lambda)
- OVHcloud : [qovery.com](https://www.qovery.com/blog/best-european-gpu-clouds-self-hosting-llms-2026), [computeprices.com](https://computeprices.com/providers/ovhcloud/gpus/l4), [deploybase.ai](https://deploybase.ai/articles/ovhcloud-gpu-pricing), [gpurentalprices.com](https://gpurentalprices.com/providers/ovh), [palcloud.ai](https://palcloud.ai/providers/ovhcloud), [gputracker.dev](https://gputracker.dev/provider/ovhcloud), [aiminingco.com](https://www.aiminingco.com/provider/ovhcloud/l4), [gpu-hosting.org](https://gpu-hosting.org/ovhcloud-gpu/), [cloudgpuprices.com](https://cloudgpuprices.com/vendors/ovhcloud), [aiminingco.com catalogue](https://www.aiminingco.com/provider/ovhcloud)
- Modal : [runpod.io](https://www.runpod.io/articles/guides/top-serverless-gpu-clouds), [activepieces.com](https://www.activepieces.com/blog/modal-labs-workflow-costs-limits-and-setup-2026), [dupple.com](https://dupple.com/learn/modal-pricing), [spheron.network](https://www.spheron.network/blog/modal-gpu-pricing-2026-per-second-billing/), [continuumcode.ai](https://continuumcode.ai/guides/modal-review/), [blaxel.ai](https://blaxel.ai/blog/modal-pricing-alternatives-guide), [continuumcode.ai pricing](https://continuumcode.ai/guides/modal-pricing/), [tech-insider.org](https://tech-insider.org/gpu-cloud-providers-serverless-gpu-pricing-modal-runpod-nebius-2026/), [usagepricing.com](https://www.usagepricing.com/blueprint/modal), [budgetforge.dev](https://www.budgetforge.dev/tools/modal-pricing-2026)
- DigitalOcean : [github.com](https://github.com/gnkjpn9/digitalocean-gpu-droplets), [faun.dev](https://faun.dev/toolbox/digitalocean-gpu-droplets/), [usagepricing.com](https://www.usagepricing.com/blueprint/digitalocean), [bumpmodels.com](https://www.bumpmodels.com/resource/digitalocean-gpu-4000adax1-20gb/), [gpuperhour.com](https://gpuperhour.com/providers/digitalocean), [saaskly.com](https://saaskly.com/category/gpu-compute/digitalocean-gpu), [cloudpicked.com](https://cloudpicked.com/digitalocean-gpu-droplets-guide-en.html), [aquanode.io](https://www.aquanode.io/blog/digitalocean-gpu-droplets), [gpufinder.dev](https://gpufinder.dev/providers/digital-ocean)
- Performances : [medium.com](https://medium.com/@wltsankalpa/benchmarking-qwen-models-across-nvidia-gpus-t4-l4-h100-architectures-finding-your-sweet-spot-a59a0adf9043), [singhajit.com](https://singhajit.com/llm-inference-speed-comparison/), [abhishekkushwaha.com.np](https://abhishekkushwaha.com.np/blog/run-local-llm-benchmark), [llamaperf.com](https://llamaperf.com/engine/ollama), [nocthost.com](https://nocthost.com/gpu-llm-speed), [markaicode.com](https://markaicode.com/benchmarks/rtx-5090-tokens-per-second-benchmark/), [kunalganglani.com](https://www.kunalganglani.com/llm-benchmarks), [techfuelhq.com](https://techfuelhq.com/data/rtx-5080-llm-throughput/), [arxiv.org](https://arxiv.org/html/2608.00008v2)
