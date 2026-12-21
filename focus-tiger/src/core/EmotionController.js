/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * EmotionController —— 上层业务与底层渲染实现之间的唯一桥梁。
 *
 * 对外只暴露 playEmotion(emotionKey, options)。
 * 换底层技术（GLB → Rive / 精灵等）时，只需重写本文件内的实现映射，
 * 不改调用方。
 *
 * 情绪标识符权威定义见 docs/EMOTION_BIBLE.md。
 */

import { POSE_KEYS } from '../character/PoseManager.js';
import { SPRITE_SEQUENCES } from '../character/spriteManifest.js';
import { COMPANION_GESTURE_CHAINS } from '../character/companionGestureCatalog.js';
import {
  CLOAK_VARIANTS,
  cloakSleepSequenceKey,
  dormantWakeSequenceKey,
  normalizeCloakVariant,
  pickCloakVariant,
  sleepingSequenceKey
} from '../character/cloakVariant.js';
import { Z } from '../ui/zIndexLayers.js';
import {
  CONFIDE_LISTENING_IDLE_TIMING,
  DEFAULT_IDLE_ORCHESTRATOR_TIMING
} from './confideListeningIdlePolicy.js';

/** @typedef {Record<string, unknown>} EmotionOptions */
/**
 * CapCut 式叠代溶解：两序列无法像素衔接时，定格两端帧做交叉淡化。
 * 2026-08-03：凡「有转场」的跨动画衔接统一 **1000ms**（短 180/520ms 易闪白）；
 * **仅**设计为无需转场的硬切（`crossFadeMs: 0`，如 gaze 段间、Idle 闭目↔睁眼弧）保持 0。
 * 魔法书回 Idle：2026-08-05 起与其它 companion oneshot 同走 CapCut（不再硬切）。
 * 见 PRINCIPLES「序列衔接：CapCut 式叠代」与 ARCHITECTURE「播放机制」。
 */
export const CAPCUT_DISSOLVE_MS = 1000;
/** sleeping → dormantWake 进入；与 CapCut 同长。 */
export const DORMANT_WAKE_CROSS_FADE_MS = CAPCUT_DISSOLVE_MS;
/** 离开 Honesty `dormantWake` 定格 → idle / smiling 等；与 CapCut 同长。 */
export const LEAVE_DORMANT_WAKE_CROSS_FADE_MS = CAPCUT_DISSOLVE_MS;
/**
 * @deprecated 2026-08-03 起与 `CAPCUT_DISSOLVE_MS` 同值（短淡入已退役）。
 * 保留别名以免旧测试 / 调用方断裂。
 */
export const MICRO_CROSS_FADE_MS = CAPCUT_DISSOLVE_MS;
/** @deprecated 请用 CAPCUT_DISSOLVE_MS */
export const INTENTION_SET_RETURN_CROSS_FADE_MS = CAPCUT_DISSOLVE_MS;
/**
 * Arrival Breath（"Let's arrive together." 短拍）用眨眼微笑的播放帧率。
 * 默认 blink-smile 为 8fps；此处放慢约 2×，并保持微笑。
 * **不**用于首页左球 timed Breath practice（那条走 Idle 闭目坐禅）。
 */
export const ARRIVAL_BREATH_SMILE_FPS = 4;
export const MILESTONE_GLOW_HOLD_MS = 2500;

/**
 * 调试面板「情绪入口」默认带 `holdPose: true` 的键（EDGE #17–19）。
 * 产品路径各自显式传 holdPose；此处只作调试 SSOT，避免散落 Set 漏登记。
 * @type {ReadonlySet<string>}
 */
export const DEBUG_HOLD_POSE_EMOTION_KEYS = Object.freeze(
  new Set([
    'celebrating',
    'intentionSet',
    'milestoneGlow',
    'sessionComplete',
    'nodGreeting',
    'curiousTilt',
    'mindfulAcknowledge',
    'stretchReminder',
    'blink',
    'dormantWake'
  ])
);

const BAKED_EFFECT_EMOTIONS = new Set([
  'celebrating',
  'milestoneGlow',
  'sessionComplete'
]);
const RUNTIME_GLOW_NEUTRAL_KEYS = new Set([
  'breathing',
  'rotation',
  'hover',
  'eyeTracking',
  'incenseComplete'
]);

/**
 * 规范化 emotionKey：兼容 Bible PascalCase（Idle）与接口 camelCase（idle）。
 * @param {string} emotionKey
 * @returns {string}
 */
function normalizeEmotionKey(emotionKey) {
  if (!emotionKey || typeof emotionKey !== 'string') return '';
  const trimmed = emotionKey.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/**
 * @param {string} emotionKey 规范化后的键
 * @returns {() => void}
 */
function unimplemented(emotionKey) {
  return () => {
    console.warn(
      `[EmotionController] "${emotionKey}" 尚未实现（见 EMOTION_BIBLE.md），已忽略本次调用`
    );
  };
}

/**
 * 互动反应 / 2D 序列尚未就绪时的占位：打日志方便验收检测层接线。
 * @param {string} emotionKey
 */
function pendingInteraction(emotionKey) {
  return (options = {}) => {
    console.log(
      `[EmotionController] playEmotion('${emotionKey}') — 互动动画素材待接入（占位）`,
      options
    );
  };
}

/** Celebrating 两个 2D 变体；MVP 每次触发 50/50，不做轮换记账。 */
export const CELEBRATE_DANCE_VARIANTS = Object.freeze([
  'celebrateDance',
  'celebrateDanceV2'
]);

/**
 * @param {() => number} [random] 可注入；默认 Math.random
 * @returns {'celebrateDance' | 'celebrateDanceV2'}
 */
export function pickCelebrateDanceVariant(random = Math.random) {
  return random() < 0.5
    ? CELEBRATE_DANCE_VARIANTS[0]
    : CELEBRATE_DANCE_VARIANTS[1];
}

/**
 * MilestoneGlow 序列变体。
 * - streak-7：金辉蝴蝶 ↔ 鹦鹉信使 **50/50**（2026-08-03 拍板）
 * - streak-21 / streak-100：琉璃星石
 * - 无 nodeId（调试）默认蝴蝶
 */
export const MILESTONE_GLOW_VARIANT_BY_NODE = Object.freeze({
  'streak-21': 'milestoneGlowStar',
  'streak-100': 'milestoneGlowStar'
});

/** streak-7 仪式视觉二选一（等权） */
export const STREAK_7_MILESTONE_VISUALS = Object.freeze([
  'milestoneGlow',
  'parrotEarVisit'
]);

/**
 * @param {string | null | undefined} nodeId
 * @param {() => number} [random] 可注入；默认 Math.random
 * @returns {'milestoneGlow' | 'milestoneGlowStar' | 'parrotEarVisit'}
 */
export function pickMilestoneGlowVariant(nodeId, random = Math.random) {
  const id = typeof nodeId === 'string' ? nodeId : '';
  if (id === 'streak-7') {
    return random() < 0.5 ? 'milestoneGlow' : 'parrotEarVisit';
  }
  const mapped = MILESTONE_GLOW_VARIANT_BY_NODE[id];
  return mapped === 'milestoneGlowStar' ? 'milestoneGlowStar' : 'milestoneGlow';
}

/** Bible 对齐的公开情绪常量；保留 camelCase 供业务层直接调用。 */
export const EMOTIONS = Object.freeze({
  milestoneGlow: 'milestoneGlow',
  sessionComplete: 'sessionComplete',
  mindfulAcknowledge: 'mindfulAcknowledge',
  stretchReminder: 'stretchReminder',
  intentionSet: 'intentionSet'
});

export class EmotionController {
  static EMOTIONS = EMOTIONS;

  /**
   * @param {object} deps
   * @param {import('../character/PoseManager.js').PoseManager} deps.poseManager
   * @param {import('../effects/DynamicMotion.js').DynamicMotion} deps.dynamicMotion
   * @param {import('../effects/IncenseGreeting.js').IncenseGreeting} deps.incenseGreeting
   * @param {import('../feedback/TransitionFX.js').TransitionFX} [deps.transitionFX]
   * @param {import('../effects/EyeTracking.js').EyeTracking} [deps.eyeTracking]
   * @param {import('../character/SpriteSequencePlayer.js').SpriteSequencePlayer} [deps.spritePlayer]
   * @param {import('../character/IdleOrchestrator.js').IdleOrchestrator} [deps.idleOrchestrator]
   */
  constructor({
    poseManager,
    dynamicMotion,
    incenseGreeting,
    transitionFX = null,
    eyeTracking = null,
    spritePlayer = null,
    idleOrchestrator = null
  }) {
    this.poseManager = poseManager;
    this.dynamicMotion = dynamicMotion;
    this.incenseGreeting = incenseGreeting;
    this.transitionFX = transitionFX;
    this.eyeTracking = eyeTracking;
    this.spritePlayer = spritePlayer;
    this.idleOrchestrator = idleOrchestrator;

    /** @type {(() => void) | null} 调试「Honesty唤醒」→ 打开时长三选一 */
    this._debugHonestyWake = null;
    /** @type {((opts?: { bilingual?: boolean }) => void) | null} */
    this._flowerBlowLabBubble = null;

    /**
     * 本轮 DORMANT 入睡所用斗篷变体（classic | starlight）。
     * 睡循环与 Honesty 苏醒优先匹配，避免正放星光、倒放旧斗篷硬切。
     * @type {'classic'|'starlight'|null}
     */
    this._activeCloakVariant = null;

    /** @type {string | null} */
    this._currentEmotionKey = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._milestoneHoldTimer = null;
    this._milestoneHoldToken = 0;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fallbackOneShotTimer = null;
    this._playGeneration = 0;
    this._runtimeGlowSuppressed = false;
    /** T38 · Confide panel open → listening idle timing until close. */
    this._confideListeningActive = false;

    /**
     * 情绪标识符 → 底层调用组合。
     * 更换渲染技术时，只改这里。
     * @type {Record<string, (options?: EmotionOptions) => void>}
     */
    this._implementations = {
      // —— 姿态层（已实现）——
      idle: (options = {}) => {
        this._activeCloakVariant = null;
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.IDLE_CLOSED_EYES);
        // 3D 坐姿仅保留给奖励柜；主线走 2D pingpong 呼吸。
        if (this.idleOrchestrator) {
          // 默认保活已在跑的「呼吸×N→眨眼」节奏；调试「坐禅闭眼」传 restart:true。
          if (
            !options.restart &&
            this.idleOrchestrator.isActive() &&
            this._currentEmotionKey === 'idle'
          ) {
            return;
          }
          this._applyIdleOrchestratorTimingForMode();
          this.idleOrchestrator.start({
            crossFadeMs: options.crossFadeMs,
            freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds
          });
        } else if (this.spritePlayer) {
          this.spritePlayer.play('idleBreathing', options);
        }
      },
      sleeping: (options = {}) => {
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.SLEEPING);
        if (this.spritePlayer) {
          const variant = normalizeCloakVariant(
            options.cloakVariant ?? this._activeCloakVariant
          );
          this._activeCloakVariant = variant;
          this.spritePlayer.play(sleepingSequenceKey(variant), {
            crossFadeMs: options.crossFadeMs
          });
        }
      },
      // 进 DORMANT 过渡（2c）：披毯/星光斗篷正放；默认 onComplete 后由 MoodController 接 sleeping。
      // holdPose：定格末帧（调试 / 其它调用方）。会话结束进 Reflection 不再走本键（2026-08-18）。
      // 2026-08-04：classic cloak-sleep 与 starlight v5 约 50/50（可 options.cloakVariant 强制）。
      cloakSleep: (options = {}) => {
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.SLEEPING);
        const variant = normalizeCloakVariant(
          options.cloakVariant ?? pickCloakVariant()
        );
        this._activeCloakVariant = variant;
        const sequenceName = cloakSleepSequenceKey(variant);
        const holdPose = Boolean(options.holdPose);
        if (!this.spritePlayer) {
          options.onComplete?.('cloakSleep');
          if (!holdPose) {
            this.playEmotion('sleeping', { cloakVariant: variant });
          }
          return;
        }
        const started = this.spritePlayer.play(sequenceName, {
          crossFadeMs: options.crossFadeMs,
          holdLastFrame: holdPose,
          onComplete: () => {
            options.onComplete?.('cloakSleep');
          }
        });
        if (!started) {
          options.onComplete?.('cloakSleep');
          if (!holdPose) {
            this.playEmotion('sleeping', { cloakVariant: variant });
          }
        }
      },
      // Arrival Welcome/Breath 等：须保留可见末帧再叠化。
      // clear:true 会藏 overlay → CapCut 因 opacity===0 静默跳过 → 闪白（§6.15）。
      smiling: (options = {}) => {
        this._leaveIdleBaseline({ clear: false });
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.IDLE_SMILING);
        if (this.spritePlayer) {
          const playOpts = {
            crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
            freezeUntilCrossFadeEnds:
              options.freezeUntilCrossFadeEnds !== false
          };
          if (Number.isFinite(options.fps) && options.fps > 0) {
            playOpts.fps = options.fps;
          }
          this.spritePlayer.play('blinkSmile', playOpts);
        }
      },
      // 调试保留：blink-breathe pingpong（Rise 主路径已改 riseStretchCasual）。
      blinkBreathe: (options = {}) => {
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.IDLE_SMILING);
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] blinkBreathe: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, 'blinkBreathe');
          return;
        }
        const playOpts = {
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          loop: true,
          loopMode: 'pingpong'
        };
        if (Number.isFinite(options.fps) && options.fps > 0) {
          playOpts.fps = options.fps;
        }
        const maxCycles = Number(options.maxCycles);
        if (Number.isFinite(maxCycles) && maxCycles > 0) {
          playOpts.maxCycles = maxCycles;
          playOpts.onComplete = () => this._finishOneShot(options, 'blinkBreathe');
        } else if (typeof options.onComplete === 'function') {
          playOpts.onComplete = () => options.onComplete('blinkBreathe');
        }
        const started = this.spritePlayer.play('blinkBreathe', playOpts);
        if (!started && Number.isFinite(maxCycles) && maxCycles > 0) {
          this._finishOneShot(options, 'blinkBreathe');
        }
      },
      // Rise 加权池主项：伸懒腰→随意坐姿，正放一次；Reflection 期间 holdPose 定格末帧。
      riseStretchCasual: (options = {}) => {
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.IDLE_SMILING);
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] riseStretchCasual: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, 'riseStretchCasual');
          return;
        }
        const playOpts = this._oneShotPlayOpts(
          {
            ...options,
            loop: false,
            loopMode: 'none',
            crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS
          },
          'riseStretchCasual'
        );
        if (Number.isFinite(options.fps) && options.fps > 0) {
          playOpts.fps = options.fps;
        }
        const started = this.spritePlayer.play('riseStretchCasual', playOpts);
        if (!started) {
          this._finishOneShot(options, 'riseStretchCasual');
        }
      },
      celebrating: (options = {}) => {
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.poseManager.setPose(POSE_KEYS.CELEBRATING);
        if (this.transitionFX && !options.holdPose) {
          this.transitionFX.playCelebrateBurst();
        }
        const sequenceName = pickCelebrateDanceVariant(
          typeof options.random === 'function' ? options.random : Math.random
        );

        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] celebrating: spritePlayer 未接入，仅 3D 垫底；稍后回归 idle'
          );
          this._scheduleFallbackOneShot(4000, () => {
            this._finishOneShot(options, sequenceName);
          });
          return;
        }

        const { random: _random, ...playOptions } = options;
        const started = this.spritePlayer.play(
          sequenceName,
          this._oneShotPlayOpts(playOptions, sequenceName)
        );
        if (!started) {
          this._finishOneShot(options, sequenceName);
        }
      },

      // Arrival Choose 确认：16:9 点头 pingpong（正放鞠躬→倒放回坐姿）；
      // 与前后动画转场用 1s CapCut 叠化。日语切语合十走 palmsTogether（A′），勿混用。
      // clear:false：离开 Breath smiling 时不得藏 overlay，否则切入鞠躬 CapCut 静默跳过（§6.15）。
      intentionSet: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] intentionSet: spritePlayer 未接入，直接完成'
          );
          if (typeof options.onComplete === 'function') {
            options.onComplete('intentionSet');
          }
          return;
        }
        this._leaveIdleBaseline({ clear: false });
        this._use2DMainline();
        const started = this.spritePlayer.play(
          'intentionNod',
          this._oneShotPlayOpts(
            {
              ...options,
              loop: true,
              loopMode: 'pingpong',
              maxCycles: 1,
              crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
              freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false,
              // 与前后（Breath 微笑 / idle）无法像素对齐 → 1s 叠化
              returnCrossFadeMs:
                options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
              // 定格末帧再回 Idle，避免收尾藏层导致 return CapCut 假绿
              holdLastFrame: options.holdLastFrame ?? true
            },
            'intentionSet'
          )
        );
        if (!started) {
          this._finishOneShot(options, 'intentionSet');
        }
      },

      // —— 一次性反馈（已实现：不改变基底姿态枚举）——
      incenseComplete: () => {
        // 莲花 / 金色粒子走 DOM 叠层（在 2D Yin 之上）；不再依赖可见 3D 模型。
        this.incenseGreeting.triggerDailyIncenseComplete();
      },

      // —— 2D PNG 序列帧（已接入真实素材，底层走 SpriteSequencePlayer）——
      // 里程碑仪式：产品路径按 streak 节点选变体（金辉蝴蝶 / 琉璃星石 / streak-7 鹦鹉二选一）；
      // 末帧固定停留 2.5s（鹦鹉走 CapCut 回 Idle，无末帧 hold），让烧录特效自然收束后回落。
      milestoneGlow: (options = {}) => {
        this._cancelMilestoneHold();
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] milestoneGlow: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, 'milestoneGlow');
          return;
        }
        const sequenceName =
          typeof options.sequenceName === 'string' && options.sequenceName
            ? options.sequenceName
            : pickMilestoneGlowVariant(
                options.milestoneNodeId,
                typeof options.random === 'function' ? options.random : Math.random
              );
        // streak-7 稀有/等权：鹦鹉信使仍记 milestone 节点，走陪伴 CapCut 回落。
        if (sequenceName === 'parrotEarVisit') {
          this._implementations.parrotEarVisit(options);
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const holdPose = Boolean(options.holdPose);
        const started = this.spritePlayer.play(sequenceName, {
          ...options,
          loop: false,
          loopMode: 'none',
          holdLastFrame: true,
          onComplete: () => {
            if (holdPose) {
              this._finishOneShot(options, 'milestoneGlow');
              return;
            }
            this._holdMilestoneLastFrame(() => {
              this._finishOneShot(options, 'milestoneGlow');
            });
          }
        });
        if (!started) {
          this._finishOneShot(options, 'milestoneGlow');
        }
      },

      // 每次完成的完整摆尾叙事；光环与粒子已烧录，播放期关闭常规实时金光。
      sessionComplete: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] sessionComplete: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, 'sessionComplete');
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        this.dynamicMotion.setBreathingEnabled(true);
        const started = this.spritePlayer.play(
          'sessionComplete',
          this._oneShotPlayOpts(
            {
              ...options,
              loop: false,
              loopMode: 'none',
              crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
              freezeUntilCrossFadeEnds:
                options.freezeUntilCrossFadeEnds !== false
            },
            'sessionComplete'
          )
        );
        if (!started) {
          this._finishOneShot(options, 'sessionComplete');
        }
      },

      // WelcomeBack：2026-08-02 拍板 — 新旧挥手（wave-hello / wave-hello-pingpong）暂时停接线。
      // 键与素材保留；不播序列、不进欢迎池；日后另议场景再接。
      welcomeBack: (options = {}) => {
        console.info(
          '[EmotionController] welcomeBack parked — wave hello unwired (2026-08-02)'
        );
        if (typeof options.onComplete === 'function') {
          options.onComplete('welcomeBack');
        }
      },

      // Collections 挥手：珍藏面板 Play / `__focusCoins.playWave`。
      // 抽屉仍不列 gesture.wave-hello。不复活 welcomeBack / 欢迎池 / 10min 自主挥手。
      collectionsWaveHello: (options = {}) => {
        this._playCompanionSequenceOnce('waveHello', options, {
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },

      // 魔法书阅读（已烘焙帧，产品路径正放一次、无倒放）。
      // 2026-08-05：冷启动回 Idle 改 ~1s CapCut（用户书面：硬切缺叠化）。
      magicBookReading: (options = {}) => {
        this._playCompanionSequenceOnce('magicBookReading', options, {
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },

      // Honesty≥30 试验：金环合掌金沙（已烘焙 pingpong）→ CapCut Idle。
      goldenHaloPalms: (options = {}) => {
        this._playCompanionSequenceOnce('goldenHaloPalms', options, {
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },

      // 点头致意：素材保留；靠近区默认不再自动触发（2026-07-19）。
      // 2026-08-01：末帧已是坐姿泥印，与 Idle 差主要在睁/闭眼（CapCut 叠化即可）；
      // 勿加 pingpong——倒放会再点一次头，观感更差。
      // 调试面板 / 欢迎池可播；播完回归 idle-breathing。
      nodGreeting: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] nodGreeting: spritePlayer 未接入，跳过（占位）'
          );
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const started = this.spritePlayer.play(
          'nodGreeting',
          this._oneShotPlayOpts(options, 'nodGreeting')
        );
        if (!started) {
          this._finishOneShot(options, 'nodGreeting');
        }
      },

      // 静止好奇：改用 blink-smile（更近坐禅姿态）。进出统一 CapCut 1s（防闪白）。
      curiousTilt: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] curiousTilt: spritePlayer 未接入，跳过'
          );
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const started = this.spritePlayer.play(
          'blinkSmile',
          this._oneShotPlayOpts(
            {
              ...options,
              loop: false,
              loopMode: 'none',
              crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
              returnCrossFadeMs:
                options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
              freezeUntilCrossFadeEnds:
                options.freezeUntilCrossFadeEnds !== false
            },
            'blinkSmile'
          )
        );
        if (!started) {
          this._finishOneShot(options, 'blinkSmile');
        }
      },

      // —— 调试专用 ——
      tPose: () => {
        this._leaveIdleBaseline();
        this.poseManager.setCanvasHidden?.(false);
        this.poseManager.setPose(POSE_KEYS.T_POSE);
      },
      t_Pose: () => {
        this._leaveIdleBaseline();
        this.poseManager.setCanvasHidden?.(false);
        this.poseManager.setPose(POSE_KEYS.T_POSE);
      },

      // —— 动态效果层开关（options.enabled，默认 true）——
      breathing: (options = {}) => {
        const enabled = options.enabled !== false;
        this.dynamicMotion.setBreathingEnabled(enabled);
      },
      rotation: (options = {}) => {
        const enabled = options.enabled !== false;
        this.dynamicMotion.setRotationEnabled(enabled);
      },
      hover: (options = {}) => {
        const enabled = options.enabled !== false;
        this.dynamicMotion.setHoverEnabled(enabled);
      },
      eyeTracking: () => {
        // 已废弃：实时瞳孔跟随鼠标；原因见 CORE_LOOP.md。保留键以免旧调用报未知。
      },

      // 眨眼微表情：单次 blink-smile；正式路径回 Idle/Smiling，调试 holdPose 定格末帧。
      blink: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn('[EmotionController] blink: spritePlayer 未接入，跳过');
          return;
        }
        const returnKey =
          this._currentEmotionKey === 'smiling' ? 'smiling' : 'idle';
        this._leaveIdleBaseline();
        this._use2DMainline();
        const holdPose = Boolean(options.holdPose);
        const callerOnComplete =
          typeof options.onComplete === 'function' ? options.onComplete : null;
        const started = this.spritePlayer.play('blinkSmile', {
          ...options,
          loop: false,
          loopMode: 'none',
          holdLastFrame: holdPose ? true : options.holdLastFrame,
          onComplete: () => {
            callerOnComplete?.('blinkSmile');
            if (!holdPose) {
              this.playEmotion(returnKey, {
                crossFadeMs: CAPCUT_DISSOLVE_MS,
                freezeUntilCrossFadeEnds: true
              });
            }
          }
        });
        if (!started) {
          callerOnComplete?.('blinkSmile');
          if (!holdPose) {
            this.playEmotion(returnKey, {
              crossFadeMs: CAPCUT_DISSOLVE_MS,
              freezeUntilCrossFadeEnds: true
            });
          }
        }
      },
      // Honesty Check-in / 长离回前台苏醒：睡态 → 揭毯/卸斗篷 → 定格坐禅（暂不接金光/halo）。
      // 优先匹配本轮 `_activeCloakVariant`；否则约 50/50 classic vs starlight。
      // 2026-08-04：已删除未接线调试键 wakeUp（伸懒腰末帧闭眼）；舒展提醒仍走 stretchReminder。
      dormantWake: (options = {}) => {
        this._leaveIdleBaseline({ clear: false });
        this.dynamicMotion.setBreathingEnabled(true);

        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] dormantWake: spritePlayer 未接入，回落 idle'
          );
          this._scheduleFallbackOneShot(2800, () => {
            this._finishOneShot(options, 'dormantWake');
          });
          return;
        }

        this._use2DMainline();
        const variant = normalizeCloakVariant(
          options.cloakVariant ??
            this._activeCloakVariant ??
            pickCloakVariant()
        );
        const sequenceName = dormantWakeSequenceKey(variant);
        const started = this.spritePlayer.play(
          sequenceName,
          this._oneShotPlayOpts(
            {
              ...options,
              crossFadeMs:
                Number(options.crossFadeMs) || DORMANT_WAKE_CROSS_FADE_MS
            },
            'dormantWake'
          )
        );
        if (!started) {
          this._finishOneShot(options, 'dormantWake');
        }
      },

      // Honesty 唤醒后的奖励：halo 引入 → 光环呼吸循环，直到下一情绪打断。
      haloBreathing: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] haloBreathing: spritePlayer 未接入，回落 idle'
          );
          this.playEmotion('idle');
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const callerOnComplete =
          typeof options.onComplete === 'function' ? options.onComplete : null;
        const crossFadeMs = Number(options.crossFadeMs) || 0;
        const started = this.spritePlayer.play('haloBreathingIntro', {
          crossFadeMs,
          onComplete: () => {
            this.spritePlayer.play('haloBreathingLoop');
            callerOnComplete?.('haloBreathing');
          }
        });
        if (!started) {
          this.playEmotion('idle');
          callerOnComplete?.('haloBreathing');
        }
      },
      snoringZZZ: unimplemented('snoringZZZ'),
      snoringZzz: unimplemented('snoringZZZ'),

      // —— 互动反应占位（PointerInteraction 刺激 → 待接 PNG 序列）——
      lookAtCursor: pendingInteraction('lookAtCursor'),
      smileSquint: pendingInteraction('smileSquint'),
      petHead: pendingInteraction('petHead'),
      dizzyBlink: pendingInteraction('dizzyBlink'),

      // Honesty 短补登 / 切语 English / Re-focus：同源 nod-bow。
      // 须与 IntentionSet 同契约：pingpong×1（正放鞠躬→倒放回坐姿）+ CapCut 回 Idle；
      // 仅正放会卡在鞠躬末帧，无法接 idle。
      // subtype `activeRecoverCooldown`（FB-01）：截短 nodBowMicro，幅度小于完整鞠躬。
      mindfulAcknowledge: (options = {}) => {
        const sequenceName =
          options.subtype === 'activeRecoverCooldown' ? 'nodBowMicro' : 'nodBow';
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] mindfulAcknowledge: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, sequenceName);
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const started = this.spritePlayer.play(
          sequenceName,
          this._oneShotPlayOpts(
            {
              ...options,
              loop: true,
              loopMode: 'pingpong',
              maxCycles: 1,
              crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
              freezeUntilCrossFadeEnds:
                options.freezeUntilCrossFadeEnds !== false,
              returnCrossFadeMs:
                options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS
            },
            sequenceName
          )
        );
        if (!started) {
          this._finishOneShot(options, sequenceName);
        }
      },
      stretchReminder: (options = {}) => {
        if (!this.spritePlayer) {
          console.warn(
            '[EmotionController] stretchReminder: spritePlayer 未接入，回落 idle'
          );
          this._finishOneShot(options, 'stretchReminder');
          return;
        }
        this._leaveIdleBaseline();
        this._use2DMainline();
        const started = this.spritePlayer.play(
          'stretchReminder',
          this._oneShotPlayOpts(
            { ...options, loop: false, loopMode: 'none' },
            'stretchReminder'
          )
        );
        if (!started) {
          this._finishOneShot(options, 'stretchReminder');
        }
      },

      // Slice A′：日语切语真合十（与 intentionSet/nod 解耦）
      palmsTogether: (options = {}) => {
        this._playCompanionSequenceOnce('palmsTogether', options, {
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },

      // Honesty 长补登 / 微仪式变体：breath-halo-hq pingpong 一次后回 Idle
      breathHaloHq: (options = {}) => {
        this._playCompanionSequenceOnce('breathHaloHq', options, {
          loop: true,
          loopMode: 'pingpong',
          maxCycles: 1,
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS
        });
      },

      yawnStretch: (options = {}) => {
        this._playCompanionSequenceOnce('yawnStretch', options);
      },
      // 深夜池 / 切语 English：正放一次、无倒放；默认 ~1s CapCut Idle。
      teaDrinking: (options = {}) => {
        this._playCompanionSequenceOnce('teaDrinking', options, {
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },
      // 切语 Japanese：单程看书（≠ magicBookReading）；正放一次 → ~1s CapCut Idle。
      bookReading: (options = {}) => {
        this._playCompanionSequenceOnce('bookReading', options, {
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },
      // 禅意信使：鹦鹉飞来耳边低语 → 留羽飞走；应用内轻提醒 / 稀有完成彩蛋。
      parrotEarVisit: (options = {}) => {
        this._playCompanionSequenceOnce('parrotEarVisit', options, {
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },
      // Day1 / 久别吹花鼓励（Phase 1 Lab）：变花轻吹 → CapCut Idle。产品冷启动未接线。
      conjureFlowersBlowAway: (options = {}) => {
        this._playCompanionSequenceOnce('conjureFlowersBlowAway', options, {
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },
      // 正放 → 倒放一次（manifest 烘焙）→ 约 1s CapCut Idle（与 welcomeBack 同契约）
      earWiggleHeadTouch: (options = {}) => {
        this._playCompanionSequenceOnce('earWiggleHeadTouch', options, {
          crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
          returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
          freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
        });
      },

      // Curiosity：张望整段 p1→p4，播完 CapCut 回 Idle（不经 IdleOrchestrator）。
      // 与调试「组合试播」同不变量：离开 Idle 不清 overlay、段间硬切（避免闪白）。
      gazeLookAround: (options = {}) => {
        const chain = COMPANION_GESTURE_CHAINS.find(
          (c) => c.id === 'gazeLookAround'
        );
        const sequences = chain?.sequences ?? [
          'gazeP1CenterBlinkLeft',
          'gazeP2LeftToUp',
          'gazeP3TowardRight',
          'gazeP4RightToDown'
        ];
        this._playCompanionSequenceChainOnce(
          sequences,
          {
            ...options,
            crossFadeMs: options.crossFadeMs ?? 0,
            returnCrossFadeMs: options.returnCrossFadeMs ?? CAPCUT_DISSOLVE_MS,
            freezeUntilCrossFadeEnds:
              options.freezeUntilCrossFadeEnds !== false
          },
          'gazeLookAround'
        );
      }
    };
  }

  /**
   * Slice B 陪伴手势：播一条入库序列，结束后按 oneshot 回 Idle。
   * 抗闪对齐 `_playCompanionSequenceChainOnce` / 张望（§6.8 / §6.12 P4）：
   * - 离开 Idle：`clear: false`（保留末帧，禁止先藏 overlay）
   * - 播完默认 `holdLastFrame` 定格，供 CapCut 回 Idle 有稳定源帧
   * @param {string} sequenceName SPRITE_SEQUENCES key
   * @param {EmotionOptions} options
   * @param {object} [playExtras]
   */
  _playCompanionSequenceOnce(sequenceName, options = {}, playExtras = {}) {
    if (!this.spritePlayer) {
      console.warn(
        `[EmotionController] ${sequenceName}: spritePlayer 未接入，回落 idle`
      );
      this._finishOneShot(options, sequenceName);
      return;
    }
    this._leaveIdleBaseline({ clear: false });
    this._use2DMainline();
    const started = this.spritePlayer.play(
      sequenceName,
      this._oneShotPlayOpts(
        {
          ...options,
          loop: false,
          loopMode: 'none',
          ...playExtras,
          // 默认定格末帧；显式 false 或 holdPose 路径仍由 _oneShotPlayOpts 收敛
          holdLastFrame:
            options.holdLastFrame ?? playExtras.holdLastFrame ?? true
        },
        sequenceName
      )
    );
    if (!started) {
      console.warn(
        `[EmotionController] ${sequenceName}: sprite play() 未启动，回落收尾`
      );
      this._finishOneShot(options, sequenceName);
    }
  }

  /**
   * 多段陪伴链：对齐调试 `_playDebugSequenceChain` 的抗闪契约，再按 oneshot 回 Idle。
   * - 离开 Idle：`clear: false`（保留末帧，禁止先藏 overlay）
   * - 段间：默认硬切 `crossFadeMs: 0`（p1→p4 设计为可硬接；微叠化易闪白）
   * - 末段：`holdLastFrame` 定格，供 CapCut 回 Idle 有稳定源帧
   * @param {ReadonlyArray<string>} sequences
   * @param {EmotionOptions} options
   * @param {string} tag
   */
  _playCompanionSequenceChainOnce(sequences, options = {}, tag = 'chain') {
    if (!this.spritePlayer || !sequences.length) {
      this._finishOneShot(options, tag);
      return;
    }
    this._leaveIdleBaseline({ clear: false });
    this._use2DMainline();
    const entryMs = Number.isFinite(Number(options.crossFadeMs))
      ? Number(options.crossFadeMs)
      : 0;
    let i = 0;
    const playNext = () => {
      if (i >= sequences.length) {
        this._finishOneShot(options, tag);
        return;
      }
      const idx = i;
      const name = sequences[i++];
      const isLast = i >= sequences.length;
      const started = this.spritePlayer.play(name, {
        loop: false,
        loopMode: 'none',
        holdLastFrame: isLast,
        // 段间一律硬切；仅首段可用 options.crossFadeMs（默认 0）
        crossFadeMs: idx === 0 ? entryMs : 0,
        freezeUntilCrossFadeEnds: true,
        onComplete: playNext
      });
      if (!started) {
        this._finishOneShot(options, tag);
      }
    };
    playNext();
  }

  /** 2D 主线：隐藏 3D canvas，避免透明精灵后露出垫底老虎。 */
  _use2DMainline() {
    this.poseManager.setCanvasHidden?.(true);
  }

  /** 离开基础坐姿 / 持续 2D 态前：取消 idle 调度并让出 overlay。 */
  _leaveIdleBaseline({ clear = true } = {}) {
    if (this.idleOrchestrator?.isActive()) {
      this.idleOrchestrator.stop({ clear });
      return;
    }
    if (this.spritePlayer) {
      this.spritePlayer.stop({ clear });
    }
  }

  _applyIdleOrchestratorTimingForMode() {
    const orchestrator = this.idleOrchestrator;
    if (!orchestrator || typeof orchestrator.setTiming !== 'function') return;
    const timing = this._confideListeningActive
      ? CONFIDE_LISTENING_IDLE_TIMING
      : DEFAULT_IDLE_ORCHESTRATOR_TIMING;
    orchestrator.setTiming(timing);
  }

  /**
   * T38 · Confide open: open-eye listening baseline (not global idle change).
   * @param {EmotionOptions} [options]
   */
  enterConfideListeningBaseline(options = {}) {
    this._confideListeningActive = true;
    this._applyIdleOrchestratorTimingForMode();
    this.playEmotion('idle', {
      restart: true,
      crossFadeMs: options.crossFadeMs ?? CAPCUT_DISSOLVE_MS,
      freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
    });
  }

  /**
   * T38 · Confide close: immediate closed-eye default idle.
   */
  leaveConfideListeningBaseline() {
    this._confideListeningActive = false;
    this._applyIdleOrchestratorTimingForMode();
    this.playEmotion('idle', {
      restart: true,
      crossFadeMs: 0,
      freezeUntilCrossFadeEnds: false
    });
  }

  isConfideListeningBaselineActive() {
    return this._confideListeningActive;
  }

  /**
   * @param {EmotionOptions} [options]
   */
  _returnToIdleBaseline(options = {}) {
    this._applyIdleOrchestratorTimingForMode();
    const raw = options.returnCrossFadeMs;
    const crossFadeMs =
      raw === 0 || raw === '0'
        ? 0
        : Number.isFinite(Number(raw))
          ? Number(raw)
          : CAPCUT_DISSOLVE_MS;
    if (crossFadeMs > 0) {
      this.playEmotion('idle', {
        restart: true,
        crossFadeMs,
        freezeUntilCrossFadeEnds: options.freezeUntilCrossFadeEnds !== false
      });
    } else {
      this.playEmotion('idle', { restart: true, crossFadeMs: 0 });
    }
  }

  /**
   * MilestoneGlow 烧录特效（金辉蝴蝶 / 琉璃星石）在帧中；末帧按固定时长停留后直接完成。
   * @param {() => void} onComplete
   */
  _holdMilestoneLastFrame(onComplete) {
    this._cancelMilestoneHold();
    const token = ++this._milestoneHoldToken;
    this._milestoneHoldTimer = globalThis.setTimeout(() => {
      if (token !== this._milestoneHoldToken) return;
      this._milestoneHoldTimer = null;
      onComplete();
    }, MILESTONE_GLOW_HOLD_MS);
  }

  _cancelMilestoneHold() {
    this._milestoneHoldToken += 1;
    if (this._milestoneHoldTimer !== null) {
      globalThis.clearTimeout(this._milestoneHoldTimer);
      this._milestoneHoldTimer = null;
    }
  }

  _scheduleFallbackOneShot(delayMs, callback) {
    this._cancelFallbackOneShot();
    const gen = this._playGeneration;
    const setTimer =
      typeof window !== 'undefined' && typeof window.setTimeout === 'function'
        ? window.setTimeout.bind(window)
        : globalThis.setTimeout.bind(globalThis);
    this._fallbackOneShotTimer = setTimer(() => {
      this._fallbackOneShotTimer = null;
      if (gen !== this._playGeneration) return;
      callback();
    }, delayMs);
  }

  _cancelFallbackOneShot() {
    if (this._fallbackOneShotTimer !== null) {
      const clearTimer =
        typeof window !== 'undefined' &&
        typeof window.clearTimeout === 'function'
          ? window.clearTimeout.bind(window)
          : globalThis.clearTimeout.bind(globalThis);
      clearTimer(this._fallbackOneShotTimer);
      this._fallbackOneShotTimer = null;
    }
  }

  dispose() {
    this._playGeneration += 1;
    this._cancelMilestoneHold();
    this._cancelFallbackOneShot();
  }

  /**
   * 一次性序列收尾：正式路径回落 idle；调试 holdPose 时定格末帧、不硬切默认闭目。
   * 默认 CapCut 式叠代溶解（见 CAPCUT_DISSOLVE_MS）；硬切传 `0`
   *（仅设计为无需转场的衔接，如 gaze 段间 / Idle 闭目↔睁眼弧）。
   * @param {EmotionOptions} options
   * @param {string} [tag]
   */
  _finishOneShot(options, tag) {
    if (typeof options.onComplete === 'function') {
      options.onComplete(tag);
    }
    if (!options.holdPose) {
      this._returnToIdleBaseline(options);
    }
  }

  /**
   * 合并 holdPose → holdLastFrame，供 SpriteSequencePlayer 定格末帧。
   * @param {EmotionOptions} options
   * @param {string} tag
   */
  _oneShotPlayOpts(options, tag) {
    const holdPose = Boolean(options.holdPose);
    return {
      ...options,
      holdLastFrame: holdPose ? true : (options.holdLastFrame ?? true),
      onComplete: () => this._finishOneShot(options, tag)
    };
  }

  /**
   * 统一情绪播放入口。
   * @param {string} emotionKey EMOTION_BIBLE 标识符（如 'idle' / 'Idle' / 'incenseComplete'）
   * @param {EmotionOptions} [options]
   * @returns {boolean} 是否找到并执行了实现（占位也算成功执行）
   */
  playEmotion(emotionKey, options = {}) {
    const key = normalizeEmotionKey(emotionKey);
    const impl = this._implementations[key];

    if (!impl) {
      console.warn(
        `[EmotionController] 未知情绪 "${emotionKey}"（规范化: "${key}"），已忽略`
      );
      return false;
    }

    if (key !== 'milestoneGlow') {
      this._cancelMilestoneHold();
    }
    // 叠加层开关及非模态提醒不抢占「当前基底情绪」记录
    const updatesCurrentKey =
      key !== 'breathing' &&
      key !== 'rotation' &&
      key !== 'hover' &&
      key !== 'eyeTracking' &&
      key !== 'mindfulAcknowledge' &&
      key !== 'stretchReminder' &&
      key !== 'incenseComplete';
    if (updatesCurrentKey) {
      this._cancelFallbackOneShot();
    }
    const gen = updatesCurrentKey
      ? ++this._playGeneration
      : this._playGeneration;
    if (BAKED_EFFECT_EMOTIONS.has(key)) {
      this._runtimeGlowSuppressed = true;
    } else if (!RUNTIME_GLOW_NEUTRAL_KEYS.has(key)) {
      this._runtimeGlowSuppressed = false;
    }

    // Honesty 睡醒定格末帧后，任何下一情绪默认加长交叉淡入，避免硬切。
    const leavingDormantWake =
      this._currentEmotionKey === 'dormantWake' && key !== 'dormantWake';
    const playOptions = leavingDormantWake
      ? {
          ...options,
          crossFadeMs:
            options.crossFadeMs ?? LEAVE_DORMANT_WAKE_CROSS_FADE_MS
        }
      : options;

    impl(playOptions);
    if (updatesCurrentKey && this._playGeneration === gen) {
      this._currentEmotionKey = key;
    }
    return true;
  }

  /** @returns {string | null} */
  getCurrentEmotionKey() {
    return this._currentEmotionKey;
  }

  /**
   * 调试「Honesty唤醒」：打开补登时长 UI，而不是直接播 dormantWake。
   * @param {(() => void) | null} handler
   */
  setDebugHonestyWakeHandler(handler) {
    this._debugHonestyWake =
      typeof handler === 'function' ? handler : null;
  }

  /**
   * Phase 2a Lab：调试播变花时浮现鼓励气泡（不进产品冷启动）。
   * @param {((opts?: { bilingual?: boolean }) => void) | null} handler
   */
  setFlowerBlowLabBubbleHandler(handler) {
    this._flowerBlowLabBubble =
      typeof handler === 'function' ? handler : null;
  }

  /** @returns {boolean} 已烧录叙事光效播放期是否应关闭常规实时金光。 */
  shouldSuppressRuntimeGlow() {
    return this._runtimeGlowSuppressed;
  }

  /**
   * 调试面板：情绪入口 + **全部入库** `SPRITE_SEQUENCES` 逐条试播。
   * 3D DynamicMotion 仅奖励柜，不在此暴露。
   * @param {HTMLElement} container
   */
  createDebugUI(container) {
    const emotionButtons = [
      { key: 'idle', label: '坐禅闭眼' },
      { key: 'sleeping', label: '睡着了' },
      { key: 'smiling', label: '坐禅微笑' },
      { key: 'riseStretchCasual', label: 'Rise伸懒腰(正式)' },
      { key: 'blinkBreathe', label: '眨眼深呼吸(调试)' },
      { key: 'celebrating', label: '庆祝(随机v1/v2)' },
      { key: 'intentionSet', label: 'Choose点头确认' },
      { key: 'tPose', label: 'T-Pose' },
      { key: 'incenseComplete', label: '一炷香完成' },
      { key: 'milestoneGlow', label: '里程碑金辉' },
      { key: 'milestoneGlowStar', label: '里程碑琉璃星石' },
      { key: 'sessionComplete', label: '完成摆尾' },
      // welcomeBack / 挥手：2026-08-02 暂时停接线，勿再挂情绪入口
      { key: 'magicBookReading', label: '魔法书阅读(开场试)' },
      { key: 'bookReading', label: '单程看书(日语切语)' },
      { key: 'parrotEarVisit', label: '鹦鹉耳边造访(信使)' },
      { key: 'conjureFlowersBlowAway', label: '变花吹散+气泡(Lab)' },
      { key: 'conjureFlowersBlowAwayLocale', label: '变花气泡·跟locale(Lab)' },
      { key: 'goldenHaloPalms', label: '金环合掌(长补登试)' },
      { key: 'nodGreeting', label: '点头致意' },
      { key: 'curiousTilt', label: '静止眨眼' },
      { key: 'mindfulAcknowledge', label: '正念点头鞠躬' },
      { key: 'stretchReminder', label: '两小时舒展' },
      { key: 'blink', label: '眨眼' },
      { key: 'dormantWake', label: 'Honesty唤醒(流程)' },
      { key: 'haloBreathing', label: '光环呼吸奖励' }
    ];

    /** @type {Record<string, string>} */
    const sequenceLabels = {
      idleBreathing: 'idle-breathing',
      idleEyeGlance: 'idle-eye-glance 一瞥',
      gazeP1CenterBlinkLeft: 'gaze-p1 中→眨→左',
      gazeP2LeftToUp: 'gaze-p2 左→上',
      gazeP3TowardRight: 'gaze-p3 转向右',
      gazeP4RightToDown: 'gaze-p4 右→下',
      yawnStretch: 'yawn-stretch 哈欠',
      teaDrinking: 'tea-drinking 喝茶',
      bookReading: 'book-reading 单程看书',
      parrotEarVisit: 'parrot-ear-visit-feather 鹦鹉信使',
      conjureFlowersBlowAway: 'conjure-flowers-blow-away 变花吹散(Lab)',
      earWiggleHeadTouch: 'ear-wiggle 摇耳摸头',
      riseStretchCasual: 'rise-stretch-casual Rise伸懒腰',
      blinkBreathe: 'blink-breathe 眨眼深呼吸',
      waveHello: 'wave-hello 挥手(珍藏点播)',
      waveHelloWelcome: 'wave-hello 欢迎旧(停接线·仅素材)',
      waveHelloPingpong: 'wave-hello-pingpong(停接线·仅素材)',
      magicBookReading: 'magic-book-reading 魔法书',
      goldenHaloPalms: 'golden-halo-palms 金环合掌',
      celebrateDance: 'celebrate-dance v1',
      celebrateDanceV2: 'celebrate-dance-v2',
      milestoneGlow: 'milestone-glow',
      milestoneGlowStar: 'meditation-star-reward 琉璃星石',
      breathHaloHq: 'breath-halo-hq 备选',
      palmsTogether: 'palms-together 合十(调试)',
      intentionNod: 'intention-nod Choose点头',
      lotusFrontRising: 'lotus-front-rising',
      lotusChestHalo: 'lotus-chest-halo',
      haloSmileBreathBow: '光环微笑深呼吸鞠躬 (试播)',
      lotusRisingHalo: '莲花升起+脑后金光环 (试播)',
      magicGoldenStars: '双爪魔法金星 (试播)',
      sessionComplete: 'session-complete',
      nodBow: 'nod-bow',
      nodBowMicro: 'nod-bow 冷却微点头',
      stretchReminder: 'stretch-reminder',
      sleeping: 'sleeping',
      cloakSleep: 'cloak-sleep 披毯入睡(经典)',
      dormantWake: 'cloak-sleep 倒放唤醒(经典)',
      starlightCloakSleep: 'starlight-cloak-sleep v5 正放(试播)',
      starlightSleeping: 'starlight-cloak-sleep v5 睡循环(试播)',
      starlightDormantWake: 'starlight-cloak-wake v5 苏醒(试播)',
      haloBreathingIntro: 'halo-breathing intro',
      haloBreathingLoop: 'halo-breathing loop',
      haloBreathingPingpong: 'halo-breathing pingpong',
      blinkSmile: 'blink-smile',
      nodGreeting: 'nod-greeting',
      tiltThink: 'tilt-think'
    };

    const group = document.createElement('div');
    group.id = 'emotion-debug-ui';
    group.style.cssText =
      `position:fixed;top:12px;right:12px;z-index: ${Z.DEV};display:flex;flex-direction:column;gap:6px;pointer-events:auto;max-height:calc(100vh - 24px);overflow-y:auto;padding-bottom:8px;`;

    const addSectionLabel = (text) => {
      const el = document.createElement('div');
      el.style.cssText =
        'max-width:168px;font-size:10px;line-height:1.35;color:#8b7355;margin-top:8px;font-weight:600;';
      el.textContent = text;
      group.appendChild(el);
    };

    const btnCss =
      'padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #8b2e2e;background:#fff;color:#2c1f14;border-radius:4px;text-align:left;';
    const assetBtnCss =
      'padding:6px 10px;font-size:11px;cursor:pointer;border:1px solid #8b7355;background:#fffaf3;color:#2c1f14;border-radius:4px;text-align:left;';

    addSectionLabel('情绪入口');
    emotionButtons.forEach(({ key, label }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.dataset.emotionKey = key;
      btn.style.cssText = btnCss;

      btn.addEventListener('click', () => {
        if (key === 'dormantWake' && typeof this._debugHonestyWake === 'function') {
          this._debugHonestyWake();
          return;
        }
        // Phase 2a Lab：变花 + 鼓励气泡（默认双语首次预览；locale 钮跟当前语言）
        if (
          key === 'conjureFlowersBlowAway' ||
          key === 'conjureFlowersBlowAwayLocale'
        ) {
          const bilingual = key === 'conjureFlowersBlowAway';
          this.playEmotion('conjureFlowersBlowAway');
          if (typeof this._flowerBlowLabBubble === 'function') {
            this._flowerBlowLabBubble({ bilingual });
          }
          return;
        }
        // earWiggle：须验正+倒一次后约 1s CapCut 回 Idle；勿点入库同名（holdLastFrame、无叠化）。
        const opts = DEBUG_HOLD_POSE_EMOTION_KEYS.has(key)
          ? { holdPose: true }
          : {};
        if (key === 'idle') opts.restart = true;

        if (key === 'incenseComplete') {
          this.playEmotion('incenseComplete');
          return;
        }
        if (key === 'milestoneGlow' && this.spritePlayer) {
          btn.disabled = true;
          void this.spritePlayer
            .preload(['milestoneGlow'])
            .then(() => this.playEmotion('milestoneGlow', opts))
            .catch((error) => {
              console.warn(
                '[EmotionController] milestoneGlow 调试素材预加载失败',
                error
              );
            })
            .finally(() => {
              btn.disabled = false;
            });
          return;
        }
        // 情绪入口快捷键：同 MilestoneGlow emotion，强制星石变体（不等 streak-21）
        if (key === 'milestoneGlowStar' && this.spritePlayer) {
          btn.disabled = true;
          void this.spritePlayer
            .preload(['milestoneGlowStar'])
            .then(() =>
              this.playEmotion('milestoneGlow', {
                ...opts,
                sequenceName: 'milestoneGlowStar',
                milestoneNodeId: 'streak-21'
              })
            )
            .catch((error) => {
              console.warn(
                '[EmotionController] milestoneGlowStar 调试素材预加载失败',
                error
              );
            })
            .finally(() => {
              btn.disabled = false;
            });
          return;
        }
        this.playEmotion(key, opts);
      });

      group.appendChild(btn);
    });

    const previewHint = document.createElement('div');
    previewHint.style.cssText =
      'max-width:168px;font-size:10px;line-height:1.35;color:#8b7355;margin-top:2px;';
    previewHint.textContent =
      '姿态预览：不连贯则定格末帧。点「坐禅闭眼」回呼吸×5→眨眼。候选手势用下方「入库素材 / 组合试播」，勿经 Idle 随机池。';
    group.appendChild(previewHint);

    addSectionLabel('入库素材（逐条试播）');
    const assetHint = document.createElement('div');
    assetHint.style.cssText =
      'max-width:168px;font-size:10px;line-height:1.35;color:#8b7355;';
    assetHint.textContent =
      '对照抠图：点哪条播哪条，播完定格。**不会**先切回闭目呼吸（避免假闪）。';
    group.appendChild(assetHint);

    const sequenceNames = Object.keys(SPRITE_SEQUENCES);
    sequenceNames.forEach((name) => {
      const def = SPRITE_SEQUENCES[name];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = sequenceLabels[name] ?? `${def.animation} (${name})`;
      btn.dataset.sequenceKey = name;
      btn.style.cssText = assetBtnCss;
      btn.addEventListener('click', () => {
        this._playDebugSequence(name, btn);
      });
      group.appendChild(btn);
    });

    addSectionLabel('组合试播（多段衔接·定格）');
    const chainHint = document.createElement('div');
    chainHint.style.cssText =
      'max-width:168px;font-size:10px;line-height:1.35;color:#8b7355;';
    chainHint.textContent =
      '张望整段链式试播：离开 Idle 后连续播，末帧定格。不自动、不回呼吸（避免闭目帧一闪）。';
    group.appendChild(chainHint);

    COMPANION_GESTURE_CHAINS.forEach(({ id, label, sequences }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.dataset.gestureChain = id;
      btn.style.cssText = assetBtnCss;
      btn.addEventListener('click', () => {
        this._playDebugSequenceChain(sequences, btn);
      });
      group.appendChild(btn);
    });

    container.appendChild(group);
    return group;
  }

  /**
   * 调试：直接播一条 SPRITE_SEQUENCES，便于验收抠图/衔接。
   * 离开 Idle 基底后播放；**不**先 restart 闭目呼吸（避免假闪）。
   * @param {string} sequenceName
   * @param {HTMLButtonElement} [btn]
   */
  _playDebugSequence(sequenceName, btn) {
    if (!this.spritePlayer) {
      console.warn('[EmotionController] spritePlayer 未接入，无法试播素材');
      return;
    }
    const def = SPRITE_SEQUENCES[sequenceName];
    if (!def) {
      console.warn(`[EmotionController] 未知序列 "${sequenceName}"`);
      return;
    }

    this._leaveIdleBaseline({ clear: false });
    this._use2DMainline();

    const run = () => {
      const loopMode = def.loopMode ?? 'none';
      // pingpong / forward 清单：按定义循环试播（如 breath-halo-hq、blink-breathe）
      if (loopMode === 'pingpong' || loopMode === 'forward') {
        const playOpts = {
          loop: true,
          loopMode,
          holdLastFrame: false,
          crossFadeMs: 0
        };
        // 清单声明有限轮次（def.maxCycles，如 magicGoldenStars 单轮 pingpong）：
        // 透传 maxCycles，播完回呼吸待机；未声明的循环素材仍按定义无限循环试播。
        const defMaxCycles = Number(def.maxCycles);
        if (Number.isFinite(defMaxCycles) && defMaxCycles > 0) {
          playOpts.maxCycles = defMaxCycles;
          playOpts.onComplete = () => this._returnToIdleBaseline({ returnCrossFadeMs: 0 });
        }
        this.spritePlayer.play(sequenceName, playOpts);
      } else {
        this.spritePlayer.play(sequenceName, {
          loop: false,
          loopMode: 'none',
          holdLastFrame: true,
          // 调试切条：短淡入即可；0 可避免与闭目基底叠闪
          crossFadeMs: 0
        });
      }
      this._currentEmotionKey = `debug:${sequenceName}`;
    };

    if (def.preload === false) {
      if (btn) btn.disabled = true;
      void this.spritePlayer
        .preload([sequenceName])
        .then(run)
        .catch((error) => {
          console.warn(
            `[EmotionController] 预加载 ${sequenceName} 失败`,
            error
          );
        })
        .finally(() => {
          if (btn) btn.disabled = false;
        });
      return;
    }
    run();
  }

  /**
   * 调试：连续播多段序列，末帧定格；不回 Idle 呼吸（避免闭目帧闪一下）。
   * @param {ReadonlyArray<string>} sequences
   * @param {HTMLButtonElement} [btn]
   */
  _playDebugSequenceChain(sequences, btn) {
    if (!this.spritePlayer) {
      console.warn('[EmotionController] spritePlayer 未接入，无法试播组合');
      return;
    }
    const list = [...sequences].filter((name) => SPRITE_SEQUENCES[name]);
    if (list.length === 0) return;

    this._leaveIdleBaseline({ clear: false });
    this._use2DMainline();

    const needsPreload = list.filter(
      (name) => SPRITE_SEQUENCES[name]?.preload === false
    );

    const playAt = (index) => {
      const name = list[index];
      const isLast = index >= list.length - 1;
      this.spritePlayer.play(name, {
        loop: false,
        loopMode: 'none',
        holdLastFrame: true,
        crossFadeMs: 0,
        onComplete: isLast
          ? undefined
          : () => {
              playAt(index + 1);
            }
      });
      this._currentEmotionKey = `debug-chain:${list.join('+')}`;
    };

    const start = () => playAt(0);

    if (needsPreload.length > 0) {
      if (btn) btn.disabled = true;
      void this.spritePlayer
        .preload(needsPreload)
        .then(start)
        .catch((error) => {
          console.warn('[EmotionController] 组合预加载失败', error);
        })
        .finally(() => {
          if (btn) btn.disabled = false;
        });
      return;
    }
    start();
  }
}

/** 导出常量便于上层/测试引用（与 Bible 对齐的 camelCase 键） */
export const EMOTION_KEYS = Object.freeze({
  IDLE: 'idle',
  SLEEPING: 'sleeping',
  SMILING: 'smiling',
  BLINK_BREATHE: 'blinkBreathe',
  RISE_STRETCH_CASUAL: 'riseStretchCasual',
  CELEBRATING: 'celebrating',
  INTENTION_SET: EMOTIONS.intentionSet,
  INCENSE_COMPLETE: 'incenseComplete',
  MILESTONE_GLOW: EMOTIONS.milestoneGlow,
  SESSION_COMPLETE: EMOTIONS.sessionComplete,
  WELCOME_BACK: 'welcomeBack',
  COLLECTIONS_WAVE_HELLO: 'collectionsWaveHello',
  MAGIC_BOOK_READING: 'magicBookReading',
  BOOK_READING: 'bookReading',
  PARROT_EAR_VISIT: 'parrotEarVisit',
  CONJURE_FLOWERS_BLOW_AWAY: 'conjureFlowersBlowAway',
  GOLDEN_HALO_PALMS: 'goldenHaloPalms',
  DORMANT_WAKE: 'dormantWake',
  CLOAK_SLEEP: 'cloakSleep',
  HALO_BREATHING: 'haloBreathing',
  BLINK: 'blink',
  BREATHING: 'breathing',
  ROTATION: 'rotation',
  HOVER: 'hover',
  EYE_TRACKING: 'eyeTracking',
  SNORING_ZZZ: 'snoringZZZ',
  T_POSE: 'tPose',
  LOOK_AT_CURSOR: 'lookAtCursor',
  NOD_GREETING: 'nodGreeting',
  SMILE_SQUINT: 'smileSquint',
  PET_HEAD: 'petHead',
  DIZZY_BLINK: 'dizzyBlink',
  CURIOUS_TILT: 'curiousTilt',
  MINDFUL_ACKNOWLEDGE: EMOTIONS.mindfulAcknowledge,
  STRETCH_REMINDER: EMOTIONS.stretchReminder,
  PALMS_TOGETHER: 'palmsTogether',
  BREATH_HALO_HQ: 'breathHaloHq',
  YAWN_STRETCH: 'yawnStretch',
  TEA_DRINKING: 'teaDrinking',
  EAR_WIGGLE_HEAD_TOUCH: 'earWiggleHeadTouch',
  GAZE_LOOK_AROUND: 'gazeLookAround'
});
