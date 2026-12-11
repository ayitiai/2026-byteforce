# PWA — Audit technique

10 décembre 2026, commit `5afff74`, build de production local, Chromium (profil Pixel 7). Aucun appareil réel.

Preuves : **R** reproduit · **C** lu dans le code · **V** à valider sur appareil réel.

## Bilan

La PWA est installable et prudente : réseau d'abord pour les pages, aucun appel API, aucune page de connexion ni aucun PDF en cache, mise à jour seulement sur demande. Les défauts touchent surtout l'usage au téléphone et quelques cas hors ligne.

| Sujet | État |
|---|---|
| Manifest | Valide ; icônes présentes aux tailles déclarées, dont une `maskable` |
| Service worker | Enregistré en production seulement, après le chargement ; anciens caches supprimés à l'activation |
| Mise à jour | Bandeau, bouton désactivé pendant une réponse, un seul onglet rechargé ; recherche toutes les 30 minutes au plus |
| Données privées | Requêtes avec `Authorization`, `/api`, `/auth` et `/resources` jamais stockées |
| Notifications push | Absentes : aucun besoin identifié |

## Défauts

| ID | Constat | Preuve |
|---|---|---|
| T-01 | Ouvrir `/offline.html` en ligne l'enregistre comme page d'accueil de l'application : hors ligne, l'assistant ne s'ouvre plus | R |
| T-02 | Hors ligne, `/auth/callback` et les PDF affichent l'erreur du navigateur au lieu de la page JuriPredict | R |
| T-03 | « Textes et ressources » indisponible hors ligne si jamais ouverte ; « Mes enregistrements », pourtant locaux, n'est pas préchargée | R / C |
| T-04 | La question en cours de saisie est perdue au rechargement, donc à chaque mise à jour acceptée | R |
| T-05 | Le bouton Retour d'Android quitte la page au lieu de fermer le menu ouvert | R |
| T-06 | Aucune gestion des zones système (`viewport-fit`, `safe-area`) ni du clavier (`interactive-widget`, `visualViewport`) : la saisie peut passer sous le clavier | C, V |
| T-07 | Installation proposée dans le menu de l'assistant seulement. Sur iOS : notification de 5 secondes, texte pour iPhone et Safari uniquement. Rien pour Firefox Android ni les navigateurs intégrés (Facebook, WhatsApp) | C |
| T-08 | Barre système bleu nuit (`theme-color` fixe) au-dessus d'une interface claire | C |
| T-09 | Manifest sans captures ; raccourci « Textes » qui ouvre la recherche | C |
| T-10 | Page publique (pied de page de site, plus de 1 000 px) affichée telle quelle dans l'application installée | R |
| T-11 | Retour du réseau : le bandeau disparaît sans rien annoncer | R |
| T-12 | Un lien de récupération demandé dans l'application iOS s'ouvre dans Safari, dont le stockage est séparé : l'échange PKCE peut échouer | V |
| T-13 | Plusieurs champs sous 16 px : iOS agrandit la page quand on les touche | C, V |

## Hors connexion : ce qui est possible

| Disponible | Connexion nécessaire |
|---|---|
| Ouverture de l'application, conversations et enregistrements gardés sur l'appareil, guides | Questions, recherche, connexion, PDF, explications |

## Compatibilité

Android/Chrome : testé en simulation. iOS/Safari, Samsung Internet et Firefox : non testés.
