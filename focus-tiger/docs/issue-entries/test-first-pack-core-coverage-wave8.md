# 首包核心纯逻辑补测 Wave 8（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave8`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上递归扫描 `src/core/`（含子目录）637 个非测试 `.js` 模块与全仓测试文件的引用关系，筛出没有任何测试文件直接引用的模块，排除 Wave 2–7 已补测的 12 个模块、已有测试间接覆盖的模块（如 `helpCenterQuietSitAliases.js` 已被 `helpCenterAskSearch.test.js` 覆盖、`seasonal/seasonalClock.js` / `seasonal/lookupHorizon.js` 已被 `seasonal/seasonalTheme.test.js` 覆盖）、夹具/登记表类，以及 `/workspace/next-batch-bundles/` 现有 bundle 触碰的文件后，按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/practiceDeepLinkMainAttach.js` | UJ-14 我的练习分享与导入（导出 / 短链 / 撤销 / 预览保存 / 深链），**P1**；盘点后新增 N-07 自定义练习分享与桌面深链（T119） | 把 Web Sit 深链宿主（`?start=sit&min=N`）接到 main.js 真实产品上下文，并把上下文映射到共用的 Sit-from-Idle 流程；决定深链在冷启动、专注中、结算待处理、Arrival 已开等状态下是开始、静默消费还是提示；此前无任何测试直接引用。对应优先方向「自定义仪式 / 分享短链」 |
| `src/core/seasonal/bootSeasonalThemeChrome.js` | UJ-39 声音与氛围：音符/Sound 面板、开始结束铃、夜间略暗、氛围层，**P1**；F-092 节庆气色 / F-093–F-096 节日氛围 | main.js 启动 Seasonal Theme 外观的入口：按实时时钟（`?mockDate` QA）、语言地区、订阅权益与 `?seasonal=` 调试参数解析当前节日主题，推给 `SeasonalThemeChromeUI`，并暴露 `sync` / `getActive` / `dispose`；此前无任何测试直接引用。对应优先方向「壁纸 / 音效 / 夜间模式偏好」中的氛围层 |

## 新增文件
- `src/core/practiceDeepLinkMainAttach.test.js`（30 例）
- `src/core/seasonal/bootSeasonalThemeChrome.test.js`（18 例）

## 现在被锁住的不变量
### practiceDeepLinkMainAttach
- 模块导出恰为 `attachPracticeDeepLinkWebHost` / `productSitIdleOpts` / 再导出的 `handleSitClickWhenIdleChrome` 与 `takePracticeDeepLinkFocusMinutes`，两个再导出与源模块同一引用。
- `productSitIdleOpts`：completionPending / arrivalOpen / isFocusing / microRitualOpen 如实映射；`resolveSitClickWhenIdle` 把 focusing 与微仪式锁透传给 sessionUiGate；cancelPending、startArrival、beginFocusWithSelectedMode（带当前所选陪伴模式）逐一委托；hideHonesty 同时隐藏 honestyBridge 与 honestyCheckInUI，honestyBridge 缺失时不抛错。
- 经该映射走 Sit-from-Idle：结算待处理 → 不做任何事；start-arrival → 取消待处理、隐藏 honesty、开 Arrival；Arrival 已开 / 判定 ignore → 不启动；begin-focus → 以所选模式开始专注并返回 true。
- `attachPracticeDeepLinkWebHost`：先 `markAppReady`，返回带 `noteReady` / `tryApply` / `dispose` 的宿主。
- 合法 Sit 深链在空闲首页 → 开 Arrival 并写入本次加载的深链分钟数，take 后清空；重复 tryApply / noteReady 不再二次启动（只消费一次）。
- 非法分钟、breath、未知 start → 丢弃提示，toast 元素标记 `practice-deep-link-toast`；结账回跳参数（`tip=success`）优先 → 静默忽略；UI 未就绪时非法链接静默丢弃、不提示。
- 遮罩忙、结算待处理、判定 ignore、CELEBRATE → 忙碌提示；Arrival 已开或正在专注（已在 Sit 路径上）→ 静默消费，不写分钟数。
- 欢迎动画播放中、冷启动目标卡打开、冷启动目标待定 → 延后并每 400ms 轮询，条件解除后应用；可选冷启动钩子缺失或目标卡无 `isOpen` 不阻塞；`dispose` 停止轮询，之后不再应用。

### bootSeasonalThemeChrome
- 订阅用户在圣诞窗口内（`?mockDate=2026-12-20`）→ 当前主题 christmas，`#app` 与 `<html>` 写入 `data-seasonal-theme`，挂上 winter-quiet-wash；窗口外、未订阅、storage 为 null → null 且不挂任何外观。
- 畸形 `mockDate` 回落真实时钟不抛错；语言 `ja-JP` / `en_GB` / 空 / 缺省均可解析。
- 空闲启动显示每日一次的节日短句并记录已显示；忙碌启动只挂 wash、不显示短句也不消耗当日名额；忙碌解除后 sync 显示短句，重复 sync 不重复挂 wash。
- sync 实时重读权益：失去订阅 → 清空主题、wash 与根节点属性；启动后获得订阅 → sync 后出现主题。
- dispose 移除 wash、短句与根节点属性，重复调用不抛错；getActive 保留最后一次解析结果。
- 默认参数：省略 search 时读取 `location.search`（存在时）；省略 storage 时为 null；省略 language 时读取 `navigator.language`，navigator 不存在时回落空串；不传参数不抛错。

## 观察（非阻塞，未改产品代码）
- 未发现真实业务 bug。记录三点当前行为：
  1. `bootSeasonalThemeChrome` 的 `storage` 默认值为 `null`，不会回落到 `localStorage`；而内部 `SeasonalThemeChromeUI` 在 storage 为 null 时会回落 `localStorage`。因此调用方不传 storage 时，权益判定视为未订阅。当前 main.js 显式传入 `localStorage`，无实际影响。
  2. `search` 在 boot 时固定，之后 `sync()` 仍用启动时的查询串；运行中改 URL 不会改变 mockDate。
  3. 深链遇到「正在专注」时，`isAlreadyOnSitPath` 先判为已在 Sit 路径而静默消费，因此 `resolvePracticeDeepLinkApply` 中 FOCUSING → 忙碌提示的分支在这条接线上不会触发；用户已在专注中，静默消费符合预期。

## 验证
- `node --test src/core/practiceDeepLinkMainAttach.test.js`：30/30 通过；行 / 分支 / 函数覆盖率 100%
- `node --test src/core/seasonal/bootSeasonalThemeChrome.test.js`：18/18 通过；行 / 分支 / 函数覆盖率 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
