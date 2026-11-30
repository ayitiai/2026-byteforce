# Audit corpus juridique

Le registre `JuriPredict_RAG_Preparation_Phases_1_5/02_LEGAL_CORPUS_REGISTER.csv` compte 8 documents. Six sont `verification_status=pending`; deux sont marqués verified, mais `legal_status=unknown` ou `pending_legal_review`. Trois manifests d'artefacts locaux (Constitution 1987, reproduction amendement 2011/2012, Code pénal 2020) indiquent `rag_eligible:false`. Aucun document admissible à l'index n'est démontré.

Les manifests préservent URL/hash et différencient source institutionnelle et miroir. Constitution DGB: signature numérique non vérifiée, statut en revue. Copie du Code pénal: miroir non institutionnel, authenticité pending malgré attestation locale, statut légal en revue. L'amendement est distinct du texte d'origine; ne pas traiter le numéro de Moniteur composite comme constitution consolidée. Cet audit ne valide aucun statut juridique.

La recherche Backend filtre `inForce`, `verificationStatus=validated`, dates de publication/effet et abrogation. Ces filtres techniques ne certifient pas la validité juridique. Faire confirmer chaque acte, publication primaire, version, période de vigueur et droits par juriste avant eligibility/indexation.
