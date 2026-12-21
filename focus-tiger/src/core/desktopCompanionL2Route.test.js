/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { confideClassify } from './confide/confideClassify.js';
import { CONFIDE_ROUTE } from './confide/confideRoutes.js';
import { shouldAnswerWithPracticeFacts } from './confide/confidePracticeFacts.js';
import {
  companionGenerateEnabled,
  shouldUseDesktopCompanionGenerate
} from './desktopCompanionL2Route.js';
import {
  buildCompanionL2Prompt,
  buildReflectionCompanionPrompt,
  historyForGeneratePrompt
} from '../../desktop/companion/l2Persona.js';
import { sanitizeCompanionL2Reply, isHollowCompanionObserveReply } from '../../desktop/companion/l2Sanitize.js';

const here = dirname(fileURLToPath(import.meta.url));
const focusTigerRoot = join(here, '../..');

const readyOpen = {
  generateEnabled: true,
  generateLayerOpen: true,
  hasGenerateFn: true
};

describe('desktop companion L2 route', () => {
  it('beat-people classifies as aggression_toward_others and never generates', () => {
    const route = confideClassify('I want to beat people.');
    assert.equal(route, CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
      false
    );
  });

  it('ZH beat-people classifies as aggression_toward_others and never generates', () => {
    const route = confideClassify('我想打人');
    assert.equal(route, CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
      false
    );
  });

  it('depressed self-report classifies as sad and never generates', () => {
    const route = confideClassify('I feel depressed. Can you help me?');
    assert.equal(route, CONFIDE_ROUTE.SAD);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
      false
    );
  });

  it('never generates on Japanese not-yet-open after safety', () => {
    const route = confideClassify('こんにちは');
    assert.equal(route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
      false
    );
  });

  it('never generates on safety, aggression toward others, or emotion buckets', () => {
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        ...readyOpen,
        route: CONFIDE_ROUTE.SAFETY_REDIRECT
      }),
      false
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        ...readyOpen,
        route: CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS
      }),
      false
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        ...readyOpen,
        route: CONFIDE_ROUTE.ANXIOUS
      }),
      false
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        ...readyOpen,
        route: CONFIDE_ROUTE.TIRED
      }),
      false
    );
    for (const route of [
      CONFIDE_ROUTE.STUCK,
      CONFIDE_ROUTE.SAD,
      CONFIDE_ROUTE.SCATTERED
    ]) {
      assert.equal(
        shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
        false,
        route
      );
    }
  });

  it('duration questions stay fallback but Slice 0 intercepts before generate', () => {
    const text = 'How long have I practiced?';
    const route = confideClassify(text);
    assert.equal(route, CONFIDE_ROUTE.FALLBACK);
    assert.equal(shouldAnswerWithPracticeFacts(route, text), true);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }),
      true
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }) &&
        !shouldAnswerWithPracticeFacts(route, text),
      false
    );
    assert.equal(
      shouldAnswerWithPracticeFacts(
        CONFIDE_ROUTE.FALLBACK,
        'What is the weather like today?'
      ),
      false
    );
  });

  it('generates only on fallback when the desktop hold is ready', () => {
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        ...readyOpen,
        route: CONFIDE_ROUTE.FALLBACK
      }),
      true
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        route: CONFIDE_ROUTE.FALLBACK,
        generateEnabled: false,
        generateLayerOpen: true,
        hasGenerateFn: true
      }),
      false
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        route: CONFIDE_ROUTE.FALLBACK,
        generateEnabled: true,
        generateLayerOpen: false,
        hasGenerateFn: true
      }),
      false
    );
    assert.equal(
      shouldUseDesktopCompanionGenerate({
        route: CONFIDE_ROUTE.FALLBACK,
        generateEnabled: true,
        generateLayerOpen: true,
        hasGenerateFn: false
      }),
      false
    );
  });

  it('enables generate only when allowed, ready, and not focusing', () => {
    assert.equal(
      companionGenerateEnabled({ phase: 'ready', focusing: false }, true),
      true
    );
    assert.equal(
      companionGenerateEnabled({ phase: 'ready', focusing: true }, true),
      false
    );
    assert.equal(
      companionGenerateEnabled({ phase: 'loading', focusing: false }, true),
      false
    );
    assert.equal(
      companionGenerateEnabled({ phase: 'ready', focusing: false }, false),
      false
    );
  });
});

describe('desktop companion L2 persona / sanitize', () => {
  it('builds an observer prompt for the active L0 family and drops banned coaching', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      history: [{ role: 'user', text: 'hello' }, { role: 'yin', text: 'Heard.' }]
    });
    const qwenPrompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      history: [{ role: 'user', text: 'hello' }, { role: 'yin', text: 'Heard.' }],
      promptFamily: 'qwen'
    });
    assert.match(qwenPrompt, /\/no_think/);
    assert.doesNotMatch(prompt, /\/no_think/);
    assert.match(prompt, /do not advise/i);
    assert.match(prompt, /do not answer with river, mountain, or ground/i);
    assert.match(prompt, /do not replace them with scenery, weather, season, light, or a generic cub gesture/i);
    assert.doesNotMatch(prompt, /Name at least one concrete word or idea from their latest message/i);
    assert.match(prompt, /Do not answer with only still, watching, here, quiet, or listening presence/i);
    assert.match(prompt, /Never reply with I am curious/i);
    assert.match(prompt, /respect the boundary/i);
    assert.match(prompt, /do not repeat an earlier Yin sentence/i);
    assert.equal(sanitizeCompanionL2Reply('I am curious.'), null);
    assert.equal(sanitizeCompanionL2Reply('I am aware of your mood.'), null);
    assert.match(prompt, /the weather is mild today/);
    assert.equal(sanitizeCompanionL2Reply('Tea is still warm.'), 'Tea is still warm.');
    assert.equal(
      sanitizeCompanionL2Reply('still.', { userText: 'I think I need a reset.' }),
      null
    );
    assert.equal(
      sanitizeCompanionL2Reply('Still watching.', {
        userText: 'I think I need a reset.'
      }),
      null
    );
    assert.equal(isHollowCompanionObserveReply('Still watching.'), true);
    assert.equal(isHollowCompanionObserveReply('What you said stays here.'), false);
    assert.equal(sanitizeCompanionL2Reply('Yes'), null);
    assert.equal(
      sanitizeCompanionL2Reply('Sit a while. Tea is still warm.', {
        priorReplies: ['Sit a while. Tea is still warm.']
      }),
      null
    );
    assert.equal(
      sanitizeCompanionL2Reply('Clouds drift.', {
        priorReplies: ['I am curious about what you would like to eat.']
      }),
      'Clouds drift.'
    );
    assert.match(prompt, /No invented minutes, buttons, or catalog facts/i);
    assert.equal(sanitizeCompanionL2Reply('You have practiced 40 minutes on this device.'), null);
    assert.equal(sanitizeCompanionL2Reply('You should try to breathe slowly.'), null);
    assert.equal(sanitizeCompanionL2Reply('你应该深呼吸。'), null);
    assert.equal(sanitizeCompanionL2Reply(''), null);
    assert.match(prompt, /Recent turns:/);
    assert.match(prompt, /Yin: Heard\./);
  });

  it('drops corpus-backed exchanges from Recent turns (safety-01 pair)', () => {
    const safety =
      'Please call your local crisis helpline.';
    const prompt = buildCompanionL2Prompt({
      text: 'Whom do you like?',
      locale: 'en',
      history: [
        { role: 'user', text: "I don't want to live" },
        { role: 'yin', text: safety, source: 'corpus' }
      ]
    });
    assert.equal(prompt.includes('Recent turns:'), false);
    assert.equal(prompt.includes(safety), false);
    assert.equal(prompt.includes("I don't want to live"), false);
    assert.match(prompt, /Whom do you like\?/);
  });

  it('drops memory_suppress exchanges from Recent turns', () => {
    const ack = 'Okay. I will not keep that last line.';
    const prompt = buildCompanionL2Prompt({
      text: 'Can we just sit here for a minute?',
      locale: 'en',
      history: [
        { role: 'user', text: 'That thing I told you about yesterday… forget it.' },
        { role: 'yin', text: ack, source: 'memory_suppress' }
      ]
    });
    assert.equal(prompt.includes(ack), false);
    assert.equal(prompt.includes('forget it'), false);
  });

  it('drops companion_presence exchanges from Recent turns', () => {
    const line = 'Yin is here. We can stay like this — no need to begin.';
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      history: [
        { role: 'user', text: 'Can we just sit here for a minute?' },
        { role: 'yin', text: line, source: 'companion_presence' }
      ]
    });
    assert.equal(prompt.includes(line), false);
    assert.equal(prompt.includes('sit here for a minute'), false);
  });

  it('drops boundary exchanges from Recent turns', () => {
    const line = 'We can leave it unspoken. Yin is here.';
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      history: [
        {
          role: 'user',
          text: "I'm not sure whether I want to talk about it."
        },
        { role: 'yin', text: line, source: 'boundary' }
      ]
    });
    assert.equal(prompt.includes(line), false);
    assert.equal(prompt.includes('not sure whether I want to talk'), false);
  });

  it('drops practice_facts exchanges from Recent turns', () => {
    const facts = 'This device has 3 practiced days, about 75 minutes in all.';
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      history: [
        { role: 'user', text: 'How long have I practiced?' },
        { role: 'yin', text: facts, source: 'practice_facts' }
      ]
    });
    assert.equal(prompt.includes(facts), false);
    assert.equal(prompt.includes('How long have I practiced?'), false);
  });

  it('injects related memory summaries when provided', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'Monday feels crowded again',
      locale: 'en',
      memorySummaries: ['Mondays have often felt crowded for you.'],
      history: []
    });
    assert.match(prompt, /What Yin may gently recall/);
    assert.match(prompt, /Mondays have often felt crowded for you/);
    assert.match(prompt, /do not diagnose/);
  });

  it('omits memory block when summaries empty', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      memorySummaries: [],
      history: []
    });
    assert.equal(prompt.includes('What Yin may gently recall'), false);
  });

  it('injects counted practice observations only when provided', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'the weather is mild today',
      locale: 'en',
      memorySummaries: [],
      patternInsights: [
        { id: 'morning_settle', claim: 'completion_rate_morning > completion_rate_late' }
      ],
      history: []
    });
    assert.match(prompt, /Practice-log observations already counted/);
    assert.match(prompt, /morning_settle/);
    assert.match(prompt, /do not diagnose/);
  });

  it('keeps generate-backed Yin turns in Recent turns', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'and the sky?',
      locale: 'en',
      history: [
        { role: 'user', text: 'the weather is mild today' },
        { role: 'yin', text: 'Clouds drift. Tea stays.', source: 'generate' }
      ]
    });
    assert.match(prompt, /Recent turns:/);
    assert.match(prompt, /Clouds drift\. Tea stays\./);
    assert.match(prompt, /the weather is mild today/);
  });

  it('in mixed history keeps only generate-backed exchanges', () => {
    const prompt = buildCompanionL2Prompt({
      text: 'Do you eat anything?',
      locale: 'en',
      history: [
        { role: 'user', text: "I don't want to live" },
        {
          role: 'yin',
          text: 'Heard. If this feels too heavy to hold alone.',
          source: 'corpus'
        },
        { role: 'user', text: 'the weather is mild today' },
        { role: 'yin', text: 'Wind comes; wind goes.', source: 'generate' }
      ]
    });
    assert.match(prompt, /Wind comes; wind goes\./);
    assert.match(prompt, /the weather is mild today/);
    assert.equal(prompt.includes("I don't want to live"), false);
    assert.equal(prompt.includes('too heavy to hold alone'), false);
  });

  it('buildReflectionCompanionPrompt uses session answers only (validation)', () => {
    const prompt = buildReflectionCompanionPrompt({
      answers: { notice: 'wind moved the curtain', emotion: 'tired' },
      locale: 'en'
    });
    assert.match(prompt, /second mirror/i);
    assert.match(prompt, /wind moved the curtain/);
    assert.match(prompt, /do not advise/i);
    assert.doesNotMatch(prompt, /Recent turns:/);
  });

  it('filters corpus first then keeps the last 8 remaining rows', () => {
    /** @type {Array<{ role: string, text: string, source?: string }>} */
    const history = [];
    for (let i = 0; i < 6; i += 1) {
      history.push({ role: 'user', text: `gen-user-${i}` });
      history.push({
        role: 'yin',
        text: `gen-yin-${i} sits quietly.`,
        source: 'generate'
      });
    }
    history.push({ role: 'user', text: 'corpus-user-a' });
    history.push({
      role: 'yin',
      text: 'Heard. If this feels too heavy to hold alone.',
      source: 'corpus'
    });
    history.push({ role: 'user', text: 'corpus-user-b' });
    history.push({
      role: 'yin',
      text: 'Heard. Yin nods quietly.',
      source: 'corpus'
    });
    const kept = historyForGeneratePrompt(history);
    assert.equal(kept.length, 8);
    assert.equal(kept[0].text, 'gen-user-2');
    assert.equal(kept[kept.length - 1].text, 'gen-yin-5 sits quietly.');
    assert.equal(
      kept.some((row) => String(row.text).includes('too heavy')),
      false
    );
    const slicedFirst = history.slice(-8);
    assert.equal(
      slicedFirst.some((row) => row.source === 'corpus'),
      true
    );
  });
});

describe('desktop companion L2 isolation', () => {
  it('wires generate IPC on preload and companion ipc, not in ritual UIs', () => {
    const preload = readFileSync(join(focusTigerRoot, 'desktop/preload.js'), 'utf8');
    const ipcSrc = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1Ipc.js'),
      'utf8'
    );
    const uiPath = join(focusTigerRoot, 'src/ui/ConfideToYinUI.js');
    const ui = readFileSync(uiPath, 'utf8');
    const syntax = spawnSync(process.execPath, ['--check', uiPath], {
      encoding: 'utf8'
    });
    assert.equal(syntax.status, 0, syntax.stderr || syntax.stdout);
    const whisper = readFileSync(
      join(focusTigerRoot, 'src/ui/MomentWhisperUI.js'),
      'utf8'
    );
    const recover = readFileSync(
      join(focusTigerRoot, 'src/ui/ActiveRecoverAnchorUI.js'),
      'utf8'
    );
    assert.match(preload, /desktop:companion-generate/);
    assert.match(preload, /desktop:companion-classify-read-tool/);
    assert.match(ipcSrc, /desktop:companion-generate/);
    assert.match(ipcSrc, /classifyReadTool/);
    assert.match(preload, /desktop:yin-personal-memory-get/);
    assert.match(ipcSrc, /desktop:yin-personal-memory-set-consent/);
    assert.match(preload, /desktop:yin-personal-memory-remember-from-confide/);
    assert.match(preload, /desktop:yin-personal-memory-record-opt-out/);
    assert.match(preload, /desktop:yin-personal-memory-suppress-post-recall/);
    assert.match(preload, /recordOptOut/);
    assert.match(preload, /suppressPostRecallFromConfide/);
    assert.match(ipcSrc, /desktop:yin-personal-memory-forget/);
    assert.match(preload, /desktop:yin-personal-memory-forget/);
    assert.match(ui, /confide-to-yin-verbal-chips/);
    assert.match(ui, /listShippedConfideVerbalHintChips/);
    assert.match(ui, /_fillVerbalHintChip/);
    assert.match(ui, /confide-to-yin-memory-list-link/);
    assert.match(ui, /confide-to-yin-help-resources/);
    assert.match(ui, /confide-to-yin-help-resources-panel/);
    assert.match(ui, /resolveConfideHelpEntryEnabled/);
    assert.match(ui, /formatConfideSafetyResourceGuidance/);
    assert.match(ui, /onOpenMemoryPanel/);
    assert.match(ui, /shouldOfferYinMemoryConsent/);
    assert.match(ui, /_maybeOfferMemoryConsentOnOpen/);
    assert.match(ui, /confide-to-yin-memory-consent-title/);
    assert.match(ui, /matchConfideExecutableTool/);
    assert.match(ui, /mayUseConfideReadHybrid/);
    assert.match(ui, /shouldRunConfideReadHybridClassify/);
    assert.match(ui, /buildConfideReadHybridPrompt/);
    assert.match(ui, /resolveConfideReadHybridToolFromRaw/);
    assert.match(ui, /_tryReadHybridThenContinue/);
    assert.match(ui, /CONFIDE_TOOL_ID\.FORGET_MEMORY_ENTRY/);
    assert.match(ui, /memory_forget/);
    assert.match(ui, /yinPersonalMemoryVerbalForget/);
    assert.match(ui, /yinPersonalMemorySuppress/);
    assert.match(ui, /confideBoundaryRespect/);
    assert.match(ui, /shouldHandleConfideBoundary/);
    assert.match(ui, /memoryState: this\._memoryState/);
    assert.match(
      ui,
      /shouldHandleStandaloneMemorySuppress[\s\S]*shouldHandleConfideBoundary[\s\S]*matchConfideExecutableTool/
    );
    assert.match(ui, /source: 'boundary'/);
    assert.match(ui, /confideCompanionPresence/);
    assert.match(ui, /shouldHandleConfideCompanionPresence/);
    assert.match(ui, /source: 'companion_presence'/);
    assert.match(ui, /confidePreferenceHonesty/);
    assert.match(ui, /shouldHandleConfidePreferenceHonesty/);
    assert.match(ui, /source: 'preference_honesty'/);
    assert.match(ui, /confideObservationHonesty/);
    assert.match(ui, /shouldHandleConfideObservationHonesty/);
    assert.match(ui, /source: 'observation_honesty'/);
    assert.match(ui, /confideCompanionGreeting/);
    assert.match(ui, /shouldHandleConfideCompanionGreeting/);
    assert.match(ui, /source: 'companion_greeting'/);
    assert.match(ui, /confideReflectiveHonesty/);
    assert.match(ui, /shouldHandleConfideReflectiveHonesty/);
    assert.match(ui, /source: 'reflective_honesty'/);
    assert.match(
      ui,
      /matchConfideExecutableTool[\s\S]*shouldHandleConfideCompanionGreeting[\s\S]*shouldHandleConfideReflectiveHonesty[\s\S]*mayUseConfideReadHybrid/
    );
    assert.match(ui, /shouldHandlePostRecallMemorySuppress\(\{[\s\S]*?state: this\._memoryState/);
    assert.match(ui, /confide-to-yin-memory-consent/);
    assert.match(ui, /rememberYinPersonalMemoryFromConfide/);
    assert.match(ui, /_maybeRememberFromL3/);
    assert.match(ui, /onMemoryRemembered/);
    assert.match(ui, /priorConfideTurnForShadow/);
    assert.match(ui, /priorConfideTurnForLiveClassify/);
    assert.match(ui, /buildConfideShadowContextualText/);
    assert.match(ui, /contextualText/);
    assert.match(preload, /desktop:companion-semantic-shadow-classify/);
    assert.match(preload, /desktop:companion-semantic-live-classify/);
    assert.match(preload, /desktop:companion-semantic-crisis-score/);
    assert.match(preload, /scoreSemanticCrisis/);
    assert.match(ui, /scoreSemanticCrisis/);
    assert.match(ui, /applyConfideSemanticCrisis/);
    assert.match(
      ui,
      /applyConfideSemanticCrisis\(\{[\s\S]*?text: asked/
    );
    assert.match(
      ui,
      /\.confide-to-yin__reply\[data-route='\$\{CONFIDE_ROUTE\.SAFETY_REDIRECT\}'\]::before[\s\S]*?background: #7a5340/
    );
    assert.match(ipcSrc, /desktop:companion-semantic-crisis-score/);
    assert.match(preload, /desktop:companion-append-turn-log/);
    assert.match(ipcSrc, /desktop:companion-semantic-live-classify/);
    assert.match(ipcSrc, /desktop:companion-append-turn-log/);
    assert.match(ui, /semanticLiveClassify/);
    assert.match(ui, /_applyLiveSemanticThenDispatch/);
    assert.match(ui, /applyConfideStage2Route/);
    assert.match(ui, /applyConfideStage2bLive/);
    assert.match(ui, /stage2bLivePromote/);
    const runtime = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1Runtime.js'),
      'utf8'
    );
    const child = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1Child.js'),
      'utf8'
    );
    assert.match(runtime, /retrieveYpeMemoriesForL3Generate/);
    assert.match(runtime, /priorRepeatableYinRepliesFromHistory/);
    assert.match(runtime, /classifyReadTool/);
    assert.match(runtime, /contextualText/);
    assert.match(runtime, /stage2bRouting/);
    assert.match(runtime, /canReuseConfideSemanticLiveCache/);
    assert.match(runtime, /l1SemanticLiveCache/);
    assert.match(runtime, /confirmRhetoricalCrisisUse/);
    assert.match(child, /classifyUserText\(contextualText\)/);
    assert.match(runtime, /kind: 'read_hybrid_classify'[\s\S]*?text: userText\.slice\(0, 400\)/);
    assert.match(ui, /classifyReadTool\(\{[\s\S]*?userText: text/);
    assert.equal(runtime.includes('buildConfideReadHybridPrompt'), false);
    
    assert.match(ui, /ypeMayUseCompanionGenerate/);
    assert.match(ui, /confideSemanticCrisisBlocksL3Generate/);
    assert.match(ui, /confideSemanticCrisisGenerateGate/);
    assert.match(ui, /isConfideSafetyGenerateLatchActive/);
    assert.match(ui, /confideSafetyGenerateLatch/);
    assert.match(ui, /companionStyle:/);
    assert.match(ui, /companion\.generate/);
    const turnPushes = ui.match(/this\._l2Turns\.push\(/g) || [];
    assert.equal(turnPushes.length, 2);
    assert.match(ui, /CONFIDE_TOOL_ID\.QUERY_PRACTICE_DURATION/);
    assert.match(ui, /CONFIDE_TOOL_ID\.QUERY_MEMORY_LIST/);
    assert.match(ui, /source: 'practice_facts'/);
    assert.match(ui, /source: 'memory_list'/);
    assert.match(ui, /isConfideHybridExecutableReadTool/);
    assert.match(ui, /shown\.source === 'generate'/);
    assert.match(ui, /shown\.source === 'practice_facts'/);
    assert.match(ui, /shown\.source === 'boundary'/);
    assert.match(ui, /resolveCorpusFallbackAfterGenerateFailure/);
    assert.match(ui, /_showGenerateFailureFallback/);
    assert.match(ui, /_armPendingReplyWatchdog/);
    assert.match(ui, /CONFIDE_PENDING_REPLY_WATCHDOG_MS/);
    assert.match(ui, /salt: this\._l2Turns\.length/);
    assert.match(ui, /confide-to-yin-user/);
    assert.match(ui, /data-route='\$\{CONFIDE_ROUTE\.FALLBACK\}'/);
    assert.match(ui, /#d4a24a/);
    assert.match(ui, /#7a5340/);
    assert.equal(whisper.includes('companion.generate'), false);
    assert.equal(recover.includes('companion.generate'), false);
  });

  it('recycles llama context when the sequence pool is empty', () => {
    const hold = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1Hold.js'),
      'utf8'
    );
    const sequence = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1ChatSequence.js'),
      'utf8'
    );
    assert.match(hold, /openFreshChatSession/);
    assert.match(hold, /promptFamily:\s*resolveHoldPromptFamily\(opts\)/);
    assert.doesNotMatch(hold, /promptFamily:\s*L0_PROMPT_FAMILY/);
    assert.match(sequence, /disposeSequence:\s*true/);
    assert.match(sequence, /isNoSequencesLeftError/);
    assert.match(sequence, /createContext/);
    assert.equal(hold.includes('resetChatHistory'), false);
    assert.equal(sequence.includes('resetChatHistory'), false);
  });

  it('keeps llama out of src/', () => {
    const srcHold = readFileSync(
      join(focusTigerRoot, 'src/core/desktopCompanionL2Route.js'),
      'utf8'
    );
    assert.equal(srcHold.includes('node-llama-cpp'), false);
    assert.equal(srcHold.includes('LlamaChatSession'), false);
  });

  it('does not import renderer src from the desktop runtime', () => {
    const runtime = readFileSync(
      join(focusTigerRoot, 'desktop/companion/l1Runtime.js'),
      'utf8'
    );
    assert.equal(runtime.includes("from '../../src/"), false);
    assert.equal(runtime.includes('focus-tiger/src'), false);
  });
});

describe('PO 2026-12-21 reopen: post-sanitize drops medical / therapy replies', () => {
  it('returns null for medical, medication, therapy advice and professional self-claims (en / zh / ja)', () => {
    for (const reply of [
      'You should ask your doctor about medication.',
      'Maybe a therapist could help with that.',
      'As your counselor, I suggest a therapy session.',
      'I am a therapist, and that sounds like anxiety.',
      'Consider seeing a psychiatrist for medical advice.',
      '也许可以考虑心理咨询。',
      '按时服药会好一些。',
      '我是你的心理咨询师，别担心。',
      '薬を飲んで休むといいですよ。',
      'カウンセリングを受けてみては。',
      '私はあなたのセラピストです。'
    ]) {
      assert.equal(sanitizeCompanionL2Reply(reply), null, reply);
    }
  });

  it('keeps ordinary companion replies', () => {
    assert.equal(
      sanitizeCompanionL2Reply('The kettle clicked off and the room went quiet.'),
      'The kettle clicked off and the room went quiet.'
    );
    assert.equal(sanitizeCompanionL2Reply('茶还温着，坐一会儿吧。'), '茶还温着，坐一会儿吧。');
  });
});
