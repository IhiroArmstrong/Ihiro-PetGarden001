---
ledger: 坐中 #immersive-presence（Fullscreen companion / Float Yin）在 1280×800 与 768×1024 压住 Rise 按钮顶部约 16px
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/immersive-presence-clear-rise-button

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `87faf838`。一 PR 一事：只改 `src/ui/ImmersivePresenceUI.js` 的定位样式，新增 `src/ui/immersivePresenceClearRiseButton.test.js`；未动 `ISSUE_LEDGER.md` 及其它 UI 文件。

## 根因

- `#immersive-presence` 基础规则 `bottom: calc(32px + 52px + safe-area)` = 84px，是按旧版布局里贴底的 Rise 定的。
- Home Layout v2 宽屏/平板下，Rise（`#btn-focus`，位于 `#session-start-dock`，dock `bottom: 36px`）整体上移：坐中 Rise 顶边距视口底约 100px（1280×800 为 y 699.8–744，768×1024 为 y 923.8–968）。
- 因此 `#immersive-presence`（高约 34px，z = `Z.DOCK`）底边在距底 84px 处，压住 Rise 顶部约 16px：修复前 1280 为 y 682–716，768 为 y 906–940。

## 改动

- `src/ui/ImmersivePresenceUI.js`：新增仅在 v2 桌面/平板生效的规则
  `body.ft-home-layout-v2.ft-home-v2-desktop:not(.ft-narrow-shell) .immersive-presence,
  body.ft-home-layout-v2.ft-home-v2-tablet:not(.ft-narrow-shell) .immersive-presence { bottom: calc(114px + env(safe-area-inset-bottom, 0px)); }`
  使该行底边距视口底 114px，与 Rise 顶边（约 100px）留出约 13.8px 间距。
- 用 `:not(.ft-narrow-shell)` 明确排除窄屏；窄屏原有 `body.ft-narrow-shell .immersive-presence { bottom: 88px }` 与基础 84px 规则不变。
- 未改 z-index，无裸 z-index 字面量。
- `src/ui/immersivePresenceClearRiseButton.test.js`（新增）：校验 v2 桌面/平板规则存在且排除窄屏、bottom ≥ 112px 且 ≤ 140px、基础规则与窄屏 88px 不变、新规则块无 z-index。

## 验证命令

见 PR / 回报：新增单测与 `immersivePresenceSupport` 单测、`check:z-index*`、`audit:entry-signal-lint`、`docs:check`、`npm run build`。

## 模拟鼠标点击测试（`/?product=1`，Playwright Chromium）

截图目录：`/workspace/verify-wave9i-immersive/`

- 1280×800：`#immersive-presence` y 652.3–686，Rise y 699.8–744，间隙 13.8px；Rise 五点命中均为自身；真实点击 Rise 进入坐后 Awaken Check-in。
- 768×1024：`#immersive-presence` y 876.3–910，Rise y 923.8–968，间隙 13.8px；Rise 五点命中均为自身；真实点击 Rise 进入坐后 Awaken Check-in。
- 375×812：`#immersive-presence` 仍为 y 648.5–724（css bottom 88px），未上移；与 Yin 舞台、底部旅程条不重叠。
- 三端 console.error / pageerror：0。

模拟测试不等于账本人工验收已通过，未标已验。
