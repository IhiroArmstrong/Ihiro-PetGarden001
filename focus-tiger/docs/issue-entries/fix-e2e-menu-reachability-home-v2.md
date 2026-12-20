---
ledger: 基线修复 · menu-reachability E2E 对齐 Home Layout v2
kind: progress
status: 跟进中
updated: 2026-12-20
---

# menu-reachability E2E 对齐 Home Layout v2

- 日期：2026-12-20
- 分支：`fix/e2e-menu-reachability-home-v2`
- 基线：`origin/develop` @ `8f11d00ff`
- 范围：仅测试与测试契约；零产品运行时代码改动。

## 背景
`npm run test:e2e:menu-reachability -- --project=chromium`（`e2e/menu-full-reachability.spec.js` 的 `12/8 gate` 宽屏用例）在 `origin/develop` 基线失败：第一步就断言 `#ft-wide-more-menu [data-proxy="account"]` 可见，但 Home Layout v2 默认开启后，Sign in 只放在 v2 顶栏，⋯ 菜单里的 account 行按设计用 CSS `display: none` 隐藏（`src/ui/homeLayoutV2TopBar.js`：「Sign in lives only on the v2 top bar」）。因为 account 是目录第一行，后面两处基线不匹配一直被挡住，没有暴露出来。

## 根因核实
1. **account 行**：属测试侧与 Home v2 入口结构不匹配，不是产品 bug。顶栏 `[data-testid="ft-home-v2-topbar-sign-in"]` 通过 `proxyMenuItem('account')` 走同一个 account 动作，打开 `#email-journey-restore-panel`。
2. **my-practices 行**：`d99773de6`（Lock My Practices behind B-track membership while keeping the library readable）之后，未付费用户点 My Practices 仍打开可阅读的资料库 `#custom-rituals-library-panel`，只有新建 / 编辑 / 复制 / 开始才打开 Membership（`dispatchSecondaryChromeProxy` 里 `locked && proxy !== 'my-practices'`）。但 `listMenuReachabilityRows` 把所有 locked 行都映射成 `#yin-membership-card`，契约落后于产品口径。
3. **ritual-* 行**：RitualFlow 三行在自己的折叠分组 `ritual.menu_group` 下，`expandWideMoreMenuGroup(MENU_GROUP_PRACTICE)` 不会展开它，所以行保持 hidden。

## 改动
- `e2e/menu-full-reachability.spec.js`：宽屏且 `body.ft-home-layout-v2` 时，account 行改走顶栏 Sign in：先打开 ⋯ 断言 account 行仍在 DOM 且 hidden（锁定「按设计隐藏」），关掉 ⋯ 后断言顶栏 Sign in 可见、可用、点击未被遮挡，点击后仍断言 `#email-journey-restore-panel`。非 v2 时保留原来的 ⋯ account 行路径。ritual-* 行在展开分组后再展开 `ritual.menu_group` 分组头。`settleAfterRow` 关闭列表补上 `__practiceStudyConsentPanel`。其它菜单行的可达性断言不变。
- `src/core/menuReachabilityContract.js`：locked 的 `my-practices` 保留原本的 `#custom-rituals-library-panel` 结果契约，与 `dispatchSecondaryChromeProxy` 的例外一致；其它 locked 行（ritual-*）仍映射 Membership。

## 验证
- `npm run test:e2e:menu-reachability -- --project=chromium`：1 passed（0 failed / 0 flaky）。
- `node --test src/core/menuReachabilityContract.test.js`：8 pass。
- `npm run docs:check`：OK。

## 状态
待 CI 与人工确认；未标已验。
