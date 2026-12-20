# D5 底栏轻入口与 4 项旅程菜单 · Mac 宽屏模拟人工点击测试 · 2026-12-20

- 整理：Coordie-协调员&总管 · 导出日期 2026-12-20（上海时间）
- 建议入仓路径：`focus-tiger/docs/qa/d5-journey-menu-sim-test-2026-12-20.md`
- 关联：PR [#2304](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2304)（`feat/growth-journey-d5-journey-menu-k3`，`[UI] D5 quiet journey-strip menu after three practice days`），已合入 `develop` `60e60fb01`；PR 关联写法 `Relates to #1520`（避免合并时自动关闭 Epic #1520）
- 截图（不入 git）：`/workspace/d5-sim-shots/d5-sim-0day.png`、`d5-sim-menu.png`、`d5-sim-explain.png`、`d5-sim-lotus.png`、`d5-sim-honesty.png`、`d5-sim-paper.png`（共 6 张，已逐张查看）
- 性质：Mac 宽屏模拟人工鼠标点击测试。**模拟测试 ≠ 账本人工验收已通过。**

---

## 1. 测试环境

| 项 | 内容 |
|---|---|
| 被测版本 | `develop` `60e60fb01`（PR #2304 合入后，共享电脑同步到最新 develop） |
| 视口 | 1280×800（Mac 宽屏） |
| 入口 | `/?product=1`（小写 `product`，产品壳，不显示实验室调试面板） |
| 被测功能 | 成长旅程底栏在练习满 3 天后出现的轻入口 `A quiet note`，以及点开后的 4 项菜单 |

## 2. 总体结论

**通过，附 2 处轻微体验反馈待打磨。** 入口显隐、4 项菜单展开、第 1 项说明卡、第 3 项补登时长选择都正常，无控制台或页面报错，排版整洁。第 2 项和第 4 项各有一处「点了之后看不出变化 / 没滚到位」的反馈缺口。

## 3. 逐项结果

| 检查点 | 结果 | 说明 | 截图 |
|---|---|---|---|
| 0 天：入口隐藏 | 通过 | 没有练习记录时，底栏不显示 `A quiet note` | d5-sim-0day.png |
| 3 天：轻入口可见 | 通过 | 练习满 3 天后底栏出现 `A quiet note` | d5-sim-menu.png |
| 4 项菜单展开 | 通过 | 点轻入口后 4 项菜单干净展开，无遮挡、无错位 | d5-sim-menu.png |
| 第 1 项：刻度说明卡 | 通过 | 说明卡正常打开，内容清晰 | d5-sim-explain.png |
| 第 2 项：Lotus and practice marks | 有体验缺口（见 4.1） | 没有任何练习印记时（`awarded === false`），菜单关闭后画面没有可见反馈 | d5-sim-lotus.png |
| 第 3 项：Honesty 补登时长选择 | 通过 | 经正式构建常驻的 `window.__honestyCheckInUI.showDurationChoices` 打开 `#honesty-check-in` 时长选择，显示正常 | d5-sim-honesty.png |
| 第 4 项：Seven-day look and Practice Paper | 有体验缺口（见 4.2） | 滚到观察纸时正文仍在首屏下方，需要再手动滚动 | d5-sim-paper.png |
| 控制台 / 页面报错 | 通过 | 无报错 | — |
| 排版与样式 | 通过 | 宽屏布局整洁，菜单与卡片位置正常 | — |

### 四维测试结论
- **是否可接受**：可以接受，建议先补上 2 处轻反馈再做人工验收。
- **Bug 检查**：未发现功能性 bug；入口显隐、菜单与两项卡片 / 时长选择均按预期工作。
- **体验问题**：2 处（第 2 项无印记时无反馈；第 4 项观察纸正文未滚入视野）。
- **UI 排版与样式检查**：菜单、说明卡、时长选择卡排版整洁，无重叠或溢出。

## 4. 两处体验发现（已交 Grokie 安排修复）

Armstrong 选择方案 A：把这两处小打磨交给 Grokie，安排空闲修复 Bot 在 `homeLayoutV2JourneyMenu.js` 上打一个 `.bundle`。

1. **第 2 项 `Lotus and practice marks`**：当 `awarded === false`（例如练习 3 天、还没出现第一个练习印记）时，静默回退到本来就可见的左栏，菜单关闭后没有任何可见反馈，用户会以为没点上。
2. **第 4 项 `Seven-day look and Practice Paper`**：使用 `scrollIntoView({ block: 'nearest' })`，观察纸正文仍留在首屏下方，需要用户再手动往下滚。

## 5. 附：D5 本地开发 / E2E 防卡顿复盘规则

D5 接线阶段曾因接线到仅 DEV 存在的调试钩子、本地 e2e 跑默认双 project（chromium + local-acceptance）导致重复全量 build 与双倍跑测而拖慢。复盘后形成 5 条硬规，已写入共享技能 `token-cost-and-pr-merge-pacing` §4，要点：
1. 接线前先 30 秒核对正式构建的 window / UI 契约（例如补登认正式常驻的 `__honestyCheckInUI.showDurationChoices`，不用仅 DEV 的 `__honestyCheckIn`）。
2. 先写单测锁住正式路径（含 DEV 钩子缺席分支），再跑浏览器 e2e。
3. 本地 e2e 必须加 `--project=chromium` 单项目定向跑。
4. 一轮失败立刻停下改契约 / 单测，不连续多轮全量 build + e2e 碰运气。
5. 接近探索预算上限时先交付文字快照与下一步，不起长 e2e。

## 6. 归档时补充（2026-12-20 下午，导出时核对 git）
- 2026-12-20 12:17（上海时间）`develop` 合入 [PR #2308](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2308)（`713607866`，`fix/d5-journey-menu-empty-imprint-and-paper-scroll`）：第 2 项在没有任何已获印记时改为显示温和提示 `JOURNEY_MENU_IMPRINT_EMPTY`（EN/ZH/JA）并带 Close；第 4 项改为 `scrollIntoView({ block: 'start', behavior: 'auto' })`（平滑滚动会被左栏滚动保持钉住）。该修复记录状态为「待人工测试」。
- 2026-12-20 12:57（上海时间）合入 [PR #2322](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2322)（`d46bb9cc5`）：方向卡 D5 二级菜单与底栏 D5 的 4 项统一，解锁门槛统一为「完成练习 ≥3 次 或 练习日 ≥3 天」。
- 以上合入后的画面效果未在本报告中复看；仍待 Armstrong 人工确认。
