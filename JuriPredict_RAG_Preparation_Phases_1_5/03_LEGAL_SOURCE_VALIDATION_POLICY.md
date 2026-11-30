# 03 — Politique de validation des sources juridiques

**Version :** 1.0 · **Statut :** proposition à faire approuver par un juriste haïtien

## 1. Principe

La provenance du fichier, l'authenticité de l'acte, sa publication, son entrée en vigueur, son applicabilité à une date donnée et son état d'ingestion sont des dimensions différentes. Aucun statut ne doit être inféré d'un autre.

## 2. Hiérarchie des sources

### Niveau A — source juridique primaire

- exemplaire du *Moniteur* ou autre publication officielle ;
- copie certifiée ou publication provenant d'une institution publique compétente ;
- document officiel signé ou authentifiable, avec date, numéro et référence vérifiables.

### Niveau B — dépôt institutionnel d'une reproduction officielle

- ministère, direction publique, juridiction, institution publique ou organisme international hébergeant une reproduction d'un texte officiel ;
- utiliser comme moyen de confirmation et d'accès, en conservant la distinction entre l'institution émettrice et l'hébergeur.

### Niveau C — archive documentaire secondaire

- archive universitaire, bibliothèque, projet de recherche, organisme de conservation documentaire ou base juridique non gouvernementale ;
- utile pour découvrir, identifier et comparer les versions ; ne suffit pas seule à prouver l'applicabilité actuelle lorsque l'acte primaire est accessible ou que le statut est litigieux.

### Niveau D — presse, commentaire et analyse

- utile pour détecter un changement, un report, une adoption ou une controverse ;
- ne pas indexer comme texte normatif ; rechercher le décret, l'arrêté, la loi ou le numéro du *Moniteur* sous-jacent.

## 3. Fiche obligatoire par document

Pour chaque acte, conserver :

- identifiant stable et type d'acte ;
- juridiction ;
- autorité émettrice ;
- titre exact tel qu'imprimé ;
- date d'adoption/signature ;
- date de promulgation si distincte ;
- date de publication ;
- numéro, année et numéro spécial du *Moniteur* ;
- date d'entrée en vigueur explicitement prévue ;
- durée, échéance et éventuel report ;
- textes qui modifient, abrogent, remplacent ou complètent ;
- version et empreinte SHA-256 du fichier ;
- URL exacte, type d'hébergement et date de consultation ;
- statut de redistribution, licence ou condition d'accès ;
- réviseur, date et compte rendu de validation.

Les champs inconnus doivent rester vides ou être libellés `unknown`. Ne jamais reconstituer une date par déduction silencieuse.

## 4. Statuts documentaires

### `verification_status`

- `pending` : identification/provenance ou authenticité pas encore suffisamment contrôlée.
- `verified` : les métadonnées d'identification et la provenance ont été vérifiées contre une source de référence.
- `rejected` : fichier erroné, incomplet, altéré ou provenance non acceptable.

### `legal_status`

Utiliser les valeurs du schéma initial :

- `in_force`
- `partially_in_force`
- `repealed`
- `superseded`
- `pending_legal_review`
- `unknown`

Pour les actes qui ont un effet ponctuel ou une date d'effet future, conserver une explication structurée en plus du statut. Ne pas forcer une classification `in_force`/`repealed` si elle ne correspond pas à l'acte.

### `ingestion_status`

- `not_ingested`
- `extracted`
- `reviewed`
- `ready_for_indexing`
- `indexed`
- `failed`

## 5. Règles d'éligibilité pour retrieval

Un document ne peut être servi comme fondement du droit applicable à la date D que si toutes les conditions suivantes sont réunies :

1. provenance et identité vérifiées ;
2. texte complet et lisible, transcription validée ;
3. statut juridique revu par une personne compétente ;
4. période d'applicabilité couvrant D ;
5. juridiction égale à celle demandée ;
6. aucune abrogation, modification ou disposition transitoire non résolue qui affecte la réponse ;
7. citation vers un article et une page source vérifiables.

Les documents `pending`, `rejected`, `unknown` ou `pending_legal_review` peuvent être conservés pour recherche historique ou revue interne, mais ne doivent pas être présentés comme sources actuelles vérifiées. L'option par défaut du retrieval juridique public doit exclure ces documents.

## 6. Gestion des versions et chronologie

Créer une nouvelle version à chaque modification matérielle. Conserver les versions antérieures pour les questions historiques, sans les confondre dans l'index courant.

Modéliser séparément :

- date de l'acte ;
- date de publication ;
- date d'entrée en vigueur ;
- date de fin d'effet ;
- date de début/fin de chaque disposition si l'acte est modifié partiellement.

Une révision ne doit pas écraser l'original. Les relations à stocker comprennent `amends`, `repeals`, `replaces`, `implements`, `corrects`, `refers_to` et `postpones_effective_date`.

## 7. Cas particulier — Code pénal de 2020 et révision annoncée en 2025

Chronologie documentaire à surveiller :

- Le fichier fourni reproduit le décret du 11 mars 2020 publié dans le *Moniteur*, Spécial n° 10, le 24 juin 2020.
- La Primature a annoncé le 26 juin 2025 l'adoption par le Conseil des ministres du 24 juin 2025 de décrets révisant les codes de 2020.
- Un report de décembre 2025 a été rapporté par la presse ; obtenir l'acte officiel correspondant.
- Le PNUD a annoncé le 16 juillet 2026 que les nouveaux codes devaient entrer en vigueur en janvier 2027 ; le rapport ONU S/2026/800 reprend l'échéance du 1er janvier 2027.

Conséquences :

- le PDF 2020 ne peut pas être classé comme code pénal courant sur la base de son seul scan ;
- obtenir les textes révisés de 2025 et les actes de report/transitoires ;
- obtenir le code de 1835 actuellement appliqué avant la date d'entrée en vigueur annoncée ;
- inscrire l'échéance de 2027 comme `announced_effective_date` ou note de calendrier tant que l'acte officiel n'a pas été vérifié ;
- programmer une vérification du *Moniteur* et du MJSP avant le 1er janvier 2027 et après cette date.

## 8. Cas particulier — numéro du Moniteur du 19 juin 2012

Le PDF de 32 pages contient plusieurs unités documentaires :

- PDF pp. 1–3 : arrêté du 19 juin 2012 annulant l'arrêté du 3 juin 2011 ;
- PDF p. 4 : page de garde de la loi constitutionnelle ;
- PDF pp. 5–21 : loi constitutionnelle reproduite pour erreurs matérielles ;
- PDF pp. 22–32 : correspondances et pièces attachées.

Le catalogue institutionnel de la Direction générale du Budget référence séparément la Constitution du 29 mars 1987 et la loi constitutionnelle du 9 mai 2011 portant amendement, datée du 19 juin 2012. Le texte original 1987 doit donc être obtenu ; le PDF 2012 ne constitue pas à lui seul un texte constitutionnel consolidé complet.

## 9. Workflow de validation humaine

1. **Document controller** : contrôle fichier, hash, pages, métadonnées, doublons.
2. **Document specialist** : vérifie extraction, OCR et référence article/page.
3. **Juriste/relecteur habilité** : valide la nature de l'acte, la relation aux autres actes, les dates et le statut.
4. **Corpus administrator** : publie une version de corpus approuvée, avec journal d'audit.
5. **Second reviewer** : obligatoire pour les modifications sensibles de statut, abrogation, entrée en vigueur ou conflit de versions.

Chaque validation doit être horodatée et signée dans le système (identifiant du réviseur, décision, note et hash de la version examinée).

## 10. Contradictions et retrait

- Ne jamais laisser le LLM arbitrer une contradiction normative sans sources et règle de priorité validées.
- Créer un ticket de revue quand deux sources présentent des dates, numéros ou formulations incompatibles.
- Suspendre le document du retrieval courant si le doute concerne l'applicabilité.
- Conserver le document historique et l'historique de retrait.
- Réindexer de manière versionnée après décision humaine.

## 11. Sources de contrôle

- Primature, communiqué du 26 juin 2025 : https://communication.gouv.ht/communiques/communique-de-presse-de-la-primature-6/
- PNUD, 16 juillet 2026 : https://www.undp.org/fr/haiti/actualites/apres-pres-de-deux-siecles-dapplication-haiti-prepare-la-mise-en-oeuvre-de-ses-nouveaux-codes-penal-et-de-procedure-penale
- ONU, rapport S/2026/800 : https://digitallibrary.un.org/record/4130199/files/S_2026_800-FR.pdf
- DGB, collection Constitution : https://budget.gouv.ht/cadre-reglementaire/Constitution
- REDOP, notice Code pénal 2020 : https://redop.charesso.org/document/redop0112-code-penal-decret-publie-le-24-juin-2020/
- REDOP, notice loi constitutionnelle 2012 : https://redop.charesso.org/document/redop0003-loi-constitutionnelle-portant-amendement-de-la-constitution-de-1987-re/

**Règle finale :** « vérifié » signifie que le document est correctement identifié et authentifié ; cela ne signifie pas automatiquement que toutes ses dispositions sont aujourd'hui en vigueur.
