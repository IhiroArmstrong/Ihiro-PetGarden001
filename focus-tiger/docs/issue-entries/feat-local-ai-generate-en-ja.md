---
ledger: Local AI 生成开放日语，中文继续关闭
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/local-ai-generate-en-ja · Local AI 生成开放 en + ja，zh 关闭

基线：origin/develop 07b8c70fc。依据：Grokie 转达 PO（Armstrong）2026-12-21 10:43 UTC+8 拍板「汉语不需要，英文和日语都开放」。零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md / TEST_TRACKER.md 已有行。

## 原则

- 界面语言 en / ja：Local AI 生成开放；含假名输入不再走 T36「暂未开放」。
- 界面语言 zh：「暂未开放」口径不变，`l1Runtime.generate` 在调用模型之前返回 T96 固定句，不调用模型。
- 回复语言跟随界面语言，沿用 `l2Persona.js` 既有 `Reply in ${lang}` 指示，未新增文案。

## 改动

1. `src/core/outputGate/outputGate.js`：`COVERED_USER_LOCALES` 由 `['en']` 改为 `['en', 'ja']`。
2. `src/core/confide/confideJapaneseNotYetOpen.js`：`shouldApplyJapaneseConfideNotYetOpen` 在界面语言为 en 或 ja 时返回 false；zh 保持 T36。未传界面语言的离线评估调用（如验收脚本直接 `confideClassify(text)`）保持原有假名兜底，产品发送路径 `resolveConfideReply` 默认 `locale = 'en'` 并传入 `getLocale()`，不受影响。
3. `src/core/confide/confideClassify.js`：仅更新 JSDoc 说明。
4. 测试：`outputGate.test.js` 原「zh and ja user locales are not first-ship Confide languages」改为 zh 仍未覆盖、ja 已覆盖且模型被调用；`confideJapaneseNotYetOpen.test.js`、`src/ui/confideThoughtDropClusterI.test.js` 中默认（en）locale 的 T36 断言改为断言 en 放行，并把原「暂未开放」文案断言移到 zh locale 保留；新增 `outputGateLocaleEnJa.test.js`。

## 安全确认

- 前置安全锁不变：ja / en 界面下日语危机句仍 `safety_redirect`，攻击他人句仍 `aggression_toward_others`，两者都不进生成。
- 输出闸不变：ja 界面下建议句（G8）回落日语中性句；危机输出（G5）走 `late_crisis` 日语求助句并触发锁。
- `l2Sanitize.js` 不变：日语医疗 / 咨询建议仍返回 null 回落固定句。

## 边界

未改 `ConfideToYinUI.js`（付费判断由另一修复线处理）、Reflection Companion 实验开关相关文件、`l2Persona.js`、`l2Sanitize.js`、`desktop/companion/l1Runtime.js`、`src/main.js`。Reflection 共用 `l1Runtime.generate`，ja 界面下随之开放，属预期。

`docs/GENERATION_SURFACES.md` 未写 ja 未开放，未改。`docs/LANGUAGE_SUPPORT.md` 已按追加要求同步为 en + ja 界面开放、zh 界面关闭（矩阵行、开放条件、T36 触发第 2 条仅限 zh 界面）；历史 ground facts 保留原文。

## 追加：中文界面提示文案（PO 2026-12-21 11:06「合理则办」）

- 现状核对：产品里只有 zh 界面会显示这条提示：(1) zh 界面输入含假名且非安全 / 攻击他人（T36 路由）；(2) zh 界面走到 Local AI 生成时，输出闸在调用模型前返回该句。en / ja 界面不会显示。未传界面语言或其它非覆盖 locale（如 ko）只出现在离线评估。
- `confideJapaneseNotYetOpen.js`：zh「这个界面暂时还不提供这类对话生成。你可以切换到英文或日语界面使用。」en「This interface does not offer this kind of conversation just yet. You can switch to the English or Japanese interface to use it.」ja「この画面では、この種類の会話はまだご利用いただけません。英語または日本語の画面に切り替えてご利用いただけます。」不再拼接日语伴随句，任何语言都不再说日语未开放。
- 切片 `src/locales/slices/confide-ja-not-yet-open.json` 原地同步三种语言（文件名不变，未碰 `localeSliceModules.js`）。运行时展示取自 `confideJapaneseNotYetOpen.js` 的 line 对象。
- `docs/LANGUAGE_SUPPORT.md`：T36 触发第 3、4 条与 T37 Language 短文案改为新口径，日语伴随句标为停用。

## 待人工

Electron 宽屏 Thought Drop：ja 界面普通句可见日语生成回复；en 界面输入假名不再出现「暂未开放」；zh 界面仍显示「暂未开放」。未做浏览器模拟点击。
