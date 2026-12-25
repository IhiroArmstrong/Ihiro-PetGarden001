# fix: keep desktop companion runtime from importing renderer src

- **Branch**: `feat/co-practice-local-ai-data-feed`
- **Follow-up for**: PR #2590
- **Base head**: `4be1eeeab2e503d229719a83e87755e7a8aedd98`
- **Date**: 2026-12-25 (Asia/Shanghai)

## Summary

PR #2590 failed `test:pr-smoke` in `desktop companion L2 isolation` › "does not import renderer src from the desktop runtime" (`src/core/desktopCompanionL2Route.test.js`). `desktop/companion/l1Runtime.js` imported `sanitizeLocalCompanionContextLines` from `../../src/core/confide/localCompanionContext.js`. `desktop/companion/l2Persona.js` had the same renderer import, which the packaged companion runtime also cannot load.

The desktop-side sanitizer and caps now live in `desktop/companion/localCompanionContextSanitize.js`, with no import from renderer `src/`. Both `l1Runtime.js` and `l2Persona.js` use that module. The isolation test was not changed.

## Tests

- `desktop/companion/localCompanionContextSanitize.test.js` checks parity with the renderer sanitizer and that `l1Runtime.js`, `l2Persona.js`, and the new module do not import `../../src/`.
