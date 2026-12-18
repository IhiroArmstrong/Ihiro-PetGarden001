---
ledger: 语言偏好选项：点击整行/文字区域未选中 radio，必须精准点中小圆点
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/language-preference-row-click-target · 语言选项整行/文字点击即可切换语言

基线 `origin/develop` `87faf838`。一 PR 一事。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因

1. 选项本身已是 `<label class="language-pref__option">` 包裹 radio 与文字，`cursor: pointer`，原生 label 激活在点击事件完整送达时是有效的。
2. 真正的问题在外部按下关闭逻辑：`LanguagePreferenceUI` 在 `document` 捕获阶段监听 `pointerdown`，只把 `this.root`（`#language-preference`）和 FAB 视为「内部」。但从 Sit options / Preferences 进入 Language 子页时，`#language-preference-panel` 会被移入偏好子页槽位（`adoptPreferencePanelIntoSheet`），不再是 `this.root` 的后代。于是在选项上按下的每一次 `pointerdown` 都被当成「点在外面」，执行 `closePanel()` → `_render()` → `this.listEl.innerHTML = ''`，在 `pointerup`/`click` 到来之前把选项节点重建。
3. 修复前 1280×800 实测：点 `日本語` 行右侧区域，事件只有 `pointerdown LABEL` / `pointerup LABEL`，**没有 `click`**，radio 仍为 `en:true`，语言不变；面板因已移出 root 仍显示，所以看起来像「点了没反应」。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/LanguagePreferenceUI.js` | 外部按下判断把 `this.panel` 也视为内部（面板嵌入子页后仍算内部），选项上的按下不再关闭并重建列表；在 `listEl` 上委托 `click` 作为整行兜底：点击文字/留白/整行时，若 radio 仍未选中则选中并提交语言（点 radio 本身交给原生 `change`；原生 label 激活已选中时不重复提交）；抽出 `_commitLocale`；radio 与文字 `cursor: pointer`，文字区 `flex: 1` 撑满行高。保留原生 radio 语义、`role="radiogroup"` 与键盘操作。 |
| `focus-tiger/src/ui/languagePreferenceRowClick.test.js` | 新增 10 条单测（最小 DOM stub）：点文字/行留白选中、嵌入子页后按下不关闭不重建、嵌入后点外部仍关闭、点 radio 只提交一次、原生 label 激活不重复提交、键盘 change 仍生效、radiogroup 与 cursor。 |
| `focus-tiger/docs/issue-entries/fix-language-preference-row-click-target.md` | 本片。 |

未触碰 `MomentWhisperUI.js`、`WhySamatiaDeckUI.js`、`NarrowIdleShell.js`、`WideIdleMoreMenu.js`、`ISSUE_LEDGER.md` 及其他文件。

## 闸门

- `node --test` 新增单测 + `LanguagePreferenceUI.test.js` + locale/language 相关单测：51/51 通过（新增 10/10）。
- `npm run check:z-index` OK；`npm run check:z-index-literals` OK；`npm run check:z-index-tokens` OK；`npm run audit:entry-signal-lint` OK；`npm run docs:check` OK。
- `npm run build` 成功，随后已删除 `focus-tiger/dist`。

## 模拟鼠标点击实测（`http://127.0.0.1:5202/?product=1`，Playwright）

点击位置为选项文字区域的右端（远离 radio 圆点）：375 上 x=330（radio 右缘 54），1280 上 x=1225（radio 右缘 920），命中元素均为 `SPAN.language-pref__option-label`。

| 截图 | 观察 |
|---|---|
| `/workspace/retest-language-preference-row-click-target/375x812-00c-language-page.png` | 375 Sit options → Language 子页，English 选中。 |
| `/workspace/retest-language-preference-row-click-target/375x812-01-ja-selected.png` | 点 `日本語` 文字后：`html lang=ja`、`localStorage focus-tiger.locale.v1=ja`、`en:false,ja:true`；子页标题「坐のオプション」、面板「言語」、顶栏「サインイン」。事件含 `click SPAN`。 |
| `/workspace/retest-language-preference-row-click-target/375x812-02-en-restored.png` | 点 `English` 文字后：`lang=en`、stored `en`、`en:true,ja:false`，界面回到英文。 |
| `/workspace/retest-language-preference-row-click-target/1280x800-01-ja-selected.png` | 1280 ⚙ → Language，点 `日本語` 文字后：`lang=ja`、stored `ja`、`ja:true`；「設定」「言語」，首页文案变日文。 |
| `/workspace/retest-language-preference-row-click-target/1280x800-02-en-restored.png` | 点 `English` 文字后：`lang=en`、stored `en`、`en:true`，回到英文。 |

双端 0 console.error / pageerror。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：375 与 1280 下直接点 `日本語` / `English` 文字区域即可立即切换语言，radio 选中态同步；原「点文字没反应」未再出现。
2. **体验**：整行可点，不必瞄准小圆点；切换后面板保持打开，可继续切回。冷启动的 why-samatia 引导卡延迟出现，且 Skip 在动画期间 Playwright 普通点击会等待稳定超时，需重试（既有现象，非本刀范围）。
3. **UI 排版**：选项行、选中描边、标题与返回按钮正常，无重叠或裁切。1280 切到日文那张截图中中央舞台暂时空白（Yin 未显示），切回英文后恢复；是否与切语言有关未进一步确认。宽屏日文下左栏「今の居場所」说明文字换成日文后换行变多，属文案长度差异。
4. **结论**：就本刀目标（点语言选项整行/文字即可切换）而言**可接受**，待 Armstrong 人工确认。模拟测试 ≠ 人工已验。
