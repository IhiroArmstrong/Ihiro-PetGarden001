/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 职责：localStorage 的 JSON 安全封装。
// localStorage 被禁用（隐私模式、iframe 限制等）时静默回退，不抛错、不阻断主流程。

export function getStorage(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * @param {string} key
 * @param {unknown} value
 * @returns {boolean} whether the write reached storage
 */
export function setStorage(key, value) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // 持久化不可用时放弃写入；返回 false 让调用方能区分失败（若需要）。
    return false;
  }
}
