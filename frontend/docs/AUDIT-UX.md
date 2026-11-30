# Audit UI/UX et matrice de parité — Plateforme conversationnelle JuriPredict

État au 31/10/2026, avant toute modification. Référence fonctionnelle : les modèles d'interaction des assistants IA conversationnels modernes, sans en reprendre l'identité visuelle ni les textes.

## 1. Constat technique

| Élément | Constat |
| --- | --- |
| Stack | React 19, Vite 8, Tailwind CSS v4, React Router 7, lucide-react. JavaScript (JSX), pas de TypeScript. |
| État | Un seul contexte (`AnalysisContext`: `facts`, `result`). Tout l'état de l'assistant est local à `AssistantPage`. Pas de TanStack Query ni de store global. |
| Tests | Aucun framework de test installé. Validation actuelle : `npm run lint` + `npm run build`. |
| Styles | Deux systèmes parallèles : utilitaires Tailwind + `@theme` (`navy` #0b1f3a, `brand` #1d4ed8, `info` #14b8a6) pour le site ; variables `--jp-*` dans `AssistantPage.css` (1 606 lignes, accent sarcelle #1b6a61, thème sombre `.jp-dark`). `App.css` contient des restes du gabarit Vite inutilisés. |
| Backend | Aucun dans ce dépôt. Contrat documenté dans `README-INTEGRATION.md` (cible FastAPI). `chat.js` appelle `POST /api/v1/chat` (JSON complet, pas de streaming). |
| Auth | `AuthPage` : formulaire d'interface uniquement, rien n'est envoyé. |

### Routes existantes

| Route | Page | Shell |
| --- | --- | --- |
| `/` | HomePage (vitrine) | Layout site (header navy + footer) |
| `/resultat` | ResultPage (analyse de cas, mocks) | Layout site |
| `/base-juridique`, `/base-juridique/:id` | SearchPage, ArticlePage (mocks, références `XXX`) | Layout site |
| `/ressources` | RessourcesPage (liens externes statiques) | Layout site |
| `/assistant` | AssistantPage (monolithe de 1 141 lignes) | Plein écran, sidebar propre |
| `/connexion`, `/inscription` | AuthPage | Plein écran |

### Points d'attention relevés

1. **AssistantPage est un monolithe** : sidebar, header, composer, messages, paramètres et partage dans un seul composant de plus de 30 `useState`. C'est le principal frein aux jalons suivants.
2. **Contrôles sans effet réel** : « Langue de l'interface » est enregistrée mais il n'existe aucun i18n. Le thème sombre ne s'applique qu'à `/assistant`.
3. **Rendu des messages** : texte brut (`white-space: pre-wrap`), pas de Markdown.
4. **Régénération** : passe par `requestSubmit()` dans un `setTimeout` et tronque l'historique (la réponse précédente est perdue).
5. **Renommer et supprimer** : `window.prompt` / `window.confirm`, pas de dialogues accessibles intégrés.
6. **Couleur d'accent de l'assistant** (#1b6a61, sarcelle) : proche de la famille de vert-sarcelle associée à ChatGPT. À remplacer par la palette de marque navy/bleu.
7. **Deux expériences disjointes** : le site (header/footer) et l'assistant (sidebar) n'ont aucune navigation commune.
8. **`.env` est versionné** (variables publiques uniquement).

## 2. Matrice de parité

Légende : ✅ Implémenté · 🟡 À améliorer · ❌ Manquant · 🔌 Requiert le backend · 🌐 Requiert un service externe

### Shell et navigation (§3)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Sidebar repliable / dépliable | 🟡 | Mode survol ou épinglé, sur `/assistant` seulement. |
| Tiroir mobile | ✅ | Avec fond assombri ; Échap ferme. |
| Préférence sidebar persistée | ✅ | `localStorage`. |
| Navigation principale (accueil, base juridique, recherche, bibliothèque, projets) | ❌ | La sidebar ne contient que conversations et paramètres. |
| Historique groupé par date (aujourd'hui, hier, 7 j, 30 j, plus ancien) | ❌ | Liste triée épinglées puis date. |
| Renommer, supprimer, archiver, épingler | 🟡 | Fonctionnels mais via `prompt`/`confirm`. |
| Déplacer dans un projet | ❌ 🔌 | Pas de projets. |
| Partager une conversation (lien) | ❌ 🔌 | Le dialogue explique qu'aucun lien n'est créé. |
| Header contextuel (titre, sélecteur, partage, options) | 🟡 | Sélecteur de profil + export/impression ; pas de titre de conversation. |
| Shell unique pour toutes les vues | ❌ | Deux layouts séparés. |

### Accueil et composer (§4, §5)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Écran d'accueil + suggestions | ✅ | 4 suggestions ; pas de salutation personnalisée (pas d'utilisateur). |
| Raccourcis vers conversations récentes | ❌ | |
| Textarea auto-dimensionnée, Entrée / Maj+Entrée | ✅ | |
| Pièces jointes (sélecteur, glisser-déposer, taille, type, retrait) | 🟡 | Aperçu local ; pas de CSV ; pas de progression ni de relance. |
| Progression et statut d'upload | ❌ 🔌 | Nécessite un endpoint d'upload. |
| Sélection du mode (discussion, recherche, document) | ✅ | Préférence d'interface. |
| Menu d'outils | ❌ 🔌 | Disponibilité à fournir par le backend. |
| Saisie vocale | ✅ 🌐 | Dictée via la reconnaissance vocale du navigateur (Chrome, Edge, Safari) ; bouton masqué si non prise en charge. |
| Arrêter la génération | ✅ | Annule la requête. |

### Messages et génération (§6, §7)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Markdown, tableaux, listes, code, coloration syntaxique, LaTeX | ❌ | Texte brut. |
| Copier, avis positif/négatif, lire à voix haute, partager | ✅ | Avis stocké localement, non transmis. |
| Modifier un message utilisateur | 🟡 | Tronque l'historique sans conserver de branches. |
| Régénérer | 🟡 | Contournement via `requestSubmit` ; pas de versions de réponse. |
| Exporter (MD, TXT, impression) | ✅ | Conversation entière ; pas de PDF ni d'export par message. |
| Signaler un problème | ❌ 🔌 | |
| Streaming SSE | ❌ 🔌 | Le client attend une réponse JSON complète. |
| Indicateurs d'étapes (recherche, sources, analyse) | ❌ 🔌 | À piloter par des événements backend, jamais simulés. |
| Relancer une génération échouée | 🟡 | Bannière d'erreur ; relance via « régénérer ». |

### Profils, outils, recherche (§8, §9, §10)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Sélecteur de profil | 🟡 | Liste statique de 4 profils, sans disponibilité réelle. |
| Disponibilité dynamique des profils et outils | ❌ 🔌 | Endpoint de capacités à définir. |
| Recherche dans les conversations | 🟡 | Titres uniquement, pas de contenu, pas de surlignage ni de raccourci. |
| Recherche plein texte côté serveur | ❌ 🔌 | |

### Projets, bibliothèque, juridique (§11, §12, §13)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Projets (CRUD, instructions, conversations liées) | ❌ 🔌 | Possible en local d'abord, isolation réelle côté serveur. |
| Bibliothèque de documents personnels | ❌ 🔌 | Stockage de fichiers et traitement côté serveur. |
| Lecteur de documents (pages, recherche, surlignage) | ❌ 🔌 | |
| Cartes de citation | 🟡 | Titre, article, extrait, « vérifiée », lien ; pas de version, date ni page. |
| Panneau de sources numérotées | ❌ | |
| Espace de recherche juridique | ❌ 🔌 | |
| Analyse de cas (qualifications, scénarios) | ✅ | `/resultat`, données de démonstration. |
| Base juridique et article + explication | ✅ | Mocks avec références `XXX`. |

### Partage, paramètres, transverse (§14 à §22)

| Fonctionnalité | État | Notes |
| --- | --- | --- |
| Lien de partage, révocation, page partagée | ❌ 🔌 | |
| Export PDF | ❌ | Faisable via impression navigateur ou bibliothèque. |
| Paramètres : général, personnalisation, données | 🟡 | Modale unique ; langue d'interface sans effet. |
| Thème système, taille de police, densité | ❌ | |
| Notifications, sécurité, sessions, compte | ❌ 🔌 | Nécessite l'authentification. |
| Système de design centralisé (tokens + composants UI) | ❌ | Deux systèmes parallèles, aucun composant `ui/`. |
| Toasts, tooltips, dialogues accessibles (piège de focus) | ❌ | Notices en bannière ; modales sans piège de focus. |
| `prefers-reduced-motion` | ❌ | |
| Découpage du code (lazy routes) | ❌ | |
| Virtualisation des longues conversations | ❌ | |
| Tests fonctionnels | ❌ | Aucun outil installé. |

## 3. Synthèse

- **Réutilisable** : `services/chat.js` et `services/api.js` (contrats, gestion des erreurs, timeouts), la logique de conversations de `AssistantPage` (création, titres automatiques, persistance, export, pièces jointes), `LogoMark`, `LegalDisclaimer`, les composants d'analyse (`QualificationCard`, `ScenarioTabs`) et la base juridique.
- **À refondre** : découpage de `AssistantPage` en composants et hooks, shell unique, système de design commun, rendu Markdown.
- **Bloqué côté backend** : streaming, upload et traitement de fichiers, projets persistants, partage par lien, recherche plein texte, authentification et tout ce qui en dépend (compte, sessions, notifications), disponibilité des profils et outils.

Pour les fonctions bloquées, le frontend peut fournir des adaptateurs clairement identifiés comme démonstration (comme `VITE_USE_MOCKS`), sans jamais présenter une réponse, une source ou un traitement simulés comme réels.

## 4. Avancement des jalons

Décisions du 31/10/2026 : rester en JavaScript (JSX), ajouter Zustand, TanStack Query, Vitest et Playwright, s’aligner sur un backend FastAPI, palette navy et bleu de marque. Le rendu Markdown riche n’a pas été retenu comme dépendance.

### Jalon 1 — Système de design et shell applicatif : terminé

| Livré | Statut |
| --- | --- |
| Tokens clair/sombre (`src/styles/tokens.css`) branchés sur Tailwind, thème système, taille du texte, `prefers-reduced-motion` | Fonctionnel |
| Composants `ui/` : Button, IconButton, Tooltip, Menu (clavier, ARIA), Dialog (piège de focus), ConfirmDialog, Tabs, Toaster, Badge, EmptyState | Fonctionnel |
| Shell unique : sidebar repliable en rail (préférence persistée), tiroir mobile, en-tête contextuel, lien d’évitement | Fonctionnel |
| Historique groupé (épinglées, aujourd’hui, hier, 7 j, 30 j, plus ancien, archivées) | Fonctionnel, local |
| Menus de conversation : partager, renommer, épingler, archiver, exporter (MD, TXT, impression/PDF), supprimer avec confirmation | Fonctionnel, local |
| Recherche globale Ctrl+K (titres et contenus, sans accents, surlignage, clavier, pagination) | Fonctionnel, local |
| Raccourcis : Ctrl+K, Ctrl+Maj+O (nouvelle conversation), Ctrl+Maj+S (barre latérale) | Fonctionnel |
| Paramètres : thème, taille du texte, personnalisation transmise au service, historique, export JSON, suppression, raccourcis, à propos | Fonctionnel |
| Assistant découpé (`ChatPage`, `chat/`, `useChat`) : URL par conversation, envoi, arrêt, régénération sans perte, édition en place, erreur et relance, retour en bas, glisser-déposer et collage de fichiers | Fonctionnel ; réponses en attente du backend |
| Partage par lien | En attente du backend (le dialogue l’explique et propose l’export) |
| Tests : 17 tests Vitest, 7 parcours Playwright (desktop et mobile) | Fonctionnel |

Changements de comportement :
- Le réglage « Langue de l’interface » a été retiré : aucune traduction n’existe, il n’avait aucun effet.
- Le réglage « Recevoir les actualités produit » a été retiré : il n’était transmis nulle part. Il reviendra avec les notifications (jalon 6).
- Les préférences de personnalisation sont désormais envoyées au service (`preferences` dans `POST /api/v1/chat`).
- Le format CSV est accepté en pièce jointe.
- Les pages Base juridique, Ressources et Analyse s’affichent dans le shell, mais restent en thème clair jusqu’à leur migration vers les tokens (jalon 5).

Limites connues :
- Les réponses sont affichées en texte brut, sans Markdown.
- Il n’y a pas de streaming.
- Les avis 👍/👎 restent locaux.
- La salutation n’est pas personnalisée, faute d’authentification.
- `/resultat` n’est toujours atteignable par aucun parcours.

### Ajout hors jalon — Dictée vocale (01/11/2026)

- Un bouton micro dans le composer dicte le message avec la reconnaissance vocale du navigateur (`src/hooks/useDictation.js`). Il est masqué si le navigateur ne la prend pas en charge, par exemple Firefox.
- La langue de dictée suit la préférence « Langue des réponses ». Le texte s'ajoute au brouillon en direct.
- La dictée s'arrête à l'envoi ou dès que l'utilisateur tape au clavier.
- Les erreurs (micro refusé, absent, service indisponible, aucune parole) sont expliquées par une notification.
- À la première utilisation, une notification indique que le navigateur peut transmettre l'audio à son éditeur.
- Statut : fonctionnel, mais dépendant d'un service externe (le moteur vocal du navigateur). Aucun audio ne passe par le backend JuriPredict.

### Ajout hors jalon — Conversation vocale (01/11/2026)

- Quand le champ de saisie est vide, le bouton d'envoi devient « Démarrer une conversation vocale ». Il ouvre un écran plein écran qui affiche l'état de la conversation (connexion, écoute, réflexion, réponse), avec un indicateur animé, la transcription en direct et les boutons couper le micro et terminer.
- Branchement : le backend crée la session (`POST /api/v1/voice/session`) et garde les clés. Un adaptateur par fournisseur se branche dans `src/lib/voiceAdapters.js`. Le contrat est décrit dans README-INTEGRATION §4.5.
- Les transcriptions finales sont enregistrées dans la conversation, avec un badge « Vocal ». Une nouvelle conversation est créée si besoin.
- Statut : en attente du backend et du choix du fournisseur. Sans `VITE_VOICE_ENABLED=true`, l'écran indique « Service vocal non connecté ». Aucune réponse n'est simulée.

## 5. Conformité à la « Partie 1 — Frontend » (01/11/2026)

| Exigence | Statut | Implémentation |
| --- | --- | --- |
| Technologies : React, JavaScript, Vite, Tailwind, fetch | Conforme | Supabase Auth non inclus (authentification hors MVP). |
| A. Accueil : nom JuriPredict AI, droit haïtien, comparaison internationale, bouton vers l'assistant | Conforme (corrigé) | `HomePage.jsx` : titre « JuriPredict AI », carte « Comparaison internationale », bouton « Ouvrir l'assistant ». |
| B. Conversation : saisie, envoi, chargement, réponse, erreurs, sources, copie | Conforme | `ChatPage`, `Composer`, `Message`. |
| C. Sélection des juridictions (Haïti prioritaire, France, États-Unis, Canada ; seules les juridictions intégrées sont disponibles) | Conforme (ajouté) | `JurisdictionSelector.jsx`, `VITE_AVAILABLE_JURISDICTIONS`. |
| D. Citations : document, article, juridiction, date ou version, lien | Conforme (corrigé) | `CitationCard.jsx`, `lib/citations.js`. |
| E. Mode vocal : micro et interface audio | Conforme | Dictée, lecture à voix haute, écran de conversation vocale prêt à brancher. |
| Contrat `POST /api/v1/answers` | Conforme (corrigé) | `services/chat.js` (`requestAnswer`), avec `status`, `answer` et `limitations` gérés. |
| Organisation des fichiers | Équivalent | Noms conservés par décision ; table de correspondance dans README-INTEGRATION §1. `types/api.js` en JSDoc. |
| `VITE_API_BASE_URL`, `.env.example`, aucune clé privée | Conforme (corrigé) | `services/config.js`, `.env.example`. |
| Réponse JSON simulée puis appel réel | Conforme (ajouté) | `mockAnswer`, badge « Réponse de démonstration ». Passer à l'appel réel avec `VITE_USE_MOCKS=false`. |
| Déploiement public | Préparé | `vercel.json`. Reste à importer le dépôt dans Vercel et à définir les variables. |

Points d'harmonisation avec les autres parties :
- `/analyze`, `/search`, `/articles/{id}`, `/explain` et `/voice/session` ne font pas partie du contrat commun. Le backend doit les valider ; sinon, les pages correspondantes restent en démonstration.
- Les champs optionnels (`conversation_id`, `profile`, `mode`, `preferences`, multipart) doivent être acceptés ou ignorés sans erreur par le backend.
- Le backend doit autoriser l'origine Vercel dans sa configuration CORS.

## 6. UX/UI, responsive et extension internationale (01/11/2026)

### Diagnostic de la zone blanche (page Ressources)

- **Symptôme :** dans le shell de l'application, le document mesurait jusqu'à 8 696 px pour une fenêtre de 800 px. La fenêtre défilait donc au-delà du shell et ne montrait qu'une zone vide.
- **Cause :** le contenu défile dans un conteneur `overflow-y-auto` dont aucun ancêtre n'était positionné. Les 51 éléments en `position: absolute` de la page (textes `sr-only` « ouvre un nouvel onglet », icônes des cartes) se plaçaient alors par rapport à la page entière. Ils agrandissaient le document. L'`overflow-hidden` de la racine du shell ne les retenait pas, car celle-ci n'était pas positionnée.
- **Correction :** la racine du shell et les conteneurs de défilement (`ShellPage`, `ChatPage`) sont `relative`. Le document fait maintenant exactement la hauteur de la fenêtre sur toutes les pages du shell. Un test Playwright couvre cette régression.
- **Autre décision :** `/ressources` revient dans le layout public, avec un défilement normal et le footer. C'est une page de contenu publique, et le cahier des charges demande le footer.

### Livré

| Élément | Statut |
| --- | --- |
| Ressources : catalogue de 75 ressources sur 10 pays et l'international, avec titre, description, pays, région, domaines, type, langues, public, organisme, URL, date de publication, date de vérification et statut | Fonctionnel ; contenu à valider juridiquement |
| Juridictions à plusieurs niveaux : États-Unis (fédéral, Floride, New York, Massachusetts), Canada (fédéral, Québec, Ontario) | Fonctionnel |
| Parcours pays → région → domaine, recherche sans accents, filtres type, langue et public, paramètres d'URL partageables, état vide utile | Fonctionnel |
| Rappel par pays : le droit haïtien ne régit pas la situation dans le pays de résidence | Fonctionnel |
| Hero : « Le droit, partout où vous vivez. », deux boutons d'action, trois valeurs, composition visuelle légère | Fonctionnel |
| Footer à 5 colonnes, copyright dynamique ; les pages inexistantes sont marquées « bientôt », sans lien | Fonctionnel |
| Pages À propos et Avertissement juridique | Fonctionnel |
| Découpage du code par route (bundle initial de 514 Ko à 304 Ko) | Fonctionnel |
| Suppression des favicons chargés depuis un service tiers (DuckDuckGo) | Fait |
| Drapeaux en SVG (`country-flag-icons`, composant `ui/CountryFlag.jsx`) à la place des emoji, illisibles sous Windows ; fond du Hero uni | Fait |

### Vérification des liens

- 63 liens ont répondu le 01/11/2026, statut « Lien vérifié ».
- 12 liens n'ont pas pu être confirmés, statut « Non vérifié » avec la raison : sites protégés contre les robots (Légifrance, CNESST, NATLEX, FAO, OAS, Refworld, OIM, Cour interaméricaine) ou indisponibles (CIAT, LégisQuébec, législature du Massachusetts, Chambre des députés du Mexique).
- Deux liens existants étaient cassés et ont été corrigés : la page « cadre réglementaire » du MEF (404, remplacée par l'accueil) et la Cour interaméricaine (erreur de certificat sur `www`).

### Reste à faire

- Faire valider le contenu par un juriste avant d'utiliser le statut « Contenu validé ».
- Ajouter des ressources pour les domaines encore vides, affichés « bientôt ».
- Rédiger les pages Contact, Politique de confidentialité et Conditions d'utilisation (contenu juridique à fournir).
- Prévoir un endpoint backend pour le catalogue et une revérification périodique des liens.

## 7. Alignement sur la spécification technique v1.0 (03/11/2026)

Juridiction principale : Haïti. Juridictions comparatives : France, États-Unis, Canada. Corpus du RAG : Constitution, Code pénal, Code civil et Code fiscal haïtiens.

| Changement | Détail |
| --- | --- |
| Pays hors périmètre retirés | République dominicaine, Chili, Brésil, Mexique, Bahamas et Îles Turques-et-Caïques sont retirés de la taxonomie, des drapeaux, du footer et de l'accueil, avec leurs 14 ressources. Le catalogue compte 61 ressources. Les instruments « International » sont conservés. |
| Deux RAG et un mode pré-entraîné | Le sélecteur de « profils », une simple préférence d'interface, est remplacé par `EngineSelector` : langue (français ou kreyòl, qui choisit le RAG) et moteur (RAG avec sources ou modèle pré-entraîné). Contrat : `language: fr | ht` et `engine: rag | pretrained`, voir README-INTEGRATION §4.1. |
| Réponses | Chaque réponse porte un badge moteur et langue (« RAG · Français »). Les réponses en mode pré-entraîné n'ont aucune citation et affichent un avertissement. |
| Langues | Les réponses en anglais sont retirées, faute de RAG anglais. Les préférences existantes sont migrées : `en-US` devient `fr-FR`, et `profileId` est supprimé. |
| Assistant | Suggestions (une par texte du corpus) en français ou en kreyòl, texte d'aide du champ de saisie en kreyòl, corpus affiché sur l'écran d'accueil, simulation dans la langue et le mode choisis. |
| Base juridique | Filtre « Code fiscal » et article de démonstration correspondant. |
| Accueil | Section « Corpus et modes de l'assistant » (RAG en français, RAG an kreyòl, mode pré-entraîné). |

Reste à faire côté backend : exposer `rag-fr`, `rag-ht` et `pretrained`, ajuster `VITE_AVAILABLE_ENGINES`, renvoyer `engine` et `language` dans la réponse, et `citations: []` en mode pré-entraîné.

## 8. Assistant simplifié (04/11/2026)

- Écran d'accueil de l'assistant : salutation et champ de saisie uniquement. Le sous-titre, le corpus, les suggestions et les conversations récentes sont retirés ; ces dernières restent dans la barre latérale.
- Menu d'en-tête : quatre choix courts (Français, Kreyòl ayisyen, RAG, Pré-entraîné), sans titres, descriptions ni note de bas de menu.
- Barre de saisie : pièces jointes, micro et envoi. Le choix des juridictions passe dans Paramètres > Personnalisation (exigence C de la Partie 1). Le menu « Discussion / Recherche / Document » est retiré et le champ optionnel `mode` n'est plus envoyé.
- Réponses : les badges de moteur et de juridiction sont retirés. Le badge de démonstration et l'avertissement du mode pré-entraîné restent, et la juridiction reste affichée dans les citations.

## 9. Noms commerciaux des formules (04/11/2026)

L'interface n'affiche plus « RAG » ni « pré-entraîné ». Les utilisateurs voient **Pro** (`engine: rag`, recherche dans les textes et sources, formule par défaut) et **Standard** (`engine: pretrained`, sans sources). Le contrat avec le backend ne change pas. Ces noms ne supposent aucun abonnement : les deux formules restent accessibles à tous.

## 10. Conversation éphémère, Bibliothèque et Skills (04/11/2026)

| Fonction | Statut |
| --- | --- |
| Conversation éphémère : bouton en haut à droite d'une nouvelle conversation, écran dédié, absente de l'historique, de la recherche, du stockage et des exports, effacée en la quittant | Fonctionnel. La non-conservation côté serveur dépend du backend (champ `ephemeral`). |
| Personnalisation : réglage « Conversations éphémères » dans Paramètres > Personnalisation | Fonctionnel |
| Bibliothèque (`/bibliotheque`) : réponses et sources enregistrées avec le signet, recherche, filtres, suppression | Fonctionnel, stockée dans le navigateur. Les documents personnels nécessitent un backend. |
| Skills (`/skills`) : 8 guides pour découvrir l'outil, rédiger, analyser et préparer une démarche, avec modèle de question ouvert dans l'assistant | Fonctionnel. Traduction kreyòl à faire relire. |

## 11. Control Center (04/11/2026)

Interface d'administration sur `/admin`, frontend uniquement : 36 pages réparties en sept modules, quatre rôles, routes et actions filtrées par permission, double authentification obligatoire. Guide et contrat d'API proposé : [ADMIN.md](ADMIN.md).

- Sans backend, les lectures utilisent des données fictives signalées par un bandeau, et toute écriture est refusée.
- À faire côté backend : l'API `/api/v1/admin/*` et l'application serveur des permissions.
- Non vérifié : connexion et double authentification contre un vrai projet Supabase.
- Non traduit : le Control Center est en français uniquement.

## 12. Préparation au Global Multi-Corpus RAG (07/11/2026)

Contrat : [README-INTEGRATION.md](../README-INTEGRATION.md) §4.1 (extensions `search_mode`, `corpora`, `filters`, `sources`, `warnings`, `partial`), §4.7 (découverte `GET /api/v1/corpora`) et §4.8 (écarts avec le contrat proposé).

| Fonctionnalité | Avant | Après |
| --- | --- | --- |
| Client HTTP centralisé (jeton Supabase, délai, annulation, erreurs) | Partiel : code dupliqué dans `chat.js`, `api.js`, `voice.js`, aucun jeton | `services/http.js` utilisé par tous les services hors Control Center |
| Messages d'erreur | Partiel : détail serveur affiché aussi pour les 5xx | Message par catégorie, détail serveur pour les 4xx uniquement, « Se connecter » sur 401, « Chercher dans tous les textes » sur corpus indisponible |
| Sélection du corpus (global, pénal, constitutionnel, plusieurs) | Absent | `CorpusSelector` dans le composer (Pro), préférence persistée |
| Disponibilité des corpus | Absent | Découverte serveur, sinon `VITE_AVAILABLE_CORPORA` ; rien n'est disponible par défaut sauf la recherche globale |
| Sources multi-corpus, corpus d'origine, section, page, version, statut juridique | Partiel : document, article, juridiction, version/date | Fiche enrichie + fenêtre « Détails de la source » |
| Dates juridiques distinctes | À refondre : `published_at` et `effective_date` fusionnés dans `date` | Publication, entrée en vigueur, modification, indexation séparées |
| Citation exacte / reformulation | Absent | `quote_type`, rendu distinct |
| Copie des références | Absent | Bouton « Copier les références » |
| Avertissements, contradictions, réponse partielle, réponse sans source | Absent | Encadrés dédiés |
| Liens de source sûrs | Absent : `javascript:` possible | `safeExternalUrl` (http(s)) dans le chat, la bibliothèque et l'article |
| Control Center : corpus | Absent | Page « Corpus » (lecture seule) et état des corpus dans la vue d'ensemble |
| Historique, renommage, suppression confirmée, arrêt, nouvelle tentative, copie | Déjà fonctionnel | Inchangé |
| i18n fr/ht | Déjà en place | Nouveaux libellés traduits (à faire relire) ; les textes sources ne sont pas traduits |

Reste à faire : interface des filtres documentaires (le service les envoie déjà), visualiseur PDF intégré (les liens ouvrent `#page=N`), streaming, actions d'écriture sur les corpus (en attente des endpoints et permissions).
