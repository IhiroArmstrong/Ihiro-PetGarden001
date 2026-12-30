---
ledger: "T158 samatia.app 主域名全链路收口 + 首页 Today 卡 quiet days 轻修"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# T158 首页 Today 卡 0 分钟温和留白与 favicon（2026-12-30，Asia/Shanghai）

分支 `feat/t158-today-zero-min-gentle-blank-and-favicon`，基线 `origin/develop` @ `7dfe0a5f62404d437f4071dbfa3b11f229db79e7`。未 push、未开 PR、未合入、未标已验。不改 `ISSUE_LEDGER.md`。

## 改动

- 首页 Today 卡在今日显示时长为 0 分钟时，不再显示 `0 min` / `0 分` / `0 分钟`，改为 EN `Ready when you are`、JA `準備ができたら`、ZH `随时可以开始`。文案放入独立切片 `src/locales/slices/t158-today-zero-min-gentle-blank.json`。
- 显示时长大于 0 时仍显示真实时长，保留原有字号；`quiet days` / `静かな日` 不变，未增加打卡或连续天数。
- 零分钟状态标记 `data-zero-minutes="1"`，使用 1.125rem、600 字重并允许自然换行；切换语言时同步重绘。
- `index.html` 添加 `<link rel="icon" type="image/svg+xml" href="/brand/logo-hands-sage.svg" />`，引用已存在的 `public/brand/logo-hands-sage.svg`。Vite 默认 base 为 `/`，与页面现有公共资源链接一致；Electron 通过 `focus-tiger://app/` 从 dist 根目录提供静态资源。

## 检查

- Node 24.24.0 与 Node 20.20.2，`TZ=UTC`：36 个相关测试文件，各 242 项通过。
- Chromium `/?product=1`：1440×900、1280×800，EN / JA 下零分钟文案均为单行，无横向溢出；图标请求返回 200，未请求 `/favicon.ico`，无控制台错误。
- 截图处于启动阶段（`ft-opening-stage-pending`），左侧卡片尚未显现，因此未通过截图完成人工视觉验收。

未进行人工验收。
