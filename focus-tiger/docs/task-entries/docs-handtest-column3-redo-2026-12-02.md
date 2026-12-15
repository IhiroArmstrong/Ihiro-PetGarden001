---
id: docs-handtest-column3-redo-2026-12-02
kind: note
status: 进行中 · docs PR
updated: 2026-12-02
---

③：把已有手测检查拷到合并前源码上跑。含 #1942。行 1/4/11 在 SHA `8ab95d61` 上本机与夜间都绿，改记不再写未验证。新增只跑 handtest spec 的夜间任务（非合入闸）。1/4/11 与行 3 的 e2e 在父树上已绿 → 检查无效，须另片重写。
