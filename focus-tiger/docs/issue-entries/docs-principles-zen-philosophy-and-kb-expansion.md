# docs：产品原则修订——禅宗哲学 / 公案开放与知识库扩库口径

- 日期：2026-12-20
- 分支：docs/principles-zen-philosophy-and-kb-expansion
- 基线：origin/develop ab56dab9d
- 范围：仅文档；零产品运行时代码改动（未碰 focus-tiger/src/、ISSUE_LEDGER.md、TEST_TRACKER.md）。

## 背景
PO（Armstrong）2026-12-20 拍板三项知识内容口径，要求同步写入产品原则与相关 Brief，并清理旧的误拦 / 过度回避措辞。

## 拍板口径
1. 继续严拦：医疗 / 诊疗 / 心理咨询建议、具体病症与疗效主张、宗教布道 / 传教。
2. 正式解禁禅宗哲学（Zen philosophy）与禅宗公案（Zen koans）：界定为东方哲学、思辨与觉察传统（非宗教），面向欧美大众与禅宗 / 佛教修行者坦然开放，允许进入 Help Center、Confide 知识库（KB-EDU）与 Sit with a question。
3. 知识库扩库：用户主要通过搜索或提问查知识，不会通读 Help Center；题材匹配且不踩上述红线时，Help Center 与 KB-EDU 允许大胆、大量、快速持续拓宽。

## 改动
- docs/PRINCIPLES.md：在「正念伙伴原则」之后新增「知识内容边界：禅宗哲学 / 公案开放与知识库扩库（PO 拍板 · 2026-12-20 · 硬）」一节，作为权威口径。原文无直接拦截禅宗的措辞。
- docs/PRODUCT_POSITIONING.md：版本 1.11 → 1.12，日期改为 2026-12-20；「四、当前产品边界」新增「知识内容边界」一条，指向 PRINCIPLES 权威节。
- docs/task-briefs/task-kb-practice-edu-concepts.md：新增 §一a 拍板口径；§三「允许参考」信源加入禅宗哲学 / 公案的哲学与觉察传统介绍（非布道材料）；§九第 3 条「首批主题上限（避免一次灌库）……再多的主题另开清单」改为仅约束 2026-09 首批，后续扩库不受首批上限约束。
- docs/task-briefs/task-t79-contemplative-inquiry.md：清理四处旧措辞——头部「不是 把『禅宗』写进体验层」、§1「体验层不用『禅宗 / 公案 / 坐禅』」、「倾诉里自由讲公案（不合理）」、§2「禁体验层宗教词」，以及头部「不是 倾诉闲聊解释公案」；文末新增 §10 拍板节。菜单可见名、固定话术、禁止运行时生成解释等运行时约束不变。

## 范围外（供后续判断，本刀未改）
- docs/CALM_ACTION_WISDOM.md 仍有「禁止对外叫禅语、禅宗金句、哲学名言」，属 Quiet Line 对外命名口径，不在本刀 4 份文档范围内。

## 校验
- npm run docs:check：exit 0；npm run docs:consistency-check：exit 0。

## 状态
待 CI 与人工确认；未标已验。
