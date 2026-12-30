/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GROWTH_JOURNEY_INTEGRATED_MINUTES } from '../core/growthJourneyStage.js';
import slice from '../locales/slices/home-layout-v2-phase2.json' with { type: 'json' };
import zeroSlice from '../locales/slices/t158-today-zero-min-gentle-blank.json' with { type: 'json' };
import {
  activateHomeLayoutV2WhereControl,
  formatHomeV2PracticeDays,
  formatHomeV2TodayMinutes,
  homeLayoutV2JourneyReadout,
  homeV2TodayMinutesDisplayValue,
  paintHomeLayoutV2JourneySurfaces,
  resolveHomeV2HeldLiveMinutes,
  resolveHomeV2HeldLiveState,
  syncHomeLayoutV2CalmFace,
  syncHomeLayoutV2WeekDots
} from './homeLayoutV2LeftLive.js';

const here = dirname(fileURLToPath(import.meta.url));

function echo(key) {
  return key;
}

function dict(locale) {
  return (key) => ({ ...slice[locale], ...zeroSlice[locale] })[key] || key;
}

/**
 * @param {string} className
 */
function node(className) {
  const classes = new Set();
  const el = {
    className,
    dataset: {},
    textContent: '',
    hidden: false,
    style: {},
    classList: {
      toggle(name, on) {
        if (on) classes.add(name);
        else classes.delete(name);
      },
      contains(name) {
        return classes.has(name);
      }
    },
    querySelector(sel) {
      const token = String(sel).replace(/^\./, '').split(/[.#\s[]/)[0];
      return (
        (el.children || []).find(
          (child) =>
            typeof child.className === 'string' && child.className.includes(token)
        ) ?? null
      );
    },
    querySelectorAll(sel) {
      const token = String(sel).replace(/^\./, '').split(/[.#\s[]/)[0];
      return (el.children || []).filter(
        (child) =>
          typeof child.className === 'string' && child.className.includes(token)
      );
    },
    children: []
  };
  return el;
}

describe('H-03 one journey readout', () => {
  const leftSrc = readFileSync(join(here, 'homeLayoutV2LeftLive.js'), 'utf8');
  const phase2Src = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
  const skeletonSrc = readFileSync(
    join(here, 'homeLayoutV2DesignFreezeSkeleton.js'),
    'utf8'
  );
  const forbidden =
    /stageForEligibleMinutes|displayGrowthJourneyStage|GROWTH_JOURNEY_NOTICE_MINUTES|GROWTH_JOURNEY_PRACTICE_MINUTES|GROWTH_JOURNEY_STEADY_MINUTES|GROWTH_JOURNEY_INTEGRATED_MINUTES/;

  it('draws a compass needle, not a clock or a bookmark', () => {
    const topBarSrc = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
    assert.match(topBarSrc, /HELP_CENTER_BESIDE_GLYPH/);
    assert.doesNotMatch(topBarSrc, /H19\.75|bookmark/);
    assert.doesNotMatch(skeletonSrc, /className = 'ft-home-v2-where-help'/);
    assert.match(topBarSrc, /ft-home-v2-topbar-help-center/);
  });

  it('names growthJourneyHomeLineModel as the only rhythm calculation', () => {
    const stripSrc = readFileSync(join(here, 'homeLayoutV2JourneyStrip.js'), 'utf8');
    assert.match(stripSrc, /return growthJourneyHomeLineModel\(/);
    assert.match(phase2Src, /homeLayoutV2JourneyReadout\(/);
    assert.match(phase2Src, /paintHomeLayoutV2JourneySurfaces\(/);
    assert.doesNotMatch(leftSrc, forbidden);
    assert.doesNotMatch(phase2Src, forbidden);
    assert.doesNotMatch(skeletonSrc, forbidden);
    assert.doesNotMatch(leftSrc, /textContent = model\.text/);
  });

  it('paints companion-rhythm marks on the strip without You are here', () => {
    const cases = [
      [0, null, null],
      [35, null, 'first_steps'],
      [0, 'steady', 'regular_pace'],
      [GROWTH_JOURNEY_INTEGRATED_MINUTES, null, 'long_companion']
    ];
    for (const [minutes, floor, milestone] of cases) {
      const model = homeLayoutV2JourneyReadout(minutes, floor, echo);
      assert.equal(model.milestone, milestone);
      assert.equal(String(model.text).includes('YOU_ARE_HERE'), false);
      const where = node('ft-home-v2-where-copy');
      where.textContent = 'stay';
      const card = node('ft-home-v2-skeleton-left-where');
      card.id = 'ft-home-v2-skeleton-left-where';
      const strip = node('ft-home-v2-journey-strip');
      const items = [
        'first_steps',
        'settling_in',
        'regular_pace',
        'long_companion'
      ].map(() => node('li'));
      strip.querySelectorAll = () => items;
      const fill = node('ft-home-v2-journey-track__fill');
      const doc = {
        getElementById(id) {
          return id === card.id ? card : null;
        },
        querySelector(sel) {
          if (sel.includes('where-copy')) return where;
          if (sel.includes('journey-strip')) return strip;
          if (sel.includes('track__fill')) return fill;
          return null;
        }
      };
      paintHomeLayoutV2JourneySurfaces(model, doc, echo);
      assert.equal(strip.dataset.journeyStage, model.milestone || '');
      assert.equal(where.textContent, 'stay');
      const current = items.find((li) => li.classList.contains('is-here'));
      if (!milestone) {
        assert.equal(current, undefined);
      } else {
        assert.equal(current?.dataset.journeyStage, milestone);
        assert.equal(String(current.textContent).includes('You are here'), false);
      }
    }
  });
});

describe('Today minutes and practice days', () => {
  const locales = ['en', 'zh', 'ja'];

  it('uses the singular key only for 1, in every locale', () => {
    for (const locale of locales) {
      const translate = dict(locale);
      assert.equal(
        formatHomeV2TodayMinutes(0, translate),
        translate('HOME_V2_AGGREGATE_TODAY_READY')
      );
      assert.equal(
        formatHomeV2TodayMinutes(1, translate),
        translate('HOME_V2_AGGREGATE_TODAY_MINUTES_ONE').replaceAll('{minutes}', '1')
      );
      assert.equal(
        formatHomeV2TodayMinutes(5, translate),
        translate('HOME_V2_AGGREGATE_TODAY_MINUTES').replaceAll('{minutes}', '5')
      );
      assert.equal(
        formatHomeV2PracticeDays(0, translate),
        translate('HOME_V2_AGGREGATE_PRACTICE_DAYS').replaceAll('{count}', '0')
      );
      assert.equal(
        formatHomeV2PracticeDays(1, translate),
        translate('HOME_V2_AGGREGATE_PRACTICE_DAYS_ONE').replaceAll('{count}', '1')
      );
      assert.equal(
        formatHomeV2PracticeDays(4, translate),
        translate('HOME_V2_AGGREGATE_PRACTICE_DAYS').replaceAll('{count}', '4')
      );
    }
    assert.equal(formatHomeV2PracticeDays(1, dict('en')), '1 quiet day');
    assert.equal(formatHomeV2PracticeDays(0, dict('en')), '0 quiet days');
    assert.equal(formatHomeV2PracticeDays(2, dict('en')), '2 quiet days');
    assert.equal(formatHomeV2TodayMinutes(0, dict('en')), 'Ready when you are');
    assert.equal(formatHomeV2TodayMinutes(1, dict('en')), '1 min');
    assert.equal(formatHomeV2TodayMinutes(12, dict('en')), '12 min');
    assert.equal(homeV2TodayMinutesDisplayValue(0, 0), 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, 3 / 60), 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, 0.4), 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, 0.99), 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, 1), 1);
    assert.equal(homeV2TodayMinutesDisplayValue(2, 0.5), 2);
    assert.equal(homeV2TodayMinutesDisplayValue(2, 1), 3);
    assert.equal(formatHomeV2PracticeDays(1, dict('zh')), '1 个安静的日子');
    assert.equal(formatHomeV2PracticeDays(1, dict('ja')), '静かな日 1');
  });

  it('keeps live sit minutes when heatmap omits them, and after incomplete Leave', () => {
    const focusing = resolveHomeV2HeldLiveMinutes({
      incomingLive: 0.4,
      heldLive: 0,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(focusing, 0.4);
    const afterHeatmap = resolveHomeV2HeldLiveMinutes({
      incomingLive: null,
      heldLive: focusing,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(afterHeatmap, 0.4);
    const afterLeave = resolveHomeV2HeldLiveMinutes({
      incomingLive: 0,
      heldLive: afterHeatmap,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(afterLeave, 0.4);
    assert.equal(homeV2TodayMinutesDisplayValue(0, afterLeave), 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, 5), 5);
    const afterComplete = resolveHomeV2HeldLiveMinutes({
      incomingLive: 0,
      heldLive: afterLeave,
      todayMinutes: 1,
      lastTodayMinutes: 0
    });
    assert.equal(afterComplete, 0);
    const newDay = resolveHomeV2HeldLiveMinutes({
      incomingLive: null,
      heldLive: 0.4,
      todayMinutes: 0,
      lastTodayMinutes: 12
    });
    assert.equal(newDay, 0);
  });

  it('does not inflate TODAY at 3s focusing and accumulates 5m Rise + 1m Breath without regressing', () => {
    let st = resolveHomeV2HeldLiveState({
      incomingLive: 3 / 60,
      state: { bankedLive: 0, recentEndedLive: 0, activeLive: 0 },
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 0);

    st = resolveHomeV2HeldLiveState({
      incomingLive: 5,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 5);
    st = resolveHomeV2HeldLiveState({
      incomingLive: 0,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 5);

    st = resolveHomeV2HeldLiveState({
      incomingLive: 3 / 60,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 5);
    st = resolveHomeV2HeldLiveState({
      incomingLive: 1,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 6);

    st = resolveHomeV2HeldLiveState({
      incomingLive: 0,
      state: st,
      todayMinutes: 1,
      lastTodayMinutes: 0
    });
    assert.equal(st.bankedLive, 5);
    assert.equal(st.activeLive, 0);
    assert.equal(homeV2TodayMinutesDisplayValue(1, st.totalLive), 6);

    st = resolveHomeV2HeldLiveState({
      incomingLive: null,
      state: st,
      todayMinutes: 1,
      lastTodayMinutes: 1
    });
    assert.equal(homeV2TodayMinutesDisplayValue(1, st.totalLive), 6);

    st = resolveHomeV2HeldLiveState({
      incomingLive: null,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 1
    });
    assert.equal(st.totalLive, 0);
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 0);
  });

  it('normal 10m Sit completion reconciles without double-counting', () => {
    let st = resolveHomeV2HeldLiveState({
      incomingLive: 10,
      state: { bankedLive: 0, recentEndedLive: 0, activeLive: 0 },
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 10);
    st = resolveHomeV2HeldLiveState({
      incomingLive: 0,
      state: st,
      todayMinutes: 0,
      lastTodayMinutes: 0
    });
    assert.equal(homeV2TodayMinutesDisplayValue(0, st.totalLive), 10);
    st = resolveHomeV2HeldLiveState({
      incomingLive: null,
      state: st,
      todayMinutes: 10,
      lastTodayMinutes: 0
    });
    assert.equal(st.totalLive, 0);
    assert.equal(homeV2TodayMinutesDisplayValue(10, st.totalLive), 10);
  });
});

describe('Calm face and where controls', () => {
  it('copies the live Calm label and clock from the existing HUD', () => {
    const name = node('strong');
    const clock = node('span');
    const copy = node('ft-home-v2-calm-copy');
    copy.children = [name, clock];
    const doc = {
      getElementById(id) {
        if (id === 'hud-state') return { textContent: 'Calm' };
        if (id === 'hud-time') return { textContent: '00:00' };
        return null;
      },
      querySelector(sel) {
        if (sel.includes('strong')) return name;
        if (sel.includes('span')) return clock;
        return null;
      }
    };
    syncHomeLayoutV2CalmFace(doc);
    assert.equal(name.textContent, 'Calm');
    assert.equal(clock.textContent, '00:00');
  });

  it('sends ? to help and the compass to the help-center button', () => {
    const hits = [];
    const doc = {
      getElementById(id) {
        return {
          click() {
            hits.push(id);
          }
        };
      }
    };
    assert.equal(activateHomeLayoutV2WhereControl('onboarding-hint-help', doc), true);
    assert.equal(
      activateHomeLayoutV2WhereControl('onboarding-hint-help-center', doc),
      true
    );
    assert.deepEqual(hits, ['onboarding-hint-help', 'onboarding-hint-help-center']);
  });

  it('paints week dots from the existing heatmap, not a second calendar', () => {
    const caps = ['', '', '', '', '', '', ''].map(() => {
      const cap = node('span');
      cap.className = 'weekly-practice-heatmap__dow';
      return cap;
    });
    const dots = caps.map((cap) => {
      const li = node('li');
      const cell = node('ft-home-v2-week-cell weekly-practice-heatmap__cell');
      cell.dataset = {};
      cap.className = 'weekly-practice-heatmap__dow';
      li.children = [cell, cap];
      return li;
    });
    const list = node('ft-home-v2-week-dots');
    list.querySelectorAll = () => dots;
    const days = ['Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We', 'Th'].map((label, i) => {
      const dow = node('weekly-practice-heatmap__dow');
      dow.textContent = label;
      const cell = node('weekly-practice-heatmap__cell');
      cell.dataset.today = i === 6 ? '1' : '0';
      cell.dataset.lit = i === 3 ? '1' : '0';
      const day = node('weekly-practice-heatmap__day');
      day.dataset.today = cell.dataset.today;
      day.children = [cell, dow];
      return day;
    });
    const heatmap = node('weekly-practice-heatmap');
    heatmap.querySelectorAll = () => days;
    const doc = {
      getElementById(id) {
        return id === 'weekly-practice-heatmap' ? heatmap : null;
      },
      querySelector(sel) {
        return sel.includes('week-dots') ? list : null;
      }
    };
    syncHomeLayoutV2WeekDots(doc);
    assert.deepEqual(
      caps.map((cap) => cap.textContent),
      ['Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We', 'Th']
    );
    assert.equal(dots[6].classList.contains('is-today'), true);
    assert.equal(dots[3].classList.contains('is-lit'), true);
    assert.equal(dots[0].classList.contains('is-lit'), false);
    const todayCell = dots[6].querySelector('.ft-home-v2-week-cell');
    const litCell = dots[3].querySelector('.ft-home-v2-week-cell');
    assert.equal(todayCell?.dataset?.today, '1');
    assert.equal(litCell?.dataset?.lit, '1');
    assert.equal(caps[6].classList.contains('weekly-practice-heatmap__dow--today'), true);
  });
});

describe('Left column original UI chrome', () => {
  const skeletonSrc = readFileSync(
    join(here, 'homeLayoutV2DesignFreezeSkeleton.js'),
    'utf8'
  );

  it('reuses FocusHUD gauge and streak-meter instead of placeholder rings', () => {
    assert.match(skeletonSrc, /display: contents/);
    assert.match(skeletonSrc, /ft-hud__gauge/);
    assert.match(skeletonSrc, /ft-hud__streak/);
    assert.doesNotMatch(skeletonSrc, /className = 'ft-home-v2-calm-ring'/);
    assert.doesNotMatch(skeletonSrc, /className = 'ft-home-v2-calm-dots'/);
  });

  it('allows Where detail to scroll inside the card', () => {
    assert.match(skeletonSrc, /ft-home-v2-where-detail-scroll/);
    assert.match(skeletonSrc, /skeleton-left-where[\s\S]*design-card__body[\s\S]*overflow-y: auto/);
    assert.match(skeletonSrc, /slot\.parentElement !== left/);
  });

  it('paints week cells as rounded squares like the heatmap', () => {
    assert.match(skeletonSrc, /ft-home-v2-week-cell/);
    assert.match(skeletonSrc, /border-radius: 4px/);
    assert.doesNotMatch(skeletonSrc, /ft-home-v2-week-dots i/);
  });

  it('keeps the lotus row off the sitting-minutes hint line', () => {
    // K-27: track-hint is hidden in v2 Where (progress line already hidden).
    assert.match(
      skeletonSrc,
      /ft-home-v2-skeleton-left-where[\s\S]*growth-journey-detail__track-hint[\s\S]*display: none !important/
    );
    assert.match(
      skeletonSrc,
      /ft-home-v2-skeleton-left-where[\s\S]*growth-journey-detail__lotus-row[\s\S]*min-height: 44px/
    );
    assert.match(
      skeletonSrc,
      /ft-home-v2-skeleton-left-where[\s\S]*lotus-pond-bloom[\s\S]*flex: 0 0 auto !important/
    );
    assert.doesNotMatch(
      skeletonSrc,
      /growth-journey-detail__track-hint[\s\S]{0,240}order:\s*\d/
    );
    assert.doesNotMatch(
      skeletonSrc,
      /growth-journey-detail__lotus-row[\s\S]{0,400}order:\s*\d/
    );
    assert.match(
      skeletonSrc,
      /growth-journey-detail__lotus-row\[hidden\][\s\S]*display: none !important/
    );
  });
});

describe('T136-K1b compact Where drawer and lower left-rail Quiet Reflection', () => {
  it('drawer toggle is a warm frosted beige secondary button with aria-expanded and ja phrase wrapping', () => {
    const drawer = readFileSync(join(here, 'homeV2WhereMoreDrawer.js'), 'utf8');
    assert.match(drawer, /SECONDARY_BTN_BG/);
    assert.match(drawer, /SECONDARY_BTN_BORDER/);
    assert.match(drawer, /aria-expanded/);
    assert.match(drawer, /aria-controls/);
    assert.match(drawer, /word-break: auto-phrase/);
    assert.doesNotMatch(drawer, /background:\s*#2c1f14/i);
  });

  it('A Quiet Reflection mounts once below the Where card in the left rail', () => {
    const mount = readFileSync(join(here, 'homeV2LeftQuietReflectionMount.js'), 'utf8');
    const phase2 = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
    assert.match(mount, /where\.nextElementSibling !== host/);
    assert.match(mount, /mountQuietReflectionCardUI\(host, cardOpts\)/);
    assert.match(phase2, /syncHomeV2LeftQuietReflection\(document\)/);
    assert.match(phase2, /unmountHomeV2LeftQuietReflection\(document\)/);
  });
});
