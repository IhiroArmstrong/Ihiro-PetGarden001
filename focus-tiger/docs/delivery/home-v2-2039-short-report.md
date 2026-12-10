# 首页新 UI（#2039）· 短报告

> 工作目录：`.worktrees/home-layout-design-freeze-skeleton`  
> 设计基准（勿改）：[task-home-layout-design-freeze.md](../task-briefs/task-home-layout-design-freeze.md)  
> 验收图（仓库根）：`Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png`、`Home v5 · 右上按钮调整-右上展开态@2x (1).png`

## 大白话

打开 `homeLayout=v2` 时，首页已从「虚线骨架」改成按设计冻结的五区真界面：新顶栏、左三卡、中间老虎与 Begin Practice、右五格、底旅程条，并尽量藏掉旧首页那套排法。  
开关仍默认关，关掉参数应仍是老产品首页。  
代码都还在本机未提交，没有 push，PR #2039 也还没合。  
本机单元测试 18 条已过，但自动化浏览器截屏时 WebGL 起不来，应用没进主页，截到的图不能当验收依据，需要你本机 Safari 按三个宽度亲自对图。  
付款/Support 胶囊被顶栏搬家，契约测试本轮未跑，合 PR 前须补跑。

## Git

| 项 | 值 |
|---|---|
| 改动前 HEAD（仍合 #2038 的基点） | `a5dcfbba9ba7145376d04c25946ac5db376e2014` |
| 当前 HEAD | `a5dcfbba`（无新 commit，改动在工作区） |
| 分支 | `feature/home-layout-design-freeze-skeleton`（相对 `origin` ahead 3，**未 push 本轮改动**） |
| PR | [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) · **OPEN** · 未 merge |

```text
## feature/home-layout-design-freeze-skeleton...origin/feature/home-layout-design-freeze-skeleton [ahead 3]
 M  focus-tiger/src/core/homeLayoutV2Phase2Stores.js
 M  focus-tiger/src/locales/localeSliceModules.js
 M  focus-tiger/src/ui/HomeThreeZoneUI.js
 M  focus-tiger/src/ui/NarrowIdleShell.js
 M  focus-tiger/src/ui/WideIdleMoreMenu.js
 M  focus-tiger/src/ui/homeLayoutV2.js (+ tests)
 M  focus-tiger/src/ui/homeLayoutV2DesignFreezeSkeleton.js (+ tests)
 M  focus-tiger/src/ui/homeLayoutV2Phase2.js (+ tests)
??  focus-tiger/src/ui/homeLayoutV2TopBar.js
??  focus-tiger/src/locales/slices/home-layout-v2-design-freeze.json
??  focus-tiger/public/brand/logo-hands-sage.svg
??  focus-tiger/docs/delivery/…
```

**测试（本机）**：`node --test src/ui/homeLayoutV2*.test.js src/ui/homeLayoutV2Phase2.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` → **18 pass / 0 fail**。

**未跑**：`npm run test:payment-contract`、全量 smoke/e2e。

---

## 五区：设计基准 → 现状 → 还差

### 1. 顶栏（§1.2 / §1.3）

| 设计基准 | 现状（`homeLayoutV2TopBar.js` + phase2 handlers） | 还差 |
|---|---|---|
| 左：深绿双手 Logo + Samatia；右：默认收起，展开组 / 常驻组名单与顺序按 Brief | 新顶栏 DOM/CSS；`logo-hands-sage.svg`；展开状态 `localStorage`；Support 胶囊、`Menu`、通知、环境音等 DOM 迁入顶栏槽位 | **本机 Safari 对 Home v5 展开图**：展开后左右顺序、箭头方向、与现网 Support 胶囊像素级是否一致；Sign in / 设置 / 语言 真机点一遍 |
| Support 不进 Menu；收放交互 | `data-testid=ft-home-v2-topbar-expand/collapse`；`ft-home-v2-topbar-expanded` body 类 | 展开态截图本轮 **未成功**（见下节） |

### 2. 左栏（三卡）

| 设计基准 | 现状 | 还差 |
|---|---|---|
| Calm 圆环；Today 仅分钟+练习天数；Where you are 指南针+?+一周点，无阶段名、无第二进度条 | `homeLayoutV2DesignFreezeSkeleton` 玻璃三卡；phase2 聚合写入 Today 槽；旧 TODAY 标题 / honesty log / elsewhere 等在 v2 路径隐藏 | **指南针视觉**与 v5 稿逐像素；圆环数据是否与现网 Calm 一致；左缘是否仍裁切（760 / 1121 眼验） |
| 不要旧文案块 | `homeLayoutV2.js` 跳过左 chrome；去掉 lifetime 等于 Today 卡 | — |

### 3. 中间

| 设计基准 | 现状 | 还差 |
|---|---|---|
| 老虎 + `Whenever you are ready.` + 唯一实心 **Begin Practice** → 呼吸练习；无时长；无 Sit with Yin / Try another | `WideIdleMoreMenu` / `NarrowIdleShell`：问候文案、Begin → `micro-ritual`；隐藏 try-another 等 | 窄壳与中宽是否都无旧主按钮；老虎舞台与 v5 留白比例 **眼验** |
| WebGL 老虎 | 依赖现网 sprite 管线 | Playwright 环境 WebGL 失败，自动化无法验中间区 |

### 4. 右栏（五格）

| 设计基准 | 现状 | 还差 |
|---|---|---|
| 仅五行 Sit with Yin / Thought Drop / Guided meditation / Sit with a question / Practice log | 设计冻结模块重建右栏，`proxyMenuItem` 接菜单能力；隐藏 preview rail / Ground / Reset | 每行点击是否进对入口（本机点测）；副标题英文断行与 v5 **眼验** |
| 不叠旧 preview rail | `HomeThreeZoneUI` / skeleton 隐藏旧 rail | — |

### 5. 底条（H-03）

| 设计基准 | 现状 | 还差 |
|---|---|---|
| 旅程阶段名只出现在底条；不要三圆钮底条 | phase2 旅程条同步仍在 v2 底区；760 布局为侧栏+底条 inset（`homeLayoutV2.js`） | 阶段文案、与左栏指南针同一条旅程的 **数据一致** 眼验；760 右栏是否压底条 **眼验** |

### 横切

- **底色**：仍走现网暖米玻璃 class，未改扁平米色（实现侧未换全局 theme）。
- **骨架标注**：原 SKELETON 虚线/英文调试标已从新布局代码路径移除。
- **三宽度**：CSS 带宽类 `phone/tablet/desktop`；760 为 tablet 带，逻辑上单测已更新，**视觉以 Brief + Safari 为准**。

---

## 对照截图

### 设计基准（仓库根，勿改）

| 用途 | 文件 |
|---|---|
| 默认 | `Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png` |
| 顶栏展开 | `Home v5 · 右上按钮调整-右上展开态@2x (1).png` |

### 实现截屏（自动化 · **无效，仅供排查**）

Playwright/Chromium 下 `main.js` 因 **WebGL 初始化失败** 未进入产品首页（`body` 无 `ft-home-layout-v2`，无五区 id），故下列 PNG **不是** 真实 UI，**不得**用于验收：

| 文件 | 说明 |
|---|---|
| [impl-1121x800-v2-default.png](./home-v2-screenshots-2039/impl-1121x800-v2-default.png) | 无效 |
| [impl-1366x800-v2-default.png](./home-v2-screenshots-2039/impl-1366x800-v2-default.png) | 无效 |
| [impl-760x800-v2-default.png](./home-v2-screenshots-2039/impl-760x800-v2-default.png) | 无效 |
| [impl-1121x800-legacy-off.png](./home-v2-screenshots-2039/impl-1121x800-legacy-off.png) | 无效 |

**顶栏展开态**：因页面未加载，未生成有效对照图。

### 请你本机验收（Safari，有效对照）

在 skeleton worktree 起服务后（端口以你本机为准，口令里为 **5174**）：

1. `http://127.0.0.1:5174/?product=1&homeLayout=v2` — 窗口宽 **1121、1366、760** 各截一张。  
2. 同 URL、宽 1121：点顶栏 **›** 展开，截一张，对照 Home v5 展开图。  
3. `http://127.0.0.1:5174/?product=1`（无 v2）— 确认仍是 **老首页**。

建议并排：左 Home v5 默认 PNG，右 Safari 1121 默认截屏，逐区标一致 / 还差。

---

## 开关关闭时是否仍是老界面

- **代码意图**：`isHomeLayoutV2Enabled()` 仅在 `?homeLayout=v2` 或 storage 为 `1` 时为真；默认关。v2 专属 chrome / 设计冻结同步不应在纯 `?product=1` 路径执行。  
- **本回合自动化**：因 WebGL 失败，**未能**在浏览器里目视确认；请你用上面第 3 步在 Safari 确认。

---

## 推送与合入

- **本轮实现：未 push**（工作区改动未 commit）。  
- **#2039：仍未合（OPEN）**；请勿在核对员与你点头前 merge。

---

## 待你决定 / 待你知道

- 是否将当前工作区 **commit** 到 `feature/home-layout-design-freeze-skeleton`（仍可不 push，直到你点头）。  
- Safari 三宽 + 展开态对照后，把「还差」项收敛成下一刀或 #2039 内补丁。  
- 合 PR 前在本 worktree 跑：`cd focus-tiger && npm run test:payment-contract`。