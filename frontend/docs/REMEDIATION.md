# Remédiation de l’audit frontend JuriPredict AI

Document de suivi des corrections apportées au frontend après l’audit. Il recense chaque anomalie, la correction appliquée, les tests associés, le résultat obtenu et le risque résiduel. Les évolutions qui dépendent du backend sont traitées séparément à la section 6 : aucun contrat serveur n’a été inventé.

- **Périmètre** : frontend Vitest/Playwright, configuration Vite, documentation, déploiement Vercel.
- **Hors périmètre** : backend FastAPI, base PostgreSQL/pgvector, RAG, stockage serveur des conversations, politique de conservation des données côté compte.
- **État** : corrections présentes dans le working tree, **aucun commit effectué**.
- **Date** : 15 novembre 2026.

## 1. Résumé

| Indicateur | État final |
| --- | --- |
| Tests unitaires et composants | **33 fichiers, 192 tests réussis** (7 nouveaux fichiers de test, 4 fichiers existants complétés) |
| Tests de bout en bout | **43 réussis, 1 ignoré** (test desktop volontairement ignoré sur mobile) |
| Lint | **aucun avertissement** (`npx oxlint`) |
| Build de production | **OK**, dictionnaire créole isolé dans un chunk de 72,61 kB |
| Simulation backend | **opt-in strict**, jamais en production |
| Données locales | **purge à la déconnexion** + effacement global explicite |

Aucune dépendance n’a été ajoutée. Aucune fonctionnalité existante n’a été supprimée. Le parcours `/resultat` est conservé et documenté en attente d’une décision produit.

## 2. Méthode et garde-fous

- Correction à la source, sans masquer les erreurs ni ajouter de repli silencieux qui empêcherait de diagnostiquer un problème.
- Aucun contrat backend inventé : les endpoints non disponibles restent documentés comme non branchés.
- Tests ajoutés ou adaptés pour chaque correction testable ; les corrections purement déclaratives (en-têtes, engine Node) sont signalées comme telles.
- Architecture, technologies et design conservés : pas de refonte, pas de nouvelle bibliothèque.
- Les données juridiques simulées restent identifiées comme telles et ne peuvent plus être publiées par accident.

## 3. Tableau de remédiation

| # | Anomalie | Priorité | Fichier(s) | Correction | Tests | Résultat | Risque résiduel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `AttachmentChip` appelle `t()` sans initialiser `useT()` : crash à l’affichage d’une pièce jointe | **P0** | `src/components/chat/Composer.jsx` | Ajout de `const t = useT()` dans le composant | `Composer.test.jsx` : 9 tests (dont 5 pièces jointes) | ✅ | Aucun identifié |
| 2 | Simulation activée pour toute valeur différente de `false`, y compris variable absente ou mal orthographiée ; un build de production pouvait afficher des réponses juridiques fictives | **P0** | `src/services/config.js`, `src/services/mocks.js`, `src/services/api.js` | `resolveUseMocks()` : seul `"true"` active les mocks, jamais en `PROD` ; `assertMocksAllowed()` en défense en profondeur dans `mockAnswer()` et les 4 branches mock d’`api.js` ; erreur console explicite si `VITE_USE_MOCKS=true` en production | `config.test.js` : 2 tests ; `chat.mock.test.js` existant | ✅ | Un futur service pourrait contourner `config.js` et `assertMocksAllowed()` ; règle de revue à maintenir |
| 3 | `.env` suivi par Git alors que `.gitignore` le liste | **P1** | `.env` (index), `.env.example` | `git rm --cached .env` (fichier local conservé) ; `.env.example` aligné sur le comportement opt-in | Vérification `git status` | ✅ | L’historique Git et les clones existants peuvent conserver d’anciennes valeurs ; vérifier et faire tourner toute clé qui y aurait figuré |
| 4 | Dictionnaire créole monolithique chargé avec l’application (environ 900 lignes), alors qu’il n’est utile qu’en interface `ht` | **P1** | `src/lib/i18n.js`, `src/lib/i18n.ht.js` | Extraction du dictionnaire, chargement dynamique `loadHt()`, abonnement `useSyncExternalStore` pour re-rendre après chargement, `translateFrom()` pour les traductions hors React | `i18n.test.jsx` (4 tests interface) ; `i18n.coverage.test.js` (3 tests) | ✅ | Au premier rendu en créole, l’interface peut afficher le français pendant le chargement du chunk ; en cas d’échec réseau, repli silencieux sur le français |
| 5 | Clés de traduction manquantes : toasts, `Dialog`, `ConfirmDialog`, `Toaster`, pièces jointes, administration | **P1** | `src/lib/i18n.ht.js`, `Toaster.jsx`, `Dialog.jsx`, `ConfirmDialog.jsx`, `attachments.js`, `speech.js`, `useChat.js`, pages admin | Ajout des clés (~100 libellés admin et composants partagés), `translateNow()` dans les modules non React, `t()` dans les composants | `i18n.coverage.test.js` : clés `t()` littérales, props admin, placeholders identiques, valeurs non vides | ✅ | La couverture vérifie la présence et les placeholders, pas la qualité linguistique ; une relecture par un locuteur natif reste nécessaire |
| 6 | `/resultat` est une route orpheline : aucun point d’entrée dans l’interface, `AnalysisContext` jamais alimenté, écran toujours vide | **P2** | `src/App.jsx`, `docs/REMEDIATION.md` | Route conservée ; commentaire explicite dans `App.jsx` et documentation de la décision produit attendue | Aucun test dédié (route inchangée) | ⚠️ Conservée | Dette fonctionnelle assumée : supprimer ou rebrancher le parcours nécessite une validation produit |
| 7 | Conversations, bibliothèque et profil en attente conservés après déconnexion, sans action globale d’effacement | **P1** | `src/lib/localData.js`, `src/services/auth.js`, `src/components/shell/Sidebar.jsx`, `src/components/settings/SettingsDialog.jsx` | `purgePersonalData()` à la déconnexion ; `clearPendingProfile()` ; onglet Données avec notice, bouton « Tout effacer » et confirmation ; purge des préférences comprise dans l’effacement global | `localData.test.js` : 4 tests ; `SettingsDialog.test.jsx` : 1 test | ✅ | Effacement local uniquement ; les autres onglets ouverts ne sont pas synchronisés ; aucune suppression côté compte ni politique de conservation serveur |
| 8 | Absence d’en-têtes de sécurité HTTP sur le déploiement | **P1** | `vercel.json` | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, CSP en `Content-Security-Policy-Report-Only` | Revue de configuration ; pas de test automatisé | ✅ sur Vercel | CSP non appliquée (report-only) et sans collecteur de rapports ; à valider puis basculer en mode bloquant ; autres hébergeurs non couverts |
| 9 | Aucune intégration continue : lint, tests, build et E2E uniquement manuels | **P1** | `.github/workflows/ci.yml` | Workflow GitHub Actions : `npm ci`, lint, tests, build, Playwright, artefacts en cas d’échec ; Node 24 | Workflow non exécuté localement ; suite complète validée localement | ✅ prêt | Le premier passage sur GitHub peut nécessiter un ajustement (installation Playwright, minutes CI) |
| 10 | Réponses de l’assistant rendues en texte brut : Markdown visible ; un rendu naïf aurait introduit un risque XSS | **P2** | `src/components/chat/Markdown.jsx`, `Message.jsx` | Rendu Markdown maison sans dépendance : paragraphes, titres, listes, citations, code, gras/italique ; **aucun HTML brut interprété** ; liens filtrés par `safeExternalUrl()` et `rel="noopener noreferrer"` | `Markdown.test.jsx` : 8 tests (dont HTML brut, `javascript:` et liens relatifs) | ✅ | Sous-ensemble volontairement limité : tableaux, listes imbriquées et images non pris en charge ; le texte inconnu reste littéral |
| 11 | Contrat de streaming SSE/WebSocket non documenté | **P2** | `README-INTEGRATION.md` | Documentation du contrat proposé (`delta`, `citations`, `done`, `error`, annulation) et de son état : non implémenté | Aucun test (documentation) | ✅ documenté | Aucune réponse partielle affichée tant que le backend ne publie pas le contrat ; le frontend ne simule pas de flux |
| 12 | Surlignage de recherche décalé lorsque plusieurs espaces sont compactés (`\s+` → ` `) | **P2** | `src/lib/search.js` | Remplacement caractère par caractère (`\s` → ` `) pour préserver les offsets calculés sur le texte d’origine | `search.test.js` : 1 test ajouté (espaces et retours à la ligne avant la correspondance) | ✅ | Les séquences d’espaces restent visibles à l’écran sous forme d’espaces simples, sans décalage |
| 13 | Liens de `ResourceCard` non filtrés et `rel="noreferrer"` sans `noopener` | **P2** | `src/components/resources/ResourceCard.jsx` | `safeExternalUrl()` pour l’URL principale et secondaire ; lien remplacé par du texte si l’URL n’est pas `http(s)` ; `rel="noopener noreferrer"` | `ResourceCard.test.jsx` : 3 tests | ✅ | Une entrée invalide du catalogue devient non cliquable ; la vérification éditoriale des liens reste manuelle |
| 14 | Lien vers l’avertissement juridique ouvert dans un nouvel onglet sans `noopener` | **P2** | `src/components/auth/RegisterForm.jsx` | Ajout de `rel="noopener noreferrer"` | `AuthPage.test.jsx` : 1 test ajouté (cible, `href`, `rel`) | ✅ | Aucun identifié |
| 15 | Version de Node non déclarée ; `window.scrollTo` non simulé dans jsdom ; fuites de globals entre fichiers de test | **P2** | `package.json`, `src/test/setup.js`, `vite.config.js` | `engines.node >=22.12.0` ; stub `window.scrollTo` ; `pool: 'vmThreads'` pour isoler chaque fichier | Suite complète : 33 fichiers, 192 tests | ✅ | `engines` est indicatif hors CI ; le workflow utilise Node 24 |

Légende : ✅ corrigé et vérifié ; ⚠️ conservé volontairement avec décision produit en attente.

## 4. Détail des phases

### Phase 1 — Composer et pièces jointes (P0)

Le composant de pièce jointe utilisait `t()` sans passer par `useT()`, ce qui provoquait une erreur dès qu’une pièce jointe était affichée. Le hook a été ajouté. Les messages de refus (format, taille) et de régénération passent désormais par `translateNow()` avec des placeholders (`{name}`, `{formats}`), au lieu de concaténer des chaînes françaises. Le test de dictée et les tests de pièces jointes ont été fusionnés dans `Composer.test.jsx` ; `attachments.test.js` couvre l’acceptation, les previews, les refus et la libération des URL blob.

### Phase 2 — Configuration et simulation (P0)

`VITE_USE_MOCKS` est désormais **fail-closed** : seule la valeur exacte `true` active la simulation, et jamais dans un build de production. `assertMocksAllowed()` ajoute une seconde barrière dans `mockAnswer()` et dans chaque branche mock d’`api.js`, afin qu’un appel direct ne puisse pas produire de contenu juridique simulé en production. Le fichier `.env` a été retiré de l’index Git ; le fichier local reste utilisé pour le développement.

### Phase 3 — Internationalisation

Le dictionnaire créole a été extrait dans `src/lib/i18n.ht.js` et n’est chargé qu’à la demande. Le store externe (`useSyncExternalStore`) provoque le re-rendu des composants lorsque le chunk arrive. Les clés manquantes ont été ajoutées, notamment pour les props transmises aux composants admin (`PageHeader`, `Panel`, `ActionButton`, etc.), les dialogues, les toasts et les pièces jointes. `i18n.coverage.test.js` échoue si une clé littérale utilisée dans le code n’existe pas, si un placeholder diffère entre les deux langues ou si une traduction est vide.

### Phase 4 — Parcours `/resultat`

La route est conservée. Elle n’a aucun point d’entrée dans l’interface actuelle et son contexte n’est alimenté que par elle-même : elle affiche donc toujours « Aucune analyse en cours ». Un commentaire dans `App.jsx` et la section 5 documentent cette décision. Supprimer la route ou rebrancher le parcours nécessite un arbitrage produit.

### Phase 5 — Données personnelles et en-têtes

La déconnexion purge les conversations, la bibliothèque et le profil d’inscription en attente, tout en conservant les préférences d’affichage. L’onglet **Données** propose une notice et un bouton **Tout effacer** qui supprime en plus les préférences et les clés locales. Les en-têtes de sécurité sont ajoutés dans `vercel.json` ; la CSP est volontairement en `Report-Only` pour ne pas bloquer Supabase ou le backend avant validation.

### Phase 6 — CI, Markdown et contrat de streaming

Le workflow GitHub Actions exécute lint, tests, build puis Playwright, avec conservation du rapport en cas d’échec. Le rendu Markdown est un composant maison, sans dépendance : il ne produit que des éléments React, n’interprète jamais de HTML brut et n’accepte que les liens `http(s)`. Le contrat de streaming est documenté comme **non implémenté** dans `README-INTEGRATION.md`.

### Phase 7 — Recherche, liens et robustesse des tests

Les offsets de surlignage sont préservés lors de la normalisation des espaces. Les liens du catalogue de ressources et de l’inscription sont filtrés et protégés par `noopener noreferrer`. La version de Node est déclarée, `window.scrollTo` est simulé dans jsdom et chaque fichier de test dispose d’un contexte VM isolé.

## 5. Fichiers modifiés et ajoutés

### Fichiers modifiés

- `README.md`, `README-INTEGRATION.md`, `CLAUDE.md`, `docs/ADMIN.md` : documentation de la simulation opt-in, du contrat de streaming et des données locales.
- `.env.example` : commentaire et valeur alignés sur le comportement fail-closed.
- `package.json` : `engines.node >=22.12.0`.
- `vite.config.js` : `pool: 'vmThreads'`.
- `vercel.json` : en-têtes de sécurité.
- `src/App.jsx` : commentaire sur `/resultat`.
- `src/services/config.js`, `mocks.js`, `api.js` : simulation fail-closed et défense en profondeur.
- `src/services/auth.js` : `clearPendingProfile()`.
- `src/lib/i18n.js` : dictionnaire lazy et `translateFrom()`.
- `src/lib/i18n.test.jsx` : adaptation au chargement asynchrone.
- `src/lib/search.js`, `src/lib/search.test.js` : offsets de surlignage.
- `src/lib/speech.js`, `src/hooks/useChat.js`, `src/components/chat/attachments.js` : messages traduits.
- `src/components/chat/Composer.jsx`, `Composer.test.jsx` : hook manquant et tests fusionnés.
- `src/components/chat/Message.jsx` : rendu Markdown.
- `src/components/resources/ResourceCard.jsx` : URLs sûres et `rel`.
- `src/components/auth/RegisterForm.jsx`, `src/pages/AuthPage.test.jsx` : `rel` et test associé.
- `src/components/settings/SettingsDialog.jsx` : onglet Données et effacement global.
- `src/components/shell/Sidebar.jsx` : purge à la déconnexion.
- `src/components/ui/ConfirmDialog.jsx`, `Dialog.jsx`, `Toaster.jsx` : libellés traduits.
- `src/test/setup.js` : stub `window.scrollTo`.
- `.env` : retiré de l’index Git (fichier local conservé).

### Fichiers ajoutés

- `.github/workflows/ci.yml`
- `src/components/chat/Markdown.jsx`
- `src/components/chat/Markdown.test.jsx`
- `src/components/chat/attachments.test.js`
- `src/components/resources/ResourceCard.test.jsx`
- `src/components/settings/SettingsDialog.test.jsx`
- `src/lib/i18n.coverage.test.js`
- `src/lib/i18n.ht.js`
- `src/lib/localData.js`
- `src/lib/localData.test.js`
- `src/services/config.test.js`
- `docs/REMEDIATION.md` (ce document)

## 6. Problèmes non résolus et décisions produit

1. **`/resultat`** : route conservée mais non branchée. Décision attendue : supprimer le parcours ou le reconnecter à un véritable flux d’analyse.
2. **Stockage serveur** : les conversations et la bibliothèque restent locales. Aucune synchronisation, aucun partage entre appareils, aucune suppression côté compte.
3. **Conservation des données** : la purge locale ne traite ni les journaux serveur, ni les sauvegardes, ni les obligations de conservation. La politique de rétention doit être définie avec le backend et le juridique.
4. **CSP** : `Report-Only` sans endpoint de collecte. À valider en préproduction, puis à passer en mode bloquant.
5. **Streaming** : contrat documenté mais non implémenté ; aucune réponse partielle n’est affichée.
6. **Traductions créoles** : couverture structurelle vérifiée, qualité linguistique non validée par un locuteur natif.
7. **Test E2E ignoré** : un test desktop est volontairement ignoré sur le profil mobile (`test.skip(isMobile)`), ce n’est pas un échec.
8. **Historique Git de `.env`** : le fichier n’est plus suivi, mais les clones existants et l’historique peuvent encore le contenir. Vérifier les valeurs et faire tourner les éventuels secrets.

## 7. Actions backend (à ne pas simuler côté frontend)

Ces points ne sont pas des corrections frontend : ils nécessitent une livraison backend ou une décision d’architecture.

1. Publier `POST /api/v1/answers` avec le contrat JSON décrit dans `README-INTEGRATION.md` (statut, réponse, citations, avertissements, corpus utilisés).
2. Publier les endpoints d’analyse, de recherche, d’article et d’explication, ou maintenir explicitement les pages correspondantes en démonstration.
3. Définir et implémenter le contrat de streaming (`text/event-stream` ou WebSocket) avec annulation et reprise.
4. Stocker les conversations et la bibliothèque côté serveur, avec isolation par utilisateur (RLS), suppression et export.
5. Implémenter la suppression de compte et la politique de conservation des données, y compris les journaux.
6. Configurer CORS pour les origines de développement et de production.
7. Configurer un collecteur de rapports CSP avant de passer la politique en mode bloquant.
8. Publier l’API d’administration décrite dans `docs/ADMIN.md` ; les écritures restent refusées en mode démonstration.

## 8. Vérifications exécutées

| Commande | Résultat |
| --- | --- |
| `npx oxlint` | Aucun avertissement, aucune erreur |
| `npm test` | **33 fichiers, 192 tests réussis** |
| `npm run build` | **Réussi** ; chunk créole séparé `i18n.ht-*.js` (72,61 kB) |
| `npm run test:e2e` | **43 réussis, 1 ignoré** (desktop uniquement sur mobile), aucun backend requis |

Les tests E2E interceptent les routes avec `page.route()` et tournent avec `VITE_USE_MOCKS=false`, ce qui vérifie le vrai client API, les erreurs et les confirmations.

## 9. Recommandations de déploiement

1. **Avant fusion** : relire le working tree, exécuter `npm run lint`, `npm test`, `npm run build` et `npm run test:e2e` sur la branche finale.
2. **Variables Vercel** : `VITE_API_BASE_URL` (HTTPS), `VITE_USE_MOCKS` absente ou `false`, `VITE_AVAILABLE_JURISDICTIONS`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ADMIN_REQUIRE_MFA=true`. Ne jamais définir `VITE_USE_MOCKS=true` en production : la valeur serait ignorée, mais elle indiquerait une configuration erronée.
3. **CSP** : déployer en `Report-Only`, vérifier les violations (Supabase, backend, polices, médias), puis passer en `Content-Security-Policy` bloquante.
4. **CI** : activer le workflow sur `main` et les pull requests ; vérifier le premier passage Playwright et la durée du job.
5. **Secrets** : vérifier l’historique de `.env` ; faire tourner toute clé qui aurait été versionnée. Les clés Supabase `anon` sont publiques par conception, la clé `service_role` ne doit jamais apparaître dans le frontend.
6. **Données** : informer les utilisateurs que l’effacement est local tant que le stockage serveur n’existe pas ; ne pas promettre de suppression de compte.
7. **Produit** : statuer sur `/resultat` avant la prochaine refonte du parcours d’analyse.

## 10. Risques résiduels consolidés

| Risque | Niveau | Mitigation actuelle | Action restante |
| --- | --- | --- | --- |
| Contenu juridique simulé publié par erreur | Faible | Opt-in strict + garde production + `assertMocksAllowed()` | Revue de code sur tout nouveau service |
| Données personnelles conservées sur le poste | Moyen | Purge à la déconnexion + effacement global | Stockage serveur, suppression de compte, politique de rétention |
| CSP non appliquée | Moyen | En-têtes et CSP report-only | Valider puis activer le mode bloquant |
| Traductions créoles de qualité insuffisante | Moyen | Couverture et placeholders testés | Relecture native |
| Route `/resultat` morte | Faible | Documentée | Décision produit |
| Historique Git de `.env` | Faible à moyen | Fichier désindexé | Audit de l’historique et rotation si nécessaire |
| Premier passage CI inconnu | Faible | Workflow revu et suite locale verte | Exécuter sur GitHub |
