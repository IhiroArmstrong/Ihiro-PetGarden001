# fix/handtest-row-6-favorites-boundary

| 单 4 行 6 收藏分界不重复 | UI/交互 | 待人工测试 | **自动化**：`e2e/handtest-row-6-favorites-boundary.spec.js`（宽 1280×900；点心形后同一行只出现一次；收藏区底边有分界；收藏区内没有未收藏的禅影行）。`menuFavoritesStore.test.js`。窄屏 `e2e/menu-my-favorites.spec.js` 点亮的心形只剩 1 个。**人只补**：固定 QA 树宽屏 ⋯ → Inspiration，点心形，看「我的常用」和下面名单之间有一条分界，同一项不再出现两次。关掉菜单再开，仍是一次。 | 11/27 原话「我的收藏无分界、和下面列表同款还重复」 | — | — | http://127.0.0.1:5173/?product=1 · `#ft-wide-more-menu .ft-wide-more__section[data-group=MENU_GROUP_MY_FAVORITES]` | 2026-12-03 |
