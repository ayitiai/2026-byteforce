# 02 — Constats UI/UX détaillés

**Statut de preuve.** *Reproduit* : observé dans le navigateur. *Code* : lu dans le code, non observé. *À vérifier* : risque plausible.

**Priorité.** P0 : avant toute ouverture au public. P1 : refonte principale. P2 : ensuite. P3 : finition.

Les chemins partent de `frontend/src/`.

## Synthèse

| | Critique | Élevée | Moyenne | Faible | Total |
|---|---:|---:|---:|---:|---:|
| LegalTech | 2 | 4 | 1 | 1 | 8 |
| UX | 0 | 6 | 6 | 2 | 14 |
| UI | 0 | 3 | 5 | 1 | 9 |
| Responsive | 0 | 0 | 4 | 2 | 6 |
| Accessibilité et langue | 0 | 0 | 4 | 5 | 9 |
| Performance | 0 | 0 | 2 | 0 | 2 |
| **Total** | **2** | **13** | **22** | **11** | **48** |

## A. Crédibilité juridique (LegalTech)

### LT-01 — Les avertissements d'une réponse sont masqués
- **Page / composant :** Assistant — `components/chat/Message.jsx`, `services/config.js:71`
- **Description :** par défaut, l'interface n'affiche ni réponse partielle, ni limites, ni contradiction, ni source « non vérifiée ».
- **Preuve (reproduit) :** une réponse simulée partielle, avec alerte « texte possiblement abrogé », limite et sources non vérifiées, s'affiche sans aucun de ces signaux. Les textes d'avertissement recherchés sont aussi absents du code chargé par le site public, ce qui indique que le masquage y est actif.
- **Impact :** l'utilisateur accorde à une réponse fragile la même confiance qu'à une réponse solide. La mention générale sous la saisie ne remplace pas une alerte précise.
- **Sévérité :** critique · **Effort :** faible · **Priorité :** P0
- **Recommandation :** faire confirmer par le propriétaire la fin du mode démonstration, puis afficher un bandeau d'état unique en tête de réponse.

### LT-02 — « Texte officiel » sans la note d'applicabilité
- **Page / composant :** Recherche et Article — `pages/ArticlePage.jsx`, `components/search/ArticleItem.jsx`
- **Description :** le service peut indiquer pourquoi un texte n'est peut-être pas le droit applicable (copie non relue, texte non en vigueur). Cette note est masquée, alors que le titre « Texte officiel » reste affiché.
- **Preuve (code) :** condition `SHOW_ANSWER_NOTICES && article.applicability_note` ; champ décrit dans `README-INTEGRATION.md:327`.
- **Impact :** un texte non authentifié peut passer pour la loi en vigueur.
- **Sévérité :** critique · **Effort :** faible · **Priorité :** P0
- **Recommandation :** toujours montrer la note ; réserver « Texte officiel » aux textes vérifiés, sinon écrire « Texte du corpus — non vérifié ».

### LT-03 — Une réponse « Standard » ne dit pas qu'elle n'a pas de source
- **Page / composant :** Assistant — `Message.jsx`, `EngineSelector.jsx`
- **Description :** le mode Standard répond sans document. Rien ne le signale, et « Pro / Standard » évoque un tarif plutôt qu'un niveau de preuve.
- **Preuve (reproduit) :** réponse Standard simulée affichée sans mention ; menu réduit aux deux noms.
- **Impact :** confusion sur la différence essentielle entre les deux modes.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P0
- **Recommandation :** mention permanente « Réponse sans source documentaire » et sous-titre dans le menu. Les noms commerciaux sont une décision du propriétaire.

### LT-04 — Le statut « Approuvée » peut être lu comme une validation juridique
- **Page / composant :** Assistant — analyse approfondie, `Message.jsx:240`
- **Preuve (reproduit) :** « Approuvée » en vert pour une analyse simulée dont la confiance est faible.
- **Impact :** une évaluation automatique semble être un avis d'expert.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P1
- **Recommandation :** « Cohérente avec les sources (contrôle automatique) », avec la confiance au même niveau.

### LT-05 — Les renvois [1], [2] ne mènent pas aux sources
- **Page / composant :** Assistant — `components/chat/Markdown.jsx`
- **Preuve (reproduit et code) :** les renvois restent du texte simple.
- **Impact :** impossible de savoir rapidement quel article appuie quelle phrase.
- **Sévérité :** élevée · **Effort :** moyen · **Priorité :** P1
- **Recommandation :** renvois cliquables ouvrant la source correspondante.

### LT-06 — Promesses plus larges que le service
- **Page / composant :** Accueil — `pages/HomePage.jsx`
- **Preuve (reproduit) :** « Le droit haïtien, comparé à la France, aux États-Unis et au Canada » alors que l'assistant répond sur deux textes haïtiens ; « limites signalées » alors qu'elles sont masquées (LT-01).
- **Impact :** déception et risque commercial.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P1
- **Recommandation :** distinguer « répond sur » et « permet de consulter ».

### LT-07 — L'extrait de loi est moins visible que le reste
- **Page / composant :** Assistant — `CitationCard.jsx`
- **Preuve (reproduit) :** extrait en 12 px gris, jusqu'à cinq badges, texte officiel placé après l'explication.
- **Impact :** le lecteur retient la synthèse plutôt que la loi.
- **Sévérité :** moyenne · **Effort :** moyen · **Priorité :** P1
- **Recommandation :** article et extrait en premier plan, métadonnées repliées.

### LT-08 — Détails techniques dans la fiche de source
- **Page / composant :** `SourcePreview.jsx`
- **Preuve (reproduit) :** ligne « Score de recherche (technique) » vide quand aucun score n'est transmis.
- **Impact :** impression d'outil interne.
- **Sévérité :** faible · **Effort :** faible · **Priorité :** P2
- **Recommandation :** retirer la ligne vide, réserver le score à l'administration.

## B. Expérience utilisateur (UX)

### UX-01 — Aucune récupération de mot de passe
- **Page / composant :** Connexion — `LoginForm.jsx`, `services/auth.js`
- **Preuve (reproduit et code) :** aucun lien à l'écran, aucune fonction dans le code.
- **Impact :** compte perdu, sans support actif (UX-07).
- **Sévérité :** élevée · **Effort :** moyen · **Priorité :** P0
- **Recommandation :** parcours demande, courriel, nouveau mot de passe. Touche l'authentification : travail à autoriser séparément.

### UX-02 — La réponse s'ouvre par la fin
- **Page / composant :** Assistant — `ChatPage.jsx:213-223`
- **Preuve (reproduit) :** réponse simulée de six paragraphes ; son début se trouve à 322 px au-dessus de l'écran en 1440×900, et à 1 497 px en 375×812. Cas testé sans affichage progressif.
- **Impact :** il faut remonter pour lire chaque réponse ; on voit les boutons avant le contenu.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P0
- **Recommandation :** positionner l'écran sur la question, en haut.

### UX-03 — Le compte obligatoire est découvert trop tard
- **Page / composant :** Accueil vers Assistant — `useAssistantAccess.js`, `SignInPrompt.jsx`
- **Preuve (reproduit) :** une question envoyée depuis l'accueil aboutit à « Connectez-vous pour poser une question ».
- **Impact :** abandon au moment où l'intérêt est le plus fort.
- **Sévérité :** élevée · **Effort :** faible (message) à élevé (essai gratuit) · **Priorité :** P1
- **Recommandation :** prévenir sous la saisie et montrer un exemple de réponse sourcée. Un essai gratuit relève d'une décision produit.

### UX-04 — Quatre noms proches pour des contenus différents
- **Page / composant :** navigation — `Layout.jsx`, `Sidebar.jsx`, `HomePage.jsx`
- **Preuve (reproduit) :** « Base juridique » (recherche d'articles), « Ressources » (annuaire et PDF), « Bibliothèque juridique » (mène à Ressources), « Bibliothèque » (éléments enregistrés). « Skills » désigne des guides.
- **Impact :** l'utilisateur ne sait pas où chercher.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P1
- **Recommandation :** « Assistant », « Recherche juridique », « Textes et ressources », « Mes enregistrements », « Guides ».

### UX-05 — L'accueil n'explique pas le produit
- **Page / composant :** `HomePage.jsx`
- **Preuve (reproduit) :** titre « Comment puis-je vous aider aujourd'hui ? », sans public visé, fonctionnement, exemple ni inscription.
- **Impact :** la valeur n'est pas comprise en cinq secondes.
- **Sévérité :** élevée · **Effort :** moyen · **Priorité :** P1
- **Recommandation :** structure proposée au rapport 06.

### UX-06 — Page Ressources trop longue
- **Page / composant :** `RessourcesPage.jsx`
- **Preuve (reproduit) :** 17 723 px à 375 px de large, soit environ 22 écrans ; deux recherches aux portées différentes ; un grand rappel d'état sur chaque document.
- **Impact :** abandon et confusion de recherche.
- **Sévérité :** moyenne · **Effort :** élevé · **Priorité :** P1
- **Recommandation :** deux vues, « Textes haïtiens » et « Annuaire par pays », et fiches compactes.

### UX-07 — Le support ne reçoit pas encore les messages
- **Page / composant :** `SupportPage.jsx`
- **Preuve (reproduit) :** la page indique que l'adresse n'est pas active, mais garde un long formulaire.
- **Impact :** effort inutile, image de service inachevé.
- **Sévérité :** moyenne · **Effort :** faible · **Priorité :** P1
- **Recommandation :** activer l'adresse ; d'ici là, masquer le formulaire.

### UX-08 — Le compte promet de retrouver des conversations locales
- **Page / composant :** Connexion — `AuthPage.jsx`, Paramètres
- **Preuve (reproduit et code) :** « Retrouvez vos conversations » à la connexion ; les paramètres indiquent qu'elles ne sont pas synchronisées.
- **Impact :** perte de confiance en changeant d'appareil ; risque de confidentialité sur un appareil partagé.
- **Sévérité :** élevée · **Effort :** faible (texte) à élevé (synchronisation) · **Priorité :** P1
- **Recommandation :** corriger le texte, puis décider de la synchronisation.

### UX-09 — Accueil et assistant font doublon
- **Preuve (reproduit) :** mêmes quatre suggestions, même saisie, badge identique ; « Assistant IA » et « Poser une question » mènent au même endroit.
- **Impact :** impression de répétition.
- **Sévérité :** moyenne · **Effort :** faible · **Priorité :** P2
- **Recommandation :** l'accueil explique, l'assistant travaille.

### UX-10 — Pas de page de compte
- **Preuve (code) :** aucune modification du profil fourni à l'inscription, ni suppression de compte, dans le frontend.
- **Impact :** données saisies mais non modifiables ; attente forte pour un SaaS.
- **Sévérité :** moyenne · **Effort :** élevé · **Priorité :** P2
- **Recommandation :** page « Mon compte » : profil, sécurité, données.

### UX-11 — Messages d'erreur techniques
- **Preuve (reproduit) :** « Vérifiez la connexion et la configuration de l'API » ; « L'API de recherche prend en charge les corpus… ».
- **Impact :** incompréhensible pour un citoyen.
- **Sévérité :** moyenne · **Effort :** faible · **Priorité :** P2
- **Recommandation :** « Le service est momentanément indisponible. Réessayez. »

### UX-12 — Inscription lourde
- **Preuve (reproduit) :** profil demandé avant les identifiants ; 2 067 px de haut pour un organisme public à 375 px.
- **Impact :** abandon probable.
- **Sévérité :** moyenne · **Effort :** moyen · **Priorité :** P2
- **Recommandation :** identifiants d'abord, profil ensuite. Préciser la vérification des organismes.

### UX-13 — GitHub à la connexion, pas à l'inscription
- **Preuve (code) :** absent de `RegisterForm.jsx`.
- **Impact :** incohérence mineure ; option peu utile au public juridique.
- **Sévérité :** faible · **Effort :** faible · **Priorité :** P3
- **Recommandation :** aligner les deux écrans.

### UX-14 — Neuf commandes sans texte sous chaque réponse
- **Preuve (reproduit) :** neuf icônes et l'heure, sur deux lignes en mobile.
- **Impact :** actions utiles difficiles à repérer.
- **Sévérité :** faible · **Effort :** faible · **Priorité :** P2
- **Recommandation :** garder « Copier », « Enregistrer », « Signaler une erreur » ; le reste dans un menu.

## C. Interface visuelle (UI)

### UI-01 — Textes invisibles
- **Page / composant :** À propos (`AboutPage.jsx`), filtres de Ressources (`ResourceFilters.jsx:25`)
- **Preuve (reproduit) :** contraste 1:1, bleu nuit sur bleu nuit. Touche « Nos principes » et les libellés Domaine juridique, Type de ressource, Langue, Public concerné.
- **Impact :** contenu perdu ; défaut visible par un client.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P0
- **Recommandation :** couleurs de texte sémantiques.

### UI-02 — Liens illisibles en thème sombre
- **Composant :** `styles/tokens.css`, jeton `--jp-primary`
- **Preuve (reproduit) :** #2457E6 sur #122541, contraste 2,62:1 (minimum 4,5:1). Touche « Détails de la source ».
- **Impact :** l'accès aux sources disparaît.
- **Sévérité :** élevée · **Effort :** faible · **Priorité :** P1
- **Recommandation :** jeton de lien plus clair, distinct du fond des boutons.

### UI-03 — Plusieurs univers visuels
- **Preuve (reproduit) :** site public sombre, connexion et application claires ; Ressources repasse au site sombre depuis la barre latérale ; l'administration a un thème sombre propre (code).
- **Impact :** sensation de changer de produit.
- **Sévérité :** élevée · **Effort :** élevé · **Priorité :** P1
- **Recommandation :** base claire commune ; bleu nuit réservé à l'en-tête et au pied de page.

### UI-04 — Codes visuels « IA »
- **Preuve (reproduit) :** étincelles sur l'accueil, l'assistant, Ressources et les paramètres ; dégradés radiaux ; bouton turquoise à halo ; cartes qui se soulèvent (10 occurrences). La marque « AI » n'est pas un défaut en soi.
- **Impact :** aspect générique, peu d'autorité documentaire.
- **Sévérité :** moyenne · **Effort :** moyen · **Priorité :** P1
- **Recommandation :** bordures fines, aplats, typographie, références juridiques.

### UI-05 — Rayons et ombres non normalisés
- **Preuve (code) :** 298 usages de coins arrondis sur au moins neuf valeurs ; 22 ombres écrites à la main ; 18 couleurs et 190 gris hors jetons.
- **Impact :** incohérence et refonte plus coûteuse.
- **Sévérité :** moyenne · **Effort :** moyen · **Priorité :** P2
- **Recommandation :** trois rayons, deux ombres.

### UI-06 — Cartes dans des cartes
- **Preuve (reproduit) :** blocs d'accueil arrondis contenant d'autres blocs arrondis, sur un fond presque identique.
- **Impact :** hiérarchie faible.
- **Sévérité :** moyenne · **Effort :** moyen · **Priorité :** P2
- **Recommandation :** sections ouvertes, cartes réservées aux objets cliquables.

### UI-07 — Deux couleurs d'action principale
- **Preuve (reproduit) :** turquoise et bleu se disputent l'action principale sur l'accueil.
- **Impact :** priorité brouillée.
- **Sévérité :** moyenne · **Effort :** faible · **Priorité :** P2
- **Recommandation :** bleu pour agir, turquoise en accent.

### UI-08 — Image de projet étudiant
- **Page :** À propos
- **Preuve (reproduit) :** logo ByteForce plus grand que JuriPredict ; « prototype » et « Projet de hackathon ».
- **Impact :** honnête, mais peu commercial.
- **Sévérité :** moyenne · **Effort :** faible · **Priorité :** P2
- **Recommandation :** JuriPredict en tête, équipe en bas. Ne retirer « prototype » que lorsque ce ne sera plus vrai.

### UI-09 — Défauts d'alignement
- **Preuve (reproduit) :** drapeaux centrés au-dessus de textes à gauche ; bouton vocal carré là où le code demande un cercle.
- **Impact :** manque de finition.
- **Sévérité :** faible · **Effort :** faible · **Priorité :** P3
- **Recommandation :** corriger pendant la phase F.

## D. Responsive

Détail par résolution au rapport 04.

| ID | Page / composant | Constat et preuve | Impact | Sévérité | Recommandation | Effort | Priorité |
|---|---|---|---|---|---|---|---|
| RE-01 | Ressources, 768 px — `LegalDocumentLibrary.jsx` | Reproduit : « Tous les statuts » déborde de son cadre (bord à 745 px) | Finition visible sur tablette | Moyenne | Filtres sur deux lignes sous 900 px | Faible | P1 |
| RE-02 | En-tête public, 768 px — `Layout.jsx` | Reproduit : en-tête sur deux rangées, 128 px | Perte d'espace | Moyenne | Menu mobile jusqu'à 900 px | Faible | P2 |
| RE-03 | Assistant, 320×568 — `ChatPage.jsx`, `Composer.jsx` | Reproduit : saisie de 190 px et en-tête de 56 px ; 57 % de l'écran reste pour lire | Lecture difficile | Moyenne | Saisie compacte, mention sur une ligne | Moyen | P1 |
| RE-04 | Citations, mobile — `CitationCard.jsx` | Reproduit : retraits cumulés, colonne d'environ 160 px à 375 px | Extraits très longs | Moyenne | Carte pleine largeur | Faible | P1 |
| RE-05 | Infobulle tactile — `Tooltip.jsx` | À vérifier sur appareil : infobulle restée affichée sur des boutons en émulation | Commande masquée | Faible | Pas d'infobulle au toucher | Faible | P2 |
| RE-06 | Administration, 320 px | Reproduit : 8 px de débordement pendant le chargement, absent ensuite | Léger saut | Faible | Contraindre les blocs de chargement | Faible | P3 |

## E. Accessibilité et langue

| ID | Page / composant | Constat et preuve | Impact | Sévérité | Recommandation | Effort | Priorité |
|---|---|---|---|---|---|---|---|
| A-01 | Connexion, Ressources, Avertissement, À propos | Reproduit : contrastes de 2,63, 3,23, 2,99 et 4,43 (minimum 4,5) | Lecture difficile | Moyenne | Gris conformes par jeton | Faible | P1 |
| A-02 | Ressources | Reproduit : la moitié des caractères en 12 px ou moins (7 420 sur 14 864) | Fatigue, surtout mobile | Moyenne | 14 px minimum pour l'information utile | Moyen | P2 |
| A-03 | Liens de source — `CitationCard.jsx` | Reproduit : « Détails de la source » haut de 16 px à 375 px. Conformité 2.5.8 à vérifier selon l'espacement | Erreurs de toucher | Moyenne | 24 px minimum, 44 px visés | Faible | P1 |
| A-04 | Titres | Reproduit : deux H1 sur `/resultat`, H1 puis H2 identiques sur `/base-juridique`, H1 puis H3 à l'inscription | Navigation vocale confuse | Faible | Un H1, niveaux continus | Faible | P2 |
| A-05 | Titres d'onglet | Reproduit : titre générique sur l'assistant, les articles, les documents et l'administration | Onglets indistincts | Faible | Titre propre à chaque page | Faible | P2 |
| A-06 | Animations | À vérifier : des transitions persistent avec « mouvement réduit » | Gêne possible | Faible | Supprimer les déplacements | Faible | P3 |
| LO-01 | Ressources, Document, Base juridique | Reproduit en créole : titres, filtres, boutons et messages en français. Le contrôle (99,36 %) ne voit que les textes déjà préparés | Parcours mixte | Moyenne | Traduire l'interface ; garder les titres officiels en français | Moyen | P1 |
| LO-02 | Suggestions | Reproduit : questions proposées en français en mode créole | Incohérence | Faible | Suggestions créoles | Faible | P2 |
| LO-03 | Navigation | Reproduit / code : « Skills », « Control Center » en anglais | Incohérence | Faible | Termes français | Faible | P2 |

L'anglais n'est pas une langue d'interface. Le proposer à la diaspora est une décision produit, pas un défaut.

## F. Performance perçue

| ID | Page | Constat et preuve | Impact | Sévérité | Recommandation | Effort | Priorité |
|---|---|---|---|---|---|---|---|
| PE-01 | Site public | Reproduit, une mesure par page (téléphone simulé, 1,6 Mbit/s) : contenu principal visible entre 3,0 et 3,5 s (cible 2,5 s) | Attente ressentie | Moyenne | Réduire le code initial et vérifier les polices | Moyen | P2 |
| PE-02 | `/assistant` public | À vérifier : décalage de mise en page de 0,127 (cible 0,1), mais 0,019 en local | Saut d'affichage | Moyenne | Réserver l'espace du bloc de connexion | Faible | P2 |

Aucune erreur de console sur les pages parcourues, hors pannes réseau provoquées.

## G. Évaluation des cinq parcours

| Parcours | Points forts | Ruptures | Note /10 |
|---|---|---|---:|
| Découverte | Saisie immédiate, corpus annoncé | UX-03, UX-05, LT-06 | 5 |
| Authentification | Google, erreurs claires, retour à la question | UX-01, UX-12 | 5 |
| Recherche juridique | Accès public, texte distingué | UX-04, UX-06, LT-02 | 5 |
| Assistant | Arrêt, reprise, sources | LT-01, UX-02, LT-05 | 5 |
| Gestion du compte | Export, effacement local | UX-08, UX-10 | 4 |

## H. Micro-interactions

| État | Évaluation |
|---|---|
| Survol | Présent ; les déplacements de cartes sont décoratifs |
| Focus | Visible dans la séquence testée ; à revoir sur la saisie de l'accueil |
| Désactivé | Présent |
| Chargement | Présent, avec durée pour l'assistant |
| Squelette | Surtout en administration ; texte simple en recherche |
| Succès | Notifications présentes |
| Erreur | Présente avec « Réessayer », vocabulaire technique (UX-11) |
| Vide | Présent et utile |
| Confirmation | Présente pour les suppressions globales ; absente pour retirer un élément enregistré |
