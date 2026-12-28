---
ledger: 首页顶栏左侧 Samatia 旁新增极轻品牌副标
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/home-topbar-brand-tagline

分支 `feat/home-topbar-brand-tagline`，基线 `origin/develop` @ `26e2f7c8d`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

Armstrong 拍板：在首页顶栏左侧 `Samatia` 品牌标识旁，加一句极轻的单行品牌副标。

## 本支改动

- `focus-tiger/src/ui/homeLayoutV2TopBar.js`：
  - 在品牌容器 `.ft-home-v2-topbar__brand` 内、`Samatia` 字标之后，追加 1px 细竖线（`aria-hidden="true"`，`rgba(44, 31, 20, 0.18)`，高 12px）与副标 `span.ft-home-v2-topbar__brand-tagline`。`Samatia` 仍在自己的 `.ft-home-v2-topbar__wordmark` 节点里，既有针对字标本身的断言不受影响。
  - 副标样式：12.5px、font-weight 400、`rgba(44, 31, 20, 0.56)`、无底框无边框、`white-space: nowrap`、line-height 1.2。
  - `@media (max-width: 1099px)` 同时隐藏竖线与副标，避免窄屏折行或挤到右侧控件。
  - `paintTopBarLabels()` 在语言切换时同步刷新副标（与字标同一条 `onLocaleChange` 路径）。
  - 副标位于顶栏 `<header>` 内，随 T120 静置淡隐（`home-idle-recede.css` 对整个顶栏的 opacity）一起淡出，没有单独的淡出逻辑。
- 新增 `focus-tiger/src/locales/slices/home-topbar-brand-tagline.json`，键 `HOME_TOPBAR_BRAND_TAGLINE`：
  - EN：`A quiet space for clarity and inner growth.`
  - JA：`心を澄ませ、静かに育つ場所。`
  - ZH：`澄明与内在成长的静谧空间。`
- 新增 `focus-tiger/src/ui/homeLayoutV2TopBarBrandTagline.test.js`（7 例）：三语切片与合并包文案、渲染顺序与 `Samatia` 独立节点、位于顶栏内、EN↔JA 切换刷新、字体/颜色/不折行、`< 1100px` 隐藏规则、不自带淡出逻辑。
- 未改 `homeLayoutV2DesignFreezeSkeleton.js`、`GroundExerciseChoiceUI.js`、`RecoverResetPracticeUI.js`、`e2e/*`、`ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`（生成文件，不提交）。

## 验证

- Playwright `/?product=1`（已标记冷启动目标卡为已看）：
  - 1440×900 EN：副标可见、单行（高 15px）、顶栏高 48px，副标右缘到最左可见右侧控件（展开箭头）间距 794.1px；展开顶栏后间距 402.6px。
  - 1440×900 JA：单行，间距 835.6px；展开后 507.6px。
  - 1280×800 EN：单行，间距 634.1px；展开后 242.6px。
  - 1280×800 JA：单行，间距 675.6px；展开后 347.6px。
  - 1024×800 EN / JA：竖线与副标均隐藏，顶栏高仍 48px。
  - 全部 0 console error、0 page error。
- 双 Node 定向单测与仓库门禁：见交付回报。
- 状态：待人工验收（不标已验）。
