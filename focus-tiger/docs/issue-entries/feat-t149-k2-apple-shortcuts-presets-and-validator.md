---
ledger: T149-K2 Apple Shortcuts 深链校验、预设清单与一键复制文案辅助模块
kind: progress
status: 跟进中
updated: 2026-12-29
---

# feat/t149-k2-apple-shortcuts-presets-and-validator · T149-K2

分支 `feat/t149-k2-apple-shortcuts-presets-and-validator`，基线 `origin/develop` `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增 4 个文件，不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- 新增 `src/core/appleShortcuts/appleShortcutsPresets.js`，直接复用 T149-K1（#2868）`src/core/practiceDeepLinkParse.js` 的白名单常量与 `parsePracticeDeepLink`：
  - `getAppleShortcutsPresets({ locale })`：返回冻结的 5 个预设，含 `id`、`url`、`route`、`titleKey`、`descriptionKey`、`copySummaryKey` 及 EN/JA/ZH 文案。
  - `buildAppleShortcutUrl(spec)`：由 `{ start, minutes, id | ritualId, host }` 或预设 id 生成链接；非法参数返回 `{ ok: false, reason }`，不抛错。
  - `validateAppleShortcutUrl(url)`：只接受 `samatia://`，主机限 `practice` / `app`；拒绝控制字符、空白、片段、凭据、编码绕过、未知或重复参数、未知路由、越界时长和非法仪式 id，并与 `parsePracticeDeepLink` 结果交叉核对。
  - `formatAppleShortcutCopyText(presetOrUrl, options)`：输出本地化摘要行加 macOS 快捷指令「打开 URL」设置说明；非法输入返回温和的本地化提示。
- 预设与 #2868 路由对应：
  - 晨间 5 分钟静坐 → `samatia://practice?start=sit&minutes=5`
  - 深度工作前 1 分钟呼吸 → `samatia://practice?start=breathing&minutes=1`
  - 晚间扎根 → `samatia://practice?start=grounding`
  - 晚间舒缓 → `samatia://practice?start=ritual&id=evening-unwind`
  - 今日静语：#2868 白名单没有静语 / 每日一句 / 反思路由，因此不新造路由；该预设改为打开晨间安顿 `samatia://practice?start=ritual&id=morning-arrival`，并在说明文案中写明这一点。
  - `samatia://focus?mode=`（T150-K1c）主机为 `focus`，不在 #2868 桌面白名单主机 `practice` / `app` 内，本刀预设不使用。
- 新增独立切片 `src/locales/slices/apple-shortcuts-presets.json`（前缀 `APPLE_SHORTCUTS_PRESET_`，EN/JA/ZH）。
- 新增定向单测 `src/core/appleShortcuts/appleShortcutsPresets.test.js`。

## 边界
- 不读写存储，不新增 localStorage 键，不请求网络，不导入 `src/ui/`。
- 不改任何既有文件，不接设置页或首页入口；界面接线留给后续刀。
- 英文文案不含宗教词，不含 Badge。
