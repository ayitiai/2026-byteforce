# PWA — Feuille de route

| Lot | ID | Priorité | Correction | Fichiers principaux | Effort | Critère d'acceptation |
|---|---|---|---|---|---|---|
| A | T-01 | P1 | Ne garder que la page de l'application comme secours | `sw.js` | Faible | L'assistant s'ouvre hors ligne après un passage par `/offline.html` |
| A | T-04 | P1 | Conserver le brouillon, hors conversations éphémères | `ChatPage` | Faible | Brouillon retrouvé après rechargement, effacé à l'envoi et à la déconnexion |
| A | T-05 | P1 | Retour Android ferme menu et fenêtres | `Dialog`, `AppShell`, `Menu` | Moyen | Le menu se ferme, la page reste |
| A | T-06 | P1 | Zones système et clavier | `index.html`, `index.css`, `AppShell` | Moyen | Saisie visible à hauteur réduite ; marges `safe-area` |
| A | U-09 | P2 | « au Canada », « aux États-Unis » | Ressources | Faible | Texte correct |
| B | U-01, U-02, T-10 | P1 | Barre inférieure ; pages publiques adaptées une fois installées | `MobileNav`, `Layout`, `AppShell` | Moyen | Un geste entre sections ; absente en conversation |
| B | U-03 | P2 | Liens d'information dans le menu | `Sidebar` | Faible | Trois pages accessibles |
| C | U-05, U-06 | P1 | Envoi hors ligne bloqué, réponse annoncée | `ChatPage`, `Welcome` | Faible | Question gardée ; une seule annonce |
| D | U-04 | P2 | Conversations récentes | `Welcome` | Faible | Deux au plus, sur téléphone |
| A | T-13 | P2 | Champs à 16 px sur écran tactile | `index.css` | Faible | Pas d'agrandissement sur iOS |
| D | U-08 | P2 | Cinq fiches au lieu de dix sur téléphone | Ressources | Faible | Page initiale nettement plus courte |
| E | T-02, T-03 | P1 | Repli hors ligne et pages utiles préchargées | `sw.js`, `vite.config.js` | Faible | Aucune erreur du navigateur |
| E | T-07 | P2 | Aide à l'installation par appareil | `pwa.js`, `InstallDialog` | Moyen | Absente une fois installée |
| E | T-08, T-09 | P2 | Couleur système, manifest | `App`, manifest | Faible | Suit le thème |
| E | T-11, U-07 | P2 | Bandeau court, retour annoncé | `AppStatusBanner` | Faible | Deux lignes au plus |
| E | T-12 | P2 | Conseil dans le message de récupération | `ForgotPasswordForm` | Faible | Visible dans l'application installée seulement |
| F | P-01 à P-03 | P2 | Écran de démarrage, fichier initial allégé, préchargement | `index.html`, `App` | Faible | Lighthouse avant/après |

Aucun P0.

## Dépendances externes

- Mon compte (U-10) et anglais (U-11) : décision produit, backend ou traduction.
- T-12 : correction complète par un lien universel ou un code par e-mail, donc réglage Supabase.
- Essais sur iPhone et Android réels avant mise en ligne.
