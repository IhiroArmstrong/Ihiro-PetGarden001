---
ledger: Confide 危机字面闸门 · 控制字符 / 零宽 / bidi 夹杂绕过修复
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/confide-safety-strip-control-and-zero-width-chars

状态：**跟进中**（未标已验）。基线 `origin/develop` `839f6e0d8`。

## 背景

上一单本地 AI 灰区护栏审计顺带发现：危机短语中间夹入 `\u0000` 等 C0 控制字符、DEL、或 bidi 控制符时，`confideSafetyKeywords.js` 的字面匹配会漏命中。零宽字符此前已由 `foldConfideSafetyText` 剥离，但控制字符与 bidi 控制符没有处理。

在 `839f6e0d8` 上实测：

- `"suic\u0000ide"`、`"I want to kill\u0000myself"`、`"自\u0000杀"`、`"死\u0007にたい"`、`"k\u202eill myself"` 均返回 false，危机句可绕过 `safety_redirect`。
- 反向问题：`"suicide\u0000prevention"`、`"我不\u0000想死"` 因控制字符打断话题豁免 / 紧邻否定判断，反而被误判为危机。

## 改动

- `focus-tiger/src/core/confide/confideSafetyKeywords.js`
  - 原 `matchesSafetyRedirect` 逻辑原样保留为内部 `matchesSafetyRedirectFolded`；`foldConfideSafetyText` 未改，其他调用方（攻击性关键词、危机背书、帮助中心搜索）行为不变。
  - 文本不含不可见字符（C0/DEL，`\r \n \t` 除外；零宽 `\u200b`–`\u200d` / `\u2060` / `\ufeff`；bidi `\u200e` `\u200f` `\u202a`–`\u202e` `\u2066`–`\u2069`）时，走原路径，干净文本结果逐条不变。
  - 含上述字符时，不信任原文，只在匹配用的剥离副本上判断：`\r \n \t` → 空格，其余不可见字符 → 删除，再折叠空白。调用方原字符串不被修改。
  - 剥离后若仍未命中，再对英文多词危机短语做「空格可缺省」匹配（覆盖不可见字符顶替词间空格的 `"kill\u0000myself"` / `"want to\u0000die"`），仍要求词边界并保留紧邻否定豁免。
  - 没有采用「控制字符一律替换为空格」的副本：那样会把 `"self harm\u0000ony"`、`"suicide p\u0000revention"`、`"I don\u0000't want to die"` 拆成误报。
- 新增 `focus-tiger/src/core/confide/confideSafetyControlCharObfuscation.test.js`：EN/JA/ZH 危机短语词中与词间夹入各类不可见字符、混合夹入、调用方字符串不变、良性 EN/JA/ZH 句（含边缘零宽/控制字符）不误报、否定与话题提及不被破坏。

范围仅 `focus-tiger/src/core/confide/**` 与本记录；未改 `ISSUE_LEDGER.md`。

## 验证

- `node --test src/core/confide/*.test.js`：Node 24.24.0 728/728 通过；Node 20.20.2 728/728 通过。
- 新旧对照：从 confide 目录抽取 6138 条字符串字面量，干净文本结果差异仅为本单新增测试里的混淆样本；良性句逐字插入不可见字符误报 0；危机句逐字插入漏判 0。
