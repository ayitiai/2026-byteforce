# PWA — Performance et sécurité

## Lighthouse mobile avant modernisation

Lighthouse 12, Chromium sans écran, build local compressé, médiane de trois mesures, lancé hors du projet (aucune dépendance ajoutée).

| Page | Performance | Accessibilité | Bonnes pratiques | SEO | LCP | TBT |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 83 | 100 | 100 | 100 | 2,2 s | 553 ms |
| `/assistant` | 74 | 100 | 96 | 63 | 4,0 s | 315 ms |
| `/ressources` | 82 | 100 | 100 | 100 | 3,2 s | 213 ms |
| `/base-juridique` | 84 | 100 | 100 | 100 | 3,0 s | 310 ms |

- SEO 63 sur `/assistant` : voulu, `robots.txt` l'exclut de l'indexation.
- Bonnes pratiques 96 : erreur réseau, faute de backend dans ce test.
- Les temps dépendent de la machine ; seules les comparaisons avant/après ont un sens.

| ID | Constat | Preuve |
|---|---|---|
| P-01 | Écran vide jusqu'à l'exécution du JavaScript | R |
| P-02 | 26 Ko de données de l'annuaire dans le premier fichier, pour quatre nombres affichés à l'accueil | R |
| P-03 | Les fichiers des pages internes ne se chargent qu'après le démarrage | C |

## Sécurité et confidentialité

| Contrôle | Résultat |
|---|---|
| Cache Storage sans API, connexion ni PDF | Conforme (test automatique) |
| Jetons | Gérés par Supabase dans `localStorage`, jamais dans le cache |
| CSP | `script-src 'self'`, pas de script en ligne |
| Déconnexion | Efface conversations et enregistrements de l'appareil |
| Appareil partagé | Les données d'un autre compte sont effacées à la connexion |

Risque restant : après une mise à jour, un second onglet ouvert peut demander un fichier disparu. Un message propose alors de recharger.

## Lighthouse mobile après modernisation

Même méthode ; `/ressources` et `/base-juridique` ont été remesurées avant et après, à la suite.

| Page | Performance avant → après | LCP avant → après | TBT avant → après |
|---|---:|---:|---:|
| `/` | 82 → 85 | 2,0 → 1,8 s | 580 → 467 ms |
| `/assistant` | 71 → 70 | 4,0 → 4,1 s | 438 → 446 ms |
| `/ressources` | 74 → 80 | 2,8 → 2,7 s | 730 → 476 ms |
| `/base-juridique` | 80 → 77 | 3,0 → 3,1 s | 362 → 558 ms |

Les écarts restent dans la variation d'une série à l'autre (jusqu'à 8 points pour un même build) : pas de gain démontré. Le premier fichier passe de 308 à 282 Ko. **L'objectif de 90 n'est pas atteint.** Accessibilité : 100 partout. Bonnes pratiques et SEO : inchangés.
