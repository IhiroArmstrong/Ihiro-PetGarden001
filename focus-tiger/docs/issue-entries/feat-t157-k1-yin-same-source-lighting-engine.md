---
ledger: "T157-K1 前景阿寅同源光影引擎 + 蒲团接地接触影与方向柔影"
kind: progress
status: 待合入
updated: 2026-12-29
---

# T157-K1 前景阿寅同源光影引擎 + 蒲团接地接触影与方向柔影（2026-12-29，Asia/Shanghai）

分支 `feat/t157-k1-yin-same-source-lighting-engine`，基线 `origin/develop` @ `c31d68cc0c147b2a63d82eb70f88a22cf85fc639`。以绿包交付，未推送、未开 PR、未合入、未标已验，待 Armstrong 人工确认。

## 边界

- 不改 `<canvas>`、不重渲染序列帧、不改 `decode()`、帧加载队列与 CapCut crossFade 门闩。
- `SpriteSequencePlayer.js` 仅 +7 行：import、构造函数末尾 `attachYinZenRoomLighting(this)`、`dispose()` 中 `destroy()`。光影引擎只通过 MutationObserver 观察两张帧 `<img>` 的 `src` / `style`，不介入播放逻辑。
- 未触碰 `homeLayoutV2.js`、`home-zen-lighting.css`、`zen-space-backdrop.css`、`main.js`、`index.html`、`localStateKeys*`、冻结主 JSON、`localeSliceModules.js`。

## 实现

- 新增 `src/character/yinZenRoomLighting.js`、`src/character/yinZenRoomLighting.test.js`、`src/styles/yin-zen-room-lighting.css`。
- CSS 沿用 `homeLayoutV2ZenLighting.js` 的做法：Vite `?inline` 动态引入后注入 `<style id="ft-yin-zen-room-lighting-styles">`，避免 `node --test` 静态加载 `.css` 报错；`vite build` 产物含该样式。
- 房间来源：`#ft-zen-space-backdrop` 的 `data-mode`（`preset-1/2/3` → `zen-room-1/2/3`，`custom` 或缺失 → `default`），兼容 `data-zen-room` 与背景图 `src` 中的 `zen-room-N`。昼夜来源：`data-circadian-period`（morning / midday / evening / night，非法回落 midday）。
- 层 1（轮廓内方向光）：`stage` 内两张帧图之上各叠一层 `div.ft-yin-zen-light`（当前帧 + crossFade  outgoing 帧各一层，各自跟随对应图的 opacity，避免叠化时双影错位），`mask-image` / `-webkit-mask-image` 指向该帧 `src`，`mask-size: contain`、居中、不重复，并同步 `transform` / `transform-origin`（displayFit + playback zoom）。空或非法 `src` 时 opacity 置 0，不出现矩形硬边。房间光源表 `roomLightPresets`：zen-room-1 左窗斜阳、zen-room-2 右侧庭院明光、zen-room-3 右后障子暖光 + 壁龛顶暖灯、default 柔和正面环境光；轮廓内 soft-light 方向暖光 + 背光侧微弱冷暗面。后插入的兄弟节点（如口型同步叠层）出现时，光层自动移回最上方。
- 层 2（昼夜色温）：`#sprite-stage[data-yin-zen-period] > img` 上极克制的 `filter`：清晨轻微清暖、正午不变、黄昏微琥珀、夜晚降亮度并转暖灯色。
- 层 3（接地影）：帧图之下 `div.ft-yin-zen-ground`，含贴底接触影与方向柔散投影两个椭圆；投影朝当前房间光源反方向偏移（room-1 向右、room-2 / room-3 向左），黄昏略拉长偏暖、夜晚收拢。
- 通过 MutationObserver（初始化读取 + `update({ room / roomId, period })` 可编程覆盖，传 null 恢复跟随背板）响应变化；相同值不重复写属性，避免观察回环。
- `prefers-reduced-motion: reduce` 与 `body.focusing` / `body.ft-narrow-focusing` 下停掉光层微弱呼吸动画与过渡。
- `destroy()`（由 `dispose()` 调用）断开全部观察器、移除新增节点、样式节点与 stage 上的数据属性 / CSS 变量。
- 纯 DOM API，无 innerHTML / outerHTML / insertAdjacentHTML，不写存储；CSS 无 `position: fixed`、无 z-index 字面量，层级靠 DOM 顺序。
- 非真实 DOM 环境（既有单测 mock 缺少 `setAttribute` / `insertBefore`，或无 MutationObserver / 背板）静默不挂载、零报错。

## 验证

- 双 Node（24 / 20）定向单测：`yinZenRoomLighting.test.js` 17/17；`src/character/` 全部 18 个角色序列守卫测试 224/224；`enUiNonReligiousCopyGuard` + `jaCopyGuards` + `localStateKeyLiteralScan` 24/24。
- `vite build` 通过，产物含 `yin-zen-room-lighting-*.js` 内联样式。
- 未做浏览器实拍；视觉效果待人工确认。
