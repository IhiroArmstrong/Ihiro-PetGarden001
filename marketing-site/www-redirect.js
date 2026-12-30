/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pages `_redirects` cannot do domain-level jumps (www → apex).
 * Both hostnames are custom domains on the same project, so www was
 * serving 200 and Safari kept a separate 4h CSS cache.
 *
 * T158: samatia.app is the product canonical. twinsology.com and the earlier
 * samatia.net host 301 there only when Pages env `SAMATIA_CANONICAL_LIVE` is
 * set — so merging does not take a live domain down before DNS + HTTPS.
 * Until then www.twinsology.com → twinsology.com and www.samatia.net →
 * samatia.net keep their previous behaviour; www.samatia.app → samatia.app
 * always.
 */

export const SAMATIA_APEX = 'samatia.app';
export const SAMATIA_LEGACY_APEX = 'samatia.net';
export const TWINSOLOGY_APEX = 'twinsology.com';

/**
 * @param {unknown} env
 * @returns {boolean}
 */
export function isSamatiaCanonicalLive(env) {
  const raw = env && typeof env === 'object' ? env.SAMATIA_CANONICAL_LIVE : '';
  return raw === true || raw === '1' || raw === 'true';
}

/**
 * @param {string} hostname
 * @param {boolean} canonicalLive
 * @returns {string | null} apex hostname to 301 onto
 */
export function marketingRedirectTargetHost(hostname, canonicalLive) {
  if (hostname === `www.${SAMATIA_APEX}`) return SAMATIA_APEX;
  if (canonicalLive) {
    if (
      hostname === TWINSOLOGY_APEX ||
      hostname === `www.${TWINSOLOGY_APEX}` ||
      hostname === SAMATIA_LEGACY_APEX ||
      hostname === `www.${SAMATIA_LEGACY_APEX}`
    ) {
      return SAMATIA_APEX;
    }
    return null;
  }
  if (hostname === `www.${SAMATIA_LEGACY_APEX}`) return SAMATIA_LEGACY_APEX;
  if (hostname === `www.${TWINSOLOGY_APEX}`) return TWINSOLOGY_APEX;
  return null;
}

/**
 * @param {Request} request
 * @param {unknown} [env]
 * @returns {Response | null}
 */
export function redirectMarketingHost(request, env) {
  const url = new URL(request.url);
  const target = marketingRedirectTargetHost(
    url.hostname,
    isSamatiaCanonicalLive(env)
  );
  if (!target) return null;
  url.hostname = target;
  url.protocol = 'https:';
  return Response.redirect(url.toString(), 301);
}

/** @deprecated use redirectMarketingHost */
export function redirectWwwToApex(request) {
  return redirectMarketingHost(request, {});
}
