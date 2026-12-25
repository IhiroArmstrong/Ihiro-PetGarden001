---
ledger: 'Confide 免费用户前 3 次本地 AI 体验入口接线'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/confide-free-local-ai-trial-ui · Confide 免费本地 AI 体验 UI 接线（2026-12-26，Asia/Shanghai）

基线：最新 `origin/develop` `e2203c3e5e4c95a9e14a8b34edef95b84de36e6e`（已含 #2603 下载横幅与 #2604 回复滚动修复）。零冲突 bundle，与 `/workspace/next-batch-bundles/` 现有全部 bundle 文件零重叠。未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md`。

## 改动

| 文件 | 处理 |
|---|---|
| `src/ui/ConfideFreeLocalAiTrialNotice.js` | 新增独立 UI 辅助模块。直接按存储契约 `samatia.free-local-ai-trials.v1` = `{ used, optedIn }`（上限 3）读写，不 import 权益或计数模块；缺失 / 损坏存储按「0 次已用、未 opt-in」处理，不抛错。EN / ZH / JA 文案内置在模块里，不新增 locale 切片，不改 `localeSliceModules.js` 与三份基础字典。 |
| `src/ui/ConfideToYinUI.js` | 在下载横幅槽位之后新增一个试用条槽位；打开 Confide 时挂载，关闭 / destroy 时清理；语言切换时刷新文案；每次回复后（`_showReply`）以及 generate 返回 `trialExhausted: true` 时刷新状态。不改 #2604 滚动逻辑与 #2603 横幅挂载逻辑。 |
| `src/ui/ConfideFreeLocalAiTrialNotice.test.js` | 新增定向单测：存储契约、视图判定、DOM 行为、ConfideToYinUI 接线（挂载、点击 opt-in、回复刷新、付费隐藏、关闭 / 销毁清理、发送不被打断）。 |

## 行为

- 付费用户（Pro 或终身陪伴加购）：不显示试用条。
- 免费用户、未 opt-in、还有次数：显示轻量按钮「Try local AI once (first 3 free)」及中 / 日对应文案。渲染与打开面板都不会开始下载。
- 只有用户主动点击该按钮，才写入 `optedIn: true`（保留 `used`），然后调用桌面桥 `startDownload`（没有时退回 `ensureReady`）开始 4.22 GB 模型下载，并重新读取下载状态让 #2603 横幅及时显示；随后切到已 opt-in 状态。
- 免费用户、已 opt-in、还有次数：轻显示剩余次数（3/3、2/3、1/3）。模型未下载或下载中不影响发送，固定陪伴回应照常。
- `used >= 3` 或回复带 `trialExhausted: true`：显示温和、不阻塞的 Samatia Pro 引导，附「See Samatia Pro」按钮，走正式 `window.__supportYin.open()` 打开 Support Yin；不出现旧名，不报硬错误，不打断发送。

## 边界

未碰 `companionEntitlement.js`、`companionMainEntitlementGate.js`、`l1Ipc.js`、`TigerReflectionMoment.js`、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、`stable-companion-l2.json`、`ISSUE_LEDGER.md`。

## 后续

计数扣减与 generate 放行在 `feat/free-first-3-local-ai-trials`（`f2a8cd539`）一侧；本刀只做渲染层展示与显式 opt-in。两包文件零重叠，可独立合入。
