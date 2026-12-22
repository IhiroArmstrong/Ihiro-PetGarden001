# test/timer-and-ritual-runner-edge-guard — 计时器 / 呼吸节律 / 自定义练习运行器状态机边界审计补测

- 日期：2026-12-22（Asia/Shanghai）
- 基线：origin/develop `205b6b402`
- 分支：`test/timer-and-ritual-runner-edge-guard`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

## 审计模块

| 模块 | 结论 |
| --- | --- |
| `src/core/FocusSession.js` | 无真实 P1/P2。目标分钟对 0 / 负数 / NaN / Infinity 回退或夹在 1–90；pause / resume / stop 重复调用幂等；stop 后 resume 不会复活会话；暂停中时钟回拨时已计时长保持冻结且不为负；后台休眠跨过目标只会使 `hasReachedTarget` 为 true，`getFocusLevel` ≤ 1。 |
| `src/core/openEndedFocus.js` | 无真实 P1/P2。畸形持久化会话、非有限时间返回 0；24h 硬上限、跨午夜、重启不计入死区间已有覆盖，本次补锁畸形输入。 |
| `src/core/customRitual/customRitualPlayback.js`（+ controller） | **发现 2 个真实 P2**（见下），已最小修复。完成回调只触发一次；Leave 后迟到 tick 不再推进或完成；时钟回拨不会提前结束静默步骤；controller 重启 / 离开会清掉 interval，不残留定时器。 |
| `src/components/breath-pacer/breath-engine.js` | 无真实 P1/P2。完成后继续 tick 不再触发 complete；重复 stop 安全；重启会替换旧 timer；pause / resume 重复点击幂等。 |

## 发现并修复的 P2

1. **呼吸 rounds 无上限导致内存耗尽崩溃**：schema 的 `rounds` 只校验 ≥1，没有上限；编辑器数字输入也没有 max。保存 `rounds: 5e7` 的练习后，`expandBreathPhases` 会为每一轮展开相位对象，实测 Node 堆涨到约 4 GB 后 OOM 退出。
   - 修法：`expandBreathPhases` 将 rounds 夹到 `CUSTOM_RITUAL_PLAYBACK_MAX_BREATH_ROUNDS = 10_000`（远超任何真实练习）。
2. **静默步骤间隔铃循环可能卡死主线程**：间隔铃用 `while` 逐个补响。`intervalBellSec` 为极小正小数（如 1e-9，来自异常数据）时，一次 tick 循环数十亿次，实测 30s 仍未返回；保存的超大 `durationSec` 配 1s 间隔时，一次 tick 会回调近 10 亿次铃。
   - 修法：直接算出应响到的序号并跳过计数，单次 tick 最多补响 3 声；正常节奏（如 10s 静默、每 3s 一响 → 3s / 6s / 9s，结束时不响）保持不变。

## 观察（非 bug / 未改）

- 呼吸步骤按相位逐个推进：后台长时间跳秒后，每次 tick 只前进一个相位，且相位起点重置为当前时间，因此不会跳过剩余呼吸相位，而是按真实时间继续。这属于保守行为，不是卡死。
- 暂停期间时钟回拨时已计时长保持冻结；resume 后重新以墙钟为准，可能回落到较小值，但始终 ≥ 0 且非 NaN。以墙钟为真值是既有设计。

## 测试

- 新增 `src/core/timerAndRitualRunnerEdgeGuard.test.js`：15 项，全部通过。
- 既有相关单测（FocusSession / openEndedFocus / customRitualPlayback / customRitualCompletion / customRitualPracticeCredit / breath-engine / MicroRitual）连同新增共 80/80 通过。
- `npm run check:bundle-prepush`：8/8 通过。
