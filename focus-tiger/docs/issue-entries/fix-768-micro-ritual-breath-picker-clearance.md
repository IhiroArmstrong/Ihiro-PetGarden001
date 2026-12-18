---
ledger: 768×1024 平板宽度下呼吸练习时长选择卡与呼吸阶段卡左右两侧被 Home Layout v2 左右栏压住/裁切
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/768-micro-ritual-breath-picker-clearance

状态：**跟进中**（未标已验；模拟测试不等于账本人工验收）。基线 `origin/develop` `87faf838`。一刀一事：只改 `src/ui/MicroRitualUI.js`，新增 `src/ui/microRitualBreathPickerClearance.test.js` 与本记录；未动 `ISSUE_LEDGER.md` 与任何共享首页样式文件。

## 根因

- `MicroRitualUI` 的卡片 `#micro-ritual`（时长选择 `pick` 与呼吸阶段 `breath` 共用）挂在 `#ui-overlay` 内，`#ui-overlay` 为 z10（`Z.UI_OVERLAY`）。
- Home Layout v2 平板档（`ft-home-v2-tablet`，480–899px）左右栏 `#ft-home-v2-left` / `#ft-home-v2-right` 在 body 层，z12（`Z.CLUSTER`），高于 `#ui-overlay`。
- 卡片宽 420px 居中。768×1024 下卡片 rect x 174–594；左栏 x 12–212，右栏 x 556–756，左右各被压住约 38px，卡片两侧圆角边与 Focus Coins 提示语两端（“From 5 minutes on …” / “… space variants …”）被裁掉。呼吸阶段卡同样被压。

## 改动

- `src/ui/MicroRitualUI.js`：
  - 新增 `microRitualBreathPickerClearanceCss()`，在 `_ensureRoot()` 首次创建卡片时注入一次 `<style id="micro-ritual-breath-picker-clearance-styles">`：
    `body.ft-home-layout-v2.ft-home-v2-tablet:has(#micro-ritual) #ui-overlay { z-index: Z.PANEL }`（15，高于左右栏 12，与 Messages 面板抬升同档）。`:has()` 在卡片离开 DOM 后不再匹配，`#ui-overlay` 自动回到 z10。仅平板档生效，375 手机档与 1280 桌面档不变。
  - 卡片样式补充安全尺寸：`box-sizing:border-box`、`max-width:calc(100vw - 48px)`、`max-height:calc(100dvh - 48px - 24px - env(safe-area-inset-bottom, 0px))`、`overflow-y:auto`，保证窄视口 / 矮视口下不超出视口、不侵入 48px 顶栏。原 `width:min(420px,calc(100vw - 48px))`、`bottom:96px`、`z-index:Z.PANEL` 不变。
  - 所有 z-index 均使用 `Z.*` 令牌，无裸数字。
- `src/ui/microRitualBreathPickerClearance.test.js`（新增）：平板档 `:has(#micro-ritual)` 抬升规则与令牌、样式只注入一次、三端安全宽高、零裸 z-index 字面量、leave / dispose 时卡片从 DOM 移除以释放抬升。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/microRitualBreathPickerClearance.test.js src/ui/focusCoinsDurationHint.test.js src/core/MicroRitual.test.js` | 17/17 通过 |
| `npm run check:z-index` | OK |
| `npm run check:z-index-literals` | OK |
| `npm run check:z-index-tokens` | OK |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK（首次因新增单测缺版权头失败，补齐后通过） |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（`http://127.0.0.1:5253/?product=1`，Playwright Chromium）

截图目录：`/workspace/verify-wave9d-micro-ritual/`

- 768×1024：修复后卡片打开期间 `#ui-overlay` z15，时长选择卡与呼吸阶段卡左右边缘完整显示，Focus Coins 提示语完整；5 个时长 chip 与 Leave 的 `elementFromPoint` 均命中自身。Leave 后卡片移除，`#ui-overlay` 回到 z10，首页 Begin Practice 正常。
- 375×812：`#ui-overlay` 保持 z10；卡片 x 24–351，顶 348.6 > 48，按钮全部命中；与修复前一致。
- 1280×800：`#ui-overlay` 保持 z10；卡片 x 430–850，不与左右栏重叠；与修复前一致。

模拟测试不等于账本人工验收，未标已验。
