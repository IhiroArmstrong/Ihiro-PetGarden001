---
id: t123-lotus-pond-crystallized-rings
kind: feature
status: 方案 A 模型刀已实现（本地 bundle，未 push）· 金环真美术与 Where you are 展示待后续
updated: 2026-12-21
---

T123：莲花池 Slice B 结晶金环（来源 F-071）。Brief 见 [task-t123-lotus-pond-crystallized-rings.md](../task-briefs/task-t123-lotus-pond-crystallized-rings.md)。Relates to #640。

Armstrong 2026-12-21 拍板方案 A：满 15 朵（575 分钟）后每 575 分钟结晶 1 枚金环，rings = max(0, floor((lifetimeMinutes − 575) / 575))；纯函数推算，不新增持久字段；禁止占位金线圈，真图 lotus-crystal-ring.png 到位前不渲染。

本刀：lotusPondMath.js 新增 crystallizedRingCount / crystallizedRingProgress 及门槛、步长常量；LotusPondStore 新增只读 getCrystallizedRingCount / getCrystallizedRingProgress / getCrystalRingsSnapshot；LotusPondChrome 预留只读挂载描述（零 DOM）；PROCESS.md L267/L742/L1077 与 TEST_TRACKER.md L70 的旧「满 12」改为「满 15」。未改 main.js、ISSUE_LEDGER.md。
