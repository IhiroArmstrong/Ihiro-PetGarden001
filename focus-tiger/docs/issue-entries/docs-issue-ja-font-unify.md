---
ledger: 日语版字体与字号不统一，全系统日语态统一采用 Noto Sans JP
kind: progress
status: 未跟进
updated: 2026-12-17
---

## 类型

bug（含字体选型，已由 PO 拍板）

## 问题族

日语字体与排版规范（i18n / Typography）

## 原话

「【Bug】如图。 现在我们发现，系统的日语版字体，无论是字体本身还是字体的大小。 都还没有统一的设计规范。 看截图这个日语呢。 字体大小不统一。 字体可能也不统一。 所以需要规范一下。 就是 你们可以看一看 现在外面 就最，就一般的APP最常用的，最，最统一用的日语字体是什么字体？ 然后就拿来我们的系统里面。 全部的日语都必须要统一一种字体。 大小也不能说不同-不统一的，就是大小呢，不一定说全部系统都统一，但是至少你同一句话里面那个字体大小肯定要统一的。 尤其是涉及到又有平假名又有片假名，更要想办法看现在，呃，网上主流的办法是怎么样想办法让两种字体能够字体统一而且大小统一。 啊就同一，同一句话里面大小统一啊，不不一定说，如果是不同句子不一定要统一嘛，它是要看这个系统里面的设计要求。 啊，就是要看系统里面具体的UI的设计情况。」

## 根因定位（2026-12-17 只读核对）

- `focus-tiger/src/styles/design-tokens.css:59` 全局 `--font-family` 为 `"Nunito", "Quicksand", "Noto Sans SC", system-ui, sans-serif`，无日语字体；第 75–77 行桌面壳样式将 `"PingFang SC"` 排在日语字体之前。
- `focus-tiger/index.html:7` 写死 `<html lang="en">`，切日语时 `i18n.js` 未更新 `document.documentElement.lang = 'ja'`。
- 面板（如 `CustomRitualsLibraryPanelUI.js` 的「マイ稽古」）使用 `font: inherit`，逐字回退导致同一句内汉字与平/片假名字体和字面大小不统一。

## PO 拍板方案（2026-12-17，同意方案 A）

- 全系统日语态统一用 Noto Sans JP（开源 OFL，400/500/700 字重，自托管打包加载），字体栈：`'Noto Sans JP', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif`。
- 切日语时同步设置 `html[lang="ja"]`，在 `html[lang="ja"]` 下覆盖 `--font-family`（优先级高于桌面壳默认规则），且日语字体栈移除中文字体（Noto Sans SC、PingFang SC）。
- 按钮、输入框、弹窗继续 `font: inherit`；不同 UI 层级按设计定字号，但同一句/同一控件内只用同一字体族和同一字号；可选 `font-feature-settings: "palt"` 微调假名字距。

## 自动检查

无检查

## 待 PO 点测清单

修补合入且完成模拟人工鼠标点击浏览测试后由 PO 最终验收：切到日语版打开 `/?product=1`，检查「マイ稽古」弹窗、首页、菜单、设置和主要按钮，确认同句内平假名、片假名、汉字字体与视觉字号统一。