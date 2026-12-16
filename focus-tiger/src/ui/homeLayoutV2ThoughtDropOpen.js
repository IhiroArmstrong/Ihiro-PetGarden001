/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';

/** Bind right-rail Thought Drop open once Confide UI is on window. */
export function syncHomeLayoutV2ThoughtDropOpen() {
  const confideUi =
    typeof globalThis !== 'undefined' ? globalThis.__confideToYin : null;
  if (!confideUi || typeof confideUi.open !== 'function') return;
  const stores = getHomeLayoutV2Phase2IdleStores();
  if (!stores || stores.openThoughtDropFromHomeV2RightRail) return;
  stores.openThoughtDropFromHomeV2RightRail = () => {
    confideUi.open({ fromHomeV2RightRail: true });
  };
}