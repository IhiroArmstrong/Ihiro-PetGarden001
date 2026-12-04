# Focus Tiger e2e helpers

## `expectClickableAndVisible` / `expectClickTargetReady`

Locks the hand-test family of bugs: control looks there but click hits a dim/overlay, sits off-screen, or does nothing.

Source: [`expect-clickable-and-visible.js`](./expect-clickable-and-visible.js). Patterns align with:

- [`payment-click-contract.spec.js`](../payment-click-contract.spec.js) — center `elementFromPoint`
- [`menu-full-reachability.spec.js`](../menu-full-reachability.spec.js) — `clickBlockerSummary` wording
- `OVERLAY_UI_SURFACE` / visibility registry e2e (`npm run test:e2e:visibility`)

### Checks (before click)

1. Locator visible and attached; `scrollIntoViewIfNeeded`
2. Bounding box fully inside the viewport
3. Center `(x,y)` hits the target or a descendant (`elementFromPoint`)

Failures include **entry label**, **blocker** (`id` / `data-testid` / `data-proxy`), and **coordinates**.

### Shadow DOM (Lit / open shadow)

Center hit: **`document.elementFromPoint`**, then loops **`shadowRoot.elementFromPoint`** (up to 8 levels) for nested open shadow hosts. Whether the hit counts as the target uses **`contains`** plus a **manual walk** (`parentNode` → shadow **`host`**) — not `composedPath()` (that API is on `Event`, not `Element`).

**Limits:**

- Prefer locators on the **actual control** (`data-testid`, role, text) so Playwright pierces open shadow; do not point only at the custom-element tag unless you mean the host.
- **Closed** shadow roots are out of scope (Playwright cannot resolve inside; hit-test may false-fail or name the host as blocker).
- **Nested open shadow** (host inside host) is supported up to the loop depth in the helper (8); deeper nesting is unsupported — extend the helper if product adds deeper trees.
- **Light DOM** blockers on top of shadow content are detected at the document `elementFromPoint` layer (same as payment / menu overlap tests).

### TODO (follow-up, not blocking)

- Harness **red** case: open-shadow **inner control covered by an in-shadow overlay** (today only green “inner button hit” + light-DOM overlay red).

### After click (only on `expectClickableAndVisible`)

Pass exactly one outcome:

| `afterClick.kind` | Use when |
|---|---|
| `panelOpen` | A panel/card/modal should show (`locator` + optional `timeoutMs`) |
| `routeChange` | URL should change (`url` string or `RegExp`) |
| `domChange` | Custom predicate via `satisfied: () => Promise<boolean>` |

`domChange` runs `satisfied` on an **`expect.poll` loop** until `timeoutMs` (default 1500ms) — not a single check. Write `satisfied` so it is **false before** the click outcome and **true only after** the expected DOM update; a always-`true` predicate makes the assertion a no-op.

### Examples

**Panel opens (collections enter):**

```js
import {
  expectClickableAndVisible
} from './helpers/expect-clickable-and-visible.js';

await expectClickableAndVisible(
  page,
  page.locator('[data-testid=ft-home-memorabilia-enter]'),
  'Idle · Collections enter',
  {
    kind: 'panelOpen',
    locator: page.locator('#yin-coin-panel.is-visible'),
    timeoutMs: 1_000
  }
);
```

**Hit-test only (Support CTAs under dim):**

```js
import { expectClickTargetReady } from './helpers/expect-clickable-and-visible.js';

await expectClickTargetReady(
  page,
  page.locator('[data-testid="yin-support-pro-cta"]'),
  'Support · Pro CTA'
);
```

**DOM change (modal closes):**

```js
await expectClickableAndVisible(
  page,
  page.locator('[data-testid="yin-support-close"]'),
  'Support · close',
  {
    kind: 'domChange',
    label: 'Support modal should close',
    satisfied: async () =>
      (await page.locator('#yin-support-modal.is-visible').count()) === 0
  }
);
```

### Regression harness

[`expect-clickable-and-visible.harness.spec.js`](../expect-clickable-and-visible.harness.spec.js) runs minimal HTML fixtures (blocked overlay, off-viewport) so assertions fail before product code, then passes on an unobstructed control.