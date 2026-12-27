# 官网发版前对齐：公开定价与零知识云备份隐私口径（feat/marketing-site-prelaunch-pricing-privacy-align）

- 日期：2026-12-27（北京时间）
- 分支：`feat/marketing-site-prelaunch-pricing-privacy-align`
- 基准：`origin/develop` = `2ee70c026`
- 依据：Armstrong 拍板的官网发版前对齐包。
- 状态：待人工验收（不标已验）。未改 `ISSUE_LEDGER.md` 已有行。未推远端、未开 PR。

## 改动

| 文件 | 改动 |
|---|---|
| `marketing-site/index.html` | 新增公开定价区 `#pricing`：Free to start（前 3 次真实本机 Local AI 回应免费；本地模型只在用户选择试用时下载）、Samatia Pro（约 $12.99 · 月额，沿用 `FOCUS_TIGER_PRO_PRICE_DISPLAY` 与 `plan-a-option1-support-sale-stop` 切片口径）、Sanctuary Lifetime（$99.99 · 一次买断，含本机 Local AI，无订阅疲劳，沿用 #2634 / #2641 / #2712）。不写年付、不写折扣、不加 `.dmg` 链接。首屏信任句与 `#on-device-privacy` 改为：与阿寅的对话和本地 AI 推理 100% 在 Mac 本地、绝不上传云端；练习记录支持零知识端到端加密云备份（服务端不可读），并可随时本地导出。 |
| `marketing-site/ja.html` | 首屏信任句同步；新增与英文对应的日文 `#on-device-privacy` 区块（此前 JA 页没有该区块）与日文 `#pricing` 三卡。 |
| `marketing-site/privacy.html` | §1 写明对话与本地 AI 推理 100% 在 Mac 本地、绝不上传；§2 去掉「练习记录默认只留本机」旧表述，改为只在用户选择时经零知识加密云备份或本地导出离开本机；§4 写明首包 Mac 版包含可选加密云备份，并补随时本地导出；新增对应日文段落。更新日期改为 2026-12-27。 |
| `marketing-site/styles.css` | 定价三卡样式：窄屏单列，≥760px 三列；沿用暖色极简卡片底与描边，Lifetime 卡略加强描边。 |
| `marketing-site/slice0-contract.test.js` | 首屏信任句断言对齐新句（仍为精确整句匹配，未放宽）。 |
| `marketing-site/prelaunch-pricing-privacy.test.js` | 新增契约：EN/JA 三卡、$99.99 一次、$12.99 月额、禁止 89.99/29.99/47.99、禁止年付与折扣、定价区无 `.dmg` 与外链；EN/JA/privacy 的零知识备份与本地 AI 本地运行文案；旧「默认只留本机」句不得残留。 |
| `focus-tiger/docs/MONETIZATION_INTENT_FUNNEL.md` | 补录 #2645 / #2662 已合入的第 3–4 格事件 `app_first_launch`、`first_practice_complete`、`local_ai_trial_used`、`local_ai_trial_exhausted`，写明默认关闭（opt-in）、零 PII 与白名单同步。 |

## 范围

只动 `marketing-site/`、`focus-tiger/docs/MONETIZATION_INTENT_FUNNEL.md` 与本记录。未碰产品代码、locale 字典、`localeSliceModules.js`。

## 验证

`marketing-site/*.test.js` 在 Node 24 与 Node 20 下全部通过；仓库门禁与 `bundle:pack` 结果见交付回报。
