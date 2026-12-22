---
ledger: UI 纯辅助逻辑补测 Wave 4（src/ui 五个无执行型或执行覆盖不全的在场灯笼图标 / Reflection 回声文案 / Reflection 引言渐进披露 / 首页 v2 右栏 Thought Drop 绑定 / 用途卡避让提示气泡布局模块）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 4（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave4`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 原有测试情况 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|---|
| `focus-tiger/src/ui/presenceLanternIconsExecutable.test.js` | `src/ui/presenceLanternIcons.js` | 仅源码文本断言（`presenceLanternIcons.test.js`） | N4 · UJ-26 安静共在：Quiet Together 灯火、Focus Circle 在场灯笼（含 was-here 灰调） |
| `focus-tiger/src/ui/reflectionEchoCopyExecutable.test.js` | `src/ui/reflectionEchoCopy.js` | 已执行但分支 70% / 函数 80% | N1 · UJ-01 坐完 Reflection 三问的陪伴回声；N4 · UJ-25 Reflection Companion |
| `focus-tiger/src/ui/reflectionQuoteDisclosureExecutable.test.js` | `src/ui/reflectionQuoteDisclosure.js` | 未覆盖 `setReflectionQuoteHostVisible`（行 81.52% / 函数 75%） | N1 · UJ-01 Reflection 渐进披露（Calm Action 与 Daily Wisdom 不同时出现） |
| `focus-tiger/src/ui/homeLayoutV2ThoughtDropOpen.test.js` | `src/ui/homeLayoutV2ThoughtDropOpen.js` | 无直接测试引用 | N4 · UJ-22 私密倾诉 Thought Drop（首页 v2 右栏入口）；N6 · UJ-35 浏览首页 v2 |
| `focus-tiger/src/ui/purposeCardTipLayoutExecutable.test.js` | `src/ui/purposeCardTipLayout.js` | 已执行但第 50–58 行（上方 / 下方回退）未覆盖 | N6 · UJ-36 轻引导：用途卡不被引导提示气泡遮挡；N6 · UJ-34 首次打开 |
| `focus-tiger/docs/issue-entries/test-ui-pure-helpers-coverage-wave4.md` | 本条目 | — | — |

已有同名 `*.test.js` 一律不改写，新文件按约定命名为 `*Executable.test.js`。

避开：UI Wave 1–3 模块、`/workspace/next-batch-bundles/` 现有全部 bundle（含 Wave A tar 内 7 包）触碰的文件、Fixie-修复甲在查的 `src/audio/` 与 TTS / 铃声 / 音效模块，以及 My Favorites / 今日方向重选 / 报错文案 / in-app-reminder-banner / seasonal-theme-whisper / return-after-gap-welcome / confideStage2bTextConstraints / custom-practice 分享编辑器 / locale 切换引导 / ambient-pref 相关文件。

## 覆盖点

- `presenceLanternIcons`：SVG 命名空间与 aria-hidden / focusable；全局金灯配色与渐变 id；圈内灯默认蓝调与 was-here 灰调、未知 variant 回退默认；外壳 span 类名；多个实例渐变 id 唯一且 `url(#id)` 只引用自身。DOM 用文件内极简 `createElementNS` / `createElement` 桩。
- `reflectionEchoCopy`：池冻结 / 唯一；非字符串输入不显示回声；`localDateSeed` 合法与畸形日期；默认参数；空池返回 null；非数字 / 负 salt；salt 遍历覆盖整池；日期补零与默认 now；en / ja 全部回声 key 有非空文案且 ja 含日文字符。
- `reflectionQuoteDisclosure`：未知 phase 按 questions 处理；未知 action 与缺省参数不推进；null host 容错；显示 / 隐藏时 transition、opacity、pointer-events、hidden、display、aria-hidden 的切换；自定义 fadeMs；真值 / 假值强制转换。
- `homeLayoutV2ThoughtDropOpen`：Confide UI 缺席 / 无 open() 不绑定；stores 未注册不抛错；绑定后以 `{ fromHomeV2RightRail: true }` 打开绑定时捕获的 Confide UI；已有 opener 不被覆盖（重复同步幂等）。
- `purposeCardTipLayout`：默认 8px pad 的近距判定；四侧分离；无 tip 时夹紧到视口 12px 边距；右侧无空间时移到 tip 上方并夹紧 left；上方也无空间时落到 tip 下方并夹紧视口底部 / 左缘；自定义 gap；多 tip 迭代与 10 次循环上限。

## 结果

- 新增定向单测：41/41 通过（7 + 11 + 7 + 6 + 10）；连同 4 个原有相关测试共 56/56 通过。
- 行 / 分支 / 函数覆盖率：`presenceLanternIcons`、`purposeCardTipLayout`、`reflectionEchoCopy`、`reflectionQuoteDisclosure` 均 100% / 100% / 100%；`homeLayoutV2ThoughtDropOpen` 100% / 90% / 100%。
- `npm run check:bundle-prepush`：8/8 通过。

## 边界观察（不改业务代码，仅记录）

1. `homeLayoutV2ThoughtDropOpen.js` 剩余未覆盖分支为 `typeof globalThis !== 'undefined'` 的防御分支，运行时恒为真，不可达。
2. `syncHomeLayoutV2ThoughtDropOpen` 在绑定时捕获 `globalThis.__confideToYin`；若之后 Confide UI 被重建并替换全局引用，右栏入口仍会调用旧实例。产品中 Confide UI 为单例，未见实际影响，仅记录。
3. `resolvePurposeCardAwayFromTips` 在 10 次迭代内无法完全避让时直接返回最后位置（仍夹紧在视口内）；极端密集 tip 下可能仍与某个 tip 重叠，属布局降级而非崩溃。
