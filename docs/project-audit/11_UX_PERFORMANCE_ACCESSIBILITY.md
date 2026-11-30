# UX, performance et accessibilité

Assistant, historique, ressources, bibliothèque, PDF, recherche, auth et Control Center existent dans le routage; plusieurs parcours emploient données locales ou mock. Les réponses réelles AI échouent en 503. L'interface doit différencier démo et service indisponible.

FR/HT/EN présentes; lint trouve quatre clés HT en double. Aucun audit visuel mobile, clavier, lecteur d'écran, contraste ou PDF n'a été effectué: pas de revendication WCAG. Traduction juridique à faire relire.

Build découpe les pages; chunk page le plus lourd ~391 kB minifié (~112 kB gzip), chunk principal ~315 kB (~97 kB gzip), sans benchmark réseau/CPU. Lecteur contrôle une URL externe via HEAD mais disponibilité/CORS non vérifiés. Tester accessibilité sur navigateur représentatif, corriger clés, mesurer rendu/PDF et rendre les limites clairement visibles.
