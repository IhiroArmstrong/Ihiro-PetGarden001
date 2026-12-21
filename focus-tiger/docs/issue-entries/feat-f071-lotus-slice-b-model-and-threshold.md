---
ledger: 荷花成长 · Slice B（满 15 后结晶金环；禁止占位金线圈凑数）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/f071-lotus-slice-b-model-and-threshold · T123 莲花池 Slice B 结晶金环模型（Relates to #640）

基于 origin/develop 16e75567f。Armstrong 2026-12-21 拍板方案 A。未 push、未开 PR、不标已验。不改 ISSUE_LEDGER.md 已有行。

## 改动

| 文件 | 改动 |
|---|---|
| src/core/lotusPondMath.js | 新增 lotusFullRingMinutes()、lotusCrystalRingStepMinutes()（均取 thresholdMinutesForBloom(getLotusRingCapacity())，默认 575）、常量 LOTUS_POND_FULL_RING_MINUTES、LOTUS_CRYSTAL_RING_STEP_MINUTES、crystallizedRingCount()、crystallizedRingProgress()。既有导出不变。 |
| src/core/LotusPondStore.js | 新增只读 getCrystallizedRingCount()、getCrystallizedRingProgress()、getCrystalRingsSnapshot()。存储结构不变。 |
| src/ui/LotusPondChrome.js | 新增预留挂载 id LOTUS_CRYSTAL_RING_MOUNT_ID、LOTUS_CRYSTAL_RING_ART_SRC 与只读 lotusCrystalRingMountState()；不创建 DOM，零占位图形。 |
| src/core/lotusPondMath.test.js、src/core/LotusPondStore.test.js | 补 Slice B 定向单测。 |
| src/ui/lotusCrystalRingMount.test.js | 新增：挂点只读、真图缺席时零占位。 |
| docs/PROCESS.md L267、L742、L1077；docs/TEST_TRACKER.md L70 | 旧「满 12」改「满 15」；L70 同行的「第 12 朵出生」「qaLotusBlooms=11」「11 朵已在…第 12 朵」同步改为第 15 朵 / 14，保持该行自洽。未改状态列。 |
| docs/task-briefs/task-t123-lotus-pond-crystallized-rings.md、docs/task-entries/t123-lotus-pond-crystallized-rings.md | T123 正式 Brief 与任务条目。 |

## 口径

- 0..574 → 0 枚；575..1149 → 0 枚；1150 → 1 枚；1725 → 2 枚；负数 / NaN / 非有限 → 0。
- 进度：未满 575 时 unlocked false，minutesRemainingForNextRing = (575 − mins) + 575；满 575 后 unlocked true。

## 未做

- 金环真美术 lotus-crystal-ring.png 与 Where you are 展示。
- 未跑 e2e；未改 main.js。
