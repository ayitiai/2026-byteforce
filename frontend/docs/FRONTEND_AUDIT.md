# Audit frontend JuriPredict AI

## État du dépôt

Le dépôt frontend est dans ce dossier; il n’y a pas d’application backend ni d’AI Engine dans le dépôt. L’interface existante est une SPA JavaScript/JSX avec React 19, Vite 8, React Router 7, Tailwind CSS 4, lucide-react et plusieurs outils déjà adoptés (Zustand, TanStack Query, Supabase Auth facultatif). Vitest, Testing Library et Playwright sont configurés.

## Architecture et fonctionnalités

Les routes et leur composition sont dans `src/App.jsx`. Les composants sont répartis entre pages, shell, chat, UI, analyse, recherche, ressources et administration. Le chat `/assistant` a son propre flux conversationnel, ses stores et le contrat `/api/v1/answers`. La page `/resultat` lit le `AnalysisContext`, avec les champs structurés décrits dans `ANALYSIS_FLOW.md`. Recherche, article et explication sont servis par `src/services/api.js`; données de simulation dans `src/services/mocks.js`.

## Écarts et risques

- Le stack réel dépasse la cible initiale React 18 / Context uniquement; migration non justifiée et à éviter.
- Le chat `/assistant` et l’analyse structurée ne partagent pas un contrat. `/api/v1/answers` fournit une réponse conversationnelle; `/api/v1/analyze` fournit qualifications et scénarios.
- Le formulaire d’analyse actuellement raccordé est le compositeur de la page d’accueil; le compositeur de `/assistant` reste dédié au chat.
- Les mocks d’articles/analyse comportent du contenu de démonstration et des références `XXX`; ils ne constituent pas une source juridique vérifiée.
- Une partie des composants et pages est déjà modifiée localement avant les changements d’intégration; voir `git status` avant toute édition ultérieure.

## Intégration cible

## Décision fonctionnelle en attente

La HomePage actuelle permet de lancer une analyse depuis son compositeur et propose des liens vers l’assistant (`/assistant`) et la bibliothèque juridique (`/ressources`). Elle ne fournit pas encore le CTA explicite « Rechercher dans le droit haïtien » vers `/base-juridique`, demandé par le brief MVP. Ce CTA reste une décision produit distincte; il n’a pas été ajouté dans le cadre de l’alignement des tests E2E.

Le frontend appelle une API publique Backend décrite dans `API_CONTRACT.md`. Le Backend conserve la responsabilité de sécurité et adapte les contrats publics au contrat interne AI `/api/v1/answers`. La documentation précise les étapes et les questions de schéma à valider; aucun service backend/AI n’est présentement créé.
