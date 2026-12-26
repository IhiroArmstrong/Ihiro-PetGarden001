---
ledger: P0 首包前必做：设置页挂载「Yin 与我的默契」统一区块，内嵌「阿寅眼中的我」透明微调卡，并接通「最近少打扰我」写回 yinAdaptationStore
kind: feature
status: 待合入
updated: 2026-12-26
---

# 设置页挂载「Yin 与我的默契」与透明微调卡（2026-12-26，Asia/Shanghai）

分支 `feat/mount-yin-rapport-and-transparency-settings`，基线 `origin/develop` @ `50c932ece`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

依据：PO 2026-12-26 14:59 拍板拉回首包前；`docs/audit/ype-and-local-ai-os-audit-2026-12-25.md` §6.1「阿寅眼中的我」透明微调卡 + 设置页「Yin 与我的默契」合体、一键「最近少打扰我」写回 `yinAdaptationStore`；`#2615` 云端 YPE L2 首包暂隐；`#2636` 设置页本地模型下载横幅；`#2643` 透明卡模块；`#2644` 默契视图模型。

## 改动

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/settingsYinRapportSection.js` | 新增 |
| `focus-tiger/src/ui/settingsYinRapportSection.test.js` | 新增 |
| `focus-tiger/src/ui/OnboardingHintsUI.js` | 修改（仅接线） |
| `focus-tiger/src/locales/slices/growth-state.json` | 修改（只追加 `SETTINGS_YIN_RAPPORT_*` 三语 key） |
| `focus-tiger/docs/issue-entries/feat-mount-yin-rapport-and-transparency-settings.md` | 新增 |

## 挂载位置

Privacy 面板（? → Privacy，以及 Preferences 里打开隐私设置的入口）是设置说明面。`_ensurePrivacySheet` 在同意开关行之前插入一次「Yin 与我的默契」区块（`before: ypeOptIn`）。面板只创建一次，因此重复打开不会重复插入 DOM。每次打开（独立打开与从简介卡打开）调用 `refresh()` 重新读取本机状态；语言切换时 `setLocale()` 同步区块与内嵌卡片；`destroy()` 时解绑并移除。

## 区块内容

- 标题「Yin 与我的默契」与一句说明：陪伴语气、轻声邀请和这台设备记住的内容收在一处。
- 陪伴语气三档（安静 / 平常 / 温暖），经 `setYinRapportCompanionStyle` 写回 `focus-tiger.ype-companion-style.v1`（`default` 按既有契约删除该键），`aria-pressed` 标示当前档；切换后刷新内嵌卡片，卡片内改语气也会回写并同步本区块。
- 「最近少打扰我」开关：开启时把 `focus-tiger.yin-adaptation.v1` 中全部邀请类型（away / extend / long-sit / work-end / desk-start / next-practice）的 `pausedUntil` 设为至少「现在 + 7 天」（沿用 `YIN_ADAPTATION_PAUSE_MS`），并确保适应层开启、`invite-pause` 规则未被暂停，这样 `main.js` 既有的 `isInviteKindAdaptationPaused` 邀请门闩会真正少打扰。关闭即恢复：清掉这些暂停。状态即时落盘；重开面板按存储回显；7 天后随既有暂停窗口自然到期。只写这一个本机键，零网络请求。
- 一行本机摘要：本机适应开 / 关；桌面记忆桥可用时附「记住的 Yin 记忆条数」（只报计数，不含原文）。
- 内嵌 `YinTransparencyCardUI`（「阿寅眼中的我」），沿用其暖纸毛玻璃样式与撤销能力。
- 底部一句：这些选择只保存在这台设备上；偏好设置里的「备份与恢复」仍可在本机保存一份。

## 保持不变

- `#2615`：云端 YPE L2 开关仍 `hidden` + `aria-hidden`，本区块不读取、不展示它；本地备份入口未改。
- `#2636`：本地模型下载状态横幅的挂载、打开、关闭与语言刷新未改。
- 未改 `en.json` / `ja.json` / `zh.json`、`localeSliceModules.js`、`yinAdaptationStore.js`、`yinRapportSettingsModel.js`、`YinTransparencyCardUI.js`。

## 测试

`src/ui/settingsYinRapportSection.test.js` 覆盖：开启时暂停全部邀请类型并只写适应层键、关闭恢复、7 天到期、损坏数据与空存储兜底、适应层关闭 / 规则暂停时开启会恢复可生效状态、区块插在同意行之前并内嵌透明卡、语气切换落盘并同步、开关写回 / 回显 / 零 fetch、refresh 不重复卡片、EN / JA / ZH 实时切换、destroy 清理 DOM 与监听、三语 key 完整且占位符一致、`OnboardingHintsUI` 接线（只挂一次、打开刷新、语言同步、销毁）、`#2615` 隐藏与 `#2636` 横幅接线保持、邀请门闩读取同一记录。

另跑既有透明卡、默契模型、适应层、设置横幅、`#2615` 备份可见性、隐私日记清除、桌面偏好快捷键、隐私文案、简介卡与 JA 切片一致性测试。真机 / 模拟点击验收待跑，未标已验。
