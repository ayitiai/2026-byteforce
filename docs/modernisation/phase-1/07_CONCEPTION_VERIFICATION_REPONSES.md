# Phase 1 — Rapport 07 : conception de la vérification des réponses, affirmation par affirmation

Date : 9 décembre 2026 · Statut : **conception**. Aucun code produit, aucun comportement modifié.

## 1. Problème

Le moteur garantit qu'une citation désigne un passage réellement fourni : le backend vérifie chaque identifiant. Il ne garantit pas que **ce que dit la phrase** se trouve dans ce passage.

L'audit a mesuré des affirmations fausses placées sous une citation réelle :

- peines mélangées ;
- « aucun article sur la trahison ».

C'est le risque S-2, le premier risque de préjudice pour une LegalTech.

Ce qui existe aujourd'hui :

| Mécanisme | Rôle | Limite |
|---|---|---|
| Règles du prompt (sources seules, [S#] après chaque affirmation, pas de numéro absent des sources) | Préventif | Rien ne vérifie qu'elles sont respectées |
| Sortie JSON-schema, `used_sources` limité aux passages fournis | Structure | Ne juge pas le contenu |
| Ancrage des citations (`_ground_citations`, similarité E5) | Retire les citations peu pertinentes | Ne juge pas la vérité d'une phrase. **Fail-open** : en cas d'erreur, il garde les citations du modèle |
| Validation des preuves (Claude, `app/claude/evidence_validation.py`) | **Avant** la génération : écarte les passages non pertinents | Désactivée sur le pod. Ne voit pas la réponse |

Il manque une étape **après** la génération, capable de **refuser**.

## 2. Exigences

1. Chaque affirmation de la réponse est rattachée aux passages qu'elle cite, et jugée **soutenue**, **partiellement soutenue**, **non soutenue** ou **contredite**.
2. Les éléments vérifiables mécaniquement sont vérifiés **sans modèle** : chiffres, durées, montants, numéros d'articles, dates, noms d'actes.
3. **Fail-closed** : si la vérification échoue (erreur, délai dépassé, sortie invalide), la réponse n'est **pas** servie.
4. Les refus sont explicites : « Information non trouvée dans les passages consultés », jamais une réponse dégradée silencieusement.
5. Le résultat est traçable : le verdict de chaque affirmation et l'extrait qui la soutient sont journalisés, sans données personnelles.
6. Trois modes configurables : `off`, `shadow` (on calcule et on journalise, sans agir) et `enforce`.

## 3. Pipeline proposé

```
question ─► recherche ─► (validation des preuves, optionnelle) ─► génération JSON
        ─► ancrage des citations (existant)
        ─► V1 découpage en affirmations
        ─► V2 contrôles déterministes
        ─► V3 jugement de soutien (avec extrait littéral)
        ─► V4 décision : servir / retirer des phrases / refuser
        ─► traduction créole (si demandée) ─► V5 contrôle de la traduction (optionnel)
```

La vérification porte sur la **réponse française**, avant la traduction en créole : on vérifie le texte qui a été généré à partir des sources.

### V1 — Découpage en affirmations

- Réutiliser `split_claims` (phrases et éléments énumérés), déjà utilisé par l'ancrage.
- Rattacher à chaque affirmation ses marqueurs `[S#]`. Une affirmation **sans marqueur** est « non soutenue », sauf si elle correspond à une **formule de cadrage** d'une liste blanche (avertissements, « Je ne suis pas avocat », « le décret de 2020 prévoyait… »).
- Une affirmation qui cite plusieurs sources est jugée contre leur union.

### V2 — Contrôles déterministes (sans modèle, quelques millisecondes)

Chaque élément suivant, présent dans une affirmation, doit se retrouver **dans un passage cité par cette affirmation** :

| Élément | Normalisation | Exemple d'échec détecté |
|---|---|---|
| Numéro d'article | « art. 135 », « article 135 », « l'article cent trente-cinq » → `135` ; suffixes bis/ter | Article cité absent du passage |
| Durée | « 5 ans », « cinq ans », « 5 à 10 ans », mois, jours | « 10 ans » quand le passage dit « 5 ans » |
| Montant | gourdes, dollars, chiffres et lettres, séparateurs | Montant inventé |
| Date et année | formats français et créoles | Date absente |
| Pourcentage, majorité, quorum | « deux tiers », « 2/3 » | — |
| Nom d'acte | Constitution, Code pénal, décret, loi + année | Loi citée absente des sources |

- Si un élément est **absent**, l'affirmation est « non soutenue ».
- Si un élément est **différent** du même type dans le même passage (autre durée, autre article), elle est « contredite ».
- Les négations (« ne… pas », « aucun », « jamais », « pa », « okenn ») sont repérées et forcées en V3 : c'est la source de « aucun article sur la trahison ».
- Le pénal 2020 se voit appliquer en plus la règle 6 : une affirmation au présent normatif (« la loi prévoit ») sur une source pénale 2020 est rejetée.

### V3 — Jugement de soutien

Un appel unique traite toutes les affirmations d'une réponse. Entrées : les affirmations et les passages cités. Sortie JSON-schema, pour chaque affirmation :

```json
{"claim": 2, "verdict": "supported|partial|not_supported|contradicted", "source": "S1", "quote": "…extrait littéral du passage…"}
```

**Garde-fou clé :** un verdict `supported` n'est accepté que si `quote` se trouve **littéralement** dans le passage indiqué (comparaison déterministe, espaces et casse normalisés). Sinon, le verdict devient `not_supported`. Le juge ne peut donc pas « halluciner » un appui.

Trois options de juge, à départager par le benchmark (rapport 08) :

| Option | Avantages | Limites | Coût |
|---|---|---|---|
| J1 — LLM local (même GPU, température 0) | Rien ne sort ; hors ligne | Un modèle de 3B est un juge faible, surtout pour les négations | Estimé : + 1 à 3 s sur GPU |
| J2 — Modèle NLI multilingue (cross-encoder de type XNLI) | Rapide, déterministe, petit | Qualité inconnue sur le français juridique ; le créole n'est pas couvert ; licence à vérifier | Estimé : + 0,1 à 0,5 s |
| J3 — API Claude (intégration déjà présente) | Juge fort | Données envoyées à un tiers (déjà le cas pour le post-traitement) ; dépendance réseau | Par jeton ; + 1 à 4 s |

**Recommandation de conception :** V2 est toujours actif. V3 utilise J1 ou J3 selon la mesure. J2 peut servir de filtre rapide avant J1 ou J3 s'il se révèle fiable.

### V4 — Politique de décision

| Situation | Action |
|---|---|
| Toutes les affirmations `supported` | Servir, avec l'indicateur « n/n affirmations vérifiées » |
| Au moins une affirmation `contradicted` | **Refuser toute la réponse.** Une contradiction signale une confusion d'articles : le reste n'est pas fiable |
| Affirmations `not_supported` ou `partial`, et la réponse **sans elles** répond encore à la question | Retirer ces phrases, statut `partial`, mention « Certaines informations n'ont pas été trouvées dans les passages consultés » |
| Affirmations `not_supported` qui portent la réponse (la première phrase, ou toutes les phrases qui citent la source principale) | Refuser |
| Erreur, délai dépassé, JSON invalide du vérificateur | **Refuser** (`503 verification_unavailable`) en mode `enforce` ; journaliser seulement en mode `shadow` |

Il n'y a pas de régénération automatique dans un premier temps : elle double la latence, et une seconde tentative fausse resterait à vérifier. On pourra l'évaluer ensuite.

### V5 — Traduction créole (optionnel, deuxième temps)

- Retraduire la réponse créole vers le français.
- Recontrôler les éléments V2 : chiffres, articles et dates doivent survivre à l'aller-retour.
- En cas d'écart, servir la réponse française avec un avertissement, comme le fait déjà la panne de traduction.

## 4. Diffusion en continu (streaming)

`/answers/stream` affiche un texte provisoire. En mode `enforce` :

- le texte provisoire reste visuellement « en cours de vérification » ;
- l'événement final porte le verdict ; en cas de refus, le texte provisoire est **retiré**.

Le frontend ne conserve déjà jamais le texte provisoire d'un flux interrompu (audit 05 §4). Il faut seulement un nouvel état visuel, à faire valider côté produit.

## 5. Évaluation du vérificateur (avant toute activation)

| Mesure | Méthode | Cible |
|---|---|---|
| Détection des erreurs | **Jeu muté** : 200 réponses correctes, dans lesquelles on injecte automatiquement des erreurs (durée changée, article voisin, négation ajoutée, phrase sans source) | ≥ 95 % des mutations détectées |
| Refus à tort | Réponses correctes relues par un juriste (50 au minimum) | ≤ 5 % refusées ou amputées à tort |
| Affirmations soutenues sur des réponses réelles | Annotation humaine d'un échantillon de 50 | Mesure de référence, avant et après |
| Surcoût de latence | p50 et p95 | ≤ + 3 s au p95 |
| Robustesse | Pannes simulées du vérificateur | 100 % de refus propres en mode `enforce` |

Le jeu muté est généré par script, ce qui le rend reproductible en CI pour V2 (sans modèle). Pour V3, il entre dans le benchmark GPU.

## 6. Déploiement proposé

1. Implémenter V1, V2 et la politique V4, avec des tests unitaires et le jeu muté en CI. Aucun modèle n'est nécessaire.
2. Mode `shadow` en production pendant deux semaines : journaliser les verdicts, ne rien changer pour l'utilisateur. **Le déploiement demande une autorisation.**
3. Choisir le juge V3 à l'aide du benchmark (rapport 08).
4. Passer en `enforce` d'abord pour le pénal (le risque le plus élevé), puis pour tout le reste. **Nouvelle autorisation.**

## 7. Questions ouvertes

- Que montre-t-on à l'utilisateur ? Uniquement l'indicateur « n/n vérifiées », ou aussi l'extrait qui soutient chaque phrase ? L'extrait est utile au juriste mais alourdit l'interface.
- Faut-il une liste blanche de formules de cadrage commune avec les avertissements existants ? À faire valider par un juriste.
- Le seuil de « réponse encore utile » après retrait de phrases doit-il être une règle, ou passer par un second jugement ?
