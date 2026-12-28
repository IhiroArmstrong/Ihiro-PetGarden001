---
ledger: T140 口碑传播解放：朱印明信片开放给免费用户 + 可开关 twinsology.com 页脚 + 完成态入口
---

# feat/t140-free-postcard-export-and-optional-url-footer · T140

分支 `feat/t140-free-postcard-export-and-optional-url-footer`，基线 `origin/develop` `7457918f6`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- `src/ui/quietRoomPostcardExport.js`：T140 明确朱印明信片对所有用户（含免费 / 未登录）开放，模块本身没有任何付费 / 权益判断（原 T131 入口也没有付费墙）。新增 `includeFooterUrl`（默认 `true`）与可选 `footerUrl`（默认 `twinsology.com`）：开启时在左下角、与右下角朱印垂直居中处绘制一行很轻的小字页脚（夜间配色用浅色字），`includeFooterUrl === false` 时完全不绘制。导出 `resolveQuietRoomPostcardFooterUrl` / `drawQuietRoomPostcardFooterUrl`。
- 新增 `src/ui/quietRoomPostcardSheet.js`：明信片预览 / 导出小面板。实时预览、「下部に twinsology.com を添える / Include twinsology.com footer」一键开关（默认开，只在本次打开期间保存在内存，不写任何存储、不碰 `localStateKeys.js`），切换后立即重绘预览，保存时把当前 `includeFooterUrl` 传给导出。`role="dialog"`、`aria-modal="true"`、`aria-labelledby`，关闭按钮带 `aria-label`，接入共享 Escape 栈；挂到 `document.body`，层级用已登记的 `Z.SUPPORT_MODAL`（26）。面板用 `position:absolute` + 视口尺寸铺满，不新增 `position:fixed` 层，因此无需改 `docs/Z_INDEX.md`。关闭 / Escape / 点遮罩都会移除节点并弹出 Escape 层。
- 新增 `src/ui/t140CompletionPostcardEntry.js` + `src/ui/TigerReflectionMoment.js`：在反思卡的完成落点（Daily Wisdom 停留态）追加一颗暖米毛玻璃次按钮「保存朱印明信片」（`rgba(255,252,245,.62)` 底、暖色细边、模糊），只在完成落点显示，点击打开上述面板，并带上本次时长上下文（仅作上下文，不画到明信片上，保持 T131 不显示分钟 / 统计的克制）。
- 新增切片 `src/locales/slices/t140-free-postcard-export.json`（EN / ZH / JA）。未改冻结 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。
- `src/ui/quietRoomPostcardExport.test.js`：原「只画 samatia 朱印」断言按 T140 新默认更新为「朱印 + 默认页脚」，并补充关闭页脚后仍只有朱印、默认值解析、无付费墙断言；新增 `src/ui/t140FreePostcardExport.test.js`。

## 未改三息
`ThreeBreathsQuickSessionUI.js` 不存在，对应文件是 `src/ui/threeBreathsQuickSession.js`。T132 设计为三息自然结束后「之后不显示任何东西」，桌面端还会把焦点交还之前的应用；既有单测 `natural completion closes quietly and hands focus back once (no modal)` 断言结束后 `body` 没有任何残留子节点。在这里加完成态按钮会推翻该契约并需要改弱既有断言，因此本刀不动三息，完成态入口只落在反思完成落点。是否要给三息加完成后的明信片入口，留给 Grokie / Armstrong 决定。

## 边界
未碰 `SimpleSitUI.js`、`customRitual*`（含 T131 原入口 `customRitualSharePreviewUI.js`）、`marketing-site/*`、语音文件、`localStateKeys.js`、`localBackupStorageRegistry.js`、冻结语言 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`docs/Z_INDEX.md`。
