# fix/handtest-row-2-local-sentences

| 单 5 行 2 句子默认只存本机 | UI/文案 | 待人工测试 | **自动化**：`src/core/localSentence/localSentencePolicy.test.js`（日记、随手记、倾诉写入同一本机键；可删；本机备份含原文；云快照不含）。`growthJournalStore.test.js`。**人只补**：固定验收页对寅说一句非危机的话，隐私页能看到本机保存说明，删除后那句消失。危机句不应留下。 | 11/27 原话「句子应默认全部保存到本机（可删、进备份、原文不上云）」 | — | — | http://127.0.0.1:5173/?product=1 | 2026-12-03 |
