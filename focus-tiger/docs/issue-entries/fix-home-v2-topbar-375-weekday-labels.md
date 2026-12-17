---
ledger: home-v2-topbar-375-weekday-labels
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/home-v2-topbar-375-weekday-labels · 375 展开顶栏 / F-100 星期标签 / Today 进行中分钟

基线 `origin/develop` 指定提交 `3aba61ca`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## 逐项

| 项 | 3aba61ca 现状 | 本支处理 |
|---|---|---|
| 375 展开顶栏 Support Yin 压住 Samatia | 在 `3aba61ca` 上，375 的 v2 顶栏被窄屏 idle shell（z 30）盖住，展开钮点不到；上一刀 `fix/home-v2-responsive-zindex-r41`（`6b3b2308`，未合入）把顶栏抬到 z 32 后，展开组向左伸出视口，压住品牌字。 | `homeLayoutV2TopBar.js`：phone 档把 `#ft-home-v2-skeleton-topbar` 提到 `Z.NARROW_STAGE`；≤560px 且展开时，品牌 + 展开钮 + Sign in/♪/设置留在第一行，展开组（My Favorites / Language / Support Yin / 🔔）绝对定位到第二行整宽；Support 面板在展开态增加顶部内边距，标题不被第二行盖住。≥561px（含 1280）样式不变。 |
| F-100 左栏 7 天点下 Fr–Th 星期标签在首页 v2 不可见 | 镜像节点在 DOM 中但文字为空。`syncHomeLayoutV2WeekDots` 只在 `syncHomeLayoutV2Phase2` 完整路径里调用；启动时 heatmap 先以空标签渲染并记下 frame key，之后标签写入但 lit/today 签名不变，`syncHomeLayoutV2Phase2AfterHeatmap` 在 frame key 相同处提前返回，镜像再也不执行。 | `homeLayoutV2Phase2.js`：在 heatmap frame key 相同的提前返回、以及 phase2 同步参数相同 / 仅 live Today 变化的提前返回处，补调 `syncHomeLayoutV2WeekDots(document)`（镜像是幂等的）。 |
| F-100 Today 进行中分钟稳定性 | 实测：Begin Practice → 5 min，Focusing 状态下约 26 秒、每 500 ms 采样 32 次，Today 始终 `1 min`，卡片框 `16,154,280×121`、数值框 `33,199,246×37` 不变。 | 未发现跳动，未改代码。备注：开始后几秒即显示 `1 min`（不足 1 分钟按 1 显示的既有规则），Where 卡同时显示 `0 minutes altogether`，两处口径不一致，留给后续判断。 |

## 未改

- `main.js` 7654 行，零改动。
- 未碰 `ConfideToYinUI.js`、`homeLayoutV2RightWire.js`、Inbox / Reflection、Daily Noticing / F-151。
- 375 底部右栏预览条 / Begin Practice / 三圆图标 / 旅程条叠压，以及 375 Where 卡正文与 7 天点不显示，属上一刀响应式分支范围，本支未处理。

## 验证

- 相关单测（含新增 `homeV2Topbar375WeekdayLabels.test.js`）37/37 通过。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 通过。
- 模拟点击 `http://127.0.0.1:5182/?product=1` @ 1280×800 / 375×812，截图在 `/workspace/retest-topbar-375-weekday/`。
