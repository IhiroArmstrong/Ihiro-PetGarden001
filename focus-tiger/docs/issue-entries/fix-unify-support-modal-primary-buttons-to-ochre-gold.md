---
ledger: 全站暖赭金按钮统一 · SupportYinModalUI 主按钮收口
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/unify-support-modal-primary-buttons-to-ochre-gold

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `fb772ff18`。

## 现象

- `src/ui/SupportYinModalUI.js` 的 `.yin-support-card__cta--primary` / `--cushion` 仍写着旧暖陶土渐变（`--color-cta-top, #c47a4e` → `--color-accent, #b5623a` → `--color-cta-bottom, #8f4a2c`）。
- 这组规则目前是兜底：四张卡片的 `ctaVariant` 都是 `'beige'`（`SupportYinModalUI.test.js` 锁定 4 处），线上可见的 CTA 是米色 3D，不是陶土色。

## 改动

- `src/ui/SupportYinModalUI.js`：引入 `./buttonStyles.js` 的 `PRIMARY_BTN_BG` / `PRIMARY_BTN_BG_HOVER` / `PRIMARY_BTN_TEXT` / `PRIMARY_BTN_BORDER`，兜底主按钮底色、文字、边框改用共享暖赭金 token，hover 改用 `PRIMARY_BTN_BG_HOVER`。保留原有内阴影与 `0 2px 0 var(--color-cta-edge, #7a3f24)` 立体边（与 `CompanionModePicker` 的统一写法一致）。
- 米色卡片 CTA 与 `#2821` 的 `:lang(ja)` 短语断行、CTA `white-space: nowrap`、日文弹层宽度均未改动。
- 新增 `src/ui/supportModalPrimaryButtonOchreGold.test.js`：校验引用与使用共享 token、无 `#c47a4e` / `#8f4a2c` / `#b5623a` 残留、米色 CTA 不变、`:lang(ja)` 规则仍在。
- 未改 `buttonStyles.js`、`ja.json`、`localeSliceModules.js`。
