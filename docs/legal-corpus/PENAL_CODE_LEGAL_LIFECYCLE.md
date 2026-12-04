# Code pénal : cycle de vie juridique (1835, 2020, 2025, 2027)

Date : 3 décembre 2026. **Aucune conclusion de ce document n'a été validée par un juriste haïtien.**

## 1. Ce que JuriPredict contient réellement

| Corpus | Contenu indexé | Statut |
|---|---|---|
| A. Droit pénal **actuellement applicable** (Code pénal de 1835 et lois pénales postérieures) | **Rien** | **SOURCE_MISSING** : aucun texte de 1835 ni loi pénale spéciale dans le dépôt |
| B1. Code pénal 2020, **texte initial** (décret du 11 mars 2020) | 1 011 fragments (OCR, `penal-code-2020`) | FUTURE_EFFECTIVE, statut provisoire ; non applicable |
| B2. Code pénal **révisé de 2025** | **Rien** | **REVISED_2025_OFFICIAL_TEXT_NOT_OBTAINED** |

**Conséquence.** JuriPredict ne peut pas dire quel est le droit pénal applicable aujourd'hui. Il peut seulement montrer ce que prévoyait le texte initial de 2020.

## 2. Chronologie

Niveau de preuve : **O** = source officielle consultée ; **S** = source secondaire (presse, agence) ; **R** = rapporté, non consulté.

| Date | Événement | Preuve | Statut |
|---|---|---|---|
| 1835 | Code pénal haïtien, base du droit pénal applicable | R | Non indexé |
| 11/03/2020 | Décret portant Code pénal | O (texte du décret dans le PDF) | Indexé (texte initial) |
| 24/06/2020 | Publication, *Le Moniteur*, numéro spécial 10 | O (en-tête du PDF FAOLEX : « JOURNAL OFFICIEL… NUMERO SPECIAL… Mercredi 24 Juin 2020 », OCR) | VERIFIED pour la référence |
| 24/06/2022 | Entrée en vigueur prévue par le décret de 2020 (24 mois) ; non appliquée | S (catalogue E-08, E-14) | Non vérifié |
| 24/06/2024 | Numéro spécial du *Moniteur* reportant l'entrée en vigueur à juin 2025 | S (Le Nouvelliste, résultat de recherche) | Non vérifié |
| 24/06/2025 | Conseil des ministres : adoption des décrets révisant le Code pénal et le Code de procédure pénale | S (Juno7 25/06/2025, Le National 26/06/2025) ; communiqué de la Primature **inaccessible** (DNS) | Adoption plausible, **texte non obtenu** |
| 24/06/2025 | « Spécial n° 44-A » cité pour une publication | S (un seul média, non relié à une page vérifiable) | Non vérifié |
| 24/12/2025 | Conseil des ministres : report de l'entrée en vigueur, « formalisé par décret », sans nouvelle date | S (InfoNation, Ted'Actu 25/12/2025) | **Décret non obtenu** |
| 15-16/07/2026 | Lancement de la mise en œuvre (MJSP, PNUD) ; application « prévue pour le 1er janvier 2027 » | S (Vant Bèf Info ; article du PNUD **inaccessible**, HTTP 403) | Date **provisoire** |
| 2026 | Rapport S/2026/706 du Conseil de sécurité | Document **inaccessible** (HTTP 403) | Non vérifié |
| **01/01/2027** | Entrée en vigueur annoncée des codes révisés | S uniquement | `PROVISIONAL_SECONDARY_SOURCES` |

## 3. Sources consultées pendant cette mission

| Source | Résultat |
|---|---|
| FAOLEX `hai210028.pdf` (Code pénal 2020) | Téléchargé : 214 pages, SHA-256 `c5e68a7b…3c80`, couche texte OCR. **Pas byte-identique** à la copie du dépôt (`0a292409…93fe`, 214 pages, image seule). Écart visuel moyen de 11 à 20 niveaux de gris sur 6 pages comparées : probablement la même édition, scannée ou compressée différemment. **Identité non établie.** |
| Communiqué de la Primature (`communication.gouv.ht`) | Inaccessible : échec DNS depuis l'environnement d'audit |
| Article du PNUD du 16/07/2026 | Inaccessible (HTTP 403) |
| Rapport S/2026/706 (`digitallibrary.un.org`) | Inaccessible (HTTP 403) |
| Recherche du texte révisé de 2025 (Moniteur, MJSP, Primature, FAOLEX, PNUD) | **Aucun texte intégral officiel trouvé** |

Le contournement de ces refus d'accès, par exemple en usurpant l'identité d'un navigateur, a été **refusé et n'a pas été tenté**. Ces pages doivent être consultées par une personne, dans un navigateur.

## 4. Documents officiels manquants

1. Le **décret révisé portant Code pénal** adopté le 24 juin 2025 : texte intégral et référence au *Moniteur*.
2. Le **décret de report** de décembre 2025 : texte, date, référence au *Moniteur*, phases de mise en œuvre.
3. Tout **décret fixant le 1er janvier 2027** comme date d'entrée en vigueur, ou toute disposition transitoire.
4. Le texte consolidé du **Code pénal de 1835** et des **lois pénales postérieures** en vigueur, choisis par un juriste.
5. La confirmation officielle de la publication de 2020, édition imprimée du *Moniteur* spécial n° 10.

## 5. Règles appliquées par le moteur (`ai-engine/app/demo/legal_time.py`)

| Question | Comportement | Exemple vérifié en direct (3 décembre) |
|---|---|---|
| Droit pénal **actuel** (« actuellement », « en vigueur », « applicable », « kounye a »…) | **Abstention immédiate**, sans appel au modèle. Motif : le droit applicable (1835 et lois postérieures) n'est pas indexé ; le texte de 2020 n'est pas en vigueur. Avertissement `applicable_law_not_indexed`. | « Quelle est la peine actuellement applicable pour le vol ? » → abstention en 0,0 s |
| Droit pénal **à une date passée** (« en 2024 ») | Même abstention, avec la date | Test unitaire |
| **Futur code** (« nouveau code », « 2027 », « code révisé ») | Réponse depuis le texte initial de 2020, introduite par « Selon le Code pénal de 2020… non en vigueur », avec les avertissements `not_in_force` et `future_law_version` : la version de 2025 n'a pas été obtenue et peut différer ; date de 2027 provisoire | « Quelle peine le nouveau Code pénal prévoit-il pour le vol ? » → art. 476, les 2 avertissements |
| Question sans indication de date | Comportement inchangé : réponse depuis le texte de 2020 avec l'encadré « non en vigueur » | Tests de non-régression |
| Après le 1er janvier 2027 | **Aucune activation automatique** : `activation_authorized = False` tant qu'un juriste n'a pas consigné le texte officiel définitif et les dispositions transitoires | Test : une question au 1er mars 2027 est toujours refusée pour le droit applicable |

Les tests correspondants se trouvent dans `ai-engine/tests/test_demo_legal_versions.py` (classe `PenalTimeTests`).

## 6. Statuts

| Document | Authenticité | Fidélité du texte | Applicabilité |
|---|---|---|---|
| Code pénal 1835 et lois postérieures | SOURCE_MISSING | — | APPLICABILITY_UNCERTAIN (à établir par un juriste) |
| Code pénal 2020, texte initial | SOURCE_VERIFIED pour la publication (en-tête du *Moniteur*) ; provenance de la copie indexée à confirmer | EXTRACTION_PENDING (OCR non relu, 15 % des fragments sans numéro d'article) | FUTURE_EFFECTIVE, statut provisoire ; superseded probable par la révision de 2025 |
| Code pénal révisé 2025 | SOURCE_MISSING | — | FUTURE_EFFECTIVE annoncé (1er janvier 2027, sources secondaires) |
| Décret de report de décembre 2025 | SOURCE_MISSING | — | — |
