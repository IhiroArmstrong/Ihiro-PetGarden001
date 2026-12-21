---
ledger: 阿寅试播素材 magicGoldenStars 改为单轮 pingpong 正放+倒放，播完回归呼吸待机
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/magic-golden-stars-pingpong

状态：**跟进中**（未标已验）。基线 `origin/develop` `2243588c0`（当前 `origin/develop` `3c3b2a210` 仅多 `docs/STATUS.md` 自动刷新）。单提交 `.bundle`，未 push、未开 PR。未改 `ISSUE_LEDGER.md`，未动任何 PNG 素材。

## 背景
Armstrong 在 `http://127.0.0.1:5173/` 右侧「入库素材（逐条试播）」验收 PR #2386 三条阿寅动画：`lotusRisingHalo` 通过，`haloSmileBreathBow` 基本可接受；`magicGoldenStars` 偏短（约 3.75s）且 `holdLastFrame: true` 停在末帧，像卡在半途。已同意改为单轮 `pingpong` 正放→倒放自然收爪，播完回归呼吸待机。

## 核对结论
- `SpriteSequencePlayer.js` 原先只读 `options.maxCycles`，**不读** `def.maxCycles`。
- 调试面板 `_playDebugSequence` 对 `pingpong` 清单只传 `loop/loopMode/holdLastFrame: false`，不传 `maxCycles`，也不回 Idle。
- 因此只改 manifest 不够：会变成无限 pingpong 循环。

## 改动
- `src/character/spriteManifest.js`：`magicGoldenStars` 改为 `loop: true, loopMode: 'pingpong', maxCycles: 1, holdLastFrame: false`。
- `src/character/SpriteSequencePlayer.js`：`rawMaxCycles = Number(options.maxCycles ?? def.maxCycles)`，调用方显式传入优先。其余清单均未声明 `maxCycles`，默认行为不变。
- `src/core/EmotionController.js`：`_playDebugSequence` 的 pingpong/forward 分支，仅当清单声明 `def.maxCycles > 0` 时透传 `maxCycles`，并在 `onComplete` 调 `_returnToIdleBaseline({ returnCrossFadeMs: 0 })` 回呼吸待机；未声明的循环素材仍按定义无限循环试播。
- `src/character/SpriteSequencePlayer.test.js`：新增 1 条定向单测，覆盖 manifest 字段、按调试面板参数播放时读到 `def.maxCycles`、帧序为正放 0→29 再倒放 28→0、单轮后结束且不卡末帧、显式 `maxCycles` 优先、无 `maxCycles` 的 pingpong 仍循环。
- `src/character/yin3CleanSpriteSequences.test.js` 只断言注册、帧数、尺寸与中文标签，无旧 loop/hold 断言，无需改。

## 验证
定向单测与 `npm run check:bundle-prepush` 结果见提交说明 / 回报。未做浏览器点播，待 Armstrong 在 5173 调试面板复看。
