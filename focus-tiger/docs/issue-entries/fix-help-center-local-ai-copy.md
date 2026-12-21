---
ledger: Help Center / 文案仍写「桌面模型不会把现场生成写进气泡」
kind: progress
status: 已实现待合并（未标已验）
updated: 2026-12-21
---

# fix/help-center-local-ai-copy

- **分支**：`fix/help-center-local-ai-copy`（基线 `origin/develop` `592c9302f`）
- **背景**：PO 2026-12-21 已恢复桌面端英语 / 日语界面、已付费（Pro 或终身陪伴加购）用户的 Local AI 回复；Help Center 等文案仍写死模型不写进气泡、生成未开放。
- **改动**（只改 locale slice，运行时以 slice 覆盖 base）：
  - `src/locales/slices/help-center.json`：en/zh 的 `HELP_CENTER_INTRO`、`HELP_CENTER_CONFIDE_NOTE`、`KB_FUNC_0010`、`KB_FUNC_0016`、`KB_EDU_0010`，ja 的 `KB_EDU_0010`，去掉「不写进气泡 / 不是对话」，改为说明桌面端付费且界面为 en 或 ja 时可收到本机 AI 陪伴回复（仍受安全规则约束），否则用固定句。其余 Help Center 条目里附带的「不是对话」一并去掉；其中 en `KB_FUNC_0002/0013/0012/0005/0014` 与 zh `KB_FUNC_0013/0012/0014` 原靠「不是对话」满足 Plan A 客人扫描，改为补「one passing thought / 一次一句」这类已登记的安全短语。
  - `src/locales/slices/samatia-display-name.json`：en/zh `SUPPORT_WEB_LOCAL_AI_NOTE` 去掉「Generation is not open in this release / 现场生成仍未开放」。
  - `src/locales/slices/confide-consent.json`：zh/ja `CONFIDE_PANEL_BLURB` 去掉「不是对话 / 対話ではなく」。
- **未改**：产品逻辑、`main.js`、base `en/zh/ja.json`、`ISSUE_LEDGER.md` 已有行、marketing-site 法务摘录、历史 docs。
- **检查**：相关单测、`check:plan-a-guest-confide-copy`、`docs:check`、`docs:consistency-check`。
