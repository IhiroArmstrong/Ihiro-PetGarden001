# feat: 本机非生成共修闭环（T108→T107 接通、全候选选练、观察式回指）与 T85 帮助感本机采集

- **日期**：2026-12-25
- **分支**：`feat/co-practice-non-gen-closed-loop`
- **基准**：`origin/develop`（`39190f77ae400342bcfdb4ae2f739be63b6ba942`）
- **决策来源**：PO（Armstrong）2026-12-25 17:16 拍板包 1/3（用户体验第一，本机日记/每日觉察/内在镜子/授权目标/Your Focus 直接接入适应层与下一练，不加多余同意弹窗；T85 帮助感仅本机采集不上云）。

## 变更摘要

1. **T85 帮助感本机存储**（`focus-tiger/src/core/localHelpfulnessStore.js`）：
   - 使用键 `companion_helps_continue_v1` 仅在本机记录 1–5 评分（含 `dateKey` 与 `at`），跳过不写存储；遵守一天最多问一次与专注中不问。
   - 严禁写入 T81 周汇总与 T54 上云白名单（已在 `localHelpfulnessStore.test.js` 加契约单测锁定）。
2. **T108 → T107 共修上下文接通与选练补齐**（`focus-tiger/src/core/adaptiveNextPractice.js`）：
   - 新增 `readAdaptiveCoPracticeContext` 汇聚 `readGrowthStateV1`（授权目标、近期结束自评、适应抑制）、Your Focus、本机日记/内在镜子笔记摘要、T70 开桌锚点偏好与 T85 帮助感。
   - 将候选项 `ground`（感受地面）、`sit_with_question`（带着问题坐一会儿）与 `desk_anchor`（伏案开桌锚点，按是否已设开桌时间门控）正式纳入 `selectAdaptiveNextPractice`，并读取 T85 帮助感（无值当跳过、低分温和降频换步）；仍绝不自动开练。
   - 新增 `resolveAdaptiveObservationalBackRef` 按「授权目标 > Your Focus > 本机觉察记录 > 刚才自评」生成温和观察式回指。
3. **UI 与三语文案**（`focus-tiger/src/ui/AdaptiveNextPracticeUI.js`、`focus-tiger/src/locales/slices/adaptive-next-practice.json`）：
   - 在下一练建议卡片展示观察式回指（EN/ZH/JA 实时切换）及 T85 可跳过一问（1–5 / 跳过，点完 0–1s 收起）。
   - 支持点击 `desk_anchor` 芯片打开开桌时间面板，不加额外同意弹窗。
