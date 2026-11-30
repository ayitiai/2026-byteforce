# Phase 8.6.8 - Remaining translation issues

## Not fully localized

The dictionary checker reports 99.28% technical key coverage, but this does not mean all interface copy is localized. The heuristic scanner flagged 171 likely static strings in 150 frontend source files; it includes false positives, so the list is a review queue rather than an exact count. Main candidate areas include:

- Authentication: login and registration forms.
- Admin: AI/model workflows, knowledge ingestion, configuration, monitoring, security and MFA states.
- Legal-document library/viewer and legal-source overview.
- Search, assistant, settings and public resource pages.

Some component props are already translated by shared components and should not be converted twice. Review candidate source text in context. Add missing Creole values and use useT or translateNow for actual visible copy. API data such as legal titles and quoted source documents should remain source data rather than be machine-translated.

## Language and linguistic validation

- No English interface exists. Only fr and ht are offered. English is normalized to French; answer language is separately limited to French and Haitian Creole.
- Four applicable Haitian dictionary values are unchanged technical abbreviations/names (Markdown, Pipeline RAG, Skills, p.), excluded from the 548 valid translations. Two other identical values are a language name and the valid cognate Tout; none is treated as a new translation claim.
- 508 of the 1,060 dictionary entries are not matched by the static literal scanner. They may be used dynamically or may be stale. Do not delete them without confirming runtime usage.
- The glossary in report 37 is draft terminology. A Haitian Creole native speaker and Haitian legal professional must validate wording, definitions, jurisdictional distinctions, and context before release. None is marked legally approved.
- The current translation system has simple token replacement, not pluralization. Backend-provided error detail can remain untranslated.
- Admin formatters now use fr-HT region settings for Creole because common Intl data does not support ht-HT; other date/time helpers elsewhere still format with French locale.
- Automated tests verify local-storage persistence and invalid language fallback. Browser-level language switching across route navigation and page reload still needs an E2E scenario.

## Acceptance status

The original failing test is corrected and all unit tests/build pass. Phase 8.6.8 is PARTIALLY COMPLETE, not fully accepted: the hardcoded-copy review, broader Creole quality review, human/legal validation, and browser persistence scenario remain open. No backend, auth, or API changes were made.
