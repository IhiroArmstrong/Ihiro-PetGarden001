---
ledger: T153-K1 Quiet Wisdom Cards：纯渲染器 + 确认编辑弹窗 + 社媒分享复用
---

# feat/t153-k1-quiet-wisdom-card-renderer · T153-K1

分支 `feat/t153-k1-quiet-wisdom-card-renderer`，基线 `origin/develop` `dbaa3861d0b80110fb3033fae556b3297ebf1288`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。本刀只提供渲染器与弹窗组件，产品入口接线留给后续 T153-K2。

## 改动
- `src/core/quietWisdomCards/quietWisdomCardRenderer.js`：离线 Canvas 渲染，只绘制用户自己的文字（去除首尾空白）；空文本不生成、不替换为名言，不绘制练习分钟数、连续天数、次数或分数。
  - `4:5` 为 1080×1350，`16:10` 为 2560×1600；暖米宣纸、细腻纸纹与内框、小阿寅矢量图案、朱砂 `Samatia` 印章。
  - 页脚 `Made with Samatia · twinsology.com` 默认关闭，仅 `includeFooter === true` 时绘制。
  - 复用 `isInnerMirrorCrisis({ text })`；危机文本及检查抛错均拒绝生成与导出。复用 `canvasPngExport.js` 导出 `samatia-quiet-wisdom-*.png`。
- `src/ui/QuietWisdomCardModalUI.js`：实时预览、自由编辑、切换画幅、页脚勾选、保存高清 PNG；分享接入 `SocialShareSheetUI.js`（X / LinkedIn / Reddit / Threads / Instagram 4:5）。仅传入 `onSaveToCollection` 时显示保存到收藏，回调接收当前卡片快照，供 T153-K2 接本地收藏库。
  - Escape 使用 `overlayEscapeStack`，关闭与销毁时释放；层级使用 `Z.SUPPORT_MODAL`；按钮使用 `buttonStyles.js`。
- `src/locales/slices/quiet-wisdom-cards.json`：独立 EN / JA / ZH 切片；JA 使用短语断行。
- 附渲染器与弹窗单元测试。

## 边界
纯新增文件。不新增 localStorage 键，不改 `main.js`、`desktop/*`、收藏存储、冻结主语言 JSON、`localeSliceModules.js` 或 `docs/Z_INDEX.md`。
