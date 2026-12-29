---
ledger: "#30 欧美主流社交媒体一键分享 K1 · 统一离线核心组件 + 3 个隐蔽问题修复"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #30 K1 统一离线社媒分享核心 + 3 个隐蔽问题修复（2026-12-29，Asia/Shanghai）

分支 `feat/social-share-k1-core-and-fixes`，基线 `origin/develop` @ `aa6ff1768b33927afe32dfe167f62b506d55ec4c`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。不 push、不开 PR。

盘点报告归档：[`docs/social-share-surfaces-inventory-2026-12-29.md`](../social-share-surfaces-inventory-2026-12-29.md)。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/socialShare/canvasPngExport.js` | 从 `dailyZenQuote.js` 抽出 `downloadCanvasPng`，新增 `canvasToPngBlob` / `downloadPngBlob` / `copyCanvasOrBlobToClipboard` / `exportCanvasPng` |
| `focus-tiger/src/core/socialShare/instagram4x5Composer.js` | Instagram 4:5（1080×1350）暖米纸底合成，contain 不裁切；页脚仅在 `includeFooter === true` 时绘制 |
| `focus-tiger/src/core/socialShare/socialShareIntent.js` | X / LinkedIn / Reddit / Threads 预填发帖 URL；严格 https 校验；桌面 `openExternal` 优先、回退 `window.open` |
| `focus-tiger/src/core/socialShare/index.js` | 统一动作：X/LinkedIn/Reddit/Threads（复制图片 + 打开发帖页）、Instagram 4:5（合成 + 复制 + 保存）、保存高清 PNG、复制图片 |
| `focus-tiger/src/ui/SocialShareSheetUI.js` | 统一轻分享弹层：预览、页脚开关（默认关）、平台与工具按钮、状态提示、×/Escape/背景关闭、焦点还原 |
| `focus-tiger/src/locales/slices/social-share.json` | 新增三语文案 |
| `focus-tiger/src/ui/socialShareK1.test.js` | 核心与弹层契约单测 |
| `focus-tiger/src/core/dailyZenQuote.js` | `downloadCanvasPng` 改为从共享模块再导出，原调用方不变 |
| `focus-tiger/src/core/saveMustardSeedSealImage.js` | 静思典藏印 `ca-01-…` 也能查到并导出 |
| `focus-tiger/src/ui/quietRoomPostcardSheet.js` / `quietRoomPostcardExport.js` | 明信片 `twinsology.com` 页脚默认关闭，可手动开启 |
| `focus-tiger/src/core/customRitual/customRitualShareClient.js` | 打包 Mac App（`focus-tiger:` / `file:`）下分享链接统一为 `https://twinsology.com/share.html?practiceShare=…` |

## 行为

- 全程离线：零云端上传、零第三方 API、零新增 localStorage 键。分享完全由用户主动发起。
- 页脚 `Made with Samatia · twinsology.com` 默认关闭，用户可手动开启；预览随开关刷新。
- 按钮沿用 `buttonStyles.js`：保存高清 PNG 为暖赭金主按钮，其余为暖米毛玻璃次按钮。
- 弹层使用已登记的 `Z.SUPPORT_MODAL`，绝对定位，与 T140 明信片弹层一致，不改 `docs/Z_INDEX.md`。
- 本刀不接入 10 处功能面（留给 K2/K3）。Electron 桌面端剪贴板写 PNG 仍需 Mac 真机确认一次。
