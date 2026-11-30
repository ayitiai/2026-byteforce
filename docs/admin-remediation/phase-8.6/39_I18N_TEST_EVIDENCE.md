# Phase 8.6.8 - I18n test evidence

## Commands run

| Command | Result |
|---|---|
| npm.cmd test -- --run src/lib/i18n.coverage.test.js before changes | FAIL: 2 passed, 1 failed; identified seven missing/nonmatching Haitian admin strings. |
| npm.cmd test -- --run src/lib/i18n.coverage.test.js src/lib/i18n.test.jsx src/admin/ui/format.test.js after changes | PASS: 3 files, 13 tests. |
| npm.cmd run i18n:check | PASS: 150 source files scanned; 552 applicable strings; 0 missing, 0 empty, 0 duplicate, 0 placeholder mismatches, 0 mojibake files; 548 valid Haitian translations (99.28%). 171 likely hardcoded text candidates were flagged heuristically. |
| npm.cmd test -- --maxWorkers=2 | PASS: 38 files, 228 tests. |
| npm.cmd run build | PASS: Vite production build. Haitian translation remains a separate lazy chunk. |
| npm.cmd run lint | PASS with two warnings: unused setStatus in ResultPage.jsx and unused desc parameter in Welcome.jsx. |
| npm.cmd run test:e2e | 51 passed, 8 failed, 5 skipped (64 total). Four admin scenarios fail on desktop and mobile. |

## Coverage of behavior

Unit tests cover French default, switching to Creole, persisted preference value, invalid language fallback to French, the dictionary key set, empty values, duplicate keys, interpolation placeholders, and admin date/number formatting for French and Haitian regional locales. Existing E2E layout and admin navigation checks ran; no E2E test currently changes language and reloads a page in a real browser.

The E2E failures are the same missing-session/admin API scenarios documented in Phase 8.6.7: users API list/search, API error/retry, missing training route, and missing deployment route, repeated for desktop/mobile. They are not language test failures. The five skips are the configured backend integration cases. No test was disabled or altered to hide a failure.

## Checker limitations

The checker counts static translation-call literals and the established admin prop convention. Its 171 probable hardcoded strings are line-based heuristic candidates, not 171 confirmed user-facing untranslated strings. It can produce false positives and may miss dynamic copy. Technical key coverage is reported separately from complete visual copy review.
