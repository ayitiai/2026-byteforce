# Catalogue des preuves — corpus juridique haïtien de JuriPredict

**Date de vérification :** 1er décembre 2026
**Statut :** document de travail. Aucune conclusion de ce catalogue ne constitue une validation juridique ; la décision appartient à un juriste haïtien qualifié (R-JUR).

## Échelle de fiabilité

| Niveau | Nature |
|---|---|
| 1 | Source primaire consultée directement : original du *Moniteur*, acte signé, décision juridictionnelle |
| 2 | Source institutionnelle haïtienne : site gouvernemental, ou reproduction hébergée par une institution publique |
| 3 | Organisation internationale (OIT, FAO, PNUD, CEPAL, OEA) |
| 4 | Archive privée, presse, catalogue de bibliothèque, résultat de moteur de recherche |

**Règles d'interprétation :**
- **Aucun exemplaire original du *Moniteur* n'a pu être consulté.** Aucune preuve n'atteint donc le niveau 1. Les scans du *Moniteur* hébergés par la DGB et l'OMRH sont classés au niveau 2 : ce sont des reproductions, pas l'original.
- **Deux copies d'un même fichier ou d'un même scan comptent pour une seule preuve.**
- **Méthode :** les empreintes SHA-256 ont été calculées localement le 1er décembre 2026. Les textes cités viennent d'un OCR (Tesseract 5.4, français) réalisé pour cette vérification, ou de l'OCR déjà présent dans le dépôt, ce qui peut entraîner des erreurs de lecture.

---

## A. Code pénal — décret du 11 mars 2020

| ID | Source et accès | Niveau | Éléments confirmés | Reste à vérifier |
|---|---|---|---|---|
| **E-01** | Copie locale `frontend/public/resources/legal/haiti-penal-code-supplied-copy.pdf` — 214 p., 42 780 820 octets, SHA-256 `0a29240986269f0a370585b416755d613811b3e90e6386ad4e89a6c562c893fe` | Copie numérique d'un scan (preuve interne) | Indices internes au document (voir ci-dessous) | Fidélité à l'original du *Moniteur* ; origine du scan |
| **E-02** | REDOP / CHARESSO, notice `redop0112` — https://redop.charesso.org/document/redop0112-code-penal-decret-publie-le-24-juin-2020/ ; PDF https://documents.charesso.org/documents/redop0112-2020-le-moniteur-code-penal-decret-publie-le-24-juin-2020.pdf | 4 | PDF téléchargé **identique octet pour octet à E-01** (même SHA-256). Notice : « Décret du 11 mars 2020, publié le 24 juin 2020 », autorité émettrice « Présidence de la République d'Haïti », publication « Le Moniteur, 2020-06-24 ». La notice avertit qu'elle ne confirme pas l'état d'application actuel. | Numéro du *Moniteur* non indiqué par la notice |
| **E-03** | HaitiDocs — https://www.haitidocs.org/doc/ht-decret-2020-code-penal ; PDF https://docs.haitidocs.org/ht-decret-2020-code-penal.pdf (SHA-256 `a2714ffa…b2f8ba`, 42 787 455 octets) | 4 | **Mêmes 214 images de pages que E-02** et même date de création interne (22/05/2022, généré par FPDF), avec des métadonnées réécrites. La notice indique *Le Moniteur* Spécial n° 10 du 24 juin 2020, 1 036 articles, 7 livres, entrée en vigueur 24 mois après publication. | **Même scan que E-02 : pas une preuve indépendante.** La notice renvoie à une source « archivesjuridiquesht.com », non consultée. |
| E-04 | OIT NATLEX — PDF `HTI-111585.pdf` | 3 | **Non consulté** (HTTP 403, accès automatisé refusé) | Tout |
| E-05 | FAOLEX `LEX-FAOC210028` | 3 | **Non consulté** (HTTP 403) | Tout |

**Indices internes de E-01, E-02 et E-03** (un seul scan) :
- en-tête courant « LE MONITEUR Spécial N° 10 — Mercredi 24 Juin 2020 », détecté sur 106 pages ;
- visas « Vu la Constitution, notamment ses articles 19, 45, 50, 51 et 136 » ;
- formule « Donné au Palais National, à Port-au-Prince, le 11 mars 2020, An 217 de l'Indépendance », signée Jovenel Moïse (Président), Joseph Jouthe (Premier ministre) et des ministres (p. 204) ;
- disposition finale : « Le présent Décret entrera en vigueur vingt-quatre (24) mois après sa publication au journal officiel “Le Moniteur” » (p. 204) ;
- délai de 24 mois pour la formation et les infrastructures (p. 202-203) ;
- mention « Achevé d'imprimer par Presses Nationales d'Haïti » (p. 214).

## B. Réforme pénale (2022–2027)

| ID | Source | Niveau | Éléments rapportés (citations courtes) | Reste à vérifier |
|---|---|---|---|---|
| **E-06** | Juno7, 25/06/2025 — https://www.juno7.ht/adoption-des-decrets-revises-du-code-penal-et-du-code/ | 4 | Adoption en Conseil des ministres (« ce mardi », séance présidée par Fritz Alphonse Jean) des « décrets révisés du Code pénal et du Code de procédure pénale », « selon un communiqué de la Primature » ; « Ces textes viennent remplacer ceux du 11 mars 2020 » | Texte du communiqué ; titres exacts ; publication au *Moniteur* |
| **E-07** | Rezo Nòdwès, 25/06/2025 — https://rezonodwes.com/2025/06/revision-du-code-de-procedure-penale-en-haiti-retour-sur-les-controverses-de-2021-et-questions-sur-la-zoophilie/ | 4 | « Décret spécial du 24 juin 2025, Journal Officiel de la République d'Haïti, 180ème Année – Spécial N° 44-A » — **concerne le Code de procédure pénale**, pas le Code pénal | **Source unique, cohérence interne douteuse** (le même article dit le texte « attendu ») ; aucune référence trouvée pour le décret révisant le Code pénal |
| **E-08** | Le National, 20/09/2025 — https://lenational.org/post_article.php?pol=6973 (paywall, lecture partielle) | 4 | Codes « adoptés en Conseil des ministres en juin dernier » ; entrée en vigueur annoncée « le 24 décembre 2025 à minuit » par le conseiller-président Fritz Alphonse Jean sur son compte X ; codes de 2020 qui « devaient entrer en application en 2022 », puis report | Annonce sur un réseau social, pas un acte officiel |
| **E-09** | Gazette Haïti, 27/12/2025 — https://www.gazettehaiti.com/node/13192 | 4 | Conseil des ministres du 24/12/2025 : « les autorités ont reporté par décret la date d'entrée en vigueur du nouveau code pénal et procédure pénale révisés, selon communiqué de la primature » ; nouvelle date non indiquée | Numéro et texte du décret de report ; publication au *Moniteur* |
| **E-10** | Vant Bèf Info, 16/07/2026 — https://vantbefinfo.com/reforme-penale-en-haiti-le-mjsp-lance-les-preparatifs-pour-lentree-en-vigueur-des-nouveaux-codes-en-2027/ | 4 | Le MJSP lance les préparatifs le 15/07/2026 ; « Leur application est prévue pour le 1er janvier 2027 » (ministre Patrick Pélissier) | Acte officiel fixant cette date |
| E-11 | PNUD, 16/07/2026 (URL fournie) | 3 | **Non consulté directement** (HTTP 403). Un moteur de recherche résume une entrée en vigueur « en janvier 2027 ». | Contenu exact |
| E-12 | Primature, communiqué du 24/06/2025 (`communication.gouv.ht`) | 2 | **Non consulté** (domaine introuvable, erreur DNS) | Tout |
| E-13 | Le Nouvelliste (EN), « New Penal Code Implementation Delayed to June 2025 » | 4 | **Titre et extrait de moteur de recherche seulement** : report décidé sous l'administration CPT/Conille | Article et acte de report |
| E-14 | HaitiLibre, « …should come into force on June 24, 2022 » | 4 | **Titre de moteur de recherche seulement** | — |
| E-15 | Recherches web (HaitiLibre, Le Facteur Haïti, HRW World Report 2026) | 4 | **Résumés de moteur de recherche, pages non ouvertes** : formation des magistrats jusqu'au 11/12/2026 ; HRW indique que le nouveau code n'était pas entré en vigueur au moment de son rapport | À confirmer par lecture directe |

## C. Constitution de 1987

| ID | Source | Niveau | Éléments confirmés | Reste à vérifier |
|---|---|---|---|---|
| **E-16** | DGB, page « Constitution » — https://budget.gouv.ht/cadre-reglementaire/Constitution | 2 | 5 documents. « Constitution du 29 Mars 1987 », datée du 28/04/1987, PDF de 25,6 Mo, et « Loi Constitutionnelle du 9 Mai 2011 Portant Amendement de la Constitution du 29 Mars 1987 », datée du 19/06/2012, PDF de 6,7 Mo, **en fichiers séparés** | Sens de la colonne « Date » (non précisé par la page) |
| **E-17** | Copie locale `ai-engine/data/source-originals/constitution/constitution-haiti-1987-dgb.pdf` — 50 p., SHA-256 `aa09a9c5…f351221`, téléchargée depuis l'URL DGB le 25/11/2026 (manifeste du dépôt) | 2 (scan du *Moniteur* hébergé par la DGB) | En-tête courant « LE MONITEUR No. 36 — Mardi 28 Avril 1987 » sur de nombreuses pages ; pagination du journal (562, 565, 577…) ; liste des ministres signataires ; mention des Presses Nationales d'Haïti | Pas de signature numérique ; couche texte dégradée |
| E-18 | Catalogue Berkeley Law (`lawcat.berkeley.edu/record/1172401`) | 4 | **Résumé de moteur de recherche** : « Moniteur, journal officiel de la République d'Haïti, 142ème année n° 36, numéro extraordinaire, 28 avril 1987 » | Notice non ouverte directement |
| E-19 | WIPO Lex (fiche 7837) | 3 | **Résumé de moteur de recherche** : adoption le 10/03/1987, entrée en vigueur le 29/03/1987 | Notice non ouverte |
| E-20 | Copie `frontend/public/resources/legal/haiti-constitution-1987-amended-copy.pdf` — 26 p., SHA-256 `c367026b…8330209` | Inconnu | Ne correspond à aucune source officielle consultée | **Provenance inconnue** |

## D. Loi constitutionnelle du 9 mai 2011 (publication du 19 juin 2012)

| ID | Source | Niveau | Éléments confirmés | Reste à vérifier |
|---|---|---|---|---|
| **E-21** | DGB — PDF https://budget.gouv.ht/storage/app/uploads/public/5f4/5d4/ae1/5f45d4ae19a58461335480.pdf | 2 | Téléchargé le 01/12/2026, SHA-256 `3932f6a3…74ccb`, **identique à la copie locale** `constitution-haiti-amendment-2011-dgb.pdf`. Scan de 32 pages du *Moniteur* **n° 96, mardi 19 juin 2012** (OCR à 91,4 %). La p. 21 porte la formule « Donné à l'Assemblée Nationale, le 9 mai 2011 » et les signatures des membres du bureau. | Original du *Moniteur* |
| **E-22** | OMRH — https://omrh.gouv.ht/Media/Publications/1-Constitution/Constitution1987Amend%C3%A9eJuin2012.pdf | 2 | 22 pages, SHA-256 `8f94fa4e…5a9b9b`, créé le 22/06/2012 (Adobe Acrobat 7.1), image sans texte (OCR à 93 %). Voir les détails ci-dessous. **87 % des lignes se retrouvent mot pour mot dans E-21** : deux numérisations distinctes et concordantes. | Original du *Moniteur* |
| **E-23** | AlterPresse, 27/06/2012 — https://www.alterpresse.org/Haiti-Amendement-Constitution-controverses-et-confusions-un-cocktail-detonant | 4 | Communiqué de sénateurs du 26/06/2012 : le texte « ne correspond pas totalement à la loi votée le 9 mai 2011 » ; controverse sur l'article 137 (validation du Premier ministre) ; la question de la vigueur est laissée ouverte | Communiqué original |
| **E-24** | Le Nouvelliste, 19/06/2012 — article 106291 (paywall, lecture partielle) | 4 | Vote du 9 mai 2011 ; arrêté du 3 juin 2011 publié dans le n° 72 ; publication de 2012 soutenue par l'Assemblée nationale | Suite de l'article |
| E-25 | Recherche web (OEA, juristes indépendants, Potomitan) | 3–4 | **Résumés de moteur de recherche** : n° 58 du 13 mai 2011 ; groupe de juristes indépendants relevant trois versions différentes | Documents non ouverts |
| E-26 | CEPAL, OEA (PDF), LexHaiti, rapport des juristes (HaitiLibre) | 3–4 | **Non consultés** (403 ou 500) | Tout |

**Détails de E-22** (concordants avec E-21) :
- *Le Moniteur*, **167e année, n° 96**, numéro extraordinaire, mardi 19 juin 2012, directeur général Fritzner Beauzile.
- **Sommaire :**
  - « Arrêté annulant l'arrêté du 3 juin 2011 publié au journal Le Moniteur No 72 du lundi 6 juin 2011, rapportant la loi constitutionnelle votée en Assemblée nationale le 9 mai 2011 et publiée au No 58 du vendredi 13 mai 2011 » ;
  - « Loi constitutionnelle portant amendement de la Constitution de 1987 (Reproduction pour erreurs matérielles) » ;
  - « Correspondances y attachées ».
- **Considérants de l'arrêté :**
  - « le texte promulgué et publié dans “Le Moniteur” No 58 en date du 13 mai 2011 ne reflète pas scrupuleusement le texte voté » ;
  - visas : lettre du Président de l'Assemblée nationale du 17 mai 2011, correspondances du 22 décembre 2011 et du 29 février 2012, lettre du Bureau de l'Assemblée nationale du 12 juin 2012, lettre du Premier ministre, correspondance du Président de la Cour de cassation du 15 juin 2012.
- **Dispositif :**
  - « Article 1.- Est et demeure annulé l'Arrêté en date du 3 juin 2011… » ;
  - « Article 2.- Est et demeure reproduite pour erreurs matérielles la Loi Constitutionnelle votée en Assemblée Nationale le 9 mai 2011 » ;
  - formule « Donné au Palais National… le 19 juin 2012 », signée Michel Joseph Martelly.
- **Correspondance du Bureau de l'Assemblée nationale :** elle relève des erreurs matérielles aux articles 63, 68, 78, 92, 92-1, 92-3, 94-3 à 94-6, 95 et 190 bis.1 du texte du 13 mai 2011.

## E. Évolutions constitutionnelles en cours

| ID | Source | Niveau | Éléments rapportés | Reste à vérifier |
|---|---|---|---|---|
| E-27 | Recherche web (Rezo Nòdwès, août et octobre 2026 ; Wikipédia ; ITIA Haïti) | 4 | **Résumés de moteur de recherche** : référendum sur une nouvelle constitution annoncé pour le 13/12/2026 (décret électoral du 02/06/2026) ; contestation fondée sur l'article 284-3 ; aucun vote tenu au 1er/12/2026 d'après ces sources | Décret électoral au *Moniteur* ; décisions du CEP |
