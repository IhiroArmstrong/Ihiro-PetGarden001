/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Incremental menu-container scroll for nightly explore.
 * Only mark exhausted when every scrollable ancestor is at maxScrollTop.
 */

/**
 * @param {{ scrollTop: number, maxScrollTop: number }[]} ancestors
 * @returns {boolean}
 */
export function ancestorsAreExhausted(ancestors) {
  return (
    Array.isArray(ancestors) &&
    ancestors.length > 0 &&
    ancestors.every((a) => a.scrollTop >= a.maxScrollTop - 1)
  );
}

/**
 * @param {import('@playwright/test').Locator} locator
 * @returns {Promise<{ reached: boolean, exhausted: boolean, steps: number }>}
 */
export async function scrollMenuContainer(locator, scrollableAncestorScrollTops) {
  const MAX_STEPS = 48;
  let steps = 0;
  for (; steps < MAX_STEPS; steps += 1) {
    const status = await locator
      .evaluate((el) => {
        const row = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        const cx = row.left + row.width / 2;
        const cy = row.top + row.height / 2;
        const centerIn = cx >= 0 && cx <= vw && cy >= 0 && cy <= vh;
        let node = el.parentElement;
        let scrolled = false;
        let canStillScroll = false;
        for (let depth = 0; depth < 8 && node; depth += 1) {
          const st = getComputedStyle(node);
          const canScroll =
            /(auto|scroll|overlay)/.test(st.overflowY) &&
            node.scrollHeight > node.clientHeight + 2;
          if (canScroll) {
            const max = Math.max(0, node.scrollHeight - node.clientHeight);
            const atEnd = node.scrollTop >= max - 1;
            const atStart = node.scrollTop <= 1;
            if (cy > vh && !atEnd) canStillScroll = true;
            if (cy < 0 && !atStart) canStillScroll = true;
            if (!centerIn) {
              const box = node.getBoundingClientRect();
              const step = Math.min(
                72,
                Math.max(28, Math.abs(row.top - box.top - 8))
              );
              if (cy > vh - 8 && !atEnd) {
                node.scrollTop = Math.min(max, node.scrollTop + step);
                scrolled = true;
                break;
              }
              if (cy < 8 && !atStart) {
                node.scrollTop = Math.max(0, node.scrollTop - step);
                scrolled = true;
                break;
              }
              if (row.top < box.top + 4 && !atStart) {
                node.scrollTop = Math.max(0, node.scrollTop - step);
                scrolled = true;
                break;
              }
              if (row.bottom > box.bottom - 4 && !atEnd) {
                node.scrollTop = Math.min(max, node.scrollTop + step);
                scrolled = true;
                break;
              }
            }
          }
          node = node.parentElement;
        }
        if (!scrolled && !centerIn) {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          scrolled = true;
        }
        return { centerIn, scrolled, canStillScroll };
      })
      .catch(() => ({
        centerIn: false,
        scrolled: false,
        canStillScroll: false
      }));
    if (status.centerIn) {
      return { reached: true, exhausted: false, steps };
    }
    if (!status.scrolled && !status.canStillScroll) {
      return { reached: false, exhausted: true, steps };
    }
  }
  const ancestors = await scrollableAncestorScrollTops(locator);
  return {
    reached: false,
    exhausted: ancestorsAreExhausted(ancestors),
    steps
  };
}
