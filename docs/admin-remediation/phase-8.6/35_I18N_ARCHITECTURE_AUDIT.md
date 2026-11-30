# Phase 8.6.8 - I18n architecture audit

## Supported languages and files

The interface supports French (fr) and Haitian Creole (ht). There is no English interface dictionary. English (en-US) is normalized to French. Answer language is a separate feature using fr-FR and ht-HT values; it controls answer/RAG language, not interface language.

| Language | Display label | Implementation |
|---|---|---|
| fr | Français | French source strings in components; default/source language, no separate dictionary file. |
| ht | Kreyòl ayisyen | frontend/src/lib/i18n.ht.js, imported lazily by frontend/src/lib/i18n.js. |

No i18next dependency is used. The application has a custom useT hook, translate for direct calls, and translateNow for non-React messages. French source strings serve as lookup keys. useT subscribes to the loaded Creole dictionary with useSyncExternalStore; the Haitian dictionary is a separate Vite chunk loaded on selection.

## Fallback and persistence

- Default interface language: French.
- Missing key or dictionary not yet loaded: show the French source string. No dotted technical keys are used as keys.
- Unsupported saved language: normalize to French and persist the correction.
- Haitian chunk load failure: switch and persist the interface back to French rather than leave the selector claiming Creole while text is French.
- Persistence: Zustand persist in local storage under juripredict.preferences.v1, field interfaceLanguage. The setting is non-sensitive.
- The selector offers only French and Haitian Creole and displays each language's own name.

## Interpolation, dates, and numbers

Interpolation replaces {name}-style tokens. The checker validates placeholder sets in the current dictionary. There is no pluralization library or plural rule; current labels mostly use whole phrases and simple interpolation. Avoid assembling translated sentences from fragments.

Admin dates and numbers now follow interface selection: fr-FR for French and fr-HT regional formatting for Haitian Creole. The runtime Intl data does not list ht-HT as supported, so fr-HT is used for regional separators/date conventions; UI wording remains Haitian Creole. Other application utilities still have French-specific formatters and are listed for follow-up in report 40.

translateError localizes known base error text and keeps HTTP status plus server-provided detail. Server detail can therefore remain French or another backend language.

## Current dictionary comparison

The checker scans 150 source files and finds 552 distinct applicable literal strings through translation calls and the existing admin prop convention. The Haitian map has 1,060 unique entries after removing shadowed duplicate properties. Four applicable entries are identical technical abbreviations/names (Markdown, Pipeline RAG, Skills, p.); under the strict coverage formula they are not counted as translated. This yields 548/552 = 99.28% technical coverage. The remaining 508 dictionary entries are not found by the static literal scan; some may be dynamic keys, otherwise they are stale candidates and should be reviewed before deletion.

The checker is frontend/scripts/check-i18n.mjs, run with npm.cmd run i18n:check. It checks missing keys, duplicate properties, empty values, placeholders, identical values, and likely mojibake. Its hardcoded-string count is heuristic and includes false positives. It does not replace human review or a full JSX/AST extraction.

## Limits

Dictionary values are not proof of native-speaker quality. The legal gloss is draft-only and requires Haitian legal-language review. No translation vendor or certified reviewer was used. UI copy that never calls t is excluded from dictionary coverage until migrated; report 40 tracks those candidates and remaining formatting gaps.
