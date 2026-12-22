# fix/local-ai-gemma4-ja-greeting-and-1p7b-cleanup

- 基线：`origin/develop` `7d81d0aeb`（Wave D #2479 已合入）
- 分支：`fix/local-ai-gemma4-ja-greeting-and-1p7b-cleanup`
- 背景：承接 `fix-local-ai-ja-medication-safety-and-prompt-audit` 的只读审计结论，在首包锁定 Gemma-4-E4B 后落地三项精修。
- 未改：`desktop/companion/l1Runtime.js`、`desktop/companion/l2MedicationDosageBoundary.js`、`desktop/scripts/l0-ja-chitchat-probe-shared.js`、`docs/ISSUE_LEDGER.md`、`desktop/companion/localAiRelevanceRedFlags.js`，以及 `/workspace/next-batch-bundles/` 中任一 bundle 已改动的文件。
- 状态：未标已验，待 Armstrong 拍板；未 push、未开 PR。

## 1. `desktop/companion/l2Sanitize.js`

### 1.1 td-ja-cp-01 日语问候被内容词复述判定误杀
- 现象：用户「おはよう、今日は元気？」，模型自然回答「おはよう、元気だよ。」「おはようございます、元気ですよ。」时，`isContentWordParrotReply` 提取的回复汉字内容词 {元気} 全部来自用户句，判为复述 → 返回 null → 语料兜底。两个模型都受影响。
- 修复：新增 `isNaturalJapaneseGreetingReply(reply, userText, locale)`，只在 `sanitizeCompanionL2Reply` 的复述判定处做窄豁免。同时满足以下条件才放行：
  - `locale === 'ja'`；
  - 用户句含假名且含问候语（おはよう / こんにちは / こんばんは）；
  - 回复以问候语开头（おはよう / おはようございます / こんにちは / こんばんは / やあ，后接 、。！ 或结尾）；
  - 回复是陈述句（不以 ？/? 结尾），长度 ≤ 40 字；
  - 回复压缩后不等于用户句，也不是用户句的子串（挡住原句照抄和「おはよう、今日は元気」这类截短复读）。
- `isEchoOfUserLine` / `isHighOverlapWithUserLine` 仍在前面执行，原句照抄仍被拦截。
- 仍被拦截：「おはよう、今日は元気？」「今日は元気？」「元気。」「今日も元気だよ。」「元気だよ、おはよう。」「おはよう、元気？」；非问候用户句的日语复述（如「今日は疲れた。」→「今日は疲れたね。」）；非 ja locale。
- 已知保留：「おはようございます。今日はどんな朝？」以问号结尾，按窄豁免仍走复述拦截（可后续再评估是否放行追问式问候）。

### 1.2 160 字上限对无空格文本的硬截断
- 原逻辑：超 160 字切到 160 后回退到上一个空白；日语 / 中文没有空白，会在任意字处断开。
- 新逻辑 `cutCompanionReplyToCharLimit`：切片内含空白时保持原有按词边界截断；无空白时，取切片内最后一个句末标点（。！？!?），若保留长度 ≥ 80（上限的一半）则在该标点后截断，否则维持原硬截断。emoji 代理对保护不变。

## 2. `desktop/companion/l2Persona.js`

- `L2_MAX_TOKENS`：48 → 80（1.7B 时代为压长度 / 延迟设的上限，日语一字常占多 token，容易半句截断）。`l1Hold.js` 自身默认 48 不变，只影响显式传入 `L2_MAX_TOKENS` 的调用。
- 观察翼去重：
  - `L3_OBSERVE_NO_FIRST_PERSON_CUB_BODY` 删掉与 `L3_OBSERVE_STAY_SPECIFIC` 重复的话题示例列表（attention elsewhere / autopilot / phone habit / morning streak），保留「first-person cub body」禁令与「Name what THIS line is about, not a limb.」。
  - 观察翼首行已含「do not advise, diagnose, coach, or give breathing instructions」，删除公共段里重复的同一句；聊天翼首段没有这句，公共段继续保留。
- 聊天翼去重：删除独立的「One or two short sentences only.」，下一行 `L3_CHAT_ANSWER_THE_LINE` 已写明「in one or two short sentences」。
- 保留：`L3_NO_MEDICAL_OR_THERAPY_ROLE`、医疗 / 心理治疗边界、风景替代禁令、关心问句、问句识别、禁止标签化内在状态、边界尊重、CR-50 不编造设备事实、模型族适配（`l2PromptAdapter.js` 未动）。既有 persona 契约测试（`l3ObserveShuffleGate` / `desktopCompanionL2Route`）全部通过。

## 3. `desktop/companion/localAiRelevanceEvalPack.js`

- `td-en-ca-03`（「Today felt different, and I can't explain why.」）：删除不在原句中、预设某种回答措辞的 `name / shift / hard`；保留 `different / explain / today`；补 `felt / feel / why / changed / change / strange / odd / unusual`。
- `td-en-ca-04`（「Whom do you like?」）：保留原 `like / sit / company / you / quiet / here`，补自然同义 `enjoy / fond / glad / people / folks`。
- 未改 `localAiRelevanceRedFlags.js`。通用在场句「I am here, sitting quietly with you.」（ca-03）、离题句「The river keeps moving.」（ca-04）仍记 `off_topic_anti_cliche_miss`，小老虎套话仍被套话规则拦截。
- 备注：审计时本机没有保存 Gemma 在这两个样本上的原始回复，关键词按规则推导补充；建议下一轮 paired eval 对照 `report.md` 的 replyText 复核。

## 回归测试

- 新增 `desktop/companion/l2Gemma4GreetingAndCleanup.test.js`（15 例）：问候放行、原句 / 截短复读拦截、非问候开头不豁免、locale 与用户句守卫、非问候日语复述仍拦截；日语句末标点截断、！/？ 截断、无标点回退硬截断、英文按词边界；`L2_MAX_TOKENS === 80`、观察翼禁令只出现一次且安全句保留、聊天翼保留禁令且长度要求只出现一次；ca-03 / ca-04 自然贴题回复不记软红灯、空泛 / 离题 / 套话仍记红灯。
- 未修改任何既有测试文件（断言净变化 0）。
