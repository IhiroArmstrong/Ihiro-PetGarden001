# fix/cold-start-late-overlay-interrupt

- 日期：2026-12-26（北京时间）
- 分支：`fix/cold-start-late-overlay-interrupt`
- 基准：`origin/develop` `9b1f8e4e3`（派单时 `ac62de000`；其后合入的提交未改冷启动时序文件）
- 来源：Testie T6 P2-2。冷启动引导出现偏晚：首页已经可以操作之后，开场层或「How would you like to be here today?」才弹出并打断操作。
- 未改 `ISSUE_LEDGER.md` 已有行；未 push、未开 PR、未标已验。

## 核对结论

延迟弹出仍然存在。

- `main.js` `maybeOfferColdStartGoalCard()`（约 6931–6950）在首卡仲裁通过后才 `coldStartOpeningStageUI?.open()`。
- 首次访问白天会播欢迎序列（注释约 6.5s）。`welcomeSequencePlaying` 会挡住首卡（`overlaySlotArbitration.js` `collectFirstCardBlockers`）。欢迎结束后 `scheduleFirstCardOffers(CAPCUT_DISSOLVE_MS + 250)`（约 1250ms）；若仍被挡，每 4000ms 再试。
- `#loading-mask` 在下一帧就揭开（`scheduleLiftLoadingMask`，约 7024），早于延迟开场。
- 首页 chrome 只在 `body.ft-opening-stage-active` 时隐藏并 `pointer-events: none`，该类只在开场 `open()` 时加上。
- 场景文档 R1-S11a 仍写明：开场出现前约 4 秒内可进入 Morning Ritual；6–8 秒内可打开 Why Samatia 等面板。`#2620` / `#2632` 只处理仪式后补弹、以及延迟开场盖住已打开面板，没有取消「首页先可操作、开场后到」。
- `#2657` 只把取向卡接到开场结束之后，且同步打开；没有改 `main.js` 的延迟出卡。

## 修复

不提前打开开场舞台，避免和欢迎序列抢同一个精灵通道。在产品壳首次仍欠开场时，bootstrap 给 `body` 加上 `ft-opening-stage-pending`，用与开场舞台相同的首页 chrome 选择器把 chrome 隐藏并关掉指针事件，并在捕获阶段拦住落在这些 chrome 上的 click / pointerdown / keydown。

释放时机：开场舞台真正打开（随后由 `ft-opening-stage-active` 继续隐藏 chrome），或开场已不再欠（已看过、或仪式/练习开始后写入 seen）。实验室壳（无 `product=1` / `mode=product`）不加这层，因为那里不会自动出首卡。

开场结束后取向卡仍由 `offerOrientationCardAfterOpeningStage` 同步打开，中间不会把首页交还给用户。

## 改动文件

- `src/ui/ColdStartOpeningStageUI.js`
- `src/ui/coldStartOpeningStageBootstrap.js`
- `src/ui/coldStartOpeningStagePendingHold.test.js`
- 本记录

未改 `main.js`、`CustomRitualsLibraryPanelUI.js`、locale 基础字典、`package.json`。
