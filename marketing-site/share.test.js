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
  DEFAULT_SHARE_API_ORIGIN,
  SHARE_ERROR_COPY,
  bootSharePage,
  buildShareApiUrl,
  buildShareDeepLink,
  buildShareDisplayModel,
  errorKindForStatus,
  fetchSharedPractice,
  formatShareDuration,
  readShareIdFromSearch,
  renderShareError,
  renderShareModel,
  resolveShareApiOrigin,
  shareErrorCopy
} from './share.js';

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, 'share.html'), 'utf8');
const js = readFileSync(join(dir, 'share.js'), 'utf8');

const ID = 'AbC123xyZ9';

function ritualBody(overrides = {}) {
  return {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'Evening settle',
      locale: 'en',
      ambientSoundId: null,
      steps: [
        { kind: 'bell', role: 'open' },
        { kind: 'breath', inhaleSec: 4, holdSec: 2, exhaleSec: 4, waitSec: 0, rounds: 3 },
        { kind: 'silence', durationSec: 120 },
        { kind: 'prompt', text: 'Notice one thing you are grateful for.' },
        { kind: 'bell', role: 'close' }
      ],
      ...overrides
    }
  };
}

function jsonResponse(status, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
    json: async () => JSON.parse(text)
  };
}

/* ---------------- static HTML contract ---------------- */

describe('share landing page static contract', () => {
  it('links the shared stylesheet and loads share.js as a module', () => {
    assert.match(html, /<link rel="stylesheet" href="\.\/styles\.css/);
    assert.match(html, /<script type="module" src="\.\/share\.js"><\/script>/);
  });

  it('is noindex and carries the three actions plus a homepage link', () => {
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.match(html, /id="share-open"[^>]*>Open in Samatia</);
    assert.match(html, /id="share-copy"[^>]*>Copy share code</);
    assert.match(html, /id="share-download" href="\.\/"[^>]*>Download Samatia for Mac</);
    assert.match(html, /id="share-home" href="\.\/"/);
  });

  it('never uses innerHTML-style sinks for user data', () => {
    for (const sink of [/innerHTML/, /outerHTML/, /insertAdjacentHTML/, /document\.write/, /eval\(/]) {
      assert.doesNotMatch(js, sink);
    }
    assert.doesNotMatch(html, /\son[a-z]+=/i);
  });

  it('has no retired pricing copy and no hardcoded .dmg link', () => {
    for (const src of [html, js]) {
      assert.doesNotMatch(src, /\$29\.99|\$89\.99/);
      assert.doesNotMatch(src, /\.dmg/i);
    }
  });

  it('download entry matches the homepage (no dedicated download anchor exists)', () => {
    const index = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.doesNotMatch(index, /id="download"/);
  });
});

/* ---------------- parameters ---------------- */

describe('share id extraction', () => {
  it('reads practiceShare first, then id', () => {
    assert.deepEqual(readShareIdFromSearch('?practiceShare=' + ID), { status: 'ok', shareId: ID });
    assert.deepEqual(readShareIdFromSearch('?id=' + ID), { status: 'ok', shareId: ID });
    assert.deepEqual(readShareIdFromSearch('?id=ZZZZZZZZZZ&practiceShare=' + ID), { status: 'ok', shareId: ID });
    assert.deepEqual(readShareIdFromSearch('?practiceShare=&id=' + ID), { status: 'ok', shareId: ID });
  });

  it('trims whitespace (including encoded spaces)', () => {
    assert.deepEqual(readShareIdFromSearch('?practiceShare=%20' + ID + '%20'), { status: 'ok', shareId: ID });
  });

  it('reports missing when no code is present', () => {
    for (const s of ['', '?', '?foo=1', '?practiceShare=', '?id=%20', undefined, null]) {
      assert.equal(readShareIdFromSearch(s).status, 'missing', String(s));
    }
  });

  it('rejects invalid charset and length', () => {
    for (const s of [
      '?practiceShare=short',
      '?practiceShare=' + 'a'.repeat(33),
      '?practiceShare=abc-1234567',
      '?practiceShare=' + encodeURIComponent('<script>alert(1)</script>'),
      '?practiceShare=../../etc/passwd',
      '?id=' + 'a'.repeat(9),
      '?practiceShare=__proto__xx'
    ]) {
      assert.equal(readShareIdFromSearch(s).status, 'invalid_id', s);
    }
    assert.equal(readShareIdFromSearch('?practiceShare=' + 'a'.repeat(10)).status, 'ok');
    assert.equal(readShareIdFromSearch('?practiceShare=' + 'a'.repeat(32)).status, 'ok');
  });
});

/* ---------------- ?api= guard ---------------- */

describe('?api= origin guard', () => {
  const PAGE = 'https://samatia.app';

  it('defaults to the production cloud origin', () => {
    assert.equal(DEFAULT_SHARE_API_ORIGIN, 'https://focus-tiger-cloud.ihiro.workers.dev');
    assert.equal(resolveShareApiOrigin('?practiceShare=' + ID, PAGE).origin, DEFAULT_SHARE_API_ORIGIN);
    assert.equal(resolveShareApiOrigin('?api=', PAGE).origin, DEFAULT_SHARE_API_ORIGIN);
  });

  it('allows same-origin, allowlisted production, and local test origins', () => {
    assert.equal(resolveShareApiOrigin('?api=https://samatia.app', PAGE).origin, 'https://samatia.app');
    assert.equal(resolveShareApiOrigin('?api=' + encodeURIComponent(DEFAULT_SHARE_API_ORIGIN + '/x'), PAGE).origin, DEFAULT_SHARE_API_ORIGIN);
    assert.equal(resolveShareApiOrigin('?api=http://localhost:8787', PAGE).origin, 'http://localhost:8787');
    assert.equal(resolveShareApiOrigin('?api=http://127.0.0.1:8787/', PAGE).origin, 'http://127.0.0.1:8787');
  });

  it('rejects external, script, credentialed, and non-http overrides', () => {
    for (const bad of [
      'https://evil.example',
      'https://focus-tiger-cloud.ihiro.workers.dev.evil.example',
      'http://focus-tiger-cloud.ihiro.workers.dev',
      'javascript:alert(1)',
      'data:text/html,hi',
      'https://user:pass@focus-tiger-cloud.ihiro.workers.dev',
      'https://user@evil.example',
      '//evil.example',
      '/api',
      'file:///etc/passwd',
      'https://localhost:8787',
      'http://localhost.evil.example',
      'http://[::1]:8787'
    ]) {
      const r = resolveShareApiOrigin('?api=' + encodeURIComponent(bad), PAGE);
      assert.equal(r.origin, DEFAULT_SHARE_API_ORIGIN, bad);
      assert.equal(r.overridden, false, bad);
    }
  });

  it('does not treat a non-http page origin as same-origin', () => {
    assert.equal(resolveShareApiOrigin('?api=https://evil.example', 'null').origin, DEFAULT_SHARE_API_ORIGIN);
  });

  it('builds the GET URL with an encoded id', () => {
    assert.equal(
      buildShareApiUrl(DEFAULT_SHARE_API_ORIGIN, ID),
      DEFAULT_SHARE_API_ORIGIN + '/api/custom-ritual-shares/' + ID
    );
    assert.equal(buildShareDeepLink(ID), 'focus-tiger://app/?practiceShare=' + ID);
  });
});

/* ---------------- display model ---------------- */

describe('ritual display model', () => {
  it('builds title, totals, and ordered steps from the real GET shape', () => {
    const r = buildShareDisplayModel(ritualBody());
    assert.equal(r.ok, true);
    const m = r.model;
    assert.equal(m.title, 'Evening settle');
    // breath: (4+2+4+0)*3 = 30s, silence 120s
    assert.equal(m.totalSeconds, 150);
    assert.equal(m.totalDurationLabel, '2 min 30 sec');
    assert.equal(m.stepCountLabel, '5 steps');
    assert.equal(m.localeLabel, 'English');
    assert.deepEqual(m.steps.map((s) => s.label), [
      'Opening bell',
      'Breathing',
      'Quiet sitting',
      'Reflection',
      'Closing bell'
    ]);
    assert.match(m.steps[1].detail, /in 4s · hold 2s · out 4s · 3 rounds/);
  });

  it('formats durations cleanly', () => {
    assert.equal(formatShareDuration(45), '45 sec');
    assert.equal(formatShareDuration(60), '1 min');
    assert.equal(formatShareDuration(125), '2 min 5 sec');
    assert.equal(formatShareDuration(3600), '1 hr');
    assert.equal(formatShareDuration(3900), '1 hr 5 min');
    assert.equal(formatShareDuration(NaN), '0 sec');
  });

  it('keeps XSS strings as plain text', () => {
    const xss = '<img src=x onerror=alert(1)>';
    const r = buildShareDisplayModel(ritualBody({ title: xss, steps: [{ kind: 'prompt', text: '<script>alert(1)</script>hi' }] }));
    assert.equal(r.ok, true);
    // Angle brackets are dropped defensively; the rest stays plain text for textContent.
    assert.equal(r.model.title, 'img src=x onerror=alert(1)');
    assert.equal(r.model.steps[0].detail, 'scriptalert(1)/scripthi');
    const amp = buildShareDisplayModel(ritualBody({ title: 'Calm & "kind"' }));
    assert.equal(amp.model.title, 'Calm & "kind"');
  });

  it('sanitizes non-finite and negative durations', () => {
    const r = buildShareDisplayModel(
      ritualBody({
        steps: [
          { kind: 'silence', durationSec: 'NaN' },
          { kind: 'silence', durationSec: -5 },
          { kind: 'breath', inhaleSec: Infinity, holdSec: 'x', exhaleSec: null, waitSec: -1, rounds: NaN }
        ]
      })
    );
    assert.equal(r.ok, true);
    for (const s of r.model.steps) assert.ok(Number.isFinite(s.seconds) && s.seconds >= 0);
    assert.equal(r.model.steps[0].seconds, 60);
    assert.ok(Number.isFinite(r.model.totalSeconds));
  });

  it('rejects malformed, empty, oversized, and prototype-shaped payloads', () => {
    const cases = [
      null,
      'string',
      [],
      {},
      { kind: 'other', shareVersion: 1, ritual: ritualBody().ritual },
      { ...ritualBody(), shareVersion: 2 },
      ritualBody({ steps: [] }),
      ritualBody({ steps: 'nope' }),
      ritualBody({ steps: Array.from({ length: 13 }, () => ({ kind: 'bell', role: 'open' })) }),
      ritualBody({ title: '   ' }),
      ritualBody({ title: 42 }),
      ritualBody({ locale: 'fr' }),
      ritualBody({ schemaVersion: 9 }),
      ritualBody({ steps: [{ kind: 'unknown' }] }),
      ritualBody({ steps: [null] }),
      ritualBody({ steps: [{ kind: 'prompt', text: '' }] }),
      JSON.parse('{"__proto__":{"kind":"custom-ritual-share"}}')
    ];
    for (const c of cases) {
      const r = buildShareDisplayModel(c);
      assert.equal(r.ok, false, JSON.stringify(c));
      assert.equal(r.reason, 'malformed');
    }
    assert.equal({}.polluted, undefined);
    // An own __proto__ key from JSON is ignored, not rejected, and never pollutes.
    const proto = buildShareDisplayModel(JSON.parse('{"kind":"custom-ritual-share","shareVersion":1,"__proto__":{"polluted":true},"ritual":{"schemaVersion":1,"title":"x","locale":"en","steps":[{"kind":"bell","__proto__":{"polluted":true}}]}}'));
    assert.equal(proto.ok, true);
    assert.equal(proto.model.steps[0].label, 'Opening bell');
    assert.equal({}.polluted, undefined);
  });

  it('ignores inherited prototype keys on steps', () => {
    const step = Object.create({ kind: 'bell', role: 'open' });
    const r = buildShareDisplayModel(ritualBody({ steps: [step] }));
    assert.equal(r.ok, false);
  });
});

/* ---------------- error mapping ---------------- */

describe('gentle error mapping', () => {
  it('maps statuses to controlled kinds', () => {
    assert.equal(errorKindForStatus(404), 'not_found');
    assert.equal(errorKindForStatus(410), 'not_found');
    assert.equal(errorKindForStatus(429), 'rate_limited');
    assert.equal(errorKindForStatus(500), 'unavailable');
    assert.equal(errorKindForStatus(502), 'unavailable');
    assert.equal(errorKindForStatus(503), 'unavailable');
  });

  it('every error kind has calm copy with no status codes, stacks, or raw errors', () => {
    for (const kind of ['missing', 'invalid_id', 'not_found', 'rate_limited', 'unavailable', 'offline', 'timeout', 'malformed', 'weird', '__proto__', 'constructor']) {
      const c = shareErrorCopy(kind);
      assert.ok(c.title.length > 0 && c.body.length > 0, kind);
      const text = c.title + ' ' + c.body;
      assert.doesNotMatch(text, /\b[1-5]\d\d\b|HTTP|Error|stack|https?:|undefined|workers\.dev/i, kind);
    }
    assert.equal(Object.keys(SHARE_ERROR_COPY).length, 8);
  });
});

/* ---------------- fetch helper ---------------- */

describe('fetchSharedPractice', () => {
  const base = { shareId: ID, apiOrigin: DEFAULT_SHARE_API_ORIGIN };

  it('returns the model on success and sends a read-only JSON GET', async () => {
    let seen;
    const r = await fetchSharedPractice({
      ...base,
      fetchImpl: async (url, init) => {
        seen = { url, init };
        return jsonResponse(200, ritualBody());
      }
    });
    assert.equal(r.ok, true);
    assert.equal(r.model.title, 'Evening settle');
    assert.equal(seen.url, DEFAULT_SHARE_API_ORIGIN + '/api/custom-ritual-shares/' + ID);
    assert.equal(seen.init.method, 'GET');
    assert.equal(seen.init.headers.Accept, 'application/json');
    assert.equal(seen.init.credentials, 'omit');
  });

  it('does not call the network for an invalid id', async () => {
    let called = false;
    const r = await fetchSharedPractice({ ...base, shareId: 'bad', fetchImpl: async () => { called = true; } });
    assert.deepEqual(r, { ok: false, errorKind: 'invalid_id' });
    assert.equal(called, false);
  });

  it('maps 404, 429, 500, 502 HTML, invalid JSON, empty body, and bad payload', async () => {
    const cases = [
      [jsonResponse(404, { error: 'not_found', detail: 'Share not found' }), 'not_found'],
      [jsonResponse(429, { error: 'rate_limited' }), 'rate_limited'],
      [jsonResponse(500, { error: 'boom' }), 'unavailable'],
      [jsonResponse(503, ''), 'unavailable'],
      [jsonResponse(502, '<html><body>Bad gateway</body></html>'), 'unavailable'],
      [jsonResponse(200, '<html>not json</html>'), 'malformed'],
      [jsonResponse(200, '{bad json'), 'malformed'],
      [jsonResponse(200, ''), 'malformed'],
      [jsonResponse(200, { kind: 'custom-ritual-share', shareVersion: 1, ritual: { schemaVersion: 1, title: 'x', locale: 'en', steps: [] } }), 'malformed']
    ];
    for (const [res, kind] of cases) {
      const r = await fetchSharedPractice({ ...base, fetchImpl: async () => res });
      assert.deepEqual(r, { ok: false, errorKind: kind }, kind);
    }
  });

  it('maps network failure to offline and abort to timeout', async () => {
    const offline = await fetchSharedPractice({
      ...base,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch https://internal.example');
      }
    });
    assert.deepEqual(offline, { ok: false, errorKind: 'offline' });

    const timeout = await fetchSharedPractice({
      ...base,
      timeoutMs: 20,
      fetchImpl: (url, init) =>
        new Promise((_, reject) => {
          init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        })
    });
    assert.deepEqual(timeout, { ok: false, errorKind: 'timeout' });
  });
});

/* ---------------- DOM rendering with a tiny stub ---------------- */

class FakeNode {
  constructor(tag, doc) {
    this.tagName = tag;
    this.ownerDocument = doc;
    this.children = [];
    this.attributes = {};
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this._text = '';
    this.listeners = {};
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  appendChild(c) {
    this.children.push(c);
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    return c;
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  removeAttribute(k) {
    delete this.attributes[k];
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  set innerHTML(_) {
    throw new Error('innerHTML must not be used');
  }
}

function fakeDocument() {
  const ids = [
    'share-loading', 'share-error', 'share-content', 'share-title', 'share-meta', 'share-steps',
    'share-error-title', 'share-error-body', 'share-actions', 'share-open', 'share-copy',
    'share-code', 'share-code-line', 'share-copy-feedback'
  ];
  const doc = {
    nodes: {},
    createElement(tag) {
      return new FakeNode(tag, doc);
    }
  };
  for (const id of ids) doc.nodes[id] = new FakeNode('div', doc);
  doc.body = new FakeNode('body', doc);
  doc.getElementById = (id) => doc.nodes[id] ?? null;
  return doc;
}

describe('DOM rendering', () => {
  it('renders the ritual with text nodes and wires the deep link', () => {
    const doc = fakeDocument();
    const model = buildShareDisplayModel(ritualBody({ title: '<b>Bold</b> calm' })).model;
    renderShareModel(doc, model, ID);
    assert.equal(doc.nodes['share-content'].hidden, false);
    assert.equal(doc.nodes['share-title'].textContent, 'bBold/b calm');
    assert.equal(doc.nodes['share-steps'].children.length, 5);
    assert.equal(doc.nodes['share-open'].attributes.href, 'focus-tiger://app/?practiceShare=' + ID);
    assert.equal(doc.nodes['share-code'].textContent, ID);
    assert.equal(doc.nodes['share-actions'].hidden, false);
  });

  it('shows gentle copy and hides actions for missing / invalid / not found', () => {
    for (const kind of ['missing', 'invalid_id', 'not_found', 'malformed']) {
      const doc = fakeDocument();
      renderShareError(doc, kind, ID);
      assert.equal(doc.nodes['share-error'].hidden, false);
      assert.equal(doc.nodes['share-error-title'].textContent, SHARE_ERROR_COPY[kind].title);
      assert.equal(doc.nodes['share-actions'].hidden, true);
      assert.equal(doc.nodes['share-code-line'].hidden, true);
    }
  });

  it('keeps copy / open available when a valid code fails temporarily', () => {
    const doc = fakeDocument();
    renderShareError(doc, 'offline', ID);
    assert.equal(doc.nodes['share-actions'].hidden, false);
    assert.equal(doc.nodes['share-open'].attributes.href, 'focus-tiger://app/?practiceShare=' + ID);
  });

  it('boots end to end: missing param, success, and 404', async () => {
    const mk = (search, fetchImpl) => ({
      document: fakeDocument(),
      location: { search, origin: 'https://samatia.app' },
      fetch: fetchImpl,
      navigator: {}
    });
    const missing = mk('', async () => { throw new Error('should not fetch'); });
    assert.equal((await bootSharePage(missing)).errorKind, 'missing');

    const ok = mk('?practiceShare=' + ID, async () => jsonResponse(200, ritualBody()));
    assert.equal((await bootSharePage(ok)).ok, true);
    assert.equal(ok.document.nodes['share-title'].textContent, 'Evening settle');

    const gone = mk('?id=' + ID, async () => jsonResponse(404, {}));
    assert.equal((await bootSharePage(gone)).errorKind, 'not_found');
    assert.equal(gone.document.nodes['share-error-body'].textContent, SHARE_ERROR_COPY.not_found.body);
  });
});

/* ---------------- T152-K1b grounding and reflection ---------------- */

describe('grounding and reflection share steps', () => {
  const mixed = () => [
    { kind: 'bell', role: 'open' },
    { kind: 'breath', inhaleSec: 4, holdSec: 2, exhaleSec: 4, waitSec: 0, rounds: 3 },
    { kind: 'grounding', durationSec: 90, text: 'Feel your feet.' },
    { kind: 'silence', durationSec: 120 },
    { kind: 'prompt', text: 'Notice one thing around you.' },
    { kind: 'grounding', durationSec: 45 },
    { kind: 'reflection', text: 'What feels clearer now?', durationSec: 30 },
    { kind: 'reflection' },
    { kind: 'bell', role: 'close' }
  ];

  const expected = {
    en: {
      grounding: 'Grounding',
      reflection: 'One-line reflection',
      groundingDetail: '1 min 30 sec · Feel your feet.',
      groundingOnly: '45 sec',
      skip: 'Optional · you can skip this step'
    },
    ja: {
      grounding: 'グラウンディング',
      reflection: 'ひとこと振り返り',
      groundingDetail: '1分30秒 · Feel your feet.',
      groundingOnly: '45秒',
      skip: '任意・スキップできます'
    },
    zh: {
      grounding: '安定身心',
      reflection: '一句话回顾',
      groundingDetail: '1分钟30秒 · Feel your feet.',
      groundingOnly: '45秒',
      skip: '可选 · 可随时跳过'
    }
  };

  for (const locale of ['en', 'ja', 'zh']) {
    it('renders grounding and reflection in ' + locale + ' and counts every step', async () => {
      const body = ritualBody({ locale, steps: mixed() });
      const before = JSON.stringify(body);
      const doc = fakeDocument();
      const result = await bootSharePage({
        document: doc,
        location: { search: '?practiceShare=' + ID, origin: 'https://samatia.app' },
        fetch: async () => jsonResponse(200, body),
        navigator: {}
      });
      assert.equal(result.ok, true);
      const m = result.model;
      const e = expected[locale];
      assert.equal(m.locale, locale);
      assert.deepEqual(m.steps.map((step) => step.kind), mixed().map((step) => step.kind));
      assert.equal(m.stepCount, 9);
      assert.equal(m.stepCountLabel, '9 steps');
      // 30 + 90 + 120 + 45; neither reflection adds time, even with a countdown.
      assert.equal(m.totalSeconds, 285);
      assert.equal(m.totalDurationLabel, '4 min 45 sec');
      assert.deepEqual(m.steps[2], { kind: 'grounding', label: e.grounding, detail: e.groundingDetail, seconds: 90 });
      assert.deepEqual(m.steps[5], { kind: 'grounding', label: e.grounding, detail: e.groundingOnly, seconds: 45 });
      assert.deepEqual(m.steps[6], {
        kind: 'reflection',
        label: e.reflection,
        detail: e.skip + ' · What feels clearer now?',
        seconds: 0
      });
      assert.deepEqual(m.steps[7], { kind: 'reflection', label: e.reflection, detail: e.skip, seconds: 0 });

      const items = doc.nodes['share-steps'].children;
      assert.equal(items.length, 9);
      assert.equal(items[2].children[1].children[0].textContent, e.grounding);
      assert.equal(items[2].children[1].children[1].textContent, e.groundingDetail);
      assert.equal(items[7].children[0].textContent, '8');
      assert.equal(items[7].children[1].children[0].textContent, e.reflection);
      assert.equal(items[7].children[1].children[1].textContent, e.skip);
      assert.match(doc.nodes['share-meta'].textContent, /4 min 45 sec · 9 steps/);
      assert.equal(JSON.stringify(body), before);
      assert.doesNotMatch(
        [expected.en.grounding, expected.en.reflection, expected.en.skip].join(' '),
        /\b(god|pray|prayer|sacred|spiritual|holy|buddha|buddhist|zen|soul|blessing|meditation)\b/i
      );
    });
  }

  it('shows Chinese for the new steps to Chinese-language viewers of en / ja shares', async () => {
    for (const locale of ['en', 'ja']) {
      for (const language of ['zh', 'zh-CN', 'zh-TW', 'zh_Hans']) {
        const doc = fakeDocument();
        const r = await bootSharePage({
          document: doc,
          location: { search: '?practiceShare=' + ID, origin: 'https://samatia.app' },
          fetch: async () => jsonResponse(200, ritualBody({ locale, steps: mixed() })),
          navigator: { language }
        });
        assert.equal(r.ok, true);
        assert.equal(r.model.locale, locale);
        assert.equal(doc.nodes['share-steps'].children[2].children[1].children[0].textContent, '安定身心');
        assert.equal(doc.nodes['share-steps'].children[7].children[1].children[1].textContent, expected.zh.skip);
        assert.equal(r.model.steps[0].label, 'Opening bell');
      }
    }
    const other = buildShareDisplayModel(ritualBody({ locale: 'ja', steps: mixed() }), 'en-US');
    assert.equal(other.model.steps[2].label, 'グラウンディング');
  });

  it('normalizes grounding durations and always counts reflection as zero practice time', () => {
    const grounding = [
      [undefined, 60], [null, 60], [0, 60], [-5, 60], ['NaN', 60], [Infinity, 60],
      [1, 1], [60.9, 60], ['120', 120], [86400, 86400], [999999, 86400]
    ];
    for (const [durationSec, seconds] of grounding) {
      const step = { kind: 'grounding' };
      if (durationSec !== undefined) step.durationSec = durationSec;
      const r = buildShareDisplayModel(ritualBody({ steps: [step] }));
      assert.equal(r.ok, true);
      assert.deepEqual(r.model.steps[0], {
        kind: 'grounding', label: 'Grounding', detail: formatShareDuration(seconds), seconds
      });
      assert.equal(r.model.totalSeconds, seconds);
      assert.equal(r.model.stepCountLabel, '1 step');
    }

    for (const locale of ['en', 'ja', 'zh']) {
      for (const durationSec of [undefined, null, 0, -1, 30, 3600, 99999, 'x']) {
        const step = durationSec === undefined ? { kind: 'reflection' } : { kind: 'reflection', durationSec };
        const r = buildShareDisplayModel(ritualBody({ locale, steps: [step] }));
        assert.equal(r.ok, true);
        assert.equal(r.model.totalSeconds, 0);
        assert.equal(r.model.totalDurationLabel, 'A short practice');
        assert.equal(r.model.stepCount, 1);
        assert.equal(r.model.steps[0].detail, expected[locale].skip);
      }
    }

    const localized = buildShareDisplayModel(ritualBody({
      locale: 'ja',
      steps: [
        { kind: 'grounding', durationSec: 60 },
        { kind: 'grounding', durationSec: 3600 },
        { kind: 'grounding', durationSec: 3900 }
      ]
    }));
    assert.deepEqual(localized.model.steps.map((step) => step.detail), ['1分', '1時間', '1時間5分']);
    const chinese = buildShareDisplayModel(ritualBody({
      locale: 'zh',
      steps: [{ kind: 'grounding', durationSec: 3900 }]
    }));
    assert.equal(chinese.model.steps[0].detail, '1小时5分钟');
  });

  it('keeps optional cues optional and limits them to 120 characters', () => {
    for (const kind of ['grounding', 'reflection']) {
      const plain = buildShareDisplayModel(ritualBody({ steps: [{ kind, ...(kind === 'grounding' ? { durationSec: 60 } : {}) }] }));
      for (const text of [undefined, null, '', '   ', '<>', 42, { html: 'x' }, ['x']]) {
        const step = { kind, text, ...(kind === 'grounding' ? { durationSec: 60 } : {}) };
        const r = buildShareDisplayModel(ritualBody({ steps: [step] }));
        assert.equal(r.ok, true);
        assert.deepEqual(r.model.steps, plain.model.steps);
      }
      const long = buildShareDisplayModel(ritualBody({ steps: [{ kind, durationSec: 60, text: 'a'.repeat(200) }] }));
      assert.equal(long.ok, true);
      assert.ok(long.model.steps[0].detail.endsWith(' · ' + 'a'.repeat(120)));

      const inherited = Object.assign(Object.create({ text: 'inherited cue', durationSec: 300 }), { kind });
      const r = buildShareDisplayModel(ritualBody({ steps: [inherited] }));
      assert.equal(r.ok, true);
      assert.deepEqual(r.model.steps, plain.model.steps);
    }
  });

  it('enforces the 12-step limit and rejects unknown or non-wire kinds', () => {
    const twelve = Array.from({ length: 12 }, (_, i) =>
      i % 2 === 0 ? { kind: 'grounding', durationSec: 10 } : { kind: 'reflection' }
    );
    const ok = buildShareDisplayModel(ritualBody({ steps: twelve }));
    assert.equal(ok.ok, true);
    assert.equal(ok.model.stepCount, 12);
    assert.equal(ok.model.totalSeconds, 60);
    assert.equal(buildShareDisplayModel(ritualBody({ steps: [...twelve, { kind: 'reflection' }] })).ok, false);
    for (const step of [
      { kind: 'ambient' }, { kind: '__proto__' }, { kind: 'constructor' },
      { kind: '<img src=x onerror=alert(1)>', text: 'hello' },
      { type: 'grounding', durationSec: 60 }, { type: 'reflection', text: 'hello' }
    ]) {
      assert.deepEqual(buildShareDisplayModel(ritualBody({ steps: [step] })), { ok: false, reason: 'malformed' });
    }
    assert.equal(buildShareDisplayModel(ritualBody({ locale: '__proto__', steps: [{ kind: 'reflection' }] })).ok, false);
  });

  it('renders untrusted grounding and reflection fields only as sanitized plain text', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      const malicious = '<img src=x onerror=alert(1)>\u202E\u0000 Calm & "kind"';
      const r = buildShareDisplayModel(ritualBody({
        locale,
        title: '<b>Shared</b>',
        steps: [
          {
            kind: 'grounding',
            durationSec: '<svg onload=alert(1)>',
            text: malicious,
            label: 'injected label',
            detail: 'injected detail'
          },
          {
            kind: 'reflection',
            durationSec: 30,
            text: '<script>alert(2)<\/script>',
            prompt: 'injected prompt',
            label: 'injected label'
          }
        ]
      }));
      assert.equal(r.ok, true);
      const doc = fakeDocument();
      renderShareModel(doc, r.model, ID);
      const list = doc.nodes['share-steps'];
      assert.equal(list.children.length, 2);
      assert.ok(r.model.steps[1].detail.endsWith(' · scriptalert(2)/script'));
      assert.ok(r.model.steps[0].detail.endsWith(' · img src=x onerror=alert(1) Calm & "kind"'));
      assert.equal(r.model.steps[0].seconds, 60);
      assert.equal(r.model.steps[0].label, expected[locale].grounding);
      assert.equal(r.model.steps[1].label, expected[locale].reflection);
      assert.doesNotMatch(list.textContent, /[<>\u202E\u0000]|injected/);
      assert.equal(doc.nodes['share-title'].textContent, 'bShared/b');
      const walk = (node) => {
        assert.ok(['li', 'span', 'div', 'p'].includes(node.tagName), node.tagName);
        assert.deepEqual(node.attributes, {});
        for (const child of node.children) walk(child);
      };
      for (const item of list.children) walk(item);
    }
  });

  it('keeps legacy four-step shares identical, including for Chinese-language viewers', () => {
    const steps = [
      { kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 6, waitSec: 0, rounds: 2 },
      { kind: 'silence', durationSec: 60, intervalBellSec: 30 },
      { kind: 'bell', role: 'interval' },
      { kind: 'prompt', text: 'Take one gentle pause.' }
    ];
    const expectedSteps = [
      { kind: 'breath', label: 'Breathing', detail: 'in 4s · out 6s · 2 rounds', seconds: 20 },
      { kind: 'silence', label: 'Quiet sitting', detail: '1 min', seconds: 60 },
      { kind: 'bell', label: 'Interval bell', detail: '', seconds: 0 },
      { kind: 'prompt', label: 'Reflection', detail: 'Take one gentle pause.', seconds: 0 }
    ];
    for (const locale of ['en', 'ja']) {
      const body = ritualBody({ locale, steps });
      const r = buildShareDisplayModel(body);
      assert.equal(r.ok, true);
      assert.deepEqual(r.model, {
        title: 'Evening settle',
        locale,
        localeLabel: locale === 'ja' ? '日本語' : 'English',
        stepCount: 4,
        stepCountLabel: '4 steps',
        totalSeconds: 80,
        totalDurationLabel: '1 min 20 sec',
        steps: expectedSteps
      });
      assert.deepEqual(buildShareDisplayModel(body, 'zh-CN'), r);
      const extended = buildShareDisplayModel(ritualBody({
        locale,
        steps: [...steps, { kind: 'grounding', durationSec: 60 }, { kind: 'reflection' }]
      }));
      assert.deepEqual(extended.model.steps.slice(0, 4), expectedSteps);
      assert.equal(extended.model.stepCount, 6);
      assert.equal(extended.model.totalSeconds, 140);
    }
  });
});
