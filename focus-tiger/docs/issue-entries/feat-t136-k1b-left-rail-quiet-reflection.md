---
ledger: T136-K1b 左栏 Where you are 默认收窄 + 左栏下部挂载 A Quiet Reflection（Relates to #639）
kind: progress
status: 待合入
updated: 2026-12-28
---

# T136-K1b 左栏收窄与 A Quiet Reflection 挂载（2026-12-28，Asia/Shanghai）

分支 `feat/t136-k1b-left-rail-quiet-reflection`，基线 `origin/develop` @ `19cf76ab6`。T136-K1b，Relates to #639。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/ui/homeV2WhereMoreDrawer.js` | 新增。v2 左栏 Where 卡片内的单个抽屉：默认收起，Goals、Notebook、Papers 与其下只读 local notes 全部放进抽屉；开关为暖米毛玻璃次按钮 token，带 `aria-expanded` / `aria-controls`，`:lang(ja)` 短语断行；重复挂载不重复创建，保留用户展开状态 |
| `focus-tiger/src/ui/GrowthJourneyDetailUI.js` | v2 Where 嵌入时，阶段 / 莲花池 / 节奏仍留在滚动区，抽屉四段移入抽屉；离开嵌入时还原到详情弹窗原顺序。详情弹窗本身顺序不变 |
| `focus-tiger/src/ui/homeV2LeftQuietReflectionMount.js` | 新增。在左栏 `Where you are` 正下方挂载已合入的 `QuietReflectionCardUI`（K1a + K2：30 天对照、显式本地 AI 整理、二次确认）；重复同步 / 语言切换复用同一张卡，不重复、不泄漏监听；离开 v2 时卸载 |
| `focus-tiger/src/ui/homeLayoutV2Phase2.js` | 在 Phase 2 同步（含两个提前返回分支）后确保 Quiet Reflection 已挂载；v2 关闭时卸载 |
| `focus-tiger/src/ui/homeLayoutV2JourneyMenu.js` | 旅程菜单的 Practice Paper 入口先展开抽屉，再滚动到纸页，入口不丢 |
| `focus-tiger/src/locales/slices/t136-k1b-left-rail-quiet-reflection.json` | 抽屉开关 EN/ZH/JA 文案与 aria 文案 |
| `focus-tiger/src/ui/t136K1bLeftRailQuietReflection.test.js` | 新增：抽屉默认收起、开关、幂等、还原、三语文案；Quiet Reflection 挂载位置与幂等 |
| `focus-tiger/src/ui/homeV2WhereCardBottomClip.test.js` | 左栏守卫补充抽屉断言 |
| `focus-tiger/src/ui/growthJourneyDetailRhythm.test.js` | 左栏守卫补充抽屉断言，保留原顺序断言 |
| `focus-tiger/src/ui/homeLayoutV2LeftLive.test.js` | 左栏守卫补充开关 token 与 Quiet Reflection 挂载断言 |
| `focus-tiger/src/ui/homeYourFocusDedupeBlurb.test.js` | 左栏守卫补充 Your Focus 不进抽屉的断言 |

## 边界说明

- Your Focus 选择器挂在 Where 卡片 body（滚动区之外），默认仍可见，未改动。
- 未改右栏第 1/4 槽、`homeLayoutV2DesignFreezeSkeleton.js`、`SimpleSitUI.js`、`ConfideToYinUI.js`（Thought Drop 的 Inner Mirror 快捷入口保留）、冻结 `en.json` / `zh.json` / `ja.json`、生成的 `localeSliceModules.js`。
- 左栏下部 Quiet Reflection 宿主最高占左栏 46%，内部可滚动；Where 卡片在桌面保留至少 180px 高度，两者不互相遮挡。
- 未做浏览器截图走查；1440×900 实际排版待模拟点击 / 人工验收确认。
