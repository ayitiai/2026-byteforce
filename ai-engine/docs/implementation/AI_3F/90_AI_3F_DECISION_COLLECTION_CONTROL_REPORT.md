# AI.3F — Rapport de contrôle documentaire de la collecte des décisions D-01 à D-08

**Référence :** JP-AI3F-GOV-007
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL` — inchangé
**Date :** 30 novembre 2026
**Périmètre :** contrôle documentaire en lecture seule des fichiers 88 et 89, avec le registre 87 et le dossier 81 comme référence. Aucune fiche n'a été remplie ou modifiée. Aucune décision n'a été créée ni déduite. Aucun code, aucune base et aucun test n'ont été touchés.

## 1. Fichiers examinés

| Fichier | Commit | SHA-256 |
|---|---|---|
| `81_AI_3F_FORMAL_APPROVAL_DOSSIER.md` (v1.2, référence des fiches) | `134bfd5` (dernière modification) | `70733730721fd06bb03ad3f2dce5faf540a6104a18b0df4b4cb7726e82d9b0c4` |
| `87_AI_3F_APPROVER_DESIGNATION_REGISTER.md` | `a884219` | `bd73d78c3be7455dfd0d73ae4f7102b38c99f77dfe6a0ec91ecad97a034b80a3` |
| `88_AI_3F_R_OPS_AND_A_IMPL_DESIGNATION_FORMS.md` | `595c075` | `bd932aea866dd8a594dfacf4cb10e80512e7248d7faca2ffd4edd6d9569a9c1d` |
| `89_AI_3F_DECISION_FORMS_D01_D08_PREFILLED.md` | `a884219` | `b32481fe132da835610d85559f8f98af63c6a292b0b296584cd7f015ea5c5ce8` |

Le dossier 81 n'a pas changé depuis `134bfd5`. Son SHA-256 actuel est bien celui que citent les fiches 89. **La référence de version des fiches est donc valide.**

## 2. Approbateurs attendus et validations manquantes

| Décision | Validation(s) requise(s) | Personne(s) habilitée(s) (registre 87) | Validations enregistrées | Manquantes |
|---|---|---|---|---|
| D-01 | R-TECH | Gassendy John Rene **ou** Beaudry Jean | 0 | 1 |
| D-02 | R-TECH | Gassendy John Rene **ou** Beaudry Jean | 0 | 1 |
| D-03 | R-TECH **+** R-SEC (deux personnes différentes) | R-TECH : Gassendy John Rene ou Beaudry Jean · R-SEC : Meus Ralphe ou Jean Kenley | 0 | 2 |
| D-04 | R-JUR | Cavana Antoine | 0 | 1 |
| D-05 | R-JUR **+** R-SEC | Cavana Antoine · Meus Ralphe ou Jean Kenley | 0 | 2 |
| D-06 | R-SEC | Meus Ralphe **ou** Jean Kenley | 0 | 1 |
| D-07 | R-TECH | Gassendy John Rene **ou** Beaudry Jean | 0 | 1 |
| D-08 | R-JUR **+** R-IA | Cavana Antoine · Jhonsley Desulma | 0 | 2 |
| **Total** | | | **0** | **11** |

**Doubles validations :**
- **D-03 :** l'indépendance est possible avec n'importe quelle combinaison, car aucune personne n'est à la fois R-TECH et R-SEC.
- **D-05 :** indépendance assurée, car R-JUR n'a pas de co-titulaire et ne cumule pas R-SEC.
- **D-08 :** les deux personnes sont distinctes. La validation R-IA est faite par le responsable du projet, auteur de la note 86 qui a orienté D-08. Ce conflit est déclaré et pré-rempli dans la fiche. La validation de R-JUR est donc la seule réellement indépendante de l'orientation proposée.

## 3. Capacité des fiches à consigner les éléments requis

| Élément requis | Fiches simples (D-01, 02, 04, 06, 07) | Sous-lignes des fiches doubles (D-03, 05, 08) |
|---|---|---|
| Identité de l'approbateur | Oui : nom en tête; champ « signataire » pour les rôles à co-titulaires | Partiel : le champ « signataire » est en tête de fiche, pas dans chaque sous-ligne |
| Rôle | Oui | Oui |
| Décision | Oui | Oui |
| Réserves | Oui | Oui |
| **Justification** | **Non : pas de champ dédié** | **Non** |
| Preuves examinées | Oui | **Non : absent des sous-lignes** |
| Cumul / conflits | Oui | Oui |
| Date | Oui | Oui |
| Signature ou preuve vérifiable | Champ libre « Validation traçable », forme attendue non précisée | Idem |

## 4. Anomalies

| ID | Gravité | Constat | Fichier | Correction recommandée | Qui décide |
|---|---|---|---|---|---|
| A-01 | **HAUTE** | **La validation individuelle vérifiable n'est pas réalisable en pratique.** Le registre 85 §4 prévoit soit un commit fait par l'approbateur sous sa propre identité, soit un document signé dont on reporte l'empreinte SHA-256. Or le dépôt est local, sans remote, et tous les commits portent une seule identité Git, celle de ce poste. Un approbateur ne peut donc pas committer sous son nom. | 85 §4; dépôt | Choisir la forme de preuve : (a) un dépôt partagé où chaque approbateur committe sous son identité, ou (b) un document signé (PDF signé, courriel archivé) par approbateur, déposé dans le dépôt avec son SHA-256 reporté dans la fiche. | Responsable du projet |
| A-02 | **HAUTE** | **Les acceptations de R-OPS et A-IMPL ne sont couvertes par aucune preuve.** L'attestation du §5.1 du registre 87 ne couvre que R-TECH, R-JUR et R-SEC, et elle est antérieure à ces deux désignations. Dans le fichier 88, « oui » et les validations « jkenley » et « js.beadry » ont été saisis dans une fiche remplie par le responsable du projet. | 87 §5.1; 88 | Étendre l'attestation à ces deux personnes, ou obtenir leur confirmation individuelle sous la forme retenue en A-01. | Responsable du projet |
| A-03 | MOYENNE | **Pas de règle de désaccord entre co-titulaires.** Si Gassendy John Rene approuve et que Beaudry Jean rejette une même décision R-TECH, rien ne dit quelle position prévaut. Même question pour R-SEC. Le registre 87 §3 prévoit seulement qu'un signataire soit indiqué. | 87 §3; 89 | Fixer la règle : une seule signature suffit (et alors laquelle), signature conjointe, ou rejet si les co-titulaires divergent. | Responsable du projet |
| A-04 | MOYENNE | **Cumul de Beaudry Jean (co-titulaire R-TECH et A-IMPL) non rappelé dans les fiches 89.** La fiche 88 §2 déclare « Autres cumuls / conflits : non ». Pourtant, s'il signe D-01, D-02, D-03 ou D-07, il autorisera ensuite comme A-IMPL la mise en œuvre de ses propres approbations (registre 87 §3 règle 3). | 88 §2; 89 | Faire déclarer ce cumul dans les fiches R-TECH concernées, ou réserver les signatures R-TECH à Gassendy John Rene. | Responsable du projet / Beaudry Jean |
| A-05 | MOYENNE | **Conflit non déclaré pour Jean Kenley (R-OPS et co-titulaire R-SEC).** La fiche 88 §1 indique « Conflits d'intérêts : Non ». Pourtant, une signature R-SEC de sa part sur la partie Vault et clés de D-10 serait une auto-validation (registre 87 §3 règle 4). | 88 §1 | Déclarer ce cumul, ou réserver la validation R-SEC de D-10 à Meus Ralphe. | Responsable du projet / Jean Kenley |
| A-06 | MOYENNE | **Aucun champ « justification ».** Le dossier 81 §4.2 exige une justification pour chaque décision, mais les fiches 89 n'ont que « Réserves » et « Preuves examinées ». | 89 | Ajouter un champ « Justification » à chaque fiche et à chaque sous-ligne de validation. | Responsable du projet (modification documentaire) |
| A-07 | MOYENNE | **Sous-lignes des fiches doubles incomplètes.** Les validations de D-03, D-05 et D-08 n'ont ni champ « Preuves examinées », ni nom du signataire. Pour D-03 et D-05, ce nom n'est indiqué qu'une fois, en tête de fiche. | 89 | Ajouter « Nom du signataire » et « Preuves examinées » à chaque sous-ligne. | Responsable du projet (modification documentaire) |
| A-08 | MOYENNE | **Approbation des évolutions du contrat de métadonnées non attribuée.** Plusieurs orientations exigent une nouvelle version du contrat v1 : `on_hold` plus tard (D-04), `preprocessing_version` et `chunker_version` dans la fraîcheur (D-07), règle `rag_eligible` ⇔ `eligible` en TypeScript (D-08). Aucune décision ne désigne qui approuve cette nouvelle version, et en particulier son contenu. | 89; 81 §10 | Rattacher explicitement l'approbation du contrat v2 à D-07 (R-TECH) et D-08 (R-JUR + R-IA), ou créer une décision dédiée. | Responsable du projet |
| A-09 | BASSE | **Signature A-IMPL différente du nom.** Le nom est « Beaudry Jean », la validation « js.beadry ». | 88 §2 | Confirmer l'orthographe. | Beaudry Jean |
| A-10 | BASSE | **Cases mal formées.** `[ x]` et `[]` ne sont pas reconnues comme des cases cochées par tous les afficheurs Markdown (88 l. 32, 96, 100). | 88 | Normaliser en `[x]` et `[ ]` sans changer le sens. | Responsable du projet |
| A-11 | BASSE | **Expérience de R-OPS sans exemples.** La fiche indique « 10 ans » alors que le champ demande aussi des exemples. | 88 §1 | Compléter si besoin. | Jean Kenley |
| A-12 | INFO | **Cinq points restent ouverts dans la note 86.** Ils sont signalés dans les fiches : la règle `related_source_identifier` (D-01), la liaison embedding/version (D-02), les transitions (D-04), la procédure de révocation (D-05) et les conditions d'admission `separate_act` / `reviewed_consolidation` (D-08). Une décision `APPROVED` sans réponse à ces points devrait être `APPROVED_WITH_RESERVATIONS`. | 89 | À traiter par chaque approbateur. | Approbateurs concernés |

## 5. Conditions restantes avant D-09

D-09 ne peut pas être examinée tant que toutes les conditions suivantes ne sont pas remplies. Aucune ne l'est à ce jour.

1. D-01 à D-08 sont enregistrées `APPROVED` ou `APPROVED_WITH_RESERVATIONS`, avec les 11 validations individuelles de la §2, chacune accompagnée d'une preuve vérifiable (A-01).
2. Les réserves éventuelles ont été acceptées par écrit (dossier 81 §12; note 86, D-09).
3. La procédure break-glass est documentée et approuvée (orientation D-03 de la note 86).
4. Une spécification de migration détaillée est examinée par R-TECH et R-SEC avant toute écriture (orientation D-02). Cela peut faire partie du périmètre autorisé par D-09, mais doit précéder toute migration.
5. L'acceptation d'A-IMPL est confirmée par une preuve (A-02), et son cumul avec R-TECH est déclaré dans la fiche D-09 (A-04).
6. A-IMPL fixe le périmètre, les dépendances, les tests, les restrictions réseau et la durée de validité (dossier 81 §11.4; registre 85, fiche D-09).
7. Les points A-01, A-03 et A-08 sont tranchés, car ils conditionnent la validité des décisions D-01 à D-08 elles-mêmes.

D-10 (Jean Kenley, R-OPS) n'est pas une condition de D-09, mais elle conditionne le démarrage d'AI.3G (dossier 81 §13).

## 6. Conclusion

Les fiches 89 sont cohérentes avec le registre 87 et citent la bonne version du dossier 81. **Aucune des 11 validations requises n'est enregistrée.**

Deux anomalies hautes empêchent pour l'instant de recueillir des décisions vérifiables :
- **A-01 :** aucun moyen opérationnel de signature individuelle ;
- **A-02 :** les acceptations de R-OPS et A-IMPL ne sont pas prouvées.

Je recommande de trancher A-01 à A-03, puis de compléter les champs des fiches 89 (A-06, A-07) avant de les envoyer aux approbateurs.

**Statut : `AI_3F_BLOCKED_APPROVAL`.** Ce rapport n'autorise rien et ne change aucun statut.
