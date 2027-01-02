# T167-K2A · 三项安静共修体验（Today's Quiet Question / Quiet Inquiry / Gentle Shared Theme）

- 日期：2027-01-02（北京时间）
- 分支：`feat/t167-k2a-hacp-quiet-experiences`
- 基准：`origin/develop` = `db0fd66ce85e7d8844ad3a0d7ff19ec87f94399e`
- 状态：已实现并打包，未推送、未开 PR、未标已验。

## 落地内容

1. **Today's Quiet Question**：14 条温和自省问题，按本地日期 `YYYY-MM-DD` 决定；一轮走完整个题库前不重复，且相邻两天不相同。可写一句可选备注，备注框挂全站共用的 Speak-to-type 麦克风（`VoiceInputChrome`，`clearOnSpeak: false`）。「Save to Your Reflection Moments」经现有 `createPersistentReflectionCompanionAdapter` 写入 `focus-tiger.reflection-moments.v1`，同一天只保存一次。不计分、无连续记录。
   - 双挂载：`Your Reflection Moments` 面板（`.reflection-collection-panel__panel`），以及 HACP 抽屉槽位 `[data-hacp-slot="daily-self-reflection"]`（初始化检查 + 监听 `ft:hacp-drawer-rendered`，幂等）。
2. **Quiet Inquiry**：4 个世俗主题，各配 1 条真实 Quiet Wisdom 语句（daily wisdom 池稳定 id）和 1 个可带着静坐的问题。
   - Slowing Down → `one-breath-return`
   - Letting Go → `cling-to-nothing`
   - Meeting Uncertainty → `watch-without-chase`
   - Presence in Work → `catch-this-moment`
   - 「Read this card」打开现有 Quiet Wisdom Card 视图；「Sit with this question」点击现有 `#btn-focus` 开始静坐，并发出 `ft:quiet-inquiry-sit` 事件。
   - 双挂载：Quiet Wisdom Cards 收藏（`.qwc-collection`）与 `[data-hacp-slot="shared-wisdom-exploration"]`，同样幂等。
3. **Gentle Shared Theme**：The Quiet Circle 面板内、Quiet Practice Notes 之前的每周主题横条。按 ISO 周轮换 8 个主题，只展示。「Quiet Practice Notes」按钮滚动并聚焦手记板；「Hide for this week」按周记住收起，可再次展开，新的一周默认展开。

## 接线与避让

- 启动入口：`src/ui/threeBreathsQuickSessionBootstrap.js`（index.html 独立模块）调用 `bootHacpQuietExperiences`。未改 `main.js`（7631/7631）。
- 样式：独立 `src/styles/t167-k2-hacp-experiences.css`，由 hacp UI 以 `<link>` 挂入。没有用 ES `import '*.css'`，因为 Node 单测无法加载 `.css`。使用和纸木质 token，昼夜随 T157 自动切换。
- 挂载靠 MutationObserver 观察既有面板出现，不改 Reflection / Quiet Wisdom / Quiet Circle 既有文件。
- 与并行的 T167-K1 保持 0 文件重叠：K1 正在改 `localStateKeys.js`、`localStateKeys.test.js`、`localBackupStorageRegistry.js`、`docs/SHARED_RESOURCES.md`。因此本刀的本地状态键使用 `samatia.hacp-quiet-experiences.v1`（与试用计数同属 samatia.* 族，不在 `focus-tiger.*.v1` 重置白名单扫描范围），没有登记进上述共享清单。代价：DEV / 隐私一键重置不会清掉这项（只含当天问题 id、已看记录、当天备注草稿和本周收起状态）。若要纳入重置白名单，需在 K1 合入后单独补登记。
- 未触碰 `main.js`、冻结 `en/ja/zh.json`、`help-center.json`、`productKnowledgeCatalog.json`、`docs/task-briefs/`、`docs/audit/`、`ISSUE_LEDGER.md`。`localeSliceModules.js` 为 gitignore 生成文件，未提交。

## 新增文件

- `src/locales/slices/t167-k2-hacp-experiences.json`（EN / JA / ZH）
- `src/core/hacp/hacpExperiencesCopy.js`
- `src/core/hacp/hacpQuietExperiencesStore.js`
- `src/core/hacp/todaysQuietQuestion.js`
- `src/core/hacp/quietInquiry.js`
- `src/core/hacp/gentleSharedTheme.js`
- `src/core/hacp/hacpQuietExperiences.test.js`
- `src/ui/hacp/hacpDom.js`
- `src/ui/hacp/todaysQuietQuestionUI.js`
- `src/ui/hacp/quietInquiryUI.js`
- `src/ui/hacp/gentleSharedThemeUI.js`
- `src/ui/hacp/hacpExperiencesBootstrap.js`
- `src/ui/hacp/hacpExperiencesUI.test.js`
- `src/styles/t167-k2-hacp-experiences.css`
- 修改：`src/ui/threeBreathsQuickSessionBootstrap.js`
- 修改：`src/ui/voiceInputJaLocaleBatch4Guard.test.js`（把新的备注麦克风登记进 Speak-to-type 面板清单；导入路径断言放宽为允许 `../VoiceInputChrome.js`，因为模块位于 `ui/hacp/` 子目录。卡片重绘前会销毁旧的麦克风实例。）
