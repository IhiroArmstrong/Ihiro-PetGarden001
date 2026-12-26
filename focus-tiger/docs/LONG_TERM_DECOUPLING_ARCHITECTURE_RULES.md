# Samatia 长期防耦合架构守则（一页版）

- **日期**：2026-12-26 (UTC+8)
- **拍板人**：Armstrong He
- **代码基准**：`IhiroArmstrong/Ihiro-PetGarden001` · `origin/develop @ f806b39dc`
- **建议入仓路径**：`focus-tiger/docs/LONG_TERM_DECOUPLING_ARCHITECTURE_RULES.md`
- **定位**：面向未来多代硬件（如可运行 120B 本地大模型的新一代 AI PC / RTX Spark）、多桌面平台（macOS → Windows/Linux）、本地神经语音、多支付渠道与跨设备同步的长期边界约束。**首包前不为此开紧急重构任务**，新功能开发与 PR 审查对照本守则守住边界即可。

---

## 六大核心解耦边界（总表）

| # | 部件 / 层次 | 未来演进方向 | 硬性解耦纪律（不可打破） | 当前代码现状与后续顺手收口点（R1.x+） |
|---|---|---|---|---|
| **1** | **Local AI 模型与推理层**（L0 / L1 / L2） | 4B → 14B / 32B / 70B / 120B 本地模型（含 RTX Spark 等 AI 电脑） | 严格隔离 **L0 模型资产 / L1 推理提供层 / L2 人设与安全护栏**；上层业务与 UI 禁止新增模型文件名、架构或固定体积（如 `4.22 GB`）硬编码；**任何大模型或本机外部 AI 服务都禁止裸连绕过 L2 人设与 T124 安全/危机闸门**。 | 整体干净，首包前无需紧急任务。R1.x 顺手收口 3 处静态文本/映射（`desktopCompanionGate.js:98-100`、`ConfideFreeLocalAiTrialNotice.js`、`localModelDownloadCopy.js`），并落地：① 硬件分档 + 远端签名白名单清单（配合 Electron 自动更新支持新引擎，免重装）；② 抽出 `LocalModelProvider` 接口，支持接管本机 `127.0.0.1` 已有 AI 服务（Ollama / LM Studio / 系统 AI 服务）避免重复占硬盘，并保留一键切回官方默认模型。 |
| **2** | **桌面原生能力层** | macOS → Windows / Linux AI PC | 渲染层与核心业务（`src/`）**永远只调用抽象能力语义**（朗读、感知输入节奏、置顶标记、全局快捷键、应用更新等），通过 `preload.js` + `ipcGuard.js` 隔离，禁止在 `src/` 写死 macOS 专属路径、快捷键语义或系统 API。 | 已有良好 IPC 边界；未来扩 Windows/Linux 时在 `desktop/` 下平行补齐对应平台实现，主业务逻辑保持零改动。 |
| **3** | **语音引擎层（STT / TTS）** | 系统自带语音 → 本地神经语音（Whisper / 本地高自然度 TTS） | 语音识别与语音朗读保持可替换的 Provider 接口；上层专注语音指令、朗读与口型驱动不绑死系统语音（如 macOS Speech Helper）细节。 | 当前依托 `desktop/systemTts` 与 `desktop/voiceInput`；后续升级本地神经语音时仅替换底层 Provider 实现。 |
| **4** | **支付渠道 vs 权益判定层** | Stripe Web → Mac App Store（Apple IAP）/ 微软商店 / 兑换码 | 客户端与业务功能代码**只认统一权益状态（Entitlement）**，绝不写死“是否 Stripe 订阅”或具体支付渠道字段。 | 客户端已抽离 `membershipEntitlement` 与 `companionMainEntitlementGate`；未来新增商店或兑换渠道时只扩展支付适配器，不改功能层。 |
| **5** | **本地存储与同步层** | `localStorage` + JSONL + 整包备份 → SQLite / 多设备增量加密同步 | 新模块禁止随处裸调 `localStorage.getItem/setItem`，应通过统一领域 Store/读写接口访问（参考 `growth-state.v1`、`yinAdaptationStore`）。 | 现有状态仍有一定分散；新需求统一走领域 Store 收口，为将来 Mac + AI PC + 移动端跨设备同步留出替换空间。 |
| **6** | **内容、媒体与角色/场景资产层** | 单角色 `Yin` + 内置素材 → 新场景、新冥想媒体包、外观/角色扩展 | 延续「本地内置保底 + 远端签名只读清单热扩展」模式，业务流程尽量配置驱动，不把具体角色名、单一素材路径写死在通用调度逻辑里。 | 每日智慧、文案切片、冥想课清单与节奏参数已完成远端只读叠加层；后续扩展媒体/场景/角色沿用同套模式。 |

---

## PR 评审快速自检（3 问）

1. **换底层是否要改上层业务？**（换 120B 模型、换 Windows、换本地神经语音、换 App Store、换 SQLite 时，`src/` 核心逻辑是否被迫大改？）
2. **安全与人设底线是否独立于底层？**（无论接入什么本地模型或外部本机推理服务，是否都强制经过 L2 人设与 T124 危机/安全护栏？）
3. **有没有悄悄新增硬编码？**（有没有把 `.gguf` 文件名、`4.22 GB`、macOS 专属路径、`stripe` 渠道名或裸 `localStorage` 键写进新业务代码？）
