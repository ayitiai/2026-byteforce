# Script de démonstration jury — JuriPredict (6 à 7 minutes)

**Rôles :**
- **M3**, chef de projet : narration, ouverture et conclusion ;
- **M1**, backend et frontend : manipule l'interface ;
- **M2**, moteur IA : explique la recherche et les garde-fous.

**Principe :** les réponses prennent 70 à 90 s sur ce portable sans GPU. **On ne meuble pas le silence, on l'utilise** : chaque attente sert à expliquer ce qui se passe.

## Préparation (T-15 min)

1. Lancer les quatre services (`demo/README.md` §2), puis `bash demo/check-demo.sh`. Tout doit être `[OK]`.
2. Se connecter sur `http://localhost:5174/assistant` et choisir le mode **Pro**, corpus « Tous les textes ».
3. **Répétition générale :** poser une fois les questions 1, 2 et 3 ci-dessous.
   - Elles restent dans l'historique : c'est le **plan B**, voir plus bas.
   - Ollama garde en cache le prompt de la dernière question posée.
4. Ouvrir une **nouvelle conversation** vide pour le passage devant le jury.
5. Tester le micro du portable : autoriser l'accès dans le navigateur, faire un essai de dictée.
6. Mettre le portable sur secteur et désactiver la mise en veille.

## Déroulé

| Temps | Qui | Action à l'écran | À dire (résumé) |
|---|---|---|---|
| 0:00–0:40 | M3 | Page d'accueil de l'assistant | « En Haïti, accéder au texte exact de la loi est difficile : documents dispersés, scans du *Moniteur*, créole et français. JuriPredict répond aux questions juridiques **en citant l'article exact**, et dit quand il ne sait pas. » |
| 0:40–0:55 | M1 | Saisit la question 1 et l'envoie | **Q1 :** « Quelles sont les conditions constitutionnelles pour être élu Président de la République d'Haïti ? » |
| 0:55–2:20 | M2 | Montre l'indicateur d'attente (phase et secondes écoulées) | « Tout tourne **sur ce portable**, sans cloud. La question est d'abord convertie en vecteur (E5), puis on combine recherche sémantique et recherche plein texte, et on fusionne les classements. La question cite la Constitution : on cherche donc dans la Constitution. Les 4 meilleurs passages sont donnés à un modèle Qwen local, qui doit répondre **uniquement** à partir d'eux, en citant [1], [2]. Le serveur vérifie ensuite chaque citation. Ce portable n'a pas de GPU : c'est pour ça que ça prend environ 1 min 30. » |
| 2:20–3:05 | M1 | Montre la réponse, puis ouvre la source [1] | Conditions de l'article 135, avec page PDF et extrait. **Lire l'avertissement :** « le système signale lui-même que l'article 135 a été modifié par la loi constitutionnelle de 2011, et que la version indexée est celle de 1987. On ne présente jamais un texte comme le droit en vigueur sans le dire. » |
| 3:05–3:20 | M1 | Saisit la question 2 | **Q2 (hors corpus) :** « Quelles sont les conditions légales du divorce en France ? » |
| 3:20–3:45 | M2 | Réponse immédiate d'abstention | « Le droit français n'est pas dans notre corpus. Le système **refuse de répondre au lieu d'inventer** : c'est voulu, et c'est instantané, car cette règle ne passe pas par le modèle. » |
| 3:45–4:00 | M1 | Clique sur le micro et pose à voix haute la question 3 | **Q3 (voix) :** « Quelle est la peine prévue pour le vol ? » La transcription locale (Whisper) apparaît dans le champ en environ 5 s, puis M1 l'envoie. |
| 4:00–5:15 | M3 | Pendant l'attente | « La transcription vocale tourne aussi en local, ce qui compte pour la confidentialité et pour les personnes qui préfèrent parler plutôt qu'écrire. **Point important sur le Code pénal :** le décret de 2020 a été publié, mais il n'est pas en vigueur. Il a été révisé en 2025, et l'entrée en vigueur est annoncée pour 2027. Nous l'avons vérifié et documenté : regardez comment le système le présente. » |
| 5:15–5:45 | M1 | Montre la réponse Q3 | La réponse commence par « Selon le Code pénal de 2020 (décret publié mais non en vigueur…) », avec un avertissement dédié. Cliquer sur « Lire à voix haute ». |
| 5:45–6:30 | M3 | Retour au haut de la page | « Ce que nous démontrons : réponses sourcées, abstention honnête, statut juridique des textes affiché, voix, et tout cela en local. La prochaine étape : indexer l'amendement de 2011 et le Code pénal révisé une fois les textes officiels obtenus, puis faire valider le corpus par notre conseiller juridique avant toute mise en production. Merci. » |

## Plans B

| Incident | Réaction |
|---|---|
| Réponse non arrivée à 2:30 | M3 continue l'explication. Si rien n'arrive à 3:00, ouvrir dans l'historique la conversation de répétition : « voici la même question posée il y a quinze minutes, avec le même système ». **Ne jamais présenter une réponse ancienne comme instantanée.** |
| Erreur 401 (session expirée) | Se reconnecter. Le message d'erreur explicite fait partie de la démonstration de sécurité. |
| Micro refusé ou bruit de salle | Taper la question Q3 au clavier : « la dictée vocale fonctionne en local, la salle est trop bruyante ». |
| Réponse imparfaite (erreur OCR, paraphrase) | Le reconnaître : « le texte vient d'un OCR non relu, c'est pour ça que chaque réponse renvoie à la page du PDF ». |
| Service en panne | `bash demo/check-demo.sh` indique lequel. Relancer le script correspondant : le moteur IA redémarre en environ 30 s. |

## À ne pas faire

- Annoncer que les réponses sont juridiquement validées : elles **ne le sont pas**, aucune revue juridique n'a été faite.
- Présenter le Code pénal de 2020 comme le droit pénal applicable.
- Poser des questions de droit civil, de procédure, de fiscalité ou de travail : ces domaines sont hors corpus. L'abstention est correcte, mais elle coûte du temps.
- Ouvrir la démo en créole : la fonctionnalité est expérimentale, environ 135 s, et la réponse est souvent mêlée de français.
