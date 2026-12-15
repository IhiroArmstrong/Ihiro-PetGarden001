---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 未跟进
updated: 2026-12-15
---

# 2026-12-14 至 12-15 · 5173 批量测试记录

本片是这一批的工作记录。对照先例：[`docs-handtest-2026-11-27-ledger.md`](./docs-handtest-2026-11-27-ledger.md)。

- 不改 `ISSUE_LEDGER.md` 已有行。
- 本批尚未在总表加新行。新问题若要进总表，另加稳定摘要，并指向本片。
- 下面各项都还没有修复 PR。已写出的 Composer 口令保留在「已有方案」列。
- 已拍板：第 21 项，More sit options 和 Preferences 的菜单项改成和首页右栏一样的圆角长方框，颜色用右栏现成的。
- 第 10、13 项：用户要求修正音符里的备选音乐，并要求选择回到音符按钮。
- 第 4 项：用户要求删掉左栏耳朵按钮。
- 其余建议和待定项，没有写成已拍板。
- 状态一律未跟进。不能标已验，除非用户在固定验收环境点过并亲口确认。


时间：2026-12-14 21:10 至 2026-12-15 03:06（上海时间）
基线：develop `41c74b0c`（#2073 合入后）
本批未入账，未开修复 PR。

## 来源

| 来源 | 原始提交 | 说明 |
|---|---:|---|
| Grokie | 第 1–13 组，外加菜单风格三轮 | 菜单三轮是同一项设计决定 |
| Coordie | 10 条 | Where you are 两次、Thought Drop、Sit with a question、Daily noticing 两次、Ground exercise、菜单展开记忆、Sign-in、Preferences 里的 My Favorites |
| Clerkie | 4 条 | 启动日志、滚动条闪跳、英文夹汉语、可点击光标 |
| Ledgie | 1 条 | Art Collection 结账成功，测试跟踪，不是缺陷 |
| Checkerie | 0 | 只做 PR 范围核对 |
| Audie | 0 | 只做日历和流程 |

合并重复、拆开一条里的多点之后，问题点 35 个。其中 3 个不是要修的缺陷：启动日志噪音、结账成功、声音总开关从未做过。待处理 32 个。

## 按根本原因

### A. 顶部提示被首页 v2 顶栏盖住
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 1 | 头顶 message 被顶栏挡住，Electron 只露出 “...... ready.” | Grokie 第 1 组 | 代码上看，提示挂在 `#ui-overlay`，层级 10，顶栏层级 14，离顶约 12px，顶栏高 48px。未在 5173 复现 | 无口令 |
| 2 | 第二个头顶提示闪一下就没了，随后出现 “What would you like to do today?” | Grokie 第 1 组 | 未查明 | 无 |

### B. 局部写死了另一套字体
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 3 | “What Samatia is” 字体和左栏不一致 | Grokie 第 2 组 | `.onboarding-app-purpose` 写死衬线。T40 规定 Electron 用苹果系统字体，网页用 Nunito。金句卡和斜体引导气泡是否一起改，待定 | 无口令 |

### C. 首页入口重复、错位、接线没跟上改名
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 4 | 左栏耳朵按钮和右侧 Thought Drop 重复，要删耳朵 | Grokie 第 3 组 | `#confide-ear-chrome` 就是旧 Confide。删它不影响右侧 Thought Drop | 无口令 |
| 5 | Where you are 右上指南针比旁边问号低 | Grokie 第 3 组 | 位置错位。这个指南针打开帮助中心 | 无口令 |
| 6 | 右栏 Sit with Yin 打开 Quiet Together Worldwide | Grokie 第 4 组 | 显示名改成 Sit with Yin 后，点击仍写死 `quiet-together`。审计按内部接线核对，所以漏了 | 无口令 |

### D. 标了 hidden，样式里的 display 仍把它画出来
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 7 | Guided meditation 选课列表和播放页叠在一起 | Grokie 第 5 组 | 列表标了隐藏，但自己的样式是 `display: flex`，盖掉隐藏 | 无口令，建议按原来的两屏改回 |
| 8 | Yin's Collections 第一次空白，再点没反应 | Grokie 第 8 组 | 详情层 `.yin-coin-panel__detail` 标了 hidden，样式仍是 `display: flex`，盖住内容。再点失效还叠了面板被写成不接收点击。以前标题写收藏的 PR 实际合进了别的改动 | 已有 Composer 口令 |
| 9 | Thought Drop 的 Keep / Not now 点了像没反应 | Coordie | 保存后 `display: flex` 盖住隐藏，按钮看起来还在 | 无口令，Coordie 建议和答非所问一起修 |

### E. 音符和声音面板
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 10 | 音符面板看不到备选曲目 | Grokie 第 6 组，第 11 组再次确认 | #1453 把面板改成纵向滚动后，曲目列表被压到高度 0。测试只看第一行元素在不在，所以一直是绿的 | 已有口令。第 11 组口令把它和第 13 项合在一起 |
| 11 | 引导冥想之后，顶栏音符关不掉音乐 | Grokie 第 7 组 | 点面板外面会先收起面板。这个逻辑没放过新的顶栏音符，所以再点只是重新打开面板。Off 又因为列表高度 0 看不见 | 无单独口令 |
| 12 | 声音面板按住顶部拖不动 | Grokie 第 7 组 | 面板没有登记进可拖动的玻璃卡名单。标题的抓取光标来自写宽了的选择器 | 无口令 |
| 13 | 备选音乐出现在 Five moments 的 Session sound，应回到音符按钮 | Grokie 第 11 组 | 曲目没丢，选择入口被放到 Tune my sitting | 已有合并口令，不必再贴第 6 组那条 |

### F. 首页 v2 改了 Arrival 和坐中这一层的尺寸与叠放
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 14 | Arrival 放大时，老虎背后的圆角框跟着放大 | Grokie 第 9 组 | 1.12 倍写在 `#sprite-stage` 上。12 月 11 日又把暖色背景画在同一个元素上 | 已有 Composer 口令 |
| 15 | 三个坐法框和 Rise 偏右，被右栏盖住 | Grokie 第 10 组 | `#session-start-dock` 靠 `translateX(-50%)` 居中。12 月 11 日 `62a076c0` 写了 `transform: none !important` | 已有 Composer 口令 |
| 16 | Write your own 展开后和六个活动格、老虎叠在一起 | Grokie 第 10 组 | 点开后六个格子没收起，输入行叠在老虎上 | 只有推荐：点开后收起六格，只留一条半透明输入行。无口令 |
| 17 | Rise 之后的反思卡乱，并挡住伸懒腰 | Grokie 第 10 组 | 卡片半透明，底下仍留着 “Whenever you are ready.” 和 Begin Practice。卡片又高，和舞台重叠约 57% | 只有推荐：反思期间收起那两样，卡片压低靠下。无口令 |

### G. 共用玻璃卡文件 glassCardDeck.js
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 18 | 点右侧滚动条，卡片闪一下、跳一下 | Clerkie | 滚动条被当成拖卡片。清掉位移时过渡还在，于是左跳再滑回 | 已有口令 `fix/glass-card-scrollbar-jump` |
| 19 | 可点击控件里，文字上的光标从手型变成 I 型 | Clerkie | 同一文件里可复制文字的 `cursor: text` 压过了按钮内的 pointer | 已有口令 `fix/clickable-cursor-consistency` |

### H. 日期跟着系统语言，不跟产品语言
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 20 | 英文界面出现「11月20日周五」 | Clerkie | `toLocale*(undefined)`、`navigator.language`、`app.getLocale()` 跟操作系统 | 已有口令 `fix/en-ja-locale-chinese-dates`。印章上的汉诗是内容，另案 |

### I. 次级面板没有沿用首页的卡片样式
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 21 | More sit options 和 Preferences 与首页右栏风格不一致 | Grokie 菜单三轮 | 菜单底和右栏同色，但透明度 0.88，看起来更白。各项也不是独立圆角框 | 已拍板。已有口令：每项改成右栏那种圆角长方框，颜色用右栏现成的 |
| 22 | Daily noticing 录入卡和结束卡不符合统一样式 | Coordie 两次 | 外层玻璃合规，但没有内边距，操作区又套一层底，输入框接近不透明，聚焦是系统橙色 | 无口令，待拍板 |
| 23 | Sit with a question 坐中提示框不像标准框 | Coordie | `is-sitting-picture` 没盖住玻璃卡的内联样式，半透明底还在 | 无口令 |

### J. 当初只做了功能，没有给用户说明
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 24 | Five moments 每一段的引导下拉看不懂 | Grokie 第 12 组 | A2 只放下拉，显示内部名字。帮助中心和知识库没有说明 | 建议小问号。无口令 |
| 25 | 选了坐法后，下面的配套设置没有说明 | Grokie 第 13 组 | A4 四种坐法只有短标签 | 建议每种坐法旁一个小问号。无口令 |
| 26 | 登录有什么用、保存是否等于 Backup、Sign out 应在 Preferences 底部 | Coordie | 云备份不等于文件 Backup。成功后说明被藏起。Sign out 只在账号页。验证码框留下且未清空 | 无口令 |

相邻发现，不是你单独报的一条：选了 deep 引导后，Arrive 欢迎句仍是默认句，因为欢迎句先画出来，之后不重画。

### K. Where you are 左栏信息叠在一起
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 27 | 左栏 Where you are 分不清几块 | Coordie | #2048 把详情嵌进左栏。进度线藏了，解释句还在。“Come practice once today” 重复。目标和练习纸叠在同一滚动区 | 无口令。建议不要整卡重做之前先定展示 |
| 28 | Add goal 点了没反应 | Coordie | 没勾“只保存在这台设备”时静默返回，没有提示。勾选框本身没有复现失灵 | 建议未勾时给出提示。无口令 |

### L. Thought Drop 固定回答缺口
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 29 | 问 menu、who is Yin、your name 时答非所问 | Coordie | 首包关掉的只是 Local AI 自动生成。产品对象识别漏了 menu 等词，没有 “who is Yin” 的身份句，误抽了知识库语音文 | 建议三修：产品问句去帮助中心、补身份句、真正藏起 Keep / Not now。不重开 Local AI。无口令 |

### M. 产品建议，要你先定，不当回归缺陷修
| # | 问题 | 来源 | 根本原因 | 已有方案 |
|---|---|---|---|---|
| 30 | Daily noticing 文字录入没有麦克风 | Coordie | 麦克风只接了 4 处，Daily noticing 等 5 处自由文本没接 | 待定 |
| 31 | Daily noticing 写完后没有列表可回看 | Coordie | 原文进本机成长日记。当时这一刀明确不做回看 | 待定 |
| 32 | Ground exercise 像在赶进度，语速快 | Coordie | 定时自动换句，结束句 2.5 秒自关。朗读用系统默认语速 | 建议加 Next、加长停留、结束等用户关。待定 |
| 33 | 菜单二级分组展开后，再打开又缩回去 | Coordie | 设计如此，每次重开默认 Practice 和 Records，没有记住展开 | 待定 |
| 34 | Preferences 顶部有 My Favorites，应删掉 | Coordie | `injectMenuFavoritesSection` 对单独打开的 Preferences 也插入收藏区。删时要让已收藏的设置留在原来的分组 | Coordie 建议只删 Preferences 这一块。等你定 |
| 35 | Sit with a question 练习没有音乐；印象中有声音总开关 | Coordie | 当时安排是这种练习不主动放音乐。没有找到覆盖所有练习的声音总开关 | 不要当成丢失功能来恢复，除非你重新定 |

### 不计入待修
| 问题 | 来源 | 结论 |
|---|---|---|
| 启动日志里的 ERROR / Warning | Clerkie | 多数是 Electron 和模型词表噪音。`/api/lantern-presence` 断线只影响全球同坐的灯火人数 |
| Art Collection 点 Buy the set 打开 Stripe | Ledgie | 成功路径。Ledgie 起草了测试跟踪反馈，不是缺陷 |

## 下一步分批（建议，未开工）

同一根本原因的放在一批。已经写好的口令保留，贴的时候仍是本机 Cursor、Composer。合 PR 由你来。

1. 音符和声音面板：第 10、11、12、13 项。先贴第 11 组那条合并口令，它覆盖曲目列表和把选择放回音符。关不掉音乐、面板拖不动，要补进同一批，不要另开一条互相覆盖。
2. hidden 被 display 盖掉：第 7、8、9 项。Collections 已有口令。Guided meditation 和 Thought Drop 的按钮是同一类样式问题，可以按同一修法分开做，避免改到同一处时互相覆盖。
3. 共用玻璃卡：第 18、19 项。两条口令都改 `glassCardDeck.js`，先后做，不要同时开两个会话改这个文件。
4. 首页 v2 带来的 Arrival 和坐中错位：第 14、15 项先做，两条口令都已写好。第 16、17 项还只是推荐，等你点头再写口令。
5. 语言：第 20 项，口令已有，可单独做。
6. 已拍板的菜单外观：第 21 项，口令已有。Daily noticing 和 Sit with a question 的框样式可以跟在这套卡片规范后面，但要你先看过推荐。
7. 首页入口和顶部提示：第 1、3、4、5、6 项。第 2 项先查清闪掉的是哪一条提示。
8. 说明类：第 24、25、26 项，问号和帮助文案一批做。
9. 要你拍板的：第 27 至 35 项。先定再写口令。

可以并行的，是互不改同一文件的批次，例如语言、菜单外观、Arrival 放大。Cursor 不能自己开分身，要并行时需要你手工另开本机 Cursor 会话。

## 分工

不建讨论组。各组记录我可以直接读，拉群会把回复散到各个对话里。

- Grokie：收齐、去重、按根本原因分类、排出批次，并接着出首页和这一轮已跟的口令。
- Coordie：某一批要开工时，按原口令预检有没有未合改动。
- Clerkie：这批里它已经查出滚动条、语言、光标。治理文档仍归它，不拿来改产品代码。
- Ledgie：你要求入账时再入账。这批还没有入账。
- Checkerie：每个修复 PR 出来后核范围。
- Audie：这批没有收到问题，继续做队列和日历巡检。
