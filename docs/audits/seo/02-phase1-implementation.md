# SEO phase 1 — implémentation, validation, stratégie et plan sur 90 jours

Date : 14 décembre 2026 · Suite de [01-audit-initial.md](01-audit-initial.md).
Pas encore commité ni déployé. Le réglage du domaine dans Vercel et les URL de redirection Supabase restent à la charge de l'équipe (section B.3).

## A. Rappel des constats traités

| # audit | Constat | État après la phase 1 |
|---|---|---|
| 2 | Même HTML vide pour toutes les URL | Chaque page publique a son HTML : titre, description, canonical, Open Graph, Twitter Card, JSON-LD et le contenu rendu par React (de 170 à 1 485 mots selon la page). |
| 3 | Pas de sitemap | `sitemap.xml` généré à chaque build depuis la liste des pages publiques. |
| 4 | Soft 404 | Les URL inconnues reçoivent `404.html` avec un vrai statut 404 et `noindex`. |
| 5 | Ni canonical ni image de partage | Canonical sur `https://juripredictai.com/…`, image 1200×630. |
| 6 | Pas de données structurées | `Organization` et `WebSite` sur l'accueil, `BreadcrumbList` sur les autres pages. |
| 9 | robots.txt incomplet | `Sitemap:` ajouté, recherches (`/base-juridique?`) bloquées ; les pages de connexion répondent `noindex`. |
| 10 | PDF non vérifiés indexables | `X-Robots-Tag: noindex` sur `/resources/legal/*` ; les pages de présentation, qui affichent le statut, restent indexables. |
| 1 | Domaine canonique inversé (www) | **À faire dans Vercel** (B.3). Le code utilise déjà l'apex partout. |
| 7, 8, 11, 12 | Créole, articles, slugs, performances | Phases 2 à 4 (section E). |

## B. Implémentation

### B.1 Fonctionnement

1. `npm run build` lance `vite build`, puis `scripts/prerender.mjs`.
2. Le script charge les vraies pages publiques avec Vite en mode SSR et les rend avec `react-dom/server` (`src/seo/prerender.jsx`). Il remplace ensuite, dans une copie de `dist/index.html`, le bloc `<!-- seo:start -->…<!-- seo:end -->` et l'écran de démarrage.
3. Il écrit `index.html`, `ressources.html`, `a-propos.html`, `avertissement-juridique.html`, `support.html` et `ressources/document/<id>.html`. Vercel les sert sans `.html` (`cleanUrls`).
4. `app.html` (`noindex`, servi à l'adresse `/app`) sert les routes de l'application : assistant, enregistrements, guides, recherche, connexion, Control Center. Les réécritures de `vercel.json` sont désormais explicites.
5. Dans le navigateur, `main.jsx` charge d'abord le code de la page, puis démarre React. React remplace alors la page pré-générée par la même page, sans écran de chargement intermédiaire. `useSeoMeta` met à jour description, canonical et robots à chaque navigation.
6. Le script échoue si une page n'a pas exactement un H1, si deux titres sont identiques, ou si l'URL d'API de remplacement (build local) se retrouve dans le HTML.

Aucune dépendance ajoutée, aucun changement de framework. L'authentification, les règles RLS, le RAG et les en-têtes de sécurité (CSP comprise) sont inchangés. Le JSON-LD est un bloc de données (`type="application/ld+json"`) : la CSP `script-src 'self'` ne le bloque pas.

### B.2 Fichiers

Créés (dans `frontend/`) :
- `src/seo/meta.js` : la liste des pages indexables, les balises de tête, les données Schema.org et le sitemap.
- `src/seo/prerender.jsx` : le rendu serveur des pages publiques.
- `src/seo/useSeoMeta.js` : la mise à jour de la tête de page pendant la navigation.
- `src/seo/meta.test.js` : 16 tests (titres et descriptions uniques, aucune route privée, canonical sur l'apex, échappement, pas d'avis ni de note dans les données structurées, sitemap, robots.txt, chaque route de `App.jsx` couverte par `vercel.json`, vrais 404, `noindex` des PDF).
- `src/lib/lazyRoute.js` et `src/lib/lazyRoute.test.jsx` : `React.lazy` avec préchargement qui se résout sans attente.
- `src/lib/publicPages.js` : les pages publiques chargées à la demande et `preloadPublicPage`.
- `scripts/prerender.mjs` : l'étape de build décrite en B.1.
- `public/og-image.png` : image de partage 1200×630.

Modifiés :
- `package.json` : `build` enchaîne le pré-rendu.
- `vercel.json` : `cleanUrls`, redirections 308 `/contact` → `/support` et `/resultat` → `/assistant`, réécritures explicites vers `app.html`, `X-Robots-Tag: noindex` sur les routes de l'application et sur les PDF.
- `public/robots.txt` : ajout de `Sitemap:` et `Disallow: /base-juridique?`.
- `index.html` : bloc SEO remplaçable, `lang="fr-HT"`.
- `src/main.jsx` : préchargement de la page avant le démarrage.
- `src/App.jsx` : pages publiques importées de `lib/publicPages.js`, `lang` vaut `fr-HT` ou `ht`, appel à `useSeoMeta`.
- `src/hooks/useDocumentTitle.js` : sur une page publique en français, l'onglet reprend le titre SEO.
- `src/index.css` : avec un thème système sombre, la page pré-générée (en couleurs claires) reste masquée sur le fond sombre jusqu'au démarrage de l'application, ce qui garde le comportement actuel.
- `src/lib/fonts.test.js` : un test pour le titre d'une page publique.
- `CLAUDE.md` : section « SEO and prerendering ».

### B.3 Configuration à faire par l'équipe

Dans cet ordre :
1. **Supabase** → Authentication → URL Configuration : ajouter `https://juripredictai.com/auth/callback` (et `https://juripredictai.com/**` si les URL sont listées par motif) aux *Redirect URLs*. Mettre *Site URL* à `https://juripredictai.com`. Garder les URL `www` pendant la transition.
2. **Vercel** → projet frontend → Settings → Domains : faire de `juripredictai.com` le domaine principal et rediriger `www.juripredictai.com` vers lui (308).
3. **Google Cloud (OAuth Google)**, si l'origine `www` y est déclarée : ajouter `https://juripredictai.com` aux origines JavaScript autorisées.
4. Après le déploiement, vérifier :
   ```bash
   curl -sI http://juripredictai.com/        # un seul saut : 308 → https://juripredictai.com/
   curl -sI https://www.juripredictai.com/a-propos   # 308 → https://juripredictai.com/a-propos
   curl -sI https://juripredictai.com/page-inexistante   # 404
   curl -s  https://juripredictai.com/sitemap.xml | head -3
   curl -sI https://juripredictai.com/resources/legal/haiti-penal-code-supplied-copy.pdf | grep -i x-robots
   ```
   La première préversion a montré que les routes de l'application répondaient 404 : avec `cleanUrls`, Vercel sert `app.html` à l'adresse `/app`, et la réécriture visait `/app.html`. Elle vise désormais `/app` ; les motifs utilisent aussi la syntaxe documentée par Vercel (`/:section(a|b)`, `/:section(a|b)/:path*`). `seo/meta.test.js` vérifie les deux points. Les préversions demandent aussi que les variables `VITE_*` soient attribuées à l'environnement Preview (fait le 14 décembre 2026). Vercel ajoute `X-Robots-Tag: noindex` à toutes les préversions : c'est normal, la production ne l'a pas. Les motifs de `vercel.json` (groupes `(…)` et `(/.*)?`) sont à confirmer sur un déploiement de préversion : ouvrir `/assistant`, `/assistant/c/<id>`, `/connexion`, `/admin/users`, `/base-juridique/<id>` et `/skills/<id>` en accès direct.
5. **Search Console** : propriété de type *Domaine* (enregistrement DNS TXT chez le registraire), soumettre `https://juripredictai.com/sitemap.xml`, inspecter `/`, `/ressources` et `/a-propos`. **Bing Webmaster Tools** : importer depuis Search Console. Aucune balise de vérification n'est nécessaire dans le code.
6. **Rich Results Test** de Google sur `/` et sur une page de document, une fois déployé (les données structurées n'ont été validées que par les tests).

Ce que la bascule change pour les utilisateurs : une application installée depuis `www` continue de fonctionner grâce à la redirection. En revanche, l'historique et les enregistrements locaux sont attachés à l'origine `www` et ne seront plus visibles depuis `juripredictai.com`.

## C. Validation

| Contrôle | Résultat |
|---|---|
| `npm run lint` | 0 erreur |
| `npm test` | 431 tests, 66 fichiers, tous réussis (dont 16 nouveaux dans `seo/meta.test.js` et 3 dans `lib/lazyRoute.test.jsx`) |
| `npm run build` | réussi : 7 pages publiques, `app.html`, `404.html`, `sitemap.xml` |
| `npm run test:pwa` | 12/12 réussis |
| `npm run test:e2e` | 161 réussis, 10 échecs, 113 ignorés. **8 échecs viennent de 4 tests du Control Center** (sur les projets desktop et mobile). Deux d'entre eux, relancés sans les changements SEO, échouent de la même façon : le problème est antérieur. Les deux autres n'ont pas été relancés seuls, mais ils touchent la même page d'API admin, que la phase 1 ne modifie pas. Les 2 autres (`chat` « long answer » et débordement de `/a-propos` à 375 px) réussissent en relance : 27/27 sur 3 répétitions pour `/a-propos`. |
| Statuts HTTP (serveur local imitant Vercel) | pages publiques 200 ; `/assistant`, `/assistant/c/…`, `/connexion`, `/admin/…` 200 (coquille `noindex`) ; `/contact` et `/resultat` 308 ; `/page-inexistante` et `/ressources/document/inconnu` **404** ; `sitemap.xml` 200 `application/xml` |
| Navigateur (Chromium, mobile, thèmes clair et sombre) | sur chaque page publique, React prend le relais sans écran de chargement (aucun instant sans H1) ; titre, `lang="fr-HT"`, canonical et `noindex` corrects ; la navigation client met à jour titre, description et canonical ; aucune erreur console hors du 404 attendu et de l'API fictive |
| Fuites | aucune URL d'API, clé ou jeton Supabase dans les HTML générés ; aucune route privée dans le sitemap |

### Lighthouse (local, mobile simulé, même bundle, avec et sans pré-rendu)

| Page | Performance | FCP | LCP | TBT |
|---|---|---|---|---|
| `/` sans → avec | 68 → **79** | 3,2 s → 3,2 s | 4,1 s → **3,6 s** | 450 → **240 ms** |
| `/ressources` sans → avec (médiane de 3) | 63 → 64 | 3,8 s → 4,1 s | 5,3 s → **4,8 s** | 380 → 360 ms |

Le recul du FCP sur `/ressources` s'explique par le HTML de 48 Ko, servi sans compression par le serveur local ; Vercel le compresse (environ 8 à 10 Ko). Ces chiffres de laboratoire ne remplacent pas une mesure en production : à refaire avec PageSpeed Insights après le déploiement, puis avec les données terrain de Search Console. Le score SEO de Lighthouse reste à 100 avant comme après, ce qui confirme qu'il ne mesure pas les problèmes traités ici.

### Problèmes restant à résoudre

- Domaine `www` → apex (B.3, côté équipe).
- Créole non indexable, articles de loi non explorables, URL de documents par `id` (phases 2 et 3).
- LCP mobile au-dessus de 2,5 s (phase 4).
- `npm run test:pwa` construit avec `vite build` seul : il ne teste pas encore les pages pré-générées.
- La page 404 affiche brièvement « Page introuvable · JuriPredict AI », puis « Page introuvable · JuriPredict » une fois l'application démarrée (titre de l'application). Sans effet sur le référencement.
- Les 4 tests e2e du Control Center en échec (8 échecs sur les deux projets) sont antérieurs à la phase 1 et sans lien avec le SEO. Ils sont à traiter à part.

## D. Stratégie de référencement

### D.1 Mots-clés (hypothèses à confirmer)

Aucun volume n'a été mesuré. Les priorités ci-dessous viennent de l'intention de recherche et de ce que le site peut réellement satisfaire (son corpus : Constitution et Code pénal). Il faudra les revoir avec les requêtes réelles de Search Console après 4 à 6 semaines.

| Priorité | Intention | Requêtes (français) | Requêtes (créole) | Page cible |
|---|---|---|---|---|
| 1 | Lire un texte | constitution haïtienne 1987 amendée, constitution d'Haïti pdf, code pénal haïtien 2020 | konstitisyon Ayiti 1987, kòd penal ayisyen | pages de document ; phase 2 : pages par article |
| 1 | Article précis | article 35 constitution haïtienne, code pénal haïtien article … | atik … konstitisyon | phase 2 : une page par article |
| 2 | Comprendre ses droits | droits des citoyens haïtiens, droit haïtien en ligne | dwa sitwayen ayisyen, kijan pou m konprann dwa m | guides (phase 3), assistant |
| 2 | Outil | assistant juridique haïtien, intelligence artificielle juridique Haïti | asistan legal an kreyòl | accueil, à propos |
| 3 | Orientation | aide juridique Haïti, avocat diaspora haïtienne | èd legal | annuaire `/ressources?vue=annuaire` |

Ne pas créer une page par variante de mot-clé : une page par texte, par article et par question réelle.

### D.2 Pages à développer

1. **Pages d'articles** (phase 2) : texte officiel, source, version, statut de vérification, articles voisins et articles liés. Pour le Code pénal, chaque page doit indiquer que l'authenticité de la copie est en attente. C'est le levier principal.
2. **Méthodologie et limites** : comment l'assistant cherche, cite et signale ses limites, et la politique de correction (comment signaler une erreur, délai, journal des corrections). Ce contenu existe en partie dans `/a-propos` et `/avertissement-juridique`.
3. **Guides pratiques** relus par un juriste, uniquement quand une personne qualifiée peut les signer (par exemple : garde à vue et droits de la personne arrêtée, d'après la Constitution et le Code pénal). Sans relecture, pas de publication.
4. **FAQ** visible sur l'accueil ou sur « À propos », sans balisage `FAQPage` : Google ne l'affiche plus en résultat enrichi pour ce type de site.

### D.3 Français et créole

- Le français reste la langue des textes officiels ; le créole est la langue d'explication.
- Une page `/ht/…` n'existe que si sa traduction a été relue par un locuteur et validée. Elle porte la mention « traduction non officielle ». Les balises `hreflang` sont réciproques (`fr-HT`, `ht-HT`, `x-default` vers le français).
- Ordre proposé : accueil, avertissement juridique, à propos, puis les guides. Pas de traduction automatique publiée sans relecture.

### D.4 Maillage interne

- Accueil → Textes et ressources → page du document → (phase 2) articles. Chaque article renvoie vers son document, ses articles voisins, et la question « Demander à l'assistant ».
- Les pages de document renvoient vers l'avertissement juridique et la source officielle (MEF, OMRH).
- Le pied de page reste la porte d'entrée vers « À propos », « Avertissement juridique » et « Contact ».
- Libellés de lien descriptifs (« Constitution de 1987 amendée ») plutôt que « en savoir plus ».

### D.5 Liens entrants (légitimes)

- Facultés de droit et associations d'étudiants en droit en Haïti et dans la diaspora : présentation de l'outil, ateliers.
- Organisations d'aide juridique et de défense des droits (celles de l'annuaire) : demander un lien réciproque uniquement si la ressource leur est utile.
- Médias haïtiens et de la diaspora : article sur le projet, le hackathon, la méthode.
- Écosystème du hackathon (organisateurs, partenaires) et comptes officiels (LinkedIn, Instagram) pointant vers `https://juripredictai.com`.
- Pas d'achat de liens, pas d'annuaires de masse, pas d'échanges de liens automatisés.

## E. Plan sur 90 jours

| Période | Travaux | Indicateurs |
|---|---|---|
| **Jours 1 à 15** — technique | Commit et déploiement de la phase 1 ; bascule www → apex (B.3) ; Search Console et Bing ; soumission du sitemap ; Rich Results Test ; PageSpeed Insights en production ; corriger les erreurs d'exploration signalées. | Sitemap lu sans erreur ; 7 pages « Indexées » dans le rapport Pages (à vérifier dans Search Console, pas déduit d'un statut 200) ; 0 soft 404. |
| **Jours 16 à 30** — contenus et ressources | Phase 2 : pages d'articles pré-générées depuis le corpus (avec statut et source) ; URL des documents par slug, avec redirection 308 ; page méthodologie et politique de correction ; ajout des articles au sitemap. | Pages d'articles explorées ; premières impressions sur des requêtes « article … » ; 0 page dupliquée signalée. |
| **Jours 31 à 60** — publication | Phase 3 : premières pages `/ht/` relues avec `hreflang` ; 2 à 4 guides relus par un juriste ; phase 4 : polices hébergées sur le site, chargement différé de l'export PDF/DOCX ; démarches de liens entrants (D.5). | LCP mobile < 2,5 s en laboratoire ; impressions par langue (filtre de pays et de page dans Search Console) ; premiers liens entrants. |
| **Jours 61 à 90** — analyse | Revoir les mots-clés avec les requêtes réelles ; améliorer titres et descriptions des pages à fort taux d'impressions et faible taux de clic ; corriger les pages explorées mais non indexées ; décider des contenus suivants. | Évolution des clics et impressions, CTR par page, Core Web Vitals terrain (si le trafic suffit pour que Google en publie). |

Aucun classement ni volume de trafic n'est garanti : ils dépendent de l'indexation, de la concurrence, de la qualité des contenus et de l'évolution des algorithmes.
