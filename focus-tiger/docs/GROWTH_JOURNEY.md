# Growth Journey V1 — 方向锁

> **状态**：方向锁（首页短轨迹与详情已接线）· 观察纸另见 [`PRACTICE_PAPER.md`](./PRACTICE_PAPER.md)（详情下半部第一刀一张 Sit & Breath 卡 + 滚动 7 天节奏句；T24）· 2026-10-03 PO 书面点头；2026-10-18 观察纸挂点补锁；2026-10-19 一卡收口
> **从属**：`PRODUCT_POSITIONING.md`（成长的正确表达、宁静型游戏化）· `PRINCIPLES.md` · `GROWTH_METRICS_CHARTER.md`（不新造公式）
> **不是**：等级、经验值、健康评分、Yin Evolution、莲花朵数、七日热力图、连胜环

本锁只定「用户看见什么」和「圆点允许用哪一个已有数字」。不改界面，不改 `scoreFormula.v3`。

---

## 核实：天数最多 90 条，不是终身

`resolvePracticeAggregate`（`src/core/practiceAggregate.js`）里三项不能混用：

| 字段 | 存在哪 | 会不会变少 | 能否推动圆点 |
|---|---|---|---|
| `practiceDayCount` | `practice-days.v1`，最多 **90** 条（`PRACTICE_DAYS_MAX_ENTRIES`）。只在 `markToday` 写入时 `slice` 丢掉最旧的一条 | **会，但不是按日历过期**。停练、空等，条数不变。只有再记上一个新的练习日、并且条数超过 90，最旧的一天才被丢掉，天数减 1，合成 `score` 也减 1 | **禁止** |
| `score` | `practiceDayCount + floor(scoreEligibleLifetimeMinutes / 60)`（`scoreFormula.v3`） | **会**，因为加进了那最多 90 条的天数 | **禁止** |
| `scoreEligibleLifetimeMinutes` | 莲花池 `lotus-pond.v1`；每天最多 **180** 分钟计入（`DAILY_SCORE_CAP_MINUTES`） | 日常练习只增。空窗、断一天，都不减 | **用这个** |
| `lifetimeMinutes` | 同一莲花池；真实累计，不封顶 | 只增 | 不用于圆点。详情里的「累计时间」用它，免得把封顶后的真实分钟藏起来 |

结论：整条 `score` 不能当旅程位置。圆点只读已有的 `scoreEligibleLifetimeMinutes`。这不是第六条成长公式，也不改徽章、纪念印、寅币的门槛。

**2026-10-03 核实（现网路径，不是 persona 夹具）：** 用户打开应用时，计入分钟来自 `LotusPondStore.getScoreEligibleLifetimeMinutes()`。`scoreFormula.v3` 之前只有 `lifetimeMinutes` 的旧账，第一次读出时把计入分钟**原样看成终身分钟**（grandfather），不会按「练习天数 × 180」重算，也不会因为九十条记录变少而往下掉。之后每次练习只往上加，当天超出 180 的部分不加进这一格。`resolvePersonaScoreEligibleMinutes` 里「没有逐日明细就用 `min(终身分钟, 练习天数 × 封顶)`」只服务于成长人格夹具，**现网圆点不得调用它**。

备份可以写回一份更小的莲花分钟。分钟账以恢复后的记录为准。界面上的阶段不跟着退：本地「已到达的最高阶段」随本机导出文件走，挂在莲花对象上。导入时取本机与备份里较高的那一档，只升不降。云端练习备份 v2 另含莲花与阶段下限（独立键）；仍接受读回 v1 六 key 旧快照。

---

## 首页与详情

**首页一行**：当前阶段名、下一小步，旁边一条极细的短轨迹和一个小圆点（轨迹上的位置）。不写数字、不写百分比。点开才进详情。不盖住阿寅的脸；贴在热力簇里，见实现说明。

**详情保留图里的轨迹**：一条横线，阶段名标在线上，一个圆点。轨道下面先写「这不是等级，只标这台机器上坐过多少。」定位句是「你现在在这条坐过的线上。」（英文 You are on the line of minutes you have sat on this device.）。首页短行仍用短句「You are here / 你在这里」，避免一行过长。圆点落在两个阶段之间的相对位置，**不写任何百分比或分数**。线下一句温和的话。

**去掉**：中间的百分比（如 67%）；五条能力分（Practice / Awareness / Regulation / Focus / Continuity 的 72、54、63、71、82）；植物阶段名（Seed / Root / Growing 那套树）。莲花已经是园子里的生长物。

**详情可展示莲花痕迹（2026-10-11）**：可见朵画在这张纸上，插在下一小步句与累计分钟之间，随已开朵数从左到右最多 12 朵。**圆点仍只读计入分钟，不是朵数。** Idle 主屏不再画花。公式与 `lotus-pond.v1` 阈值不因换宿主而合并。

**第一天**：显示「Begin · You're here / 起始 · 你在这里」。不出现空的 0% 条。

---

## 阶段

旅程位置，不是等级。后一阶段不表示这个人更优秀。五条阶段名同时配有**释义**（帮助用户理解每段在说什么），不等于打分、考级或修行位阶。

**概述（中文）**：Growth Journey 是 Focus tiger (Samatia) 用来帮你看见当前练习节奏的五阶段路径。它不是考核或等级制度，而是陪你从“开始留出安静时间”，逐步走向“日常中的稳定与心流”。

**概述（English）**：Growth Journey is a five-stage guide in Focus tiger (Samatia) that reflects where you are in building a steady inner practice. It is not a score or ranking—just a gentle map from starting out to carrying calm into everyday life.

**概述（日本語）**：Growth Journey は、Focus tiger（Samatia）で、落ち着いた内なる練習を育てるいまの位置を映す、五つの段階の案内です。点数や順位ではなく、はじめの一歩から、日常へ落ち着きを運ぶところまでをやさしく示す地図です。

| 英文 | 中文 | 日本語 | 释义（中文） | Meaning (English) | 释义（日本語） |
|---|---|---|---|---|---|
| Begin | 起始 | はじまり | 起步与准备：了解练习对身心的益处，找一个安静舒适的空间，安排固定的每周节奏，开始做呼吸、专注或正念练习。 | Start & Prepare: Understand the benefits for mind and body, set up a calm space, and build a regular weekly rhythm for breath, focus, or mindfulness. | はじまり — はじめの準備：練習が心と身体にもたらすよさを知り、静かで心地よい場所を整え、呼吸・集中・マインドフルネスのための、毎週の決まったリズムをつくる。 |
| Notice | 看见 | 気づき | 看见与觉察：把注意力带回当下，感受呼吸、身体状态与周围感官，对念头和执念“看见但不纠缠”，让它们自然来去。 | See & Notice: Bring attention to the present moment—body sensations, breath, and surroundings—letting thoughts and attachments pass without holding on. | 気づき — 見て、気づく：注意をいまこの瞬間へ戻し、身体の感覚、呼吸、まわりの様子を感じる。思いやこだわりは、気づいてもつかまない。それらが自然に現れ、去っていくのに任せる。 |
| Practice | 练习 | 練習 | 持续练习与心流：把练习变成自然习惯，逐渐进入顺畅、愉悦的心流状态。若感兴趣，也可借助“Sit with a question”等提示做一点开放式反思（无关宗教，按个人节奏选择）。 | Steady Practice & Flow: Turn practice into a natural habit and find an easy, enjoyable flow. Optional reflective prompts (like Sit with a question) can support deeper inquiry at your own pace. | 練習 — 続ける練習とフロー：練習を自然な習慣にし、無理がなく、心地よいフローを見つける。関心があれば、「問いと一緒に坐る」のような振り返りの問いかけを使い、自分のペースで少し深く問いを見つめてもよい。 |
| Steady | 安稳 | 安定 | 情绪安稳与清晰：日常情绪更平稳，体会到平静而喜悦的状态（Calm joy），专注力与创造力提升；若愿做更深内观，也可能体会到更开阔、少对立的觉察。 | Inner Steadiness: Experience calmer emotions, quiet joy (calm joy), stronger focus, and clearer creativity—with room for deeper, less reactive awareness if you choose to explore further. | 安定 — 内なる安定：感情がより穏やかになり、静かでよろこびのある状態（calm joy）を味わい、集中と、より澄んだ創造性を感じる。さらに深く探したいときは、より広く、とらわれにくい気づきに触れる余地もある。 |
| Integrated | 融入 | 溶けあい | 融入日常生活：不再把练习局限于打坐或计时器，而是在工作、运动、饮食与起居之间，自然保持清明、心流与身心平衡。 | Integrated in Daily Life: Carry clarity, flow, and calm joy beyond dedicated sessions into work, movement, rest, and everyday routines. | 溶けあい — 日常に溶けあう：練習を、わざわざ設けた時間だけに限らず、仕事、からだを動かすこと、休息、日々の暮らしのなかへ、澄んだ感覚、フロー、静かでよろこびのある状態を運ぶ。 |

界面与知识库中的用户可见正文见 locale 键 `GROWTH_JOURNEY_*` / Help Center **KB-EDU-0005**（en / zh 开发对照 · **ja** 首发正式正文）；首页底栏阶段名悬停或点按可展开对应一段释义。

阶段只向前。门槛是客户端常量，**不上远程参数**（与 `REMOTE_PARAM_CANDIDATES.md`「没有反复调整证据的产品判断先不搬」一致）。中文「安稳」不用「安住」：后者带佛教语感，产品是世俗化的练习。具体分钟数见 [`GROWTH_JOURNEY_IMPLEMENTATION.md`](./GROWTH_JOURNEY_IMPLEMENTATION.md)。实现时若成长章程把「只读展示」也算一条消费者，只补 `presentation-feedback` 一行。persona 只锁一件事：练习天数变化之后，圆点阶段不变——因为圆点读的是莲花里那格只增的计入分钟，不是天数。不新造加权指数。

本地另记「已到达的最高阶段」。这就是阿寅说过「你又回来了」时用的那一个标记，不是新的成长计数器，不进 `scoreFormula`。界面显示的阶段不得低于它；圆点不得画进比它更早的那一段。门槛以后若改数字、备份写回更小的分钟、或有人误用了会变小的兜底公式，阶段名都不退。同一阶段里面，圆点仍按计入分钟插值（不另记一个像素高水位）。

这个标记不展示给别人。不得出现在 Focus Circle、Practice Identity，或任何别人能看见的地方。以后若要展示，先重新评估。别人的备份文件最多让本机阶段显示偏高，和「练习数据可伪造，与诚实补登同类」同一类：阶段只在本机显示，不解锁任何东西。

---

## 详情里用事实，不用能力分

1. **圆点**：由 `scoreEligibleLifetimeMinutes` 推出相对位置，再被「已到达的最高阶段」托住，不得画进更早的段。不显示这个数字。
2. **事实行**：只展示已经诚实存在的记录，配小图标可以，不做进度条。
   - 累计时间 ← `lifetimeMinutes`
   - **不展示**「近九十天来过的日子」或 `practiceDayCount`。这个数会在记满 90 条后再写入新的一天时变少，放在「不倒退」的详情里会读成倒退。近况交给下面的节奏条。
   - **本版不写**「练习 48 次」「诚实核对 12 次」。现有合计里没有这两种终身次数。Journey 记录有上限，且诚实核对不写入 Journey。为了这两行去新造计数器，就成了新的成长轨，本锁不做。也不加「终身来过多少天」。
3. **节奏条**：用 `practice-days` 里已记下的日期画一排点（最多 90 条，不是按日历自动过期）。中间空档标 paused，再出现练习则标「You returned / 你回来了」。这是近况，允许看见断档；阶段圆点仍不回退。不改 Journey Log 里尚未拍板的连续天数文案（章程里的 J-copy 仍开放）。

---

## 四条写死

1. **不倒退**。暂停不是退化。圆点与阶段不因空窗、断一天、九十条里丢掉旧日子而往回走。显示阶段不得低于本地「已到达的最高阶段」。
2. **不倒计时**。下一小步写成一件具体的事（例如「再回来几次，就有一个小节奏」），不写「还有 12 天」。
3. **新手第一天**是「起始 · 你在这里」，不是空条。
4. **阿寅只在跨过里程碑时说一次**「You came back again / 你又回来了」。不在轨迹底下每天署名。这句话不另做一套庆祝动画，也不替换已有的 MilestoneGlow。

成长旅程回答「我走到哪」。阿寅 / Evolution 回答「谁陪我走」。七日热力图回答「这一周」。连胜环回答「最近这几天」。莲花回答「园子里积累了多少」。**练习观察纸**（[`PRACTICE_PAPER.md`](./PRACTICE_PAPER.md)）回答「同坐与呼吸最近看起来怎样」，挂在**同一张**详情卡下半部，不另开入口。第一刀一张 Sit & Breath 卡；不做 Recover 独立卡。五者并存，本锁不合并它们。同纸展示花，不等于把朵数写进圆点。观察纸不得改圆点公式，不得写百分比或健康分。

---

## 本版不做

经验值、金币式成长、排行榜、等级、五维雷达或五条分数、成长倒退、百分比终点、远程阶段门槛、新的练习次数终身计数器、新的 `scoreFormula`。五个阶段名**不**当解锁器；共修纪念画的分钟门槛须错开 [`GROWTH_JOURNEY_IMPLEMENTATION.md`](./GROWTH_JOURNEY_IMPLEMENTATION.md) 的 35 / 360 / 720 / 2160，见 [`CO_PRACTICE_GIFT_ART.md`](./CO_PRACTICE_GIFT_ART.md)。
