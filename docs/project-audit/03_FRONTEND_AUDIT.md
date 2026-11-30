# Audit Frontend

## Architecture et parcours

`frontend/src/App.jsx` route accueil, connexion/inscription/callback, assistant et historique, bibliothèque, skills, base juridique, ressources/PDF, pages d'information et `/admin/*`. Pages sous `src/pages`, shell/composants sous `src/components`, services et stores dédiés.

## Fonctionnel et contrats

`services/http.js` centralise fetch/auth/erreurs; `chat.js` POST `/api/v1/answers` en JSON ou multipart; `api.js` appelle analyze/explain; corpora/search/article ont des services. Les mocks sont opt-in hors production (`services/config.js`) et gardés par `assertMocksAllowed`. La home et la page résultat importent aussi les helpers de démo. Les parcours réels AI échouent en 503.

Client envoie les pièces jointes comme multipart à `/answers`; aucun handler backend multipart n'a été confirmé. Ressources et PDF reposent en partie sur données locales et URL distantes; le lecteur fait une vérification HEAD, sans proxy contrôlé.

## Vie privée, langues, accessibilité

Les conversations sont sérialisées dans localStorage (`stores/conversations.store.js`): risque de lecture par script même origine ou profil/appareil partagé, sans preuve d'exploit XSS. Ressources FR/HT/EN présentes. Le lint trouve quatre clés dupliquées dans `src/lib/i18n.ht.js`; valeur antérieure écrasée. Pas d'audit visuel clavier, lecteur d'écran, contraste ou mobile; conformité WCAG non évaluée.

## Performance et qualité

Build Vite utilise des chunks; chunk page le plus lourd ~391 kB minifié / 112 kB gzip et chunk principal ~315 / 97 kB, sans mesure runtime. Tests Vitest: 35 fichiers, 212 tests réussis. Lint: six avertissements (deux déclarations inutilisées, quatre clés dupliquées). Playwright non exécuté.
