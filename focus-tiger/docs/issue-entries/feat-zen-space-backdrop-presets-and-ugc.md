---
ledger: 首包 · 禅修空间背景图：3 套默认预设 + 用户自定义上传（UGC）
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/zen-space-backdrop-presets-and-ugc（2026-12-27，Asia/Shanghai）

分支 `feat/zen-space-backdrop-presets-and-ugc`，基线 `origin/develop` @ `28fe40baf`。Armstrong 拍板进首包的「禅修空间背景图」：3 套默认预设 + 1 个用户自定义上传槽位 + 可恢复默认。未 push、未开 PR、未标已验。

## 背景图

使用 Armstrong 已拍板的 3 张正式图（1280×720 WebP），不是占位图：

| 预设 | 文件 | EN | ZH | JA |
|---|---|---|---|---|
| preset-1（默认） | `focus-tiger/public/images/zen-backdrops/zen-room-1.webp` | Celadon Room | 素室青瓷 | 青磁の静室 |
| preset-2 | `focus-tiger/public/images/zen-backdrops/zen-room-2.webp` | Tea Sanctuary | 静室茶寮 | 茶寮の静室 |
| preset-3 | `focus-tiger/public/images/zen-backdrops/zen-room-3.webp` | Misty Veranda | 云雾庭檐 | 霧の縁側 |

## 实现

- 数据与存储 `src/core/zenSpaceBackdrop/`：
  - `zenSpaceBackdropCatalog.js`：4 种状态 `preset-1` / `preset-2` / `preset-3` / `custom`，预设路径与文案 key，文件校验（仅 PNG / JPEG / WebP，MIME 优先，MIME 缺失或通用时回退扩展名；空文件 `empty_file`，超过 15 MB `file_too_large`，其它格式 `unsupported_format`），1920px 缩放计算。
  - `zenSpaceBackdropMedia.js`：浏览器端解码、按长边 ≤1920px 等比缩小（不放大）、优先 WebP 编码、不支持时回退 JPEG；解码失败返回 `invalid_image`；各步骤可注入以便 Node 单测。
  - `zenSpaceBackdropStore.js`：选择存 localStorage `focus-tiger.zen-space-backdrop.v1`（`{ mode, hasCustom, updatedAt }`）；压缩后的自定义图 Blob 存 IndexedDB `focus-tiger-zen-space-backdrop` 的 `custom-backdrop` 记录；支持保存 / 读取 / 替换 / 清除 / 恢复默认 / 切回自定义；IndexedDB 不可用或被阻止时不崩溃，上传返回 `storage_unavailable`，配额超限返回 `storage_full`；选中 custom 但图缺失时回退 preset-1；`subscribeZenSpaceBackdropChange` + `ft:zen-space-backdrop-change` 事件同步背景层与选择器。
  - 新 key 登记进 `localStateKeys.js` 重置白名单与 `localBackupStorageRegistry.js` 的 `LOCAL_BACKUP_RESET_ONLY_KEYS`（不进练习备份导出），并加入 `localStateKeys.test.js` 的模块 key 对照表。
- 全屏背景层：`src/ui/ZenSpaceBackdropUI.js` + `src/styles/zen-space-backdrop.css`，由 `src/ui/zenSpaceBackdropBootstrap.js` 从 `index.html` 自动挂载（不改 `main.js`，保持 B1 行数锁 7631/7631）。`#ft-zen-space-backdrop` 作为 `#app` 首个子节点，`position: fixed`、`z-index: var(--z-wash)`（0），低于中间舞台（z1）与 `#sprite-overlay`（z3），`pointer-events: none`，`object-fit: cover`、`object-position: 50% 62%`。正常态加一层很轻的暖色薄纱保证文字可读；`body.ft-home-idle-receded` 时薄纱淡出。自定义图用 object URL，切换与销毁时 `revokeObjectURL`。已在 `docs/Z_INDEX.md` 登记该 fixed 层。
- 选择入口：`src/ui/ZenSpaceBackdropPickerUI.js`，由 `WideIdleMoreMenu.js` 在列表渲染末尾挂入 `#ft-wide-more-menu`（完整平铺 ⋯ 菜单，以及 Preferences 分组面板）。区块不带 `[data-group]`，分组行计数不变。含 3 张预设缩略图（`aria-pressed`）、上传按钮 + 隐藏 file input、使用我的背景 / 移除自定义 / 恢复默认，以及 `role="status"` 的温和提示行（`samatia-notice-box`）。
- 文案：独立切片 `src/locales/slices/zen-space-backdrop.json`（EN / ZH / JA），错误只按受控错误码映射，不透出原始 `err.message`。

## 未改动

`home-idle-recede.css`、`homeLayoutV2IdleRecede.js`、`main.js`、`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- 新增 `src/core/zenSpaceBackdrop/zenSpaceBackdrop.test.js` 与 `src/ui/zenSpaceBackdropUI.test.js`，连同 WideIdleMoreMenu、localStateKeyLiteralScan、localStateKeys、backup registry、jaCopyGuards、jaLocaleSlicesParityGuard、samatiaUserFacingResidualScan、uiRawErrorCopyAndTokenGuard 定向回归：Node 24 与 Node 20 均 133/133 通过。
- `check-locale-slices.js` 通过（123 片）。
- 未做浏览器截图走查；视觉效果待人工 / 模拟点击验收。
