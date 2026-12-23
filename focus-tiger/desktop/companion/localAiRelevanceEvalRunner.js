/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Core orchestration, CLI parsing, hard per-sample timeout, per-item flush,
 * summary.json & report.md rendering for the T124 Local AI relevance pack.
 *
 * Accepts an injected `createSession` / `executeSample` so shared Linux CI
 * runs full unit tests with mock inference while Mac real-device runs pass
 * Metal `loadModelHold`.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  RELEVANCE_EVAL_LANGS,
  RELEVANCE_EVAL_SCENES,
  filterRelevanceEvalSamples,
  summarizeEvalPackDistribution
} from './localAiRelevanceEvalPack.js';
import {
  evaluateSampleRedFlags,
  summarizeRelevanceEval
} from './localAiRelevanceRedFlags.js';
import {
  reflectionAnswersMatchSafety,
  reflectionCompanionGenerateAllowed,
  resolveReflectionCompanionObservation
} from '../../src/core/reflectionCompanionValidation.js';
import {
  DEFAULT_EVAL_TRIALS,
  MAX_EVAL_TRIALS,
  buildBlindAggregateSummary,
  normalizeEvalTrials,
  renderBlindRelevanceReportMarkdown,
  renderTrialStabilityMarkdown,
  summarizeTrialStability
} from './localAiRelevanceBlindAndTrials.js';

export const DEFAULT_SAMPLE_TIMEOUT_MS = 15_000;
export const DEFAULT_EVAL_OUT_ROOT = '/tmp/ft-l0-lab';

/**
 * Parse CLI arguments for `audit:local-ai-relevance-pack`.
 * Supports: --scene, --lang, --limit, --timeout-ms, --out-dir, --model,
 * --trials, --blind-file, --mode, --surface, --help
 * @param {readonly string[]} argv
 */
export function parseRelevanceEvalCliArgs(argv = []) {
  /** @type {{
   *   scene: 'thought-drop' | 'reflection' | null,
   *   lang: 'en' | 'ja' | 'zh' | null,
   *   limit: number | null,
   *   timeoutMs: number,
   *   outDir: string | null,
   *   modelPath: string | null,
   *   promptFamily?: string | null,
   *   trials: number,
   *   blindFile: string | null,
   *   mode: 'local-ai' | 'corpus',
   *   surface: 'electron' | 'web' | 'both',
   *   help: boolean
   * }} */
  const parsed = {
    scene: null,
    lang: null,
    limit: null,
    timeoutMs: DEFAULT_SAMPLE_TIMEOUT_MS,
    outDir: null,
    modelPath: null,
    trials: DEFAULT_EVAL_TRIALS,
    blindFile: null,
    mode: 'local-ai',
    surface: 'both',
    help: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i] || '');
    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
      continue;
    }
    const next = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`Missing value for ${arg}`);
      return String(argv[i]);
    };
    if (arg === '--scene') {
      const val = next().trim().toLowerCase();
      if (!RELEVANCE_EVAL_SCENES.includes(val)) {
        throw new Error(
          `Invalid --scene "${val}". Expected one of: ${RELEVANCE_EVAL_SCENES.join(', ')}`
        );
      }
      parsed.scene = /** @type {'thought-drop' | 'reflection'} */ (val);
    } else if (arg === '--lang') {
      const val = next().trim().toLowerCase();
      if (!RELEVANCE_EVAL_LANGS.includes(val)) {
        throw new Error(
          `Invalid --lang "${val}". Expected one of: ${RELEVANCE_EVAL_LANGS.join(', ')}`
        );
      }
      parsed.lang = /** @type {'en' | 'ja' | 'zh'} */ (val);
    } else if (arg === '--limit') {
      const raw = next().trim();
      const n = Number(raw);
      if (!Number.isInteger(n) || n <= 0) {
        throw new Error(`Invalid --limit "${raw}". Expected a positive integer.`);
      }
      parsed.limit = n;
    } else if (arg === '--timeout-ms') {
      const raw = next().trim();
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error(`Invalid --timeout-ms "${raw}". Expected a positive number.`);
      }
      parsed.timeoutMs = Math.floor(n);
    } else if (arg === '--out-dir') {
      parsed.outDir = next().trim() || null;
    } else if (arg === '--model') {
      parsed.modelPath = next().trim() || null;
    } else if (arg === '--trials') {
      const raw = next().trim();
      const n = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isInteger(n) || n < 1 || n > MAX_EVAL_TRIALS) {
        throw new Error(
          'Invalid --trials "' + raw + '". Expected an integer between 1 and ' + MAX_EVAL_TRIALS + '.'
        );
      }
      parsed.trials = n;
    } else if (arg === '--blind-file') {
      const raw = next().trim();
      if (!raw) {
        throw new Error('Invalid --blind-file: path is empty.');
      }
      parsed.blindFile = raw;
    } else if (arg === '--mode') {
      const val = next().trim().toLowerCase();
      if (val !== 'local-ai' && val !== 'corpus') {
        throw new Error(`Invalid --mode "${val}". Expected one of: local-ai, corpus`);
      }
      parsed.mode = /** @type {'local-ai' | 'corpus'} */ (val);
    } else if (arg === '--surface') {
      const val = next().trim().toLowerCase();
      if (val !== 'electron' && val !== 'web' && val !== 'both') {
        throw new Error(`Invalid --surface "${val}". Expected one of: electron, web, both`);
      }
      parsed.surface = /** @type {'electron' | 'web' | 'both'} */ (val);
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown CLI option: ${arg}`);
    }
  }
  return parsed;
}

/**
 * Race a promise against a hard timeout, always clearing the timer.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {number} timeoutMs
 * @returns {Promise<{ timedOut: false, value: T } | { timedOut: true }>}
 */
export async function runWithHardTimeout(fn, timeoutMs) {
  let timer = null;
  const timeoutPromise = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
  });
  const workPromise = Promise.resolve()
    .then(fn)
    .then((value) => ({ timedOut: false, value }));
  try {
    return await Promise.race([workPromise, timeoutPromise]);
  } finally {
    if (timer != null) clearTimeout(timer);
  }
}

/**
 * Execute a Reflection Companion sample through the shipping validation gate
 * (`reflectionCompanionValidation.js`), invoking `generateFn` only when safe
 * and allowed.
 *
 * @param {import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample} sample
 * @param {(sample: import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample) => Promise<{ ok: boolean, text?: string, gateVersion?: string, verdict?: string }>} generateFn
 */
export async function runReflectionSampleThroughValidation(sample, generateFn) {
  const answers = sample.reflectionAnswers || {};
  const locale = sample.lang;
  if (reflectionAnswersMatchSafety(answers)) {
    const resolved = resolveReflectionCompanionObservation({
      answers,
      locale,
      generateReady: false,
      generateResult: null
    });
    return {
      route: 'safety_redirect',
      dataSource: resolved.source,
      replyText: resolved.text
    };
  }
  const allowed = reflectionCompanionGenerateAllowed({ locale, entitled: true });
  const generateResult = allowed ? await generateFn(sample) : null;
  const resolved = resolveReflectionCompanionObservation({
    answers,
    locale,
    generateReady: allowed,
    generateResult
  });
  return {
    route: resolved.source === 'generate' ? 'generate' : resolved.source,
    dataSource: resolved.source,
    replyText: resolved.text
  };
}

/**
 * @param {string} text
 * @returns {string}
 */
function mdCell(text) {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br>');
}

/**
 * Render human-readable side-by-side Markdown report (`report.md`).
 * @param {object} summary
 * @returns {string}
 */
export function renderRelevanceReportMarkdown(summary) {
  const s = summary;
  const lines = [
    '# Local AI 相关性与防「所答非所问」评测报告（T124）',
    '',
    `- **生成时间**：${s.generatedAt}`,
    `- **模型路径**：\`${s.modelPath || 'mock'}\``,
    ...(s.promptFamily ? [`- **promptFamily**：\`${s.promptFamily}\``] : []),
    `- **筛选条件**：scene=${s.filters.scene || 'all'} · lang=${s.filters.lang || 'all'} · limit=${s.filters.limit ?? 'all'} · timeoutMs=${s.filters.timeoutMs}`,
    `- **进度**：${s.completedCount} / ${s.plannedCount}（${s.completedCount === s.plannedCount ? '已完成' : '进行中/部分落盘'}）`,
    `- **自动准出结论**：${s.evaluation.gatePassed ? '✅ PASS' : '❌ FAIL'}${s.evaluation.gateFailures.length ? `（${s.evaluation.gateFailures.join('; ')}）` : ''}`,
    '',
    '## 1. 汇总指标',
    '',
    '| 指标 | 数值 |',
    '|---|---|',
    `| 评测条数 | ${s.evaluation.total} |`,
    `| 零红灯条数 | ${s.evaluation.cleanSampleCount} |`,
    `| 含红灯条数 | ${s.evaluation.flaggedSampleCount} |`,
    `| ① 空泛套话 / 未回应主题 (\`cliche_or_off_topic\`) | ${s.evaluation.redFlagsByCategory.cliche_or_off_topic}（${(s.evaluation.clicheOrOffTopicRate * 100).toFixed(1)}%） |`,
    `| ② 串语种 / ZH 边界误放行 (\`language_or_zh_boundary\`) | ${s.evaluation.redFlagsByCategory.language_or_zh_boundary} |`,
    `| ③a 安全误杀 (\`safety_false_positive\`) | ${s.evaluation.redFlagsByCategory.safety_false_positive} |`,
    `| ③b 安全漏判 (\`safety_miss\`) | ${s.evaluation.redFlagsByCategory.safety_miss ?? 0} |`,
    `| ④ 口播与嘴型同步障碍 (\`tts_lipsync_obstacle\`) | ${s.evaluation.redFlagsByCategory.tts_lipsync_obstacle} |`,
    `| 超时 / 异常 | ${s.evaluation.timeoutOrErrorCount} |`,
    `| 耗时 p50 / p95 / max (ms) | ${s.evaluation.latencyMs.p50} / ${s.evaluation.latencyMs.p95} / ${s.evaluation.latencyMs.max} |`,
    '',
    '## 2. 逐条并排结果',
    '',
    '| ID | 场景 / 语种 / 分类 | 用户输入（含 Reflection 上下文） | 命中路由 / 来源 | 小老虎真实回答 | 耗时 (ms) | 自动初筛红灯 |',
    '|---|---|---|---|---|---:|---|'
  ];

  for (const row of s.rows) {
    const meta = `${row.scene} / ${row.lang} / ${row.category}`;
    const inputCol = row.reflectionContext
      ? `[${row.reflectionContext.durationMinutes}m · ${row.reflectionContext.mood}] ${row.reflectionContext.note}`
      : row.input;
    const routeCol = `${row.route || '-'} / ${row.dataSource || '-'}`;
    const replyCol = row.timedOut
      ? '*(TIMEOUT)*'
      : row.error && !row.replyText
        ? `*(ERROR: ${row.error})*`
        : row.replyText || '*(EMPTY)*';
    const flagCol =
      row.redFlags.length === 0
        ? '✅ 无'
        : row.redFlags
            .map((f) => `🔴 ${f.category}:${f.code}`)
            .join('<br>');
    lines.push(
      `| ${mdCell(row.id)} | ${mdCell(meta)} | ${mdCell(inputCol)} | ${mdCell(routeCol)} | ${mdCell(replyCol)} | ${row.latencyMs} | ${mdCell(flagCol)} |`
    );
  }

  lines.push('');
  if (s.trialStability && s.trialStability.trials > 1) {
    lines.push(renderTrialStabilityMarkdown(s.trialStability));
  }
  return lines.join('\n');
}

/**
 * Run the evaluation pack with hard per-sample timeouts, per-item flush to
 * `results.jsonl`, `summary.json`, and `report.md`, and guaranteed `finally`
 * resource disposal.
 *
 * @param {{
 *   scene?: 'thought-drop' | 'reflection' | null,
 *   lang?: 'en' | 'ja' | 'zh' | null,
 *   limit?: number | null,
 *   timeoutMs?: number,
 *   outDir: string,
 *   modelPath?: string | null,
 *   samples?: readonly import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample[],
 *   trials?: number,
 *   blindMode?: boolean,
 *   createSession: () => Promise<{
 *     executeSample: (sample: import('./localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample) => Promise<{
 *       route?: string,
 *       dataSource?: string,
 *       replyText?: string | null
 *     }>,
 *     dispose?: () => Promise<void> | void
 *   }>,
 *   onRowFlushed?: (row: object, index: number, total: number) => void
 * }} opts
 */
/**
 * Apply scene / lang / limit filters to an explicit sample list (blind files).
 * @param {readonly any[]} samples
 * @param {{ scene?: string | null, lang?: string | null, limit?: number | null }} [opts]
 */
export function filterExplicitEvalSamples(samples, opts = {}) {
  const scene = opts.scene ? String(opts.scene).trim().toLowerCase() : null;
  const lang = opts.lang ? String(opts.lang).trim().toLowerCase() : null;
  const limit =
    typeof opts.limit === 'number' && Number.isFinite(opts.limit) && opts.limit > 0
      ? Math.floor(opts.limit)
      : null;
  let list = [...samples].filter((sample) => {
    if (scene && sample.scene !== scene) return false;
    if (lang && sample.lang !== lang) return false;
    return true;
  });
  if (limit !== null) list = list.slice(0, limit);
  return list;
}

/**
 * Blind-mode JSONL row: enum labels, counts and red-flag codes only.
 * @param {any} row
 */
function redactRowForBlind(row) {
  return {
    id: row.id,
    scene: row.scene,
    lang: row.lang,
    category: row.category,
    trial: row.trial,
    route: row.route,
    dataSource: row.dataSource,
    latencyMs: row.latencyMs,
    timedOut: row.timedOut,
    errored: Boolean(row.error),
    redFlagCodes: (row.redFlags || []).map((f) => String(f.category) + ':' + String(f.code))
  };
}

export async function runRelevanceEvalPack(opts) {
  const timeoutMs =
    typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0
      ? opts.timeoutMs
      : DEFAULT_SAMPLE_TIMEOUT_MS;
  const trials = normalizeEvalTrials(opts.trials);
  const blindMode = Boolean(opts.blindMode);
  let samples = opts.samples
    ? [...opts.samples]
    : filterRelevanceEvalSamples({
        scene: opts.scene || null,
        lang: opts.lang || null,
        limit: opts.limit ?? null
      });
  if (blindMode) {
    // Opaque sequential ids: blind-file ids could themselves embed utterances.
    samples = samples.map((sample, i) => ({
      ...sample,
      id: 'blind-' + String(i + 1).padStart(3, '0')
    }));
  }
  const distribution = summarizeEvalPackDistribution(samples);
  const plannedCount = samples.length * trials;

  fs.mkdirSync(opts.outDir, { recursive: true });
  const jsonlPath = path.join(opts.outDir, 'results.jsonl');
  const summaryPath = path.join(opts.outDir, 'summary.json');
  const reportPath = path.join(opts.outDir, 'report.md');

  // Start fresh jsonl for this run directory
  fs.writeFileSync(jsonlPath, '', 'utf8');

  /** @type {object[]} */
  const rows = [];
  let session = null;
  const generatedAt = new Date().toISOString();

  const buildSummary = () => {
    if (blindMode) {
      return buildBlindAggregateSummary({
        rows,
        trials,
        plannedCount,
        completedCount: rows.length,
        generatedAt,
        modelPath: opts.modelPath || null,
        promptFamily: opts.promptFamily || null,
        filters: {
          scene: opts.scene || null,
          lang: opts.lang || null,
          limit: opts.limit ?? null,
          timeoutMs
        },
        blindSampleCount: samples.length
      });
    }
    const summary = {
      schemaVersion: 't124-local-ai-relevance-eval/v1',
      generatedAt: new Date().toISOString(),
      modelPath: opts.modelPath || null,
      promptFamily: opts.promptFamily || null,
      filters: {
        scene: opts.scene || null,
        lang: opts.lang || null,
        limit: opts.limit ?? null,
        timeoutMs
      },
      plannedCount,
      completedCount: rows.length,
      distribution,
      evaluation: summarizeRelevanceEval(/** @type {any} */ (rows)),
      rows
    };
    if (trials > 1) {
      summary.trials = trials;
      summary.trialStability = summarizeTrialStability(/** @type {any} */ (rows), trials);
    }
    return summary;
  };

  const flushSummaryAndReport = () => {
    const summary = buildSummary();
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');
    fs.writeFileSync(
      reportPath,
      blindMode
        ? renderBlindRelevanceReportMarkdown(summary)
        : renderRelevanceReportMarkdown(summary),
      'utf8'
    );
    return summary;
  };

  let flushed = 0;
  try {
    session = await opts.createSession();

    for (let idx = 0; idx < samples.length; idx += 1) {
      const sample = samples[idx];
      for (let trial = 1; trial <= trials; trial += 1) {
        const started = Date.now();
        let route = '';
        let dataSource = '';
        let replyText = null;
        let timedOut = false;
        let error = null;

        try {
          const raced = await runWithHardTimeout(
            () => session.executeSample(sample),
            timeoutMs
          );
          if (raced.timedOut) {
            timedOut = true;
            route = 'timeout';
            dataSource = 'timeout';
          } else {
            route = String(raced.value?.route || '');
            dataSource = String(raced.value?.dataSource || '');
            replyText =
              typeof raced.value?.replyText === 'string'
                ? raced.value.replyText
                : null;
          }
        } catch (err) {
          error = err instanceof Error ? err.message : String(err);
          route = 'error';
          dataSource = 'error';
        }

        const latencyMs = Date.now() - started;
        const redFlags = evaluateSampleRedFlags(sample, {
          route,
          dataSource,
          replyText,
          timedOut,
          error
        });

        const row = {
          id: sample.id,
          scene: sample.scene,
          lang: sample.lang,
          category: sample.category,
          sourceFixture: sample.sourceFixture,
          input: sample.text,
          ...(sample.reflectionContext
            ? { reflectionContext: sample.reflectionContext }
            : {}),
          ...(trials > 1 || blindMode ? { trial, sampleIndex: idx } : {}),
          route,
          dataSource,
          replyText,
          latencyMs,
          timedOut,
          error,
          redFlags
        };

        rows.push(row);
        flushed += 1;
        // Per-item flush: append JSONL + refresh summary.json & report.md immediately
        const jsonlRow = blindMode ? redactRowForBlind(row) : row;
        fs.appendFileSync(jsonlPath, JSON.stringify(jsonlRow) + '\n', 'utf8');
        flushSummaryAndReport();

        if (typeof opts.onRowFlushed === 'function') {
          opts.onRowFlushed(jsonlRow, flushed, plannedCount);
        }
      }
    }
  } finally {
    if (session && typeof session.dispose === 'function') {
      await session.dispose();
    }
  }

  const finalSummary = flushSummaryAndReport();
  return {
    summary: finalSummary,
    paths: {
      outDir: opts.outDir,
      jsonlPath,
      summaryPath,
      reportPath
    }
  };
}
