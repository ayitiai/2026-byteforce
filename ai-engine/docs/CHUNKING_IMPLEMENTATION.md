# Chunking juridique

Le premier chunker ne fusionne que des pages passées dans un segment d'acte explicitement saisi par un réviseur (`act_id`, titre, page PDF de début/fin). Il reconnaît les marqueurs textuels explicites `Article N` et `Art. N`, conserve le texte, les bornes de pages PDF, la hiérarchie `LIVRE/TITRE/CHAPITRE/SECTION`, et calcule une empreinte du texte. Il refuse l'état pré-revue, l'absence d'article détecté et une plage de pages invalide.

Les numéros de pages imprimés ne sont pas inférés. Les alinéas, tables, numéros séparés en marge par OCR et articles illisibles exigent une étape ultérieure de segmentation/revue humaine. Le chunker n'est donc pas considéré complet pour le scan pénal ou le numéro composite du *Moniteur* de 2012. Le réviseur doit créer des segments d'actes distincts; un seul numéro de *Moniteur* ne doit pas être traité comme un acte unique.

Le champ `retrieval_eligible` reste faux tant qu'aucune indexation et validation de source/en vigueur n'existe. Aucune taille de tokens n'est fixée avant le benchmark.
