---
ledger: e2e/micro-ritual.spec.js 在 F-144 Reflection 让路隐藏中置 toast 后仍轮询 computed opacity === 1，导致 Wave E #2502 / #2508 CI 偶发失败
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/e2e-micro-ritual-toast-yield

状态：**跟进中**（仅测试加固；未标已验）。基线 `origin/develop` `c8c4661f2`。未 push、未开 PR。未改产品代码、`src/main.js`、`ISSUE_LEDGER.md`。

## 根因

- F-144（#2369，已在 `develop`）在 `src/ui/MindfulAcknowledgeToast.js` 注入 `MINDFUL_TOAST_REFLECTION_YIELD_CSS`：`body:has(#tiger-reflection-moment) #mindful-acknowledge-toast[data-placement="center"]` 时 `visibility: hidden !important; opacity: 0 !important`。
- 呼吸自然结束后「Today counts, too」中置 toast 出现，约 0.4s 后 Reflection 挂载并让 toast 让路；`e2e/micro-ritual.spec.js` 原先在等到 toast 文案后才轮询 computed `opacity === 1`（3s），若此时 Reflection 已挂载，computed opacity 为 0，用例偶发失败；`boundingBox()` 对 `visibility: hidden` 元素也会返回 null。

## 改动（仅 `e2e/micro-ritual.spec.js`）

- 在呼吸结束前用 `page.evaluate` 挂逐帧（`requestAnimationFrame`）记录器 `window.__microRitualToastYield`：
  - Reflection 挂载前：记录 toast 是否出现预期文案、`data-placement`、峰值 computed opacity，以及完全可见那一帧的 `getBoundingClientRect()`（用于原有中置偏低位置断言 y > 320、底边 < 700）。
  - Reflection 挂载期间且 toast 仍在 4.5s 显示窗口（inline `opacity === '1'`）：记录样本数、是否已让路（hidden 或 opacity ≤ 0.05）、可见时是否与 Reflection 矩形相交。
- 原「轮询 computed opacity === 1」改为轮询记录器的 `visibleBeforeReflection === true`，并补断言 `triggered`、`placement === 'center'`、峰值 opacity ≥ 0.99。
- Reflection 可见后新增断言：让路样式 `#ft-mindful-toast-reflection-yield` 已注入、Reflection 曾被记录、toast 在 Reflection 期间已让路、未与 Reflection 叠压、Reflection 当前仍挂载；若 toast 仍在显示窗口，断言 `visibility === 'hidden'`，并轮询 computed opacity 落到 0。
- 本地实测：`visibility: hidden` 立即生效，但 `opacity` 带 260ms 过渡，Reflection 刚挂载时 computed opacity 仍可能为 1，稍后才落到 0，因此 opacity 用轮询而非即时断言。
- 断言数净增加；`check-test-weakening` 通过。

## 本地验证

- `npx playwright test e2e/micro-ritual.spec.js --project=chromium`：修改后连续 3 次均 6 passed / 5 skipped（窄屏用例按既有门禁跳过）。
- `npm run check:bundle-prepush`：见汇报。
