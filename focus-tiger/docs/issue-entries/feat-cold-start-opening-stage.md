# feat/cold-start-opening-stage

- **日期**：2026-12-25
- **分支**：`feat/cold-start-opening-stage`（基线 `origin/develop` `39190f77a`）
- **背景与 PO 拍板**：Armstrong 于 2026-12-25 00:45 拍板选项 A + 可替换片源解耦：首次冷启动不再弹出 `#why-samatia-deck-card` 封面卡片，也不在演完后自动弹出 5 页 `Why Samatia` 卡片，改为全屏无框小老虎三拍舞台表演（`What Makes Us Human Is Still Within Us.`），演完或跳过直达干净主界面。原 5 页 `Why Samatia` 卡片保留在 `?` 菜单内手动打开（无语音），并在 `?` 菜单内新增「重播开场 / Replay opening」。
- **实现摘要**：
  - 新增 `src/core/coldStartOpeningStageConfig.js`：抽象三拍编排配置（`DEFAULT_COLD_START_OPENING_SEQUENCE`）与可替换媒体源适配器（`createSpriteOpeningMediaAdapter`），将动画序列/片源与字幕/语音/跳过/落幕状态机完全解耦。
  - 新增 `src/ui/ColdStartOpeningStageUI.js`（`#cold-start-opening-stage`）与 `src/ui/coldStartOpeningStageBootstrap.js`：表演期间通过 `body.ft-opening-stage-active` 柔和隐去首页 chrome，口号分两拍淡入于上方视觉安全区（不遮挡小老虎脸、嘴与胸口），右下角极淡 `Skip`；点击 `Skip`、按 `Esc`（接入 `overlayEscapeStack`）或点击空白舞台均立即停声、回归 `idle-breathing` 并平滑进入主界面。
  - 更新 `src/main.js`、`src/ui/whySamatiaDeckBootstrap.js`、`src/ui/OnboardingHintsUI.js`、`src/locales/slices/help-center.json`、`src/core/homeYinGreetingColdStartHold.js`、`src/ui/homeLayoutV2IdleRecede.js`、`src/core/overlaySlotContractRegistry.js`、`src/core/overlayUiSurfaceContract.js`、`docs/Z_INDEX.md`。
  - 更新 `src/core/whySamatiaDeckColdStartWire.test.js` 并新增 `src/ui/ColdStartOpeningStageUI.test.js` 覆盖三拍编排、回退 `dormant-wake`、TTS 与唇形同步协作、Skip/Esc/空白点击即停、首次持久化只播一次、`?` 手动重播不改写首次标记及可替换片源适配器解耦。
