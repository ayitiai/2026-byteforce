# 07 — Score d'achèvement et préparation au hackathon

Date : 3 décembre 2026.

**Méthode.** Chaque domaine reçoit un niveau de preuve de 0 à 4 :

| Niveau | Signification |
|---|---|
| 0 | Absent ou inutilisable |
| 1 | Implémenté, mais en grande partie non vérifié |
| 2 | Partiellement testé, avec des limites importantes |
| 3 | Testé et opérationnel, avec des limites connues |
| 4 | Vérifié de façon reproductible selon des critères d'acceptation |

Le score d'un domaine vaut : **poids × niveau / 4**.

Le score actuel n'inclut **aucune** amélioration hypothétique.

## 1. Score actuel vérifié

| Domaine | Poids | Niveau | Score | Preuves | Manques | Correction la plus rentable |
|---|---:|---:|---:|---|---|---|
| Architecture et intégration | 15 | 3 | **11,3** | Séparation nette des trois services ; tout écoute sur la boucle locale ; contrats cohérents ; 15/15 réponses du moteur sans erreur | Chaîne navigateur → NestJS → moteur non testée connecté ; pas de route de santé NestJS ; 2 fonctions sur des branches non fusionnées | Test connecté par le responsable (P0-0) |
| Fonctions principales du produit | 15 | 2 | **7,5** | Question, réponse, citations, abstention et cache vérifiés via le moteur | Aucun parcours navigateur vérifié ; analyse de documents fausse ; pas de contexte conversationnel | P0-0, P0-1 |
| IA, RAG et fiabilité juridique | 20 | 2 | **10,0** | Article attendu 7/12 (français 4/5) ; précision 41 % (français 67 %) ; abstention 2/2 ; avertissements 15/15 ; aucune source inventée | Créole 2/5 et traduction locale incohérente ; affirmations fausses (élection par l'Assemblée, « 10 ans de résidence ») ; 15 % des fragments pénaux sans numéro d'article | P0-3 (créole honnête) ; questions de démo éprouvées |
| Performance | 15 | 2 | **7,5** | Mesurée : français 64 s (médiane), créole 113 s (max 224 s), premier jeton 42 s, cache 0,01 s, 0 échec sur 15 | Latence élevée sur CPU, sans GPU | P0-3 (−24 à −151 s en créole) ; préchauffer le cache avant le jury |
| Sécurité et confidentialité | 15 | 3 | **11,3** | Validation du JWT, RBAC et MFA, jeton interne, boucle locale, clés côté serveur, limites de débit, 0 vulnérabilité frontend | Conteneurs étrangers exposés sur 0.0.0.0 ; avis `cross-spawn` (outillage) ; Supabase distant non revérifié ; conservation des données chez les fournisseurs non vérifiée | Arrêter les conteneurs étrangers (P0-5) |
| UX, accessibilité, langues | 10 | 2 | **5,0** | Interface en français et en créole, avertissements visibles, étapes du streaming, disclaimer | Réponses mélangeant français et créole ; réglages « style » et « public » sans effet ; parcours visuel non testé | P0-3, P1-3 |
| Tests, stabilité, préparation de la démo | 10 | 3 | **7,5** | Moteur IA 142 tests OK (4 ignorés) ; backend 266/266 ; frontend 262/264 ; `check-demo.sh` OK | 2 tests frontend en échec (AuthPage, déjà présents sur `main`) ; processus orphelins au redémarrage | P0-6 (`stop-demo.sh`, fait) |
| **TOTAL** | **100** | | **60 / 100** | | | |

## 2. Score potentiel après les correctifs P0

| Domaine | Niveau actuel → après P0 | Condition |
|---|---|---|
| Fonctions principales | 2 → 3 | Test connecté du responsable réussi (P0-0) ; analyse de documents masquée (P0-1, fait) |
| UX et langues | 2 → 3 | Créole honnête (P0-3, fait) ; réglages sans effet masqués (P1-3) |
| Tests et démo | 3 → 3 | Arrêt et redémarrage fiables (P0-6, fait) |
| Les autres domaines | Inchangés | — |

**Score potentiel après P0 : ≈ 66 / 100.**

Avec du crédit OpenAI et une traduction créole vérifiée, le domaine IA pourrait passer au niveau 3, soit environ **71 / 100**. Cette hypothèse n'est pas vérifiée.

**Historique.** Le score de l'audit global du 3 décembre au matin était de 57/100, avec une autre grille. La comparaison n'est donc qu'indicative.

## 3. Verdicts

### Préparation au hackathon : **READY_WITH_LIMITATIONS**

Ce verdict tient à **une condition** : le responsable doit réussir le parcours connecté de la liste de contrôle (rapport 08, P0-0) avant le jury.

Aucun échec P0 critique n'a été constaté. Mais la chaîne connectée dans le navigateur reste **NOT_TESTED** : si ce test échoue, le verdict devient **NOT_READY**.

Limites à assumer devant le jury :
- environ 1 min par question nouvelle ;
- le créole répond en français sans crédit OpenAI ;
- aucun texte validé juridiquement ;
- Code pénal 2020 non en vigueur ;
- Constitution sans la révision de 2011.

### Préparation à la production : **NOT_READY**

Raisons :
- corpus non validé par un juriste ;
- textes non à jour (révision de 2011 absente, Code pénal non en vigueur) ;
- latence sur CPU incompatible avec un service ;
- aucune persistance serveur des conversations ;
- fournisseurs externes sans accord de conservation vérifié ;
- pas d'observabilité ;
- aucun test de charge ni d'intrusion.
