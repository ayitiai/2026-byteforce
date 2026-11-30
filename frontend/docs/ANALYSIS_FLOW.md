# Parcours d’analyse

## Écrans et données

`/assistant` est l’assistant conversationnel piloté par `ChatPage.jsx`, `useChat.js` et le service de chat; il conserve les messages dans le store de conversations et appelle le contrat `/api/v1/answers`. `/resultat` est un écran d’analyse structurée. Il consomme `facts` et `result` du `AnalysisContext`.

Le résultat attendu comprend `case_summary`, `possible_qualifications[]` (avec `name`, `relevance`, `sources[]`), `scenarios[]` (`title`, `description`), `limitations[]` et `clarification_questions[]`. Les références utilisées par `QualificationCard` doivent fournir un `article_id` résolvable par la page article.

## Flux actuel

Le point d’entrée réel est le compositeur Hero de `HomePage.jsx`; le compositeur de `/assistant` reste réservé au chat conversationnel. Le contexte expose aussi `status` (`idle`, `loading`, `success`, `insufficient`, `error`). En accès direct sans `result`, `/resultat` affiche un état vide et un lien vers l’assistant.

Le formulaire d’accueil transmet la description à `analyzeCaseMock`, place les faits et le statut `loading` dans le contexte, puis navigue vers `/resultat`. Le résultat et le statut final sont ensuite inscrits dans le contexte. L’accès direct à `/resultat` sans résultat affiche un état vide avec un lien de retour.

États partagés : `idle`, `loading`, `success`, `insufficient`, `error`. Les mocks marquent les descriptions de moins de 20 caractères comme `insufficient_information`; une réponse suffisante rend des cartes de démonstration dont les références `XXX` ne sont pas authentiques.

L’ajout d’un fait depuis le résultat relance actuellement `analyzeCase` et conserve le contrat historique `/api/v1/analyze` en mode non mock. En démonstration, `VITE_USE_MOCKS=true` sélectionne le mock. Avant intégration backend, faire valider si cette réanalyse doit rester sur `/analyze` ou passer par un adaptateur dédié.
