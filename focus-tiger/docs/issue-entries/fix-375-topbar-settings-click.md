---
ledger: fix-375-topbar-settings-click
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/375-topbar-settings-click · 375 窄屏顶栏 Settings 齿轮点击无效

基线 `origin/develop` = `1eb4cb78`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未合。状态 `跟进中`，不标已验，待 Armstrong 人工确认。

## 现象

`/?product=1` 在 375×812 下点顶栏 Settings 齿轮，设置面板不弹出（开屏欢迎气泡在场或消失后都一样）。1280 宽屏正常。

## 根因

顶栏齿轮的处理函数 `openSettings()`（`homeLayoutV2TopBar.js`）只会走宽屏 ⋯ 菜单的 `wide.openPreferencesCatalog()`。`WideIdleMoreMenu.openMenu()` 开头是 `if (!this._isWide() || this._honestyBridgeActive) return;`，而 `_isWide()` 要求 `innerWidth >= 480`。所以在 375 下这次调用直接返回，什么都不打开。另外窄屏时 `#ft-wide-more-btn` 是 hidden，`_syncMenuLayers()` 也会把菜单收起来。点击本身能落到齿轮上（`elementFromPoint` 命中的就是齿轮），不是遮挡或事件绑定问题。

## 修复

- `src/core/homeLayoutV2Phase2Stores.js`：新增窄屏 `NarrowIdleShell` 的注册和读取函数（`registerHomeLayoutV2NarrowIdleShell` / `getHomeLayoutV2NarrowIdleShell`），顶栏因此不用改 `main.js` 就能拿到窄屏抽屉。
- `src/ui/NarrowIdleShell.js`：构造时把自己注册进去；新增 `openSheetToPreferencesGroup()`，打开 Sit options 抽屉，并把 `MENU_GROUP_PREFERENCES` 分组滚到可视区顶部。
- `src/ui/homeLayoutV2TopBar.js`：`openSettings()` 在 `innerWidth <= 479` 且窄屏抽屉已注册时，改为打开窄屏抽屉并定位到 Preferences；否则仍走原来的宽屏路径。没有改 `reparentChromeIntoTopBar` / `notifFallback` 相关代码。
- `src/ui/homeV2Topbar375SettingsGear.test.js`：新增定向单测。
- `src/main.js` 仍是 7654 行，没有改动。

## 改动文件

- `focus-tiger/src/core/homeLayoutV2Phase2Stores.js`
- `focus-tiger/src/ui/NarrowIdleShell.js`
- `focus-tiger/src/ui/homeLayoutV2TopBar.js`
- `focus-tiger/src/ui/homeV2Topbar375SettingsGear.test.js`（新增）
- `focus-tiger/docs/issue-entries/fix-375-topbar-settings-click.md`（本文件）

## 本地门禁

- `node --test src/ui/homeV2Topbar375SettingsGear.test.js src/ui/homeLayoutV2TopBar.test.js src/ui/NarrowIdleShell.test.js src/ui/homeV2Topbar375WeekdayLabels.test.js src/ui/homeLayoutV2Phase2.test.js`：35 项全部通过。
- `npm run build`：通过。
- `npm run audit:entry-signal-lint`：本轮收尾时没有记录到运行结果，需要补跑。
- `npm run docs:check`：见提交前的运行结果（写在回报里）。
- 没有跑全量单测，也没有跑全量 E2E。

## 模拟鼠标点击验证（`http://127.0.0.1:5183/?product=1`，Playwright Chromium）

截图目录：`/workspace/retest-375-topbar-settings/`

- `00-narrow-375-before.png`：375 点击前。
- `01-narrow-375-settings-open.png`：375 欢迎气泡在场时点齿轮，Sit options 抽屉打开，停在 Preferences 分组。
- `01b-narrow-375-settings-open-no-bubble.png`：375 欢迎气泡消失后点齿轮，结果同上。
- `02-narrow-375-settings-closed.png`：375 点抽屉上方的遮罩后，抽屉关闭。按 Escape 也能关闭。
- `00b-narrow-375-expanded-topbar.png`、`01c-narrow-375-expanded-settings-open.png`：375 顶栏展开后，齿轮被第二行的 Support Yin 盖住，点下去打开的是 Support 面板。
- `01d-narrow-375-reminder-pref-page.png`、`01e-narrow-375-after-back.png`：从齿轮打开的 Preferences 里点「When should I remind you」，抽屉缩成底部一条，提醒说明文字和「Sit options」标题叠在一起。
- `03-wide-1280-settings-open.png`：1280 点齿轮，右侧 Preferences 面板正常打开。
- `04-wide-1280-settings-closed.png`：1280 点面板 × 后关闭，回到首页。
- 修复前的复现图：`repro-narrow-before.png`、`repro-narrow-after-gear.png`、`repro-narrow-drawer.png`。

### 4 个维度的结论

1. **Bug**：原来的问题已修好。375 收起态顶栏点齿轮，欢迎气泡在场或消失后，都会打开 Sit options 抽屉并停在 Preferences，点遮罩或按 Escape 能关闭。1280 宽屏没有回归。但还有两个问题：
   - 375 顶栏**展开**后，齿轮被第二行的 Support Yin 盖住，点下去打开的是 Support 面板（`01c`）。这是展开态布局的既有遮挡，本刀没有修。
   - 从齿轮打开的 Preferences 里点提醒项，窄屏抽屉缩成底部一条，文字叠在一起（`01d`）。用底部 grabber 打开抽屉、滚到 Preferences 后点同一项，画面完全一样（对照图 `probe-grabber-reminder.png`）。所以这是窄屏抽屉内嵌偏好页的既有问题，不是本刀引入的，但它会影响从齿轮进入后的下一步操作。本刀没有修。
2. **体验**：375 打开后直接停在 Preferences，符合「齿轮 = Preferences」的设定。但抽屉滚到 Preferences 后，顶部的「Sit options」标题和 × 也跟着滚出了可视区，只能点上方遮罩或按 Escape 关闭，第一次用的人不一定知道。建议后续把抽屉头部改成固定（sticky）。
3. **宽窄屏 UI 排版**：1280 的 Preferences 面板排版干净。375 收起态打开的 Preferences 列表排版正常，和宽屏的分组一致。375 展开态顶栏第二行和第一行的 ?、Sign in、♪、齿轮重叠，属于上面说的既有布局问题。`01d` 的偏好页有明显的文字重叠。
4. **总体**：375 收起态齿轮打不开设置这个问题，修复可以接受。但 375 展开态齿轮被盖住、窄屏偏好页排版错乱这两点还没解决，建议另开一刀处理，或者由 Armstrong 判断是否要在本刀一起修。模拟点击测试不等于账本人工验收已通过。
