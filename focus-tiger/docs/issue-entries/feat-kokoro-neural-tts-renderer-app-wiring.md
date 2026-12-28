# Kokoro-82M 渲染层最终接线：神经语音播音与阿寅三帧口型（feat/kokoro-neural-tts-renderer-app-wiring）

- 日期：2026-12-28（北京时间）
- 分支：`feat/kokoro-neural-tts-renderer-app-wiring`
- 基准：`origin/develop` = `3b0bf4154`（含 `#2808` 渲染层适配器与 `#2816` 主进程接线）
- 状态：待人工验收（不标已验）。真实 Kokoro 朗读、24 kHz 播放与口型联动留给 macOS Electron 真机验收。

## 改动

| 文件 | 内容 |
|---|---|
| `src/ui/neuralTtsRendererAppWiring.js`（新增） | `wireNeuralTtsRendererPlayback(options)`。读取 `window.desktopShell.systemTts.onNeuralTtsAudio`（兼容别名 `onNeuralAudio`），组合 `createNeuralTtsRendererAdapter` 与 `createNeuralTtsPcmPlayer`。播放器回调的原始口型 `closed \| slight \| half` 在适配器把 `slight` 归一成 `half` 之前交给阿寅叠层，避免丢帧；`open` / `wide` 映射到叠层最宽帧 `half`。播放结束（适配器回到 idle）释放叠层，回到静态闭口。系统语音 lifecycle `stopped`、桥接 `onStatus` 的 stop / stopped / cancelled、以及关闭「Yin speaks with you」时调用适配器 `stop()` 并回落静态闭口。自然结束 `done` 不打断仍在播放的 PCM。`pagehide` / `beforeunload` 调用幂等 `dispose()`：退订、销毁播放器、回落静态嘴型。无桌面桥或没有神经音频订阅时静默 no-op，不创建播放器 / AudioContext。 |
| `src/character/yinLipSyncBootstrap.js` | 产品壳入口（`index.html` 已加载）在 `initYinLipSync()` 之后调用接线，不增加 `src/main.js` 行数。接线异常被吞掉，不阻断启动。 |
| `src/character/yinLipSyncController.js` | 新增 `applyExternalMouthShape(shape)` 与 `releaseExternalMouth()`。神经播放占用嘴型期间，机械交替、逐词 range、以及 lifecycle / status 的自然 `done` 不抢走或卸掉叠层；显式 stop / cancel 仍闭口并卸载。 |
| `src/ui/neuralTtsRendererAppWiring.test.js`（新增） | 7 例：有桥播放并驱动 slight / half、结束回静态闭口；`onNeuralAudio` 别名；stop / 静音 / 状态 stopped 立即停止且 `done` 不误停；pagehide 退订、销毁、幂等；无桥 no-op 且不创建播放器；真实控制器叠层映射与 lifecycle done 保持叠层；bootstrap 源码守卫。 |
| `docs/issue-entries/feat-kokoro-neural-tts-renderer-app-wiring.md`（新增） | 本记录。 |

未改 `desktop/*`、`src/main.js`、`ja.json`、`en.json`、`zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 口型映射

- 播放器 / 叠层：`closed` → `closed`，`slight` → `slight`，`half` → `half`。
- 适配器词汇若直接到达：`open` / `wide` → `half`（叠层没有单独的 open 帧）。
