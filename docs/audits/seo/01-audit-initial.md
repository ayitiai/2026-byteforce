# Audit SEO initial — JuriPredict AI

Date : 14 décembre 2026 · Périmètre : `frontend/` (React 19 + Vite 8 + React Router 7, déployé sur Vercel), domaine de production `juripredictai.com`.
Méthode : lecture du dépôt (routes, `index.html`, `vercel.json`, `public/`, i18n, données des ressources), requêtes HTTP sur la production, Lighthouse 12 en local (profil mobile). Aucune modification n'a encore été faite.

## 1. État initial mesuré

### Domaine et redirections (production, mesuré avec curl)

| Requête | Réponse |
|---|---|
| `https://juripredictai.com/` | **308 → `https://www.juripredictai.com/`** |
| `http://juripredictai.com/` | 308 → `https://juripredictai.com/` → 308 → `https://www…` (**chaîne de 2 redirections**) |
| `http://www.juripredictai.com/` | 308 → `https://www.juripredictai.com/` |
| `https://www.juripredictai.com/` | 200, HSTS actif (`max-age=63072000`) |

La version servie est aujourd'hui **www**, l'inverse de la version canonique voulue (`https://juripredictai.com/`).

### Réponses des URL sur `www`

| URL | Statut | Contenu |
|---|---|---|
| `/robots.txt` | 200 `text/plain` | fichier du dépôt, sans ligne `Sitemap:` |
| `/sitemap.xml` | **200 `text/html`** | la coquille de l'application (le fichier n'existe pas) |
| `/page-inexistante` | **200 `text/html`** | coquille identique (soft 404) |
| `/ressources`, `/a-propos`, `/assistant`, `/admin` | 200 | **même HTML de 3 141 octets pour toutes** |

### Lighthouse 12, mobile, page d'accueil

Performance 81 · Accessibilité 100 · Bonnes pratiques 100 · SEO 100.
FCP 2,5 s · **LCP 3,5 s** (seuil « bon » : 2,5 s) · TBT 300 ms · CLS 0 · poids total 260 Kio · JavaScript inutilisé estimé 87 Kio.
Le PageSpeed Insights public était hors quota le jour de la mesure ; à refaire via PSI et, après vérification du domaine, via le rapport Core Web Vitals de Search Console (données terrain).

Le score SEO de 100 ne vérifie que la présence d'un titre, d'une description et d'un robots.txt sur une seule page. Il ne voit ni les doublons entre pages ni le contenu vide servi aux robots.

## 2. Problèmes identifiés

Priorité : **P0** bloque ou fausse l'indexation · **P1** limite fortement la visibilité · **P2** amélioration.

| # | Prio | Constat | Preuve |
|---|---|---|---|
| 1 | P0 | Domaine canonique inversé (apex → www) et chaîne de 2 redirections depuis `http://juripredictai.com`. | Tableau ci-dessus. Réglage Vercel (Domains), pas dans le code. |
| 2 | P0 | Rendu 100 % client : toutes les URL renvoient le même HTML (même `<title>`, même description, aucun H1, aucun texte, seulement « JuriPredict » dans `.jp-boot`). Google exécute le JavaScript, en différé ; Bing le fait partiellement ; les aperçus sociaux (WhatsApp, Facebook, LinkedIn, X) et la plupart des robots IA (GPTBot, ClaudeBot, PerplexityBot) ne l'exécutent pas. | `index.html`, `curl` des routes. |
| 3 | P0 | Pas de `sitemap.xml` ; l'URL renvoie du HTML en 200. | `public/` ; curl. |
| 4 | P0 | Soft 404 : toute URL inconnue renvoie 200 (rewrite `/(.*)` → `/index.html` dans `vercel.json`). Risque d'indexer des URL fantômes et de diluer l'exploration. | `frontend/vercel.json` |
| 5 | P1 | Aucune balise `canonical`, ni `og:url`, `og:image`, `twitter:image`. Le titre de l'onglet change côté client (`useDocumentTitle`), mais la description, l'Open Graph et le canonical sont les mêmes partout. | `index.html`, `src/hooks/useDocumentTitle.js` |
| 6 | P1 | Aucune donnée structurée (ni `Organization`, ni `WebSite`, ni `BreadcrumbList`). | `grep ld+json` : aucun résultat |
| 7 | P1 | Le créole n'est pas explorable : la langue est une préférence stockée dans le navigateur (`interfaceLanguage`), sur la même URL que le français. Un robot ne voit que le français ; aucune URL créole n'existe, donc aucun `hreflang` n'est possible aujourd'hui. Ajouter `hreflang` sans URL distinctes serait faux. | `src/lib/i18n.js`, `src/App.jsx` l. 95 |
| 8 | P1 | Les pages d'articles `/base-juridique/:id` (textes de la Constitution et du Code pénal, servis par l'API) sont le meilleur contenu du site pour les requêtes « article X Constitution haïtienne », mais elles n'existent qu'après un appel API côté client, et aucune liste ne les expose aux robots. | `src/pages/ArticlePage.jsx`, `services/api.js` `getArticle` |
| 9 | P1 | `robots.txt` : pas de ligne `Sitemap:` ; les pages de recherche `/base-juridique?q=…` (espace d'URL infini) restent explorables ; les pages de connexion et d'inscription aussi (elles devraient être `noindex`, pas bloquées, pour que la balise soit lue). | `public/robots.txt` |
| 10 | P1 | Les PDF hébergés (`/resources/legal/*.pdf`) sont des **copies dont l'authenticité est « en attente »** (Code pénal : scan de 42,8 Mo, hébergeur source non institutionnel). Indexés, ils peuvent apparaître dans Google comme « le Code pénal » sans le statut affiché sur la page. | `src/data/legalDocuments.js` |
| 11 | P2 | Les URL des documents utilisent l'`id` technique (`/ressources/document/haiti-penal-code-supplied-copy`) alors qu'un champ `slug` lisible existe et n'est pas utilisé. | `LegalDocumentPage.jsx` l. 13 |
| 12 | P2 | LCP mobile de 3,5 s : polices Google chargées depuis un tiers (deux connexions de plus), bundle d'entrée, 87 Kio de JS inutilisé. CLS déjà à 0 grâce aux polices de repli calibrées. | Lighthouse |
| 13 | P2 | Pas d'outil de suivi : aucune vérification Search Console ou Bing, aucune mesure d'audience. | dépôt |
| 14 | P2 | `<meta name="author">` porte un nom de personne sur toutes les pages ; pour le site, l'auteur institutionnel est l'organisation (à décider par l'équipe). | `index.html` |

### Ce qui est déjà bon

- HTTPS partout, HSTS de 2 ans, en-têtes de sécurité et CSP appliqués.
- `robots.txt` exclut déjà `/assistant`, `/bibliotheque`, `/admin`, `/auth/` ; les conversations restent dans le navigateur, aucune n'a d'URL publique côté serveur.
- Un seul H1 par page (composant `PageIntro` de `layout/Editorial.jsx`), accessibilité Lighthouse 100, CLS 0.
- Transparence juridique déjà forte : statut juridique et statut de vérification séparés pour chaque document, avertissement juridique (`/avertissement-juridique`), sources officielles liées (MEF, OMRH). C'est un atout E-E-A-T qu'il faut rendre visible aux robots, pas réinventer.
- Les URL publiques sont propres, stables et en français (`/ressources`, `/a-propos`, `/avertissement-juridique`, `/support`).

## 3. Risques techniques

- **Basculer de www vers l'apex** : HSTS est déjà actif sur les deux noms et les deux restent valides, donc pas de risque TLS. Les redirections OAuth Supabase (`/auth/callback`) doivent lister l'apex dans *Redirect URLs* avant la bascule, sinon la connexion Google casse. Les PWA installées depuis `www` continueront de fonctionner (redirection 308), mais avec une origine différente : les données locales (historique, enregistrements) restent attachées à `www` et ne seront plus visibles depuis l'apex. À annoncer ou à accepter.
- **Remplacer le rewrite global par une liste de routes** (pour obtenir de vrais 404) : oublier une route de l'application la casserait en accès direct. À couvrir par un test qui confronte `App.jsx` et `vercel.json`.
- **Prérendu** : la page est remplacée par React (`createRoot`), pas hydratée ; le HTML prérendu doit donc décrire fidèlement la page rendue, sinon on s'expose à un écart robot/visiteur (cloaking).
- **CSP** : les données structurées en `<script type="application/ld+json">` ne sont pas exécutées et passent la CSP `script-src 'self'` ; aucun script inline exécutable ne doit être ajouté. GA4 ou GTM exigerait de modifier la CSP.

## 4. Recommandations et choix proposés

### Phase 1 — indexabilité, sans changement d'architecture (P0 et P1, 1 à 2 jours)

1. **Domaine canonique** (réglage Vercel) : faire de `juripredictai.com` le domaine principal et rediriger `www` vers lui en 308 ; vérifier que `http://www` arrive en un seul saut. Ajouter l'apex aux URL de redirection Supabase avant la bascule.
2. **HTML propre à chaque page publique, généré au build**, sans dépendance nouvelle : un petit plugin Vite (comme `serviceWorkerBuild`) écrit, pour chaque route publique, `dist/<route>/index.html` avec son titre, sa description, son canonical, son Open Graph, ses Twitter Cards, son JSON-LD et un contenu textuel statique (H1, introduction, liens internes) tiré des mêmes données que la page (`legalDocuments`, `skills`…). React remplace ce contenu au démarrage. Un module unique `src/lib/seo.js` sert au build et au client (le client met à jour le titre, la description et le canonical pendant la navigation).
3. **`sitemap.xml` généré au même moment** depuis la liste des routes publiques et du catalogue de documents (il suit donc les nouvelles ressources à chaque déploiement), avec les URL `https://juripredictai.com/…`.
4. **`robots.txt`** : ajouter `Sitemap:`, bloquer `/base-juridique?` (recherches), retirer `/auth/` (rien à explorer) au profit de `noindex` sur les pages d'authentification.
5. **Vrais 404** : rewrites explicites vers `index.html` pour les seules routes de l'application, `404.html` statique (avec `noindex`) pour le reste ; un test vérifie que chaque route de `App.jsx` est couverte.
6. **`X-Robots-Tag: noindex`** sur les PDF dont la vérification est en attente (`vercel.json`) ; la page de présentation du document, qui affiche le statut, reste indexable.
7. **Données structurées** : `Organization` et `WebSite` sur l'accueil, `BreadcrumbList` sur les pages de niveau 2, pas d'`Article` ni de `FAQPage` tant qu'il n'y a pas de contenu éditorial qui y correspond (Google ne montre plus les FAQ enrichies que pour des sites gouvernementaux ou de santé). Aucun avis, aucune note, aucune affiliation.
8. **Image de partage** 1200×630 (logo + nom + « Droit haïtien »), sans contenu privé.

### Phase 2 — contenu juridique explorable (P1, à décider)

- Pages d'articles prérendues au build (`/base-juridique/:id`, ou des URL plus parlantes comme `/constitution/article-35` avec redirection) à partir de l'API ou d'un export du corpus, avec statut de vérification et lien vers la source officielle sur chaque page. C'est le levier principal pour les requêtes « article … Constitution haïtienne » et « Code pénal haïtien article … ». Pour le Code pénal, dont l'authenticité de la copie est en attente, chaque page doit l'indiquer.
- URL des documents par `slug`, avec redirection 308 depuis l'ancien `id`.

### Phase 3 — créole (P1, dépend de la relecture)

- Créer des URL `/ht/…` uniquement pour les pages dont la traduction créole a été relue par un locuteur, avec `hreflang="fr-HT"`, `hreflang="ht-HT"` et `x-default` réciproques. Les pages non traduites n'ont pas de version `/ht/`. Mention visible : traduction non officielle.

### Phase 4 — performances (P2)

- Héberger Inter et Manrope sur le site (supprime deux connexions tierces, simplifie la CSP), précharger la police du H1, vérifier que `jspdf`, `html2canvas` et `docx` ne sont chargés qu'à l'export, mesurer à nouveau (objectif LCP mobile < 2,5 s).

### Suivi (sans code, à faire par l'équipe)

- Vérifier le domaine dans Google Search Console **par enregistrement DNS TXT** (propriété de domaine, couvre apex et www) et dans Bing Webmaster Tools (import depuis Search Console), puis soumettre le sitemap.
- Pas de GA4 pour l'instant : il demanderait une bannière de consentement et une CSP élargie ; Search Console suffit pour les impressions, clics, requêtes et pages indexées. À rediscuter si l'équipe a besoin du comportement des visiteurs.

## 5. Limites de cet audit

- Aucun volume de recherche n'a été mesuré : sans accès à Search Console ni à un outil de mots-clés, les mots-clés de la mission restent des hypothèses, à confirmer par les données de Search Console après 4 à 6 semaines d'indexation.
- Une réponse 200 ne signifie pas qu'une page est indexée ; l'indexation se vérifie dans Search Console (inspection d'URL, rapport Pages).
- Aucun classement ni volume de trafic ne peut être garanti.
