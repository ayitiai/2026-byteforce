# Phase 1 — Rapport 05 : plan détaillé de validation des datasets juridiques

Date : 9 décembre 2026 · Statut : **proposition**. Rien n'a été ajouté, retiré ou modifié dans un corpus.

## 0. Point de départ

Ce plan **applique** la politique existante. Il ne la remplace pas. La politique se trouve dans `JuriPredict_RAG_Preparation_Phases_1_5/03_LEGAL_SOURCE_VALIDATION_POLICY.md` : hiérarchie des sources A à D, fiche obligatoire, statuts, règles d'éligibilité, rôles. Ce plan la rend exécutable :

- étapes d'admission ;
- contrôles automatiques ;
- portes de validation humaine ;
- preuves conservées ;
- cas du Code pénal.

Il s'appuie sur ce qui existe déjà dans le code :

- le registre `02_LEGAL_CORPUS_REGISTER.csv` (8 actes, tous `pending`) ;
- le schéma officiel dont le retrieval filtre déjà sur `verificationStatus = 'validated'`, `sourceVerificationStatus = 'verified'`, `legalApplicabilityStatus = 'approved'`, revue d'extraction et de découpage `approved`, `inForce`, `effectiveFrom`, `publishedAt` et `repealedAt` (`ai-engine/app/retrieval/postgres.py`) ;
- la garde temporelle du pénal (`ai-engine/app/demo/legal_time.py`, `activation_authorized = False`).

**Règle d'or (décision du 9 décembre) :** aucun document n'entre dans le corpus actif sans validation de sa **provenance**, de son **authenticité**, de sa **version** et de son **statut juridique**. Chacune des quatre est une porte distincte. Aucune ne se déduit d'une autre.

## 1. Ce qu'est un « dataset juridique » ici, et ce qu'il vaut

| Origine | Exemples | Niveau maximal (politique §2) | Usage permis |
|---|---|---|---|
| Publication officielle | *Le Moniteur*, copie certifiée, site d'un ministère qui publie l'acte | A | Source normative après les quatre portes |
| Reproduction institutionnelle | DGB, MJSP, Parlement, PNUD ou ONU hébergeant le texte | B | Confirmation et accès ; l'émetteur reste l'autorité |
| Compilation tierce | Dataset Hugging Face, Kaggle, scraping, base universitaire, REDOP | C | **Découverte et comparaison uniquement.** Chaque acte doit être rattaché à une source A ou B avant d'être indexé ; le dataset lui-même n'est jamais une source |
| Presse, analyse, communiqué | Gazette, Le Nouvelliste, communiqué de la Primature | D | Détecter un changement (adoption, report). Jamais indexé comme texte normatif |

Conséquence : un dataset tiers sert à **trouver** des actes et à **contrôler** une transcription. Le texte indexé doit provenir de la source A ou B, ou lui être identique ligne à ligne après vérification.

## 2. Circuit d'admission (sept étapes, chacune bloquante)

```
D0 Inventaire ─► D1 Provenance ─► D2 Authenticité ─► D3 Version et chronologie ─► D4 Extraction ─► D5 Statut juridique ─► D6 Publication du corpus
   (catalogue)    (contrôleur)     (contrôleur +       (juriste)                    (spécialiste)    (juriste + 2e relecteur)  (administrateur)
                                    spécialiste)
```

### D0 — Inventaire et quarantaine

- Chaque fichier reçu est copié dans une **zone de quarantaine** en lecture seule, hors de toute base servie.
- Le registre reçoit une ligne : `document_id` stable, origine, URL exacte, date de consultation, licence ou condition de redistribution.
- **Contrôles automatiques :** SHA-256 ; type MIME réel ; nombre de pages ; présence d'une couche texte ; détection des doublons (même empreinte, ou texte normalisé quasi identique) ; analyse antivirus.
- **Sortie :** `ingestion_status = not_ingested`, `verification_status = pending`.

### D1 — Provenance

- Identifier **l'émetteur** (autorité qui a pris l'acte) et **l'hébergeur** (qui sert le fichier), et les enregistrer séparément.
- Pour un dataset tiers, retrouver chaque acte dans une source A ou B. Sans source A ou B, l'acte reste en C : il n'est pas éligible.
- **Preuve conservée :** URL et capture (ou archive WARC) de la source A ou B, avec la date de consultation.

### D2 — Authenticité

| Contrôle | Méthode | Automatisable |
|---|---|---|
| Référence de publication | Numéro, année et numéro spécial du *Moniteur*, date. Comparés à la couverture du document et à une source A ou B indépendante | Partiellement : extraction de la couverture ; comparaison humaine |
| Intégrité | Empreinte du fichier comparée à celle de la source A ou B quand elle est téléchargeable ; sinon double téléchargement et comparaison | Oui |
| Cohérence interne | Signatures, visas, considérants et date de promulgation présents et cohérents | Non |
| Concordance textuelle | Le texte d'un dataset tiers comparé à l'OCR de la source A ou B (différences au niveau du mot, article par article) | Oui (rapport de différences) |
| Anomalies connues | Exemple déjà documenté : un fichier nommé « 2022 » reproduit le *Moniteur* du 24 juin 2020 | Non |

**Sortie :** `verification_status = verified` ou `rejected`, avec le réviseur, la date et l'empreinte examinée.

### D3 — Version et chronologie

Modéliser séparément, conformément à la politique §6 :

- la date de l'acte, de promulgation, de publication ;
- la **date d'entrée en vigueur officielle** ;
- la **date d'entrée en vigueur annoncée** : nouveau champ, distinct et jamais utilisé pour l'éligibilité ;
- la date de fin d'effet.

Enregistrer les relations `amends`, `repeals`, `replaces`, `corrects` et `postpones_effective_date` entre actes. Quand un acte modifie seulement une partie d'un autre, la validité est enregistrée **par disposition (article)**. Le schéma actuel la porte au niveau de la source : extension à prévoir (voir rapport 06).

### D4 — Extraction et découpage

- Extraction : couche texte, ou OCR avec score de confiance par page. La spécification existante est `04_DOCUMENT_INGESTION_SPEC.md`.
- **Contrôles automatiques :**
  - continuité de la numérotation des articles (trous, doublons, ordre) ;
  - proportion d'articles sans numéro (aujourd'hui environ 15 % pour le pénal 2020 : à réduire sous 1 %) ;
  - articles anormalement longs ou courts ;
  - caractères improbables (signe d'OCR défaillant) ;
  - comparaison avec un second OCR ou avec un dataset tiers (D2).
- **Contrôle humain :** relecture de 100 % des articles signalés et d'un échantillon aléatoire de 10 % des autres. La correction est tracée : le texte original est conservé, et la correction est enregistrée avec son auteur.
- **Sortie :** `extractionReviewStatus` et `chunkReviewStatus` passent à `approved` article par article.

### D5 — Statut juridique

- Un juriste habilité attribue `legal_status` (`in_force`, `partially_in_force`, `repealed`, `superseded`, `pending_legal_review`) et la période d'applicabilité. Un **second relecteur** est obligatoire pour toute entrée en vigueur, abrogation ou conflit de versions.
- Une échéance annoncée par des sources C ou D ne suffit **jamais** à classer un acte `in_force`.
- **Sortie :** `legalApplicabilityStatus = approved` et `inForce`, `effectiveFrom`, `repealedAt` renseignés. La décision est signée (identifiant, date, empreinte de la version examinée).

### D6 — Publication d'une version de corpus

- L'administrateur du corpus publie une **version de corpus** immuable : manifeste avec empreintes des documents, des passages et des embeddings, versions du découpage et de la normalisation, liste des décisions D1 à D5.
- La publication exige que **la CI de retrieval passe** sur la nouvelle version, avec une référence régénérée et relue (rapport 01). Le jeu d'évaluation doit aussi couvrir les nouveaux actes.
- L'ancienne version reste disponible pour les questions historiques et pour un retour arrière.
- **Autorisation séparée requise** (décision du 9 décembre) avant de remplacer le corpus actif.

## 3. Preuves conservées par document

Une fiche par acte, versionnée dans le dépôt ou dans la base, contient :

1. une ligne du registre complète : tous les champs de la politique §3 ; un champ inconnu reste à `unknown` ;
2. l'empreinte SHA-256 de chaque fichier (original et copie de travail) ;
3. la preuve de provenance (URL, archive, date) ;
4. le rapport d'authenticité (D2) et les différences avec les autres copies ;
5. le rapport d'extraction (D4) : métriques, articles signalés, corrections ;
6. la décision juridique (D5) avec ses deux signatures pour les cas sensibles ;
7. le numéro de la version de corpus qui l'a publié (D6).

## 4. Cas du Code pénal : transition 2020 → 2025 → 2027

### 4.1 État des connaissances au 9 décembre 2026

| Acte | Ce qu'on a | Niveau | Ce qui manque |
|---|---|---|---|
| Décret du 11 mars 2020 portant Code pénal (*Moniteur*, spécial n° 10, 24 juin 2020) | PDF scanné, OCR indexé dans la démo (1 011 passages) | B ou C (copie REDOP) | Copie A ; OCR relu (15 % d'articles sans numéro) |
| Décret révisant le Code pénal, adopté en Conseil des ministres le 24 juin 2025 | Communiqué de la Primature (26 juin 2025) | D | **Texte intégral, numéro et date de publication au *Moniteur*** |
| Décret révisant le Code de procédure pénale (même date) | Communiqué | D | Idem |
| Report de l'entrée en vigueur (décision rapportée du 24 décembre 2025) | Article de presse (27 décembre 2025) | D | Acte officiel |
| Entrée en vigueur au 1er janvier 2027 | PNUD (16 juillet 2026), rapport ONU S/2026/800 | B ou C (calendrier) | **Acte officiel fixant la date** et dispositions transitoires |
| Code pénal de 1835 et lois postérieures (droit appliqué jusqu'à la bascule) | Rien | — | Texte consolidé de référence |

### 4.2 Conséquence : la date du 1er janvier 2027 n'est pas une bascule automatique

- Le code actuel ne rend rien applicable quand le calendrier atteint cette date (`activation_authorized = False`). Une question sur 2027 est classée « current » et le système **refuse**. Ce comportement est sûr et doit être conservé.
- **Point d'attention (recommandation, non appliquée)** : le parcours « future » (« que contiendra le nouveau code ? ») répond à partir du **texte 2020**, avec l'avertissement « version révisée non obtenue ». Après le 1er janvier 2027, si les codes révisés sont effectivement entrés en vigueur, l'expression « futur code » devient fausse : le code révisé serait le droit applicable, et son texte n'est pas dans le corpus. Il faut, **avant le 1er janvier 2027** :
  - faire relire les messages par un juriste ;
  - à défaut d'acte officiel, faire refuser aussi le parcours « future » à partir de cette date (« le texte révisé, entré en vigueur selon les annonces, n'est pas dans le corpus »).

  Cela modifie le comportement du produit : la décision et le déploiement sont soumis à autorisation.

### 4.3 Plan de collecte et de validation pour le pénal

| # | Action | Responsable | Échéance proposée |
|---|---|---|---|
| P1 | Rechercher au *Moniteur* (presses nationales, MJSP, bibliothèques juridiques) le décret révisé de 2025 et sa publication | Contrôleur documentaire | Avant le 31 décembre 2026 |
| P2 | Rechercher l'acte de report de décembre 2025 et tout acte fixant le 1er janvier 2027 | Idem | Idem |
| P3 | Obtenir un texte de référence du Code pénal de 1835 consolidé (droit appliqué avant la bascule) | Juriste | T1 2027 |
| P4 | Revue juridique de la chronologie : quel texte s'applique à quelle date, dispositions transitoires, rétroactivité de la loi pénale plus douce | Juriste + second relecteur | Dès réception de P1 et P2 |
| P5 | Vérification au *Moniteur* le 2 janvier 2027, puis une fois par mois au premier trimestre 2027 | Contrôleur | Calendrier |
| P6 | Modéliser la validité **par article** (nouveau, modifié, abrogé, inchangé) entre 2020 et 2025 | Spécialiste + juriste | Avec l'ingestion du texte 2025 |

Tant que P1, P2 et P4 ne sont pas terminés, le pénal reste en mode « document 2020 non applicable », avec refus pour le droit applicable.

## 5. Constitution (rappel)

- Le texte de 1987 indexé vient d'une couche texte ; la loi constitutionnelle de 2011 vient d'un OCR « possiblement incomplet ». Son usage est désactivé : la question phare citait un mauvais article.
- Avant de l'utiliser à nouveau :
  - obtenir le *Moniteur* n° 96 du 19 juin 2012 (niveau A) ;
  - séparer ses unités documentaires (politique §8) ;
  - produire une version **consolidée** article par article (1987 + 2011), relue par un juriste.

## 6. Organisation et charge estimée

| Rôle | Charge pour le pénal 2025 (environ 1 000 articles) | Remarque |
|---|---|---|
| Contrôleur documentaire | 3 à 5 jours | Dépend de l'accès au *Moniteur* |
| Spécialiste extraction | 5 à 8 jours | 100 % des articles signalés et 10 % d'échantillon |
| Juriste haïtien | 5 à 10 jours | Chronologie, statut par article, messages utilisateurs |
| Second relecteur | 2 à 3 jours | Décisions sensibles uniquement |

Ces estimations sont indicatives. Elles ne valent pas engagement et dépendent de la qualité des sources obtenues.

## 7. Décisions attendues

1. Désigner un juriste habilité et un second relecteur. Sans eux, aucune porte D5 ne peut s'ouvrir.
2. Approuver le champ « date annoncée » distinct de la date officielle, et la validité par article (modifications de schéma : migration à autoriser séparément).
3. Décider du comportement du parcours « future » du pénal à partir du 1er janvier 2027 (§4.2).
