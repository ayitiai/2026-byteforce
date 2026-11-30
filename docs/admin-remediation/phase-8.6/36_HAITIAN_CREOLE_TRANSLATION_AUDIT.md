# Phase 8.6.8 - Haitian Creole translation audit

## Initial failure and exact cause

Reproduced with npm.cmd test -- --run src/lib/i18n.coverage.test.js from frontend.

The test identified seven admin labels/copy strings missing from the Haitian map at that point: Analyses avec source, Au moins une source liée, Autorisé, Comptes de la plateforme et membres de l’équipe, a user lifecycle read-only notice, Non autorisé, and Rôles. Inspection showed a mixed cause: recent Admin pages contained mojibake/double-encoded French literals that did not match correctly encoded dictionary keys, and newer dashboard copy had no Haitian translation. The test assertion was valid; it was not changed to suppress the failure.

Rewrote the affected dashboard and administration pages with valid UTF-8 French source text and routed their interface copy through useT. Added Creole values for these labels and additional page copy, including missing terms exposed by the complete checker. Removed 44 earlier shadowed duplicate dictionary properties while keeping the last value for each duplicate key, preserving JavaScript's previous last-property-wins result. The checker now reports zero duplicate dictionary keys and zero mojibake files.

## Linguistic quality

New phrases use concise Haitian Creole and preserve the original status/security meaning. For example, the read-only user notice states that invitations and suspension are unavailable and that the backend only allows viewing users. Role and permission labels use Wòl, Pèmisyon, Otorize, and Pa otorize.

These are language drafts, not certified translations. No independent native-speaker or Haitian attorney review has occurred. Legal terminology is marked for review in 37_LEGAL_TERMINOLOGY_GLOSSARY.csv; no legal equivalence is approved.

## Quantitative result

- Haitian dictionary entries: 1,060 unique keys.
- Applicable static source strings found: 552.
- Keys missing: 0.
- Empty values: 0.
- Duplicate keys: 0.
- Placeholder mismatches: 0.
- Applicable identity values excluded by the strict formula: 4 (Markdown, Pipeline RAG, Skills, p.).
- Valid translated strings: 548/552, or 99.28% technical coverage.
- Probable hardcoded static UI occurrences: 171 by a line-based heuristic scan; this includes false positives and is not a precise AST audit. Real untranslated French literals remain, especially in registration, legal-document, and admin workflow screens.

See 38_TRANSLATION_COVERAGE_REPORT.csv for the required language table and 40_REMAINING_TRANSLATION_ISSUES.md for known limits.
