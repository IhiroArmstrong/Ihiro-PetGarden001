---
ledger: Help Center 仍把已开放的 Thought Drop / 「寅と話す」文字入口写成访客未开放
kind: progress
status: 已实现待合并（未标已验）
updated: 2026-12-29
---

# fix/help-center-thought-drop-guest-closed-copy

## 本支

- 分支：`fix/help-center-thought-drop-guest-closed-copy`，基线 origin/develop `26e2d94e81bbfccef546d293edd6cc921eba1563`。
- 背景：Testie T88 在该 SHA、1440×900、`/?product=1` 看到 JA ヘルプセンター首页导语写「「寅と話す」はこの版ではゲストに開いていません。」同一屏 EN 导语是 “Thought Drop is open: leave one passing thought.” T87 在同一 SHA 上，JA 右栏「寅と話す」可以打开并连发 3 条。首页右栏文字入口对访客已开（`canOpenConfideFromHomeLayoutV2RightRail`）。
- 只改 `src/locales/slices/help-center.json`，以及为让日文「通りすがりの一言」通过 Plan A 扫描而在 `scripts/plan-a-guest-confide-copy-policy.js` 增加这一条安全短语。没有把入口重新写成未开放。
- JA：首页导语改为「「寅と話す」は開いています。通りすがりの一言を残せます。」并去掉文章标题和正文里把文字入口写成尚未向访客开放、或「開いた後」的说法。
- EN / ZH：去掉文章里 “not open to guests in this release” / 「尚未对客人开放」一类括注。隐私、小圈、云同步句子本身保留，只去掉其中声称入口关闭的括注。括注去掉后，EN 补 “Thought Drop is open: leave one passing thought.”，ZH 补「觉察一句一次一句。」，以满足既有 Plan A 窄口径。
- 故意保留：
  - JA `HELP_CENTER_INTRO`「「寅と話す」内の音声質問も、ゲスト向けに開くまでは使えません。」语音输入只在桌面壳且有语音桥时显示，不能确认访客语音提问已开放。
  - ZH `HELP_CENTER_ARTICLE_KB_FUNC_0039_TITLE`「用语音请阿寅办理（桌面，开放后）」和 JA 同条标题「音声で頼む（デスクトップ・開いた後）」是语音办理，不是文字入口关闭。
  - ZH `HELP_CENTER_ARTICLE_KB_EDU_0010_BODY`「开放后，桌面端倾听留在本机。」对应 EN “When listening is available on desktop”，说的是倾听条件，不是入口关闭。
  - 九十天研究「尚未开放 / not open / 未開放」不是 Thought Drop 入口。
- 未改本机 Local AI 的付费/桌面条件说明。未改 `ConfideToYinUI.js`、冻结主 JSON、`localeSliceModules.js`、ISSUE_LEDGER 已有行。未改测试断言。
- 未标已验。未推送、未开 PR。

## 后续修正

- 按 Grokie 决定，将上一轮新补的 ZH `HELP_CENTER_ARTICLE_KB_FUNC_0028_BODY`、`0055`、`0057`、`0060`、`0061`、`0067` 六处「觉察一句一次一句。」改为「觉察一句入口已开：留下一闪而过的念头就好。」
- ZH `KB_FUNC_0012_BODY`、`KB_FUNC_0013_BODY`、`KB_FUNC_0014_BODY` 原有的「觉察一句一次一句。」保持不变。JA `KB_FUNC_0012_BODY`、`KB_FUNC_0013_BODY` 保持上一轮改法，不退回。语音、九十天研究和本机 Local AI 条件说明继续保留。
- 替换后 Plan A 检查只因新中文句不在安全短语表中而失败。因此在 `scripts/plan-a-guest-confide-copy-policy.js` 仅增加完整新句「觉察一句入口已开：留下一闪而过的念头就好。」作为安全短语。未改测试断言。
