# Samatia（Focus Tiger）全视角产品系统架构图（2026-12-26）

- **交互式架构图页面**：[Samatia 全视角产品系统架构图（2026-12-26）](https://cursor.com/canvas/store-66e39e98-7905-499c-968d-e560a388a3f4/7a77a57a-776d-4c4a-8932-e489c55fa0f5)
- **只读核对基准**：`origin/develop` `aad46f65b3cc5f868c16aad0fc04d5958da8609c`（`2026-12-26 16:22:17 +0800`，最新提交 `#2647`）
- **核对依据**：`focus-tiger/package.json`、`focus-tiger/desktop/package.json`、`focus-tiger/cloud/wrangler.jsonc`、`focus-tiger/desktop/` 与 `focus-tiger/src/` 目录树、`ledgie-system-layers-epics-audit-and-plan-2026-12-26.md`、`ype-and-local-ai-os-audit-2026-12-25.md`。

## 状态图例与四视角统计

统一采用三色状态标注覆盖全系统（含已实现与未实现项）：
- **🟢 已完全实现（`done`）**：核心代码与闭环已合入 `develop` 并可运行，无首包阻塞。
- **🟡 部分实现 / 实现一半（`partial`）**：底层已合入但界面未挂载、部分档位关闭、待 Mac 真机验收或待生产线上部署。
- **🔴 未实现 / 远期规划（`planned`）**：尚无产品实现文件，已规划到 R1.x / R2+ 或处于搁置状态。

| 架构视角 | 模块节点数 | 🟢 已完全实现 | 🟡 部分实现 | 🔴 未实现 / 规划 |
|---|---:|---:|---:|---:|
| 1. 产品概念设计层次 | 16 | 6 | 8 | 2 |
| 2. 产品技术架构 | 14 | 6 | 7 | 1 |
| 3. 用户视角产品功能层次 | 13 | 6 | 6 | 1 |
| 4. 数据流与隐私边界（推荐新增） | 7 | 2 | 4 | 1 |
| **合计（四视角节点）** | **50** | **20 (40%)** | **25 (50%)** | **5 (10%)** |

---

## 视角一 · 产品概念设计层次架构图

```mermaid
flowchart TB
  classDef done fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d
  classDef partial fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
  classDef planned fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:5 5,color:#7f1d1d

  subgraph L1["L1 · 定位与价值愿景"]
    C1["🟢 Mindful Living & Inner Growth 定位<br/>macOS 宽屏正念静修空间"]:::done
    C2["🟢 陪伴契约 C-11<br/>观察式 / 非诊断 / 不强迫"]:::done
    C3["🟢 全站无障碍语音转文字原则<br/>自由文字录入均配麦克风"]:::done
  end

  subgraph L2["L2 · 人机共修与个性化核心层"]
    C4["🟡 人机共修闭环 #1495<br/>T106-T110 / T85 / T28（待模拟点验与T124真机）"]:::partial
    C5["🟡 小老虎 Personalization #634/#1498<br/>底层已合入；透明卡与默契设置待 UI 挂载"]:::partial
    C6["🟡 Local AI OS #647/#635<br/>Gemma 4.22GB 下载闭环已合入；待 Mac 真机；V1 未建"]:::partial
    C7["🔴 Yin Evolution P1/P2 & 90天研究<br/>#640 / #1497（暂缓 / 搁置）"]:::planned
  end

  subgraph L3["L3 · 体验与仪式表达层"]
    C8["🟡 首页静修空间与冷启动 #638/#793/#1499<br/>首包前宽屏门面点验中"]:::partial
    C9["🟢 3D 小老虎、Lip-Sync、语音与音景<br/>Three.js + 系统 TTS + 环境音"]:::done
    C10["🟡 自定义 Ritual 分享 & Focus Circle #629<br/>分享已上线；Circle 深化留 R1.x"]:::partial
  end

  subgraph L4["L4 · 信任、防剽窃与本机优先底座"]
    C11["🟢 本机优先隐私架构（零弹窗直喂）<br/>废除禁止日记入生成旧红线"]:::done
    C12["🟢 防剽窃层 #646 (F-090)<br/>安全句隔离 + 冻结校验 + 远程文案覆盖"]:::done
    C13["🟡 本机备份与加密云备份 #642<br/>本机入口已前置；E2EE 云备份留 R1.x"]:::partial
  end

  subgraph L5["L5 · 商业变现与增长分发层"]
    C14["🟡 付费权益与结账 #630<br/>Sanctuary $99.99 含本地 AI；待生产 Worker 部署"]:::partial
    C15["🟡 官网转化、公证 DMG 与更新 #631/#644<br/>代码已合入；待公证传 R2 与上线官网"]:::partial
    C16["🔴 窄屏/移动端与跨设备同步<br/>延后至第二发布（R2+）"]:::planned
  end

  L1 --> L2 --> L3 --> L4 --> L5
```

---

## 视角二 · 产品技术架构图

```mermaid
flowchart TB
  classDef done fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d
  classDef partial fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
  classDef planned fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:5 5,color:#7f1d1d

  subgraph T1["T1 · 渲染层与前端应用（focus-tiger/src）"]
    T1A["🟢 UI 与视觉组件层<br/>Vite · Lit 3.3.3 · 三语切片 · 玻璃态守卫"]:::done
    T1B["🟢 3D 与音频引擎<br/>Three.js 0.188.0 · Web Audio · Noto Sans JP"]:::done
    T1C["🟡 核心领域逻辑层 src/core/**<br/>T108/T107/T58/YPE/权益门禁（#2638已修试用闸门）"]:::partial
  end

  subgraph T2["T2 · macOS 桌面壳层（focus-tiger/desktop）"]
    T2A["🟢 Electron 45.3.1 主进程与安全桥<br/>main.js · preload.js · ipcGuard · 托盘/快捷键/深链"]:::done
    T2B["🟢 原生语音与输入桥<br/>Apple Speech STT · macOS TTS · inputRhythm"]:::done
    T2C["🔴 Local AI OS 命令面 & Tool Registry #635<br/>⌘K 面板 + 三级权限 + 预览撤销（尚无实现）"]:::planned
  end

  subgraph T3["T3 · 本机 AI 运行时与持久化"]
    T3A["🟡 本地大模型子进程 l0Child / l1Child<br/>node-llama-cpp 3.14.4 · Gemma-4-E4B 4.22GB（待Mac真机）"]:::partial
    T3B["🟢 本机结构化与日志持久化<br/>localStorage + JSONL 日志白名单裁剪 + GGUF 目录"]:::done
  end

  subgraph T4["T4 · 云端服务层（focus-tiger/cloud）"]
    T4A["🟡 Cloudflare Workers + 12 个隔离 KV<br/>TIP/SANCTUARY/MEMBERSHIP/OTP/BACKUP/TASTE/SHARE 等（待部署）"]:::partial
    T4B["🟡 Stripe 结账 & Resend 邮件<br/>$99.99 Sanctuary / 会员 / 打赏 / OTP 恢复（待线上核验）"]:::partial
    T4C["🟡 Cloudflare R2 对象存储<br/>私有画作原图 + 公开公证 DMG 分发桶（当前 404 待上传）"]:::partial
  end

  subgraph T5["T5 · 分发、官网与工程硬门禁"]
    T5A["🟡 macOS 签名公证 DMG & 自动更新<br/>electron-builder 26.0.12 · electron-updater 6.8.9"]:::partial
    T5B["🟡 独立市场官网 #644<br/>代码已合入，待 R2 公开 DMG 就绪后部署"]:::partial
    T5C["🟢 CI 与 Bot bundle:pack 硬门禁<br/>node --test smoke · Playwright chromium · .gate.json 回执"]:::done
  end

  T1 --> T2 --> T3
  T2 --> T4
  T4 --> T5
```

---

## 视角三 · 用户视角产品功能层次架构图

```mermaid
flowchart TB
  classDef done fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d
  classDef partial fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
  classDef planned fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:5 5,color:#7f1d1d

  subgraph U1["U1 · 初次相遇（冷启动与开箱引导）"]
    U1A["🟡 冷启动欢迎、问号简介卡与轻引导<br/>首包前宽屏门面点验中"]:::partial
    U1B["🟢 选择 Your Focus 与授权目标<br/>已真实接入下一练与本地 AI"]:::done
  end

  subgraph U2["U2 · 每日静修（首页静修空间）"]
    U2A["🟢 同坐计时、开桌锚点 T70、收工钟、续练位<br/>支持常驻浮标与全局快捷键"]:::done
    U2B["🟢 T107 下一练建议 & 安静适应 T58<br/>含接地/带着问题坐候选 + 三语回指"]:::done
    U2C["🟢 自定义 Ritual 创建与分享导入"]:::done
  end

  subgraph U3["U3 · 深度觉察（倾诉、日记与镜子）"]
    U3A["🟡 Confide 倾诉 & Reflection（含免费 3 次本地 AI 试用）<br/>#2638 已放行试用；待 Mac 真机验收 T124"]:::partial
    U3B["🟢 本机日记 T106、每日觉察 T110、内在镜子 T109、T85 帮助感"]:::done
    U3C["🟡 Inner Mirror 月度回看界面<br/>#2647 核心汇总已合入；UI 面板留 R1.x"]:::partial
  end

  subgraph U4["U4 · 成长轨迹（进展可视化与收藏）"]
    U4A["🟢 观察纸、7 天节律线 & T28 自评色标 (#2646)"]:::done
    U4B["🟡 纪念画与壁纸画册<br/>第 1 档已开放；第 2/3 档留 R1.x"]:::partial
  end

  subgraph U5["U5 · 掌控与延伸（默契、备份与支持）"]
    U5A["🟡 「阿寅眼中的我」透明卡 +「Yin 与我的默契」设置页<br/>#2643/#2644 待 UI 挂载 +「最近少打扰我」写回（首包前）"]:::partial
    U5B["🟡 本机备份恢复 + 4 卡支持与付费页 ($99.99)<br/>待生产 Worker 部署；云备份留 R1.x"]:::partial
    U5C["🔴 Mac ⌘K 桌面命令面板 & Focus Circle 深化<br/>#635 / #629（首包后 R1.x/R2）"]:::planned
  end

  U1 --> U2 --> U3 --> U4 --> U5
```

---

## 视角四 · 数据流与隐私边界架构图（推荐新增）

```mermaid
flowchart LR
  classDef done fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d
  classDef partial fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
  classDef planned fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:5 5,color:#7f1d1d

  subgraph LOCAL["用户 Mac 本机（100% 离线私有 · 零多余同意弹窗）"]
    P1["🟢 日记 / 倾诉 / 每日觉察 / 内在镜子<br/>localStorage & JSONL（永不离机）"]:::done
    P2["🟢 统一成长状态 growth-state.v1<br/>Your Focus / 目标 / 三态 / T85 / T58"]:::done
    P3["🟡 本机 Gemma-4-E4B 推理 + Apple STT/TTS<br/>node-llama-cpp 离线生成（待 Mac 真机验）"]:::partial
    P1 --> P2
    P1 --> P3
    P2 --> P3
  end

  subgraph CLOUD["Cloudflare 云端（极简非隐私交互 · 12 隔离 KV + R2）"]
    C1["🟡 权益与结账<br/>Stripe + Resend + TIP/SANCTUARY/MEMBERSHIP/OTP KV"]:::partial
    C2["🟡 防剽窃文案 / Ritual 分享 / 安装包<br/>TASTE_LAYER_KV + SHARE_KV + R2 公证 DMG"]:::partial
    C3["🟡 自愿匿名计数（白名单、无文本）<br/>CO_PRACTICE_RESEARCH_KV + GROWTH_METRICS_KV"]:::partial
    C4["🔴 加密云备份密文 & 云端 YPE 同步<br/>PRACTICE_BACKUP_KV (R1.x) / YPE KV (首包已暂隐)"]:::planned
  end

  P1 -. "✕ 严禁上传明文" .-x CLOUD
  P2 -- "仅 Stripe 结账 / 邮箱 OTP 权益校验" --> C1
  C2 -- "只读拉取：安全文案 / DMG / 模型 SHA256" --> LOCAL
  P2 -. "仅用户主动开启后发匿名计数" .-> C3
  P2 -. "R1.x 仅托管端到端加密密文" .-> C4
```

---

## 未完全实现模块汇总与排期归属

| 模块 | 关联 Epic | 状态 | 排期归属 | 还差什么 / 下一步 |
|---|---|---|---|---|
| 人机共修闭环（T106–T110 / T85） | #1495 | 🟡 部分实现 | **首包前收口** | 补共修主路径模拟点验落盘与 T124 真机验收 |
| 透明微调卡 +「Yin 与我的默契」设置页 +「最近少打扰我」 | #634 / #1498 | 🟡 部分实现 | **首包前收口** | `#2643`/`#2644` 已合入底层，紧接做 UI 挂载与 `yinAdaptationStore` 写回 |
| 本机 Gemma-4-E4B 4.22 GB 与 Confide 试用真机验收 | #647 / #639 | 🟡 部分实现 | **首包前收口** | `#2638` 已修试用闸门；待跑 Mac 合并真机验收（#813–#815 + T124） |
| 首页静修空间与冷启动门面点验 | #638 / #793 / #1499 | 🟡 部分实现 | **首包前收口** | 宽屏 `1440×900` 首包前门面快速模拟点验进行中 |
| 付费结账生产 Worker 部署（Sanctuary $99.99） | #630 | 🟡 部分实现 | **首包前收口** | 执行 1 次生产 `wrangler deploy` 并只读核实线上结账 |
| 公证 DMG、R2 公开地址与新版市场官网上线 | #631 / #644 | 🟡 部分实现 | **首包前收口** | Mac 真机验过后打公证 DMG、传 R2 解 404 并部署官网 |
| Inner Mirror 月度回看 UI 与纪念画第 2/3 档 | #1495 | 🟡 部分实现 | 首包后 R1.x | `#2647` 核心逻辑已合入；UI 面板与纪念画 2/3 档放 R1.x |
| 5 格漏斗第 3–4 格前端触发点接线 | #2645 | 🟡 部分实现 | 首包后 R1.x | 云端白名单已合入，前端触发点排 R1.x |
| 加密云备份正式开启与数据层专项审核 | #642 | 🟡 部分实现 | 首包后 R1.x | 本机备份已前置，E2EE 云备份排 R1.x |
| Local AI OS V1（统一 Tool Registry + Mac ⌘K 命令面） | #635 | 🔴 未实现 | 首包后 R1.x | 概念与三级权限已定，待 PO 开工令启动 |
| Yin Evolution P1/P2、90 天对照研究、T72 环境场 | #640 / #1497 | 🔴 未实现 | 远期 / 搁置 | 暂缓 / 搁置 |
| 窄屏/移动端适配与云端 YPE 跨设备同步 | R2+ | 🔴 未实现 | 远期 / 搁置 | 首包聚焦 macOS 宽屏，延至第二发布 |
