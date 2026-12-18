/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 使用用户本地时区生成自然日键，避免 UTC 日期在本地午夜附近提前换日。
 * ReminderQuota、DailyCompletion、Honesty Check-in 等共用此函数，勿各自再造一套。
 *
 * 非法输入（null / 非 Date / Invalid Date）回退到当前本地时刻，避免写出 `NaN-NaN-NaN`
 * 或抛出 TypeError 污染练习天数 / 配额日键。
 *
 * @param {Date | string | number | null | undefined} [date]
 * @returns {string} YYYY-MM-DD
 */
export function getLocalDateKey(date = new Date()) {
  let d;
  if (date instanceof Date) {
    d = date;
  } else if (date == null) {
    d = new Date();
  } else {
    d = new Date(/** @type {string | number} */ (date));
  }
  if (Number.isNaN(d.getTime())) {
    d = new Date();
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
