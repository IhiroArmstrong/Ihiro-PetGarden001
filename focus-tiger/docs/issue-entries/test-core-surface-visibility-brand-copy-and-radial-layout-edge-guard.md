---
ledger: 可见性规则 / 品牌首次反思门禁 / 今日方向横幅 / 文案切片浮层 / 可见文本脏字符 / 宽屏径向布局 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-surface-visibility-brand-copy-and-radial-layout-edge-guard

基线：`origin/develop` `7d81d0aeb`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/a13SurfaceVisibility.js` | 未发现真实 P1/P2。surface 为 null / undefined / 缺字段 / 未知或原型样式依赖名（`__proto__`、`constructor`）均按「无条件可见」返回 true；confide 门禁对非字符串、非 en/zh/ja 的 locale 返回 false；非字符串 search 不抛错。小观察：显式传入 `opts = null` 会抛 TypeError（默认参数只对 undefined 生效）；检索调用方均为测试且不传 null，未改。 |
| `src/core/brandYinWayFirstReflectGate.js` | 未发现真实 P1/P2。损坏 JSON / 非对象载荷回退 `{ shown: false }`；`__proto__` 载荷不污染原型；存储缺失或 getItem 抛错回退默认；mark 后 setItem 抛 QuotaExceededError 或静默不写入时，会话内 WeakMap 保留已展示状态，不会重复弹出；retention 快照对损坏 / 非有限 `firstSessionCompleteAt` / 原型键均回退。 |
| `src/core/todayDirectionOptionsBanner.js` | 未发现真实 P1/P2。纯评估函数，无 DOM / 定时器，重复评估结果一致且不改写存储；storage 为 null / undefined / 抛错时不展示；已存版本为 `abc` / `NaN` / `Infinity` / 负数时按 0 处理并正常给出刷新提示；忙碌窗口与站内提醒一致。小观察：忙碌判断显式传 `null` 会抛错，唯一生产调用方 `main.js` 不经过该函数（直接用快照推导），未改。 |
| `src/core/uiCopySliceOverlayState.js` | 未发现真实 P1/P2。`__proto__` / `constructor` 等键不在白名单，解析时丢弃且不污染原型，查询返回 null；空 entries 得到冻结空表，查询回落本地文案；空白 / 非字符串 / 超 600 字符条目逐条丢弃；畸形 body、未知 schema、locale 不符返回 null；切换 locale 后旧 locale 查询返回 null；非法 tier key 会清掉当前首页问候 tier。小观察：body locale 为 `ja-JP` / `zh-CN` 这类带地区码时归一为 `en`，云端若下发地区码则日/中文覆盖不生效；当前接口约定为 en/zh/ja 短码，未改。 |
| `src/core/visibleTextPoison.js` | 未发现真实 P1/P2。null / undefined 视为干净；只匹配整词，`xundefined` / `NaNs` 不误报；正则无 `g` 标志，重复调用结果稳定；约 200 万字符输入毫秒级完成，无回溯爆炸；strict 模式下 nullish DOM 值抛错，非 strict 只记录并跳过写入。 |
| `src/core/wideMenuRadialLayout.js` | 未发现真实、可达的 P1/P2。项数 0 / 1 / 负数 / NaN 收敛为单个起始角；5000 项仍全部有限且落在 150° 内；有限锚点下 5 个图标坐标全部有限。小观察（均为防御性边界，生产调用不可达，未改）：① `wideMenuRadialAnglesDeg(Infinity)` 抛 `Invalid array length`，唯一调用传入常量 5；② 锚点 / 视口为 NaN 时 `layoutWideMenuRadialIcons` 与 `estimateWideMoreBtnAnchor` 产出 NaN 坐标，且退化判断因 NaN 比较为 false 而不退化——极坐标定位 `_placeRadial` 已注明退役、改由 CSS 定位，浏览器 innerWidth/innerHeight 不会是 NaN；③ `wideMoreMenuGroupForProxy('__proto__' / 'constructor' / 'toString')` 会返回继承属性（对象或函数）而非 null，proxy 只来自产品内写死的 `data-proxy`，不含这些名字。 |

## 新增单测

- `src/core/surfaceVisibilityBrandCopyRadialEdgeGuard.test.js`（39 条，纯 Node、离线）

未标已验，待人工确认。
