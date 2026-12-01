# Questions probables du jury — réponses préparées

Chaque réponse ne s'appuie que sur ce qui a été mesuré ou vérifié. Si une question dépasse ce cadre, dire : « nous ne l'avons pas mesuré ».

## Produit et utilité

**1. À qui sert JuriPredict ?**
Aux citoyens, étudiants, journalistes et praticiens qui ont besoin de retrouver rapidement **le texte exact** d'une disposition du droit haïtien, avec sa référence (article, page du PDF). Ce n'est pas un avocat : chaque réponse le rappelle.

**2. Qu'est-ce qui vous distingue d'un ChatGPT ?**
Trois choses :
- la réponse ne peut citer **que** des passages du corpus haïtien, retrouvés par notre recherche, et le serveur vérifie chaque citation ;
- hors corpus, le système **s'abstient** au lieu d'inventer ;
- le statut juridique du texte est affiché : non vérifié, non en vigueur, article modifié.

Et tout tourne en local, sans envoyer les questions à un service externe.

**3. Quels textes couvrez-vous ?**
- La Constitution de 1987 (460 passages indexés).
- Le Code pénal de 2020 (1 011 passages), présenté comme **texte publié non en vigueur**.

L'amendement constitutionnel de 2011 et le Code pénal révisé de 2025 ne sont pas encore indexés.

**4. Pourquoi indexer un Code pénal qui n'est pas en vigueur ?**
C'est le texte pénal le plus récent publié au *Moniteur* dont nous disposons, et il sera la base des codes révisés. Il est présenté comme référence historique :
- chaque réponse commence par « Selon le Code pénal de 2020 (décret publié mais non en vigueur…) » ;
- un avertissement dédié s'affiche.

Le Code pénal révisé sera indexé dès que le texte officiel sera obtenu.

## Fiabilité et risques

**5. Comment évitez-vous les hallucinations ?**
Par plusieurs garde-fous, dont la plupart ne dépendent pas du modèle :
1. une question sur le droit d'un autre pays entraîne l'abstention sans appel au modèle ;
2. le modèle reçoit 4 passages numérotés et doit répondre en JSON en citant ses sources ;
3. le serveur rejette toute source non fournie ;
4. un article mentionné mais non cité déclenche un avertissement ;
5. une réponse sans source utilisable entraîne l'abstention.

Le risque n'est pas nul : un petit modèle peut mal paraphraser. C'est pourquoi chaque réponse renvoie à la page du PDF.

**6. Que se passe-t-il si la question est hors sujet ?**
Démontré pendant la présentation : « divorce en France » donne une abstention immédiate. Pour une question haïtienne hors corpus (droit civil, par exemple), le modèle reçoit des passages sans rapport et doit déclarer l'insuffisance des preuves.

**7. Vos réponses sont-elles juridiquement validées ?**
**Non.** Aucune revue par un juriste n'a encore eu lieu.
- Notre conseiller juridique (R-JUR) a un rôle consultatif.
- Le corpus est marqué « non vérifié », et la base de démonstration interdit techniquement tout statut « vérifié ».
- La gouvernance du projet bloque le passage en production tant que les validations ne sont pas signées.

**8. Comment savez-vous que le Code pénal de 2020 n'est pas en vigueur ?**
Nous avons constitué un registre de vérification documentaire (27 éléments de preuve), en recoupant les publications officielles et la presse :
- le décret de 2020 prévoyait une entrée en vigueur à 24 mois, qui n'a pas eu lieu ;
- des décrets révisés ont été adoptés le 24 juin 2025 ;
- l'entrée en vigueur des codes révisés est annoncée pour le 1er janvier 2027.

Ce registre lui-même n'est pas validé par un juriste.

**9. La Constitution que vous citez est-elle la version en vigueur ?**
C'est le texte original de 1987. La loi constitutionnelle de 2011 (publiée au *Moniteur* n° 96 du 19 juin 2012) a modifié une cinquantaine de dispositions, dont l'article 135. Quand un article concerné est cité, le système l'indique explicitement. Indexer l'amendement est la prochaine étape.

**10. Et l'OCR ? Les textes sont-ils exacts ?**
Non garantis. Les textes viennent de scans :
- les erreurs restent visibles (« fiaitien » pour « haïtien ») ;
- nous ne corrigeons jamais le texte juridique automatiquement : la normalisation ne modifie ni lettres ni chiffres ;
- chaque citation donne la page du PDF pour vérification ;
- l'intégrité des PDF sources est contrôlée par empreinte SHA-256.

## Technique

**11. Quelle architecture ?**
React, puis une API publique NestJS (authentification Supabase), puis un moteur IA privé FastAPI (jamais exposé, jeton de service), puis PostgreSQL avec pgvector, Ollama (Qwen 2.5, 3 milliards de paramètres) et Whisper. Schéma : `TECHNICAL_ARCHITECTURE.md`.

**12. Comment fonctionne la recherche ?**
De façon hybride :
1. vecteurs multilingues E5-small et recherche plein texte française, fusionnés par RRF ;
2. un article cité explicitement (« article 135 ») est placé en tête ;
3. une question qui nomme un corpus est cherchée dans ce corpus ;
4. une recherche globale prend les meilleurs passages de **chaque** corpus.

Sur notre jeu de validation de 10 questions annotées par l'équipe, l'équilibrage fait passer le rappel à 4 passages de 0,7 à 1,0 (MRR de 0,55 à 0,68). Ce jeu est petit : c'est un indicateur, pas une preuve.

**13. Pourquoi c'est lent ?**
Le portable de démonstration est un i5 double cœur, sans GPU. Le modèle lit environ 1 500 jetons (≈ 50 s) puis en écrit environ 200 (≈ 35 s). Mesures :

| Mesure | Avant | Après |
|---|---|---|
| Question constitutionnelle | 137 s | 85–90 s |
| Question répétée (cache du prompt) | — | 31 s |
| Embedding (modèles préchargés) | 34 s | 0,05 s |

Sur un serveur avec GPU, le même pipeline répondrait en quelques secondes, mais nous ne l'avons pas mesuré.

**14. Pourquoi un modèle local plutôt qu'une API ?**
Pour la confidentialité des questions juridiques, l'absence de coût par requête et un fonctionnement possible sans connexion fiable. La contrepartie est la qualité et la vitesse d'un petit modèle. L'architecture permet de remplacer le modèle sans changer le reste.

**15. Et le créole ?**
- **Fonctionnalités :**
  - la question en créole est traduite en français pour la recherche, car le corpus est en français ;
  - la réponse est demandée en créole ;
  - si elle revient en français, une seconde passe de traduction est tentée, et conservée seulement si les citations et les nombres sont identiques ;
  - sinon, le système l'indique.
- **Limites :**
  - la qualité n'est pas validée par un locuteur natif ;
  - c'est la fonctionnalité la plus expérimentale (environ 135 s).

**16. La voix fonctionne comment ?**
- **Entrée :** l'audio est envoyé à notre API (authentifiée), puis transcrit localement par Whisper « small » : environ 5 s pour 4 s de parole, en français.
- **Sortie :** synthèse vocale du navigateur.

Il n'y a pas de voix créole dédiée, et la transcription du créole n'est pas évaluée.

**17. Comment protégez-vous le système ?**
- Authentification obligatoire pour poser une question : sans session, la réponse est 401.
- Limitation de débit sur la transcription.
- Le moteur IA et la base n'écoutent que sur la machine locale (vérifié par `demo/check-demo.sh`).
- Aucun secret dans le frontend.
- Le mode démonstration est refusé en production.
- Contrôle d'accès par rôles et 2FA pour l'administration.

**18. Qu'est-ce qui est testé ?**

| Composant | Tests | Résultat |
|---|---|---|
| Moteur IA | 102 tests unitaires | Passent (4 tests d'intégration ignorés sans base dédiée) |
| API NestJS | 207 tests | Passent |
| Frontend | 228 tests | 226 passent ; les 2 échecs dépendent de la configuration Supabase locale et passent sans elle |

Les tests unitaires utilisent des doublures. Le parcours réel (base, modèle, Whisper) a été vérifié par des appels directs mesurés.

## Suite du projet

**19. Quelles sont les prochaines étapes ?**
1. Indexer l'amendement de 2011 avec un OCR relu, couplé article par article à 1987.
2. Obtenir et indexer les décrets révisés de 2025.
3. Faire valider le corpus et le registre par notre conseiller juridique.
4. Héberger sur un serveur avec GPU.
5. Faire évaluer le créole par des locuteurs natifs.
6. Afficher la réponse au fil de l'eau (streaming).

**20. Pourquoi vous faire confiance plutôt qu'à un site qui publie les textes ?**
Nous ne remplaçons pas la source officielle : nous aidons à **la retrouver**. Chaque réponse renvoie au passage et à la page, et dit ce qu'elle ne sait pas.
