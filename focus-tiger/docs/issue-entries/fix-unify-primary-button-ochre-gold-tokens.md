# 全站面板主按钮统一为首页 Begin Practice 暖赭金共享 token

- 日期：2026-12-28（北京时间）
- 分支：`fix/unify-primary-button-ochre-gold-tokens`
- 基准：`origin/develop` = `9f6eef9b9`
- 依据：Armstrong 2026-12-28 拍板，全站面板主按钮统一采用首页 `Begin Practice` 的暖赭金，一次性修正 5 处偏离配色的按钮。
- 范围：新增共享 token 文件、修改 5 个 UI 文件、新增防回退守卫单测与本记录；未改 `glassPanelStyles.js`、`main.js`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 新增共享 token
`focus-tiger/src/ui/buttonStyles.js`
- 主按钮：`PRIMARY_BTN_BG = linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)`、`PRIMARY_BTN_BG_HOVER = linear-gradient(180deg, rgb(174, 139, 54) 0%, rgb(150, 118, 39) 100%)`、`PRIMARY_BTN_TEXT = #fffaf2`、`PRIMARY_BTN_BORDER = transparent`
- 次按钮：`SECONDARY_BTN_BG = rgba(255, 252, 245, 0.78)`、`SECONDARY_BTN_BG_HOVER = rgba(255, 252, 245, 0.92)`、`SECONDARY_BTN_BORDER = rgba(139, 115, 85, 0.28)`、`SECONDARY_BTN_TEXT = #2c1f14`

## 5 处替换
| 文件 | 选择器 | 原配色 | 现配色 |
|---|---|---|---|
| `ConfideToYinUI.js` | `.confide-to-yin__btn--primary`（Leave this line / Share / Allow / Keep / Agree and continue / Save correction / Mark this as a change） | 背景 `#2c1f14`、字 `#f7f1e8` | 主按钮 token + hover；禁用态仍沿用原 `opacity: 0.45`，不再发灰黑 |
| `NewsletterCaptureUI.js` | `.newsletter-capture__btn--primary`（Subscribe） | 背景 `#2c1f14`、字 `#f7f1e6` | 主按钮 token + hover |
| `InAppFeedbackModalUI.js` | `.in-app-feedback__submit`（Send / Done） | 背景 `rgba(74, 58, 40, 0.88)`、边框 `rgba(74, 58, 40, 0.5)`、字 `#fffaf0` | 主按钮 token + hover |
| `CoPracticeContinueSlotChrome.js` | `.session-start-dock__continue-slot` | 冷黑半透明 `rgba(12, 18, 22, 0.42)`、白字、白边 | 次按钮暖米毛玻璃 token + hover |
| `PracticeImprintCardUI.js` | `.practice-imprint-card__btn--primary` | 冷薄荷白 `rgba(236, 244, 238, 0.92)`、深字 | 主按钮 token + hover |

印记卡底色为 `GLASS_FILL_STRONG`（`rgba(255,252,245,.78)`，暖米毛玻璃），暖赭金主钮配 `#fffaf2` 字在其上对比清晰，故按优先方案采用暖赭金主钮。

## 防回退
- 新增 `focus-tiger/src/ui/buttonColorUnificationGuard.test.js`：锁定 8 个 token 精确值；锁定 5 个文件引用 `buttonStyles.js` 且对应按钮规则使用共享 token；锁定 5 个文件不再出现旧按钮背景 `#2c1f14`、`rgba(74, 58, 40, 0.88)`、`rgba(12, 18, 22, 0.42)`、`rgba(18, 26, 32, 0.52)`、`rgba(236, 244, 238, 0.92)`。
- 5 个文件相关既有单测中没有断言旧按钮背景色的用例，无需改动既有测试。

## 备注
- `docs/audit/entry-signal-native-title-baseline.json` 未登记这 5 个文件的 native title 行，新增 import 不会触发基线漂移。
- 基线 `origin/develop` `9f6eef9b9` 上 `scripts/check-generation-gate.test.js` 有 3 例失败（仍断言 `desktop/companion/l1Hold.js:113`，而 `docs/GENERATION_SURFACES.md` 已记为 `:117`），与本刀无关，未改动。
- `src/locales/localeSliceModules.js` 在本机是按文件名排序重新生成的版本才包含全部 slice；直接 `node --test` 前需先 `node scripts/write-locale-slice-index.js`，提交前已还原，未纳入本刀。

## 状态
待 CI 与人工确认；未标已验。
