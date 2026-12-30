/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  CONFIDE_MENU_LOCATION_REPLY_KEY,
  formatConfideMenuLocationReply,
  isConfideMenuLocationAsk,
  shouldHandleConfideMenuLocation
} from './confideMenuLocationAsk.js';

const FALLBACK = CONFIDE_ROUTE.FALLBACK;

describe('confideMenuLocationAsk', () => {
  it('matches English and Chinese menu location asks', () => {
    const positives = [
      'menu',
      'where is the menu',
      'Where do I find the menu?',
      'how do I open the menu',
      '菜单',
      '菜单在哪',
      '菜单从哪开'
    ];
    for (const text of positives) {
      assert.equal(isConfideMenuLocationAsk(text), true, text);
      assert.equal(
        shouldHandleConfideMenuLocation({ route: FALLBACK, text }),
        true,
        text
      );
    }
  });

  it('leaves specific feature menus to the catalog path', () => {
    for (const text of ['reminder menu', 'community menu', '壁纸菜单']) {
      assert.equal(isConfideMenuLocationAsk(text), false, text);
    }
  });

  it('formats locale key only', () => {
    assert.equal(
      formatConfideMenuLocationReply((key) => key),
      CONFIDE_MENU_LOCATION_REPLY_KEY
    );
  });
});

describe('confideMenuLocationAsk · JA residual (5173 #29)', () => {
  it('matches Japanese menu / feature / help questions', () => {
    for (const text of [
      'メニューはどこ？',
      'メニューを教えて',
      '何ができるの？',
      'なにができる？',
      'ここでは何ができるの？',
      '機能は？',
      'どんな機能があるの？',
      '使い方を教えて',
      'ヘルプ'
    ]) {
      assert.equal(isConfideMenuLocationAsk(text), true, text);
      assert.equal(
        shouldHandleConfideMenuLocation({ route: FALLBACK, text }),
        true,
        text
      );
    }
  });

  it('does not treat Japanese feature statements as menu asks', () => {
    for (const text of ['使い方がわからなくて落ち込んだ', '機能について考えすぎて疲れた']) {
      assert.equal(isConfideMenuLocationAsk(text), false, text);
    }
  });
});
