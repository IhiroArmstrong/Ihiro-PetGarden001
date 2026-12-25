---
ledger: '免费用户付费提示在打开其它面板后仍叠在面板上方'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/free-paid-notice-dismiss-on-panel-open

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `beb3313ae45aabbf5a8da9f70ecd5aeb6e5fdae8`。未 push、未开 PR。

## 根因（1440×900 `/?product=1`）

- 免费用户在 ⋯ 菜单点 Rituals 下的锁定仪式后，`freeUserPaidFeatureNotice.js` 渲染 `#free-user-paid-feature-notice`（`FREE_USER_PAID_FEATURE_NOTICE_LEAD`），`z-index` 为 `Z.TOAST`（40），默认 8 秒后自动消失。
- 提示没有自己的关闭按钮；原有收起路径只有 8 秒定时器和点击「Support Yin」。
- 若 8 秒内再打开 Quiet Together（面板 `z-index` 19）或其它业务面板，提示仍留在面板上方，盖住「Quiet Together lanterns (anonymous)」一行及说明文字。
- 提示没有任何「其它面板打开 / 外部交互」的收起逻辑。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/freeUserPaidFeatureNotice.js` | 显示提示时在 `document` 捕获阶段挂 `pointerdown` 与 `keydown`（Enter / Space）监听：之后在提示之外按下或激活控件即收起提示；提示内部（含 Support Yin 链接）的按下不收起。监听在触发事件仍在派发时同步挂上，该事件的捕获阶段已走过 `document`，所以弹出提示的那次点击不会立刻把自己收起。另在下一 tick 记录当前可见的 `role="dialog"` / `aria-modal` 元素作为基线，之后若有新的 dialog 变为可见（程序化打开）也收起提示。`hideFreeUserPaidFeatureNotice` 统一移除监听、断开 observer、清掉基线定时器，重复 show 不会叠加监听。 |
| `src/ui/freeUserPaidFeatureNoticeAutoDismiss.test.js` | 新增定向单测：触发后显示且不自收起、外部 pointerdown 收起、外部 Enter 收起而 Tab 不收起、提示内按下保留且 Support Yin 点击仍打开、重复 show 不叠加监听、手动 hide 与 8 秒定时器仍清理监听、程序化打开 dialog 收起。 |
| `docs/issue-entries/fix-free-paid-notice-dismiss-on-panel-open.md` | 本记单。 |

未改 `ArrivalPracticeUI.js`、`MomentWhisperUI.js`、`ColdStartSteppedHintStrip.js`、`ColdStartOpeningStageUI.js`、`coldStartOpeningStageBootstrap.js`、`ConfideToYinUI.js`、`OnboardingHintsUI.js`、`Z_INDEX.md`、`index.html`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- 1440×900 `/?product=1`：⋯ → Rituals → Morning Ritual 后提示可见，约 1 秒后仍可见（未被触发点击自收起）；再经 ⋯ → You are not alone → Quiet together worldwide 打开面板，提示节点数为 0，Quiet Together 面板可见，选项文字中心点命中的是面板自身的 `quiet-together-panel__opt-in-text`。
- 提示出现后点击「Support Yin」：提示收起，`yin-support-modal`（Support & unlock）正常打开。
- 页面无报错。
- 截图：`/workspace/review-shots/2026-12-26-free-notice-dismiss/after-1440x900.png`。

## 未做

- 未标已验、未 push、未开 PR。
