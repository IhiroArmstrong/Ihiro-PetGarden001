---
ledger: Thought Drop 孤独与疲惫回应没有承接情绪
kind: progress
status: 已实现待合并（未标已验）
updated: 2026-12-29
---

# fix/thought-drop-lonely-and-tired-companion-copy

## 原始问题

T77 / T87 实测：「输入 lonely / 寂しい / 孤单 落入通用 fallback（B-11），完全没承接孤独感；输入 tired / exhausted / 疲れた / 累 虽路由到 tired（B-01），但回应文案没有点出/承接疲惫感。」

基线 origin/develop `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。核对时，英语和中文孤独表达落入 fallback；日文「寂しい」原本归入 sad，其余日文孤独表达多数落入 fallback。正式固定回复此前对各类非危机路由使用同一个混合句池，B-01 和 B-11 是其中的通用句。

## 修改

- 新增 `lonely` 路由，覆盖 EN/JA/ZH 常见孤独表达。英语按整词匹配，排除习语、否定和计数用法。
- 危机、对他人攻击、语言未开放和产品问题拦截保持在情绪路由之前。情绪之间顺序为 anxious → stuck → lonely → sad → tired → scattered。
- `lonely` 和 `tired` 各使用三条 EN/JA/ZH 专用固定回复，轮换及用尽后仍只在对应情绪内选择。
- 原 B-01 等 A/B 通用句保留给其他路由，避免 fallback、焦虑或 safety_care 也收到关于疲惫的回复。同步润色旧语料 tired-01～tired-03，并新增旧语料 lonely-01～lonely-03。
- `lonely` 延续原先 fallback 的语义危机生成拦截，以及用户边界和记忆删除/不再保存请求。
- 未改 ConfideToYinUI.js、冻结主 JSON、localeSliceModules.js、ISSUE_LEDGER 已有行。

## 验证

- Node 24 与 Node 20 定向单测：各 453/453 通过。
- Confide 验收：100/100 通过。
- 未做浏览器实拍；未标已验。未推送、未开 PR、未合入。
