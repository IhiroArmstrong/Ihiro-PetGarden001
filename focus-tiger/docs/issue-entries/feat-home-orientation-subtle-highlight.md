---
ledger: 首包前小刀第 7 项 · 首页按已保存需求取向做极轻视觉微高亮
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/home-orientation-subtle-highlight（2026-12-27，Asia/Shanghai）

分支 `feat/home-orientation-subtle-highlight`，基线 `origin/develop` `2ee70c026`。Armstrong 2026-12-27 14:27 拍板的首包前小刀第 7 项。未 push、未开 PR、未标已验。

## 目标

读取已持久化的冷启动需求取向，只给首页上对应的既有入口叠加一层克制的暖色微高亮。未选择或无有效取向时零高亮；同一时刻最多高亮 1 个入口。不动 Home Layout V2 骨架，不重排卡片/入口，不新增按钮，不改弹窗逻辑。

## 映射

取向 id 来自 `coldStartGoalGate.js`，通过 `orientationHomeDefaults.js` 的 `readPersistedOrientationChoice` 读取，不新增、不重复书写 localStorage key 字面量。

| 取向 id | 含义 | 首页既有入口 |
|---|---|---|
| `study-work` | D1 专注同坐 | 右栏「Sit with Yin / 与 Yin 同坐」`#ft-home-v2-skeleton-right-sit-yin` |
| `breath` | D2 呼吸微仪式 | 中间主按钮「Begin Practice」`#ft-home-begin-practice`（设计冻结：点击直进呼吸练习） |
| `mindfulness` | D3 正念静坐 | 右栏「Guided meditation / 引导冥想」`#ft-home-v2-skeleton-right-guided` |
| `confide` | D4 Thought Drop | 右栏「Thought Drop / 觉察一句」`#ft-home-v2-skeleton-right-thought-drop` |
| 无取向 / `browse` / `growth-journey`（D5） / 未知 | — | 零高亮 |

说明：Home v2 设计冻结下，底部三球行 `.ft-wide-home-ctas__row`（含旧呼吸球 `#ft-wide-home-quickstart`）是隐藏的，所以 D2 对应的可见呼吸入口是中间的 Begin Practice。

## 改动

- 新增 `src/ui/homeOrientationSubtleHighlight.js`：映射表、`applyHomeOrientationHighlight`（先清掉所有候选入口及任何残留的 `data-orientation-highlight`，再只给目标入口设 `data-orientation-highlight="true"`）、`mountHomeOrientationSubtleHighlight`。只切换属性，不增删、不移动节点。
- 取向切换同步：同一标签页内，方向卡片 / Why Samatia deck / 60 秒 starter 的点击在冒泡阶段之后延迟 0ms 重新读取；跨标签页监听 `storage`；窗口重新聚焦、页面可见性变化时重读；Home v2 入口晚挂载或重建时由只观察 childList 的 MutationObserver 重新应用（自身只改属性，不会自触发循环）。
- 新增 `src/styles/home-orientation-subtle-highlight.css`：右栏行用暖陶土细描边 + 极淡金色微光环；Begin Practice 保留原阴影并外加一圈暖色细环。无动画、无过渡；`prefers-reduced-motion: reduce` 下同样静止。
- 新增 `src/ui/homeOrientationSubtleHighlightBootstrap.js`，并在 `index.html` 以独立 module 加载（与 zen backdrop bootstrap 同模式），不改 `main.js`，B1 入口行数与 core→ui 基线不变。
- 新增定向测试 `src/ui/homeOrientationSubtleHighlight.test.js`。

## 未改动

`desktop/systemTts/`、`marketing-site/`、`docs/MONETIZATION_INTENT_FUNNEL.md`、`localeSliceModules.js`、`en/zh/ja.json`、`ISSUE_LEDGER.md`、Home Layout V2 骨架文件均未改。无新增用户可见文案。

## 验证

定向单测（新测试 + coldStartGoalGate + orientationHomeDefaults + homeLayoutV2* + localStateKeyLiteralScan + uiRawErrorCopyAndTokenGuard）在 Node 24 与 Node 20 下均为 227/227 通过。没有做浏览器点击走查。
