---
ledger: "T151-K2d Quiet Wisdom 静态壁纸离线 PNG 渲染器"
kind: progress
status: 待合入
updated: 2026-12-29
---

# T151-K2d Quiet Wisdom 静态壁纸离线 PNG 渲染器（2026-12-29，Asia/Shanghai）

分支 `feat/t151-k2d-quiet-wisdom-wallpaper-png-renderer`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增 3 个文件，未改任何既有文件；未推送，未开 PR，未标已验。

## 内容

- `focus-tiger/src/core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.js`：离线渲染 16:10 暖宣纸静态壁纸 PNG。
  - 入参 `{ palette = 'warm-rice', margin = 'balanced', quote = '', attribution = '', locale = 'en', width = 2560, height = 1600, canvasFactory }`。
  - 配色 `warm-rice | morning-mist | soft-parchment`，留白 `generous | balanced | compact`（横向内缩分别为宽度的 16% / 11% / 7%，与 K2c 卡片预设一致）；非法值温和回落到默认。
  - 尺寸默认 2560×1600；可配置 16:10。非 16:10 或非法尺寸回落默认；小于 640×400 或大于 7680×4800 时按 16:10 夹紧。#2891 本身只要求 PNG 宽高为正且不超过 2^31−1，这里的上下限是为了保证画布可分配、体积远低于上限而设的实用边界。
  - 画面：暖纸渐变底、柔光、轻微暗角、确定性纸纹、细内框；居中静语（英文按词换行，日文/中文按字换行并避免标点出现在行首），字号自适应；下方细分隔线加小暖色印章点缀，再接一行淡色署名。
  - 输出 `{ ok: true, dataUrl, base64, bytes, byteLength, width, height, mimeType: 'image/png', palette, margin, locale, lines }`。
  - 输出前校验 PNG 签名与块结构/CRC，并剔除 tEXt / zTXt / iTXt / eXIf / tIME 等元数据块；超过 #2891 的 16 MiB 上限返回 `{ ok: false, reason: 'png-too-large' }`。
  - 无 canvasFactory 且无 `document.createElement('canvas')` 时返回 `{ ok: false, reason: 'canvas-unavailable' }`；canvasFactory 抛错或绘制异常返回 `{ ok: false, reason: 'render-failed' }`，不抛出、不泄露底层堆栈。
  - 不引用 `src/ui/`，不读写 localStorage，不联网。源码英文串不含宗教词，不含 Badge。
- `focus-tiger/src/core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.test.js`：15 例定向单测。

## 未做

- 未接入 K2c 卡片、K2b 桥接或桌面主进程；正式接线待相关包合入后另刀处理。

## 验证

- Node v24.24.0 与 v20.20.2：本文件单测 15/15；连同 `enUiNonReligiousCopyGuard.test.js`、`samatiaUserFacingResidualScan.test.js` 共 32/32；#2891 `desktop/wallpaperStore/wallpaperStore.test.js` 29/29。

## 原始需求对照

需求原文：「T151-K2d（Quiet Wisdom 静态壁纸离线 PNG 渲染器，把卡片预设与静语直接渲染为符合 #2891 契约的 16:10 暖宣纸 PNG）」。本刀完成渲染器与单测；真实浏览器 canvas 出图效果尚未实拍，合入并接线后仍需反向核对。
