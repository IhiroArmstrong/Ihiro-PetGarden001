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

### After click (only on `expectClickableAndVisible`)

Pass exactly one outcome:

| `afterClick.kind` | Use when |
|---|---|
| `panelOpen` | A panel/card/modal should show (`locator` + optional `timeoutMs`) |
| `routeChange` | URL should change (`url` string or `RegExp`) |
| `domChange` | Custom predicate via `satisfied: () => Promise<boolean>` |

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