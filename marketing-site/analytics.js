/* Samatia marketing site · first-party cookieless aggregate analytics (Marketing B2). No cookies, no PII. */
(() => {
  const w = window, d = document, EVENTS = ['pageview', 'download_click', 'gate_shown', 'gate_email_submitted', 'gate_waitlist_joined'];
  const PROD = ['twinsology.com', 'www.twinsology.com', 'samatia.net', 'www.samatia.net', 'samatia.app', 'www.samatia.app'];
  const cfg = w.__SAMATIA_ANALYTICS_CONFIG__ || {}, tag = d.currentScript || {};
  const ds = tag.dataset || {};
  const endpoint = cfg.endpoint || ds.endpoint || 'https://focus-tiger-cloud.ihiro.workers.dev/api/site-analytics/event';
  const override = cfg.enabled !== undefined ? cfg.enabled : ds.enabled !== undefined ? ds.enabled === 'true' : undefined;
  const live = location.protocol === 'https:' && PROD.indexOf(location.hostname) >= 0;
  const on = override === undefined ? live : override === true || override === 'true';
  const send = (name) => {
    try {
      if (!on || EVENTS.indexOf(name) < 0) return;
      const q = new URLSearchParams(location.search);
      let ref = ''; try { ref = d.referrer ? new URL(d.referrer).hostname : ''; } catch (e) {}
      const width = w.innerWidth || 1280;
      const body = JSON.stringify({ event: name, pathname: location.pathname,
        lang: (d.documentElement.lang || 'en').toLowerCase().indexOf('ja') === 0 ? 'ja' : 'en',
        device: width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop', referrerHost: ref,
        utm_source: q.get('utm_source') || '', utm_medium: q.get('utm_medium') || '', utm_campaign: q.get('utm_campaign') || '' });
      if (!(navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain' }))))
        fetch(endpoint, { method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain' } }).catch(() => {});
    } catch (e) {}
  };
  w.samatiaTrack = send;
  // download_click: one delegated listener for every download / get-the-app entry
  // (marked data-analytics-event="download_click", or any direct .dmg link).
  // Page comes from pathname; no extra fields, no PII.
  const DL = '[data-analytics-event="download_click"], a[href$=".dmg"], a[href*=".dmg?"]';
  if (d.addEventListener) d.addEventListener('click', (e) => {
    try { const t = e.target; if (t && t.closest && t.closest(DL)) send('download_click'); } catch (err) {}
  }, true);
  send('pageview');
})();
