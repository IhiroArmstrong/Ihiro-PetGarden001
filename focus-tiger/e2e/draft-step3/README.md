# Draft key-path Playwright specs — automation step 3 (wide viewport)

Wide-viewport draft e2e specs checked in for review. **Not** wired into `test:pr-smoke`, `test:e2e:smoke`, pre-push hooks, or the daily full e2e workflow (`playwright.ci-full.config.js` ignores this folder). Run these drafts only when explicitly named (see commands below).

Base: `origin/develop` at `55a58c52`.

## Included specs (7)

| File | Intent |
| --- | --- |
| `support-modal-open-no-checkout.spec.js` | Open Support (Plan A): no Pro checkout surface, visible offer cards, no checkout API |
| `sign-in-opens-restore-glass-wide.spec.js` | Sign-in opens restore glass on wide layout |
| `in-app-notifications-empty-wide.spec.js` | In-app notifications entry on wide, empty state |
| `in-app-notifications-seeded-item-wide.spec.js` | Seeded `focus-tiger.in-app-notifications.v1` unread after reload (assertions intentionally loose on unread semantics) |
| `pref-presence-field-embed-wide.spec.js` | Preferences presence field embed on wide |
| `growth-journey-where-you-are-copy.spec.js` | Growth journey “where you are” copy |
| `guided-meditation-glass-factory.spec.js` | Guided meditation glass factory path |

## Not in this commit

- `in-app-notifications-entry-narrow.spec.js` — narrow notification draft stays local until assertions are tightened.

## Run locally

From `focus-tiger/`, serve product static on **:5199** (e.g. `node scripts/ft-playwright-static-5199.js`), then:

```bash
npx playwright test --config=playwright.draft-reuse.config.js e2e/draft-step3/<file>.spec.js --project=chromium
```

If bundled Chromium fails to launch:

```bash
PLAYWRIGHT_CHANNEL=chrome npx playwright test --config=playwright.draft-reuse.config.js e2e/draft-step3/<file>.spec.js --project=chromium
```

`playwright.draft-reuse.config.js` is for local reuse of an existing :5199 server only — **do not commit**.