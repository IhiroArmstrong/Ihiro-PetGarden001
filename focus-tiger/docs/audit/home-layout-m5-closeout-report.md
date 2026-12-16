# Home layout M5 · 收尾清点报告

> **旁支**：`feature/home-layout-m5-closeout` · PR [#2070](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2070)
> **自动化**：[`e2e/home-layout-m5-closeout.spec.js`](../../e2e/home-layout-m5-closeout.spec.js)（右栏 Thought Drop 默认 `?product=1`；`?confide=1` 另验倾听耳）

## 清点结果（H-01–H-94 逐条）

| ID | 新位置（v2 默认） | e2e 点到 | 看得见 | 备注 |
|---|---|---|---|---|
| H-01 | 左栏 Calm 卡 | 否 | 是 | 只读展示 |
| H-02 | 左栏 Where 卡 | 否 | 是 | 周格镜像 |
| H-03 | 底条 Your journey（与 Where 同源） | 否 | 是 | 与左栏同源 |
| H-04 | 中央问候 | 否 | 是 | 无点击 |
| H-05 | 中央 Begin Practice | 是 | 是 | inventory 主测已点 |
| H-06 | 主按钮下方 Quick Start（v2 宽屏三球行隐藏） | 否 | 否 | v2 宽屏隐藏三球行；走 ⋯ companion / 右栏代理 |
| H-07 | 主按钮下方 Sit（v2 宽屏三球行隐藏） | 否 | 否 | v2 宽屏隐藏三球行 |
| H-08 | 主按钮下方 Five Moments（v2 宽屏三球行隐藏） | 否 | 否 | v2 宽屏隐藏；走 ⋯ five-moments |
| H-09 | 顶栏 ⋯ | 是 | 是 | inventory 主测已开菜单 |
| H-10 | 窄屏抽屉抓手 | 不适用 | 不适用 | 窄屏专测；本用例 1280 宽屏不点 |
| H-11 | 顶栏展开 Support Yin | 是 | 是 | 点开 Support 模态 |
| H-12 | 顶栏音符 → 菜单 Sound 同路 | 是 | 是 | inventory 主测已点 |
| H-13 | 顶栏展开 Language | 否 | 是 |  |
| H-14 | 宽屏倾听耳（Web 仅 confide=1；Electron 首包） | 否 | 是 | confide=1 可见 |
| H-15 | ⋯ 帮助中心（首页裸图标可省） | 否 | 是 | ⋯ proxy=help-center |
| H-16 | 窄屏底栏 ? | 不适用 | 不适用 | 窄屏专测；本用例 1280 宽屏不点 |
| H-17 | 窄屏底栏帮助中心 | 不适用 | 不适用 | 窄屏专测；本用例 1280 宽屏不点 |
| H-18 | 窄屏底栏静音 | 不适用 | 不适用 | 窄屏专测；本用例 1280 宽屏不点 |
| H-19 | 窄屏底栏倾诉 | 不适用 | 不适用 | 窄屏专测；本用例 1280 宽屏不点 |
| H-20 | 右栏容器 | 否 | 是 | M4 五卡列表 |
| H-21 | 右栏 Thought Drop | 是 | 是 | 右栏卡点开倾诉面（Web 默认五卡之一） |
| H-22 | 右栏 Quiet gifts 预览（v2 五卡替代组预览） | 否 | 是 | ⋯ proxy=daily-quote |
| H-23 | 右栏 Records（v2 以 Practice log 卡代表） | 是 | 是 | 右栏卡可点 |
| H-24 | 右栏 Practice 组（低频仍在 ⋯） | 否 | 是 | ⋯ proxy=ground-exercise |
| H-25 | 右栏纪念物槽 | 未测 | 未测 | 本 spec 宽屏未逐点该行 |
| H-26 | 阿寅摸头热区 | 否 | 是 | DOM 在；武装/表现另测 |
| H-27 | 桌面更新条 | 不适用 | 不适用 | 桌面 Electron；Web 不测 |
| H-28 | 节日铺色背景 | 未测 | 未测 | 本 spec 宽屏未逐点该行 |
| H-29 | 接着练条件钮 | 未测 | 未测 | 本 spec 宽屏未逐点该行 |
| H-30 | 不放首页 | 否 | 否 | 指南针 FAB 不应出现 |
| H-31 | 隐藏 #btn-focus（主按钮代理） | 未测 | 未测 | 本 spec 宽屏未逐点该行 |
| H-32 | 码头 #quick-start-focus | 未测 | 未测 | 本 spec 宽屏未逐点该行 |
| H-33 | 陪伴方式三选一面板 | 否 | 是 | ⋯ proxy=companion |
| H-34 | 一分钟呼吸（产品面不挂；菜单无 breath） | 否 | 是 | ⋯ proxy=five-moments |
| H-35 | ⋯ Preferences 提醒 | 否 | 是 | ⋯ proxy=reminder |
| H-36 | ⋯ Preferences 收工 | 未测 | 未测 | ⋯ proxy=work-end |
| H-37 | ⋯ 顶行 Sign in（v2 顶栏承载） | 不适用 | 否 | v2 顶栏 Sign in；⋯ 内 account 行隐藏（子测 assertMenuPreferencesWithoutDuplicateSignIn） |
| H-38 | ⋯ Practice 陪伴方式 | 否 | 是 | ⋯ proxy=companion |
| H-39 | ⋯ Practice 接地 | 否 | 是 | ⋯ proxy=ground-exercise |
| H-40 | 右栏 Guided / ⋯ 冥想 | 是 | 是 | 右栏卡可点 |
| H-41 | ⋯ Practice 一天时刻 | 否 | 是 | ⋯ proxy=five-moments |
| H-42 | 左栏 Today 补登带字行 | 否 | 否 | 未能自动化：v2 隐藏带字行；补登走 ⋯ honesty（开放项·本刀不修布局） |
| H-43 | 右栏 + ⋯ 倾诉 | 否 | 未测 | ⋯ confide 行本 spec 分组 spot 未点；catalog 含 proxy |
| H-44 | ⋯ Practice 觉察 | 否 | 是 | ⋯ proxy=daily-noticing |
| H-45 | 右栏 Question / ⋯ 静观 | 是 | 是 | 右栏卡可点 |
| H-46 | 右栏 Practice log / ⋯ 旅程 | 否 | 是 | ⋯ journey-log 行 spot 可见未点 |
| H-47 | ⋯ Records 在场信号 | 否 | 是 | ⋯ proxy=presence-signals |
| H-48 | ⋯ Records 寅币 | 未测 | 未测 | ⋯ proxy=yin-coin |
| H-49 | ⋯ Inspiration 每日一句 | 否 | 是 | ⋯ proxy=daily-quote |
| H-50 | ⋯ Inspiration 禅影 | 否 | 是 | ⋯ proxy=zen-cinema |
| H-51 | ⋯ 芥子印（解锁后） | 未测 | 未测 | 闸关或未解锁时不强求 ⋯ 行 |
| H-52 | ⋯ 静思典藏印（逐枚解锁） | 否 | 是 | ⋯ proxy=zen-cinema |
| H-53 | ⋯ 壁纸 | 否 | 是 | ⋯ proxy=wallpapers |
| H-54 | ⋯ 画集 | 否 | 是 | ⋯ proxy=art-collection |
| H-55 | 右栏 Sit with Yin | 是 | 是 | 右栏卡可点 |
| H-56 | 右栏 / ⋯ 同心圆 | 否 | 是 | ⋯ proxy=focus-circle |
| H-57 | ⋯ 社区 | 否 | 是 | ⋯ proxy=community |
| H-58 | ⋯ 阿寅怎么说话 | 未测 | 未测 | ⋯ proxy=co-practice-contract |
| H-59 | ⋯ 提醒子页 | 否 | 是 | ⋯ proxy=reminder |
| H-60 | ⋯ 收工子页 | 未测 | 未测 | ⋯ proxy=work-end |
| H-61 | ⋯ 专注节奏 | 未测 | 未测 | 闸关或未解锁时不强求 ⋯ 行 |
| H-62 | ⋯ 今天的方向 | 未测 | 未测 | ⋯ proxy=today-direction |
| H-63 | ⋯ 心流星云 | 未测 | 未测 | 闸关或未解锁时不强求 ⋯ 行 |
| H-64 | ⋯ 在场 | 未测 | 未测 | ⋯ proxy=presence-field |
| H-65 | ⋯ 语言逃生行 | 否 | 是 | ⋯ proxy=language |
| H-66 | ⋯ Sound 逃生行 | 否 | 是 | ⋯ proxy=sound |
| H-67 | ⋯ 窗口置顶 | 不适用 | 不适用 | 桌面 Electron；Web 不测 |
| H-68 | ⋯ 窗口布局 | 不适用 | 不适用 | 桌面 Electron；Web 不测 |
| H-69 | ⋯ 全局坐下热键 | 不适用 | 不适用 | 桌面 Electron；Web 不测 |
| H-70 | ⋯ 健康快捷记录 | 未测 | 未测 | ⋯ proxy=health-shortcut-log |
| H-71 | ⋯ 通讯 | 未测 | 未测 | ⋯ proxy=newsletter |
| H-72 | ⋯ 帮助中心 | 否 | 是 | ⋯ proxy=help-center |
| H-73 | ⋯ 本机备份 | 未测 | 未测 | ⋯ proxy=local-backup |
| H-74 | ⋯ 练习研究 | 未测 | 未测 | ⋯ proxy=practice-study |
| H-75 | ⋯ 清晨仪式 | 否 | 是 | ⋯ ritual.menu_group 段三行可见；分组 spot 未点仪式行（menu integrity 子测已展开核对） |
| H-76 | ⋯ 情绪复位仪式 | 否 | 是 | ⋯ ritual.menu_group 段三行可见；分组 spot 未点仪式行（menu integrity 子测已展开核对） |
| H-77 | ⋯ 收工过渡仪式 | 否 | 是 | ⋯ ritual.menu_group 段三行可见；分组 spot 未点仪式行（menu integrity 子测已展开核对） |
| H-78 | My Favorites 组（有收藏才插入） | 否 | 是 | ⋯ proxy=journey-log |
| H-79 | 冷启动 E01 Checkout | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-80 | 冷启动 E02 吹花 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-81 | 冷启动 E03 清晨苏醒 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-82 | 冷启动 E04 深夜披毯 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-83 | 冷启动 E05 欢迎池 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-84 | 冷启动 E06 深夜 DORMANT | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-85 | 冷启动 E07 默认闭目 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-86 | 冷启动 E08 吹花气泡 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-87 | 冷启动 E09 Compass 首卡 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-88 | 冷启动 E10 Wellness 免责 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-89 | 冷启动 E11 摸头提示 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-90 | 冷启动 E12 提醒横幅 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-91 | 冷启动 E13 自动提示 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-92 | 冷启动 E14 Purpose/Privacy | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-93 | 冷启动 E15 目标首卡 | 不适用 | 不适用 | 冷启动；本 spec 不遍历 |
| H-94 | 顶栏展开 Notifications | 是 | 是 | inventory 主测已点 |## 未能自动化 / 须人工核对（禁止擅自改格子）

- **H-42 左栏 Today 带字补登**：v2 CSS 隐藏 `#ft-home-v2-honesty-log`；补登走 ⋯ `honesty`（开放项·本刀不修布局）。
- **H-43 / H-21 Thought Drop**：Web 默认 `?product=1` 右栏卡须可见可点；`?confide=1` 不替代右栏验收；Electron 首包须能打开。
- **H-75–H-77 仪式**：menu integrity 子测已展开 `ritual.menu_group` 并断言三行可见；本 inventory 用例未点仪式行。
- **H-10 / H-16–H-19**：窄屏专测（本 spec 1280 宽屏）。

## ⋯ 菜单完整性

打开 ⋯，按组展开后抽样核对 Practice / Records / Inspiration / Not alone / Preferences 行 **可见**、catalog **无重复 proxy**、v2 下 ⋯ 内 **account 隐藏**。

## 窄窗口问题清单（只报告 · 不修布局）

| 严重度 | 现象 | 视口 |
|---|---|---|
| 高 | 左栏 Where you are 底部文字被截断 | 1024×700 |
| 高 | 顶部横幅压在中间画面上 | 900×640 |
| 中 | Begin Practice 折成多行 | 900×640 |

截图：[1024×700](./home-layout-m5-narrow-1024x700.png) · [900×640](./home-layout-m5-narrow-900x640.png)

## 回归（本会话）

| 范围 | 结果 |
|---|---|
| `e2e/home-layout-m5-closeout.spec.js` | **绿** · inventory + menu integrity（chromium，本会话）；窄屏子测见 CI |
| 全量 smoke/e2e | **未跑** · 看 PR CI |
