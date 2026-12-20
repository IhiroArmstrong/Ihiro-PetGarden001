---
ledger: 全产品统一错误/提示框样式与配色 Token + 底层报错转译层排查
kind: progress
status: 跟进中
updated: 2026-12-20
---

# feat/ui-unified-error-notice-box · 全产品统一错误/提示框 Token 与底层报错转译层排查

基线：origin/develop 950ea4993。零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。focus-tiger/src/main.js 未改动（7654 行 → 7654 行）。

## 全产品原则

1. **底层报错必经转译层**：任何 err.message、String(err)、原始 HTTP 状态码、OS / 网络英文报错、桌面语音 helper 的英文失败句与采集诊断（buffers=… peak=… Hz），在进入用户可见 DOM 前必须经过 formatUserFriendlyError()（src/ui/uiNoticeBox.js），转成克制、可读的本地化文案（en / zh / ja，其余回落 en）。已经友好的产品文案原样保留，只去掉尾部采集诊断。
2. **统一错误/提示框 Token**：错误提示统一使用米纸暖色框体（柔和陶土底 + 细边框 + 深红棕文字 + 圆角 + 舒适内边距），不再使用零散裸红字；空内容不显示框（:empty / [hidden] → display: none）。
3. **无障碍**：错误框 role="alert" + aria-live="polite"；信息/成功框 role="status" + aria-live="polite"。已有 live-region 语义的元素保持原样。

## Token 与 helper

| 项 | 位置 | 说明 |
|---|---|---|
| CSS Token | focus-tiger/src/styles/samatia-notice-box.css | --samatia-notice-error-bg: rgba(181,106,82,.10)、--samatia-notice-error-border: rgba(150,82,62,.30)、--samatia-notice-error-text: #6e3427、--samatia-notice-error-radius: 10px、--samatia-notice-error-padding: 8px 12px；附带 info / success 三件套。 |
| 加载方式 | focus-tiger/index.html | 在 body 结束标签前、main.js 模块脚本之后追加样式 link 与 uiNoticeBox.js 模块脚本。放在 body 末尾是为了在层叠顺序上晚于各面板注入 head 的 style，从而无需逐个改面板样式；不增加 main.js 行数。 |
| formatUserFriendlyError(err, { fallback, lang }) | src/ui/uiNoticeBox.js | 识别 Failed to fetch / NetworkError / ECONN* / TypeError / SyntaxError / AbortError / Timeout / HTTP 4xx·5xx / err.status / snake_case 错误码 / 堆栈 / 语音 helper 英文句 / 权限拒绝；按 network / timeout / permission / voice / generic 分桶给出本地化文案。 |
| isTechnicalErrorText(text) | 同上 | 判断文本是否像底层技术报错。 |
| applyNoticeBoxState(el, { tone, message }) | 同上 | tone: error / info / success / none；加 samatia-notice-box + 对应 tone 类并设 ARIA；message 为空时清空并 hidden，不留空框；none 移除框体样式（恢复普通状态行）。 |
| ensureNoticeA11y(root) | 同上 | 模块启动时及 DOM 变化后，给仅靠 CSS 升级的错误元素补 role="alert" / aria-live="polite"（已有 role 或 aria-live 的不动）。 |

## 底层报错泄漏排查（focus-tiger/src/ui/*.js）

| 文件 | 排查结果 | 处理 |
|---|---|---|
| VoiceCommandChrome.js | 泄漏：onStatus 的 snapshot.error、start()/stop() 的 result.userMessage 直接写入错误行。来源是桌面 speechProvider.mapSpeechFailureReason，内容为英文技术句，如 “Speech helper crashed (…)"、 “Speech input failed (unknown).”、 “code: detail”；无语音时还会追加 (buffers=…, peak=…, …Hz) 采集诊断。 | 渲染错误行时改为 formatUserFriendlyError(this._errorMessage, { fallback: t('VOICE_INPUT_ERROR_GENERIC') })，覆盖全部赋值路径。 |
| VoiceInputChrome.js | 泄漏：同上（snapshot.error、result.userMessage、采集诊断）。 | 同上。 |
| ConfideToYinUI.js | 轻度泄漏：YIN_VOICE_BACKUP_MISSED 句子后追加采集诊断 (buffers=…)。 | 经 formatUserFriendlyError 去掉诊断，保留原本地化句子。 |
| MembershipUnlockUI.js | 无泄漏：err.message / err.status 只用于比对，最终显示 t(...)。 | 仅升级样式。 |
| TipJarUI.js、ArtCollectionPanelUI.js、SanctuaryUnlockUI.js | 无泄漏：err.message === 'cloud_api_unconfigured' 只做判断，显示 t(...)。 | 仅 CSS 升级。 |
| SupportYinModalUI.js | 无泄漏：err.body.error 只与 plan_a_new_checkout_disabled 比对。 | 仅 CSS 升级。 |
| EmailJourneyRestorePanelUI.js | 无泄漏：经 emailJourneyStatusKeyForError(err) 映射为文案键。 | 仅 CSS 升级。 |
| JourneyLogUI.js、FocusCircleControlsUI.js、FocusCirclePanelUI.js、LocalPracticeDataUI.js、CustomRitualsLibraryPanelUI.js、customRitualsLibraryPlaybackEntry.js、AmbientSoundscapeUI.js | 无泄漏：均显示 t(...) 文案键。 | 仅 CSS 升级（FocusCircleControls 另加 tone）。 |

未在 src/ui/*.js 中发现把 innerHTML 拼接原始报错的情况。

## 升级到统一错误框的面板

- 仅 CSS 选择器升级（不改面板 JS）：Custom Rituals 库 .custom-rituals-library-panel__error、Tip Jar .yin-tip-jar__feedback.is-error、Journey Log .journey-log__backup-status[data-kind='error']、Email Journey Restore .email-journey-restore-panel__status[data-kind='error']、Support Yin .yin-support-card__checkout-status、Voice Command / Voice Input 的 __error、Ambient Soundscape 上传错误与 voice save-failed、Local Practice Data [data-kind="error"]、Newsletter [data-kind='error']、Focus Circle Panel identity/traces [data-error='1']、Witness leave/picker status、Confide 同意错误、Reminder ICS 失败。
- JS 接入 helper：MembershipUnlockUI（状态行同时用于普通状态与错误，新增 _setStatusLine(text, tone)，错误/校验提示用 error 框，普通状态保持原样）；FocusCircleControlsUI（_setStatus 按文案键含 ERROR 判定 error 框）。

## 与 PR #2327 的零冲突说明

CustomRitualsLibraryPanelUI.js 被 #2327（263711183）大幅修改，本刀未改动该文件，其错误行只通过共享 CSS 选择器 .custom-rituals-library-panel__error:not([hidden]) 升级为统一框体。后续无需在该文件补 1 行接入；若日后希望显式加 samatia-notice-box 类，可在 #2327 合入后再做，非必需。

## 未纳入 / 后续

- 桌面端 desktop/voiceInput/speechProvider.js 的 mapSpeechFailureReason 仍产出英文技术句；本刀在 UI 层转译，未改桌面端。
- ArtCollectionPanelUI 的 .art-collection-panel__notice 同时承载提示与错误，无错误标记，未升级。
- 偏好设置里 #8a4a3a 的 status 行属于普通状态色，不是错误，未改。
