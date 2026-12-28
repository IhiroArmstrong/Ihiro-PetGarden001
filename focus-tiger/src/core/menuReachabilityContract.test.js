/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MENU_REACHABILITY,
  PRODUCT_IDLE_MENU_VISIBILITY,
  listMenuReachabilityRows
} from './menuReachabilityContract.js';
import { listSecondaryChromeEntries } from './idleChromeOrchestration.js';
import { wideMoreMenuGroupForProxy } from './wideMenuRadialLayout.js';
import { setPracticeBackupCloudEnabledForTests } from './practiceBackup/practiceBackupCloudEnabled.js';

describe('menuReachabilityContract', () => {
  it('covers every catalog proxy on wide and narrow Idle product=1', () => {
    for (const surface of /** @type {const} */ ([
      'wide-more',
      'narrow-drawer'
    ])) {
      const catalog = listSecondaryChromeEntries(
        surface,
        PRODUCT_IDLE_MENU_VISIBILITY
      );
      const proxies = catalog.filter((e) => e.proxy).map((e) => e.proxy);
      assert.ok(proxies.includes('art-collection'), surface);
      const rows = listMenuReachabilityRows(surface);
      assert.deepEqual(
        rows.map((r) => r.proxy),
        proxies
      );
    }
  });

  it('no longer lists default RitualFlow rows; Arrival Practice opens #arrival-practice', () => {
    const rows = listMenuReachabilityRows('wide-more');
    // T134-K3: duplicate RitualFlow rows removed from ⋯ / drawer.
    for (const proxy of [
      'ritual-morning',
      'ritual-emotional-reset',
      'ritual-work-transition'
    ]) {
      assert.equal(rows.find((r) => r.proxy === proxy), undefined, proxy);
    }
    const arrival = rows.find((r) => r.proxy === 'arrival-practice');
    assert.equal(arrival?.groupKey, 'MENU_GROUP_PRACTICE');
    assert.equal(arrival?.locked, false);
    assert.equal(arrival?.contract.kind, 'open-panel');
    assert.equal(arrival?.contract.resultSelector, '#arrival-practice');
  });

  it('treats account as the email restore open-panel when the gate is on', () => {
    const rows = listMenuReachabilityRows('wide-more');
    const account = rows.find((r) => r.proxy === 'account');
    assert.equal(account?.interactive, true);
    assert.equal(account?.contract.kind, 'open-panel');
    assert.equal(
      account?.contract.resultSelector,
      '#email-journey-restore-panel'
    );
  });

  it('omits account when tests force the cloud gate off', () => {
    setPracticeBackupCloudEnabledForTests(false);
    try {
      const rows = listMenuReachabilityRows('wide-more');
      const account = rows.find((r) => r.proxy === 'account');
      assert.equal(account, undefined);
    } finally {
      setPracticeBackupCloudEnabledForTests(true);
    }
  });

  it('maps every wide-more clickable row to a menu group for e2e walk', () => {
    const rows = listMenuReachabilityRows('wide-more');
    const clickable = rows.filter(
      (r) =>
        r.contract.kind === 'open-panel' || r.contract.kind === 'open-external'
    );
    for (const row of clickable) {
      assert.ok(
        wideMoreMenuGroupForProxy(row.proxy),
        `${row.proxy} needs WIDE_MORE_PROXY_MENU_GROUP (collapsed group hides row in menu-full-reachability)`
      );
    }
  });

  it('journey log result requires the Idle menu to hide', () => {
    assert.equal(MENU_REACHABILITY['journey-log'].menuMustHide, true);
    assert.equal(MENU_REACHABILITY['journey-log'].resultSelector, '#journey-log');
  });

  it('maps window-layout to the inner preference panel when Electron exposes the row', () => {
    assert.equal(MENU_REACHABILITY['window-layout'].kind, 'open-panel');
    assert.equal(
      MENU_REACHABILITY['window-layout'].resultSelector,
      '#window-layout-preference-panel'
    );
    const rows = listMenuReachabilityRows('wide-more', {
      ...PRODUCT_IDLE_MENU_VISIBILITY,
      windowLayoutAvailable: true
    });
    const layout = rows.find((r) => r.proxy === 'window-layout');
    assert.equal(layout?.contract.resultSelector, '#window-layout-preference-panel');
  });

  it('every open-panel mapping has a result selector', () => {
    for (const [proxy, contract] of Object.entries(MENU_REACHABILITY)) {
      if (contract.kind === 'open-panel') {
        assert.ok(
          contract.resultSelector,
          `${proxy} open-panel needs resultSelector`
        );
      }
      if (contract.kind === 'open-external') {
        assert.ok(
          contract.popupUrlIncludes,
          `${proxy} open-external needs popupUrlIncludes`
        );
      }
    }
  });
});
