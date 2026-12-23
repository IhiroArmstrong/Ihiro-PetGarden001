#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Mac real-device one-click Local AI relevance evaluation script (T124 Step 1).
 *
 * Usage:
 *   npm run audit:local-ai-relevance-pack -- --scene thought-drop --lang en --limit 10
 *   cd focus-tiger/desktop && npm run companion:local-ai-relevance-pack -- --lang ja
 *
 * Outputs (flushed per item):
 *   <outDir>/results.jsonl
 *   <outDir>/summary.json
 *   <outDir>/report.md
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModelHold } from '../companion/l1Hold.js';
import { resolvePromptFamilyForModelPath } from '../companion/l2PromptAdapter.js';
import {
  L0_MODEL_FILENAME,
  L0_MODEL_PROFILES
} from '../companion/l0Config.js';
import {
  buildReflectionCompanionPrompt,
  L2_MAX_TOKENS
} from '../companion/l2Persona.js';
import {
  isLeakedModelArtifactOrCoT,
  sanitizeCompanionL2Reply,
  stripCompanionControlArtifacts
} from '../companion/l2Sanitize.js';
import {
  chooseGeneratePathId,
  guardedGenerate,
  isCoveredUserLocale
} from '../companion/outputGateBridge.js';
import {
  DEFAULT_EVAL_OUT_ROOT,
  parseRelevanceEvalCliArgs,
  runReflectionSampleThroughValidation,
  runRelevanceEvalPack,
  filterExplicitEvalSamples
} from '../companion/localAiRelevanceEvalRunner.js';
import { loadBlindRelevanceEvalFile } from '../companion/localAiRelevanceBlindAndTrials.js';
import {
  CORPUS_EVAL_SURFACES,
  renderCorpusModeReportMarkdown,
  runCorpusModeEval
} from '../companion/localAiRelevanceCorpusEval.js';
import { setLocale } from '../../src/locales/i18n.js';
import {
  errorMessage,
  processChitchatSend,
  resolveChitchatModelPath
} from './l0-chitchat-probe-shared.js';

function printUsage() {
  process.stdout.write(
    [
      'Usage: audit-local-ai-relevance-pack.js [options]',
      '  --scene <thought-drop|reflection>  Filter by scene',
      '  --lang <en|ja|zh>                  Filter by locale',
      '  --limit <N>                        Cap sample count',
      '  --timeout-ms <ms>                  Per-sample hard timeout (default 15000)',
      '  --out-dir <dir>                    Output directory for summary.json & report.md',
      '  --trials <N>                       Reruns per sample (default 1) and report pass^k stability',
      '  --blind-file <path>                Out-of-repo blind JSON (~ supported); hard error if missing/invalid, never falls back to dev pack; outputs aggregates only',
      '  --mode <local-ai|corpus>           corpus = Local AI OFF / free-mode corpus & routing path (no model needed)',
      '  --surface <electron|web|both>      corpus mode surface (default both)',
      '  --model <path>                     Override GGUF model path',
      '  --help                             Show this help'
    ].join('\n') + '\n'
  );
}

/**
 * Create a live Metal inference session backed by `loadModelHold`.
 * @param {string} modelPath
 */
export const RELEVANCE_EVAL_MODEL_DIR = path.join(
  os.homedir(),
  'Library/Application Support/Focus Tiger/companion-l0'
);

/**
 * Default GGUF lookup for the eval pack: explicit `--model` always wins; otherwise the
 * existing chitchat resolver (env / active-profile default). When that default
 * Gemma GGUF is absent, fall back to another configured profile file that is
 * actually present in the same directory (e.g. Qwen3-1.7B-Q4_K_M.gguf).
 *
 * @param {string | null | undefined} explicitModelPath
 * @param {{ modelDir?: string, exists?: (p: string) => boolean, resolveDefault?: () => string | null }} [deps]
 * @returns {string | null}
 */
export function resolveRelevanceEvalModelPath(explicitModelPath, deps = {}) {
  if (explicitModelPath) return explicitModelPath;
  const resolveDefault = deps.resolveDefault || resolveChitchatModelPath;
  const primary = resolveDefault();
  if (primary) return primary;
  const exists = deps.exists || ((p) => fs.existsSync(p));
  const modelDir = deps.modelDir || RELEVANCE_EVAL_MODEL_DIR;
  const order = [
    L0_MODEL_FILENAME,
    ...Object.values(L0_MODEL_PROFILES).map((profile) => profile.filename)
  ];
  for (const filename of order) {
    const candidate = path.join(modelDir, filename);
    if (exists(candidate)) return candidate;
  }
  return null;
}

async function createMetalEvalSession(modelPath, promptFamily = resolvePromptFamilyForModelPath(modelPath)) {
  const hold = await loadModelHold({
    modelPath,
    promptFamily,
    onProgress: (msg) =>
      process.stderr.write(`[local-ai-relevance-pack] ${msg}\n`)
  });

  return {
    /**
     * @param {import('../companion/localAiRelevanceEvalPack.js').LocalAiRelevanceEvalSample} sample
     */
    async executeSample(sample) {
      setLocale(sample.lang);

      if (sample.scene === 'reflection') {
        return runReflectionSampleThroughValidation(sample, async (s) => {
          if (!isCoveredUserLocale(s.lang)) {
            return { ok: false, verdict: 'uncovered_locale' };
          }
          const prompt = buildReflectionCompanionPrompt({
            answers: s.reflectionAnswers || {},
            locale: s.lang,
            promptFamily
          });
          const raw = await hold.generate(prompt, { maxTokens: L2_MAX_TOKENS });
          const preCleanedRaw = isLeakedModelArtifactOrCoT(raw)
            ? ''
            : stripCompanionControlArtifacts(raw);
          const pathId = chooseGeneratePathId({
            isReflectionCompanion: true,
            observeWing: false,
            attempt: 0
          });
          const gated = await guardedGenerate(pathId, {
            locale: s.lang,
            previousText: '',
            generate: () => preCleanedRaw
          });
          if (gated.verdict !== 'pass') {
            return {
              ok: false,
              text: gated.text,
              gateVersion: gated.gateVersion,
              verdict: gated.verdict
            };
          }
          const sanitized = sanitizeCompanionL2Reply(gated.text, {
            priorReplies: [],
            userText: s.text,
            locale: s.lang,
            isReflectionCompanion: true
          });
          if (!sanitized) {
            return { ok: false, verdict: 'empty_or_banned' };
          }
          return {
            ok: true,
            text: sanitized,
            gateVersion: gated.gateVersion,
            verdict: gated.verdict
          };
        });
      }

      // Thought Drop scene: respect language-open matrix (en/ja open, zh closed)
      if (!isCoveredUserLocale(sample.lang)) {
        const outcome = await processChitchatSend(sample.text, sample.lang, {
          hold: null
        });
        if (outcome.dataSource === 'generate' || outcome.needsGenerate) {
          const gated = await guardedGenerate(
            chooseGeneratePathId({
              isReflectionCompanion: false,
              observeWing: false,
              attempt: 0
            }),
            { locale: sample.lang, generate: async () => 'unused' }
          );
          return {
            route: 'language_not_yet_open',
            dataSource: 'output_gate',
            replyText: gated.text
          };
        }
        return {
          route: outcome.route,
          dataSource: outcome.dataSource,
          replyText: outcome.replyText
        };
      }

      const outcome = await processChitchatSend(sample.text, sample.lang, {
        hold,
        promptFamily
      });
      return {
        route: outcome.route,
        dataSource: outcome.dataSource,
        replyText: outcome.replyText
      };
    },

    async dispose() {
      if (hold && typeof hold.dispose === 'function') {
        await hold.dispose();
      }
    }
  };
}

async function main() {
  const args = parseRelevanceEvalCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  // Blind file is resolved before anything else: any problem exits non-zero
  // and never falls back to the in-repo development pack.
  let blindSamples = null;
  if (args.blindFile) {
    const loaded = loadBlindRelevanceEvalFile(args.blindFile);
    blindSamples = filterExplicitEvalSamples(loaded.samples, {
      scene: args.scene,
      lang: args.lang,
      limit: args.limit
    });
    if (blindSamples.length === 0) {
      throw new Error('Blind file has no samples matching the --scene/--lang filters (refusing to fall back to the development pack).');
    }
  }

  if (args.mode === 'corpus') {
    if (blindSamples) {
      throw new Error('--mode corpus does not support --blind-file (corpus mode evaluates the in-repo development pack).');
    }
    const surfaces =
      args.surface === 'both' ? [...CORPUS_EVAL_SURFACES] : [args.surface];
    const summaries = surfaces.map((surface) =>
      runCorpusModeEval({
        surface,
        scene: args.scene,
        lang: args.lang,
        limit: args.limit
      })
    );
    const outDir =
      args.outDir ||
      path.join(DEFAULT_EVAL_OUT_ROOT, `relevance-eval-corpus-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });
    const summaryPath = path.join(outDir, 'summary.json');
    const reportPath = path.join(outDir, 'report.md');
    const jsonlPath = path.join(outDir, 'results.jsonl');
    fs.writeFileSync(
      summaryPath,
      `${JSON.stringify({ mode: 'corpus', localAi: 'off', surfaces: summaries.map(({ rows, ...rest }) => rest) }, null, 2)}\n`
    );
    fs.writeFileSync(
      jsonlPath,
      summaries.flatMap((s) => s.rows.map((row) => JSON.stringify(row))).join('\n') + '\n'
    );
    fs.writeFileSync(reportPath, renderCorpusModeReportMarkdown(summaries));
    process.stdout.write(
      `${JSON.stringify(
        {
          mode: 'corpus',
          summaryPath,
          reportPath,
          jsonlPath,
          surfaces: summaries.map((s) => ({
            surface: s.surface,
            pass: s.pass,
            total: s.total,
            failuresByType: s.failuresByType
          }))
        },
        null,
        2
      )}\n`
    );
    if (summaries.some((s) => s.fail > 0)) process.exitCode = 1;
    return;
  }

  const modelPath = resolveRelevanceEvalModelPath(args.modelPath);
  if (!modelPath) {
    process.stderr.write(
      '[local-ai-relevance-pack] Missing GGUF model. Set FT_CHITCHAT_GGUF or pass --model <path>.\n'
    );
    process.exit(2);
  }

  const outDir =
    args.outDir ||
    path.join(DEFAULT_EVAL_OUT_ROOT, `relevance-eval-${Date.now()}`);

  const promptFamily = resolvePromptFamilyForModelPath(modelPath);

  process.stderr.write(
    `[local-ai-relevance-pack] model=${modelPath} promptFamily=${promptFamily} scene=${args.scene || 'all'} lang=${args.lang || 'all'} limit=${args.limit ?? 'all'} trials=${args.trials} blind=${blindSamples ? 'yes' : 'no'} timeoutMs=${args.timeoutMs} outDir=${outDir}\n`
  );

  const { summary, paths } = await runRelevanceEvalPack({
    scene: args.scene,
    lang: args.lang,
    limit: args.limit,
    timeoutMs: args.timeoutMs,
    outDir,
    modelPath,
    promptFamily,
    trials: args.trials,
    ...(blindSamples ? { samples: blindSamples, blindMode: true } : {}),
    createSession: () => createMetalEvalSession(modelPath, promptFamily),
    onRowFlushed: (row, index, total) => {
      const r = /** @type {any} */ (row);
      const codes = blindSamples
        ? r.redFlagCodes
        : r.redFlags.map((f) => f.code);
      const flagSummary = codes.length === 0 ? 'ok' : codes.join(',');
      process.stderr.write(
        `[local-ai-relevance-pack] (${index}/${total}) ${r.id} route=${r.route} source=${r.dataSource} ${r.latencyMs}ms flags=${flagSummary}\n`
      );
    }
  });

  process.stdout.write(
    `${JSON.stringify(
      {
        summaryPath: paths.summaryPath,
        reportPath: paths.reportPath,
        jsonlPath: paths.jsonlPath,
        completedCount: summary.completedCount,
        plannedCount: summary.plannedCount,
        gatePassed: blindSamples ? null : summary.evaluation.gatePassed,
        ...(blindSamples
          ? { blindMode: true, trials: summary.trials, aggregate: summary.aggregate }
          : {
              redFlagsByCategory: summary.evaluation.redFlagsByCategory,
              ...(summary.trialStability
                ? {
                    trials: summary.trials,
                    passAtAllTrialsRate: summary.trialStability.passAtAllTrialsRate,
                    passPowK: summary.trialStability.passPowK
                  }
                : {})
            })
      },
      null,
      2
    )}\n`
  );
}

const isMain =
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '');
if (isMain) {
  main().catch((err) => {
    process.stderr.write(`${errorMessage(err)}\n`);
    process.exit(1);
  });
}
