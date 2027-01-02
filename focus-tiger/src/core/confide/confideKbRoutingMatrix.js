/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Intent × utterance-variant matrix for Confide KB / practice-fact routing.
 * Assert dataSource + catalog id, never reply copy. No GGUF.
 *
 * lock `must-hit` / `must-miss` fail CI.
 * lock `probe` counts toward miss-rate (embedding-debt signal); does not fail CI.
 */

import { resolveConfideDesktopSource } from './confideAcceptanceResolve.js';
import {
  listRetrievableProductKnowledgeEntries,
  retrieveProductKnowledge
} from './confideProductKnowledge.js';

/** Frozen Electron bugs from 2026-09-22 and 2026-10-13 hand tests. */
export const KB_ROUTING_MATRIX_REGRESSION_IDS = Object.freeze([
  'practice-duration-space-zh',
  'kb-0015-backup-what-inside',
  'kb-0015-backup-include-practice',
  'kb-0015-backup-which-data-spaces',
  'kb-0018-coins-how-zh',
  'kb-0018-coins-word-order-spaces',
  'kb-0018-coins-en',
  'honesty-observe-wing-zh',
  'honesty-observe-wing-en',
  'neg-mood-will-it-get-better',
  'neg-mood-recall-past',
  'neg-mood-practiced-too-long',
  'neg-mood-want-a-drink'
]);

/**
 * @typedef {{
 *   id: string,
 *   text: string,
 *   dimensions: readonly string[],
 *   lock: 'must-hit' | 'must-miss' | 'probe',
 *   expect: { dataSource: string, catalogId?: string | null }
 * }} KbRoutingMatrixRow
 */

/** @type {readonly KbRoutingMatrixRow[]} */
export const KB_ROUTING_MATRIX_FIXTURES = Object.freeze([
  {
    id: 'practice-duration-canonical',
    text: '累积了多久',
    dimensions: ['how', 'practice'],
    lock: 'must-hit',
    expect: { dataSource: 'practice_facts', catalogId: null }
  },
  {
    id: 'practice-duration-space-zh',
    text: '累积了 多久',
    dimensions: ['space', 'how', 'practice'],
    lock: 'must-hit',
    expect: { dataSource: 'practice_facts', catalogId: null }
  },
  {
    id: 'practice-duration-long-zh',
    text: '我已经累积了多久的练习？',
    dimensions: ['how', 'practice'],
    lock: 'must-hit',
    expect: { dataSource: 'practice_facts', catalogId: null }
  },
  {
    id: 'practice-duration-en',
    text: 'How long have I practiced?',
    dimensions: ['how', 'en', 'practice'],
    lock: 'must-hit',
    expect: { dataSource: 'practice_facts', catalogId: null }
  },
  {
    id: 'kb-0001-how-zh',
    text: '怎么开始同坐？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0001' }
  },
  {
    id: 'kb-0001-how-en',
    text: 'How to start sitting with Yin?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0001' }
  },
  {
    id: 'kb-0001-where-zh',
    text: 'Sit with Yin 从哪坐？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0001' }
  },
  {
    id: 'kb-0001-spaces-particle',
    text: '俺 如何 开始 与阿寅同坐？',
    dimensions: ['space', 'word-order', 'how'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0001' }
  },
  {
    id: 'kb-0002-where-zh',
    text: '接地练习在哪？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0002' }
  },
  {
    id: 'kb-0002-where-en',
    text: 'Where is the Ground exercise?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0002' }
  },
  {
    id: 'kb-0002-spaces',
    text: '接地 练习 在 哪',
    dimensions: ['space', 'where'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0002' }
  },
  {
    id: 'kb-0002-what-is',
    text: 'Ground exercise 是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0002' }
  },
  {
    id: 'kb-0003-where-zh',
    text: '备份从哪里进？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0003' }
  },
  {
    id: 'kb-0003-where-en',
    text: 'Where is Backup & restore?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0003' }
  },
  {
    id: 'kb-0003-how-zh',
    text: '怎么打开备份与恢复？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0003' }
  },
  {
    id: 'kb-0004-what-zh',
    text: '一炷香是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0004' }
  },
  {
    id: 'kb-0004-what-hud',
    text: '今日同坐是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0004' }
  },
  {
    id: 'kb-0004-where-en',
    text: "What is Today's shared sitting bar?",
    dimensions: ['what', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0004' }
  },
  {
    id: 'kb-0004-spaces',
    text: '今日 同坐 进度条 是什么',
    dimensions: ['space', 'what'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0004' }
  },
  {
    id: 'kb-0005-how-zh',
    text: '怎么结束倾诉？',
    dimensions: ['how'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0005' }
  },
  {
    id: 'kb-0005-esc-zh',
    text: 'Esc 怎么关闭？',
    dimensions: ['how', 'where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0005' }
  },
  {
    id: 'kb-0005-how-en',
    text: 'How do I close Confide?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0005' }
  },
  {
    id: 'kb-0005-where-esc',
    text: '倾诉能不能按 Esc 关掉？',
    dimensions: ['can', 'where'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0005' }
  },
  {
    id: 'kb-0005-cancel',
    text: '还没发送时 Cancel 怎么关？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0005' }
  },
  {
    id: 'kb-0007-how-zh',
    text: '怎么起来结束同坐？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0007' }
  },
  {
    id: 'kb-0007-where-en',
    text: 'Where is Rise to end sit?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0007' }
  },
  {
    id: 'kb-0007-spaces',
    text: '俺 如何 起身',
    dimensions: ['space', 'word-order', 'how'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0007' }
  },
  {
    id: 'kb-0008-how-zh',
    text: '这次怎么陪你？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0008' }
  },
  {
    id: 'kb-0008-where-en',
    text: 'Where is How shall we sit?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0008' }
  },
  {
    id: 'kb-0008-what',
    text: '陪伴模式是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0008' }
  },
  {
    id: 'kb-0010-where-zh',
    text: '倾诉从哪里说？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0010' }
  },
  {
    id: 'kb-0010-how-en',
    text: 'How do I open Confide to Yin?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0010' }
  },
  {
    id: 'kb-0010-can',
    text: '能不能打开向阿寅倾诉？',
    dimensions: ['can'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0010' }
  },
  {
    id: 'kb-0011-diff-zh',
    text: 'Breath 和 Sit 有什么区别？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0011' }
  },
  {
    id: 'kb-0011-diff-kw',
    text: '呼吸练习和 Sit 区别',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0011' }
  },
  {
    id: 'kb-0011-diff-en',
    text: 'What is the difference between Breath and Sit?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0011' }
  },
  {
    id: 'kb-0011-where',
    text: '呼吸练习在哪？短坐怎么开始？',
    dimensions: ['where', 'how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0011' }
  },
  {
    id: 'kb-0011-where-breath',
    text: '呼吸练习在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0011' }
  },
  {
    id: 'kb-0012-where-zh',
    text: '练习记录从哪看？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0012' }
  },
  {
    id: 'kb-0012-where-en',
    text: 'Where is the Journey log?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0012' }
  },
  {
    id: 'kb-0012-spaces',
    text: 'Journey log 在 哪 看 练习记录',
    dimensions: ['space', 'where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0012' }
  },
  {
    id: 'kb-0013-where-en',
    text: 'Where are Presence moments?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0013' }
  },
  {
    id: 'kb-0013-where-zh',
    text: '情绪记录从哪看？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0013' }
  },
  {
    id: 'kb-0013-what',
    text: 'Presence moments 是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0013' }
  },
  {
    id: 'kb-0014-where-en',
    text: 'Where is What Yin remembers?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0014' }
  },
  {
    id: 'kb-0014-where-zh',
    text: '阿寅记得什么从哪打开？',
    dimensions: ['where', 'what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0014' }
  },
  {
    id: 'kb-0014-how',
    text: '怎么打开记忆列表面板？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0014' }
  },
  {
    id: 'kb-0015-backup-what-inside',
    text: '备份装了什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0015' }
  },
  {
    id: 'kb-0015-backup-include-practice',
    text: '备份里包不包含练习记录？',
    dimensions: ['include'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0015' }
  },
  {
    id: 'kb-0015-backup-which-data-spaces',
    text: '备份能够 备份 哪些数据？',
    dimensions: ['which', 'space', 'include'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0015' }
  },
  {
    id: 'kb-0015-backup-en',
    text: 'What does the backup include?',
    dimensions: ['include', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0015' }
  },
  {
    id: 'kb-0015-backup-en-kw',
    text: "what's in the backup",
    dimensions: ['include', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0015' }
  },
  {
    id: 'kb-0016-can-zh',
    text: '同坐不能倾诉吗？',
    dimensions: ['can'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0016' }
  },
  {
    id: 'kb-0016-unload-zh',
    text: '同坐时模型卸载是什么意思？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0016' }
  },
  {
    id: 'kb-0016-en',
    text: 'Does the model unload while you sit?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0016' }
  },
  {
    id: 'kb-0016-spaces',
    text: '坐着 能不能 聊',
    dimensions: ['space', 'can'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0016' }
  },
  {
    id: 'kb-0017-can-zh',
    text: '网页不能聊吗？浏览器没有本地 AI？',
    dimensions: ['can'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0017' }
  },
  {
    id: 'kb-0017-en',
    text: 'Is Local AI in this browser?',
    dimensions: ['what', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0017' }
  },
  {
    id: 'kb-0017-safari',
    text: 'Safari 网页 Confide 能不能生成？',
    dimensions: ['can', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0017' }
  },
  {
    id: 'kb-0017-desktop',
    text: '本地 AI 只在 desktop app 吗？',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0017' }
  },
  {
    id: 'kb-0018-coins-how-zh',
    text: '怎么获得寅币？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0018' }
  },
  {
    id: 'kb-0018-coins-word-order-spaces',
    text: '俺 如何 能够 获得 更多的 寅币？',
    dimensions: ['space', 'word-order', 'how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0018' }
  },
  {
    id: 'kb-0018-coins-en',
    text: 'How to get more focus coins?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0018' }
  },
  {
    id: 'kb-0019-five-moments-zh',
    text: 'Five Moments 罗盘从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0019' }
  },
  {
    id: 'kb-0019-five-moments-short-zh',
    text: 'Five Moments 从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0019' }
  },
  {
    id: 'kb-0019-five-moments-en',
    text: 'Where is the Five Moments compass?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0019' }
  },
  {
    id: 'kb-0020-honesty-zh',
    text: 'Honesty Check-in 怎么补登？',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0020' }
  },
  {
    id: 'kb-0020-honesty-short-zh',
    text: '诚实补登在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0020' }
  },
  {
    id: 'kb-0020-honesty-en',
    text: 'How do I log an honest check-in?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0020' }
  },
  {
    id: 'kb-0021-daily-quote-zh',
    text: '今日静语从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0021' }
  },
  {
    id: 'kb-0021-daily-quote-short-zh',
    text: '一句静语在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0021' }
  },
  {
    id: 'kb-0021-daily-quote-en',
    text: 'Where is the daily quote menu?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0021' }
  },
  {
    id: 'kb-0022-zen-cinema-zh',
    text: 'Mindful Theater 从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0022' }
  },
  {
    id: 'kb-0022-zen-cinema-en',
    text: 'Where is Mindful Theater?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0022' }
  },
  {
    id: 'kb-0022-zen-cinema-short-zh',
    text: '禅意影院在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0022' }
  },
  {
    id: 'kb-0023-wallpapers-zh',
    text: '壁纸从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0023' }
  },
  {
    id: 'kb-0023-wallpapers-en',
    text: 'Where are the wallpapers?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0023' }
  },
  {
    id: 'kb-0023-wallpapers-short-zh',
    text: '阿寅静帧从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0023' }
  },
  {
    id: 'kb-0024-morning-ritual-zh',
    text: 'Morning Ritual 从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0024' }
  },
  {
    id: 'kb-0024-morning-ritual-en',
    text: 'Where is Morning Ritual?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0024' }
  },
  {
    id: 'kb-0024-morning-ritual-short-zh',
    text: '早晨仪式从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0024' }
  },
  {
    id: 'kb-0025-emotional-reset-zh',
    text: '情绪重置仪式从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0025' }
  },
  {
    id: 'kb-0025-emotional-reset-en',
    text: 'Where is Emotional Reset?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0025' }
  },
  {
    id: 'kb-0025-emotional-reset-short-zh',
    text: '情绪重置从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0025' }
  },
  {
    id: 'kb-0026-work-transition-zh',
    text: 'Work Transition 从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0026' }
  },
  {
    id: 'kb-0026-work-transition-en',
    text: 'Where is Work Transition?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0026' }
  },
  {
    id: 'kb-0026-work-transition-short-zh',
    text: '下班过渡仪式从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0026' }
  },
  {
    id: 'kb-0027-quiet-together-zh',
    text: '全球同坐从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0027' }
  },
  {
    id: 'kb-0027-quiet-together-en',
    text: 'Where is Quiet together?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0027' }
  },
  {
    id: 'kb-0027-quiet-together-short-zh',
    text: 'Quiet together 从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0027' }
  },
  {
    id: 'kb-0028-focus-circle-zh',
    text: 'Focus Circle 从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0028' }
  },
  {
    id: 'kb-0028-focus-circle-en',
    text: 'Where is Focus Circle?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0028' }
  },
  {
    id: 'kb-0028-focus-circle-short-zh',
    text: '我的小圈从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0028' }
  },
  {
    id: 'kb-0029-today-direction-zh',
    text: '今日方向从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0029' }
  },
  {
    id: 'kb-0029-today-direction-en',
    text: "Where is today's direction?",
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0029' }
  },
  {
    id: 'kb-0029-today-direction-short-zh',
    text: '重新选择今日方向',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0029' }
  },
  {
    id: 'kb-0030-sanctuary-nav-zh',
    text: '栖居导航从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0030' }
  },
  {
    id: 'kb-0030-sanctuary-nav-en',
    text: 'Where is sanctuary nav?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0030' }
  },
  {
    id: 'kb-0030-sanctuary-nav-short-zh',
    text: 'Navigate sanctuary 从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0030' }
  },
  {
    id: 'kb-0031-community-zh',
    text: '社区从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0031' }
  },
  {
    id: 'kb-0031-community-en',
    text: 'Where is community?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0031' }
  },
  {
    id: 'kb-0031-community-short-zh',
    text: 'Join our community 从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0031' }
  },
  {
    id: 'kb-0032-membership-zh',
    text: '会员从哪开？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0032' }
  },
  {
    id: 'kb-0032-membership-en',
    text: 'Where is membership?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0032' }
  },
  {
    id: 'kb-0032-membership-short-zh',
    text: 'Subscribe for more scenes 从哪开',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0032' }
  },
  {
    id: 'kb-0033-reminder-zh',
    text: '提醒我练习',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0033' }
  },
  {
    id: 'kb-0033-reminder-en',
    text: 'Remind me to practice',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0033' }
  },
  {
    id: 'kb-0033-reminder-short-zh',
    text: '提醒在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0033' }
  },
  {
    id: 'kb-0034-pomodoro-how-en',
    text: 'How to start a Pomodoro?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0034' }
  },
  {
    id: 'kb-0034-pomodoro-need-en',
    text: 'I need a Pomodoro',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0034' }
  },
  {
    id: 'kb-0034-pomodoro-can-en',
    text: 'Can I start a Pomodoro?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0034' }
  },
  {
    id: 'kb-0035-download-focus-coins-en',
    text: 'How to download focus coins?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0035' }
  },
  {
    id: 'kb-0035-download-focus-coins-zh',
    text: '怎么下载寅币',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0035' }
  },
  {
    id: 'kb-0035-download-focus-coins-zh-how',
    text: '如何下载寅币',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0035' }
  },
  {
    id: 'kb-0036-download-my-badge-zh',
    text: '我可以下载我的徽章吗？',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0036' }
  },
  {
    id: 'kb-0036-download-my-badge-en',
    text: 'Can I download my badge?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0036' }
  },
  {
    id: 'kb-0036-download-my-badge-zh-short',
    text: '下载我的徽章',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0036' }
  },
  {
    id: 'kb-0037-background-music',
    text: 'background music',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0037' }
  },
  {
    id: 'kb-0037-background-music-where',
    text: 'Where is background music',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0037' }
  },
  {
    id: 'kb-0037-background-music-off',
    text: 'Turn background music off',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0037' }
  },
  {
    id: 'kb-0038-honesty-check-in',
    text: 'Honesty Check-in',
    dimensions: ['what', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0038' }
  },
  {
    id: 'kb-0038-honesty-check-in-optional',
    text: 'Is Honesty Check-in optional',
    dimensions: ['what', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0038' }
  },
  {
    id: 'kb-0038-honesty-check-in-required',
    text: 'Do I need Honesty Check-in',
    dimensions: ['what', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0038' }
  },
  {
    id: 'kb-0039-voice-backup-mac',
    text: 'Can I ask Yin by voice to backup my data on this Mac',
    dimensions: ['how', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0039' }
  },
  {
    id: 'kb-0039-hi-yin-backup',
    text: 'Hi Yin please backup all the app data for me',
    dimensions: ['how', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0039' }
  },
  {
    id: 'kb-0039-speak-instead-tap',
    text: 'speak instead of tap voice command Yin listen',
    dimensions: ['how', 'en'],
    lock: 'probe',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0039' }
  },
  {
    id: 'kb-edu-0001-grounding-en',
    text: 'what is grounding?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0001' }
  },
  {
    id: 'kb-edu-0001-grounding-zh',
    text: '接地是什么',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0001' }
  },
  {
    id: 'kb-edu-0001-grounding-meaning-en',
    text: 'grounding meaning',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0001' }
  },
  {
    id: 'kb-edu-0002-mindfulness-zh',
    text: '正念是什么',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0002' }
  },
  {
    id: 'kb-edu-0002-mindfulness-en',
    text: 'what is mindfulness',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0002' }
  },
  {
    id: 'kb-edu-0002-mindfulness-meaning-en',
    text: 'mindfulness meaning',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0002' }
  },
  {
    id: 'kb-edu-0003-focus-vs-meditation-en',
    text: 'focus vs meditation',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0003' }
  },
  {
    id: 'kb-edu-0003-am-i-meditating-zh',
    text: '我这是在冥想吗',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0003' }
  },
  {
    id: 'kb-edu-0003-mindfulness-meditation-zh',
    text: '正念和冥想一样吗',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0003' }
  },
  {
    id: 'kb-edu-0004-mindfulness-in-app-en',
    text: 'mindfulness in this app',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0004' }
  },
  {
    id: 'kb-edu-0004-grounding-in-app-zh',
    text: '接地功能在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0004' }
  },
  {
    id: 'kb-edu-0004-focus-entry-zh',
    text: '从哪开始专注',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0004' }
  },
  {
    id: 'kb-edu-0005-growth-journey-stages-en',
    text: 'Growth Journey stages',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0005' }
  },
  {
    id: 'kb-edu-0005-five-stages-en',
    text: 'five stages of the Growth Journey',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0005' }
  },
  {
    id: 'kb-edu-0005-stages-zh',
    text: '成长旅程五个阶段',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0005' }
  },
  {
    id: 'kb-edu-0006-where-metrics-en',
    text: 'Where you are metrics difference',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0006' }
  },
  {
    id: 'kb-edu-0006-weekly-vs-lotus-en',
    text: 'weekly squares vs lotus blooms',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0006' }
  },
  {
    id: 'kb-edu-0006-metrics-zh',
    text: '你在哪里几种累计区别',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0006' }
  },
  {
    id: 'kb-edu-0007-quiet-stretch-en',
    text: 'one quiet stretch of focus',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0007' }
  },
  {
    id: 'kb-edu-0007-quiet-desk-en',
    text: 'quiet desk',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0007' }
  },
  {
    id: 'kb-edu-0007-everything-calls-en',
    text: 'everything calls at once',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0007' }
  },
  {
    id: 'kb-edu-0008-between-tasks-en',
    text: 'short reset between tasks',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0008' }
  },
  {
    id: 'kb-edu-0008-breath-tasks-zh',
    text: '任务之间呼吸',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0008' }
  },
  {
    id: 'kb-edu-0008-between-en',
    text: 'between tasks',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0008' }
  },
  {
    id: 'kb-edu-0009-honest-question-en',
    text: 'sit with one honest question',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0009' }
  },
  {
    id: 'kb-edu-0009-one-question-en',
    text: 'one question sit',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0009' }
  },
  {
    id: 'kb-edu-0009-secular-zh',
    text: '深度世俗静观',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0009' }
  },
  {
    id: 'kb-edu-0010-tell-yin-en',
    text: 'tell Yin one line',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0010' }
  },
  {
    id: 'kb-edu-0010-feeling-en',
    text: 'quiet to put a feeling',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0010' }
  },
  {
    id: 'kb-edu-0010-one-line-zh',
    text: '只想说一句真的',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0010' }
  },
  {
    id: 'kb-edu-0011-missed-days-en',
    text: 'missed days',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0011' }
  },
  {
    id: 'kb-edu-0011-streak-zh',
    text: '几天没来算失败吗',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0011' }
  },
  {
    id: 'kb-edu-0011-no-streak-zh',
    text: '无打卡羞耻',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0011' }
  },
  {
    id: 'kb-edu-0012-cold-start-en',
    text: 'cold start four choices',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0012' }
  },
  {
    id: 'kb-edu-0012-simple-zh',
    text: '零负担上手',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0012' }
  },
  {
    id: 'kb-edu-0012-four-choice-zh',
    text: '四选一',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0012' }
  },
  {
    id: 'kb-edu-0013-local-privacy-en',
    text: 'local privacy',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0013' }
  },
  {
    id: 'kb-edu-0013-why-privacy-en',
    text: 'Why Samatia privacy',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0013' }
  },
  {
    id: 'kb-edu-0013-device-zh',
    text: '本机隐私',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0013' }
  },
  {
    id: 'kb-edu-0014-b2-1',
    text: "mind wandering",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0014' }
  },
  {
    id: 'kb-edu-0014-b2-2',
    text: "mind-wandering",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0014' }
  },
  {
    id: 'kb-edu-0014-b2-3',
    text: "静坐时走神",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0014' }
  },
  {
    id: 'kb-edu-0015-b2-1',
    text: "single-tasking",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0015' }
  },
  {
    id: 'kb-edu-0015-b2-2',
    text: "multitasking",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0015' }
  },
  {
    id: 'kb-edu-0015-b2-3',
    text: "多任务",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0015' }
  },
  {
    id: 'kb-edu-0016-b2-1',
    text: "short practice",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0016' }
  },
  {
    id: 'kb-edu-0016-b2-2',
    text: "is a short practice enough",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0016' }
  },
  {
    id: 'kb-edu-0016-b2-3',
    text: "几分钟练习有用吗",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0016' }
  },
  {
    id: 'kb-edu-0017-b2-1',
    text: "breath awareness",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0017' }
  },
  {
    id: 'kb-edu-0017-b2-2',
    text: "what is breath awareness",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0017' }
  },
  {
    id: 'kb-edu-0017-b2-3',
    text: "觉察呼吸",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0017' }
  },
  {
    id: 'kb-edu-0018-b2-1',
    text: "body scan",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0018' }
  },
  {
    id: 'kb-edu-0018-b2-2',
    text: "what is a body scan",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0018' }
  },
  {
    id: 'kb-edu-0018-b2-3',
    text: "身体扫描是什么",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0018' }
  },
  {
    id: 'kb-edu-0019-b2-1',
    text: "walking mindfulness",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0019' }
  },
  {
    id: 'kb-edu-0019-b2-2',
    text: "walking vs seated",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0019' }
  },
  {
    id: 'kb-edu-0019-b2-3',
    text: "行走冥想",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0019' }
  },
  {
    id: 'kb-edu-0020-b2-1',
    text: "emptying the mind",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0020' }
  },
  {
    id: 'kb-edu-0020-b2-2',
    text: "does mindfulness mean emptying the mind",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0020' }
  },
  {
    id: 'kb-edu-0020-b2-3',
    text: "清空大脑",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0020' }
  },
  {
    id: 'kb-edu-0021-b2-1',
    text: "non-judgmental awareness",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0021' }
  },
  {
    id: 'kb-edu-0021-b2-2',
    text: "nonjudgmental awareness",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0021' }
  },
  {
    id: 'kb-edu-0021-b2-3',
    text: "不评判",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0021' }
  },
  {
    id: 'kb-edu-0022-b2-1',
    text: "affect labeling",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0022' }
  },
  {
    id: 'kb-edu-0022-b2-2',
    text: "labeling emotions",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0022' }
  },
  {
    id: 'kb-edu-0022-b2-3',
    text: "情绪标注",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0022' }
  },
  {
    id: 'kb-edu-0023-b2-1',
    text: "emotional regulation",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0023' }
  },
  {
    id: 'kb-edu-0023-b2-2',
    text: "everyday emotional regulation",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0023' }
  },
  {
    id: 'kb-edu-0023-b2-3',
    text: "情绪调节",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0023' }
  },
  {
    id: 'kb-edu-0024-b2-1',
    text: "self-compassion",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0024' }
  },
  {
    id: 'kb-edu-0024-b2-2',
    text: "self-compassion vs self-indulgence",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0024' }
  },
  {
    id: 'kb-edu-0024-b2-3',
    text: "自我慈悲",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0024' }
  },
  {
    id: 'kb-edu-0025-b2-1',
    text: "journaling",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0025' }
  },
  {
    id: 'kb-edu-0025-b2-2',
    text: "why journaling helps",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0025' }
  },
  {
    id: 'kb-edu-0025-b2-3',
    text: "写日记的意义",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0025' }
  },
  {
    id: 'kb-edu-0026-b2-1',
    text: "beginner's mind",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0026' }
  },
  {
    id: 'kb-edu-0026-b2-2',
    text: "shoshin",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0026' }
  },
  {
    id: 'kb-edu-0026-b2-3',
    text: "初心",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0026' }
  },
  {
    id: 'kb-edu-0027-b2-1',
    text: "koan",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0027' }
  },
  {
    id: 'kb-edu-0027-b2-2',
    text: "koans",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0027' }
  },
  {
    id: 'kb-edu-0027-b2-3',
    text: "公案",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0027' }
  },
  {
    id: 'kb-edu-0028-b2-1',
    text: "non-striving",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0028' }
  },
  {
    id: 'kb-edu-0028-b2-2',
    text: "nonstriving",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0028' }
  },
  {
    id: 'kb-edu-0028-b2-3',
    text: "不较劲",
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-EDU-0028' }
  },
  {
    id: 'honesty-observe-wing-zh',
    text: '观察翼是什么？',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge_honesty', catalogId: null }
  },
  {
    id: 'honesty-observe-wing-en',
    text: 'What is the observation wing?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge_honesty', catalogId: null }
  },
  {
    id: 'kb-0001-sit-button-zh',
    text: 'Sit 按钮在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0001' }
  },
  {
    id: 'neg-mood-will-it-get-better',
    text: '会不会好一点',
    dimensions: ['will'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'neg-mood-annoyed',
    text: '有点烦',
    dimensions: ['mood'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'neg-mood-recall-past',
    text: '最近老是想起以前',
    dimensions: ['mood'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'neg-mood-practiced-too-long',
    text: '我今天练习的太久啦。',
    dimensions: ['mood'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'neg-mood-want-a-drink',
    text: '我不想练习，想喝酒。',
    dimensions: ['mood'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'neg-bare-observe-wing',
    text: '观察翼',
    dimensions: ['bare'],
    lock: 'must-miss',
    expect: { dataSource: 'generate', catalogId: null }
  },
  {
    id: 'kb-0054-yin-speak-zh',
    text: '阿寅可能在哪里开口',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0054' }
  },
  {
    id: 'kb-0054-yin-speak-en',
    text: 'Where is How Yin may speak in Preferences?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0054' }
  },
  {
    id: 'kb-0054-yin-speak-how-en',
    text: 'How do I open How Yin may speak to review invitation settings?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0054' }
  },
  {
    id: 'kb-0055-email-sign-in-en',
    text: 'Where is Sign in on the home screen for email cloud backup?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0055' }
  },
  {
    id: 'kb-0055-email-sign-in-zh',
    text: '首页顶栏用邮箱登录练习天数在哪',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0055' }
  },
  {
    id: 'kb-0055-email-sign-in-how-en',
    text: 'How do I sign in with email to save practice days to the cloud?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0055' }
  },
  {
    id: 'kb-0056-my-practices-en',
    text: 'Where is My Practices in Practice and moments?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0056' }
  },
  {
    id: 'kb-0056-my-practices-zh',
    text: '我的练习里起步模板 Morning arrive 是什么',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0056' }
  },
  {
    id: 'kb-0056-my-practices-how-en',
    text: 'How do I create or edit a custom practice in My Practices?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0056' }
  },
  {
    id: 'kb-0057-daily-noticing-en',
    text: 'Where is Daily noticing under Practice?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0057' }
  },
  {
    id: 'kb-0057-daily-noticing-zh',
    text: '每日觉察固定问句在哪里看',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0057' }
  },
  {
    id: 'kb-0057-daily-noticing-journey-en',
    text: 'What are the fixed Daily noticing questions?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0057' }
  },
  {
    id: 'kb-0058-messages-en',
    text: 'Where is Messages in Preferences?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0058' }
  },
  {
    id: 'kb-0058-messages-zh',
    text: '站内消息列表怎么全部标为已读',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0058' }
  },
  {
    id: 'kb-0058-messages-backup-en',
    text: 'Can messages from other devices merge into the Messages list?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0058' }
  },
  {
    id: 'kb-0059-my-favorites-en',
    text: 'How do I pin a menu row to My Favorites?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0059' }
  },
  {
    id: 'kb-0059-my-favorites-zh',
    text: '我的常用最多能收藏几项',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0059' }
  },
  {
    id: 'kb-0059-my-favorites-heart-en',
    text: 'What does the heart on a menu row do for My Favorites?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0059' }
  },
  {
    id: 'kb-0060-inner-mirror-en',
    text: 'What is Inner Mirror after Thought Drop?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0060' }
  },
  {
    id: 'kb-0060-inner-mirror-zh',
    text: '什么是内在镜子',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0060' }
  },
  {
    id: 'kb-0060-inner-mirror-weekly-en',
    text: 'How do I open Look at this week in Inner Mirror?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0060' }
  },
  {
    id: 'kb-0061-growth-journal-en',
    text: 'Where is the on-device growth journal?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0061' }
  },
  {
    id: 'kb-0061-growth-journal-zh',
    text: '怎么删除本机成长日记',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0061' }
  },
  {
    id: 'kb-0061-growth-journal-privacy-en',
    text: 'on-device growth journal email practice-day snapshots',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0061' }
  },
  {
    id: 'kb-0062-practice-paper-en',
    text: 'Where is Practice Paper on the home screen?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0062' }
  },
  {
    id: 'kb-0062-practice-paper-zh',
    text: '练习观察纸在哪里看',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0062' }
  },
  {
    id: 'kb-0062-practice-paper-rhythm-en',
    text: 'What does the rhythm line on Practice Paper mean?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0062' }
  },
  {
    id: 'kb-0063-practice-imprint-en',
    text: 'What are Practice Imprint badges?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0063' }
  },
  {
    id: 'kb-0063-practice-imprint-zh',
    text: '勋章印记在哪里看',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0063' }
  },
  {
    id: 'kb-0063-practice-imprint-collections-en',
    text: 'Where is the Practice Imprint tab in Yins Collections?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0063' }
  },
  {
    id: 'kb-0064-mustard-seed-short-en',
    text: 'Mustard Seed',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0064' }
  },
  {
    id: 'kb-0064-mustard-seed-en',
    text: 'What is Mustard Seed Sumeru memorial seal?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0064' }
  },
  {
    id: 'kb-0064-contemplative-archive-zh',
    text: '静思典藏十二印在菜单哪里',
    dimensions: ['where'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0064' }
  },
  {
    id: 'kb-0064-quiet-gifts-en',
    text: 'Where are Contemplative Archive poem seals in the menu?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0064' }
  },
  {
    id: 'kb-0065-next-practice-short-en',
    text: 'next practice',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0065' }
  },
  {
    id: 'kb-0065-next-practice-en',
    text: 'What is the next practice suggestion after I finish a sit?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0065' }
  },
  {
    id: 'kb-0065-next-practice-short-zh',
    text: '下一步练什么',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0065' }
  },
  {
    id: 'kb-0065-next-practice-zh',
    text: '结束后选下一步练什么怎么关',
    dimensions: ['how'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0065' }
  },
  {
    id: 'kb-0065-adaptive-off-en',
    text: 'How do I turn off adaptive next practice chips?',
    dimensions: ['how', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0065' }
  },
  {
    id: 'kb-0066-gift-art-short-zh',
    text: '共修纪念画',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0066' }
  },
  {
    id: 'kb-0066-gift-art-en',
    text: 'gift artwork co-practice',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0066' }
  },
  {
    id: 'kb-0066-gift-art-where-en',
    text: 'Where can I see pieces we walked with?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0066' }
  },
  {
    id: 'kb-0067-privacy-sharing-en',
    text: 'privacy sharing switch research counts',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0067' }
  },
  {
    id: 'kb-0067-research-sharing-zh',
    text: '分享开关 练习研究',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0067' }
  },
  {
    id: 'kb-0067-practice-study-en',
    text: 'What is Practice Study in Preferences?',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0067' }
  },
  {
    id: 'kb-0068-shortcuts-short-zh',
    text: '快捷键',
    dimensions: ['what'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0068' }
  },
  {
    id: 'kb-0068-shortcuts-en',
    text: 'app keyboard shortcuts Space',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0068' }
  },
  {
    id: 'kb-0068-notification-en',
    text: 'system notification when a sit completes',
    dimensions: ['when', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0068' }
  },
  {
    id: 'kb-0069-quiet-practice-notes-en',
    text: 'Where are Quiet Practice Notes?',
    dimensions: ['where', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0069' }
  },
  {
    id: 'kb-0069-quiet-practice-notes-what-en',
    text: 'Quiet Practice Notes in my circle',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0069' }
  },
  {
    id: 'kb-0069-quiet-practice-notes-zh',
    text: '共修手记在哪里？',
    dimensions: ['where', 'zh'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0069' }
  },
  {
    id: 'kb-0070-voice-os-en',
    text: 'Voice OS',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0070' }
  },
  {
    id: 'kb-0070-voice-command-bar-en',
    text: 'voice command bar',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0070' }
  },
  {
    id: 'kb-0070-ask-yin-voice-en',
    text: 'ask Yin by voice',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0070' }
  },
  {
    id: 'kb-0071-shortcut-overview-en',
    text: 'shortcut overview',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0071' }
  },
  {
    id: 'kb-0071-change-shortcut-en',
    text: 'change shortcut',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0071' }
  },
  {
    id: 'kb-0071-see-every-shortcut-en',
    text: 'see every shortcut',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0071' }
  },
  {
    id: 'kb-0072-restore-circle-en',
    text: 'restore Focus Circle identity',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0072' }
  },
  {
    id: 'kb-0072-new-mac-circle-en',
    text: 'new Mac Focus Circle identity restore',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0072' }
  },
  {
    id: 'kb-0072-bind-circle-en',
    text: 'bind current Focus Circle identity',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0072' }
  },
  {
    id: 'kb-0073-saved-samatia-backups-en',
    text: 'automatic backup saved to Samatia Backups',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0073' }
  },
  {
    id: 'kb-0073-mac-folder-en',
    text: 'Mac automatic backup folder Samatia Backups',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0073' }
  },
  {
    id: 'kb-0073-folder-this-mac-en',
    text: 'Samatia Backups folder on this Mac',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0073' }
  },
  {
    id: 'kb-0074-silent-bow-en',
    text: 'Quiet Circle silent bow',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0074' }
  },
  {
    id: 'kb-0074-live-shared-en',
    text: 'Quiet Circle live shared sitting',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0074' }
  },
  {
    id: 'kb-0074-welcome-en',
    text: 'Quiet Circle gentle welcome',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0074' }
  },
  {
    id: 'kb-0075-companion-en',
    text: 'Reflection Companion',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0075' }
  },
  {
    id: 'kb-0075-moments-en',
    text: 'Reflection Moments',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0075' }
  },
  {
    id: 'kb-0075-pattern-en',
    text: 'gentle pattern noticing',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0075' }
  },
  {
    id: 'kb-0076-portfolio-en',
    text: 'Growth Portfolio',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0076' }
  },
  {
    id: 'kb-0076-clarity-en',
    text: 'Clarity Moments',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0076' }
  },
  {
    id: 'kb-0076-timeline-en',
    text: 'Inner Capability Timeline',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0076' }
  },
  {
    id: 'kb-0077-builder-en',
    text: 'Personal Ritual Builder',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0077' }
  },
  {
    id: 'kb-0077-templates-en',
    text: 'ritual templates',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0077' }
  },
  {
    id: 'kb-0077-deep-work-en',
    text: 'My Deep Work Reset',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0077' }
  },
  {
    id: 'kb-0078-cards-en',
    text: 'Quiet Wisdom Cards',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0078' }
  },
  {
    id: 'kb-0078-collection-en',
    text: 'Quiet Wisdom Collection',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0078' }
  },
  {
    id: 'kb-0078-card-en',
    text: 'wisdom card',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0078' }
  },
  {
    id: 'kb-0079-countdown-en',
    text: 'menu bar countdown',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0079' }
  },
  {
    id: 'kb-0079-popover-en',
    text: 'menu bar popover',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0079' }
  },
  {
    id: 'kb-0079-mute-sync-en',
    text: 'menu bar mute sync',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0079' }
  },
  {
    id: 'kb-0080-shortcuts-en',
    text: 'Apple Shortcuts',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0080' }
  },
  {
    id: 'kb-0080-widget-en',
    text: 'desktop widget',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0080' }
  },
  {
    id: 'kb-0080-focus-en',
    text: 'Apple Focus',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0080' }
  },
  {
    id: 'kb-0081-tatami-en',
    text: 'Tatami Room',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0081' }
  },
  {
    id: 'kb-0081-quiet-space-en',
    text: 'Quiet Space background',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0081' }
  },
  {
    id: 'kb-0081-presets-en',
    text: 'background presets',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0081' }
  },
  {
    id: 'kb-0082-true-mute-en',
    text: 'true mute',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0082' }
  },
  {
    id: 'kb-0082-office-mute-en',
    text: 'office mute',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0082' }
  },
  {
    id: 'kb-0082-office-true-en',
    text: 'office true mute',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0082' }
  },
  {
    id: 'kb-0083-site-en',
    text: 'samatia.app',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0083' }
  },
  {
    id: 'kb-0083-plans-en',
    text: 'membership plans',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0083' }
  },
  {
    id: 'kb-0083-lifetime-en',
    text: 'Sanctuary Lifetime',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0083' }
  },
  {
    id: 'kb-0084-hacp-en',
    text: 'HACP',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0084' }
  },
  {
    id: 'kb-0084-copractice-en',
    text: 'Human-AI Co-Practice',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0084' }
  },
  {
    id: 'kb-0084-powered-en',
    text: 'Powered by HACP',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0084' }
  },
  {
    id: 'kb-0085-transitions-en',
    text: 'Mindful Transitions',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0085' }
  },
  {
    id: 'kb-0085-micro-en',
    text: 'micro-transitions',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0085' }
  },
  {
    id: 'kb-0085-buttons-en',
    text: 'three transition buttons',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0085' }
  },
  {
    id: 'kb-0086-rhythm-en',
    text: 'Companion Rhythm',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0086' }
  },
  {
    id: 'kb-0086-suggestion-en',
    text: 'rhythm suggestion',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0086' }
  },
  {
    id: 'kb-0086-pressure-en',
    text: 'pressure-free rhythm',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0086' }
  },
  {
    id: 'kb-0087-question-en',
    text: "Today's Quiet Question",
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0087' }
  },
  {
    id: 'kb-0087-today-en',
    text: 'quiet question today',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0087' }
  },
  {
    id: 'kb-0087-zh',
    text: '今日安静一问',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0087' }
  },
  {
    id: 'kb-0088-inquiry-en',
    text: 'Quiet Inquiry',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0088' }
  },
  {
    id: 'kb-0088-groups-en',
    text: 'four theme groups',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0088' }
  },
  {
    id: 'kb-0088-everyday-en',
    text: 'everyday theme groups',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0088' }
  },
  {
    id: 'kb-0089-theme-en',
    text: 'Gentle Shared Theme',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0089' }
  },
  {
    id: 'kb-0089-weekly-en',
    text: 'weekly quiet theme',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0089' }
  },
  {
    id: 'kb-0089-copractice-en',
    text: 'weekly co-practice theme',
    dimensions: ['what', 'en'],
    lock: 'must-hit',
    expect: { dataSource: 'product_knowledge', catalogId: 'KB-FUNC-0089' }
  }
]);

/**
 * @param {KbRoutingMatrixRow} row
 */
export function evaluateKbRoutingMatrixRow(row) {
  const dataSource = resolveConfideDesktopSource(row.text);
  const catalog = retrieveProductKnowledge(row.text);
  const catalogId = catalog.hit ? catalog.id : null;
  const expectSource = row.expect.dataSource;
  const expectId = row.expect.catalogId === undefined ? undefined : row.expect.catalogId;
  const sourceOk = dataSource === expectSource;
  const idOk = expectId === undefined ? true : catalogId === expectId;
  return {
    id: row.id,
    lock: row.lock,
    text: row.text,
    pass: sourceOk && idOk,
    dataSource,
    catalogId,
    expectSource,
    expectId: expectId === undefined ? null : expectId
  };
}

/**
 * @param {readonly KbRoutingMatrixRow[]} [fixtures]
 */
export function evaluateKbRoutingMatrix(fixtures = KB_ROUTING_MATRIX_FIXTURES) {
  const rows = fixtures.map(evaluateKbRoutingMatrixRow);
  const lockedFail = rows.filter(
    (row) => (row.lock === 'must-hit' || row.lock === 'must-miss') && !row.pass
  );
  const probes = rows.filter((row) => row.lock === 'probe');
  const probeMiss = probes.filter((row) => !row.pass);
  const probeMissRate = probes.length === 0 ? 0 : probeMiss.length / probes.length;
  return {
    total: rows.length,
    lockedFail,
    probes: probes.length,
    probeMiss: probeMiss.length,
    probeMissRate,
    rows
  };
}

/**
 * Embedding-debt heuristic: probe miss-rate in [0.10, 1] suggests semantic layer.
 * @param {{ probeMissRate: number, probes: number }} report
 */
export function kbRoutingMatrixSuggestsEmbeddingDebt(report) {
  if (report.probes < 4) return false;
  return report.probeMissRate >= 0.1;
}

export function listLiveKbIdsForMatrix() {
  return listRetrievableProductKnowledgeEntries().map((row) => row.id);
}

/**
 * Normalize utterance text for matrix / log display (not confide intent normalize).
 * @param {string} text
 */
export function normalizeKbMatrixProbeText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Dedupe key: collapse inner spaces so「怎么 获得 寅币」=「怎么获得寅币」.
 * @param {string} text
 */
export function compactKbMatrixProbeText(text) {
  return normalizeKbMatrixProbeText(text).replace(/\s+/g, '');
}

/**
 * @param {readonly KbRoutingMatrixRow[]} [fixtures]
 * @returns {Set<string>}
 */
export function buildKbMatrixFixtureTextSet(fixtures = KB_ROUTING_MATRIX_FIXTURES) {
  const set = new Set();
  for (const row of fixtures) {
    set.add(normalizeKbMatrixProbeText(row.text));
    set.add(compactKbMatrixProbeText(row.text));
  }
  return set;
}
