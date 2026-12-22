---
ledger: 日语语音输入（ja-JP）小升级 · 语音输入 Batch 4 覆盖守卫
kind: progress
status: 跟进中
updated: 2026-12-22
---

# feat/voice-input-ja-and-batch4-guard

状态：**跟进中**（未标已验；只跑定向单测与 check:bundle-prepush，未在 macOS Electron 真机验证 ja-JP 本机识别）。基线 origin/develop 4b851ed4a。依据 Ledgie《调研报告：现行语音录入技术对日语（ja-JP）语音转文字的支持评估》（本分支一并归档到 docs/research/japanese-voice-input-feasibility-2026-12-22.md）。

## 改动

- src/core/voiceInputBridge.js：新增 resolveVoiceInputSpeechLocale（ja / ja-JP / ja_JP → ja-JP，其余 → en-US）、voiceInputBridgeLocaleOptions、localizeVoiceInputDesktopMessage（日语界面下把桌面桥返回的英文错误句映射为日语文案键，保留采集诊断后缀）。
- src/ui/VoiceInputChrome.js：Speak 时按当前界面语言把 { locale } 传给 bridge.start()，预热 getGate() 同样带 locale；界面语言切换后再次显示时按新 locale 重新预热。clearOnSpeak: false 的拼接 joinVoiceBaseAndTranscript：日语字符 / 日语标点之间不再插入空格，英文与中英交界保持一个空格。
- src/locales/slices/voice-input-ja.json（新增切片，按 locale:slices 规矩不改 en/zh/ja 总账；localeSliceModules.js 由脚本重新生成）：VOICE_INPUT_* 11 个键译为日语；en / ja / zh 新增 VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE、VOICE_INPUT_ERROR_PERMISSION。
- src/locales/jaCopyGuards.js：移除 VOICE_INPUT_* 的「允许保持英文」白名单（VOICE_COMMAND_* 不变）。
- src/ui/voiceInputJaLocaleBatch4Guard.test.js：新增 25 条定向单测，含 Batch 4 静态覆盖守卫（8 个面板文件、11 处 VoiceInputChrome 挂载：Arrival、Confide ×3、Daily Noticing、Help Center、Reflection、自定义仪式 ×2、成长目标、圈子昵称），校验仍挂载、仍销毁、只经共享 chrome 调用桥、渲染层不使用 Web Speech API。
- 未改 desktop/：主进程 desktop/voiceInput/voiceInputIpc.js 仍固定 locale: 'en-US'，preload 的 start() / getGate() 不转发参数。因此渲染层传出的 ja-JP 要等 desktop 侧接收参数后才会生效；该 desktop 改动不在本刀范围。

## 测试

- 定向单测 9 个文件 102 条全部通过。
- npm run check:bundle-prepush：8/8 通过。
- 未跑全量单测 / E2E；未标已验。
