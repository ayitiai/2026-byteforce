# Validation des citations

> **Document dépassé le 30 novembre 2026.** Conservé comme historique ; ne décrit plus l'état actuel. Il présente la vérification des citations comme un contrôle contre des sources vérifiées ; en réalité seul l'ancien statut `validated` est contrôlé (défauts D-03 et D-12). Référence à jour : [RAG_TECHNICAL_DIAGNOSTIC_REPORT.md](audit/RAG_TECHNICAL_DIAGNOSTIC_REPORT.md).

Le contrat NestJS attend des citations liées à des sources/chunks persistés et contrôle les identifiants contre les sources vérifiées, courantes et de la juridiction demandée. Cette validation côté Backend reste l'autorité publique. Les citations candidates de l'AI Engine ne sont pas fiables avant cette vérification; les erreurs ne doivent jamais être réparées en inventant un article.

Le pipeline local mémorise actuellement source id, version, statut, hash de source, pages PDF et hash de texte dans ses artefacts. Aucun identifiant de chunk n'est encore persisté dans le Backend, donc les routes de génération restent désactivées (503). Étape future : persister les versions/chunks dans une DB de développement, puis tester source/chunk inexistant, mauvaise version, page/article faux, statut historique et jurisdiction mismatch avant toute réponse positive.
