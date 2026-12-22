# 首包核心宽屏新用户路径 E2E（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-journeys-e2e`
- 基准：`origin/develop` = `0830bd915`
- 范围：仅新增 1 个 Playwright spec + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 新增文件
- `e2e/first-pack-core-journeys.spec.js`（6 条用例，`1280×800`，`/?product=1`，正式构建 dist + 静态服务）

## 覆盖的 6 条路径
| 用例 | 路径 | 关键断言 |
|---|---|---|
| J2 | 首页语言面板 EN → JA → EN，JA 下打开 Help Center 与 Preferences 抽屉 | `Begin Practice` ↔ `練習をはじめる` 实时切换；`ヘルプセンター`、抽屉标题与 `言語` 行为日文 |
| J3 | 右侧 Thought Drop 打开倾诉给阿寅面板，必要时完成同意勾选，输入一句，关闭 | 输入框、Cancel、Send、关闭按钮两两不重叠；底部按钮位于输入框下方；关闭后回到首页 |
| J4 | ⋯ 抽屉 → My Practices 自定义仪式库 → 关闭 | 面板标题与 3 个入门仪式可见；关闭后回到首页 |
| J5 | 右侧 Practice log（Journey log）打开/关闭；⋯ 抽屉 → Practice marks 打开/关闭 | 两个面板标题可见、正常关闭并回到首页 |
| J6 | 顶栏 Preferences → Sound（Soundscape）关闭；Preferences → Backup & restore 二级页 → 返回；顶栏 My Favorites → 关闭 | 二级页返回按钮回到目录；各面板关闭后回到首页 |
| J1 | 冷启动 → Here & Now → 时长选择 → 选 45 min 开始专注 → 暂停/继续 → Rise → 反思片刻 → 回首页 | 时长选择器 4 个时长、Leave、标题两两不重叠；暂停/继续状态文案正确；回首页后 `#hud-state` 为 Calm |

- 每条用例在 `afterEach` 断言全程 0 `pageerror` / 0 `console.error`。
- 不使用 `page.clock`，不使用 `test.skip` / `.only`。

## 已知现象（留待根因排查，本刀不修）
- 复现线索：在同一个 Playwright 无头 Chromium worker（单进程）里，若 J1（专注开始 → 暂停/继续 → Rise 退出 → 反思 → 回首页）之后还有其它用例，下一条用例第一次 `page.goto('/?product=1')` 会在等待 `domcontentloaded` 时超时（45s）。
- 6 条用例各自单独运行均可通过；J2–J6 之间互相衔接也正常。此前排查已排除 Service Worker 与静态服务类型两个方向，疑似 J1 专注退出后在共享浏览器进程中遗留阻塞，根因另开一刀排查。
- 规避方式：本 spec 将 J1 放在文件最后一条（顺序 J2、J3、J4、J5、J6、J1），并在 J1 上方以 2 行注释记录该现象。根因查清后可再调整顺序。

## 验证
- `npx vite build` 后，静态服务 `python3 -m http.server 5186`，`npx playwright test e2e/first-pack-core-journeys.spec.js --project=chromium`：**6 passed（1.4m）**。
- `npm run check:bundle-prepush`：见汇报。
- 测后已删除 `dist/`、`public/{sprites,audio,ui}` 软链与临时配置。

## 状态
待 CI 与人工确认；未标已验。
