# Rapport de préparation RAG — corpus juridique haïtien

**Date :** 1er décembre 2026. Registre : `LEGAL_CORPUS_VERIFICATION_REGISTRY.json`. Preuves : `LEGAL_DOCUMENT_EVIDENCE_CATALOG.md`.

Les statuts ci-dessous décident de l'**admission documentaire** dans JuriPredict. Ce ne sont **pas** des décisions sur la validité juridique des textes, qui relèvent d'un juriste haïtien qualifié (R-JUR) et, le cas échéant, des juridictions.

## 1. Décisions d'admission proposées

| Document | Statut proposé | Portée autorisée | Avertissements obligatoires dans les réponses |
|---|---|---|---|
| Code pénal, décret du 11/03/2020 (`HT-PENAL-2020-001`) | **ACCEPTED_WITH_WARNING** | Uniquement comme **texte publié en 2020, non en vigueur** (référence historique et préparatoire) | Non entré en vigueur selon les sources consultées ; révisé par un décret adopté le 24/06/2025 (texte absent du corpus) ; entrée en vigueur des codes révisés annoncée pour le 01/01/2027 ; copie OCR non comparée à l'original |
| Code pénal révisé de 2025 (`HT-PENAL-2025-REV-001`) | **QUARANTINED** | Aucune : texte officiel non obtenu | — |
| Décret de report du 24/12/2025 (`HT-PENAL-2025-POSTPONE-001`) | **QUARANTINED** | Aucune : texte non obtenu | — |
| Code pénal de 1835 et lois modificatives (`HT-PENAL-1835-001`) | **QUARANTINED** (lacune du corpus) | Aucune : non collecté | — |
| Constitution du 29/03/1987 (`HT-CONST-1987-001`) | **ACCEPTED_WITH_WARNING** | Texte original de 1987, à **coupler** avec l'amendement | Article possiblement modifié en 2011/2012 ; copie OCR d'un scan du *Moniteur* hébergé par la DGB ; référendum annoncé pour le 13/12/2026 |
| Loi constitutionnelle de 2011, publiée le 19/06/2012 (`HT-CONST-2011-AMEND-001`) | **ACCEPTED_WITH_WARNING**, à indexer après un OCR relu et la validation de R-JUR | Version amendée des articles listés dans la matrice de comparaison | Reproduction pour erreurs matérielles au *Moniteur* n° 96 ; conformité au texte voté contestée publiquement ; aucune décision juridictionnelle trouvée |
| Copie « Constitution amendée » de 26 pages du frontend (`HT-CONST-1987-UNVERIFIED-COPY`) | **QUARANTINED** | Aucune : provenance inconnue | — |
| Projet de constitution soumis à référendum (`HT-CONST-2026-REFERENDUM-WATCH`) | **QUARANTINED** (veille) | Aucune | — |

**Aucun document ne reçoit le statut ACCEPTED** : aucune source primaire n'a été consultée directement, et aucune revue juridique n'a été faite.

**Aucun document ne reçoit REJECTED** : aucun élément n'indique une falsification ou une corruption. Les copies concordent avec les notices et entre elles.

## 2. Conséquences immédiates pour la démo actuelle

**Le Code pénal indexé n'est pas du droit applicable.** La démo indexe le décret de 2020 et l'affiche « non vérifié ». Les sources consultées indiquent qu'il n'est **pas en vigueur** au 1er décembre 2026, et qu'il a été **révisé** avant toute entrée en vigueur. Toute réponse pénale doit donc dire explicitement qu'elle s'appuie sur un texte publié non en vigueur. L'avertissement actuel, « applicabilité non vérifiée », est trop faible.

**La Constitution indexée est la version de 1987.** Pour les articles 12, 16, 18, 32, 63, 134, 135, 137 et les autres articles listés, la réponse peut citer une rédaction remplacée en 2012.

**Les documents restent tels quels.** Ces constats ne modifient ni l'index ni les fichiers. Cela relève d'une décision séparée.

## 3. Exigences techniques pour JuriPredict

| Exigence | État actuel | Ce qu'il faut faire |
|---|---|---|
| Identifiant unique et version juridique | Partiel (`source_key` de démo) | Reprendre `document_id` et `legal_version` du registre |
| Date de publication et période d'applicabilité | Absent | Champs `publication_date` et `applicability_period`, et filtre « en vigueur à la date de la question » |
| Autorité émettrice, source primaire, sources de corroboration | Absent | Champs du registre, plus les identifiants de preuve |
| Empreinte SHA-256 | ✅ (vérifiée avant indexation) | Conserver |
| Historique des modifications | Absent | Relations `amended_by`, `revised_by` et `postponed_by` (cf. modèle de relations du dossier AI.3F 81) |
| Statut de vérification et date de dernière vérification | Partiel (« non vérifié » global) | Statut par document, issu du registre, avec date |
| Séparation par juridiction et domaine | ✅ (HT ; corpus constitutionnel et pénal) | Conserver |
| Conservation des PDF originaux | ✅ (fichiers inchangés) | Archiver aussi les reproductions téléchargées (OMRH, DGB 2011), avec leurs empreintes |
| Contrôle des doublons | Partiel | Comparer les empreintes **et** le contenu des images : REDOP et HaitiDocs ont des fichiers différents mais le même scan |
| Traçabilité des citations | ✅ (passage, page PDF, extrait) | Ajouter `document_id`, `legal_version` et le statut d'applicabilité à chaque citation |
| Retrait de l'index sans suppression de l'archive | Partiel (rechargement par source) | Drapeau `indexed: false` par document, en conservant les artefacts |
| Revue juridique avant tout changement de statut | Prévue (gouvernance AI.3F, R-JUR) | Aucun statut du registre ne doit être modifié sans fiche signée (registre 85, §4) |

**Règle de génération à imposer :** une citation documentaire ne doit jamais devenir une affirmation de droit applicable. Pour un texte de statut `not_applicable_as_current_law`, la réponse doit employer une formule du type « le décret de 2020, non en vigueur, prévoyait… », jamais « la loi prévoit… ».

## 4. Recommandation

1. **Garder le Code pénal de 2020** dans la démo, mais **remplacer son avertissement** par celui du registre (« texte publié non en vigueur… »). Cela demande une autorisation de modification du code de démo.
2. **Indexer l'amendement de 2011** (OCR relu) et **coupler** chaque article de 1987 modifié avec sa version de 2012, après revue par R-JUR.
3. **Obtenir les textes manquants** auprès de sources primaires : décret révisé de 2025, décret de report du 24/12/2025, *Moniteur* n° 58 et n° 72 de 2011, Code pénal de 1835 et ses modifications.
4. **Consulter OIT/NATLEX et FAOLEX manuellement**, dans un navigateur, pour obtenir une copie indépendante du décret de 2020.
5. **Faire valider le registre par R-JUR** (Cavana Antoine), fiche signée à l'appui, avant tout passage d'un statut à ACCEPTED.
6. **Revérifier après le 13 décembre 2026** (référendum constitutionnel) et après le 1er janvier 2027 (entrée en vigueur annoncée des codes révisés).
