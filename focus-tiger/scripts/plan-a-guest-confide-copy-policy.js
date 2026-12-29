/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Plan A option 1: guest-visible copy must not promise Confide / on-device chat is open now.
 */

/** Keys that are short labels / section titles — not purchase promises by themselves. */
export const PLAN_A_KEY_LABEL_ALLOWLIST = new Set([
  'HELP_CENTER_SECTION_COMPANION',
  'HELP_CENTER_ARTICLE_KB_FUNC_0005_TITLE',
  'HELP_CENTER_ARTICLE_KB_FUNC_0010_TITLE',
  'HELP_CENTER_ARTICLE_KB_FUNC_0016_TITLE',
  'SUPPORT_COMPANION_ADDON_TITLE',
  'SUPPORT_COMPANION_ADDON_IMG_ALT',
  'HINT_APP_PURPOSE_DESKTOP_RAM_TITLE'
]);

/** Support / unlock cards may describe purchasable Local AI companion (sale restored). */
export const PLAN_A_SUPPORT_CHECKOUT_SALE_KEYS = new Set([
  'SUPPORT_PRO_BLURB',
  'SUPPORT_PRO_BENEFIT_2',
  'SUPPORT_COMPANION_ADDON_BLURB',
  'SUPPORT_COMPANION_ADDON_CTA',
  'SUPPORT_COMPANION_ADDON_CTA_OWNED',
  'SUPPORT_COMPANION_ADDON_ERROR',
  'CONTENT_UNLOCK_COMPANION_UPSELL',
  'CONTENT_UNLOCK_COMPANION_CTA',
  'SUPPORT_WEB_LOCAL_AI_NOTE'
]);

export const PLAN_A_GUEST_COPY_KEY_PREFIXES = [
  'HELP_CENTER_',
  'HINT_APP_PURPOSE_',
  'PRIVACY_SHEET_',
  'SUPPORT_',
  'CONTENT_UNLOCK_COMPANION_'
];

/** @type {RegExp} */
export const PLAN_A_CONFIDE_TOPIC_RE =
  /confide|倾诉|コンファイド|Chat with Yin|Thought Drop|寅と話す|和阿寅聊聊|觉察一句|local ai|本机.*(倾诉|陪伴|模型|生成|和阿寅聊聊|觉察一句)|端末内.*(ai|コンパニオン|生成)|companion add-on|ai companion|unlock.*companion|companion.*unlock|向阿寅倾诉|unlock it.*yin/i;

/** @type {RegExp[]} */
export const PLAN_A_SAFE_PHRASES = [
  /not open to guests/i,
  /not open in this release/i,
  /not open yet/i,
  /not available until Confide opens/i,
  /not available until Chat with Yin opens/i,
  /checkout is paused/i,
  /intended path only/i,
  /when Confide opens/i,
  /when Chat with Yin opens/i,
  /until Chat with Yin opens/i,
  /aloud in Chat with Yin/i,
  /when it opens/i,
  /尚未对客人开放/,
  /本版本尚未开放/,
  /入口尚未开放/,
  /对客人开放后/,
  /开放后/,
  /新结账现已暂停/,
  /暂停/,
  /预期路径/,
  /ゲストに開いていません/,
  /ゲストに未公開/,
  /この版では未公開/,
  /開いた後/,
  /決済は停止/,
  /将来の経路/,
  /ゲスト向けに開くまで/,
  /寅と話すがゲストに開/i,
  /和阿寅聊聊尚未/,
  /和阿寅聊聊对客人开放后/,
  /not available in this build/i,
  /checkout is not available/i,
  /does not read them aloud in Confide/i,
  /does not read them aloud in Chat with Yin/i,
  /hides the entry by default/i,
  /入口を出しません/,
  /初期状態で入口/,
  /not a conversation/i,
  /does not write into the bubble/i,
  /one passing thought/i,
  /通りすがりの一言/,
  /觉察一句入口已开：留下一闪而过的念头就好。/,
  /fixed lines/i,
  /不是对话/,
  /不把模型现场写/,
  /一次一句/,
  /固定句/
];

/** @type {RegExp[]} */
export const PLAN_A_FORBIDDEN_WITHOUT_SAFE = [
  /after you unlock/i,
  /解锁后.*(倾诉|阿寅|本机|打开|和阿寅聊聊)/,
  /解开.*倾诉/,
  /解开.*和阿寅聊聊/,
  /confide with on-device/i,
  /Chat with Yin with on-device/i,
  /talk with yin locally/i,
  /才能在本机与阿寅倾诉/,
  /才能在本机和阿寅聊聊/,
  /話せます/,
  /open confide to yin/i,
  /open Chat with Yin/i,
  /open confide,/i,
  /打开「向阿寅倾诉」/,
  /打开「和阿寅聊聊」/,
  /Chat with Yin is ready now/i,
  /寅と話すは今すぐ使えます/,
  /unlock companion/i,
  /unlock ai companion/i,
  /解锁 ai 陪伴/i,
  /companion.*immediately/i,
  /立即使用.*倾诉/,
  /立即使用.*和阿寅聊聊/
];

/**
 * @param {string} key
 * @param {string} text
 */
export function isPlanAGuestCopyKey(key) {
  return PLAN_A_GUEST_COPY_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * @param {string} key
 * @param {string} text
 */
export function isPlanAPrivacyArchivalConfideMention(key, text) {
  if (!key.startsWith('PRIVACY_SHEET_')) return false;
  if (!PLAN_A_CONFIDE_TOPIC_RE.test(text)) return false;
  return !/\b(open|unlock|解锁|解放|现已|available now)\b/i.test(text);
}

/**
 * @param {string} text
 */
export function hasPlanASafePhrase(text) {
  return PLAN_A_SAFE_PHRASES.some((re) => re.test(text));
}

/**
 * @param {string} key
 * @param {string} text
 * @returns {{ ok: boolean, reason?: string }}
 */
export function assessPlanAGuestConfideLine(key, text) {
  const value = String(text ?? '');
  if (PLAN_A_KEY_LABEL_ALLOWLIST.has(key)) {
    return { ok: true };
  }
  if (PLAN_A_SUPPORT_CHECKOUT_SALE_KEYS.has(key)) {
    return { ok: true };
  }
  if (!isPlanAGuestCopyKey(key)) {
    return { ok: true };
  }
  if (!PLAN_A_CONFIDE_TOPIC_RE.test(value)) {
    return { ok: true };
  }
  if (isPlanAPrivacyArchivalConfideMention(key, value)) {
    return { ok: true };
  }
  if (hasPlanASafePhrase(value)) {
    const forbidden = PLAN_A_FORBIDDEN_WITHOUT_SAFE.find((re) => re.test(value));
    if (forbidden && !hasPlanASafePhrase(value)) {
      return { ok: false, reason: `forbidden phrase: ${forbidden}` };
    }
    return { ok: true };
  }
  const forbidden = PLAN_A_FORBIDDEN_WITHOUT_SAFE.find((re) => re.test(value));
  if (forbidden) {
    return { ok: false, reason: `forbidden without safe caveat: ${forbidden}` };
  }
  return {
    ok: false,
    reason: 'mentions Confide/companion without Plan A closed-to-guests caveat'
  };
}
