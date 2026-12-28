/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T134-K3 · ⋯ menu ritual dedup + standalone "Arrival Practice" entry +
 * Breathing wording for the breath micro notification kind.
 */

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  ARRIVAL_PRACTICE_MENU_PROXY,
  dispatchSecondaryChromeProxy,
  listSecondaryChromeEntries,
  resolveSecondaryChromeDispatch
} from '../core/idleChromeOrchestration.js';
import { listRitualConfigs } from '../core/RitualFlow.js';
import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';

const here = dirname(fileURLToPath(import.meta.url));
const localesDir = join(here, '..', 'locales');
const slicesDir = join(localesDir, 'slices');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const slices = readdirSync(slicesDir)
  .filter((name) => name.endsWith('.json'))
  .map((filename) => ({ filename, data: readJson(join(slicesDir, filename)) }));
const dict = mergeLocalePack(
  {
    en: readJson(join(localesDir, 'en.json')),
    zh: readJson(join(localesDir, 'zh.json')),
    ja: readJson(join(localesDir, 'ja.json'))
  },
  slices
).dictionaries;

const allOn = {
  companionVisible: true,
  companionEnabled: true,
  yinCoinVisible: true,
  confideUserVisible: true,
  contemplativeInquiryVisible: true
};

const RITUAL_PROXIES = [
  'ritual-morning',
  'ritual-emotional-reset',
  'ritual-work-transition'
];

function withFakeBtnFocus(btn, fn) {
  const hadDoc = Object.hasOwn(globalThis, 'document');
  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: (id) => (id === 'btn-focus' ? btn : null)
  };
  try {
    return fn();
  } finally {
    if (hadDoc) globalThis.document = prevDoc;
    else delete globalThis.document;
  }
}

describe('T134-K3 ⋯ menu ritual dedup + Arrival Practice', () => {
  for (const surface of ['wide-more', 'narrow-drawer']) {
    it(`${surface}: lists standalone Arrival Practice in the Practice group`, () => {
      const entries = listSecondaryChromeEntries(surface, allOn);
      const idx = entries.findIndex(
        (e) => e.proxy === ARRIVAL_PRACTICE_MENU_PROXY
      );
      assert.ok(idx > 0, 'arrival-practice row missing');
      const row = entries[idx];
      assert.equal(row.labelKey, 'MORE_MENU_ARRIVAL_PRACTICE');
      assert.equal(row.handler, 'onArrivalPractice');
      assert.notEqual(row.locked, true);
      let group = null;
      for (let i = idx; i >= 0; i -= 1) {
        if (entries[i].kind === 'group-label') {
          group = entries[i].labelKey;
          break;
        }
      }
      assert.equal(group, 'MENU_GROUP_PRACTICE');
      const mine = entries.find((e) => e.proxy === 'my-practices');
      assert.ok(mine, 'my-practices row must stay');
      assert.equal(mine.labelKey, 'MY_PRACTICES_MENU_LABEL');
    });

    it(`${surface}: no ritual.menu_group and no duplicate RitualFlow rows`, () => {
      const entries = listSecondaryChromeEntries(surface, allOn);
      assert.equal(
        entries.some((e) => e.labelKey === 'ritual.menu_group'),
        false
      );
      for (const proxy of RITUAL_PROXIES) {
        assert.equal(
          entries.some((e) => e.proxy === proxy),
          false,
          proxy
        );
      }
    });
  }

  it('Arrival Practice label is trilingual in the dedicated slice', () => {
    const slice = slices.find(
      (s) => s.filename === 'ritual-menu-dedup-and-arrival-practice-rename.json'
    );
    assert.ok(slice, 'dedicated slice missing');
    assert.equal(slice.data.en.MORE_MENU_ARRIVAL_PRACTICE, 'Arrival Practice');
    assert.equal(slice.data.zh.MORE_MENU_ARRIVAL_PRACTICE, '静心抵达练习');
    assert.equal(typeof slice.data.ja.MORE_MENU_ARRIVAL_PRACTICE, 'string');
    assert.ok(slice.data.ja.MORE_MENU_ARRIVAL_PRACTICE.length > 0);
    assert.equal(dict.en.MORE_MENU_ARRIVAL_PRACTICE, 'Arrival Practice');
    assert.equal(dict.zh.MORE_MENU_ARRIVAL_PRACTICE, '静心抵达练习');
    assert.equal(
      dict.ja.MORE_MENU_ARRIVAL_PRACTICE,
      slice.data.ja.MORE_MENU_ARRIVAL_PRACTICE
    );
    // Matches the existing JA wording for the arrival guided practice.
    assert.equal(
      dict.ja.MORE_MENU_ARRIVAL_PRACTICE,
      dict.ja.COLD_START_ORIENT_D3_ITEM_1
    );
  });

  it('dispatching Arrival Practice closes the menu and clicks production #btn-focus', () => {
    assert.equal(
      resolveSecondaryChromeDispatch(ARRIVAL_PRACTICE_MENU_PROXY)?.handler,
      'onArrivalPractice'
    );
    for (const closeFirst of [false, true]) {
      const calls = [];
      const btn = {
        disabled: false,
        hidden: false,
        style: { pointerEvents: '' },
        click: () => calls.push('btn-focus')
      };
      const result = withFakeBtnFocus(btn, () =>
        dispatchSecondaryChromeProxy(
          ARRIVAL_PRACTICE_MENU_PROXY,
          {
            handlers: {},
            closeFirst,
            clearStage: () => calls.push('clear'),
            close: () => calls.push('close')
          },
          {}
        )
      );
      assert.equal(result, 'invoked');
      assert.deepEqual(
        calls,
        closeFirst
          ? ['close', 'clear', 'btn-focus']
          : ['clear', 'close', 'btn-focus']
      );
      assert.equal(btn.style.pointerEvents, '');
    }
  });

  it('Arrival Practice does not click a disabled #btn-focus', () => {
    const calls = [];
    const btn = {
      disabled: true,
      hidden: false,
      style: { pointerEvents: '' },
      click: () => calls.push('btn-focus')
    };
    const result = withFakeBtnFocus(btn, () =>
      dispatchSecondaryChromeProxy(ARRIVAL_PRACTICE_MENU_PROXY, {
        handlers: {},
        clearStage: () => {},
        close: () => {}
      })
    );
    assert.equal(result, 'invoked');
    assert.deepEqual(calls, []);
  });

  it('RitualFlow deep-link dispatch stays intact after menu dedup', () => {
    assert.ok(
      existsSync(join(here, '..', 'core', 'RitualFlow.js')),
      'RitualFlow.js must stay'
    );
    const configs = listRitualConfigs();
    assert.deepEqual(
      configs.map((c) => c.menuProxy).sort(),
      [...RITUAL_PROXIES].sort()
    );
    for (const proxy of RITUAL_PROXIES) {
      const spec = resolveSecondaryChromeDispatch(proxy);
      assert.equal(spec?.handler, 'onRitualFlow', proxy);
      const args = [];
      const result = dispatchSecondaryChromeProxy(proxy, {
        handlers: { onRitualFlow: (v) => args.push(v) },
        clearStage: () => {},
        close: () => {}
      });
      assert.equal(result, 'invoked');
      assert.deepEqual(args, [proxy]);
    }
  });

  it('IN_APP_NOTIF_KIND_BREATH_MICRO uses Breathing wording without ritual', () => {
    assert.equal(dict.en.IN_APP_NOTIF_KIND_BREATH_MICRO, 'Breathing');
    assert.equal(dict.ja.IN_APP_NOTIF_KIND_BREATH_MICRO, '呼吸');
    assert.equal(dict.zh.IN_APP_NOTIF_KIND_BREATH_MICRO, '呼吸练习');
    for (const loc of ['en', 'ja', 'zh']) {
      assert.doesNotMatch(
        dict[loc].IN_APP_NOTIF_KIND_BREATH_MICRO,
        /ritual|仪式|儀式/i,
        loc
      );
    }
  });
});
