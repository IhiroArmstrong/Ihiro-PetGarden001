---
ledger: Testie 批次 T4 观察：Privacy 面板「Yin and me」与内嵌「How Yin sees this device」透明卡各有一组 Companion tone（Quiet / Balanced / Warm），去重为只保留主区一组
kind: fix
status: 待合入
updated: 2026-12-26
---

# Privacy 面板 Companion tone 去重（2026-12-26，Asia/Shanghai）

分支 `fix/privacy-panel-dedup-companion-tone`，基线 `origin/develop` @ `839f6e0d8`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

依据：Testie 批次 T4 验收已合入的 `#2651`（Privacy 面板「Yin and me」默契区）时整体通过，顺手记录的 UX 小优化点（截图 `02-transparency-card-en.png`）：同一个 Privacy 面板内 `Companion tone`（`Quiet / Balanced / Warm`）出现两次，一次在「Yin and me」主区，一次在内嵌的「How Yin sees this device」透明卡里。

## 改动

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/YinTransparencyCardUI.js` | 修改（新增可选参数 `hideCompanionToneControls`） |
| `focus-tiger/src/ui/settingsYinRapportSection.js` | 修改（内嵌透明卡时传入 `hideCompanionToneControls: true`） |
| `focus-tiger/src/ui/YinTransparencyCardUI.test.js` | 修改（只追加用例） |
| `focus-tiger/src/ui/settingsYinRapportSection.test.js` | 修改（只追加断言与用例） |
| `focus-tiger/docs/issue-entries/fix-privacy-panel-dedup-companion-tone.md` | 新增 |

## 行为

- `createYinTransparencyCardUI(opts)` 新增 `hideCompanionToneControls`，仅当严格等于 `true` 时生效：不渲染卡片内的「Companion tone」标签与 Quiet / Balanced / Warm 三个按钮；标题、说明、观察行、清除开始方向、重置本机适应、撤销、状态行与本机说明全部保留，卡片纵向 `gap` 不变。默认 `false`，独立调用行为与既有单测完全不变。
- `createSettingsYinRapportSection` 内嵌透明卡时传入 `hideCompanionToneControls: true`，因此 Privacy 面板里 `Companion tone` 控件组只出现 1 次（「Yin and me」主区）。
- 主区语气按钮仍经 `setYinRapportCompanionStyle` 写回本机，并调用内嵌卡片 `refresh()`；卡片 `getModel().companionStyle` 与主区 `aria-pressed` 保持一致。EN / JA / ZH 切换后仍只有一组，且标签随语言更新。
- 未新增文案 key，未改任何 locale 文件。

## 保持不变

- 独立使用 `YinTransparencyCardUI` 时仍渲染 Companion tone 三档。
- `#2615` 云端 YPE L2 隐藏、本地备份入口、`#2636` 本地模型下载横幅、「最近少打扰我」写回均未触碰。
- 未改 `OnboardingHintsUI.js`、`main.js`、`index.html`、`en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`scripts/`。

## 测试

- `YinTransparencyCardUI.test.js` 追加：默认及 `hideCompanionToneControls` 为 `false` / 非布尔 `'true'` 时仍渲染语气组；为 `true` 时只省略语气组，清除方向 / 重置适应 / 撤销、zh / ja 切换与 refresh 后仍不出现语气组。
- `settingsYinRapportSection.test.js`：原「switches companion tone…」用例中 `if (cardWarm)` 条件断言原样保留，并追加 `cardWarm === null` 与主区 warm 仍按下的更强断言；新增用例断言面板内 `role="group"` 语气组恰为 1 个、内嵌卡为 0 个，三档主区按钮各 1 个、卡片内三档按钮均不存在，卡片其余区块仍在，主区切换与外部改动后 `refresh()` 同步，EN / JA / ZH 切换后仍只有一组。
- Node 24 与 Node 20 定向单测均通过，0 skip。真机 / 模拟点击验收待跑，未标已验。
