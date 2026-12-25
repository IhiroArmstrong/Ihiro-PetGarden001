---
ledger: T119 自定义练习分享接收兼容单行输入框粘贴时换行被拍平成空格的两行文案
kind: bugfix
status: 跟进中
updated: 2026-12-25
---

# fix/t119-share-single-line-paste · T119 分享接收单行粘贴回归

状态：**跟进中**（未标已验）。基线 `origin/develop` `391963d6b77bb9d3ad96dbd0715185ed06db7dfe`。分支 `fix/t119-share-single-line-paste`。只改 `src/core/customRitual/customRitualShareReceive.js`、其定向单测 `customRitualShareReceive.test.js`，并新增本过程记录片；未碰 `ConfideToYinUI.js`、`localeSliceModules.js`、`ISSUE_LEDGER.md` 已有行。只出本地 bundle，未 push、未开 PR。

## 现象

2026-12-25 用户故事模拟走查发现：分享复制出的两行文案（分享链接 + 换行 + `More about Samatia: https://twinsology.com`）粘贴进共享练习预览的单行 `<input type="text">` 时，换行会被浏览器拍平成空格。`parseCustomRitualShareInput` 只在文本含换行时才逐行尝试，拍平后的整段被当作一个 URL 解析，点 Preview 报 `That does not look like a share link or code.`。单独粘贴分享链接可正常预览。

## 改动

- `src/core/customRitual/customRitualShareReceive.js`：原有整段 / 逐行解析都失败后，新增 `parseFlattenedSharePaste` 兜底：
  - 把空白（含换行、制表符、连续空格）归一成单个空格，取第一个空白前的首段作为候选分享链接 / 裸分享码；
  - 仅当首段之后的尾部文案指向 `twinsology.com`（即官网回流一行，EN / ZH / JA 均含该地址）时，才按首段解析分享 id；
  - 尾部若自身带 `practiceShare=` 则不兜底，避免两段分享链接拼接时误取；
  - 裸 `https://twinsology.com`、只有回流一行、随机多词文本、首段不是合法链接 / 分享码、尾部不是回流文案等情况仍按原样返回 invalid。
- `src/core/customRitual/customRitualShareReceive.test.js`：新增两条回归用例——EN / ZH / JA 的整段两行复制文案及其换行拍平成空格的单行粘贴（含桌面 scheme 与裸分享码）都能解析出分享 id；非法输入仍被拒绝。

## 验证

- 定向单测（Node 24 与 Node 20）、`npm run test:smoke`、`docs:check` / `rules:doc-check` / `queue:check`：见回报。
- 未做浏览器模拟点击。模拟测试不等于人工已验。

## 状态

待 CI 与人工确认；未标已验。
