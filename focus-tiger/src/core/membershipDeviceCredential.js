/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Membership device credential — opaque token from confirm or OTP verify.
 * Used by cloud entitlement provider + Billing Portal; not a password.
 */

export const MEMBERSHIP_DEVICE_CREDENTIAL_KEY =
  'focus-tiger.membership-device.v1';

/**
 * @typedef {{ email: string, deviceToken: string }} MembershipDeviceCredential
 */

/**
 * @param {unknown} raw
 * @returns {MembershipDeviceCredential | null}
 */
export function normalizeMembershipDeviceCredential(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = /** @type {Record<string, unknown>} */ (raw);
  const email =
    typeof o.email === 'string' && o.email.trim() ? o.email.trim().toLowerCase() : '';
  const deviceToken =
    typeof o.deviceToken === 'string' && o.deviceToken.trim()
      ? o.deviceToken.trim()
      : '';
  if (!email || !deviceToken || deviceToken.length < 16) return null;
  return { email, deviceToken };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {MembershipDeviceCredential | null}
 */
export function readMembershipDeviceCredential(storage) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(MEMBERSHIP_DEVICE_CREDENTIAL_KEY);
    if (!raw) return null;
    return normalizeMembershipDeviceCredential(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ email?: unknown, deviceToken?: unknown } | null | undefined} cred
 */
export function writeMembershipDeviceCredential(storage, cred) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  const n = normalizeMembershipDeviceCredential(cred);
  if (!n) return false;
  try {
    storage.setItem(MEMBERSHIP_DEVICE_CREDENTIAL_KEY, JSON.stringify(n));
    if (typeof storage.getItem === 'function') {
      const readBack = storage.getItem(MEMBERSHIP_DEVICE_CREDENTIAL_KEY);
      if (!readBack) return false;
      const parsed = normalizeMembershipDeviceCredential(JSON.parse(readBack));
      if (!parsed || parsed.email !== n.email || parsed.deviceToken !== n.deviceToken) {
        return false;
      }
    }
    return true;
  } catch {
    // ignore quota / private mode
    return false;
  }
}

/**
 * Persist from confirm / verify JSON body when both fields present.
 * @param {Storage | null | undefined} storage
 * @param {unknown} body
 * @returns {boolean} true if stored
 */
export function persistMembershipDeviceCredentialFromBody(storage, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const o = /** @type {Record<string, unknown>} */ (body);
  const n = normalizeMembershipDeviceCredential({
    email: o.email,
    deviceToken: o.deviceToken
  });
  if (!n) return false;
  return writeMembershipDeviceCredential(storage, n);
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearMembershipDeviceCredential(storage) {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    storage.removeItem(MEMBERSHIP_DEVICE_CREDENTIAL_KEY);
  } catch {
    // ignore
  }
}
