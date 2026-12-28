/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 *
 * M5 row metadata (locations from HOME_INVENTORY.md · v2 默认).
 * @typedef {'surface' | 'menu' | 'absent' | 'defer-cold' | 'defer-narrow' | 'defer-electron'} M5CheckTier
 * @typedef {{ id: string, location: string, tier: M5CheckTier, proxy?: string, selector?: string, clickInE2e?: boolean }} M5InventoryRow
 */

/** @type {ReadonlyArray<M5InventoryRow>} */
export const M5_INVENTORY_SPEC = Object.freeze([
  { id: 'H-01', location: '左栏 Calm 卡', tier: 'surface', selector: '#ft-home-v2-left #focus-hud, #focus-hud' },
  { id: 'H-02', location: '左栏 Where 卡一周格', tier: 'surface', selector: '.ft-home-v2-week-dots, #weekly-practice-heatmap' },
  {
    id: 'H-03',
    location: '底条 Your journey（与 Where 同源）',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-journey-strip]'
  },
  { id: 'H-04', location: '中央问候', tier: 'surface', selector: '#ft-home-idle-greeting' },
  {
    id: 'H-05',
    location: '中央 Begin Practice',
    tier: 'surface',
    selector: '#ft-home-begin-practice',
    clickInE2e: true
  },
  {
    id: 'H-06',
    location: '主按钮下方 Quick Start（v2 宽屏三球行隐藏）',
    tier: 'menu',
    proxy: 'companion',
    selector: '#ft-wide-home-quickstart'
  },
  {
    id: 'H-07',
    location: '主按钮下方 Sit（v2 宽屏三球行隐藏）',
    tier: 'surface',
    selector: '#ft-wide-home-sit',
    clickInE2e: false
  },
  {
    id: 'H-08',
    location: '主按钮下方 Five Moments（v2 宽屏三球行隐藏）',
    tier: 'menu',
    proxy: 'five-moments',
    selector: '#ft-wide-home-honesty'
  },
  { id: 'H-09', location: '顶栏 ⋯', tier: 'surface', selector: '#ft-wide-more-btn', clickInE2e: true },
  { id: 'H-10', location: '窄屏抽屉抓手', tier: 'defer-narrow' },
  { id: 'H-11', location: '顶栏展开 Support Yin', tier: 'surface', selector: '[data-testid=ft-home-v2-topbar-support]', clickInE2e: true },
  {
    id: 'H-12',
    location: '顶栏音符 → 菜单 Sound 同路',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-topbar-sound]',
    clickInE2e: true
  },
  {
    id: 'H-13',
    location: '顶栏展开 Language',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-topbar-language]',
    clickInE2e: true
  },
  {
    id: 'H-14',
    location: '宽屏倾听耳（Web 仅 confide=1；Electron 首包）',
    tier: 'surface',
    selector: '#confide-ear-chrome'
  },
  { id: 'H-15', location: '⋯ 帮助中心（首页裸图标可省）', tier: 'menu', proxy: 'help-center' },
  { id: 'H-16', location: '窄屏底栏 ?', tier: 'defer-narrow' },
  { id: 'H-17', location: '窄屏底栏帮助中心', tier: 'defer-narrow' },
  { id: 'H-18', location: '窄屏底栏静音', tier: 'defer-narrow' },
  { id: 'H-19', location: '窄屏底栏倾诉', tier: 'defer-narrow' },
  {
    id: 'H-20',
    location: '右栏预览容器',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-skeleton-right-list]'
  },
  {
    id: 'H-21',
    location: '右栏 Thought Drop',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-skeleton-right-thought-drop]',
    clickInE2e: true
  },
  { id: 'H-22', location: '右栏 Quiet gifts 预览（v2 五卡替代组预览）', tier: 'menu', proxy: 'daily-quote' },
  {
    id: 'H-23',
    location: '右栏 Grounding（v2 第 5 槽，替换 Practice log）',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-skeleton-right-grounding]',
    clickInE2e: true
  },
  {
    id: 'H-24',
    location: '右栏 Practice 组（低频仍在 ⋯）',
    tier: 'menu',
    proxy: 'ground-exercise'
  },
  { id: 'H-25', location: '右栏纪念物槽', tier: 'surface', selector: '#ft-home-memorabilia-slot' },
  { id: 'H-26', location: '阿寅摸头热区', tier: 'surface', selector: '#idle-yin-tap-anchor' },
  { id: 'H-27', location: '桌面更新条', tier: 'defer-electron' },
  { id: 'H-28', location: '节日铺色背景', tier: 'surface', selector: '#seasonal-theme-wash' },
  { id: 'H-29', location: '接着练条件钮', tier: 'surface', selector: '#co-practice-continue-slot' },
  { id: 'H-30', location: '不放首页（栖居指南针）', tier: 'absent', selector: '#ft-sanctuary-nav-compass-fab' },
  { id: 'H-31', location: '隐藏 #btn-focus（主按钮代理）', tier: 'surface', selector: '#btn-focus' },
  { id: 'H-32', location: '码头 #quick-start-focus', tier: 'surface', selector: '#quick-start-focus' },
  { id: 'H-33', location: '陪伴方式三选一面板', tier: 'menu', proxy: 'companion' },
  { id: 'H-34', location: '一分钟呼吸（产品面不挂；菜单无 breath）', tier: 'menu', proxy: 'five-moments' },
  { id: 'H-35', location: '⋯ Preferences 提醒', tier: 'menu', proxy: 'reminder' },
  { id: 'H-36', location: '⋯ Preferences 收工', tier: 'menu', proxy: 'work-end' },
  { id: 'H-37', location: '⋯ 顶行 Sign in（v2 顶栏承载）', tier: 'menu', proxy: 'account' },
  { id: 'H-38', location: '⋯ Practice 陪伴方式', tier: 'menu', proxy: 'companion' },
  { id: 'H-39', location: '⋯ Practice 接地', tier: 'menu', proxy: 'ground-exercise' },
  { id: 'H-40', location: '右栏 Guided / ⋯ 冥想', tier: 'menu', proxy: 'guided-meditation' },
  { id: 'H-41', location: '⋯ Practice 一天时刻', tier: 'menu', proxy: 'five-moments' },
  {
    id: 'H-42',
    location: '左栏 Today 补登带字行',
    tier: 'surface',
    selector: '#ft-home-v2-honesty-log',
    clickInE2e: true
  },
  { id: 'H-43', location: '右栏 + ⋯ 倾诉', tier: 'menu', proxy: 'confide' },
  { id: 'H-44', location: '⋯ Practice 觉察', tier: 'menu', proxy: 'daily-noticing' },
  { id: 'H-45', location: '⋯ 静观（Sit with a question；右栏第 4 槽为 My Personal Rituals）', tier: 'menu', proxy: 'contemplative-inquiry' },
  { id: 'H-46', location: '右栏 Practice log / ⋯ 旅程', tier: 'menu', proxy: 'journey-log' },
  { id: 'H-47', location: '⋯ Records 在场信号', tier: 'menu', proxy: 'presence-signals' },
  { id: 'H-48', location: '⋯ Records 寅币', tier: 'menu', proxy: 'yin-coin' },
  { id: 'H-49', location: '⋯ Inspiration 每日一句', tier: 'menu', proxy: 'daily-quote' },
  { id: 'H-50', location: '⋯ Inspiration 禅影', tier: 'menu', proxy: 'zen-cinema' },
  { id: 'H-51', location: '⋯ 芥子印（解锁后）', tier: 'menu-optional', proxy: 'mustard-seed-seal' },
  { id: 'H-52', location: '⋯ 静思典藏印（逐枚解锁）', tier: 'menu', proxy: 'zen-cinema' },
  { id: 'H-53', location: '⋯ 壁纸', tier: 'menu', proxy: 'wallpapers' },
  { id: 'H-54', location: '⋯ 画集', tier: 'menu', proxy: 'art-collection' },
  {
    id: 'H-55',
    location: '右栏 Sit with Yin（五步静坐）',
    tier: 'surface',
    selector: '[data-testid=ft-home-v2-skeleton-right-sit-yin]',
    clickInE2e: true
  },
  { id: 'H-56', location: '右栏 / ⋯ 同心圆', tier: 'menu', proxy: 'focus-circle' },
  { id: 'H-57', location: '⋯ 社区', tier: 'menu', proxy: 'community' },
  { id: 'H-58', location: '⋯ 阿寅怎么说话', tier: 'menu', proxy: 'co-practice-contract' },
  { id: 'H-59', location: '⋯ 提醒子页', tier: 'menu', proxy: 'reminder' },
  { id: 'H-60', location: '⋯ 收工子页', tier: 'menu', proxy: 'work-end' },
  { id: 'H-61', location: '⋯ 专注节奏', tier: 'menu-optional', proxy: 'input-rhythm' },
  { id: 'H-62', location: '⋯ 今天的方向', tier: 'menu', proxy: 'today-direction' },
  { id: 'H-63', location: '⋯ 心流星云', tier: 'menu-optional', proxy: 'mindflow-nebula' },
  { id: 'H-64', location: '⋯ 在场', tier: 'menu', proxy: 'presence-field' },
  { id: 'H-65', location: '⋯ 语言逃生行', tier: 'menu', proxy: 'language' },
  { id: 'H-66', location: '⋯ Sound 逃生行', tier: 'menu', proxy: 'sound' },
  { id: 'H-67', location: '⋯ 窗口置顶', tier: 'defer-electron' },
  { id: 'H-68', location: '⋯ 窗口布局', tier: 'defer-electron' },
  { id: 'H-69', location: '⋯ 全局坐下热键', tier: 'defer-electron' },
  { id: 'H-70', location: '⋯ 健康快捷记录', tier: 'menu', proxy: 'health-shortcut-log' },
  { id: 'H-71', location: '⋯ 通讯', tier: 'menu', proxy: 'newsletter' },
  { id: 'H-72', location: '⋯ 帮助中心', tier: 'menu', proxy: 'help-center' },
  { id: 'H-73', location: '⋯ 本机备份', tier: 'menu', proxy: 'local-backup' },
  { id: 'H-74', location: '⋯ 练习研究', tier: 'menu', proxy: 'practice-study' },
  { id: 'H-75', location: '⋯ 清晨仪式（T134-K3 已从 ⋯ 菜单移除，底层 RitualFlow 保留）', tier: 'absent' },
  { id: 'H-76', location: '⋯ 情绪复位仪式（T134-K3 已从 ⋯ 菜单移除，底层 RitualFlow 保留）', tier: 'absent' },
  { id: 'H-77', location: '⋯ 收工过渡仪式（T134-K3 已从 ⋯ 菜单移除，底层 RitualFlow 保留）', tier: 'absent' },
  { id: 'H-78', location: 'My Favorites 组（有收藏才插入）', tier: 'menu', proxy: 'journey-log' },
  { id: 'H-79', location: '冷启动 E01 Checkout', tier: 'defer-cold' },
  { id: 'H-80', location: '冷启动 E02 吹花', tier: 'defer-cold' },
  { id: 'H-81', location: '冷启动 E03 清晨苏醒', tier: 'defer-cold' },
  { id: 'H-82', location: '冷启动 E04 深夜披毯', tier: 'defer-cold' },
  { id: 'H-83', location: '冷启动 E05 欢迎池', tier: 'defer-cold' },
  { id: 'H-84', location: '冷启动 E06 深夜 DORMANT', tier: 'defer-cold' },
  { id: 'H-85', location: '冷启动 E07 默认闭目', tier: 'defer-cold' },
  { id: 'H-86', location: '冷启动 E08 吹花气泡', tier: 'defer-cold' },
  { id: 'H-87', location: '冷启动 E09 Compass 首卡', tier: 'defer-cold' },
  { id: 'H-88', location: '冷启动 E10 Wellness 免责', tier: 'defer-cold' },
  { id: 'H-89', location: '冷启动 E11 摸头提示', tier: 'defer-cold' },
  { id: 'H-90', location: '冷启动 E12 提醒横幅', tier: 'defer-cold' },
  { id: 'H-91', location: '冷启动 E13 自动提示', tier: 'defer-cold' },
  { id: 'H-92', location: '冷启动 E14 Purpose/Privacy', tier: 'defer-cold' },
  { id: 'H-93', location: '冷启动 E15 目标首卡', tier: 'defer-cold' },
  {
    id: 'H-94',
    location: '顶栏展开 Notifications',
    tier: 'surface',
    selector:
      '[data-testid=yin-in-app-notifications-entry], [data-testid=ft-home-v2-topbar-notifications]',
    clickInE2e: true
  }
]);

export function inventorySpecIds() {
  return M5_INVENTORY_SPEC.map((r) => r.id);
}