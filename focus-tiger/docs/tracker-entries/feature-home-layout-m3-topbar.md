# feature/home-layout-m3-topbar

| 首页顶栏收起与展开 | UI/交互 | 待人工测试 | **主路径（1280×800 · `?product=1&homeLayout=v2`）**：打开是收起。左边是 Logo 和 Samatia。右边从左到右是展开键 ‹、Sign in、音符、齿轮、⋯。点 ‹ 后，展开键左边出现 My favorites、Language、Support Yin、Notifications，展开键变成 ›；再点或按 Esc 收起。未登录是 Sign in；已登录是邮箱首字母，点了走现有账号。音符走菜单 Sound。齿轮打开 Preferences。⋯ 打开现有菜单。Support Yin 仍是带小老虎的原按钮。有未读时红点在收起的展开键上，展开后在铃铛上。展开前后 Logo、左栏、中间、右栏、底条位置不变。**自动化**：`homeLayoutV2TopBar.test.js`、`homeLayoutV2Phase2.test.js`。**不测**：左栏数据、中间呼吸、右栏五格、窄屏、通知列表本身。 | — | — | — | `http://127.0.0.1:5173/?product=1&homeLayout=v2` · `#ft-home-v2-skeleton-topbar` | 2026-12-11 |
