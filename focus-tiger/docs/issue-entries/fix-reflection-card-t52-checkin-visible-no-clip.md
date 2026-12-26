# fix/reflection-card-t52-checkin-visible-no-clip

- **日期**：2026-12-26
- **分支**：`fix/reflection-card-t52-checkin-visible-no-clip`（基线 `origin/develop` `775a85dcb`）
- **背景**：Testie 批次 T5b P1-1（`/workspace/docs-backfill-2026-12-26/testie-batch-t5b-focus-finish-checkin-2026-12-26.md`）。1 分钟静坐自然结束后，Reflection 卡片出现免费本机 AI 试用入口「Try an on-device AI response (first 3 free)」。报告认为 T52 结束自评「Right now, which feels closer? Ease / Restless / Tired / Skip」被裁在卡片滚动区下方，且约 10 秒后自动消失，两轮都没点到 Ease，`focus-tiger.awaken-check-ins.v1` 未写入。
- **坐标复核**：T5b 第 1 轮在自评仍挂载时记录了布局：卡片 rect `y=366, h=468`（底边 834），自评 rect `y=667, h=66`（底边 733），按钮 Ease 底边 734。自评行底边距卡片顶 367px，低于卡片内容可视底（468 − 底内边距 16 = 452）。因此在 1440×900、试用入口已显示时，自评行本身仍在卡片折线之上。`scrollable: true` 对应的是自评下方的首启提示与底部引言超出，不是自评按钮本身。两轮截图都拍在自评自动消失之后，画面只剩 Skip / Continue 与底部引言，容易被看成裁切。1280×800 的宽屏上限是 `min(52vh, calc(100dvh - 76px - 300px))` = 416px，同一偏移 367px 仍低于可视底约 400px，自评行仍在折线之上；其下的首启提示底边偏移约 417px，在 1280×800 会贴边或略被裁。
- **改动**：
  - `focus-tiger/src/ui/TigerReflectionMoment.js`：宽屏 v2 样式在 `#awaken-check-in` 挂进卡片时，把上限从 52vh 提到 `min(56vh, calc(100dvh - 76px - 270px))`（1440×900 → 504px，1280×800 → 448px），并把卡片上下内边距、时长行、意图回声、收益提示、试用入口、页脚上边距和结束自评自身的上边距/上内边距收紧。只在结束自评挂载期间生效；自评消失后回到原来的 52vh。不删文案和控件。保留 #2690 的进度点 `aria-hidden` 与观察句兜底。窄屏 v2 的 52vh 与内联 36vh 字符串不变。结束自评仍插在 Q&A 页脚之后、底部引言之前。
  - `focus-tiger/src/ui/AwakenCheckInUI.js`：结束自评自动消失从共享的 `AWAKEN_AUTO_DISMISS_MS`（10s）改为 `AWAKEN_END_CHECKIN_AUTO_DISMISS_MS = 30_000`。中途自评和其他邀请仍用 10s。现有单测锁的是中途自评 `tick(10_000)` 后消失，以及 `AWAKEN_AUTO_DISMISS_MS === 10_000`，没有锁死结束自评必须 10s，因此只放宽结束阶段。
  - 新增 `focus-tiger/src/ui/reflectionCardT52CheckinVisible.test.js`：锁定宽屏在自评挂载时的高度预算（1440×900 与 1280×800 的可视底高于 T5b 实测自评底边偏移并留余量）、试用入口仍在、页脚后挂载顺序；点击 Ease / Restless / Tired 写入 `focus-tiger.awaken-check-ins.v1`；结束自评 10s 时仍在、30s 时消失；中途自评仍在 10s 消失。
- **验证**：相关 Reflection / awakenCheckIn 定向单测 Node 24 与 Node 20 通过。未跑 Playwright / 浏览器。未推远端、未开 PR、未标人工已验。
- **状态**：代码已完成并本地验证；不能标已验。
