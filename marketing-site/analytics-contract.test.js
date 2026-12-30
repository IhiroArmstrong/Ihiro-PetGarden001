import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
