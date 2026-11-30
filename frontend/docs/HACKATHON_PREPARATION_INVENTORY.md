# Inventaire de préparation hackathon — Frontend JuriPredict AI

État relevé le 24 novembre 2026 dans le dépôt Git du module `frontend/`. Cet inventaire distingue les commits déjà présents des changements locaux observés. Il ne prétend pas attribuer les changements non commités à une personne ou à une période sans preuve.

## Provenance et état du dépôt

- Le frontend est conservé sous `frontend/` dans l’espace de travail du projet complet.
- À la demande du propriétaire, les métadonnées Git du dépôt frontend autonome et son historique préexistant ne sont pas conservés pour le futur dépôt complet. Les fichiers source suivis, modifiés et non suivis sont conservés tels quels, à l’exception de cette mise à jour documentaire qui retire les références à l’ancien remote.
- L’état local contenait déjà 30 fichiers modifiés et 18 groupes de fichiers non suivis (dont fichiers et répertoires). Ces changements ont été constatés avant la création de cet inventaire et doivent être traités comme préexistants, à attribuer par l’équipe. Leur présence ne prouve pas à elle seule qu’ils ont été développés avant ou pendant le hackathon.
- L’exception Git `safe.directory` utilisée pour les commandes de lecture était passée en option à la commande; aucune configuration globale Git n’a été modifiée.

### Changements locaux déjà présents à l’inspection

Fichiers modifiés : `.env.example`, `e2e/admin.spec.js`, `e2e/layout.spec.js`, `playwright.config.js`, `src/App.jsx`, `src/admin/AdminApp.jsx`, `src/admin/AdminShell.jsx`, `src/components/auth/LoginForm.jsx`, `src/components/auth/fields.jsx`, `src/components/chat/Welcome.jsx`, `src/components/layout/Layout.jsx`, `src/components/layout/LegalDisclaimer.jsx`, `src/components/layout/SiteFooter.jsx`, `src/context/AnalysisContext.jsx`, `src/lib/corpora.js`, `src/lib/i18n.ht.js`, `src/pages/AboutPage.jsx`, `src/pages/AuthPage.jsx`, `src/pages/AuthPage.test.jsx`, `src/pages/HomePage.jsx`, `src/pages/RessourcesPage.jsx`, `src/pages/ResultPage.jsx`, `src/pages/SearchPage.jsx`, `src/services/api.js`, `src/services/auth.js`, `src/services/config.js`, `src/services/mocks.js`, `src/styles/tokens.css`, `src/types/api.js`, `vercel.json`.

Fichiers non suivis : `docs/AI_INTEGRATION.md`, `docs/ANALYSIS_FLOW.md`, `docs/API_CONTRACT.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/FRONTEND_AUDIT.md`, `docs/INTEGRATION_GUIDE.md`, `docs/LEGAL_RESOURCES_LIBRARY.md`; `e2e/analysis.spec.js`, `e2e/backend.integration.spec.js`, `e2e/legal-documents.spec.js`; `public/resources/legal/haiti-constitution-1987-amended-copy.pdf`, `public/resources/legal/haiti-penal-code-supplied-copy.pdf`; `src/components/resources/LegalDocumentLibrary.jsx`, `src/components/resources/LegalDocumentLibrary.test.jsx`, `src/components/search/LegalSourcesOverview.jsx`, `src/data/legalDocuments.js`, `src/pages/LegalDocumentPage.jsx`, `src/pages/LegalDocumentPage.test.jsx`, et `src/pages/RessourcesPage.jsx.bak`.

Le fichier `.bak` et les deux PDF sont conservés. Avant publication, l’équipe doit décider du sort du `.bak` sans le supprimer automatiquement et vérifier les droits, provenance, version et attribution des PDF. La licence/provenance du corpus et des images doit être établie.

## Architecture et structure existantes

- SPA React 19 et Vite 8, JavaScript/JSX, React Router 7, Tailwind CSS 4, lucide-react.
- `src/App.jsx` définit les routes publiques, assistant, bibliothèque, base juridique, analyse legacy, authentification et Control Center; certaines pages sont chargées en lazy loading.
- `src/components/` contient shell, layout, UI, chat, recherche, ressources, analyse et authentification.
- `src/pages/` porte accueil, assistant, ressources, recherche/résultat, authentification, bibliothèque, article/document et pages informatives.
- `src/services/` regroupe transport HTTP, API de recherche/analyse, chat, auth, configuration, mocks et voix.
- `src/hooks/`, `src/context/` et `src/stores/` portent conversation, session, préférences, corpus, UI et analyse; Zustand est utilisé pour les stores.
- `src/admin/` contient Control Center, pages et clients configurables (IA, knowledge, monitoring, sécurité, administration, configuration), mais ces écrans ne prouvent pas la présence d’API backend correspondantes.
- `src/data/` et `src/lib/` regroupent contenus UI, i18n FR/HT, citations, juridictions, corpus, recherche, dates, filtres, export et navigation.
- `src/types/api.js` définit les formes de données côté JavaScript; `src/test/setup.js` configure Vitest.
- `e2e/` contient les scénarios Playwright; `.github/workflows/ci.yml` exécute lint, tests, build puis Playwright dans GitHub Actions.
- `public/resources/legal/` contient deux copies PDF de textes juridiques ajoutées localement, dont la provenance/licence doit être validée avant diffusion.

## Fonctionnalités déjà développées

État du code présent à la date de l’inventaire, sans préjuger de son admissibilité au règlement :

- Assistant conversationnel avec stockage local des conversations, édition/régénération, annulation, export, archivage/épinglage et affichage des citations, limites et avertissements.
- Client public `POST /api/v1/answers`; normalisation des réponses `success`/`partial`, sources/citations et erreurs explicites.
- Sélection langue de réponse FR/HT, juridiction(s), moteur, corpus/mode global ou ciblé selon configuration et découverte `/api/v1/corpora`.
- Recherche juridique et accès article via `/api/v1/search` et `/api/v1/articles/:id`; explication/analyse structurée prévues via `/explain` et `/analyze`.
- Authentification Supabase facultative, courriel/mot de passe, OAuth, callback et parcours MFA pour l’administration.
- Pages bibliothèque, ressources, notices légales, base juridique; composants de détails des sources et documents ajoutés localement.
- UI d’administration/Control Center; plusieurs données et opérations sont simulées ou attendent une API dédiée.
- Dictée/voix présente côté interface, mais un service de session vocal backend est requis pour une vraie session.
- Mocks explicitement activés par `VITE_USE_MOCKS=true` en développement; le code les désactive en build de production.

## Tests et vérifications préexistants

- Dépendances de test configurées : Vitest, Testing Library, Playwright.
- Au relevé, 41 fichiers de test/spec (`src/**/*.test.*` et `e2e/**/*.spec.*`) étaient présents, dont des tests nouvellement non suivis à la date du snapshot Git.
- Le workflow CI déclare `npm ci`, `npm run lint`, `npm test`, `npm run build`, puis Playwright avec Chromium.
- Les rapports `docs/FRONTEND_AUDIT.md`, `docs/HACKATHON-INTEGRATION-AUDIT.md` et autres documents rapportent des validations antérieures. Leur résultat n’a pas été repris comme résultat de cette passe; voir les commandes exécutées pendant la préparation dans le rapport de session.

## Dépendances

Dépendances runtime déclarées dans `package.json` : React/React DOM, React Router, Vite/Tailwind plugin, Tailwind CSS, lucide-react, Zustand, TanStack Query, Supabase JS, React Hook Form et resolvers, Recharts, Zod, country-flag-icons.

Dépendances de développement : Vite, plugin React, TypeScript types React, Vitest, jsdom, Testing Library, Playwright et Oxlint. `package-lock.json` est présent; privilégier `npm ci` pour reproduire l’installation. Le projet exige Node `>=22.12.0`; CI utilise Node 24.

## Services externes et secrets

- API NestJS configurée par `VITE_API_BASE_URL` (fallback local `http://localhost:3000`); le navigateur communique avec l’API, pas directement avec FastAPI/LLM.
- Supabase Auth est optionnel via `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`. La clé anon est publique par conception; clé service-role, jeton LLM et secrets backend ne doivent jamais être dans les variables `VITE_*`.
- Vercel est la cible de déploiement déclarée (`vercel.json`).
- Les fournisseurs de modèle, moteur RAG privé, base de données et stockage documentaire dépendent des modules backend/IA et de leur configuration serveur.
- Un fichier `frontend/.env` existe localement. Il est ignoré et non suivi par Git à la date du contrôle; son contenu n’a pas été affiché ni copié. Ne jamais le committer.
- `.env.example` était modifié localement; son contenu doit être relu par son auteur avant publication. N’y garder que des valeurs vides ou exemples non secrets.

## État de l’intégration et dépendances inter-équipes

Le frontend possède des clients et interfaces, mais cela ne rend pas les services distants opérationnels. Le dépôt backend audité séparément est NestJS; il doit rester la façade publique. FastAPI est uniquement le moteur RAG privé appelé par NestJS, jamais par le navigateur.

À confirmer avec les autres membres : URL et schéma final du moteur privé; corpus, modèles et fournisseurs autorisés; disponibilité réelle de `/answers`, `/analyze`, `/explain`, `/corpora`, recherche et articles; format des citations; état du stockage des conversations; upload sécurisé; API d’administration; endpoint de session vocale. La compatibilité réelle se valide contre un environnement partagé avec secrets injectés hors du frontend.

## Répartition provenance / hackathon

| Catégorie | Ce qui est établi | Traitement pour le dossier de compétition |
|---|---|---|
| Travail antérieur prouvé par Git | 14 commits datés du 28 octobre au 21 novembre 2026, sujets consignés plus haut | Déclarer comme historique préexistant; préserver SHAs, auteurs et dates |
| Travail local déjà présent | 30 fichiers modifiés et fichiers non suivis constatés avant la rédaction de cet inventaire | Classer comme « préexistant à cette préparation, date/auteur non établis » jusqu’à confirmation de l’équipe; ne pas le présenter comme produit pendant le hackathon |
| Travail prévu pendant le hackathon | Intégration, corrections, fonctionnalités ou tests qui seront réellement entrepris pendant l’événement | Tenir un journal daté et des commits réels; décrire précisément les lignes/modules concernés |
| Travail fourni par d’autres membres | Backend NestJS, moteur FastAPI privé, ingestion/vectorisation/corpus, déploiement et services externes selon l’organisation réelle | Attribuer aux auteurs/équipes concernés; noter versions/SHAs, licences, interfaces et dépendances |

## Questions à trancher avant soumission

1. Les règles autorisent-elles l’utilisation du dépôt préexistant et de son historique? Sous quelles conditions de divulgation?
2. Le dépôt GitHub existant est-il le dépôt de référence, ou les organisateurs exigent-ils une nouvelle URL créée le jour même? Ne pas créer ce dépôt avant autorisation.
3. Les PDF, images, textes juridiques, corpus, données utilisateur et modèles sont-ils autorisés à être publiés ou seulement référencés?
4. Les identités/auteurs affichés dans README et commits correspondent-ils aux crédits demandés et ont-ils accepté la publication?
5. Quels composants locaux actuels l’équipe attribue-t-elle à une période et à un auteur? Toute incertitude doit rester déclarée comme telle.

## Addendum — audit final de préparation (24 novembre 2026)

Cet addendum complète le snapshot initial ci-dessus; il ne remplace pas son relevé des 30 fichiers modifiés et des fichiers non suivis déjà présents à cette date. Il ne constitue pas une preuve de date/auteur des changements locaux.

- Le frontend n’a plus de dépôt Git autonome imbriqué. Les fichiers de travail restent présents; les commits antérieurs ne seront pas importés dans le futur dépôt complet.
- État de travail au contrôle : 32 fichiers suivis modifiés et 23 chemins non suivis. Les changements locaux initiaux restent présents. Le `.env` reste ignoré et non suivi; les deux PDF restent non suivis. Le `.bak` reste non suivi et conservé.
- Fichiers créés pour la préparation au cours des tâches d’audit : ce document et `HACKATHON_GITHUB_RELEASE.md`; `e2e/fixtures/minimalPdf.js`; `scripts/run-e2e.mjs`. Les fichiers Playwright préexistants `e2e/analysis.spec.js` et `e2e/legal-documents.spec.js` ont reçu des corrections de synchronisation et de vérification PDF. `package.json`, `playwright.config.js` et `.gitignore` ont également été ajustés pour lancer les E2E et isoler leurs artefacts. Ces changements sont antérieurs à la compétition dans le cadre de cette préparation; ne pas les présenter comme du travail réalisé pendant l’événement.
- Contrôles finaux de cette passe : `npm run build` réussi; `npm run lint` code 0 avec 6 avertissements; `npm test` — 35 fichiers et 201 tests réussis; `npm run test:e2e` — 59 réussis, 5 ignorés justifiés (quatre tests qui exigent un backend de Phase 3 non configuré et un scénario desktop ignoré sur mobile); `git diff --check` réussi.
- Dépendances : `npm audit` et `npm audit --omit=dev` ont rapporté zéro vulnérabilité. Le runtime local observé est Node 24.22.0 avec npm 11.19.1. Le premier audit a hérité de `NODE_TLS_REJECT_UNAUTHORIZED=0`; `npm audit` a ensuite été relancé avec cette variable neutralisée afin de rétablir la validation TLS, et a de nouveau rapporté zéro vulnérabilité.
- Ressources : les PDF ont des signatures `%PDF-` et leurs SHA-256 correspondent aux valeurs inscrites dans `src/data/legalDocuments.js`. Ils ne sont pas suivis par Git ni exclus par `.gitignore`; le build Vite les copie dans `dist/resources/legal/`, dont le Code pénal de 42,8 Mo. La copie de Constitution est associée à un répertoire gouvernemental officiel, mais l’identité exacte du fichier local et les droits de redistribution ne sont pas confirmés. La provenance, l’authenticité et les droits du Code pénal restent inconnus. Les deux documents demeurent exclus de l’indexation RAG et ne doivent pas être publiés avant vérification des droits et de la provenance.
- Les contrôles n’ont pas modifié l’historique Git. Un lancement Playwright antérieur a toutefois nettoyé les trois anciens artefacts ignorés du dossier `test-results/`; ils ne sont pas récupérables depuis Git. Les exécutions suivantes utilisent `.playwright-results/` pour ne plus nettoyer ce dossier.

