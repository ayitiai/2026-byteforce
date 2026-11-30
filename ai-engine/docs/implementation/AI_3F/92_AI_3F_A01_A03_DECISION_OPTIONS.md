# AI.3F — Options pour les points A-01, A-02 et A-03

**Référence :** JP-AI3F-GOV-009
**Origine :** rapport de contrôle 90 (§4) et rapport de synthèse 91 (§4, étape 0)
**Décideur :** responsable du projet, Jhonsley Desulma
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL` — inchangé

> Ce document présente des options et une recommandation. Il ne décide rien. Les champs « Décision » sont à remplir par le responsable du projet.

---

## A-01 — Forme de la validation individuelle vérifiable

**Problème.** Le registre 85 §4 prévoit qu'un approbateur valide soit par un commit sous sa propre identité, soit par un document signé. Le dépôt est local, sans remote, et tous les commits portent une seule identité Git. Aujourd'hui, un approbateur ne peut donc pas prouver lui-même sa validation.

| Option | Description | Avantages | Limites |
|---|---|---|---|
| **A — Dépôt Git partagé** | Créer un dépôt distant privé. Chaque approbateur committe sa fiche sous son identité, idéalement avec un commit signé (GPG ou SSH, vérifié par la plateforme). | Traçabilité native, horodatage, historique. | Chaque approbateur a besoin d'un compte et d'un accès; pousser le dépôt l'expose à un service externe (PDF juridiques, noms des personnes), ce qui demande une autorisation séparée. Un commit non signé ne prouve pas l'identité, l'auteur étant déclaratif. Peu adapté à un approbateur non technique. |
| **B — Document signé par approbateur** | Chaque approbateur signe électroniquement un PDF de sa fiche, avec certificat ou piste d'audit de l'outil de signature. Le PDF est déposé dans `ai-engine/docs/implementation/AI_3F/approvals/` et son SHA-256 est reporté dans la fiche 89. | Fonctionne tout de suite, sans remote; accessible à tous, y compris le responsable juridique; la preuve reste attachée au document. | Il faut choisir un outil de signature dont la preuve est vérifiable. Un scan de signature manuscrite ou un nom tapé est faible. Le report de l'empreinte est manuel. |
| **C — Courriel archivé** | L'approbateur envoie sa décision depuis une adresse connue. Le message complet (`.eml`, avec en-têtes et DKIM) est archivé avec son SHA-256. | Simple. | Preuve la plus faible : l'usurpation est possible si DKIM n'est pas vérifié, et le contenu est souvent libre. |
| **D — Hybride** | A pour les profils techniques, B pour R-JUR. | Adapté à chaque profil. | Deux procédures à maintenir et à contrôler. |

**Recommandation : option B**, avec une signature électronique qui produit un certificat ou une piste d'audit. Elle fonctionne sans exposer le dépôt, convient à tous les approbateurs et donne une preuve indépendante de la personne qui committe. Le commit fait par le responsable du projet atteste seulement le dépôt du document; c'est la signature du PDF qui atteste la décision.

Décision A-01 : [ ] A [x] B [ ] C [ ] D — Outil de signature retenu : ____ (à fixer) — Date : 30 novembre 2026 — Validation : instruction du responsable du projet, voir §« Décisions enregistrées »

---

## A-02 — Preuve d'acceptation de R-OPS et A-IMPL

**Problème.** L'attestation du registre 87 §5.1 couvre R-TECH, R-JUR et R-SEC, pas Jean Kenley (R-OPS) ni Beaudry Jean (A-IMPL). Dans la fiche 88, leurs « oui » et signatures ont été saisis dans un document que vous avez rempli.

| Option | Description | Avantages | Limites |
|---|---|---|---|
| **A — Extension de votre attestation** | Ajouter les deux personnes au registre 87 §5.1. | Immédiat, cohérent avec le traitement des trois autres. | Même faiblesse : la preuve repose sur votre seule déclaration. |
| **B — Acceptation individuelle** | Chacun signe une déclaration d'acceptation selon la forme retenue en A-01. | Preuve directe et vérifiable. | Demande une démarche à chaque personne. |
| **C — Attestation maintenant, confirmation individuelle à la première signature, pour les six personnes** | Option A tout de suite. Ensuite, le premier document signé de **chaque** approbateur (pas seulement R-OPS et A-IMPL) inclut une clause : « J'accepte la mission de [rôle] et confirme mes déclarations de compétence et de conflits d'intérêts. » | Débloque la suite sans délai; comble aussi la faiblesse des trois acceptations déjà attestées; aucune démarche supplémentaire. | La preuve individuelle n'existe qu'à la première signature. Aucune décision ne compte avant. |

**Recommandation : option C**, appliquée aux six approbateurs. Elle ne coûte aucune démarche de plus et rend toutes les acceptations vérifiables.

Décision A-02 : [ ] A [ ] B [x] C — Date : 30 novembre 2026 — Validation : instruction du responsable du projet, voir §« Décisions enregistrées »

---

## A-03 — Règle entre co-titulaires (R-TECH et R-SEC)

**Problème.** R-TECH a deux titulaires (Gassendy John Rene, Beaudry Jean), de même que R-SEC (Meus Ralphe, Jean Kenley). Aucune règle ne dit qui signe ni ce qui se passe s'ils sont en désaccord. S'y ajoutent deux cumuls (rapport 90, A-04 et A-05) :
- si Beaudry Jean signe pour R-TECH, il autorisera ensuite comme A-IMPL la mise en œuvre de ses propres approbations ;
- si Jean Kenley signe pour R-SEC la partie Vault de D-10, il co-valide sa propre décision R-OPS.

| Option | Règle | Avantages | Limites |
|---|---|---|---|
| **A — Signature libre** | N'importe quel co-titulaire signe; la première validation enregistrée compte. | Rapide. | Permet de choisir le signataire le plus favorable; laisse les cumuls A-04 et A-05 entiers. |
| **B — Titulaire principal et suppléant** | Gassendy John Rene signe pour R-TECH et Meus Ralphe pour R-SEC. Le suppléant (Beaudry Jean, Jean Kenley) ne signe qu'en cas d'indisponibilité écrite du principal, motif à l'appui. Si l'autre co-titulaire exprime par écrit un avis contraire, la décision passe en `NEEDS_REVISION` jusqu'à résolution écrite. | Règle claire; **règle aussi A-04 et A-05**, puisque Beaudry Jean n'approuve pas ce qu'il autorisera comme A-IMPL et que Jean Kenley ne valide pas sa propre décision R-OPS. | Dépend de la disponibilité des principaux. |
| **C — Signature conjointe** | Les deux co-titulaires signent; un seul rejet suffit à mettre la décision en `NEEDS_REVISION`. | Contrôle maximal. | Deux fois plus de signatures R-TECH/R-SEC (14 au lieu de 7 dans D-01 à D-08); laisse les cumuls A-04 et A-05 entiers. |
| **D — Arbitrage par le responsable du projet** | En cas de désaccord, le responsable du projet tranche. | Rapide. | Conflit d'intérêts : le responsable du projet est l'auteur des orientations (note 86) et R-IA. Déconseillé. |

**Recommandation : option B.** C'est la seule qui règle en même temps A-03, A-04 et A-05.

Décision A-03 : [ ] A [x] B [ ] C [ ] D — Principal R-TECH : Gassendy John Rene — Principal R-SEC : Meus Ralphe — Date : 30 novembre 2026 — Validation : instruction du responsable du projet, voir §« Décisions enregistrées »

---

## Effets après décision

| Si vous retenez… | Mises à jour documentaires à faire |
|---|---|
| A-01 B | Créer `AI_3F/approvals/`; ajouter dans chaque fiche 89 un champ « SHA-256 du PDF signé »; préciser la forme dans le registre 85 §4. |
| A-02 C | Ajouter les deux personnes au registre 87 §5.1; ajouter la clause d'acceptation au modèle de document signé. |
| A-03 B | Indiquer les principaux et les suppléants dans le registre 87 §3; préremplir le signataire principal dans les fiches 89; noter A-04 et A-05 comme résolus. |

Aucune de ces mises à jour ne vaut approbation de D-01 à D-08. Le statut reste `AI_3F_BLOCKED_APPROVAL`.

---

## Décisions enregistrées

Le 30 novembre 2026, le responsable du projet, Jhonsley Desulma, a retenu **A-01 : B**, **A-02 : C** et **A-03 : B**. Il en a donné l'instruction à l'agent IA, qui a rédigé ces mises à jour. La décision est tracée par le commit qui les contient, fait sous l'identité Git du poste du responsable du projet. Les titulaires principaux (Gassendy John Rene pour R-TECH, Meus Ralphe pour R-SEC) découlent de la recommandation de l'option B retenue.

| Décision | Mise à jour appliquée |
|---|---|
| A-01 B | `approvals/README.md` créé (procédure, nommage, contenu obligatoire, calcul du SHA-256). Registre 85 §4.2 précisé. Champ « Validation traçable » des fiches 89 orienté vers le PDF signé et son SHA-256. |
| A-02 C | Registre 87 §5.1 : attestation étendue à Jean Kenley et Beaudry Jean; clause d'acceptation obligatoire dans le premier PDF signé des six approbateurs. |
| A-03 B | Registre 87 §3 : titulaires principaux et suppléants, règle de désaccord. Fiches 89 : titulaire principal prérempli. Anomalies A-04 et A-05 du rapport 90 résolues. |

**Reste ouvert :** le choix de l'outil de signature électronique (A-01).
