# Attestation d'authenticité des sources du corpus JuriPredict

**Statut : À SIGNER.** Cette attestation ne produit aucun effet tant qu'elle n'est pas signée et datée par son auteur, puis enregistrée dans le registre des approbations (dossier AI.3F, registre 85, §4).

**Rédaction :** préparée le 3 décembre 2026, à la demande du responsable du projet.

## 1. Déclarant

| Champ | Valeur |
|---|---|
| Nom | Jhonsley Desulma |
| Qualité | Responsable du projet JuriPredict |
| Rôle de gouvernance | Responsable du projet (le rôle juridique R-JUR est tenu par Cavana Antoine) |

## 2. Objet de l'attestation

Le déclarant atteste avoir vérifié que les fichiers ci-dessous sont des **copies authentiques et complètes** des textes officiels publiés au *Moniteur*, et que leur provenance est celle indiquée.

| Identifiant (registre) | Document | Fichier et empreinte SHA-256 | Provenance déclarée |
|---|---|---|---|
| `HT-CONST-1987-001` | Constitution de la République d'Haïti du 29 mars 1987 (*Le Moniteur* n° 36, 28 avril 1987) | `ai-engine/data/source-originals/constitution/constitution-haiti-1987-dgb.pdf` · `aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221` | PDF publié par la DGB (budget.gouv.ht), téléchargé le 25 novembre 2026 |
| `HT-PENAL-2020-001` | Code pénal, décret du 11 mars 2020 (*Le Moniteur* spécial n° 10, 24 juin 2020) | `frontend/public/resources/legal/haiti-penal-code-supplied-copy.pdf` · `0a29240986269f0a370585b416755d613811b3e90e6386ad4e89a6c562c893fe` | Copie fournie (214 pages) ; identique à la copie diffusée par le REDOP (catalogue des preuves) |

**Méthode de vérification utilisée par le déclarant** (à compléter) : ……………………………………………

## 3. Ce que cette attestation ne couvre pas

Cette attestation porte sur l'**authenticité et la provenance** des copies. Elle **ne modifie pas** les constats d'applicabilité du registre, qui restent affichés aux utilisateurs :

- **Code pénal de 2020.** Publié, mais **non en vigueur** selon les sources consultées : révisé par un décret adopté le 24 juin 2025 ; entrée en vigueur des codes révisés annoncée pour le 1er janvier 2027. L'avertissement `not_in_force` reste affiché.
- **Constitution de 1987.** Le texte indexé est **l'original de 1987**. La loi constitutionnelle de 2011 (*Moniteur* n° 96, 19 juin 2012) modifie de nombreux articles, dont l'article 135. L'avertissement `amended_article` reste affiché.
- **Texte extrait par OCR.** L'authenticité du PDF ne garantit pas l'exactitude du texte extrait automatiquement (OCR non relu).

Toute modification de ces constats exige un document officiel qui les contredit, enregistré dans le catalogue des preuves.

## 4. Effets après signature

1. **Registre des sources.** Pour chaque document, mise à jour du champ de vérification de l'authenticité : déclarant, date, méthode, référence de cette attestation.
2. **Inchangé :**
   - le statut d'applicabilité ;
   - le statut de relecture de l'OCR ;
   - le statut de la gouvernance AI.3F (`AI_3F_BLOCKED_APPROVAL`) ;
   - l'exigence de validation par R-JUR avant tout statut `ACCEPTED`.
3. **Interface.** Aucune citation n'est affichée comme « vérifiée juridiquement » sur la seule base de cette attestation.

## 5. Signature

| | |
|---|---|
| Lieu | ………………………… |
| Date | ………………………… |
| Signature du déclarant | ………………………… |
| Référence d'enregistrement (registre 85) | ………………………… |
