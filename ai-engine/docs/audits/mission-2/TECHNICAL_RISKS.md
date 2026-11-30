# Registre des risques techniques

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Audit Mission 2 du 26 novembre 2026, remplacé par le diagnostic technique du 30 novembre 2026. Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](../../audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

Probabilité et impact sont appréciations qualitatives d’audit, pas mesures statistiques.

| Risque | Niveau | Indice | Mitigation et gate |
|---|---|---|---|
| Citation erronée/inventée ou mauvaise version | Critique | LLM futur; validation actuelle NestJS surtout top-level | IDs uniquement depuis contexte; vérifier en DB statut/date/juridiction et tester IDs hors contexte |
| Corpus légal courant incomplet/statut incorrect | Critique | Préparation indique sources manquantes et statuts à revoir | Gate juriste par acte/version/date avant activation |
| Évaluation non représentative | Élevé | 15 candidats, 0 gold validé selon protocole | Gold juridique et locuteurs natifs, split gelé avant tuning |
| Qualité kreyòl inconnue | Élevé | Pas de modèle ASR/TTS/RAG validé dans moteur | tests natifs HT, confiance, code-switching; capabilité désactivée tant que non validée |
| Prompt injection dans source récupérée | Critique | Documents sont explicitement données non fiables | isoler instruction/donnée, pas de tools inutiles, corpus malveillant dans eval |
| Accès indu à dossier/pièce utilisateur | Critique | Pas de contrat AI privé pour documents; frontend a upload | ownership côté NestJS avant transmission, ID autorisé, tests cross-owner |
| Fuite token S2S ou SSRF/DNS | Critique | Bearer partagé; allowlist app sans DNS pinning | secret manager/rotation, TLS, firewall/egress/DNS réseau, redirect rejection |
| Contrat cassé entre TS/Python/UI | Élevé | réponse Pydantic absente, interfaces TS permissives; multipart/voice divergent | fixtures schema croisées, versions, mapping distinct et E2E |
| Embedding dimension/revision mélangées | Élevé | aucun modèle/dimension choisi | stocker revision/dimension, rejet incompatibilité, index shadow/versionné |
| Migration pgvector coûteuse ou non prise en charge | Élevé | extension absente et aucun DB test | valider Supabase/droits sur instance isolée; migration additive et rollback |
| Mauvaise extraction OCR/article | Critique | scans sans couche texte; docs signalent erreurs OCR d’essai | revue par page/article avec original; aucun OCR non relu dans corpus courant |
| Latence/coût dépasse budget | Élevé | aucun profil trafic/provider/hardware mesuré | benchmark p50/p95, coût/réponse utile, quotas, limites concurrency |
| PII envoyée à provider ou log | Élevé | narration juridique sensible | minimiser/redacter, policy données/DPA, logs sans payload et retention limitée |
| Voix annoncée sans provider actif | Élevé | UI existe, routes moteur absentes | capacités dynamiques et `audio.available=false` par défaut |
| Licence de modèles/corpus incompatible | Élevé | model cards non vérifiées dans cette mission | revue licence/code/datasets avant download et déploiement |
| Artefact de préparation pris pour données approuvées | Critique | fichiers JSON manifests/attestations présents mais pas DB/index courant | distinguer artifact, reviewed, indexed, eligible; invariants et audit trail |

Risque juridique source et citation, gold d’évaluation, injection et ownership sont gates de toute réponse publique. Les risques pgvector bloquent l’index dense, pas nécessairement le FTS existant. Les risques voice HT bloquent toute prétention de disponibilité kreyòl vocale.
