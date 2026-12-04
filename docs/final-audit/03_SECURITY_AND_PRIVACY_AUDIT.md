# 03 — Audit de sécurité et de confidentialité

Date : 3 décembre 2026.

**Méthode :**
- relecture du code ;
- `npm audit --omit=dev` sur le backend et le frontend ;
- sondes locales sans jeton ;
- script `demo/check-demo.sh`.

Aucun test destructif et aucun test distant n'a été mené. Aucun secret n'a été affiché.

**Limites :**
- les règles RLS et les droits du projet Supabase distant n'ont **pas** été revérifiés (aucun accès en lecture pendant cet audit) ;
- `pip-audit` n'est pas installé : les dépendances Python n'ont pas été auditées.

## 1. Tableau des constats (par priorité)

| # | Constat | Sévérité | Preuve | Impact | Mesure recommandée |
|---|---|---|---|---|---|
| S1 | **Services d'un autre projet exposés sur toutes les interfaces** de la machine de démo : `freellm` (0.0.0.0:8080), Supabase local `wilair-portfolio` (0.0.0.0:54321/54322/54324) | **Moyenne** | `docker ps` | Pendant le jury, sur un Wi-Fi partagé, ces services sont joignables par d'autres machines. Ils n'ont aucun lien avec JuriPredict. | Les arrêter avant la démo (`docker stop …`). Aucun changement de code. |
| S2 | **Le cache de réponses est partagé entre utilisateurs.** Une question identique posée par un autre compte reçoit la même réponse, avec l'avertissement « déjà générée il y a N min ». | **Faible** | `answer.py` `_cache_key` (aucun identifiant d'utilisateur) | La réponse ne dépend que de la question et du corpus public : elle ne contient pas de données personnelles. Mais l'avertissement révèle qu'*un autre* utilisateur a posé exactement la même question récemment. | Accepté pour la démo. P2 : retirer la durée de l'avertissement ou utiliser un cache propre à chaque utilisateur. |
| S3 | **Avis critique `cross-spawn` 7.0.6** (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh) | **Faible en pratique** | `npm audit --omit=dev` ; chaîne `argon2 → cross-env → cross-spawn` | Seulement lors de l'installation ou de la compilation sous Windows. Aucune entrée utilisateur n'atteint ce code à l'exécution. | P1 : `npm audit fix` dans `backend/`, puis lancer les tests. |
| S4 | **Données envoyées à OpenAI** : question et réponse validée pour la traduction, audio de la question en français et texte de la réponse pour la voix | **Information / confidentialité** | `translation.py`, `openai-speech.client.ts` | `store: false` ne vaut pas conservation nulle : OpenAI peut garder les données de l'API pour la surveillance des abus, sauf accord de conservation nulle (ZDR), non vérifié. L'audio peut contenir des données personnelles prononcées par l'utilisateur. | Mention déjà présente dans le panneau vocal (« service vocal externe »). P1 : la compléter dans la page de confidentialité. Ne pas annoncer « aucune conservation ». |
| S5 | **Données envoyées à Lambbi** : texte des réponses en créole et audio des questions en créole | **Information / confidentialité** | `lambbi.client.ts` | La politique de conservation de Lambbi n'a pas été vérifiée. Les options `correct` et `translate`, qui feraient appel à un tiers, ne sont jamais demandées. | Comme S4. |
| S6 | **Contenu des documents joints transmis au modèle local** | **Faible** | `DOCUMENT_RULES` dans `answer.py` | Une consigne cachée dans le document (injection de prompt) peut orienter l'explication. En revanche, elle ne peut ni créer une citation (le document n'est jamais une source [S#]), ni contourner le filtrage. Tout reste local : le document n'est pas envoyé à OpenAI. | Masquer la fonction pour le jury (voir le rapport 06), ce qui réduit aussi ce risque. |
| S7 | **Aucune route de santé publique** ; `check-demo.sh` utilise `/corpora` | Information | `/api/v1/health` → 404 | Aucun impact de sécurité. | P2. |
| S8 | **Projet Supabase distant non revérifié** pendant cet audit (RLS, droits résiduels, compte admin) | Information | Accès en lecture absent | Les migrations de révocation ont été appliquées plus tôt (historique). L'ajout de la liste `permissions` au compte admin dépend d'une action SQL du responsable, non confirmée. | Le responsable vérifie dans le tableau de bord Supabase avant la démo admin. |

**Aucun constat critique ni élevé n'a été identifié dans le code de JuriPredict.**

## 2. Contrôles vérifiés (positifs)

| Contrôle | Constat | Statut |
|---|---|---|
| Validation du jeton | `getUser` + `getClaims` : signature et expiration vérifiées, `sub` identique exigé ; `aal` lu dans des claims vérifiés | VÉRIFIÉ (code et tests) |
| Rôles et permissions | Lus dans `app_metadata` uniquement ; liste explicite de permissions ; MFA (`aal2`) exigée pour l'admin | VÉRIFIÉ (code et tests) |
| Routes sans connexion | `answers`, `answers/stream`, `voice/*`, `documents/analyze` → **401** | VÉRIFIÉ (sondes et `check-demo.sh`). Seul le refus est vérifié : le fonctionnement une fois connecté reste à tester dans le navigateur. |
| Exposition réseau | Ports 3000, 8000, 11434 et 55433 limités à la boucle locale | VÉRIFIÉ (`check-demo.sh`, `netstat`) |
| Moteur IA privé | Jeton de service comparé en temps constant (`hmac.compare_digest`) ; liste blanche d'hôtes et de ports côté NestJS | VÉRIFIÉ |
| Clés des fournisseurs | `LAMBBI_API_KEY` et `OPENAI_API_KEY` côté serveur uniquement, jamais dans une variable `VITE_*` ; envoyées seulement dans l'en-tête `Authorization` ; jamais écrites dans les journaux (tests) | VÉRIFIÉ (code et tests) |
| TLS des fournisseurs | Lambbi : `https` obligatoire (refus au démarrage sinon) ; OpenAI : URL `https` codée en dur ; `redirect: 'error'` | VÉRIFIÉ |
| CORS | Liste blanche (`http://localhost:5174`), sans identifiants | VÉRIFIÉ |
| Limitation de débit | Globale (100/min) + par route (voix 10 à 30/min, documents 6/min, transcription 20/min) | VÉRIFIÉ |
| Taille des requêtes | Audio : 10 Mo côté NestJS, 4,5 Mo pour Lambbi, 25 Mo pour OpenAI. Documents : 10 Mo et 1 fichier ; PDF limité en pages ; XML DOCX limité en taille ; extension vérifiée. | VÉRIFIÉ |
| Isolement des documents | Traités en mémoire, jamais stockés, mis en cache ou journalisés | VÉRIFIÉ (code) |
| Journaux | Le moteur consigne statut, durées et nombre de citations, **pas le texte des questions** ; NestJS ne consigne pas les questions | VÉRIFIÉ (journal réel et recherche dans le code) |
| Fuite d'erreurs | Filtre global : « Internal server error » pour les erreurs 500 ; détails uniquement pour les 4xx | VÉRIFIÉ (code) |
| Injection par les documents du corpus | Corpus de confiance (sources vérifiées par SHA-256) ; marqueurs [S#] validés | VÉRIFIÉ (code) |
| Dépendances du frontend | `npm audit --omit=dev` : **0** vulnérabilité | VÉRIFIÉ |

## 3. Données transmises aux services externes

| Service | Clé dans le navigateur ? | Données transmises | Conservation | Paramètres de confidentialité |
|---|---|---|---|---|
| Supabase Auth | Clé publique (anon) uniquement, usage prévu | Courriel, mot de passe, facteur TOTP | Selon le projet Supabase | — |
| OpenAI, traduction | Non | Question en créole ; réponse française validée. Ni identité, ni document, ni passage du corpus. | Non vérifiée ; `store: false` ≠ conservation nulle | `store: false`, schéma JSON strict |
| OpenAI, voix française | Non | Audio de la question (conversation vocale uniquement) ; texte de la réponse | Non vérifiée | Aucune option de stockage |
| Lambbi | Non | Texte de la réponse en créole ; audio de la question en créole | Non vérifiée | Jamais `correct` ni `translate` |

**État des comptes au 3 décembre 2026 :**
- OpenAI : **sans crédit** (`429 credit_balance_exhausted`, vérifié ce jour) ;
- Lambbi : environ 2 min 50 s de crédit gratuit (historique).

## 4. Conclusion

- **Aucune régression de sécurité critique.**
- **Avant le jury :**
  - arrêter les conteneurs sans rapport avec JuriPredict (S1) ;
  - ne pas présenter les fournisseurs externes comme « sans conservation » (S4 et S5).
- **Après le jury :**
  - `npm audit fix` dans le backend (S3) ;
  - avertissement du cache sans durée (S2) ;
  - `pip-audit` sur le moteur IA ;
  - revérification du projet Supabase distant.
