# fix/handtest-row-10-awareness-mic

| 单 6 行 10 觉察卡麦克风说明 | UI可见 | 待人工测试 | **自动化**：`FocusAwarenessCardUI.test.js` 锁说明出现、时间行麦已显示时焦点过去、卡内不 `new VoiceCommandChrome`。**人只补**：固定 QA 树开一场有间隔磬的坐，底部短句下点「麦克风」，1 秒内看见「这场坐只留一个麦克风，在时间那一行。」若时间行上已有麦，焦点应在那只麦上。卡不会因此开始第二段录音。 | 11/27 原话「要麦克风」的说明半句 | — | — | http://127.0.0.1:5173/?product=1 · `[data-testid=focus-awareness-mic]` | 2026-12-03 |
