import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');
const src = read('analytics.js');
const PAGES = ['index.html', 'ja.html', 'privacy.html', 'wellness.html', '404.html'];

function run({ href, referrer = '', lang = 'en', width = 1280, config, beacon = true, dataset = {} }) {
  const sent = [];
  const loc = new URL(href);
  const win = {
    innerWidth: width,
    __SAMATIA_ANALYTICS_CONFIG__: config,
    location: loc,
    fetch: (url, init) => { sent.push({ url, body: init.body, via: 'fetch' }); return Promise.resolve(); },
  };
  const doc = {
    currentScript: { dataset },
    referrer,
    documentElement: { lang },
    cookieWrites: 0,
  };
  Object.defineProperty(doc, 'cookie', { get: () => '', set: () => { doc.cookieWrites++; } });
  win.navigator = beacon ? { sendBeacon: (url, blob) => { sent.push({ url, blob, via: 'beacon' }); return true; } } : {};
  win.window = win;
  vm.runInNewContext(src, { window: win, document: doc, navigator: win.navigator, location: loc, URL, URLSearchParams, Blob, fetch: win.fetch });
  return { win, doc, sent, body: async (i = 0) => JSON.parse(sent[i].blob ? await sent[i].blob.text() : sent[i].body) };
}

describe('marketing-site analytics contract', () => {
  it('analytics.js is < 50 lines, no cookies, no third-party deps', () => {
    assert.ok(src.split('\n').filter((l, i, a) => !(i === a.length - 1 && l === '')).length < 50);
    assert.doesNotMatch(src, /document\.cookie|localStorage|sessionStorage|\bimport\b|require\(/);
  });

  it('reports pageview on production hosts only', async () => {
    for (const h of ['https://twinsology.com/', 'https://www.twinsology.com/ja.html', 'https://samatia.net/', 'https://www.samatia.net/', 'https://samatia.app/', 'https://www.samatia.app/']) {
      assert.equal(run({ href: h }).sent.length, 1, h);
    }
    for (const h of ['http://localhost:4173/', 'http://127.0.0.1:4173/', 'file:///tmp/marketing-site/index.html', 'https://abc.twinsology-marketing.pages.dev/', 'http://twinsology.com/']) {
      const r = run({ href: h });
      assert.equal(r.sent.length, 0, h);
      r.win.samatiaTrack('download_click');
      assert.equal(r.sent.length, 0, h);
    }
  });

  it('supports config override', () => {
    assert.equal(run({ href: 'http://127.0.0.1:4173/', config: { enabled: true, endpoint: 'https://example.test/e' } }).sent[0].url, 'https://example.test/e');
    assert.equal(run({ href: 'http://127.0.0.1:4173/', dataset: { enabled: 'true' } }).sent.length, 1);
    assert.equal(run({ href: 'https://twinsology.com/', config: { enabled: false } }).sent.length, 0);
  });

  it('sends only non-personal fields; referrerHost is hostname only', async () => {
    const r = run({ href: 'https://twinsology.com/ja.html?utm_source=reddit&utm_medium=social&utm_campaign=mac-launch&email=a@b.c', referrer: 'https://www.google.com/search?q=secret', lang: 'ja', width: 390 });
    const b = await r.body();
    assert.deepEqual(b, { event: 'pageview', pathname: '/ja.html', lang: 'ja', device: 'mobile', referrerHost: 'www.google.com', utm_source: 'reddit', utm_medium: 'social', utm_campaign: 'mac-launch' });
    assert.equal(r.doc.cookieWrites, 0);
    assert.ok(!JSON.stringify(b).includes('@'));
    assert.equal(run({ href: 'https://twinsology.com/', width: 800 }).sent.length, 1);
  });

  it('samatiaTrack sends 4 fixed events and ignores others; fetch fallback', async () => {
    const r = run({ href: 'https://twinsology.com/', beacon: false });
    for (const e of ['download_click', 'gate_shown', 'gate_email_submitted', 'gate_waitlist_joined', 'unknown_event']) r.win.samatiaTrack(e);
    assert.equal(r.sent.length, 5);
    const names = [];
    for (let i = 0; i < r.sent.length; i++) names.push((await r.body(i)).event);
    assert.deepEqual(names, ['pageview', 'download_click', 'gate_shown', 'gate_email_submitted', 'gate_waitlist_joined']);
    assert.ok(r.sent.every((s) => s.via === 'fetch'));
  });

  it('all 5 pages load ./analytics.js before </body> and keep viewport meta', () => {
    for (const p of PAGES) {
      const html = read(p);
      assert.match(html, /<script defer src="\.\/analytics\.js"><\/script>\s*<\/body>/, p);
      assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" \/>/, p);
    }
    assert.match(read('privacy.html'), /first-party, cookieless/);
  });
});

describe('marketing-site download_click binding', () => {
  const htmlFiles = readdirSync(dir).filter((f) => f.endsWith('.html')).sort();
  const DOWNLOAD_TEXT = /\bdownload\b|ダウンロード|下载|下載/i;

  function anchors(html) {
    return [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map((m) => m[0]);
  }
  const isDownloadEntry = (a) =>
    /data-analytics-event="download_click"/.test(a) ||
    /href="[^"]*\.dmg(?:[?#][^"]*)?"/i.test(a) ||
    DOWNLOAD_TEXT.test(a.replace(/<[^>]+>/g, ' '));

  function runClicks({ href, lang = 'en', config = { enabled: true } }) {
    const sent = [];
    const listeners = [];
    const loc = new URL(href);
    const win = {
      innerWidth: 1280,
      __SAMATIA_ANALYTICS_CONFIG__: config,
      location: loc,
      fetch: (url, init) => { sent.push({ url, body: init.body }); return Promise.resolve(); },
    };
    const doc = {
      currentScript: { dataset: {} },
      referrer: '',
      documentElement: { lang },
      addEventListener: (type, fn, capture) => { listeners.push({ type, fn, capture }); },
    };
    win.navigator = { sendBeacon: (url, blob) => { sent.push({ url, blob }); return true; } };
    win.window = win;
    vm.runInNewContext(src, { window: win, document: doc, navigator: win.navigator, location: loc, URL, URLSearchParams, Blob, fetch: win.fetch });
    const click = (matchedSelector) => {
      for (const l of listeners.filter((x) => x.type === 'click')) {
        l.fn({ target: { closest: (sel) => (matchedSelector && sel === matchedSelector ? {} : null) } });
      }
    };
    return { sent, listeners, click, body: async (i) => JSON.parse(sent[i].blob ? await sent[i].blob.text() : sent[i].body) };
  }

  it('every download entry on every marketing page is bound to download_click and its page loads analytics.js', () => {
    let entries = 0;
    for (const p of htmlFiles) {
      const html = read(p);
      const found = anchors(html).filter(isDownloadEntry);
      for (const a of found) {
        entries++;
        assert.match(a, /data-analytics-event="download_click"|href="[^"]*\.dmg/i, p + ': ' + a);
      }
      if (found.length) assert.match(html, /<script defer src="\.\/analytics\.js"><\/script>/, p);
      assert.doesNotMatch(html, /\sonclick=/i, p + ': no inline handlers');
    }
    assert.ok(entries >= 1, 'share page download entry is inventoried');
    assert.match(read('share.html'), /id="share-download"[^>]*data-analytics-event="download_click"/);
  });

  it('early-access and waitlist mailto CTAs are not counted as download_click', () => {
    for (const p of ['index.html', 'ja.html']) {
      for (const a of anchors(read(p)).filter((x) => /mailto:/.test(x))) {
        assert.doesNotMatch(a, /data-analytics-event="download_click"/, p);
      }
    }
  });

  it('a click on a download entry sends one download_click with only the 8 non-personal fields', async () => {
    const r = runClicks({ href: 'https://samatia.app/share.html?practiceShare=abc123XYZ&utm_source=share', lang: 'en' });
    assert.equal(r.sent.length, 1, 'pageview only before click');
    const dl = r.listeners.find((l) => l.type === 'click');
    assert.ok(dl, 'delegated click listener installed');
    r.click('[data-analytics-event="download_click"], a[href$=".dmg"], a[href*=".dmg?"]');
    assert.equal(r.sent.length, 2);
    const b = await r.body(1);
    assert.equal(b.event, 'download_click');
    assert.deepEqual(Object.keys(b).sort(), ['device', 'event', 'lang', 'pathname', 'referrerHost', 'utm_campaign', 'utm_medium', 'utm_source']);
    assert.equal(b.pathname, '/share.html');
    assert.equal(b.utm_source, 'share');
    assert.ok(!JSON.stringify(b).includes('abc123XYZ'), 'share id (query) never sent');
    assert.ok(!JSON.stringify(b).includes('@'));
  });

  it('clicks elsewhere send nothing, and non-production hosts stay silent', () => {
    const r = runClicks({ href: 'https://samatia.app/share.html' });
    r.click(null);
    assert.equal(r.sent.length, 1);
    const local = runClicks({ href: 'http://127.0.0.1:4173/share.html', config: null });
    local.click('[data-analytics-event="download_click"], a[href$=".dmg"], a[href*=".dmg?"]');
    assert.equal(local.sent.length, 0);
  });

  it('binding adds no cookies, storage or third-party calls', () => {
    assert.doesNotMatch(src, /document\.cookie|localStorage|sessionStorage|XMLHttpRequest/);
    assert.ok(src.split('\n').filter((l, i, a) => !(i === a.length - 1 && l === '')).length < 50);
  });
});
