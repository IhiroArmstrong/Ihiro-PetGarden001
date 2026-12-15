# 短报告 · v2 顶栏 Messages / 点击链 / 重复 Sign in

> 分支：`feature/home-layout-m3-v2-overlay-signin`（基于合入 #2048 后的 `origin/develop`）  
> 范围：仅 `?homeLayout=v2`；不合 develop，待核对员与 PO 点头。

## 白话

新首页顶栏（M3，#2043）已接上通知、菜单、齿轮等入口，但 Messages 面板还在老叠层里，会被右侧占位卡片挡住；菜单和 Preferences 顶端还会出现第二个 Sign in。本旁支在 v2 下把 Messages 抬到右栏之上并左移避让，隐藏菜单里重复的 Sign in，并在点顶栏其它钮时收掉孤立的 ⋯ 遮罩。左栏 #2048 未动；开关关时旧首页行为不变。

## PR 号 + 提交

- **PR**：（推送后填 URL）
- **提交**：（push 后填 hash）

## 计划 → 现状 → 还差

| 项 | 计划 | 现状 | 还差 |
|---|---|---|---|
| Messages 全文可见 | 1280×800 打开 Notifications 不被右栏盖住 | CSS：`ft-home-v2-inbox-open` 将 `#ui-overlay` 提到 z15；桌面/平板把面板 `right` 挪到侧栏左侧 | 人工 1280×800 截图验收 |
| 点击序（练一小段 → 通知 → 各顶栏/左栏钮） | 每钮有原反应；无残留遮罩挡点 | 顶栏入口前调用 `dismissOrphanWideMoreBackdrop()`；Messages 开关联 body class | 按你方顺序整链手工点一遍 + 短表 |
| v2 仅顶栏 Sign in | Preferences / 菜单顶端无 Sign in；关开关旧菜单仍有 | CSS 隐藏 `.ft-wide-more__sign-in-pin` 与菜单内 `idle-account-email-restore` | 确认 Preferences 壳顶端无其它 Sign in 文案（若还有请截图） |
| 左栏不回退 | Where 滚动、Today、指南针 Help | 未改左栏文件 | 回归抽检 |
| 旧首页 | `homeLayoutV2` 默认关不变 | 选择器均带 `body.ft-home-layout-v2` | 关开关对比一眼 |

### 点击序（预期打开什么）

| 顺序 | 控件 | 预期 |
|---|---|---|
| 1 | Begin Practice（练一小段） | 进入练习流 / 席上几秒 |
| 2 | Notifications | Messages（站内通知中心） |
| 3 | My Favorites | ⋯ 菜单 · 收藏组 |
| 4 | Language | 语言选择 |
| 5 | Support Yin | Support 三卡（隐藏 FAB 代理） |
| 6 | Sign in（仅顶栏） | 邮箱登录 / 账号 |
| 7 | 音符 | 音乐面板 |
| 8 | 齿轮 | Preferences 目录 |
| 9 | 菜单 ⋯ | 宽屏逃生舱菜单 |
| 10 | 左栏 ? | Help / 简介（无旧 ? 指南针冒出） |
| 11 | 指南针 | Help Center |

## 待拍板

- 是否要把 Messages 在 v2 下**固定**挂在 `body`（彻底脱离 `#ui-overlay`），还是接受「开面板时临时抬升 overlay」——当前实现为后者，改动面更小。
- Preferences 顶端若仍有非 `idle-account-email-restore` 的 Sign in 文案，请截图指 DOM，可再收一刀。

## Checks

| 检查 | 结果 |
|---|---|
| `node --test src/ui/homeLayoutV2TopBar.test.js` | 绿（9 passed） |
| `npm run test:e2e:smoke` / PR smoke | 推送前本机待跑 |
| `npm run test:payment-contract` | 未动付款路径；未跑 |

## 探索快照（Agent）

- **已读**：`Z_INDEX.md`（#ui-overlay z10 vs 侧栏 z12）、`homeLayoutV2TopBar.js`、`InAppNotificationCenterUI.js`、`idleChromeOrchestration` 菜单顶行 Sign in、`preferencesCenterCatalog`（Account 组已无 account proxy）。
- **已确认**：#2048、#2043 已 MERGED；无 OPEN PR 覆盖本切片；旁支自 `origin/develop`。
- **已排除**：不是靠把面板 z-index 提到 19  alone 能修好（父叠层 z10）；不是改站内通知业务逻辑。