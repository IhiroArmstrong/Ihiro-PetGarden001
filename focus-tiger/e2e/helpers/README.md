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

Center hit uses **`elementFromPoint`**, then **`shadowRoot.elementFromPoint`** when the top node is an open shadow host, plus **`composedPath()`** for target ownership (plain `Element.contains` is not enough across shadow boundaries).

**Limits:**

- Prefer locators on the **actual control** (`data-testid`, role, text) so Playwright pierces open shadow; do not point only at the custom-element tag unless you mean the host.
- **Closed** shadow roots are out of scope (Playwright cannot resolve inside; hit-test may false-fail or name the host as blocker).
- **Light DOM** only for blockers/overlays on top — same as existing payment / menu overlap tests.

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