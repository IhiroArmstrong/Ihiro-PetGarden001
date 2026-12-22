---
ledger: 尹角色精灵适配、缩放、披风变体与口型同步 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/character-sprite-fit-zoom-cloak-and-lipsync-edge-guard

基线：`origin/develop` `70a70b703`。只新增离线单测与本条目，未改业务源码。纯 Node、零 Chromium、不联网。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/character/cloakVariant.js` | 未发现真实 P1/P2。未知值、`__proto__` / `constructor` / `toString`、大小写不符、空值一律归一为 classic；常量表已冻结；`resolveWellnessDayBand` 对非 Date / Invalid Date 回退 day，06:00 / 10:00 / 23:00 边界正确。小观察：自定义 random 返回 NaN 时 `NaN < 0.5` 为 false，落到 starlight；结果仍是合法变体，默认 `Math.random` 不会出现，未改。 |
| `src/character/spriteDisplayFit.js` | 未发现真实 P1/P2。`containRect` 对 0 / 负 / NaN / ±Infinity / 非数字返回零框；`computeSpriteDisplayTransform` 对退化源画幅、退化容器、缺失 content、非有限 content 坐标、退化 reference 一律回退 identity，不输出 NaN；非法 `scaleMul` 回退 1；CSS 输出拒绝非有限值。小观察：导出的 `contentScreenRect(null, …)` 或 fit 缺 content 时会抛错，但它只在 `computeSpriteDisplayTransform` 内部、判空之后调用，仓内无其他调用方，未改。 |
| `src/character/spritePlaybackZoom.js` | 未发现真实 P1/P2。帧索引钳到 [0, n-1]，非有限索引按 0；0 / 负 / 非有限帧数按单帧返回 `from`；非有限 `from` / `to` 返回 1。调用方 `SpriteSequencePlayer` 也已把非有限 zoom 归一为 1。 |
| `src/character/yinLipSyncRange.js` | 未发现真实 P1/P2（与既有 `yinLipSyncEdgeGuard.test.js` 结论一致）。负 / NaN / Infinity 位置与长度、非 range 阶段、`ok:false`、畸形 JSON 均返回 null；退化 range 映射为 closed；未知 prevShape 仍只产出三种合法口型；防抖拒绝非有限 now、容忍非法间隔、丢弃时钟回拨。 |
| `src/character/yinLipSyncController.js` | 未发现真实 P1/P2。空文本 / 零长度 range 回到 closed，畸形 range 不改口型；时钟返回 NaN 时 range 被防抖拒绝，结束后无残留定时器；非有限 debounce / pause 参数不抛错，stop 后定时器清空；lifecycle 抢占新句会重置口型与 cadence，旧句 id 的 stopped 被忽略，新句 done 后覆盖层卸载、定时器为 0；异常 lifecycle 载荷不抛；退订函数抛错被吞；注入的 `getStage` 抛错后 stop / dispose 仍能清理。小观察：`getYinLipSyncFramePaths(null)` 会抛错（默认参数只对 undefined 生效），仓内无此调用，未改。 |
| `src/character/yinLipSyncBootstrap.js` | 未发现真实 P1/P2。无 document 时导入为 no-op，不创建单例；`initYinLipSync` 幂等，reset 后可重建新单例。 |

## 新增单测

- `src/character/spriteFitZoomCloakAndLipSyncEdgeGuard.test.js`（27 条）

未标已验，待人工确认。
