---
ledger: bundle:verify 修复多前置引用 bundle 的解析与变更文件校验
kind: progress
status: 跟进中
updated: 2026-12-29
---

# fix/pack-bundle-multi-prereqs

状态：**跟进中**（未标已验）。基线 `origin/develop` `aa6ff1768b33927afe32dfe167f62b506d55ec4c`。

## 问题

`#2773` 包含合并提交，bundle 有 2 个前置引用。`parseBundlePrerequisites` 只识别 `requires this ref` 形式，无法识别 Git 对多个前置引用输出的 `The bundle requires these 2 refs:`。前置列表被解析为空后，`inspectBundle` 把整个文件树当作变更文件，导致 `bundle:verify` 误报。遇到空行时，原解析也会提前停止。

## 改动

- `scripts/pack-bundle.mjs`：支持单数、复数及其他 Git 前置提示，兼容空行、空白字符、CRLF、40 位 SHA-1 和 64 位 SHA-256，以及哈希后的说明文字；遇到下一节停止，并按原顺序去重。
- 多前置引用：优先使用与 bundle 边界一致的回执基线，复现打包时的三点 diff；没有可用回执基线时，根据前置引用推导基线。0 个和 1 个前置引用保持原有行为。
- `scripts/pack-bundle.test.js`：新增解析用例及真实 Git 仓库的 0、1、2、3 个前置引用和分叉前置引用验证，错误回执仍会被拒绝。

只出本地 bundle，未 push、未开 PR。
