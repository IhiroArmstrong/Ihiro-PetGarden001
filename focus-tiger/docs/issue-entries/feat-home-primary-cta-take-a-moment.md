---
ledger: 首页主按钮文案 Begin Practice → Take a Moment（JA ひと息つく，ZH 停一拍）
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/home-primary-cta-take-a-moment · 首页主按钮文案改为 Take a Moment

分支 `feat/home-primary-cta-take-a-moment`，基线 `origin/develop` `7457918f6`。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

- `src/locales/slices/home-begin-practice.json`：专用 key `HOME_BEGIN_PRACTICE` 三语改为 EN `Take a Moment` / JA `ひと息つく` / ZH `停一拍`。同切片的 `HOME_SIDE_NAV_HEADING` 不动。
- 全仓检索确认只有这一个切片拥有 `HOME_BEGIN_PRACTICE`；`en.json` / `zh.json` / `ja.json` 基线没有该键；云端冻结表 `cloud/src/lib/tasteUiCopySlicesFreeze.ts` 只镜像 Why Samatia、首页问候、回归问候、Confide 固定回复四个切片，不含本键。
- 宽屏 `WideIdleMoreMenu.js` 与窄屏 `NarrowIdleShell.js` 都用 `t('HOME_BEGIN_PRACTICE')` 同时写按钮文字和 `aria-label`，所以无障碍名称随新文案一致。DOM id `#ft-home-begin-practice` / `#ft-narrow-home-begin-practice` 与 `data-testid` 未改，业务逻辑未改。
- 其他面板里通用的「开始练习」按钮不动，例如 `custom-rituals-library.json` 的 `CUSTOM_RITUALS_START`（`Begin practice`）。

## 断言同步

- `e2e/first-pack-core-journeys.spec.js`：J2 的 EN → JA → EN 三处与 J1 的一处展示断言改为新文案。
- `e2e/product-shell.smoke.spec.js`：首页 v2 主按钮三语正则改为新文案。
- 新增 `src/locales/homeBeginPracticeTakeAMomentCopy.test.js`：锁定合并后三语值、旧值不再出现、该键只由 `home-begin-practice.json` 拥有、两个首页壳仍从该键写文字与 `aria-label`，以及通用仪式按钮未被改动。

## 未改（并行边界）

- 修复丙的 `e2e/helpers/home-layout-m5-inventory.js`、`e2e/helpers/home-layout-m5-inventory-spec.js`、`e2e/custom-rituals.spec.js` 里的 `Begin Practice` 只是诊断标签、清单描述或用例标题，不是展示文字断言，按约定不碰。
- `e2e/home-layout-m5-closeout.spec.js` 的 `'H-05 Begin Practice'` 同样只是传给 `expectClickTargetReady` 的诊断标签，不校验文字。
- 未改冻结 `ja.json` / `en.json` / `zh.json`，未提交 `localeSliceModules.js`，未改 `homeLayoutV2DesignFreezeSkeleton.js`。

## 未做

- 未做浏览器截图走查。本记录不等于人工已验。
