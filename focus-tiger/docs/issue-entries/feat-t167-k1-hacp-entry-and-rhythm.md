# feat/t167-k1-hacp-entry-and-rhythm — T167-K1 人机共修总入口、6 子菜单、Mindful Transitions 与 Companion Rhythm

- 状态：进行中（待人工验收；未标记已验）
- 分支：`feat/t167-k1-hacp-entry-and-rhythm`
- 基准：`origin/develop @ db0fd66ce85e7d8844ad3a0d7ff19ec87f94399e`

## 改动摘要
1. **宽屏右边栏第 1 位替换（不改窄屏）**：将第 1 位由 `Sit with Yin` 替换为 `HACP · Human-AI Co-Practice`（ZH `人机共修` / JA `人機共修`），保持 5 张卡顺序（1. Human-AI Co-Practice、2. Thought Drop、3. Guided meditation、4. My Personal Rituals、5. Ground Exercise），保留原 DOM id 与右下角禅室留白。
2. **独立 Locale Slice**：新增 `focus-tiger/src/locales/slices/t167-k1-hacp-entry.json`，不改冻结 `en.json` / `ja.json` / `zh.json` 或 `localeSliceModules.js`。
3. **HACP 轻量抽屉（6 子菜单 + K2A 扩展槽）**：新增 `focus-tiger/src/ui/hacp/HacpDrawerUI.js` 与 `focus-tiger/src/styles/t167-k1-hacp-drawer.css`，含 6 个子菜单，并在第 4 区块与第 6 区块预留 `data-hacp-slot="daily-self-reflection"` 与 `data-hacp-slot="shared-wisdom-exploration"`，渲染后立即派发 `ft:hacp-drawer-rendered`（`{ detail: { root } }`）。
4. **Mindful Transitions**：新增 `focus-tiger/src/core/hacp/mindfulTransitionsCatalog.js`，提供 `Before Focus`（2 分钟）、`Between Tasks`（60 秒）、`End of Day`（3 分钟）三个一键零压力微过渡。
5. **Companion Rhythm**：新增 `focus-tiger/src/core/hacp/companionRhythmStore.js`，监听 `DailyCompletionStore` 完成广播纯本地记录常练习时段与偏爱时长；仅在匹配时段展示 1 行克制无压建议，支持一键关闭；已注册 `focus-tiger.companion-rhythm.v1` 到 `localStateKeys.js`、`localBackupStorageRegistry.js` 与 `docs/SHARED_RESOURCES.md`。
6. **架构边界**：`focus-tiger/src/main.js` 0 行改动；与并行 K2A / K2B 保持 0 文件重叠。
