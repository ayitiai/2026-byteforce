# JuriPredict AI — Application installable et refonte de l'interface

Rapport du 14 décembre 2026. Il couvre le brief « PWA, refonte UI/UX et identité visuelle » et indique, pour chaque exigence, ce qui existe dans le code, ce qui a changé et ce qui reste à faire.

**État du dépôt :** les changements sont dans la copie de travail de la branche `seo/phase-1`. Ils ne sont ni commités ni poussés ni déployés.

**À lire avant de déployer :** la section 5 décrit un défaut de la version hors connexion. Il apparaît dès que le commit SEO `d99aaba` est déployé sans la correction du service worker faite ici.

## 1. Audit : ce que le dépôt contenait déjà

L'application a déjà connu plusieurs refontes :

- l'audit UI/UX et ses phases A à F ;
- la refonte mobile et PWA ;
- la refonte éditoriale des pages publiques ;
- le pré-rendu SEO.

La plupart des exigences du brief étaient donc déjà remplies. L'audit les a vérifiées une à une dans le code. Rien n'a été refait sans raison.

Architecture constatée :

- React 19, Vite 8, React Router 7, Zustand, TanStack Query (Control Center seulement), Tailwind CSS v4, en JavaScript simple ;
- backend NestJS sur Render, moteur Python FastAPI (RAG), authentification Supabase ;
- déploiement sur Vercel.

Aucune technologie n'a été remplacée.

| Exigence du brief | État | Où dans le code |
|---|---|---|
| Design tokens, thème clair et sombre, préférence système | Existant | `src/styles/tokens.css`, `hooks/useTheme.js`, règles vérifiées par `styles/design.test.js` |
| Sidebar : nouvelle conversation, historique, recherche, réduction, tiroir mobile | Existant | `components/shell/Sidebar.jsx`, `AppShell.jsx`, `SearchDialog.jsx`, `MobileNav.jsx` |
| Composer : agrandissement automatique, Entrée et Maj+Entrée, arrêt de génération, brouillon conservé | Existant | `components/chat/Composer.jsx`, `hooks/useChat.js` (`stopGeneration`), `lib/draft.js` |
| Pièces jointes | Existant, désactivable | `chat/attachments.js`, variable `VITE_DOCUMENT_ANALYSIS` |
| Streaming des réponses | Existant | `chat/StreamingAnswer.jsx`, `lib/streaming.js` |
| Réponses : Markdown, citations numérotées, copie, régénération, retour « utile » | Existant | `chat/Message.jsx`, `chat/Markdown.jsx` |
| Cartes de citation, d'article et de source | Existant | `chat/CitationCard.jsx`, `chat/SourcePreview.jsx`, `chat/LegalSources.jsx` |
| Indication de fiabilité, sans score chiffré | Existant | `lib/reliability.js` : état dérivé des seuls signaux du service |
| Avertissement juridique | Existant | `layout/LegalDisclaimer.jsx`, page `/avertissement-juridique` |
| Manifest, icônes 192, 512, maskable, Apple | Existant | `public/manifest.webmanifest`, `public/icons/` |
| Service worker, coquille hors connexion, nettoyage des caches | Existant, **corrigé** (section 5) | `public/sw.js`, plugin `serviceWorkerBuild` de `vite.config.js` |
| Installation : `beforeinstallprompt`, `appinstalled`, iOS Safari, déjà installée | Existant | `lib/pwa.js`, `hooks/useInstall.js`, `pwa/InstallDialog.jsx` |
| Installation expliquée dans les paramètres | Existant | `settings/SettingsDialog.jsx` (« Installer l'application ») |
| Mise à jour contrôlée, sans couper une réponse en cours | Existant | `pwa/AppStatusBanner.jsx` (désactivée pendant une réponse) |
| Bandeau hors ligne, envoi désactivé, question gardée | Existant | `pwa/AppStatusBanner.jsx`, `Composer.jsx` |
| Bouton Retour Android, zones de sécurité iPhone, clavier virtuel | Existant | `hooks/useBackToClose.js`, `pt-safe`/`pb-safe`, `hooks/useKeyboardInset.js` |
| Paramètres : langue, thème, taille du texte, profil, historique, export, effacement | Existant | `settings/SettingsDialog.jsx` |
| Interface d'administration avec permissions | Existant | `src/admin/`, rôle lu dans `app_metadata` uniquement |
| Pages Accueil, Ressources, À propos, Connexion | Existant | refonte éditoriale (`docs/audits/openai-inspired-redesign/`) |
| Section « Comment fonctionne JuriPredict ? » | **Ajoutée** | `pages/HomePage.jsx` |

Composants du brief qui portent un autre nom dans le dépôt. Ils n'ont pas été renommés : un renommage n'apporte rien et casserait les imports.

| Nom du brief | Nom dans le dépôt |
|---|---|
| ChatComposer | `Composer` |
| AssistantMessage, UserMessage | `Message` |
| Legal Citation Card, Article of Law Card | `CitationCard` |
| Source Reference Card | `SourcePreview`, `LegalSources` |
| AI Generation Indicator | `StreamingAnswer` et l'état d'attente de `Message` |
| OfflineBanner, UpdateAvailableBanner, ConnectionStatus | `AppStatusBanner` |
| InstallAppButton | `InstallDialog` et le bouton de la sidebar |

## 2. Direction artistique

La direction artistique en vigueur est la direction éditoriale décrite dans `docs/audits/openai-inspired-redesign/03_NEW_DESIGN_SYSTEM.md` :

- palette marine `#0B1930`, bleu `#2457E6` et accent sarcelle ;
- titres en Manrope, texte en Inter ;
- serif réservé aux textes officiels (`legal-text`) ;
- filets plutôt que cartes ;
- un seul bouton bleu par écran.

Elle respecte déjà les exigences du brief : identité propre et non copiée de ChatGPT, tokens centralisés, deux thèmes accessibles. Elle n'a pas été rouverte.

## 3. Changements de cette mission

### 3.1 Service worker et pages pré-rendues

Correction d'un défaut qui touche la production. Le détail est en section 5.

- `public/sw.js` :
  - chaque page publique pré-rendue est gardée sous sa propre adresse ;
  - toutes les routes de l'application partagent une seule coquille, `/app.html` ;
  - seules les pages qui démarrent l'application sont gardées, jamais la page hors ligne ;
  - les fichiers sont mis en cache sans la redirection imposée par les URL sans `.html` (`cleanUrls`).
- `scripts/serve-dist.mjs` (nouveau) sert `dist/` comme Vercel :
  - URL sans `.html` ;
  - redirections et réécritures de `vercel.json` ;
  - `404.html` avec un vrai statut 404.
- `scripts/serve-pwa-test.mjs` : les tests PWA construisent maintenant comme `npm run build`, pré-rendu compris, et utilisent ce serveur au lieu de `vite preview`, qui servait l'accueil pour toutes les routes.
- `e2e-pwa/pwa.spec.js` : nouveau test. Hors connexion, chaque page s'ouvre avec son propre HTML. Le contrôle du contenu des caches admet aussi les pages publiques, qui sont du HTML statique.

### 3.2 Accueil : « Comment fonctionne JuriPredict ? »

Le brief demande ce parcours en cinq étapes. La refonte éditoriale l'avait retiré. Il est rétabli dans le style éditorial, entre « Ce que JuriPredict couvre » et « Notre approche » :

1. Posez votre question.
2. Recherche dans les textes.
3. Sélection des passages.
4. Rédaction de la réponse.
5. Vérifiez le texte.

Les étapes 1 et 5 reprennent des textes déjà validés. Les étapes 2 à 4 décrivent ce que fait réellement le moteur, sans promesse : elles ne disent pas que la réponse provient uniquement des passages, car le mode Standard répond sans sources. Sept libellés kreyòl ont été ajoutés ; ils sont à relire par un locuteur natif.

### 3.3 Manifest

Valeurs demandées par le brief :

- `name` : « JuriPredict AI » ;
- `description` : « Assistant intelligent d'information juridique haïtienne. ».

Les autres champs étaient déjà conformes :

- `start_url` : `/assistant` ;
- `scope` : `/` ;
- `display` : `standalone` ;
- `theme_color` : marine ;
- trois raccourcis vers des sections qui existent.

### 3.4 Lien « Aller au contenu »

Ses marges passaient après la règle `sr-only` : invisible, il occupait 32×16 pixels au lieu d'un seul. Les marges ne s'appliquent plus qu'au focus (`Layout.jsx`, `AppShell.jsx`).

## 4. Politique de cache

Ce que le service worker ne met jamais en cache :

| Élément | Comment il est exclu |
|---|---|
| `/api/`, `/auth`, `/resources/` (PDF juridiques) | Réseau uniquement |
| Requêtes portant un en-tête `Authorization` | Ignorées par le service worker |
| Autres origines (backend Render, Supabase, polices) | Ignorées par le service worker |
| Conversations, questions, réponses | Jamais en Cache Storage : conversations dans `localStorage`, brouillon dans `sessionStorage`, effaçables dans les paramètres |

Ce qu'il garde :

| Élément | Stratégie |
|---|---|
| Fichiers versionnés (`/assets/`), icônes | Cache d'abord |
| Pages HTML publiques et coquille `app.html` | Réseau d'abord ; elles ne contiennent aucune donnée personnelle |
| Page hors ligne | Précachée |

Chaque version a ses propres caches ; les anciens sont supprimés à l'activation. Rien n'est renvoyé automatiquement au retour de la connexion.

## 5. Défaut corrigé : hors connexion après le commit SEO

Le commit SEO `d99aaba` sert chaque page publique avec son propre HTML et active les URL sans `.html` (`cleanUrls`). L'ancien service worker ne prévoyait ni l'un ni l'autre, ce qui provoquait trois défauts :

1. Toute page visitée était rangée sous la clé `/`. Après une visite d'« À propos », l'accueil et l'assistant s'ouvraient hors connexion avec le HTML d'« À propos », son titre et son adresse canonique.
2. `/offline.html` est redirigé vers `/offline`. La copie précachée était donc une réponse redirigée, que Chrome refuse pour une navigation. Hors connexion, la connexion et les PDF finissaient sur `ERR_FAILED` au lieu de la page hors ligne.
3. Ouvrir `/offline` en ligne remplaçait la coquille de l'application par la page hors ligne.

Vérification de la cause :

- l'ancien service worker, placé dans le même build et servi comme sur Vercel, échoue à 3 tests PWA sur 11 (les deux défauts 2 et 3, plus le nouveau test du défaut 1) ;
- le nouveau les réussit tous.

Les tests PWA ne voyaient pas ces défauts, car `vite preview` n'applique pas `vercel.json`.

## 6. Tests

| Contrôle | Résultat |
|---|---|
| `npm run lint` | Aucun avertissement |
| Tests unitaires (`npx vitest run`) | 431 sur 431 |
| Tests PWA (`npm run test:pwa`, build pré-rendu servi comme Vercel) | 13 sur 13 |
| Ancien service worker sur le même build | 3 échecs sur 11 : défauts de la section 5 |
| Validation responsive : 13 pages, 9 tailles de 320×568 à 1920×1080, français et kreyòl | 234 affichages : aucun débordement, un seul h1 par page, aucun saut de titre, aucune cible tactile sous 24 px, aucune erreur JavaScript |
| Tests navigateur layout, chat, analyse, responsive | 147 réussis, 109 ignorés par la suite (matrice jouée une seule fois), 2 échecs |

**Note sur les tests navigateur :** les 2 échecs concernaient l'accueil à 375 et à 1366 pixels. Ce n'était pas un débordement : le test a dépassé 60 secondes en attendant la fin de l'activité réseau. Relancés, les 9 tests de débordement de l'accueil passent. La suite complète n'a pas été rejouée. Lors de la mission précédente, la suite complète comptait 8 échecs, tous dans `e2e/admin.spec.js`. Ces échecs existent aussi sur le commit `4fe02f2`, avant toute refonte.

Non vérifié :

- connexion avec un vrai compte Supabase, Google ou GitHub ;
- vraie question au moteur ;
- installation sur de vrais téléphones Android et iPhone ;
- Safari et Firefox ;
- relecture native du kreyòl.

## 7. Performance

Mesures Lighthouse de la mission précédente, sur un build local. Elles sont indicatives : Google Fonts était par moments injoignable, et le pré-rendu SEO n'existait pas encore. Elles sont à refaire sur la Preview Vercel.

| Page | Performance | Accessibilité | LCP |
|---|---|---|---|
| `/` | 89 | 100 | 1,8 s |
| `/assistant` | 75 | 100 | — |
| `/ressources` | 89 | — | — |

Optimisations déjà en place :

- toutes les routes sauf l'accueil sont chargées à la demande ;
- les chunks de l'assistant et des ressources sont préchargés ;
- polices de secours ajustées pour éviter les décalages ;
- pages publiques pré-rendues.

## 8. Installation de l'application

L'installation demande HTTPS : elle fonctionne sur le site déployé, pas sur le serveur de développement.

| Plateforme | Procédure |
|---|---|
| Android (Chrome, Edge, Samsung Internet) | Bouton « Installer » dans la sidebar ou les paramètres. Sinon : menu ⋮ puis « Installer l'application ». |
| iPhone et iPad (Safari) | Bouton Partager, puis « Sur l'écran d'accueil ». L'application affiche ces étapes elle-même. |
| Windows, macOS, Linux (Chrome, Edge) | Icône d'installation dans la barre d'adresse, ou bouton « Installer ». |
| Firefox ordinateur | Pas d'installation : le site reste utilisable dans le navigateur. |

## 9. Déploiement Vercel

Procédure proposée :

1. Committer sur une branche de travail. Les changements de cette mission forment un commit distinct de la refonte éditoriale déjà en attente.
2. Pousser la branche pour obtenir une **Preview Deployment**.
3. Sur la Preview, vérifier :
   - `/manifest.webmanifest` et `/sw.js` (ce dernier en `Cache-Control: no-cache`) ;
   - une installation sur Android ;
   - hors connexion après une visite de `/a-propos` ;
   - les URL sans `.html` et les 404 réels ;
   - une vraie question signée.
4. Fusionner dans `main` après validation de l'équipe : la production se met à jour depuis le fork.

Cette mission n'a pas modifié `vercel.json`. Ses en-têtes de sécurité (CSP, `X-Frame-Options`, `Permissions-Policy`) restent ceux de la production.

## 10. Limitations restantes

- **Travail SEO parallèle :** pendant cette mission, une autre session a modifié la même copie de travail (`vercel.json`, `vite.config.js`, `App.jsx`, `src/seo/`, nouvelles pages `/methodologie` et articles de loi). Ces fichiers ne relèvent pas de ce rapport et ne doivent pas entrer dans le même commit. Le service worker corrigé garde chaque nouvelle page pré-rendue sous sa propre adresse.

- **Pages manquantes :** il n'existe ni page « Confidentialité » ni « Conditions d'utilisation ». Elles n'ont pas été créées : leur contenu est un texte juridique que l'équipe doit rédiger et faire relire.
- **Pas de tableau de bord :** l'espace utilisateur est la fenêtre Paramètres (préférences, profil, historique, export, effacement). Les conversations ne sont pas synchronisées avec le compte, et l'interface le dit.
- **Retour « utile » :** il est enregistré dans le navigateur seulement ; il n'est pas envoyé à l'équipe.
- **Hors connexion :** une page publique jamais visitée ne s'ouvre pas hors connexion. Elle affiche un message clair avec « Réessayer ».
- **Libellés de l'accueil :** les boutons restent « Accéder à JuriPredict AI » et « Découvrir la plateforme », fixés par la refonte éditoriale, au lieu de « Essayer JuriPredict » et « Explorer les ressources ». « Textes et ressources » reste joignable depuis l'en-tête et la section Fonctionnalités.
- **Tests d'administration :** les 8 échecs de `e2e/admin.spec.js` existent depuis le commit `4fe02f2` et restent à corriger.
- **Production en retard :** le site en ligne montre encore la version retirée à la demande de l'équipe (commit `021e6c6`). Vercel n'a pas redéployé après le retour de `main` à `4fe02f2`. Un redéploiement doit être décidé par l'équipe.
