# 官网新增创始人信与环境音试听预览

- 日期：2026-12-27（北京时间）
- 分支：`feat/marketing-site-founders-note-and-ambient-preview`
- 基线：`origin/develop` `b89b065e4`
- 范围：仅 `marketing-site/**` + 本记录；未改 `focus-tiger/src/`、`focus-tiger/docs/audit/`、`ISSUE_LEDGER.md`、`localeSliceModules.js`。未 push、未开 PR、未部署 Cloudflare。

## 改动
- `marketing-site/index.html`：在定价区之后新增 Founder's Note（`#founders-note`），英文逐字采用 Armstrong 2026-12-27 定稿原文，署名 `— Armstrong, creator of Samatia`；其后新增环境音试听区（`#ambient-preview`）。
- `marketing-site/ja.html`：同一位置新增日文创始人信（保留同一英文署名）与日文试听区。
- `marketing-site/ambient-preview.js`：点击才播放，加载时不创建音频、不请求音频；同一时刻只播一首；再点当前曲暂停；点另一首会停止并回到开头前一首；`aria-pressed` / `aria-label` 同步；`role="status"` 提示；播放失败只显示温和的 EN/JA 文案，不显示底层报错。
- `marketing-site/styles.css`：暖纸信笺与试听卡片样式；hover 放在既有 `@media (hover: hover) and (pointer: fine)` 内；尊重 `prefers-reduced-motion`。
- `marketing-site/assets/audio/`：从仓内合规曲目裁出 3 段 23 秒、96 kbps、首尾各 1.5 秒淡入淡出的 MP3：
  - `preview-mer-ka-ba.mp3`（Mer-Ka-Ba — Jesse Gallagher，YouTube Audio Library）276,837 B
  - `preview-dreamland.mp3`（Dreamland — Aakash Gandhi，YouTube Audio Library）276,837 B
  - `preview-meditation-impromptu.mp3`（Meditation Impromptu 02 — Kevin MacLeod，CC BY）276,837 B
  - 合计 830,511 B（≤ 1.2 MB）。页面附署名行，含 Kevin MacLeod (incompetech.com)。
- `marketing-site/ambient-preview.test.js`：锁定逐字英文、日文署名与价格口径、无 autoplay、体积上限、单曲互斥、暂停、失败降级与结束复位。

## 验证
- `node --test marketing-site/*.test.js`：Node v24.24.0 与 v20.20.2 均 108/108 通过。
- 1440×900 本地静态服务模拟点击：EN/JA 均无加载时音频请求；点第 1 首 → pressed true；点第 2 首 → 第 1 首 false、第 2 首 true；再点第 2 首 → false；3 个音频 URL 均 200；0 console.error / pageerror。
- 仓库门禁见回报。

## 状态
本地验证通过，已打包零冲突 bundle；未 push、未开 PR、未标已验。
