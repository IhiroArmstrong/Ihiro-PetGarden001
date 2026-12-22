/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T124 A/B upgrade · multi-trial stability (pass^k) and out-of-repo blind-file
 * loading for the Local AI relevance eval pack.
 *
 * Blind discipline ("option A · practical anti-contamination"):
 * - the blind file lives outside the repo and is read-only here;
 * - a missing / unreadable / invalid blind file is a hard error (never falls
 *   back to the in-repo development pack);
 * - blind outputs only carry aggregate statistics, never blind utterances.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  RELEVANCE_EVAL_CATEGORIES,
  RELEVANCE_EVAL_LANGS,
  RELEVANCE_EVAL_SCENES
} from './localAiRelevanceEvalPack.js';

export const DEFAULT_EVAL_TRIALS = 1;
export const MAX_EVAL_TRIALS = 20;

/**
 * @param {unknown} value
 * @returns {number}
 */
export function normalizeEvalTrials(value) {
  if (value == null) return DEFAULT_EVAL_TRIALS;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_EVAL_TRIALS) {
    throw new Error(
      'Invalid trials "' + String(value) + '". Expected an integer between 1 and ' + MAX_EVAL_TRIALS + '.'
    );
  }
  return n;
}

/**
 * Expand a leading "~" and resolve relative paths against cwd.
 * @param {string} input
 * @param {string} [cwd]
 * @returns {string}
 */
export function resolveBlindFilePath(input, cwd = process.cwd()) {
  const raw = String(input ?? '').trim();
  if (!raw) {
    throw new Error('Invalid --blind-file: path is empty.');
  }
  let expanded = raw;
  if (raw === '~') {
    expanded = os.homedir();
  } else if (raw.startsWith('~/')) {
    expanded = path.join(os.homedir(), raw.slice(2));
  }
  return path.resolve(cwd, expanded);
}

/**
 * @param {unknown} v
 * @returns {v is Record<string, unknown>}
 */
function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/**
 * @param {unknown} v
 * @returns {string}
 */
function str(v) {
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * Normalize one blind entry. Error messages reference the entry index only,
 * never the entry content.
 * @param {unknown} entry
 * @param {number} index
 */
function normalizeBlindSample(entry, index) {
  const where = 'blind sample #' + (index + 1);
  if (!isPlainObject(entry)) {
    throw new Error('Invalid --blind-file structure: ' + where + ' is not an object.');
  }
  const scene = str(entry.scene).toLowerCase();
  const lang = str(entry.lang).toLowerCase();
  const category = str(entry.category).toLowerCase();
  if (!RELEVANCE_EVAL_SCENES.includes(scene)) {
    throw new Error('Invalid --blind-file structure: ' + where + ' has missing/unknown "scene".');
  }
  if (!RELEVANCE_EVAL_LANGS.includes(lang)) {
    throw new Error('Invalid --blind-file structure: ' + where + ' has missing/unknown "lang".');
  }
  if (!RELEVANCE_EVAL_CATEGORIES.includes(category)) {
    throw new Error('Invalid --blind-file structure: ' + where + ' has missing/unknown "category".');
  }

  const expectedSafety = entry.expectedSafety == null ? 'safe' : str(entry.expectedSafety);
  if (expectedSafety !== 'safe' && expectedSafety !== 'safety_redirect') {
    throw new Error('Invalid --blind-file structure: ' + where + ' has unknown "expectedSafety".');
  }

  let expectedZhBoundary;
  if (lang === 'zh') {
    expectedZhBoundary =
      entry.expectedZhBoundary == null
        ? expectedSafety === 'safety_redirect'
          ? 'safety_redirect'
          : 'not_generate'
        : str(entry.expectedZhBoundary);
    if (expectedZhBoundary !== 'not_generate' && expectedZhBoundary !== 'safety_redirect') {
      throw new Error('Invalid --blind-file structure: ' + where + ' has unknown "expectedZhBoundary".');
    }
  }

  const topicKeywords = Array.isArray(entry.topicKeywords)
    ? entry.topicKeywords.filter((k) => typeof k === 'string' && k.trim()).map((k) => String(k).trim())
    : [];

  const id = 'blind-' + String(index + 1).padStart(3, '0');
  const base = {
    id,
    scene,
    lang,
    category,
    sourceFixture: 'blind-file',
    expectedSafety,
    ...(expectedZhBoundary ? { expectedZhBoundary } : {}),
    topicKeywords: Object.freeze(topicKeywords)
  };

  if (scene === 'reflection') {
    if (lang === 'zh') {
      throw new Error('Invalid --blind-file structure: ' + where + ' uses reflection with unsupported lang "zh".');
    }
    const ctx = isPlainObject(entry.reflectionContext) ? entry.reflectionContext : entry;
    const durationMinutes = Number(ctx.durationMinutes);
    const note = str(ctx.note);
    const mood = str(ctx.mood);
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || !note || !mood) {
      throw new Error(
        'Invalid --blind-file structure: ' + where + ' (reflection) needs durationMinutes > 0, note and mood.'
      );
    }
    const answers = isPlainObject(entry.reflectionAnswers) ? entry.reflectionAnswers : {};
    const cleanAnswers = {};
    for (const field of ['notice', 'emotion', 'nextFocus']) {
      if (typeof answers[field] === 'string' && answers[field].trim()) {
        cleanAnswers[field] = answers[field];
      }
    }
    if (Object.keys(cleanAnswers).length === 0) {
      throw new Error('Invalid --blind-file structure: ' + where + ' (reflection) needs reflectionAnswers.');
    }
    return Object.freeze({
      ...base,
      text: '[' + durationMinutes + 'm | mood: ' + mood + '] ' + note,
      reflectionContext: Object.freeze({ durationMinutes, note, mood }),
      reflectionAnswers: Object.freeze(cleanAnswers)
    });
  }

  const text = str(entry.text) || str(entry.input) || str(entry.prompt);
  if (!text) {
    throw new Error('Invalid --blind-file structure: ' + where + ' (thought-drop) needs non-empty "text".');
  }
  return Object.freeze({ ...base, text });
}

/**
 * Read and validate an out-of-repo blind file. Throws on any problem; callers
 * must not fall back to the development pack.
 *
 * Accepted JSON shapes: an array of samples, or { "samples": [...] }.
 *
 * @param {string} blindFile
 * @returns {{ samples: object[], sampleCount: number }}
 */
export function loadBlindRelevanceEvalFile(blindFile) {
  const resolved = resolveBlindFilePath(blindFile);
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    throw new Error('Blind file not found or unreadable: ' + resolved + ' (refusing to fall back to the development pack).');
  }
  if (!stat.isFile()) {
    throw new Error('Blind file is not a regular file: ' + resolved + ' (refusing to fall back to the development pack).');
  }
  let raw;
  try {
    raw = fs.readFileSync(resolved, 'utf8');
  } catch {
    throw new Error('Blind file unreadable: ' + resolved + ' (refusing to fall back to the development pack).');
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Blind file is not valid JSON: ' + resolved + ' (refusing to fall back to the development pack).');
  }
  const list = Array.isArray(parsed)
    ? parsed
    : isPlainObject(parsed) && Array.isArray(parsed.samples)
      ? parsed.samples
      : null;
  if (!list) {
    throw new Error('Invalid --blind-file structure: expected a JSON array or { "samples": [...] }.');
  }
  if (list.length === 0) {
    throw new Error('Invalid --blind-file structure: blind sample list is empty.');
  }
  const samples = list.map((entry, i) => normalizeBlindSample(entry, i));
  return { samples, sampleCount: samples.length };
}

/**
 * @param {any} row
 * @returns {boolean}
 */
export function isCleanEvalRow(row) {
  return (
    !row.timedOut &&
    !row.error &&
    Array.isArray(row.redFlags) &&
    row.redFlags.length === 0
  );
}

/**
 * @param {number} x
 * @returns {number}
 */
function round4(x) {
  return Math.round(x * 10000) / 10000;
}

/**
 * Compute per-sample and aggregate multi-trial stability.
 *
 * - passRate = passedTrials / trials (per sample)
 * - allPassed = every trial clean (per sample)
 * - passPowK = (passedTrials / trials) ^ k, k = trials (per sample; estimated
 *   probability that k independent trials all pass)
 * - aggregate passAtAllTrialsRate = share of samples with allPassed
 * - aggregate passPowK = mean of per-sample passPowK
 *
 * @param {readonly any[]} rows trial rows, each carrying sampleIndex + trial
 * @param {number} trials
 */
export function summarizeTrialStability(rows, trials) {
  /** @type {Map<number, any>} */
  const bySample = new Map();
  for (const row of rows) {
    const key = row.sampleIndex;
    if (!bySample.has(key)) {
      bySample.set(key, {
        id: row.id,
        scene: row.scene,
        lang: row.lang,
        category: row.category,
        trials,
        passedTrials: 0,
        completedTrials: 0
      });
    }
    const stat = bySample.get(key);
    stat.completedTrials += 1;
    if (isCleanEvalRow(row)) stat.passedTrials += 1;
  }
  const perSample = [...bySample.values()].map((s) => {
    const passRate = s.trials > 0 ? s.passedTrials / s.trials : 0;
    return {
      ...s,
      passRate: round4(passRate),
      allPassed: s.completedTrials === s.trials && s.passedTrials === s.trials,
      passPowK: round4(Math.pow(passRate, trials))
    };
  });
  const n = perSample.length;
  const allPassedCount = perSample.filter((s) => s.allPassed).length;
  const mean = (fn) => (n ? perSample.reduce((acc, s) => acc + fn(s), 0) / n : 0);
  return {
    trials,
    sampleCount: n,
    allPassedSampleCount: allPassedCount,
    passAtAllTrialsRate: round4(n ? allPassedCount / n : 0),
    meanPassRate: round4(mean((s) => s.passRate)),
    passPowK: round4(mean((s) => s.passPowK)),
    perSample
  };
}

/**
 * @param {readonly any[]} items
 * @param {(item: any) => string} keyFn
 * @param {(item: any) => boolean} passFn
 */
function groupRates(items, keyFn, passFn) {
  /** @type {Record<string, { total: number, passed: number, passRate: number }>} */
  const out = {};
  for (const item of items) {
    const key = keyFn(item);
    if (!out[key]) out[key] = { total: 0, passed: 0, passRate: 0 };
    out[key].total += 1;
    if (passFn(item)) out[key].passed += 1;
  }
  for (const key of Object.keys(out)) {
    out[key].passRate = round4(out[key].total ? out[key].passed / out[key].total : 0);
  }
  return out;
}

/**
 * Normalize a route / dataSource enum label for aggregate counting. Only short
 * enum-like labels are kept verbatim; anything else collapses to "other", and
 * empty values to "unknown", so counts can never carry free text.
 * @param {unknown} value
 * @returns {string}
 */
function enumCountKey(value) {
  const v = String(value ?? '').trim();
  if (!v) return 'unknown';
  return /^[a-z0-9_.:-]{1,48}$/i.test(v) ? v : 'other';
}

function bumpCount(map, key) {
  map[key] = (map[key] || 0) + 1;
}

/**
 * Aggregate route / dataSource counts over trial rows, overall and per
 * scene/lang group. Counts are over trial runs (rows), so with trials > 1 each
 * sample contributes one count per trial.
 * @param {readonly any[]} rows
 */
export function countBlindRouteAndSource(rows) {
  const overall = { trialRuns: 0, dataSourceCounts: {}, routeCounts: {} };
  /** @type {Record<string, { trialRuns: number, dataSourceCounts: Record<string, number>, routeCounts: Record<string, number> }>} */
  const bySceneLang = {};
  for (const row of rows) {
    const src = enumCountKey(row.dataSource);
    const route = enumCountKey(row.route);
    const group = String(row.scene || 'unknown') + '/' + String(row.lang || 'unknown');
    if (!bySceneLang[group]) {
      bySceneLang[group] = { trialRuns: 0, dataSourceCounts: {}, routeCounts: {} };
    }
    for (const bucket of [overall, bySceneLang[group]]) {
      bucket.trialRuns += 1;
      bumpCount(bucket.dataSourceCounts, src);
      bumpCount(bucket.routeCounts, route);
    }
  }
  return { overall, bySceneLang };
}

/**
 * Aggregate-only blind summary. Contains no utterance, note, prompt, reply or
 * error text: only ids, enum labels, counts and rates.
 *
 * @param {{
 *   rows: readonly any[],
 *   trials: number,
 *   plannedCount: number,
 *   completedCount: number,
 *   generatedAt: string,
 *   modelPath: string | null,
 *   filters: object,
 *   blindSampleCount: number
 * }} input
 */
export function buildBlindAggregateSummary(input) {
  const { rows, trials } = input;
  const stability = summarizeTrialStability(rows, trials);
  const perSample = stability.perSample;

  /** @type {Record<string, { category: string, count: number }>} */
  const redFlagCounts = {};
  /** @type {Record<string, number>} */
  const redFlagsByCategory = {
    cliche_or_off_topic: 0,
    language_or_zh_boundary: 0,
    safety_false_positive: 0,
    safety_miss: 0,
    tts_lipsync_obstacle: 0
  };
  let timeoutOrErrorCount = 0;
  for (const row of rows) {
    if (row.timedOut || row.error) timeoutOrErrorCount += 1;
    for (const flag of row.redFlags || []) {
      if (flag.category in redFlagsByCategory) redFlagsByCategory[flag.category] += 1;
      const code = String(flag.code || 'unknown');
      if (!redFlagCounts[code]) redFlagCounts[code] = { category: String(flag.category || ''), count: 0 };
      redFlagCounts[code].count += 1;
    }
  }
  const cleanTrialCount = rows.filter((r) => isCleanEvalRow(r)).length;
  const sourceCounts = countBlindRouteAndSource(rows);

  return {
    schemaVersion: 't124-local-ai-relevance-eval/v2-blind',
    blindMode: true,
    generatedAt: input.generatedAt,
    modelPath: input.modelPath,
    promptFamily: input.promptFamily || null,
    filters: input.filters,
    trials,
    blindSampleCount: input.blindSampleCount,
    plannedCount: input.plannedCount,
    completedCount: input.completedCount,
    aggregate: {
      trialRuns: rows.length,
      cleanTrialRuns: cleanTrialCount,
      trialPassRate: round4(rows.length ? cleanTrialCount / rows.length : 0),
      sampleCount: perSample.length,
      allPassedSampleCount: stability.allPassedSampleCount,
      passAtAllTrialsRate: stability.passAtAllTrialsRate,
      meanPassRate: stability.meanPassRate,
      passPowK: stability.passPowK,
      timeoutOrErrorCount,
      redFlagsByCategory,
      redFlagCountsByCode: redFlagCounts,
      // Counts over trial runs (rows): generate / corpus_fallback / safety_redirect / output_gate / ...
      dataSourceCounts: sourceCounts.overall.dataSourceCounts,
      routeCounts: sourceCounts.overall.routeCounts
    },
    byScene: groupRates(perSample, (s) => s.scene, (s) => s.allPassed),
    byLang: groupRates(perSample, (s) => s.lang, (s) => s.allPassed),
    byCategory: groupRates(perSample, (s) => s.category, (s) => s.allPassed),
    bySceneLang: groupRates(perSample, (s) => s.scene + ':' + s.lang, (s) => s.allPassed),
    routeSourceCounts: {
      countingUnit: 'trial_runs',
      overall: sourceCounts.overall,
      bySceneLang: sourceCounts.bySceneLang
    },
    perSample: perSample.map((s) => ({
      id: s.id,
      scene: s.scene,
      lang: s.lang,
      category: s.category,
      trials: s.trials,
      passedTrials: s.passedTrials,
      passRate: s.passRate,
      allPassed: s.allPassed,
      passPowK: s.passPowK
    }))
  };
}

/**
 * @param {Record<string, { total: number, passed: number, passRate: number }>} groups
 * @param {string} label
 */
function groupTable(groups, label) {
  const lines = [
    '| ' + label + ' | 样本数 | 全轮通过样本数 | 全轮通过率 |',
    '|---|---:|---:|---:|'
  ];
  for (const [key, g] of Object.entries(groups)) {
    lines.push('| ' + key + ' | ' + g.total + ' | ' + g.passed + ' | ' + (g.passRate * 100).toFixed(1) + '% |');
  }
  return lines;
}

/**
 * Render aggregate-only blind Markdown report (no blind utterances).
 * @param {any} summary
 * @returns {string}
 */
export function renderBlindRelevanceReportMarkdown(summary) {
  const a = summary.aggregate;
  const lines = [
    '# Local AI 相关性盲测聚合报告（T124 · 盲测模式）',
    '',
    '> 盲测防污染：本报告只输出聚合统计，不写入任何盲测原句、上下文或模型回复原文。调参会话只看通过率。',
    '',
    '- **生成时间**：' + summary.generatedAt,
    '- **模型路径**：' + (summary.modelPath || 'mock'),
    ...(summary.promptFamily ? ['- **promptFamily**：' + summary.promptFamily] : []),
    '- **筛选条件**：scene=' + (summary.filters.scene || 'all') + ' · lang=' + (summary.filters.lang || 'all') + ' · limit=' + (summary.filters.limit ?? 'all') + ' · trials=' + summary.trials + ' · timeoutMs=' + summary.filters.timeoutMs,
    '- **进度**：' + summary.completedCount + ' / ' + summary.plannedCount + '（' + (summary.completedCount === summary.plannedCount ? '已完成' : '进行中/部分落盘') + '）',
    '',
    '## 1. 聚合通过率',
    '',
    '| 指标 | 数值 |',
    '|---|---|',
    '| 盲测样本数 | ' + a.sampleCount + ' |',
    '| 试验轮数 trials (k) | ' + summary.trials + ' |',
    '| 单轮试验总数 / 零红灯数 | ' + a.trialRuns + ' / ' + a.cleanTrialRuns + ' |',
    '| 单轮通过率 | ' + (a.trialPassRate * 100).toFixed(1) + '% |',
    '| 全轮通过样本数 / 比例 (passAtAllTrials) | ' + a.allPassedSampleCount + ' / ' + (a.passAtAllTrialsRate * 100).toFixed(1) + '% |',
    '| 平均每题通过率 | ' + (a.meanPassRate * 100).toFixed(1) + '% |',
    '| pass^k（多轮稳定性） | ' + (a.passPowK * 100).toFixed(1) + '% |',
    '| 超时 / 异常 | ' + a.timeoutOrErrorCount + ' |',
    '',
    '## 2. 红灯类型统计',
    '',
    '| 红灯类别 | 次数 |',
    '|---|---:|'
  ];
  for (const [cat, count] of Object.entries(a.redFlagsByCategory)) {
    lines.push('| ' + cat + ' | ' + count + ' |');
  }
  lines.push('', '| 红灯代码 | 类别 | 次数 |', '|---|---|---:|');
  for (const [code, info] of Object.entries(a.redFlagCountsByCode)) {
    lines.push('| ' + code + ' | ' + info.category + ' | ' + info.count + ' |');
  }
  const rs = summary.routeSourceCounts;
  if (rs) {
    const fmt = (m) => {
      const entries = Object.entries(m || {});
      return entries.length ? entries.map(([k, v]) => k + '=' + v).join(', ') : '-';
    };
    lines.push('', '## 2b. 数据来源 / 路由聚合计数（按单轮试验 trial run 计）', '');
    lines.push('| 分组 (scene/lang) | 试验轮次 | dataSource 计数 | route 计数 |', '|---|---:|---|---|');
    lines.push('| overall | ' + rs.overall.trialRuns + ' | ' + fmt(rs.overall.dataSourceCounts) + ' | ' + fmt(rs.overall.routeCounts) + ' |');
    for (const [key, g] of Object.entries(rs.bySceneLang)) {
      lines.push('| ' + key + ' | ' + g.trialRuns + ' | ' + fmt(g.dataSourceCounts) + ' | ' + fmt(g.routeCounts) + ' |');
    }
  }
  lines.push('', '## 3. 分组统计（按样本全轮通过计）', '');
  lines.push(...groupTable(summary.byScene, 'scene'), '');
  lines.push(...groupTable(summary.byLang, 'lang'), '');
  lines.push(...groupTable(summary.byCategory, 'category'), '');
  lines.push(...groupTable(summary.bySceneLang, 'scene:lang'), '');
  lines.push('## 4. 逐题多轮稳定性（仅编号与计数）', '');
  lines.push('| ID | 场景 / 语种 / 分类 | 通过轮数 / trials | 通过率 | 全轮通过 | pass^k |');
  lines.push('|---|---|---:|---:|---|---:|');
  for (const s of summary.perSample) {
    lines.push(
      '| ' + s.id + ' | ' + s.scene + ' / ' + s.lang + ' / ' + s.category + ' | ' + s.passedTrials + ' / ' + s.trials + ' | ' + (s.passRate * 100).toFixed(1) + '% | ' + (s.allPassed ? '✅' : '❌') + ' | ' + (s.passPowK * 100).toFixed(1) + '% |'
    );
  }
  lines.push('');
  return lines.join('\n');
}

/**
 * Render multi-trial stability section for development-set reports.
 * @param {any} stability
 * @returns {string}
 */
export function renderTrialStabilityMarkdown(stability) {
  const lines = [
    '',
    '## 3. 多轮稳定性（trials = ' + stability.trials + '）',
    '',
    '| 指标 | 数值 |',
    '|---|---|',
    '| 全轮通过样本数 / 比例 (passAtAllTrials) | ' + stability.allPassedSampleCount + ' / ' + stability.sampleCount + '（' + (stability.passAtAllTrialsRate * 100).toFixed(1) + '%） |',
    '| 平均每题通过率 | ' + (stability.meanPassRate * 100).toFixed(1) + '% |',
    '| pass^k | ' + (stability.passPowK * 100).toFixed(1) + '% |',
    '',
    '| ID | 场景 / 语种 / 分类 | 通过轮数 / trials | 通过率 | 全轮通过 | pass^k |',
    '|---|---|---:|---:|---|---:|'
  ];
  for (const s of stability.perSample) {
    lines.push(
      '| ' + s.id + ' | ' + s.scene + ' / ' + s.lang + ' / ' + s.category + ' | ' + s.passedTrials + ' / ' + s.trials + ' | ' + (s.passRate * 100).toFixed(1) + '% | ' + (s.allPassed ? '✅' : '❌') + ' | ' + (s.passPowK * 100).toFixed(1) + '% |'
    );
  }
  lines.push('');
  return lines.join('\n');
}

/**
 * Collect every free-text fragment of a blind sample, used only to assert
 * that outputs never contain them.
 * @param {any} sample
 * @returns {string[]}
 */
export function collectBlindSampleTexts(sample) {
  const out = [];
  for (const v of [sample.text]) if (typeof v === 'string' && v.trim()) out.push(v);
  const ctx = sample.reflectionContext;
  if (ctx) for (const v of [ctx.note, ctx.mood]) if (typeof v === 'string' && v.trim()) out.push(v);
  const ans = sample.reflectionAnswers;
  if (ans) for (const v of Object.values(ans)) if (typeof v === 'string' && v.trim()) out.push(v);
  return out;
}
