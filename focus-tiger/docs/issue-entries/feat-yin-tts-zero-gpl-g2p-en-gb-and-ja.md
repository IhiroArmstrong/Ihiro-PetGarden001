# 阿寅离线神经 TTS · Slice 2b：零 GPL 的 en-gb + ja G2P 与 Kokoro v1.0 token 编码

- 日期：2026-12-27（北京时间）
- 分支：`feat/yin-tts-zero-gpl-g2p-en-gb-and-ja`
- 基准：`origin/develop` = `d37c0e1d7`
- 背景：Armstrong 2026-12-27 拍板阿寅使用 Kokoro-82M 本地离线神经 TTS。闭源商用不能捆绑 espeak-ng（GPLv3）及其封装，因此英文与日文前端改为纯 JS 词典 + 规则。
- 状态：待人工验收（不标已验）。本切片只提供纯模块，不接入 `ttsProvider.js`。

## 改动

| 文件 | 内容 |
|---|---|
| `desktop/systemTts/kokoroVocab.js`（新增） | Kokoro-82M v1.0 `config.json` 的 114 项 vocab（0 为 pad）。导出 `KOKORO_V1_VOCAB`、`KOKORO_PAD_TOKEN_ID = 0`、`KOKORO_MAX_PHONEME_TOKENS = 510`、`encodeKokoroPhonemes`、`chunkKokoroPhonemes`、`decodeKokoroTokenIds`。未知符号跳过；分块优先句末标点，再逗号等从句标点，再空格，最后硬切；每块首尾为 0，内容 ≤ 510。 |
| `desktop/systemTts/kokoroPhonemizer.js`（新增） | `phonemizeForKokoro` / `phonemizeEnglishGb` / `phonemizeJapanese`。en-gb（默认音色 bf_emma）做引号、破折号、数字、序数、缩写与缩约规范化，查英式词典（非卷舌），未登录词走字母到音素规则（含 bath 类 ɑː、双元音字母组合、-tion/-ing/-ed/-ly/-er）。ja（默认音色 jf_alpha）做全半角与数字规范化，内置冥想/界面汉字词典，可选 `jaTokenizer` 注入；假名按 Kokoro JA IPA（长音、促音 ʔ、拨音、は/へ 助词）映射。空值、非字符串、emoji、控制字符不抛错。 |
| `desktop/systemTts/kokoroPhonemizer.test.js`（新增） | 覆盖英文与日文必测台词、注入 tokenizer、长文本与无空格超长串分块、异常输入、零 GPL 源码守卫。 |
| `docs/issue-entries/feat-yin-tts-zero-gpl-g2p-en-gb-and-ja.md`（新增） | 本记录。 |

未改 `ttsProvider.js`、`neuralTtsConfig.js`、`yinLipSync*`、`neuralTtsModelStore*`、`package.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- Node 24.24.0 与 Node 20.20.2：`desktop/systemTts/*.test.js` 34/34 通过（含本切片 13 例）。
