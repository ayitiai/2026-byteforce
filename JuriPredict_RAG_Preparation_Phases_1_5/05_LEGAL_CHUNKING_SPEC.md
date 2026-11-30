# 05 — Spécification du legal chunking

**Version :** 1.0 · **Statut :** spécification, aucune indexation réalisée

## 1. Principe

Le chunking doit préserver la structure et l'identité normative. Un texte légal n'est pas un article de blog : les limites d'article, les alinéas, les listes, les renvois, les dispositions transitoires et les versions ne doivent pas être fusionnés sans contrôle.

## 2. Hiérarchie cible

`Gazette issue / publication` → `Acte` → `Livre` → `Partie` → `Titre` → `Chapitre` → `Section` → `Article` → `Alinéa` → `Paragraphe / item numéroté`.

Tous les niveaux ne sont pas présents dans tous les actes. Conserver les niveaux réellement visibles, sans en inventer.

## 3. Types de chunks

| Type | Rôle | Récupération |
|---|---|---|
| `issue_parent` | Numéro du Moniteur qui peut contenir plusieurs actes | Découverte et provenance |
| `act_parent` | Texte de l'acte complet | Contexte et version |
| `article_parent` | Article complet, numéro et contenu | Unité primaire de recherche |
| `paragraph_child` | Alinéa ou item autonome d'un article long | Recherche fine ; toujours rattaché à l'article parent |
| `section_context` | Titre/chapitre/section et contexte normatif | Enrichissement du contexte |
| `annex_document` | Correspondance ou annexe attachée | Recherche historique/documentaire, jamais confondue avec la norme principale |

## 4. Règle de récupération parent/enfant

- Article court : indexer l'article entier comme `article_parent`.
- Article long : indexer un `article_parent` complet et des `paragraph_child` plus petits.
- Lorsqu'un enfant est trouvé, récupérer son parent ou le contexte de section dans la fenêtre du LLM.
- Une réponse fondée sur un enfant doit citer l'article complet et la page précise de l'enfant.
- Les fragments d'un même article ne doivent jamais être réordonnés.
- Éviter le chevauchement arbitraire ; le contexte adjacent doit être ajouté par relation structurée, pas par fusion de deux articles.

## 5. Règles de séparation

1. Ne jamais mélanger deux documents/actes distincts dans un chunk.
2. Ne jamais mélanger deux juridictions.
3. Ne jamais mélanger deux versions d'un même acte.
4. Ne jamais séparer un numéro d'article de son texte.
5. Préserver les éléments numérotés, tableaux, listes, montants, délais et exceptions.
6. Ne pas transformer une note ou une correspondance en disposition normative.
7. Conserver les pages PDF et les pages imprimées comme deux champs différents.
8. Les passages dont la transcription OCR n'est pas validée restent exclus du corpus public.

## 6. Schéma recommandé

```json
{
  "chunk_id": "stable-id",
  "gazette_issue_id": "optional-issue-id",
  "document_id": "legal-act-id",
  "document_version_id": "version-id",
  "parent_chunk_id": null,
  "chunk_type": "article_parent",
  "jurisdiction": "HT",
  "document_type": "decret_code_penal",
  "source_language": "fr",
  "book": null,
  "part": null,
  "title": "Titre réel si présent",
  "chapter": "Chapitre réel si présent",
  "section": null,
  "article_number": "Article 1",
  "paragraph_number": null,
  "pdf_page_start": 4,
  "pdf_page_end": 4,
  "printed_page_start": "4",
  "printed_page_end": "4",
  "char_start": null,
  "char_end": null,
  "text_original": "texte extrait exact",
  "text_normalized": "texte nettoyé avec trace de transformation",
  "ocr_status": "pending_human_review",
  "source_verification_status": "pending",
  "legal_status": "pending_legal_review",
  "effective_from": null,
  "effective_to": null,
  "source_sha256": "...",
  "text_sha256": "...",
  "embedding_model_id": null,
  "embedding_model_version": null,
  "index_version": null
}
```

Les nombres de page dans cet exemple sont ceux d'un échantillon observé du PDF fourni ; le schéma reste illustratif et ne remplace pas l'inventaire complet.

## 7. Stratégie de taille

Ne pas fixer maintenant un nombre universel de tokens. Construire trois variantes d'essai :

- A : article entier ;
- B : alinéas enfants + article parent ;
- C : article + contexte structurel adjacent par relation parent, sans fusion du texte source.

Mesurer le rappel d'article, la précision, les doublons, la capacité à retrouver des items de liste et l'exactitude des références. Déterminer la taille finale selon la distribution réelle des articles et la fenêtre du modèle.

## 8. Exemples fondés sur les pièces jointes

### 8.1 Code pénal 2020

La page PDF 4 du fichier `code-penal-haiti-2022(1).pdf` montre le Livre premier, Titre premier, Chapitre I et les Articles 1 à 7. Le découpage doit produire un `act_parent` pour le décret, des `section_context` pour la hiérarchie et des `article_parent` distincts pour chacun des Articles 1 à 7. Les numéros d'articles apparaissent dans la mise en page en marge du texte : l'OCR d'essai les a séparés du corps ; une association automatique non contrôlée serait dangereuse.

### 8.2 Moniteur n° 96 de 2012

Utiliser un `issue_parent` pour le numéro 96, puis :

- un `act_parent` pour l'arrêté (PDF pp. 1–3) ;
- un autre `act_parent` pour la loi constitutionnelle reproduite (PDF pp. 5–21 ; la p.4 est une page de garde) ;
- des `annex_document` séparés pour les correspondances (PDF pp. 22–32).

Dans l'arrêté, les articles 1, 2 et 3 sont distincts (PDF p.3). Les correspondances sont liées à l'acte comme éléments justificatifs ou historiques, mais ne doivent pas être fusionnées avec le texte normatif.

## 9. Recherche bilingue

- Indexer le texte original français comme source de référence.
- Si une traduction de recherche en kreyòl est générée, la stocker comme représentation dérivée liée au chunk parent, jamais comme texte officiel.
- Conserver `translation_status`, `translator_model`, `human_review_status` et `translation_version`.
- Ne pas embedder des traductions automatiques non validées dans le même index sans tag de type de texte.
- Evaluer séparément retrieval FR→FR, HT→FR, FR→HT (si des contenus HT officiels arrivent), et recherche mixte.

## 10. Embeddings et index

La décision du modèle d'embedding reste ouverte jusqu'au benchmark. Comparer au moins BGE-M3 et Qwen3-Embedding-0.6B sur le dataset validé. Versionner le modèle et sa dimension. Stocker les métadonnées de juridiction, version, statut et dates dans PostgreSQL. PostgreSQL Full Text Search + pgvector constituent la baseline d'architecture ; les filtres de statut doivent être appliqués avant de fournir les résultats au LLM.

## 11. Conditions d'indexation

Un chunk ne passe à `ready_for_indexing` que si :

- l'article et sa page sont identifiés ;
- le texte a été comparé au document source ;
- l'OCR a été revu lorsqu'il est utilisé ;
- le document/acte est correctement identifié ;
- la relation de version est renseignée ;
- le statut juridique est renseigné séparément et validé pour l'usage visé.

Un chunk historique peut être indexé dans un espace « historical/reference » distinct, sans participer au retrieval du droit courant.
