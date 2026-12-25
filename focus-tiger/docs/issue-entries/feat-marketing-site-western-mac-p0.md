---
ledger: 欧美 Mac 商业化策略文档入仓 + 官网 P0 改版 + 日文站对齐
kind: progress
status: 跟进中
updated: 2026-12-25
---

# feat/marketing-site-western-mac-p0 · 策略文档入仓与官网 P0

状态：**跟进中**（未标已验）。基线 `origin/develop` `7d11c3b1d5ffa5d8f161e0930bf800bf5ac9dfd3`。分支 `feat/marketing-site-western-mac-p0`。只出本地零冲突 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 拍板

Armstrong 2026-12-25 确认选项 A 及 4 项口径：

1. 尚无公开 DMG 下载地址，首屏主按钮先用 `Get early access`。公开地址就位后再另开一刀上 `Download for Mac`、`download_click` 与 3 步安装卡。
2. 同意对免费用户开放前 3–5 次本地 AI 体验钩子。本刀不动业务代码。
3. 同意删除英文页 `#growth-journey` 的中文段落。
4. 同意补齐 `ja.html` 缺失的 `#companion`、`#community`、`#zen-cinema`，并对齐页脚语言标识。

## 改动

- 入仓 `focus-tiger/docs/audit/samatia-western-mac-product-and-marketing-site-plan-2026-12-25.md`，文末改为已拍板。
- `marketing-site/index.html`：保留宣言；在 grounding subline 与 `Walking the Yin Way?` 之间加入 `A quiet mindfulness companion for your Mac. A few minutes, at your own pace.`。主按钮改为 `Get early access`（mailto）。信任标签 `Runs on your Mac` · `No streak pressure` · `Free to start`。原主按钮文案 `See the companion` 保留为按钮下方的页内链接，指向 `#companion`，以满足既有 slice0 契约且不删断言。
- 删除英文页 Growth Journey 引导段与五个阶段下的中文段落。
- 在 Why Samatia 与 Inside the practice 之间加入四取向 Tabs，标签与副文案取自 `cold-start-goal-orientation.json` 英文原文：`Focus without the noise` / `Reset between moments` / `Go deeper into stillness` / `A quiet place for my thoughts`。无脚本时四张面板全部可见。
- `privacy.html` 将 2026-11-19 的「brief fixed lines — not live model generation」改为：Mac 桌面端本地离线运行 Local AI，回复不上传云端；关闭或尚未下载模型时回落到本地 fixed lines。保留契约要求的 `one passing thought`、`not a conversation`、`fixed lines`。更新日期改为 2026-12-25。
- 首页新增 On-Device Privacy & Local AI 专块，只写隐私页已有事实，并写明 Quiet Together 只发送随机会话 id、导出文件未加密。未写 completely private / 完全私密。
- `ja.html` 补齐三个区块（日文），主按钮改为与英文相同的 early-access mailto，原 `相棒を知る` 改为指向 `#companion` 的页内链接。页脚改为 `プライバシー (English)`、`医療に関する注意 (English)`。
- `marketing-site/styles.css` 与 `marketing-site/orientation-tabs.js` 为上述区块的样式与渐进增强。未加入任何 `.dmg` 链接。

## 未做

- 未改 `focus-tiger/src/**`、desktop、GLOSSARY、TASKS、ISSUE_LEDGER、TEST_TRACKER。
- 未做浏览器模拟点击。模拟测试不等于人工已验。
