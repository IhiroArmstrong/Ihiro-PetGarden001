# 剩余 3 处旧暖陶土面板主按钮统一为共享暖赭金 token

- 日期：2026-12-28（北京时间）
- 分支：`fix/unify-remaining-panel-primary-buttons-to-ochre-gold`
- 基准：`origin/develop` = `3b0bf4154`
- 依据：`#2800` 已把 5 处面板主按钮统一到首页 `Begin Practice` 暖赭金；全仓审计发现仍有 3 处非锁定面板主按钮沿用旧暖陶土渐变（`#c47a4e` → `#8f4a2c`），本刀收口。
- 范围：修改 3 个 UI 文件、新增独立守卫单测与本记录；未改 `buttonStyles.js`、`buttonColorUnificationGuard.test.js`、`SupportYinModalUI.js`、`WhySamatiaDeckUI.js`、`quietRoomDeskOrnaments*`、`neuralTts*`、`main.js`、`ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 3 处替换
| 文件 | 目标 | 原配色 | 现配色 |
|---|---|---|---|
| `src/ui/CompanionModePicker.js` | `#btn-focus`（Sit 主 CTA） | `var(--color-cta-top, #c47a4e)` → `var(--color-accent, #b5623a)` → `var(--color-cta-bottom, #8f4a2c)`，字 `#fff`，边 `rgba(255, 230, 210, 0.38)` | `PRIMARY_BTN_BG` / `PRIMARY_BTN_TEXT` / `PRIMARY_BTN_BORDER`，hover 用 `PRIMARY_BTN_BG_HOVER` |
| `src/ui/AmbientSoundscapeUI.js` | `.ambient-soundscape__fab`（窄屏声音入口主按钮）及其 `.is-active` 态 | 同上旧暖陶土渐变；`.is-active` 为 `#a86a42` → `#8f4a2c` → `#6e3a24` | 同上；`.is-active` 改用 `PRIMARY_BTN_BG_HOVER`，保留原金色描边光环以区分开启态 |
| `src/ui/TigerReflectionMoment.js` | `CONTINUE_PRIMARY_CSS`（反思卡 Continue 主按钮） | `linear-gradient(180deg,#c47a4e 0%,#b36846 48%,#8f4a2c 100%)`，字 `#fff` | `PRIMARY_BTN_BG` / `PRIMARY_BTN_TEXT` / `PRIMARY_BTN_BORDER`；因样式以内联 `cssText` 写入，hover 通过 `mouseenter` / `mouseleave` 切换 `PRIMARY_BTN_BG_HOVER` / `PRIMARY_BTN_BG` |

## 行号基线
- `docs/audit/entry-signal-native-title-baseline.json` 按行号锁定 `AmbientSoundscapeUI.js`（1016 / 1024 / 1047 / 1105 / 1140）与 `CompanionModePicker.js`（407 / 535）的 native `title`。
- 两处新增 import 均并入已有 import 行（同一行追加），未增加行数；样式改动位于这些行之后，title 行号不变。`docs:check` 已验证。

## 防回退
- 新增 `src/ui/remainingPrimaryButtonsOchreGoldGuard.test.js`：锁定 3 处主按钮引用 `buttonStyles.js` 的 `PRIMARY_BTN_BG` / `PRIMARY_BTN_TEXT` / `PRIMARY_BTN_BORDER` 与 hover `PRIMARY_BTN_BG_HOVER`，并锁定 3 个文件不再含 `#c47a4e` / `#8f4a2c` / `--color-cta-top` / `--color-cta-bottom`。
- 3 个组件既有单测没有断言旧按钮颜色，无需改动。

## 未纳入
- `SupportYinModalUI.js` 仍有旧暖陶土渐变，由另一条线处理，本刀不碰。
- `NarrowIdleShell.js` 与 `styles/design-tokens.css` 的 `--color-cta-*` 仍保留旧值，不在本刀范围。
- 3 处按钮的立体阴影仍沿用原 `--color-cta-edge, #7a3f24` / `rgba(122,63,36,.35)` 底边，仅统一背景、文字与边框。

## 状态
待 CI 与人工确认；未标已验。
