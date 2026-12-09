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
  HOME_V2_SKELETON_LEFT_CALM_ID,
  HOME_V2_SKELETON_LEFT_TODAY_ID,
  HOME_V2_SKELETON_LEFT_WHERE_ID,
  HOME_V2_SKELETON_RIGHT_ROWS,
  HOME_V2_SKELETON_TOPBAR_ID,
  syncHomeLayoutV2DesignFreezeSkeleton
} from './homeLayoutV2DesignFreezeSkeleton.js';
import { applyHomeLayoutV2Chrome } from './homeLayoutV2.js';

describe('homeLayoutV2DesignFreezeSkeleton', () => {
  const v2Src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2.js'),
    'utf8'
  );
  const phase2Src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2Phase2.js'),
    'utf8'
  );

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
    journey.hidden = true;
    nodes.set(left.id, left);
    nodes.set(right.id, right);
    nodes.set(center.id, center);
    nodes.set(journey.id, journey);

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
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_CALM_ID)), true);
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_TODAY_ID)), true);
      assert.equal(Boolean(nodes.get(HOME_V2_SKELETON_LEFT_WHERE_ID)), true);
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
});