# Yin's Art Collection · 边界一页

> **状态（2026-10-07）**：购买页和 Stripe 结账已在主干。高清原图仍不下发。  
> 原则：`PRINCIPLES.md`「钱可以买美，但不能买成长」「三分法」。  
> 图与短说明：`art-collection-catalog.md`。每张已有英文名、中文名、英文短故事、中文短故事，收藏页会读出来。录入就是改这份目录和 `src/core/artCollectionCatalog.js`，没有另外的后台表格。  
> **发放（2026-10-07 已拍板）**：免费安装包和公开目录里只有带水印的低清预览 `preview-*`。付款记在服务器的购买记录上。高清图只在付清之后下载到本机，给已购买的人离线看。没买到的组，高清文件不进安装包，也不进这个公开仓库。不改写已经公开的 Git 历史；从现在起新的高清不再提交。本机缓存不能单独当成已经付款。下载链接要短时间有效，并且只发给这一次已核对过的购买。高清图留一道很轻的购买者标记，用来对上是哪一单，不是为了让普通人看不了。这四步里，后三步（核对后下载、本机缓存、购买者标记）还没做，见 `task-briefs/task-art-collection-hd-delivery.md`。

## 两个入口

| 入口 | 名字 | 用户得到的感觉 | 怎么来 |
|---|---|---|---|
| 珍藏 | **Yin's Collections** / 阿寅的珍藏 | 我坐过，我结过缘 | 练习、寅币。钱买不到。现有抽屉不改。 |
| 艺术收藏 | **Yin's Art Collection** | 我喜欢，我买下来 | 以后单独付款。不放进珍藏抽屉。 |

请茶仍是打赏。请茶不送画，画也不送社区身份。

## 付款后只有四样

1. **购买记录** — 购买必须留下邮箱，没有不留邮箱的例外。购买记录会保留，换设备可用购买邮箱找回。不说永久拥有。退款后撤销拥有是接通真实收款之前必须先做的另一项任务，见 `task-briefs/task-art-collection-refund-revoke.md`。
2. **高清版本** — 核对拥有记录后才发放。公开页面只放低清预览。
3. **作品说明** — 受这类器物启发的画，并标明绘图工具辅助生成。不写成馆藏文物。
4. **收藏记录** — 获得日期，以及「已拥有」。

## 明确不做

- 不编号，不倒计时。（旧口径「不限量、不售罄」已废止：现在按套限量发售，见下「限量与销量里程碑」。）
- 不和寅币互通，不能用寅币抽或换这些画。
- 不送社区身份、称号、实体优先认购。
- 不叫 Digital Collectible，不叫 NFT。数据里不写 chain / contract / token。

## 怎么卖

一组一个题目（宋瓷、哥窑、剔犀漆器）。一组里仍按张卖，一张一个价，建议价落在 **$0.99–$2.99**。目录里统一写 **$1.99**。结账代码按这个金额向 Stripe 收款；生产环境是否已经在收，以另行部署为准。

以后的艺术收藏按组增加，不改成零散单件体系。

## 限量与销量里程碑（#29）

- 现在的售卖单位是**一套五张**，共 **4 套**，每套 **100 份**，合计 **400 份**（`cloud/src/lib/artEditionCatalog.ts` 的 `ART_EDITION_SETS` 与 `ART_EDITION_LIMIT = 100`）。
- 4 套：`celadon-relief-five`、`cizhou-red-green-five`、`ge-crackle-1010-g1`、`ge-crackle-1010-g2`。
- 每套已售数记在 KV `art-edition-sold:{setId}`。卖满 100 份后该套停止售卖（`edition_closed`），退款会把该套已售数减一。
- **销量里程碑自动提醒**：某套确认售出并使已售数跨过 **1 / 10 / 80** 时，尽力通知管理员：
  - 配置了 `ADMIN_NOTIFY_WEBHOOK_URL` 时 POST 精简 JSON（`setId`、`threshold`、`soldCount`、`editionCap`、`remaining`、`timestamp`，不含买家信息或密钥）；
  - 同时配置了 `ADMIN_FEEDBACK_EMAIL`、`RESEND_API_KEY`、`RESEND_FROM` 时经 Resend 发管理员邮件。
- 幂等：KV 键 `art-edition-milestone-sent:{setId}:{threshold}` 在发送前写入，同一套同一阈值最多提醒一次（Stripe 重投、webhook 与确认接口双路径都不会重复）。
- 提醒是尽力而为：未配置、网络错误、超时、非 2xx 或 KV 出错都不会抛出，也不影响 Stripe Webhook 或确认接口的正常响应。实现见 `cloud/src/lib/artEditionMilestoneNotify.ts`，接线在 `cloud/src/routes/stripeWebhook.ts` 与 `cloud/src/routes/confirmArtCollectionSession.ts` 的 `noteEditionSale` 成功之后。

## 拥有和付款分开

付款成功记一笔，拥有再记一笔。现在没有登录账号。换设备用购买邮箱收验证码，再恢复拥有记录。只存在这台设备上的缓存，不能当成已经付款。

## 已撤回

青瓷蒜头衔环长颈瓶（脖子上有生成印）、哥窑龙梁盉（盖面被抠空）不入库。宋瓷剩 8 张，哥窑剩 6 张，剔犀漆器 8 张。

## 现在停在这里

收藏页和按张结账已经写进产品。还没做的是：付清后才把高清下载到本机、断网仍能看、以及很轻的购买者标记。说明在 `task-briefs/task-art-collection-hd-delivery.md`。

另一份草案曾建议先上五件旧图（钧窑鞍马、博山炉、金龙柄执壶、青瓷龙梁盉、青花高士图罐）。第一批以这三组为准，那五件不进这个目录。
