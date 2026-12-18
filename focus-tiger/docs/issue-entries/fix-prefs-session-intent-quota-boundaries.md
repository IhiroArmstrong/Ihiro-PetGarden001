---
ledger: Wave 10-S · 其余偏好与会话意图本地存储配额失败回读覆写与损坏值边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/prefs-session-intent-quota-boundaries
---

# fix/prefs-session-intent-quota-boundaries · Wave 10-S

## 范围

体检 14 个偏好 / 会话意图本地存储模块：\`SessionIntentionStore\`、\`OnboardingHintsStore\`、\`reminderPreference\`、\`quietTogetherPreference\`、\`openEndedNudgePreference\`、\`workEndPreference\`、\`stableBreathCompanionPrefs\`、\`stablePracticeConfigPrefs\`、\`systemTtsPreference\`、\`prefStateResolver\`、\`contemplativeInquiryMemory\`、\`customRitual/customRitualStore\`、\`ritualRecipe/ritualRecipeStore\`、\`locales/localePreference\`。

碰撞核对：解开 \`pr2159-waves3B-10Q-51bundles.tar\` 的 51 个 bundle，逐个 fetch 后按该 bundle 自身与 \`87faf838\` 的 merge-base 取改动文件（其中 4 个 bundle 的 merge-base 不是 \`87faf838\`），共 254 个不同文件；与本刀 14 个白名单文件交集为 0。丙 Wave 10-R（desktop 范围）与乙 Wave 10-C（\`SanctuaryUnlockUI.js\`）也不涉及白名单。

## 问题与修复

1. **\`contemplativeInquiryMemory.js\`（P1）**：\`writeStore\` 的 \`getItem\` / \`setItem\` 没有 \`try/catch\`，配额满时 \`QuotaExceededError\` 直接抛到 \`ContemplativeInquiryUI\` 的按钮处理（「Come in」「Not now」「Turn off」以及坐后进入 landing 的 \`incrementContemplativeInquiryVisit\`），后续步骤切换 / 关闭不执行。默认存储直接访问 \`localStorage\`，被禁用时 \`SecurityError\` 也会从读取和菜单可见性判断（右栏、Idle 菜单编排）抛出。写入补 \`try/catch\`，默认存储改为安全读取。
2. **\`customRitual/customRitualStore.js\`（P1）**：\`writeCustomRitualLibrary\` 吞掉写失败，但没有内存保留；写入失败后 \`readCustomRitualLibrary\` 回读旧存储。实测配额满时新建仪式返回 \`ok: true\`，面板随即重绘列表，新仪式消失（1 → 0）。按存储对象记录「未落盘的库」，写失败后读取返回该副本，写成功后清除。
3. **\`ritualRecipe/ritualRecipeStore.js\`（P1）**：同一根因。写入失败后下一次 \`readRitualRecipe\` 回到旧配方，后续编辑以旧配方为底，丢掉上一次未保存的修改。同样记录未落盘配方，写成功后清除。

## 未改（记录）

- \`SessionIntentionStore.js\`：配额满时 \`recordIntention\` 不抛错，但新意图未落盘；\`intentions.v1\` 目前只被练习备份读取，界面回显用会话内闩，定级 P2。\`options.now\` 返回 \`NaN\` 时 \`new Date(...).toISOString()\` 抛 \`RangeError\`，需调用方传入非法时钟，P2。损坏值为数组时会保留非对象元素，P2。
- \`OnboardingHintsStore.js\`：单例 store 与 \`consumeTouchFirstToast\` 每次新建的 store 共用 \`hints-seen.v1\`。单例写入后，触屏首次提示写入会把单例内存里尚未落盘的已读状态覆盖掉；反过来单例之后的持久化会抹掉触屏提示标记，使首次提示再次出现。属双写者互相覆盖，定级 P2，记入二期。
- \`quietTogetherPreference.js\`、\`openEndedNudgePreference.js\`、\`systemTtsPreference.js\`：无内存缓存，写失败后返回目标值（后两者 \`saved: false\`）；损坏值安全回退默认。无 P0/P1。
- \`reminderPreference.js\`、\`workEndPreference.js\`：写失败返回 \`false\`，损坏 JSON / 数组 / 非有限时分安全回退。无 P0/P1。
- \`prefStateResolver.js\`、\`stableBreathCompanionPrefs.js\`、\`stablePracticeConfigPrefs.js\`：账本与稳定偏好规范化过滤非法行与非有限计数；底层 \`stablePrefsStore\` 写失败有兜底。无 P0/P1。
- \`locales/localePreference.js\`：传入 \`null\` / \`undefined\` 存储时因可选链返回 \`true\`，默认参数只在 \`undefined\` 时取 \`localStorage\`，实际调用都走默认或真实存储，P2。写失败返回 \`false\`。

## 本地验证

- 基线：13 个现有单测文件 88/88 通过（\`localePreference.js\` 无同名单测）。
- 新增 \`src/core/prefsQuotaBoundaries.wave10s.test.js\` 4 条。
- 未标已验。
