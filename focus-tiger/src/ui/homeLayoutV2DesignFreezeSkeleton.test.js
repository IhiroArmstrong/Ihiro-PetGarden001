/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  HOME_V2_CENTER_FACE_BG,
  HOME_V2_CENTER_STAGE_ID,
  HOME_V2_SKELETON_LEFT_CALM_ID,
  HOME_V2_SKELETON_LEFT_TODAY_ID,
  HOME_V2_SKELETON_LEFT_WHERE_ID,
  HOME_V2_SKELETON_RIGHT_ROWS,
  HOME_V2_SKELETON_TOPBAR_ID,
  syncHomeLayoutV2DesignFreezeSkeleton
} from './homeLayoutV2DesignFreezeSkeleton.js';
import { applyHomeLayoutV2Chrome } from './homeLayoutV2.js';

describe('homeLayoutV2DesignFreezeSkeleton', () => {
  const skeletonSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2DesignFreezeSkeleton.js'),
    'utf8'
  );
  const v2Src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2.js'),
    'utf8'
  );
  const phase2Src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2Phase2.js'),
    'utf8'
  );

  it('locks Home v5 center proportions, greeting center band, and Yin stage fill', () => {
    assert.match(skeletonSrc, /HOME_V2_CENTER_FACE_BG[\s\S]*#D9D0BE[\s\S]*#E7E0CF/);
    assert.match(skeletonSrc, /HOME_V2_BEGIN_PRACTICE_BG[\s\S]*165, 130, 46/);
    assert.match(skeletonSrc, /HOME_V2_BEGIN_PRACTICE_FONT_PX = 19/);
    assert.match(skeletonSrc, /HOME_V2_BEGIN_PRACTICE_SHADOW[\s\S]*211, 199, 169/);
    assert.match(
      skeletonSrc,
      /#ft-home-begin-practice[\s\S]*font-size: \$\{HOME_V2_BEGIN_PRACTICE_FONT_PX\}/
    );
    assert.match(
      skeletonSrc,
      /#ft-home-idle-greeting[\s\S]*position: fixed[\s\S]*var\(--ft-v2-center-edge\)/
    );
    assert.match(skeletonSrc, /HOME_V2_IDLE_GREETING_FONT_PX = 19/);
    assert.match(skeletonSrc, /HOME_V2_IDLE_GREETING_LETTER_SPACING/);
    assert.match(skeletonSrc, /HOME_V2_CENTER_STAGE_BG[\s\S]*#FCF9F2[\s\S]*#ECE6D8/);
    assert.match(
      skeletonSrc,
      /HOME_V2_CENTER_INSET_X_RATIO = 0\.032[\s\S]*HOME_V2_CENTER_INNER_BOTTOM_RATIO = 0\.794/
    );
    assert.match(skeletonSrc, /\.ft-home-v2-center-stage__dock[\s\S]*background: transparent/);
    assert.match(
      skeletonSrc,
      /#session-start-dock\[hidden\][\s\S]*#ft-home-begin-practice[\s\S]*display:\s*none\s*!important/
    );
    assert.match(
      skeletonSrc,
      /#session-start-dock\[hidden\][\s\S]*#ft-home-idle-greeting[\s\S]*display:\s*none\s*!important/
    );
    assert.doesNotMatch(skeletonSrc, /#sprite-stage::after/);
    assert.doesNotMatch(skeletonSrc, /HOME_V2_CUSHION_BASE_MASK_HEIGHT_RATIO/);
  });

  it('paints a warm glass panel on the center stage face behind Yin', () => {
    assert.match(
      skeletonSrc,
      /#\$\{HOME_V2_CENTER_STAGE_ID\} \{[\s\S]*?z-index: \$\{Z\.LOCAL\}/
    );
    assert.match(
      skeletonSrc,
      /\.ft-home-v2-center-stage__face \{[\s\S]*?background: \$\{HOME_V2_CENTER_FACE_BG\}/
    );
    assert.match(
      skeletonSrc,
      new RegExp(
        `export const HOME_V2_CENTER_FACE_BG =\\s*'${HOME_V2_CENTER_FACE_BG.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`
      )
    );
    const faceRule = skeletonSrc.match(
      /\.ft-home-v2-center-stage__face \{[^}]+\}/
    )?.[0] || '';
    assert.match(faceRule, /background: \$\{HOME_V2_CENTER_FACE_BG\}/);
    assert.doesNotMatch(faceRule, /backdrop-filter/);
    const spriteRule = skeletonSrc.match(
      /#sprite-stage \{[^}]+\}/
    )?.[0] || '';
    assert.match(spriteRule, /background: transparent/);
    assert.doesNotMatch(spriteRule, /backdrop-filter/);
    assert.match(skeletonSrc, /function mountCenterStage/);
    assert.match(skeletonSrc, /getElementById\('app'\)/);
    assert.match(skeletonSrc, /getElementById\('sprite-overlay'\)/);
    assert.match(skeletonSrc, /host\.insertBefore\(stage, overlay\)/);
  });

  it('does not wrap the five right cards in a painted rounded outer shell', () => {
    assert.match(
      skeletonSrc,
      /#ft-home-v2-right[\s\S]*background:\s*transparent/
    );
    assert.match(
      skeletonSrc,
      /#ft-home-v2-skeleton-right-list[\s\S]*background:\s*transparent/
    );
    assert.doesNotMatch(skeletonSrc, /#ft-home-v2-right[\s\S]*border-radius:\s*20px/);
    assert.doesNotMatch(
      skeletonSrc,
      /#ft-home-v2-skeleton-right-list[\s\S]*border-radius:\s*18px/
    );
    assert.match(skeletonSrc, /\.ft-home-v2-right-row[\s\S]*border-radius:\s*18px/);
  });

  it('is wired from applyHomeLayoutV2Chrome and phase2 sync', () => {
    assert.match(v2Src, /syncHomeLayoutV2DesignFreezeSkeleton/);
    assert.match(phase2Src, /syncHomeLayoutV2DesignFreezeSkeleton/);
  });

  it('stamps five-zone skeleton markers when v2 is on', () => {
    const previous = globalThis.document;
    const classes = new Set();
    const nodes = new Map();
    const bodyChildren = [];
    const body = {
      classList: {
        toggle(name, on) {
          if (on) classes.add(name);
          else classes.delete(name);
        },
        add(name) {
          classes.add(name);
        },
        remove(name) {
          classes.delete(name);
        }
      },
      prepend(el) { bodyChildren.unshift(el); registerNode(el); },
      appendChild(el) {
        bodyChildren.push(el);
        const register = (node) => {
          if (node.id) nodes.set(node.id, node);
          for (const child of node.children || []) register(child);
        };
        register(el);
      }
    };
    const registerNode = (node) => {
      if (node.id) nodes.set(node.id, node);
      for (const child of node.children || []) registerNode(child);
    };
    const makeEl = (id) => {
      const children = [];
      const el = {
        id,
        dataset: {},
        hidden: false,
        parentElement: null,
        childElementCount: 0,
        children,
        firstChild: null,
        lastElementChild: null,
        nextElementSibling: null,
        isConnected: true,
        className: '',
        appendChild(child) {
          children.push(child);
          child.parentElement = el;
          el.childElementCount = children.length;
          registerNode(child);
          registerNode(el);
        },
        insertBefore(child, ref) {
          const idx = ref ? children.indexOf(ref) : -1;
          if (idx >= 0) children.splice(idx, 0, child);
          else children.push(child);
          child.parentElement = el;
          el.childElementCount = children.length;
          registerNode(child);
        },
        append(...items) {
          for (const child of items) el.appendChild(child);
        },
        querySelector(sel) {
          const walk = (node) => {
            if (node.className && sel.includes(node.className)) return node;
            for (const c of node.children || []) {
              const hit = walk(c);
              if (hit) return hit;
            }
            return null;
          };
          return walk(el);
        },
        remove() {},
        removeAttribute() {},
        setAttribute() {}
      };
      return el;
    };

    const left = makeEl('ft-home-v2-left');
    const right = makeEl('ft-home-v2-right');
    const center = makeEl('ft-home-v2-center');
    const journey = makeEl('ft-home-v2-journey');
    const app = makeEl('app');
    const overlay = makeEl('sprite-overlay');
    app.appendChild(overlay);
    journey.hidden = true;
    nodes.set(left.id, left);
    nodes.set(right.id, right);
    nodes.set(center.id, center);
    nodes.set(journey.id, journey);
    nodes.set(app.id, app);
    nodes.set(overlay.id, overlay);

    globalThis.document = {
      body,
      head: { appendChild() {} },
      getElementById: (id) => nodes.get(id) || null,
      createElement() {
        const el = makeEl('');
        const origAppend = el.appendChild.bind(el);
        el.appendChild = (child) => {
          origAppend(child);
          registerNode(el);
        };
        el.addEventListener = () => {};
        el.replaceChildren = (...kids) => { el.children = kids; kids.forEach(c => { c.parentElement = el; registerNode(c);}); el.childElementCount = kids.length; };
        el.replaceChildren = function(...kids) { this.children = kids; for (const c of kids) { c.parentElement = this; registerNode(c);} this.childElementCount = kids.length; };
        return el;
      },
      querySelectorAll() {
        return [];
      }
    };

    try {
      applyHomeLayoutV2Chrome({
        search: '?homeLayout=v2',
        storage: { getItem() { return null; } },
        widthPx: 1100
      });
      syncHomeLayoutV2DesignFreezeSkeleton(true);
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_TOPBAR_ID)), true);
      assert.match(
        String(nodes.get('ft-home-v2-skeleton-right-sit-yin')?.className || ''),
        /ft-home-v2-right-row/
      );
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_CALM_ID)), true);
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_TODAY_ID)), true);
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_WHERE_ID)), true);
      assert.equal(Boolean(nodes.get(HOME_V2_CENTER_STAGE_ID)), true);
      assert.equal(nodes.get(HOME_V2_CENTER_STAGE_ID)?.parentElement?.id, 'app');
      assert.equal(
        HOME_V2_SKELETON_RIGHT_ROWS.every((row) => Boolean(nodes.get(row.id))),
        true
      );
    } finally {
      globalThis.document = previous;
    }
  });

  it('removes skeleton top bar when v2 is off', () => {
    const previous = globalThis.document;
    const nodes = new Map();
    const body = {
      classList: { remove() {}, toggle() {} },
      appendChild(el) {
        if (el.id) nodes.set(el.id, el);
      }
    };
    nodes.set(HOME_V2_SKELETON_TOPBAR_ID, {
      id: HOME_V2_SKELETON_TOPBAR_ID,
      remove() {
        nodes.delete(HOME_V2_SKELETON_TOPBAR_ID);
      }
    });
    globalThis.document = {
      body,
      getElementById: (id) => nodes.get(id) || null,
      querySelectorAll() {
        return [];
      }
    };
    try {
      syncHomeLayoutV2DesignFreezeSkeleton(false);
      assert.equal(nodes.has(HOME_V2_SKELETON_TOPBAR_ID), false);
    } finally {
      globalThis.document = previous;
    }
  });

  it('T133-K2: right-rail slot 5 is Grounding via the real ground-exercise proxy', () => {
    assert.equal(HOME_V2_SKELETON_RIGHT_ROWS.length, 5);
    const slot5 = HOME_V2_SKELETON_RIGHT_ROWS[4];
    assert.equal(slot5.id, 'ft-home-v2-skeleton-right-grounding');
    assert.equal(slot5.proxy, 'ground-exercise');
    assert.equal(slot5.titleKey, 'GROUND_EXERCISE_MENU_LABEL');
    assert.equal(slot5.subKey, 'MENU_ROW_HINT_GROUND');
    assert.equal(
      HOME_V2_SKELETON_RIGHT_ROWS.some((row) => row.id === 'ft-home-v2-skeleton-right-practice-log'),
      false
    );
    assert.equal(
      HOME_V2_SKELETON_RIGHT_ROWS.some((row) => row.proxy === 'journey-log'),
      false
    );
    assert.deepEqual(
      HOME_V2_SKELETON_RIGHT_ROWS.slice(0, 4).map((row) => row.id),
      [
        'ft-home-v2-skeleton-right-sit-yin',
        'ft-home-v2-skeleton-right-thought-drop',
        'ft-home-v2-skeleton-right-guided',
        'ft-home-v2-skeleton-right-question'
      ]
    );
  });

  it('T134-K5: slot 4 is My Personal Rituals via the my-practices proxy', () => {
    const slot4 = HOME_V2_SKELETON_RIGHT_ROWS[3];
    assert.equal(slot4.proxy, 'my-practices');
    assert.equal(slot4.titleKey, 'T134_K5_RIGHT_PERSONAL_RITUALS');
    assert.equal(slot4.subKey, 'T134_K5_RIGHT_PERSONAL_RITUALS_SUB');
    assert.equal(HOME_V2_SKELETON_RIGHT_ROWS[0].proxy, 'quiet-together');
  });
});
