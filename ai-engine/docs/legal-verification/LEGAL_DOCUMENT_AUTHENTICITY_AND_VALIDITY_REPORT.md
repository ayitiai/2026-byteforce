# Rapport d'authenticité, de validité et d'applicabilité — corpus juridique haïtien de JuriPredict

**Date de vérification :** 1er décembre 2026
**Nature :** audit documentaire assisté par IA. **Ce rapport n'est pas un avis juridique.** Toute conclusion sur la validité, la constitutionnalité ou l'applicabilité d'un texte doit être confirmée par un juriste haïtien qualifié (R-JUR, registre 87) ; les statuts restent `review_required: true`.

Livrables associés :

| Livrable | Contenu |
|---|---|
| `LEGAL_DOCUMENT_EVIDENCE_CATALOG.md` | Preuves E-01 à E-27 |
| `LEGAL_CORPUS_VERIFICATION_REGISTRY.json` | Registre exploitable par le backend |
| `LEGAL_DOCUMENT_VERSION_COMPARISON.md` | Matrice de comparaison des versions |
| `LEGAL_CORPUS_RAG_READINESS_REPORT.md` | Statuts d'admission dans le RAG |

---

## 1. Résumé exécutif

- **Code pénal (décret du 11 mars 2020)**
  - *Existence et publication :* bien corroborées par des reproductions. Publication au *Moniteur* Spécial n° 10 du 24 juin 2020. Signé par Jovenel Moïse et contresigné.
  - *Applicabilité :* le texte **n'est pas applicable comme droit en vigueur au 1er décembre 2026**, selon toutes les sources consultées. Il prévoyait une entrée en vigueur 24 mois après publication, a été reporté à plusieurs reprises, puis révisé par un décret adopté le 24 juin 2025. L'entrée en vigueur des codes révisés est annoncée pour le 1er janvier 2027.
  - *Lacunes :* aucun acte officiel de report n'a été obtenu, ni le texte révisé.
- **Constitution du 29 mars 1987**
  - *Existence et publication :* bien corroborées par un scan du *Moniteur* n° 36 du 28 avril 1987, hébergé par la DGB, et par une notice de catalogue.
  - *Applicabilité :* applicable **avec réserves**, telle qu'amendée.
  - *Point de vigilance :* un référendum sur une nouvelle constitution est annoncé pour le 13 décembre 2026.
- **Loi constitutionnelle du 9 mai 2011**
  - *Publication :* republiée « pour erreurs matérielles » au *Moniteur* n° 96 du 19 juin 2012, d'après deux reproductions gouvernementales distinctes et concordantes (DGB, OMRH). La chronologie (n° 58 du 13 mai 2011, arrêté du 3 juin 2011 au n° 72) est établie par le texte même de l'arrêté de 2012.
  - *Contestation :* la conformité du texte publié au texte voté a été **contestée publiquement** (sénateurs, juin 2012). Aucune décision juridictionnelle n'a été trouvée.
- **Limite générale :** aucun original du *Moniteur* n'a été consulté directement. Plusieurs sources demandées n'ont pas pu être lues : OIT, FAOLEX, PNUD et CEPAL (refus d'accès automatisé, 403), LexHaiti (erreur 500), Primature (domaine introuvable).

## 2. Méthodologie

1. Consultation des 11 sources imposées, puis recherches complémentaires (moteurs de recherche, presse, catalogues).
2. Téléchargement des PDF accessibles dans un dossier isolé, hors du dépôt. Calcul des empreintes SHA-256 et comparaison avec les fichiers du projet.
3. Comparaison du contenu des scans, en plus des empreintes : images de pages et lignes de texte OCR. Le but est de distinguer les copies d'un même scan des numérisations indépendantes.
4. OCR (Tesseract 5.4, français), réalisé pour cette vérification seulement, des deux reproductions de 2012. Recherche des marqueurs internes : en-têtes du *Moniteur*, formules de promulgation, signatures, dispositions finales.
5. Classement des preuves par niveau (1 à 4) ; une affirmation importante demande deux sources indépendantes.
6. Marquage **NON VÉRIFIÉ** de tout élément sans preuve. Aucune référence n'a été inventée.

**Fichiers du projet :** aucun fichier existant n'a été modifié. Les copies téléchargées et les OCR de vérification restent dans un dossier temporaire de travail, hors du dépôt.

## 3. Sources consultées

| Source imposée | Résultat |
|---|---|
| 1. OIT NATLEX (PDF du Code pénal) | ❌ HTTP 403 |
| 2. FAOLEX | ❌ HTTP 403 |
| 3. REDOP | ✅ notice et PDF (identique à la copie locale) |
| 4. HaitiDocs | ✅ notice et PDF (même scan que REDOP) |
| 5. DGB, page Constitution | ✅ page et PDF de 2011 (identique à la copie locale) |
| 6. OMRH (PDF de 2012) | ✅ téléchargé et passé à l'OCR |
| 7. CEPAL | ❌ HTTP 403 |
| 8. LexHaiti, *Moniteur* | ❌ HTTP 500 |
| 9. Primature, communiqué du 24/06/2025 | ❌ domaine introuvable (DNS) |
| 10. PNUD, 16/07/2026 | ❌ HTTP 403 (seul un résumé de moteur de recherche est disponible) |
| 11. Gazette Haïti, 27/12/2025 | ✅ lu |

Sources complémentaires lues : Juno7, Rezo Nòdwès, Le National (partiel), Vant Bèf Info, AlterPresse, Le Nouvelliste (partiel). Plusieurs autres ne sont connues que par des résumés de moteur de recherche, signalés comme tels dans le catalogue.

## 4. Analyse par document

### 4.1 Code pénal — décret du 11 mars 2020

| # | Question | Réponse | Confiance documentaire |
|---|---|---|---|
| 1 | Existe-t-il officiellement ? | Oui, d'après des reproductions concordantes. | Moyenne : reproductions d'un seul scan |
| 2 | Authenticité corroborée ? | Partiellement. Les marqueurs internes concordent avec deux notices d'archive (E-01 à E-03), mais toutes les copies proviennent du **même scan** (compilé le 22/05/2022). Aucune copie indépendante (OIT, FAOLEX) n'a pu être comparée. | Moyenne |
| 3 | Publié au *Moniteur* ? | Spécial n° 10 du 24 juin 2020, d'après l'en-tête courant du scan et HaitiDocs. **Original non consulté.** | Moyenne |
| 4 | Autorité émettrice ? | Président de la République (Jovenel Moïse), décret contresigné par le Premier ministre Joseph Jouthe et les ministres. | Moyenne à bonne |
| 5 | Adoption et publication documentées juridiquement ? | La formule de promulgation et les visas figurent dans le texte. **La base constitutionnelle d'un décret en matière pénale n'a pas été analysée** (constitutionnalité : non évaluée). | — |
| 6 | Modifications ? | Révision adoptée en Conseil des ministres le 24/06/2025, d'après plusieurs articles de presse (E-06, E-08, E-09). **Texte et référence au *Moniteur* non obtenus** pour le Code pénal. | Faible à moyenne |
| 7 | Entré en vigueur ? | **Non**, selon toutes les sources consultées. Entrée en vigueur prévue 24 mois après publication (soit le 24/06/2022), reportée à plusieurs reprises ; report « par décret » le 24/12/2025 ; 01/01/2027 annoncé par le MJSP. Aucun acte de report n'a été obtenu. | Moyenne (sources concordantes, toutes secondaires) |
| 8 | Applicable au 1er/12/2026 ? | **Non comme droit en vigueur**, sous réserve de validation par R-JUR. Les sources consultées présentent le droit pénal de 1835 et ses modifications comme toujours appliqué ; ces textes ne sont pas dans le corpus. | Moyenne |
| 9 | Intégrable dans JuriPredict ? | **ACCEPTED_WITH_WARNING**, uniquement comme texte publié non en vigueur. | — |
| 10 | Réserves dans les réponses du RAG | Non en vigueur ; révisé en 2025 ; nouvelle date annoncée (01/01/2027) non confirmée par un acte ; copie OCR non comparée à l'original ; jamais « la loi prévoit ». | — |

### 4.2 Constitution du 29 mars 1987

| # | Question | Réponse | Confiance |
|---|---|---|---|
| 1 | Existe-t-elle officiellement ? | Oui. | Bonne |
| 2 | Authenticité corroborée ? | Scan du *Moniteur* n° 36 du 28/04/1987 hébergé par la DGB (E-17), avec en-têtes, pagination du journal et signatures ; la référence est corroborée par une notice de bibliothèque (E-18, résumé de recherche). | Bonne pour la provenance ; moyenne pour la fidélité |
| 3 | Publiée au *Moniteur* ? | N° 36, 142e année, numéro extraordinaire, 28 avril 1987. Une version créole aurait été publiée le même jour (résumé de recherche, **non vérifié**). | Bonne |
| 4 | Autorité ? | Assemblée nationale constituante ; adoption par référendum le 29/03/1987, d'après des sources secondaires (E-19, **non ouvert**). | Moyenne |
| 5 | Adoption et publication documentées ? | Publication documentée par le scan ; adoption documentée seulement par des sources secondaires. | Moyenne |
| 6 | Modifications ? | Oui : loi constitutionnelle du 9 mai 2011 (voir 4.3). Un projet de nouvelle constitution est soumis à référendum le 13/12/2026 (annoncé, contesté, non tenu à la date de l'audit). | Bonne pour 2011 ; faible pour 2026 |
| 7 | Entrée en vigueur ? | Oui (1987). Suspension en 1988-1989 mentionnée par une source secondaire, non vérifiée. | Moyenne |
| 8 | Applicable au 1er/12/2026 ? | **Applicable avec réserves**, telle qu'amendée en 2011/2012. Le texte original n'est plus la version en vigueur pour les articles amendés. | Moyenne |
| 9 | Intégrable ? | **ACCEPTED_WITH_WARNING**, couplée avec l'amendement. | — |
| 10 | Réserves | Article peut-être amendé ; OCR d'un scan ; vérifier la version amendée ; référendum annoncé pour le 13/12/2026. | — |

### 4.3 Loi constitutionnelle du 9 mai 2011 (publiée le 19 juin 2012)

| # | Question | Réponse | Confiance |
|---|---|---|---|
| 1 | Existe-t-elle officiellement ? | Oui. | Bonne |
| 2 | Authenticité corroborée ? | Deux numérisations **distinctes**, hébergées par deux institutions publiques (DGB et OMRH), concordent : 87 % des lignes identiques. La copie DGB est identique octet pour octet à la copie locale. | Bonne |
| 3 | Publiée au *Moniteur* ? | N° 96, 167e année, numéro extraordinaire, 19 juin 2012. Première publication au n° 58 du 13 mai 2011, rapportée par l'arrêté du 3 juin 2011 (n° 72 du 6 juin 2011), selon l'arrêté de 2012 lui-même. | Bonne pour le n° 96 ; moyenne pour 2011 (non obtenu) |
| 4 | Autorité ? | Assemblée nationale (vote du 9 mai 2011) ; publication ordonnée par arrêté du Président Michel Joseph Martelly du 19 juin 2012, au vu de correspondances du Bureau de l'Assemblée nationale et du Président de la Cour de cassation. | Bonne |
| 5 | Procédure documentée ? | Oui dans ses étapes, mais **contestée** : communiqué de sénateurs du 26/06/2012 (E-23), controverse sur l'article 137, rapport d'un groupe de juristes indépendants (non consulté). **Validité formelle et constitutionnalité : non évaluées.** | — |
| 6 | Modifications ultérieures ? | Aucune trouvée. | Moyenne |
| 7 | Entrée en vigueur ? | Résulte de la publication de 2012 selon l'arrêté ; **à confirmer par R-JUR**, compte tenu de la contestation. | Faible à moyenne |
| 8 | Applicable au 1er/12/2026 ? | **Applicable avec réserves**, en tant que texte publié. La contestation de 2012 n'a donné lieu, à notre connaissance, à aucune décision juridictionnelle. | Moyenne |
| 9 | Intégrable ? | **ACCEPTED_WITH_WARNING**, après un OCR relu et l'accord de R-JUR. | — |
| 10 | Réserves | Texte reproduit pour erreurs matérielles ; conformité au texte voté contestée ; pas de décision juridictionnelle trouvée. | — |

### 4.4 Textes ultérieurs (réforme pénale de 2025 à 2027)

- **Décret révisant le Code pénal (24/06/2025)**
  - *Adoption :* rapportée par plusieurs articles de presse.
  - *Publication :* **non vérifiée**. La seule référence au *Moniteur* trouvée, Spécial n° 44-A, concerne le Code de procédure pénale et provient d'une source unique.
  - *Texte :* non obtenu.
  - *Statut :* QUARANTINED.
- **Décret de report (24/12/2025)** : rapporté par Gazette Haïti d'après un communiqué de la Primature. **Numéro et texte non vérifiés.** Statut : QUARANTINED.
- **Entrée en vigueur au 01/01/2027** : annoncée par le MJSP (juillet 2026) et, selon un résumé de recherche, par le Premier ministre. **Aucun acte officiel obtenu.**

## 5. Écarts et contradictions

| Sujet | Contradiction | Traitement |
|---|---|---|
| Numéro du *Moniteur* de 2012 | Les résultats de recherche citent le n° 96 et le n° 98 | Les deux reproductions gouvernementales portent le **n° 96** : retenu |
| Dates d'entrée en vigueur du Code pénal | 24/06/2022 (texte de 2020), juin 2025 (report), 24/12/2025 (annonce sur X), report du 24/12/2025, 01/01/2027 | Présentés dans l'ordre chronologique ; aucun acte officiel obtenu |
| Article de Radio Télé Monopole (24/06/2025) | Évoque un « Code pénal révisé du 1er mars 2020 » entrant en vigueur le 24/06/2025, en vertu d'un décret du 24/01/2024 | Résumé de recherche seulement, incohérent avec les autres sources : **non retenu** |
| Rezo Nòdwès | Reproduit l'en-tête d'un décret tout en écrivant que le texte « reste attendu » | Source unique et incohérente : référence non retenue comme preuve |
| Nombre d'articles du Code pénal de 2020 | HaitiDocs : 1 036 ; la segmentation de démo détecte des numéros jusqu'à 1 056 | Écart non résolu ; il provient probablement d'erreurs d'OCR dans la démo |
| Date de la Constitution sur le site de la DGB | Titre au 29/03/1987, colonne « Date » au 28/04/1987 | Le 28/04/1987 correspond au numéro du *Moniteur* (publication) |

## 6. Risques juridiques pour JuriPredict

1. **Le risque principal : présenter le Code pénal de 2020 comme du droit en vigueur.** C'est le cas si la réponse dit « la loi prévoit… » à partir d'un texte non en vigueur et déjà révisé. L'avertissement actuel de la démo (« applicabilité non vérifiée ») est insuffisant.
2. **Citer une rédaction constitutionnelle remplacée** pour les articles amendés en 2011/2012.
3. **Ignorer la contestation de l'amendement**, par exemple sur l'article 137.
4. **Changement prochain du cadre :** référendum constitutionnel annoncé (13/12/2026), codes révisés annoncés (01/01/2027). Le corpus deviendra obsolète sans veille.
5. **Lacune majeure :** le droit pénal présenté comme appliqué (Code de 1835 et modifications) est absent du corpus.

## 7. Conclusion globale

| Catégorie | Documents |
|---|---|
| Authenticité établie par un original | **Aucun** (aucun original du *Moniteur* consulté) |
| Authenticité corroborée par des reproductions | Constitution 1987 ; loi constitutionnelle de 2011 (publication 2012) ; Code pénal 2020 (scan unique, corroboration plus faible) |
| Provenance officielle établie (hébergement par une institution publique haïtienne) | Constitution 1987 (DGB) ; loi constitutionnelle de 2011 (DGB, OMRH). **Pas le Code pénal 2020**, dont la copie vient d'une archive privée (REDOP) |
| Validité formelle suffisamment documentée | Aucune conclusion possible sans R-JUR. Procédure documentée pour 1987 et pour 2012 (cette dernière contestée) |
| Applicabilité confirmée | **Aucune confirmée par un acte primaire.** Constitution amendée : applicable avec réserves selon les sources |
| Documents nécessitant une validation juridique complémentaire | Tous |
| Interdits comme référence de droit actuellement applicable | **Code pénal 2020** (non en vigueur) ; décret révisé de 2025 (texte absent) ; copie de 26 pages de provenance inconnue ; projet de constitution de 2026 |

**Recommandation finale :** conserver le corpus actuel en démonstration avec des avertissements renforcés et par document. N'admettre aucun texte comme droit applicable avant la revue de R-JUR, fiche signée à l'appui. Les actions à mener sont détaillées dans `LEGAL_CORPUS_RAG_READINESS_REPORT.md` §4.
