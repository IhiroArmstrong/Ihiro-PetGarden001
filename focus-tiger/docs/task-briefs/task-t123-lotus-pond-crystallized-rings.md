# Task Brief · T123 莲花池 Slice B 结晶金环（纯推算模型）

> **状态**：**方案 A 已拍板 · 模型刀已实现（本支）**（PO Armstrong 2026-12-21 拍板方案 A）· 本刀不含金环美术与展示。  
> **代号**：**T123**（Coordie 锁定编号；来源 F-071，PROCESS.md「荷花成长 · Slice B」）。  
> **关联**：PR 只写 **Relates to #640**，不写 Closes #640。  
> **分支**：feat/f071-lotus-slice-b-model-and-threshold  
> **相邻**：状态片 [t123-lotus-pond-crystallized-rings.md](../task-entries/t123-lotus-pond-crystallized-rings.md) · 过程片 [feat-f071-lotus-slice-b-model-and-threshold.md](../issue-entries/feat-f071-lotus-slice-b-model-and-threshold.md) · 上限 12→15 记录 [fix-5173-lotus-capacity-15.md](../issue-entries/fix-5173-lotus-capacity-15.md) · [task-lotus-pond-into-where-you-are.md](./task-lotus-pond-into-where-you-are.md)。  
> **不是**：纪念环境细节（小香炉 / 蒲团刺绣 / 灯笼茶盏）、金环美术出图、Where you are 金环渲染。

## 一句话

莲花池满 15 朵（终身 575 分钟）之后，每再累计 575 分钟结晶 1 枚金环。金环数由终身分钟纯函数推算，不新增持久字段；真美术 lotus-crystal-ring.png 到位前不渲染任何金环，也不画占位金线圈。

## 1. 已拍板口径（Armstrong 2026-12-21 · 方案 A）

1. **触发门槛对齐 15**：Slice B 从第 15 朵阈值 **575 分钟**起算，取代旧文档「满 12」。
2. **每枚金环 575 分钟**：满 575 分钟后，每 **575 分钟**结晶 1 枚：rings = max(0, floor((lifetimeMinutes − 575) / 575))。
3. **纯函数推算**：不新增持久存储字段，focus-tiger.lotus-pond.v1 结构不变；云备份按 lifetimeMinutes 取最大值合并后，金环数自动随之派生，零丢数。
4. **禁止占位金线圈凑数**：真美术 lotus-crystal-ring.png 到位前，UI 不渲染占位金线圈、CSS 圆环或假 SVG。
5. 方案 A：先落数据模型 + 只读挂点 + 单测；展示等真美术到位再做。

## 2. 现状（实查 origin/develop 16e75567f）

| 事实 | 出处 |
|---|---|
| 上限 LOTUS_POND_RING_CAPACITY = 15；实际生效值经 getLotusRingCapacity() | src/core/lotusPondMath.js |
| 步长：首朵 25 分钟；第 2–5 朵每 25；之后每 45。第 15 朵 **575** 分钟 | thresholdMinutesForBloom(15) = 575 |
| bloomCountForMinutes 永不超过上限；超出分钟仍累计在 lifetimeMinutes | lotusPondMath.js |
| 存储键 focus-tiger.lotus-pond.v1 只有 lifetimeMinutes、scoreEligibleLifetimeMinutes、scoreCapDayKey、scoreCapDayEligibleMinutes | src/core/LotusPondStore.js |
| 云备份合并对莲池取双方 lifetimeMinutes 最大值 | src/core/practiceBackup/practiceBackupCloudMerge.js |
| 持久莲花画在 Where you are 卡内 #growth-journey-lotus-row；Idle 不承载莲池 | src/ui/LotusPondChrome.js |
| 旧文档「满 12」：PROCESS.md L267、L742、L1077；TEST_TRACKER.md L70 | 本刀改为 15 |

## 3. 本刀实现

### 3.1 纯函数（src/core/lotusPondMath.js）

- lotusFullRingMinutes() / lotusCrystalRingStepMinutes()：都返回 thresholdMinutesForBloom(getLotusRingCapacity())，不另写死 575。
- 常量 LOTUS_POND_FULL_RING_MINUTES、LOTUS_CRYSTAL_RING_STEP_MINUTES（冻结默认值下均为 575）。
- crystallizedRingCount(lifetimeMinutes)：负数 / NaN / 非有限数归 0；0..574 → 0，575..1149 → 0，1150 → 1，1725 → 2。
- crystallizedRingProgress(lifetimeMinutes)：返回 { unlocked, ringCount, fullRingMinutes, stepMinutes, minutesIntoCurrentRing, minutesRemainingForNextRing, progressRatio }。未满 575 时 unlocked: false、minutesIntoCurrentRing: 0、minutesRemainingForNextRing = (575 − mins) + 575；满 575 后 unlocked: true，按当前这一枚的进度计算。

### 3.2 只读挂点

- LotusPondStore：getCrystallizedRingCount()、getCrystallizedRingProgress()、getCrystalRingsSnapshot()（返回 { crystalRings, crystallizedRingCount, crystallizedRingProgress }）。只读派生，不写存储。
- LotusPondChrome：预留挂载 id 常量 LOTUS_CRYSTAL_RING_MOUNT_ID = 'growth-journey-lotus-rings'、真图路径 LOTUS_CRYSTAL_RING_ART_SRC，以及只读描述函数 lotusCrystalRingMountState(progress)（artReady: false、rendersPlaceholder: false）。不创建任何 DOM。

## 4. 后续（不在本刀）

- 补产 lotus-crystal-ring.png：透明 PNG，建议 ≥256×256，水彩 / 手绘质感与 lotus.png 一致，呈莲花结晶成环的实体形态，不是空心线圈。
- 真图到位后，在 Where you are 的 #growth-journey-lotus-row 下方接预留挂载位渲染真图；出现时机沿用 releaseBirths()（MilestoneGlow / Celebrating 之后）。
- 纪念环境细节仍在 Backlog，另议。

## 5. 验收

- 定向单测覆盖边界 0、574、575、1149、1150、1725、负数 / NaN、下一枚进度、存储不增字段、云备份合并后派生金环数、挂点零占位。
- npm run docs:check 通过。
- 不标已验；人工验收由 Armstrong 决定。
