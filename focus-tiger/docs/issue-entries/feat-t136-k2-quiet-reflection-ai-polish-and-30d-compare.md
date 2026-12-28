ledger: T136-K2 A Quiet Reflection 展开页：本地 AI 显式授权整理 + 30 天对照 + 可选回写陪伴背景（Relates to #639）
kind: progress
status: 待合入
updated: 2026-12-28
---

# T136-K2 A Quiet Reflection 展开页（2026-12-28，Asia/Shanghai）

分支 `feat/t136-k2-quiet-reflection-ai-polish-and-30d-compare`，基线 `origin/develop` @ `697eae5e8`。Relates to #639。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/quietReflection/quietReflection30dCompare.js` | 新增。两次调用 `buildInnerMirrorMonthlyReview`（rolling30：最近 30 天、截至 30 天前的 30 天），危机条目排除沿用原函数；只输出主题 key 与窗口日期，无计数、分数、评判；任一侧记录不足时为安静的 `not-enough` |
| `focus-tiger/src/core/quietReflection/quietReflectionAiPolish.js` | 新增。仅在 `explicitClick === true` 时调用本地 AI；经 `window.desktopShell.companion` 真实桥（`reflection_companion` 用途）；离线 / 无桥 / 模型未就绪 / 失败一律返回温和的 unavailable；只返回草稿不保存；危机措辞 fail-closed 拒绝整理与保存；`confirmQuietReflectionPolishDraft` 仅在 `confirmed === true` 时写入 |
| `focus-tiger/src/core/quietReflection/quietReflectionStore.js` | 在既有 `focus-tiger.quiet-reflection.v1` payload 内新增可选 `companionShare`（已确认的一行 + 是否同步给阿寅），不新增存储 key；规范化时保留该字段，普通周保存不会抹掉 |
| `focus-tiger/src/ui/QuietReflectionCardUI.js` | 展开态新增「大约 30 天前与最近」对照区、「请阿寅帮我整理这句话」次按钮、草稿框、默认关闭的「同步给阿寅作为近期陪伴背景」开关、「确认并保存」主按钮 / 「保留我的原话」次按钮；收起时丢弃未确认草稿；沿用共享暖赭金 / 暖米毛玻璃 token 与 `:lang(ja)` 断行 |
| `focus-tiger/src/core/confide/localCompanionContext.js` | 仅当用户已确认且打开同步开关时，追加至多 1 行已授权回顾；进程安全锁已触发、调用方标记危机安全门、或该行命中危机措辞时 100% 省略；只有在不挤掉既有行的前提下才追加，12 行 / 单行 160 字 / 总计 1200 字预算不变；无授权行时输出与原来完全一致 |
| `focus-tiger/src/locales/slices/t136-k2-quiet-reflection-ai.json` | 新增三语切片 |
| `focus-tiger/src/core/quietReflection/quietReflectionK2.test.js` | 新增单测 |
| `focus-tiger/src/ui/QuietReflectionCardUI.test.js` | 补充展开态对照、显式点击、取消 / 确认、不可用提示、三语切片断言 |

## 边界说明

- 未改 `l1Hold.js`、`GENERATION_SURFACES.md`、危机分类器、`ConfideToYinUI.js`（Thought Drop 底部 Inner Mirror 按钮不动）、`GrowthJourneyDetailUI.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、冻结 `ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`。
- 桌面端 prompt 构造在 `focus-tiger/desktop/`，本刀不改。因此本地 AI 草稿是寅基于用户原话给出的一句简短观察，用户可在草稿框里修改后再确认保存；若要专门的「改写」prompt，需要后续桌面端刀。
- 卡片仍未挂载到页面，留给后续刀接入。
