# feat/t119-custom-ritual-share-app-export

| 功能 | 类型（UI可见 / 纯后端） | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| T119-刀 2b 自定义练习导出 / 短链分享 / 撤销 | UI可见 | 待人工测试 | 本条验收的是「我的练习」里点「分享」生成并可复制短链、本机 `user-*` 环境音提示、以及「撤销分享」；**不代表**打开 `practiceShare=` 已出现预览或能保存到对方库（那是刀 2c）。宽屏 1440×900 / 1280×800、新用户。自动化：`node --test src/core/customRitual/customRitualSharePayload.test.js src/core/customRitual/customRitualShareClient.test.js src/ui/CustomRitualsLibraryPanelUI.test.js`。人工：会员已解锁 → 我的练习 → 选一条含本机上传环境音的练习 → 点分享 → 须看到「本机上传的声音不会随分享发送」且可复制链接；点撤销后该条不再显示撤销。Worker 若未 deploy，应看到可读失败提示而不是哑点击。 | | — | — | `/?product=1` 打开 My Practices（Mac 宽屏） | 2026-12-20 |
