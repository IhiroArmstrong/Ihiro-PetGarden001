# test/wrapup-src-onboarding-wisdom-guided-media-unit — src 三模块定点单测收尾包 1

- 基线：origin/develop 06e4f096a62dd953b1466934280828ce0fad9129
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，已打 bundle；未标已验，不替 Armstrong 拍板。
- 未改：ISSUE_LEDGER.md、任何既有测试文件、任何 locale 文件、src/main.js。
- 零冲突：只读盘点 /workspace/next-batch-bundles/ 现有全部 bundle 的改动文件，本刀改动与之零交集。

## 模块核查

| 模块 | 引用核查 | 处理 |
| --- | --- | --- |
| src/core/onboardingHintAutoSync.js | 在用：src/main.js 导入 createOnboardingHintAutoSync，包装后的 syncOnboardingAutoHints 在 main.js 多处调用。 | 新增直接单测 src/core/onboardingHintAutoSync.test.js（7 条）。 |
| src/ui/daily-wisdom.js | 在用：src/ui/TigerReflectionMoment.js 导入注册，reflectionDailyWisdomMount.js 创建 daily-wisdom 元素挂到 Reflection 卡片。 | 新增直接单测 src/ui/daily-wisdom.element.test.js（9 条），并修 1 处真实 bug（见下）。 |
| src/core/guidedMeditationDesktopMedia.js | 死代码：全仓（排除 node_modules）只有它自己定义 resolveGuidedMeditationMediaSrc，无任何 import / 动态 import / 测试引用。dc3f42ab1「script-guided meditation instead of in-app video」之后渲染端不再播放视频 / 音频；desktop/preload.js 仍暴露 desktopShell.guidedMeditation 桥，但渲染端无消费者。Wave 9–12 记录同样结论。 | 按派单只记录证据，不硬测、不删除。是否清理留给 Armstrong 判断。 |

## 真实 bug（已修，最小改动）

- 现象：daily-wisdom 元素挂载后，第一次把 locale 属性从初始未设置（undefined）改成 en / ja 时，引文不刷新，仍显示旧语言；之后再改 locale 才会刷新。
- 根因：updated() 条件 changed.get('locale') !== undefined 本意可能是跳过初始值，但 Lit 传给 updated 的是旧值，第一次覆盖时旧值恰好是 undefined，于是被跳过。
- 影响面：产品当前挂载处不设置 locale 覆盖，只跟随应用语言，所以用户暂不可见；属于组件公开 API（locale 覆盖）的潜在 bug。
- 修法：改为只判断 changed.has('locale')。清除覆盖回到 undefined 时仍会刷新并跟随应用语言。
- 回归：daily-wisdom.element.test.js 的「first locale override set after connect refreshes the quote (regression)」，在原代码上失败、修复后通过。

## 新增 / 改动文件

- focus-tiger/src/core/onboardingHintAutoSync.test.js（新增）
- focus-tiger/src/ui/daily-wisdom.element.test.js（新增）
- focus-tiger/src/ui/daily-wisdom.js（修复 locale 首次覆盖不刷新）
- focus-tiger/docs/issue-entries/test-wrapup-src-onboarding-wisdom-guided-media-unit.md（本记录）
