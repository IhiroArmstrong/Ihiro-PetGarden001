---
ledger: Quiet Room 案头静物摆放选择器打开时不再被阿寅坐垫遮挡
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/quiet-room-desk-picker-above-yin-sprite

分支 `fix/quiet-room-desk-picker-above-yin-sprite`，基线 `origin/develop` @ `fb772ff18`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景（Testie T60b P1-1）

首页案头静物覆层挂在 `#ft-home-v2-center-stage` 内，舞台本身 `position: fixed; z-index: 1`（`Z.LOCAL`）形成独立堆叠上下文，覆层再设 `z-index: 1`。点击空槽弹出的「Place a keepsake here」选择器原本是覆层子节点，因此整块被同在 `#app` 下、`z-index: 3` 的 `#sprite-overlay`（阿寅与坐垫）盖住，标题与器物缩略图几乎不可见、点不到。

## 本支改动

- `focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.js`：
  - 打开选择器时，若文档有布局能力（真实浏览器，`root.getBoundingClientRect` 可用）且 `document.body` 存在，把选择器移到 `document.body`，以 `position: fixed` + 已登记的 `Z.GLASS_CARD`（18，高于 `Z.SPRITE` 3）显示；按覆层矩形换算原来的「水平居中、底部 18%、宽 min(320px, 60%)、最大高 42%」位置，视觉位置不变。
  - 关闭（Close / 选器物 / 清空槽位 / 再点同槽 / 隐藏开关 / 桌面变空 / `Escape` / `destroy()`）时把选择器移回覆层并清掉内联定位与层级；`destroy()` 额外兜底移除仍留在 body 上的选择器。
  - `Escape` 接入 `overlayEscapeStack`（`pushOverlayEscapeLayer`，id `quiet-room-desk-ornaments-picker`），只关闭最上层；关闭时释放该层。
  - 关闭状态下覆层与右下角开关仍保持 `z-index: 1`，不遮挡阿寅与 Begin Practice。
  - 无布局能力的测试文档保持选择器在覆层内，既有 `root.querySelector` 断言不受影响。
  - 未新增 `position: fixed` CSS 字面量、未写裸 z-index 数字，`check:z-index` 系列无需改 `Z_INDEX.md`。
- 新增 `focus-tiger/src/ui/quietRoomDeskPickerStacking.test.js`：关闭态保持低层、打开态 portal 到 body 且层级为 `Z.GLASS_CARD`、无布局文档保持旧契约、Close / 选器物 / Escape / 上层弹层优先 / `destroy()` / 隐藏开关均干净还原且无残留节点与 Escape 层。
- 未改 `quietRoomDeskOrnamentsBootstrap.js`、`Z_INDEX.md`、`desktop/*`、`cloud/*`、语言文件、`localeSliceModules.js`。

## 验证

- 1440×900 Playwright `/?product=1`（预置 1 件已结缘珍藏、已看过冷启动目标卡）：点 desk-left 空槽后选择器父节点为 `body`、`position: fixed`、`z-index: 18`；标题 (720, 552.3)、器物缩略图 (606.8, 600.8)、Close (839, 650.8) 三点 `elementFromPoint` 均命中选择器内部，未命中 `#sprite-overlay`。点缩略图后青花瓶落入槽位、选择器关闭并回到覆层；再次打开后 `Escape` 关闭干净；第三次打开点 Close 关闭干净。console error 0、page error 0。
