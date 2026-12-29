---
ledger: T146-K1 Before & After Reflection → Clarity Moments：核心本地存储 + 极轻输入组件
---

# feat/t146-k1-clarity-moments-core · T146-K1

分支 `feat/t146-k1-clarity-moments-core`，基线 `origin/develop` `dbaa3861d`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。本刀只做核心存储与输入组件，不接入任何练习流程（接线留给 T146-K2）。

## 改动
- 新增 `src/core/clarityMoments/clarityMomentsStore.js`：纯本地存储，记录 `{ id, practiceType: 'breathing'|'sit'|'grounding', createdAt, beforeText, afterText }`。
  - `saveClarityMoment` / `listClarityMoments`（按 `createdAt` 倒序，可 `limit`）/ `deleteClarityMoment` / `clearClarityMoments`。
  - 规范化：`practiceType` 只接受三种（大小写不敏感），文本去首尾空白、合并空白并截到 280 字；两句都为空不存；缺 `createdAt` 用当前时间，存 ISO 字符串；缺 `id` 自动生成 `cm-…`。
  - 危机排除 100% 复用 `innerMirror/innerMirrorCrisis.js` 的 `isInnerMirrorCrisis({ text })`，不另起词表：写入时任一句命中即不存（`reason: 'crisis'`），读取 / 导出时再过滤一次原始存储里可能存在的危机条目；安全层抛错时按命中处理（不保留）。
  - 损坏 JSON、非数组、坏行、缺失或抛错的 storage 都安全降级，不抛错。
  - 只读导出 `readClarityMomentsEvidence`（别名 `exportClarityMomentsReadOnly`）：返回冻结的 `{ source: 'clarity_moments', count, moments }`，倒序、非危机、防御性拷贝，供后续 T145-K2 作为 innerCapability 第 5 个只读本地证据源接入。
  - 偏好 `getBeforeAfterPromptEnabled`（未设置 / 损坏 / 存储不可用时默认开启）与 `setBeforeAfterPromptEnabled`（一键关 / 开）。
- 新增 `src/core/clarityMoments/clarityMomentsStore.test.js`。
- 登记两个新键 `focus-tiger.clarity-moments.v1`、`focus-tiger.clarity-moments-prompt-pref.v1`：`src/core/localStateKeys.js`（重置白名单 + 常量，紧跟 T145-K1 的 `inner-capability`）、`src/core/localStateKeys.test.js`、`src/core/practiceBackup/localBackupStorageRegistry.js`（与 Quiet Reflection / Inner Capability 一样归入 reset-only，不进练习备份导出）。
- 新增 `src/ui/BeforeAfterReflectionPromptUI.js`：`mountBeforeAfterReflectionPrompt` 与 `BeforeAfterReflectionPromptUI` 类。
  - `before` 显示 `What is on your mind?`，`after` 显示 `What feels clearer now?`；单行输入，0 校验、0 必填提示；显眼的 `Skip`。
  - 零阻塞：Escape（接入共享 `overlayEscapeStack`，关闭 / 销毁时弹出；输入框上也有兜底监听）、Skip、空提交 / 空 Enter 都立即经 `onSkip(reason)` 放行；非空提交 / Enter 调 `onSubmit(trimmed)` 并关闭。调用方回调抛错也不会向外抛。
  - 可选的轻量「Don't ask again」：把默认开启的偏好关掉并放行；偏好已关闭时默认不渲染，直接 `onSkip('disabled')`。
  - `role="dialog"`、`aria-modal="true"`、`aria-labelledby`，Skip 带 `aria-label`。
  - 按钮复用 `buttonStyles.js` 共享 token：主按钮暖赭金渐变 + `#fffaf2` 字，Skip / 次按钮暖米毛玻璃 `rgba(255, 252, 245, 0.78)` + 暖褐描边 + 墨色字。
  - 浮层用 `position: absolute` + 视口尺寸（与 T140 明信片面板同一做法），层级用已登记的 `Z.SUPPORT_MODAL`；传入 `container` 时改为内联相对定位。不新增 `position: fixed`，不改 `docs/Z_INDEX.md`。
  - JA 下 `:lang(ja)` 使用 `word-break: auto-phrase`。
- 新增 `src/ui/BeforeAfterReflectionPromptUI.test.js`。
- 新增切片 `src/locales/slices/clarity-moments-prompt.json`（EN / ZH / JA）。未改冻结 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。

## 边界
未碰 `main.js`、`GrowthJourneyDetailUI.js`、`ConfideToYinUI.js`、`SimpleSitUI.js`、`desktop/*`、`customRitual/*`、`scripts/pack-bundle*`、`docs/Z_INDEX.md`、冻结语言 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
