# SEO phase 2 : documents par slug, méthodologie, pages d'articles relus

Date : 14 décembre 2026 · Suite de [02-phase1-implementation.md](02-phase1-implementation.md).
Branche `seo/phase-2`. Pas encore poussée ni déployée.

Décisions de l'équipe (14/12/2026) :
- **Pages d'articles : préparer sans publier.** Le générateur existe, mais il ne publie un article qu'après relecture humaine. Aujourd'hui, il publie **zéro page**.
- **Méthodologie : rédiger sans engagement.** La page ne décrit que ce que le produit fait déjà. Pour les corrections, elle renvoie seulement vers la page Contact, sans délai ni promesse.

## A. Ce qui change

| # audit | Constat | État après la phase 2 |
|---|---|---|
| 11 | Slugs inutilisés, URL par identifiant technique | Les documents sont servis à `/ressources/document/<slug>`. Les anciennes adresses par identifiant redirigent en 308 (`vercel.json`) et, dans l'application, vers le slug. |
| — | Slug trompeur `code-penal-haiti-copie-2022` (« 2022 » ne vient que du nom de fichier) | Renommé `code-penal-haiti-decret-2020-copie` avant toute indexation. |
| 8 | Articles consultables seulement par l'API (identifiants UUID, aucun contrôle éditorial) | Route `/ressources/textes/<texte>/articles/<numéro>`, pré-générée **uniquement** pour les articles relus (section C). Tout autre numéro donne la page 404 (vrai statut 404 sur Vercel). |
| E-E-A-T | Pas de page de méthode | `/methodologie` : textes utilisés, construction d'une réponse, statut juridique et vérification, pages d'articles, limites, données, signalement d'erreur. Lien dans le pied de page (colonne « Informations ») et dans le sitemap. |

Sitemap actuel : 8 URL (les 7 de la phase 1 avec les nouveaux slugs, plus `/methodologie`).

## B. Fichiers

| Fichier | Rôle |
|---|---|
| `frontend/src/seo/legalArticles.js` | Règles de relecture : `validateArticleFile`, `publishedArticles`, `articlePath`. Code pur, importé par `vite.config.js`. |
| `frontend/vite.config.js` | Plugin `reviewedArticles` : module virtuel `virtual:reviewed-articles`, qui exporte `REVIEWED_TEXTS` (articles relus seulement). |
| `frontend/src/seo/meta.js` | `documentPath` (slug), page `/methodologie`, `ARTICLE_PAGES` ajoutées à `PUBLIC_PAGES` (donc au sitemap et au pré-rendu). |
| `frontend/src/pages/LegalArticlePage.jsx` | Page d'un article relu. |
| `frontend/src/pages/MethodologyPage.jsx` | Page « Méthodologie et limites ». |
| `frontend/src/pages/LegalDocumentPage.jsx` | Recherche par slug ; l'ancien identifiant redirige vers le slug. |
| `frontend/vercel.json` | Deux redirections 308 (anciennes adresses des documents). |
| `frontend/src/App.jsx`, `lib/publicPages.js`, `seo/prerender.jsx` | Routes des deux nouvelles pages. |
| `frontend/src/lib/i18n.ht.js` | 38 entrées créoles, **à relire par un locuteur natif**. |
| Tests | `seo/legalArticles.test.js`, `pages/LegalArticlePage.test.jsx`, `pages/MethodologyPage.test.jsx`, mises à jour de `seo/meta.test.js`, `pages/LegalDocumentPage.test.jsx` et `pages/RessourcesPage.test.jsx`. |

## C. Pages d'articles : format et procédure de relecture

### C.1 Principe

Les fichiers de relecture se trouvent dans `frontend/content/legal-articles/`, un fichier JSON par texte. Ce dossier n'existe pas encore : il n'y a aucune page d'article.

Au build, le plugin lit ces fichiers et ne garde que les articles qui remplissent toutes ces conditions :

1. `review.status` vaut `"reviewed"` ;
2. `review.reviewer` est renseigné (nom de la personne qui a relu) ;
3. `review.reviewedAt` est une date `AAAA-MM-JJ` qui n'est pas dans le futur ;
4. `review.comparedWith` est l'identifiant d'un document de `src/data/legalDocuments.js` dont `verificationStatus` vaut `"verified"` et qui a un lien officiel ;
5. `review.page` donne la page de cette édition.

Les brouillons (`"to_review"`) et les articles écartés (`"rejected"`) n'entrent jamais dans le code envoyé au navigateur, ni dans le sitemap. Un fichier qui enfreint une règle **arrête le build**, les tests et le serveur de développement, avec la liste des erreurs. Il n'est jamais ignoré en silence.

Conséquence de la règle 4 :
- **Constitution** : publiable, car l'édition du Moniteur no 96 (`haiti-constitution-1987-amended-moniteur-2012`) est vérifiée.
- **Code pénal** : rien n'est publiable tant qu'aucune édition officielle vérifiée ne figure au catalogue. Comparer un article à la copie en attente d'authentification est refusé.

Une réponse de l'assistant n'est jamais publiée.

### C.2 Format d'un fichier

`frontend/content/legal-articles/constitution-haiti-1987.json` :

```json
{
  "text": {
    "slug": "constitution-haiti-1987",
    "title": "Constitution de la République d’Haïti (1987, amendée)",
    "shortTitle": "Constitution de 1987"
  },
  "articles": [
    {
      "number": "1",
      "heading": null,
      "text": "Texte exact de l’article, tel qu’il figure dans l’édition comparée.",
      "note": null,
      "review": {
        "status": "to_review",
        "reviewer": null,
        "reviewedAt": null,
        "comparedWith": null,
        "page": null,
        "notes": ""
      }
    }
  ]
}
```

| Champ | Règle |
|---|---|
| `text.slug` | Minuscules et tirets ; il devient l'URL `/ressources/textes/<slug>/articles/…`. Ne plus le changer après publication. |
| `number` | Tel qu'écrit dans le texte, sans « Article » : `"1"`, `"8-1"`, `"17-bis"`. |
| `heading` | Titre, chapitre ou section éventuel (facultatif). |
| `text` | Texte de l'article. Les retours à la ligne sont conservés à l'affichage. |
| `note` | Note publique facultative, par exemple « Article modifié par la loi constitutionnelle de 2011 ». |
| `review.notes` | Notes internes : jamais publiées. |

L'ordre des articles dans le fichier donne l'ordre des liens « article précédent / suivant ». Ces liens ne relient que des articles publiés.

### C.3 Procédure de relecture

1. **Brouillon.** Ajouter l'article avec `"status": "to_review"`. Le texte peut venir de l'extraction OCR de l'ai-engine (`ai-engine/data/document-artifacts/…/extracted-pages.jsonl`), mais l'OCR n'est qu'un point de départ.
2. **Comparaison.** La personne qui relit ouvre l'édition officielle vérifiée (lien `sourcePdfUrl` du catalogue). Elle compare le texte mot à mot (accents, ponctuation, numérotation, alinéas) et corrige `text`.
3. **Version en vigueur.** Pour la Constitution, elle vérifie si l'article a été modifié par la loi constitutionnelle de 2011 et, le cas échéant, l'indique dans `note`. La page précise de toute façon que le statut « En vigueur » porte sur le texte entier.
4. **Validation.** Elle renseigne `status: "reviewed"`, `reviewer`, `reviewedAt`, `comparedWith` et `page`. En cas de doute, elle choisit `"rejected"` et explique pourquoi dans `review.notes`.
5. **Contrôle.** `npm test` et `npm run build` dans `frontend/`. Le build indique le nombre de pages publiques. Ouvrir la page en local et la comparer une dernière fois au PDF officiel.
6. **Revue de code.** La pull request qui publie des articles est relue par une seconde personne. Le diff montre exactement ce qui sera publié.
7. **Après déploiement.** Le sitemap contient les nouvelles URL ; inspecter une URL dans Search Console.

Corriger un article publié suit la même procédure. Le retirer : repasser à `"to_review"` ou `"rejected"`. La page répond alors 404 au déploiement suivant.

### C.4 Ce que montre une page d'article

- Le titre du texte et « Article N » (H1).
- Le texte officiel en français (`lang="fr"`), avec le style `legal-text`, distinct des explications.
- L'édition comparée, avec version et page.
- La vérification de la source et le statut juridique du texte entier, tels qu'ils figurent au catalogue. La page ne déduit rien de la relecture.
- Qui a relu et quand. La page précise que la relecture porte sur la transcription, pas sur l'application de l'article à une situation.
- Le lien vers l'édition officielle, les articles voisins publiés, le rappel que JuriPredict ne remplace pas un avocat, et un lien vers la méthodologie.

Données structurées : `BreadcrumbList` seulement. Pas de type `Legislation`, pour ne pas présenter la page comme une publication officielle.

## D. Validation (14/12/2026)

- `npm run lint` : propre.
- `npm test` : 69 fichiers, 451 tests réussis dans l'arbre de travail.
- `npm run build` : 8 pages publiques, `app.html`, `404.html`, `sitemap.xml`.
- Vérification de bout en bout avec un fichier de test temporaire, supprimé ensuite :
  - l'article relu a obtenu sa page ;
  - le texte du brouillon ne figurait dans aucun fichier JS ;
  - un article comparé à la copie du Code pénal a fait échouer le build (« not a verified official edition »).
- Navigateur (Chromium, `dist/` servi comme sur Vercel avec `scripts/serve-dist.mjs`) :
  - `/methodologie` répond 200, avec un seul H1, le bon titre, le canonical et le lien vers `/support` ;
  - l'ancienne adresse `/ressources/document/haiti-penal-code-supplied-copy` répond 308 vers le slug ;
  - un article non publié répond 404 ;
  - le lien du pied de page et les liens « Consulter le PDF » mènent aux bonnes adresses ;
  - aucune erreur dans la console.

## E. Suites

- **Relire les traductions créoles** (38 entrées marquées « À relire »).
- **Premiers articles.** Commencer par la Constitution (édition vérifiée). Comme le corpus de l'assistant n'est pas encore relu (attestations `rag_eligible: false`), chaque article publié doit être comparé au PDF officiel, pas à l'OCR seul.
- **Code pénal.** Ajouter au catalogue une édition officielle vérifiée (Le Moniteur) avant toute page d'article.
- **Phase 3** (plan sur 90 jours) : pages `/ht/` relues avec `hreflang`, guides relus par un juriste.
- **Phase 4** : performances (polices, chargement différé de l'export).

Aucun classement n'est garanti.
