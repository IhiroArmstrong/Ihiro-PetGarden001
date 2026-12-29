---
ledger: T144 Where you are 累计时长裁切与完整面板定位修复
kind: progress
status: 待合入
updated: 2026-12-29
---

# T144 跟进：Where you are 裁切与滚动定位（2026-12-29，Asia/Shanghai）

分支 `fix/t144-where-you-are-clip-and-scroll`，基线 `origin/develop` @ `aa6ff1768b33927afe32dfe167f62b506d55ec4c`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 用户原话

- 5173 第 27 号：「现在看起来是我作为用户啊是看不懂……不知道这里面这几块儿究竟是什么意思，甚至于看不出来是分几块儿啊」
- Testie #2866：英文首页左栏累计时长被裁成「0 minutes altoget」；打开 Goals 时顶部露出上一节残字；底部旅程条 Practice Paper 没有定位到 Practice Papers。

## 改动

- **P1-1**：左栏 This week 改为两行紧凑网格：第一行左侧为周标题、右侧为可换行的累计时长，第二行为 7 个日格。有莲花时，莲花显示在 Your focus 右侧，保持左栏高度。
- **P2-1**：Goals & notes 按面板自身位置计算 scrollTop，对齐 Goals & notes 区域标题；布局绘制后再次校正，用户操作时取消后续校正。
- **P2-2**：底部旅程条 Practice Paper 在刷新后重新定位到 Practice Papers 子卡，移除覆盖定位的全局内部元素滚动。底部按需补充空间，并短暂显示暖金色高亮和焦点。

## 验证

- 双 Node 定向单测；Chromium `/?product=1`，EN / JA / ZH，1440×900 与 1280×800，0 记录与多日记录共 12 组。
- 中文目前仍是草稿语言，浏览器检查仅通过测试拦截临时启用，未修改产品语言设置。
- 本次源码与模拟点击检查显示上述三个问题已消失。模拟测试不等于人工验收；本次不标记「已验」。
