/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2a · Your Quiet Moments inline settings panel.
 * Preferences live in memory and leave only through caller callbacks.
 * Field names and values match the #32-K1a quiet moments store.
 */

import slice from '../locales/slices/quiet-moments-settings.json' with { type: 'json' };
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const QUIET_MOMENTS_PREFERENCE_DAYS = Object.freeze(['weekdays', 'weekends', 'everyday']);
export const QUIET_MOMENTS_PREFERENCE_THRESHOLDS = Object.freeze([60, 90]);
export const QUIET_MOMENTS_PREFERENCE_GROUNDING_LINK = 'samatia://practice?start=grounding';

const MOMENTS = Object.freeze([
  { id: 'beforeWork', key: 'BEFORE_WORK', days: 'weekdays' },
  { id: 'afterMeeting', key: 'AFTER_MEETING', days: 'everyday' },
  { id: 'afterLongStretch', key: 'AFTER_LONG_STRETCH', days: 'everyday' },
  { id: 'afterWork', key: 'AFTER_WORK', days: 'weekdays' },
  { id: 'weekendMorning', key: 'WEEKEND_MORNING', days: 'weekends' },
  { id: 'beforeSleep', key: 'BEFORE_SLEEP', days: 'everyday' }
]);
export const QUIET_MOMENTS_PREFERENCE_IDS = Object.freeze(MOMENTS.map((m) => m.id));

const DAY_KEYS = {
  weekdays: 'DAYS_WEEKDAYS',
  weekends: 'DAYS_WEEKENDS',
  everyday: 'DAYS_EVERYDAY'
};

let instanceCount = 0;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (value, key) => isObject(value) && Object.prototype.hasOwnProperty.call(value, key);
const clone = (value) => JSON.parse(JSON.stringify(value));

function normalizeDays(days) {
  const value = days === 'weekend' ? 'weekends' : days;
  return QUIET_MOMENTS_PREFERENCE_DAYS.includes(value) ? value : null;
}

function normalizeLocale(locale) {
  const tag = String(locale || 'en').toLowerCase();
  if (tag.startsWith('ja')) return 'ja';
  if (tag.startsWith('zh')) return 'zh';
  return 'en';
}

/** Read only preference fields; never copy unrelated personal content. */
export function normalizeQuietMomentsPreferences(input) {
  const source = isObject(input) ? input : {};
  const saved = isObject(source.moments) ? source.moments : {};
  const moments = {};
  for (const m of MOMENTS) {
    const p = own(saved, m.id) && isObject(saved[m.id]) ? saved[m.id] : {};
    moments[m.id] = {
      enabled: typeof p.enabled === 'boolean' ? p.enabled : true,
      days: normalizeDays(p.days) || m.days
    };
  }
  return {
    moments,
    longStretchThresholdMinutes: QUIET_MOMENTS_PREFERENCE_THRESHOLDS.includes(source.longStretchThresholdMinutes)
      ? source.longStretchThresholdMinutes
      : 60
  };
}


export function quietMomentsPreferenceCss() {
  const c = '.qm-preferences';
  return [
    '&, & * { box-sizing: border-box; }',
    '& {',
    '  position: relative;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 16px;',
    '  width: 100%;',
    '  max-width: 860px;',
    '  min-width: 0;',
    '  padding: 24px;',
    '  border: 1px solid rgba(165, 130, 86, 0.26);',
    '  border-radius: 22px;',
    '  background: rgba(255, 252, 245, 0.82);',
    '  backdrop-filter: blur(16px);',
    '  -webkit-backdrop-filter: blur(16px);',
    '  box-shadow: 0 8px 28px rgba(112, 86, 52, 0.10);',
    '  color: #4a3b2d;',
    '  font-family: inherit;',
    '  line-height: 1.5;',
    '  overflow-wrap: anywhere;',
    '}',
    '& [hidden] { display: none !important; }',
    '&:lang(ja) { line-break: strict; word-break: normal; }',
    '& h2, & h3, & p { margin: 0; }',
    '& h2 { font-size: 22px; font-weight: 600; color: #4a3b2d; }',
    '& h3 { font-size: 16px; font-weight: 600; color: #4a3b2d; }',
    '& .qm-muted { color: #6b5744; font-size: 13px; }',
    '& .qm-header, & .qm-card, & .qm-meeting, & .qm-ics { display: flex; flex-direction: column; gap: 10px; }',
    '& .qm-header { gap: 6px; }',
    '& .qm-list { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }',
    '& .qm-card {',
    '  height: 100%;',
    '  padding: 16px;',
    '  border: 1px solid rgba(165, 130, 86, 0.20);',
    '  border-radius: 16px;',
    '  background: rgba(248, 241, 226, 0.62);',
    '}',
    '& .qm-card-head, & .qm-row, & .qm-footer { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }',
    '& .qm-card-head { justify-content: space-between; }',
    '& .qm-label { flex: 0 0 100%; color: #6b5744; font-size: 12px; }',
    '& .qm-options { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }',
    '& .qm-meeting { border-top: 1px solid rgba(165, 130, 86, 0.20); padding-top: 12px; }',
    '& code {',
    '  font-size: 13px;',
    '  color: #4a3b2d;',
    '  background: rgba(255, 252, 245, 0.85);',
    '  border-radius: 8px;',
    '  padding: 6px 10px;',
    '  user-select: all;',
    '  -webkit-user-select: all;',
    '  overflow-wrap: anywhere;',
    '}',
    '& .qm-footer { justify-content: space-between; }',
    '& button {',
    '  appearance: none;',
    '  -webkit-appearance: none;',
    '  font-family: inherit;',
    '  font-size: 13px;',
    '  font-weight: 500;',
    '  line-height: 1.3;',
    '  min-height: 32px;',
    '  padding: 7px 12px;',
    '  border-radius: 12px;',
    '  cursor: pointer;',
    '  max-width: 100%;',
    '}',
    '& button.qm-primary {',
    '  background: ' + PRIMARY_BTN_BG + ';',
    '  color: ' + PRIMARY_BTN_TEXT + ';',
    '  border: 1px solid ' + PRIMARY_BTN_BORDER + ';',
    '  font-weight: 600;',
    '  box-shadow: 0 2px 8px rgba(142, 110, 33, 0.16);',
    '}',
    '& button.qm-primary:hover:not(:disabled) { background: ' + PRIMARY_BTN_BG_HOVER + '; }',
    '& button.qm-secondary {',
    '  background: ' + SECONDARY_BTN_BG + ';',
    '  color: ' + SECONDARY_BTN_TEXT + ';',
    '  border: 1px solid ' + SECONDARY_BTN_BORDER + ';',
    '  backdrop-filter: blur(10px);',
    '  -webkit-backdrop-filter: blur(10px);',
    '}',
    '& button.qm-secondary:hover:not(:disabled) { background: ' + SECONDARY_BTN_BG_HOVER + '; }',
    '& button:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 2px; }',
    '& button:disabled { cursor: default; opacity: 0.65; }',
    '& { container-type: inline-size; }',
    '@container (max-width: 600px) {',
    '  & .qm-list { grid-template-columns: 1fr; }',
    '}',
    '@media (max-width: 640px) {',
    '  & { padding: 16px; }',
    '  & .qm-list { grid-template-columns: 1fr; }',
    '}'
  ].join('\n').replaceAll('&', c);
}

/**
 * Create an inline panel. Nothing is persisted and no calendar is accessed.
 *
 * @param {any} container Mount point. Pass null to create a detached panel.
 * @param {object} [options]
 * @param {object} [options.initialState] #32-K1a state or preferences.
 * @param {string|function(): string} [options.locale]
 * @param {(preferences: object, change: object) => any} [options.onChange]
 * @param {(id: string, patch: object) => any} [options.onUpdateMoment]
 * @param {(minutes: number) => any} [options.onLongStretchThresholdChange]
 * @param {(url: string, detail: object) => any} [options.onCopyDeepLink]
 *   When supplied, the caller performs the copy. Returning false shows manual-copy guidance.
 *   Without it, the panel writes the link to the clipboard.
 * @param {(detail: object) => any} [options.onIcsGuidance]
 * @param {(detail: object) => any} [options.onRequestIcsExport]
 *   Only rendered when supplied. The caller decides how to prepare the file.
 * @param {(preferences: object) => any} [options.onDone]
 */
export function createQuietMomentsPreferenceUI(container, options = {}) {
  const doc = options.document || container?.ownerDocument || globalThis.document;
  if (!doc) throw new TypeError('quiet_moments_document_required');

  instanceCount += 1;
  const prefix = 'qm-preferences-' + instanceCount;
  let state = normalizeQuietMomentsPreferences(options.initialState ?? options.state);
  let opts = { ...options };
  let localeSource = options.locale;
  let destroyed = false;
  let icsOpen = false;
  let copyStatus = '';
  let generalStatus = '';
  let copyPending = false;
  let copySequence = 0;
  let listeners = [];
  let syncers = [];
  let mountedContainer = null;

  const el = (tag, className = '', text = '') => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== '') node.textContent = text;
    return node;
  };
  const append = (parent, ...children) => {
    for (const child of children) parent.appendChild(child);
    return parent;
  };
  const currentLocale = () => {
    try {
      if (typeof localeSource === 'function') return normalizeLocale(localeSource());
      if (localeSource) return normalizeLocale(localeSource);
      return normalizeLocale(doc.documentElement?.getAttribute?.('lang') || 'en');
    } catch {
      return 'en';
    }
  };
  const t = (shortKey) => {
    const key = 'QUIET_MOMENTS_SETTINGS_' + shortKey;
    return slice[currentLocale()]?.[key] ?? slice.en[key] ?? key;
  };
  const on = (node, type, fn) => {
    const wrapped = (event) => {
      if (!destroyed) return fn(event);
      return undefined;
    };
    node.addEventListener(type, wrapped);
    listeners.push([node, type, wrapped]);
  };
  const clearListeners = () => {
    for (const [node, type, fn] of listeners) node.removeEventListener(type, fn);
    listeners = [];
  };

  const root = el('section', 'qm-preferences');
  root.setAttribute('data-quiet-moments-preferences', '');
  root.setAttribute('aria-labelledby', prefix + '-title');

  const sync = () => {
    for (const fn of syncers) fn();
  };
  const setVariant = (button, primary) => {
    button.className = primary ? 'qm-primary' : 'qm-secondary';
  };
  const button = (action, text, handler) => {
    const b = el('button', 'qm-secondary', text);
    b.setAttribute('type', 'button');
    b.setAttribute('data-action', action);
    on(b, 'click', (event) => {
      if (b.disabled) return undefined;
      return handler(event);
    });
    return b;
  };

  // Preference changes are synchronous notifications. A throw or a false return
  // restores the previous preference so the panel and caller do not drift apart.
  const commit = (next, change) => {
    const previous = state;
    state = next;
    generalStatus = '';
    sync();
    const fail = () => {
      if (destroyed || state !== next) return;
      state = previous;
      generalStatus = 'CHANGE_FAILED';
      sync();
    };
    try {
      const calls = [];
      if (typeof opts.onChange === 'function') calls.push(() => opts.onChange(clone(next), clone(change)));
      if (change.type === 'moment' && typeof opts.onUpdateMoment === 'function') {
        calls.push(() => opts.onUpdateMoment(change.id, clone(change.patch)));
      }
      if (change.type === 'longStretchThreshold' && typeof opts.onLongStretchThresholdChange === 'function') {
        calls.push(() => opts.onLongStretchThresholdChange(change.minutes));
      }
      // Notify the general listener and any action-specific listener.
      const ordered = calls;
      for (const call of ordered) {
        const result = call();
        if (result === false) fail();
        else if (result && typeof result.then === 'function') {
          Promise.resolve(result).then((value) => { if (value === false) fail(); }, fail);
        }
      }
    } catch {
      fail();
    }
  };

  const changeMoment = (id, patch) => {
    const current = state.moments[id];
    const key = Object.keys(patch)[0];
    if (current[key] === patch[key]) return;
    const next = clone(state);
    next.moments[id] = { ...current, ...patch };
    commit(next, { type: 'moment', id, patch });
  };

  const meetingDetail = () => ({
    momentId: 'afterMeeting',
    days: state.moments.afterMeeting.days,
    deepLinkUrl: QUIET_MOMENTS_PREFERENCE_GROUNDING_LINK,
    requiresCalendarPermission: false,
    userInitiated: true
  });

  const copyLink = async () => {
    if (copyPending || destroyed) return false;
    copyPending = true;
    const sequence = ++copySequence;
    let ok = false;
    try {
      const url = QUIET_MOMENTS_PREFERENCE_GROUNDING_LINK;
      if (typeof opts.onCopyDeepLink === 'function') {
        ok = (await opts.onCopyDeepLink(url, meetingDetail())) !== false;
      } else {
        const clipboard = opts.clipboard ?? doc.defaultView?.navigator?.clipboard ?? globalThis.navigator?.clipboard;
        if (clipboard && typeof clipboard.writeText === 'function') {
          await clipboard.writeText(url);
          ok = true;
        }
      }
    } catch {
      ok = false;
    }
    copyPending = false;
    if (!destroyed && sequence === copySequence) {
      copyStatus = ok ? 'COPIED' : 'COPY_MANUAL';
      sync();
    }
    return ok;
  };

  const notify = (fn, ...args) => {
    if (typeof fn !== 'function') return;
    const fail = () => {
      if (!destroyed) {
        generalStatus = 'ACTION_FAILED';
        sync();
      }
    };
    try {
      const result = fn(...args);
      if (result === false) fail();
      else if (result && typeof result.catch === 'function') result.catch(fail);
    } catch {
      fail();
    }
  };

  const choiceGroup = (label, visibleLabel, attribute, choices, getValue, select) => {
    const group = el('div', 'qm-options');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    append(group, el('span', 'qm-label', visibleLabel));
    for (const choice of choices) {
      const b = button(choice.action, choice.label, () => select(choice.value));
      b.setAttribute(attribute, String(choice.value));
      syncers.push(() => {
        const selected = getValue() === choice.value;
        b.setAttribute('aria-pressed', selected ? 'true' : 'false');
        setVariant(b, selected);
      });
      append(group, b);
    }
    return group;
  };

  const render = () => {
    const active = doc.activeElement;
    const focused = active && root.children.length ? findFocusKey(active) : null;
    clearListeners();
    syncers = [];
    root.textContent = '';
    root.setAttribute('lang', currentLocale());

    const style = el('style');
    style.textContent = quietMomentsPreferenceCss();
    root.appendChild(style);

    const title = el('h2', '', t('TITLE'));
    title.setAttribute('id', prefix + '-title');
    append(root, append(el('div', 'qm-header'), title, el('p', 'qm-muted', t('SUBTITLE'))));

    const list = el('ul', 'qm-list');
    append(root, list);

    for (const m of MOMENTS) {
      const name = t(m.key + '_NAME');
      const card = el('li', 'qm-card');
      card.setAttribute('data-moment', m.id);
      const heading = el('h3', '', name);
      heading.setAttribute('id', prefix + '-' + m.id);
      const toggle = button('toggle', '', () => changeMoment(m.id, { enabled: !state.moments[m.id].enabled }));
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-label', name);
      syncers.push(() => {
        const enabled = state.moments[m.id].enabled;
        toggle.textContent = t(enabled ? 'ON' : 'OFF');
        toggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
        setVariant(toggle, enabled);
      });
      append(card,
        append(el('div', 'qm-card-head'), heading, toggle),
        el('p', 'qm-muted', t(m.key + '_DESC')),
        choiceGroup(
          name + ' · ' + t('DAYS_LABEL'),
          t('DAYS_LABEL'),
          'data-days',
          QUIET_MOMENTS_PREFERENCE_DAYS.map((days) => ({ action: 'days', value: days, label: t(DAY_KEYS[days]) })),
          () => state.moments[m.id].days,
          (days) => changeMoment(m.id, { days })
        )
      );

      if (m.id === 'afterLongStretch') {
        append(card,
          choiceGroup(
            t('THRESHOLD_LABEL'),
            t('THRESHOLD_LABEL'),
            'data-threshold',
            QUIET_MOMENTS_PREFERENCE_THRESHOLDS.map((minutes) => ({
              action: 'threshold',
              value: minutes,
              label: t('THRESHOLD_' + minutes)
            })),
            () => state.longStretchThresholdMinutes,
            (minutes) => {
              if (state.longStretchThresholdMinutes === minutes) return;
              const next = clone(state);
              next.longStretchThresholdMinutes = minutes;
              commit(next, { type: 'longStretchThreshold', id: 'afterLongStretch', minutes });
            }
          ),
          el('p', 'qm-muted', t('IDLE_HINT'))
        );
      }

      if (m.id === 'afterMeeting') {
        const meeting = el('div', 'qm-meeting');
        const link = el('code', '', QUIET_MOMENTS_PREFERENCE_GROUNDING_LINK);
        link.setAttribute('data-quiet-moments-link', '');
        const copy = button('copy-deep-link', t('COPY_LINK'), () => copyLink());
        setVariant(copy, true);
        const status = el('p', 'qm-muted');
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.setAttribute('data-copy-status', '');

        const ics = el('div', 'qm-ics');
        ics.setAttribute('id', prefix + '-ics');
        const summary = el('p', 'qm-muted', t('ICS_GUIDE'));
        summary.setAttribute('data-ics-guide', '');
        const icsToggle = button('ics-guidance', t('ICS_TOGGLE'), () => {
          icsOpen = !icsOpen;
          generalStatus = '';
          sync();
          if (icsOpen) notify(opts.onIcsGuidance, meetingDetail());
        });
        icsToggle.setAttribute('aria-controls', prefix + '-ics');
        append(ics, summary);

        if (typeof opts.onRequestIcsExport === 'function') {
          const request = button('request-ics', t('ICS_REQUEST'), () => {
            generalStatus = '';
            sync();
            notify(opts.onRequestIcsExport, {
              ...meetingDetail(),
              durationMinutes: 3,
              filename: 'samatia-after-meeting.ics'
            });
          });
          append(ics, append(el('div', 'qm-row'), request));
        }

        syncers.push(() => {
          status.textContent = copyStatus ? t(copyStatus) : '';
          status.hidden = !copyStatus;
          copy.disabled = copyPending;
          ics.hidden = !icsOpen;
          icsToggle.setAttribute('aria-expanded', icsOpen ? 'true' : 'false');
        });

        append(meeting,
          el('p', 'qm-muted', t('COPY_GUIDE')),
          append(el('div', 'qm-row'), link, copy),
          status,
          append(el('div', 'qm-row'), icsToggle),
          ics
        );
        append(card, meeting);
      }
      append(list, card);
    }

    const general = el('p', 'qm-muted');
    general.setAttribute('role', 'status');
    general.setAttribute('aria-live', 'polite');
    general.setAttribute('data-general-status', '');
    syncers.push(() => {
      general.textContent = generalStatus ? t(generalStatus) : '';
      general.hidden = !generalStatus;
    });
    append(root, general);

    const footer = append(el('div', 'qm-footer'), el('p', 'qm-muted', t('PRIVACY')));
    if (typeof opts.onDone === 'function') {
      const done = button('done', t('DONE'), () => notify(opts.onDone, clone(state)));
      setVariant(done, true);
      append(footer, done);
    }
    append(root, footer);
    sync();

    if (focused) {
      const target = allButtons(root).find((b) => focusKey(b) === focused);
      target?.focus?.();
    }
  };

  function allButtons(node) {
    const result = [];
    for (const child of node.children || []) {
      if (child.tagName === 'BUTTON') result.push(child);
      result.push(...allButtons(child));
    }
    return result;
  }

  function focusKey(node) {
    let card = node.parentNode;
    while (card && card !== root && card.getAttribute('data-moment') === null) card = card.parentNode;
    if (card !== root) {
      return [
        card.getAttribute('data-moment'),
        node.getAttribute('data-action'),
        node.getAttribute('data-days'),
        node.getAttribute('data-threshold')
      ].join('|');
    }
    return ['', node.getAttribute('data-action')].join('|');
  }

  function findFocusKey(node) {
    return allButtons(root).includes(node) ? focusKey(node) : null;
  }

  const mount = (target) => {
    if (destroyed || !target) return;
    target.appendChild(root);
    mountedContainer = target;
  };

  render();
  if (container) mount(container);

  return {
    root,
    element: root,
    mount,
    getPreferences: () => clone(state),
    /** Replace displayed preferences from the caller without emitting a change. */
    update(next) {
      if (destroyed) return;
      state = normalizeQuietMomentsPreferences(next);
      generalStatus = '';
      sync();
    },
    setLocale(nextLocale) {
      if (destroyed) return;
      localeSource = nextLocale;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearListeners();
      syncers = [];
      root.remove();
      mountedContainer = null;
      opts = {};
    },
    get container() {
      return mountedContainer;
    }
  };
}

export const mountQuietMomentsPreferenceUI = createQuietMomentsPreferenceUI;
