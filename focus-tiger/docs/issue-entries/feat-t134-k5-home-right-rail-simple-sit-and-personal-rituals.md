# T134-K5 · 首页右栏第 1 槽 → 五步 Sit with Yin、第 4 槽 → My Personal Rituals

- 日期：2026-12-28（北京时间）
- 刀号：T134-K5
- 分支：`feat/t134-k5-home-right-rail-simple-sit-and-personal-rituals`
- 基准：`origin/develop` = `697eae5e8`
- 状态：代码已完成并出本地绿包，未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

| 文件 | 处理 |
|---|---|
| `src/ui/homeLayoutV2RightWire.js` | 右栏第 1 槽（proxy 仍为 `quiet-together`，保持可见性契约）点击改为打开 T134-K1 共享五步静坐 `SimpleSitUI`（懒创建单例，只调用其公开 `open` / `close` / `isOverlayOpen` / `getRoot`，不改 `SimpleSitUI.js`）。收尾页「记一句给阿寅」通过 `onLeaveLineWithYin` 关闭静坐并沿右栏既有路径打开 Thought Drop。`#simple-sit-overlay` 打开时计入右栏阻塞浮层，避免叠面板。第 4 槽 proxy 改为 `my-practices`，沿既有 `wide.proxyMenuItem` 打开个人仪式库。 |
| `src/ui/homeLayoutV2DesignFreezeSkeleton.js` | 第 4 槽标题/副标题改为 `T134_K5_RIGHT_PERSONAL_RITUALS` / `T134_K5_RIGHT_PERSONAL_RITUALS_SUB`，proxy 改为 `my-practices`；DOM id `ft-home-v2-skeleton-right-question` 保留，避免方向高亮与清单选择器失效。同步时刷新已存在节点的 `data-proxy` 与 `data-label-key`。右栏标题/副标题加 `:lang(ja)` 短语断行。三栏骨架、20 秒静置淡隐、第 5 槽 Grounding 不变。 |
| `src/locales/slices/t134-k5-home-right-rail.json` | 新增 EN/ZH/JA 切片：EN `My Personal Rituals` / `One Space, Different Moments`；ZH `我的个人仪式` / `同一方空间，不同的片刻`；JA `わたしのパーソナル儀式` / `ひとつの空間、それぞれのひととき`。 |
| `src/ui/homeLayoutV2RightRailT134K5.test.js` | 新增：第 1 槽打开 SimpleSit 且不点 `#btn-focus`、重复点击复用同一浮层、静坐打开时阻塞右栏、第 4 槽三语文案与副标题、第 4 槽走 `my-practices`、五槽顺序与 Grounding 不变、`Sit with a question` 与 `Arrival Practice` 仍在 `⋯` 菜单。 |
| `src/ui/homeLayoutV2RightWire.test.js`、`src/ui/fix5173AbcSamatiaMenuTitle.test.js` | 原「右栏 Sit with Yin 点击 #btn-focus 进 Arrival」守卫改为锁定新行为：打开 SimpleSitUI、不再引用 `#btn-focus`、仍先于菜单 proxy 分支。 |
| `src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` | 补第 4 槽 proxy 与文案 key 断言。 |
| `e2e/home-layout-v2-1c.spec.js` | 第 1 槽点击后断言 `#simple-sit-overlay` 可见且处于 `transition`，Quiet Together 面板隐藏，Arrival 不可见，关闭按钮可收起。 |
| `e2e/helpers/home-layout-m5-inventory.js`、`e2e/helpers/home-layout-m5-inventory-spec.js` | 清单点击第 1 槽时期望 `#simple-sit-overlay`；第 4 槽 `my-practices` 沿契约期望 `#custom-rituals-library-panel`；H-45 记录改为「⋯ 静观保留」。 |

## 保留与边界

- `ArrivalPracticeUI.js` 不动；原多步静坐以 `Arrival Practice` 留在 `⋯` 菜单（T134-K3）。
- `Sit with a question`（`contemplative-inquiry`）仍在 `⋯` 菜单 Practice 分组，功能不丢。
- 未触碰 `SimpleSitUI.js`、`main.js`、`desktop/`、冻结语言包、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- 已知限制：Confide 练习桥也会各自懒创建一份 `SimpleSitUI`；若同一会话先从 Confide 桥打开过五步静坐，再点右栏第 1 槽，会各自持有一份同 id 的浮层实例。后续可在共享单例层收口（需改 `SimpleSitUI.js` 或 Confide，超出本刀边界）。
