# fix/reflection-card-skip-left-dots-and-polish

- **日期**：2026-12-26
- **分支**：`fix/reflection-card-skip-left-dots-and-polish`（基线 `origin/develop` `839f6e0d8`）
- **背景**：Testie 批次 T2 观察项 P2-1：Reflection 卡片 `Skip` 按钮左侧有 3 个很淡的小点（截图 `/tmp/testie-batch-t2-2026-12-26/02-reflection-free.png`）。
- **根因（Case B：刻意设计）**：这 3 个点是 `TigerReflectionMoment.js` 页脚左侧的三步进度指示，每个反思问题一个点（`this._questionKeys()` 长度固定为 3）。当前步骤用 `rgba(139,115,85,.6)`，其余用 `rgba(139,115,85,.25)`，所以看起来很淡。它们不是残影、空占位、旧轮播指示器或被截断的加载点。截图里它们与 `Skip` / `Continue` 同一行、分居左右（`justify-content:space-between`），没有重叠。
- **改动**（仅 `focus-tiger/src/ui/TigerReflectionMoment.js` + 新增单测 + 本记录）：
  - 进度点容器加 `data-testid="reflection-step-dots"`，容器和每个点都设 `aria-hidden="true"`；点是 `span`，没有文字、没有 `tabindex`，容器 `pointer-events:none`，不会抢焦点或点击。容器和点 `flex:0 0 auto`，不会被挤进按钮。
  - Daily Wisdom 落地页会隐藏 `Skip` / `Skip all`；同步把旁边的进度点一起隐藏，避免页脚只剩几个孤立的淡点。
  - 观察句显示兜底：新增 `reflectionObservationLooksTechnical()`（复用 `uiNoticeBox.js` 的 `isTechnicalErrorText`，并补 `Error:` / `IPC` / `stack trace` / 堆栈帧）。生成结果若是原始技术报错，改为显示温和的固定观察句（`corpus_fallback`），不把 `Error:`、`TypeError`、`IPC`、`timeout`、堆栈显示在卡片上。温和文案原样保留。
  - 迟到的观察结果：Reflection 已关闭或已进入 Wisdom 落地页时不再写入观察句。
  - 审计 `Escape` / `Skip`：`Escape` 经共享 `overlayEscapeStack` 关闭；`_finish()` 与 `_teardownDom()` 都会弹出该层并置空。最后一问的回声停留和 Wisdom 落地页上按 `Escape` 是既有设计（进入下一步 / 关闭），未改。`generate()` 抛错时原本就落到 `{ ok: false }` 再走固定观察句，没有把错误对象写进 DOM。
- **验证**：Reflection 相关定向单测 Node 24 与 Node 20.20.2 均通过；`test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 见打包回执。未跑 Playwright / 浏览器。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
