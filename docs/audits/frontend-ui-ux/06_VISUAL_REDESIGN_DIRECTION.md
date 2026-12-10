# 06 — Direction visuelle proposée

Ce document propose une direction à valider. Il ne fixe pas de charte définitive.

## Positionnement

> **JuriPredict, la référence claire du droit haïtien.** Posez une question, lisez la réponse, vérifiez le texte.

Passer d'un « assistant IA qui parle de droit » à un **service de recherche juridique qui explique ses sources**. L'IA reste nommée avec honnêteté, sans être le décor.

## Principes

1. **La source avant l'effet.** L'article de loi est l'élément le plus soigné de l'écran.
2. **La limite est visible.** Un doute se lit sans cliquer.
3. **Une action par écran.**
4. **Calme et lisible.** Peu de couleurs, peu d'ombres, du blanc.
5. **Haïtien par le fond.** Textes, langue et exemples locaux plutôt que symboles décoratifs.

## Typographie

| Usage | Proposition |
|---|---|
| Titres | Manrope 600 à 700 |
| Interface et explications | Inter 16 px, interligne 1,6 |
| Texte de loi | Serif 17 à 18 px, interligne 1,7 |
| Références d'articles | Inter 600, chiffres alignés |

Le contraste serif / sans serif devient la signature : **serif pour la loi, sans serif pour l'explication**.

## Couleurs

Palette actuelle conservée, usages redistribués.

| Usage | Couleur |
|---|---|
| Fond | Blanc et `#F4F7FB` |
| Texte, en-tête, pied de page | Bleu nuit `#0B1930` |
| Action et lien sur fond clair | Bleu `#2457E6` |
| Lien sur fond sombre | Bleu clair, par exemple `#8FB0FF` (environ 7:1, à valider) |
| Accent rare | Turquoise `#12C7B0` |
| Doute / danger | Ambre / rouge, jamais décoratifs |

À retirer : dégradés radiaux, halos, étincelles, cartes qui se soulèvent.

## Navigation

**Visiteur :** Recherche juridique · Textes et ressources · À propos · **Se connecter** · **Créer un compte**

**Utilisateur connecté :**

```
Nouvelle question
Recherche juridique
Textes et ressources
Mes enregistrements
Guides
────────────
Historique
────────────
Mon compte · Paramètres
```

Même en-tête clair du site public à l'application.

## Organisation de l'information

Trois niveaux constants : **réponse**, **preuve** (articles et extraits), **contexte** (version, statut, date, limites).

## Résultats juridiques

```
┌─────────────────────────────────────────────┐
│ Appuyée sur 2 articles · 1 point à vérifier │  état
├─────────────────────────────────────────────┤
│ En bref                                     │
│ Réponse en deux ou trois phrases [1]        │
│                                             │
│ Explication                                 │
│ Texte détaillé, renvois cliquables [1] [2]  │
├─────────────────────────────────────────────┤
│ TEXTES CITÉS                                │
│ [1] Code pénal, article …                   │
│     « extrait en serif »                    │
│     Statut · Version · Page   Lire le texte │
├─────────────────────────────────────────────┤
│ Limites de cette réponse                    │
│ Copier   Enregistrer   Signaler une erreur  │
└─────────────────────────────────────────────┘
```

| État | Libellé proposé |
|---|---|
| Sources suffisantes | Appuyée sur N articles |
| Partielle | Réponse partielle : certains points ne sont pas couverts |
| Sans source | Aucun texte trouvé : réponse générale à vérifier |
| Contradiction | Les textes trouvés se contredisent |
| Statut incertain | Ce texte n'est peut-être plus en vigueur |

Ces libellés ne changent ni la génération ni la validation : ils rendent visibles des informations déjà transmises. Relecture par un juriste requise.

## Assistant

- L'écran s'ouvre sur la question, la réponse se lit de haut en bas.
- À partir de 1 280 px : réponse à gauche, textes cités à droite. Sur mobile : sources sous la réponse, en pleine largeur.
- Accueil réduit : titre « Posez votre question sur le droit haïtien », saisie, trois exemples.
- Choix du mode expliqué : « Avec sources » ou « Sans source ».
- Retirer la ressemblance avec ChatGPT : sélecteur de modèle en titre, rangée d'icônes, bulle vocale dominante.

## Page d'accueil

| Section | Contenu |
|---|---|
| 1. Promesse | « Comprendre le droit haïtien, texte de loi à l'appui. » Saisie, mention « compte gratuit requis » si exact |
| 2. Preuve | Exemple réel de réponse sourcée, validé par un juriste |
| 3. Fonctionnement | Posez, lisez, vérifiez |
| 4. Publics | Citoyens, étudiants, professionnels, organisations |
| 5. Périmètre | « Répond sur » Constitution et Code pénal ; « Permet de consulter » les autres textes |
| 6. Limites | « JuriPredict ne remplace pas un avocat » |
| 7. Inscription | Une action |

Ne publier ni témoignage, ni chiffre, ni logo de partenaire sans preuve.

## Composants à redessiner

| Priorité | Composant |
|---:|---|
| 1 | Réponse juridique et bandeau d'état |
| 2 | Citation et fiche de source |
| 3 | Page d'accueil |
| 4 | En-tête public et barre latérale |
| 5 | Fiche de document, filtres de Ressources |
| 6 | Saisie mobile |
| 7 | Connexion et inscription |

## Comment juger la réussite

- En 5 secondes, un nouveau visiteur dit ce que fait JuriPredict.
- En 10 secondes, il retrouve l'article qui appuie une phrase.
- Sans aide, il distingue le texte de loi de l'explication.
- Il sait repérer une réponse incertaine.
