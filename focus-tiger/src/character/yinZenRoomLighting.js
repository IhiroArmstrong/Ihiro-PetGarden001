/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T157-K1 — Yin same-source lighting engine (foreground).
 *
 * Pure DOM + CSS compositing on top of the existing <img> frame player.
 * Never touches the 3D scene element, frame decoding, the frame queue or the CapCut
 * cross-fade gate: it only *observes* the two frame <img> elements
 * (src / style attributes) and mirrors them onto decorative layers.
 *
 * Layer 3  .ft-yin-zen-ground   — cushion contact shadow + directional soft cast
 *                                shadow, inserted BELOW the frame images.
 * Layer 1  .ft-yin-zen-light    — directional window / lamp light clipped to
 *                                Yin's alpha silhouette via mask-image = frame src,
 *                                inserted ABOVE the frame images (one per image,
 *                                so the CapCut cross-fade outgoing frame keeps
 *                                its own silhouette and opacity).
 * Layer 2  circadian tone       — restrained filter on the stage's <img> frames,
 *                                driven by data-yin-zen-period on #sprite-stage.
 *
 * Room light comes from #ft-zen-space-backdrop[data-mode] (preset-1/2/3 →
 * zen-room-1/2/3, custom → default) and the period from
 * #ft-zen-space-backdrop[data-circadian-period].
 *
 * Every DOM access is defensive: plain `node --test` mocks (elements without
 * setAttribute / insertBefore, no MutationObserver, no window) are a silent no-op.
 */

export const YIN_ZEN_LIGHTING_STYLE_ID = 'ft-yin-zen-room-lighting-styles';
export const YIN_ZEN_GROUND_CLASS = 'ft-yin-zen-ground';
export const YIN_ZEN_LIGHT_CLASS = 'ft-yin-zen-light';
export const YIN_ZEN_BACKDROP_ID = 'ft-zen-space-backdrop';
export const YIN_ZEN_ROOM_ATTR = 'data-yin-zen-room';
export const YIN_ZEN_PERIOD_ATTR = 'data-yin-zen-period';
export const YIN_ZEN_DEFAULT_ROOM = 'default';
export const YIN_ZEN_DEFAULT_PERIOD = 'midday';

export const YIN_ZEN_PERIODS = Object.freeze(['morning', 'midday', 'evening', 'night']);

/**
 * Room light source table. `lightX` is the horizontal light direction in the
 * frame (-1 = from the left, +1 = from the right). The cast shadow is pushed
 * the opposite way (`castShiftX`, percent of the shadow box width).
 */
export const roomLightPresets = Object.freeze({
  'zen-room-1': Object.freeze({
    id: 'zen-room-1',
    mode: 'preset-1',
    source: 'left-window-slanted-sun',
    lightX: -1,
    lightY: -0.6,
    castShiftX: 9,
    castShiftY: 0
  }),
  'zen-room-2': Object.freeze({
    id: 'zen-room-2',
    mode: 'preset-2',
    source: 'right-courtyard-bright',
    lightX: 1,
    lightY: -0.4,
    castShiftX: -9,
    castShiftY: 0
  }),
  'zen-room-3': Object.freeze({
    id: 'zen-room-3',
    mode: 'preset-3',
    source: 'rear-right-shoji-and-alcove-lamp',
    lightX: 0.6,
    lightY: -1,
    castShiftX: -6,
    castShiftY: 3
  }),
  default: Object.freeze({
    id: 'default',
    mode: 'custom',
    source: 'soft-front-ambient',
    lightX: 0,
    lightY: -1,
    castShiftX: 0,
    castShiftY: 2
  })
});

/** Circadian tone table (layer 2) + shadow response (layer 3). */
export const circadianTonePresets = Object.freeze({
  morning: Object.freeze({
    id: 'morning',
    filter: 'brightness(1.02) saturate(1.02) sepia(0.05)',
    castScaleX: 1.06,
    castAlpha: 0.2,
    contactAlpha: 0.3,
    warmth: 'clear-warm'
  }),
  midday: Object.freeze({
    id: 'midday',
    filter: 'none',
    castScaleX: 1,
    castAlpha: 0.22,
    contactAlpha: 0.32,
    warmth: 'neutral'
  }),
  evening: Object.freeze({
    id: 'evening',
    filter: 'brightness(0.96) saturate(1.05) sepia(0.14)',
    castScaleX: 1.18,
    castAlpha: 0.24,
    contactAlpha: 0.32,
    warmth: 'amber'
  }),
  night: Object.freeze({
    id: 'night',
    filter: 'brightness(0.86) saturate(0.96) sepia(0.2)',
    castScaleX: 0.94,
    castAlpha: 0.18,
    contactAlpha: 0.36,
    warmth: '2700K-lamp'
  })
});

/**
 * @param {unknown} value data-mode, room id, or backdrop image src
 * @returns {'zen-room-1'|'zen-room-2'|'zen-room-3'|'default'}
 */
export function normalizeYinZenRoom(value) {
  if (typeof value !== 'string') return YIN_ZEN_DEFAULT_ROOM;
  const v = value.trim().toLowerCase();
  if (!v) return YIN_ZEN_DEFAULT_ROOM;
  if (v === 'preset-1' || v.includes('zen-room-1')) return 'zen-room-1';
  if (v === 'preset-2' || v.includes('zen-room-2')) return 'zen-room-2';
  if (v === 'preset-3' || v.includes('zen-room-3')) return 'zen-room-3';
  return YIN_ZEN_DEFAULT_ROOM;
}

/**
 * @param {unknown} value
 * @returns {'morning'|'midday'|'evening'|'night'}
 */
export function normalizeYinZenPeriod(value) {
  if (typeof value !== 'string') return YIN_ZEN_DEFAULT_PERIOD;
  const v = value.trim().toLowerCase();
  return YIN_ZEN_PERIODS.includes(v) ? v : YIN_ZEN_DEFAULT_PERIOD;
}

/**
 * @param {unknown} room
 * @returns {(typeof roomLightPresets)['default']}
 */
export function resolveRoomLightPreset(room) {
  return roomLightPresets[normalizeYinZenRoom(room)] ?? roomLightPresets.default;
}

/**
 * @param {unknown} period
 * @returns {(typeof circadianTonePresets)['midday']}
 */
export function resolveCircadianTone(period) {
  return circadianTonePresets[normalizeYinZenPeriod(period)];
}

/**
 * Usable frame source for a mask. Empty / non-string / obviously broken values
 * return '' so the light layer hides instead of painting a rectangle.
 * @param {unknown} src
 * @returns {string}
 */
export function normalizeFrameSrc(src) {
  if (typeof src !== 'string') return '';
  const s = src.trim();
  if (!s || s === 'undefined' || s === 'null' || /[\n\r]/.test(s)) return '';
  // Vite serves public/ at the site root. A /public/sprites/ URL still resolves in
  // dev (with a warning) but is the wrong public path; normalize masks to /sprites/.
  return s.replace(/(^|\/)public\/sprites\//, '$1sprites/');
}

/**
 * @param {string} src
 * @returns {string}
 */
export function cssMaskUrl(src) {
  const safe = normalizeFrameSrc(src);
  if (!safe) return 'none';
  return 'url("' + safe.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '")';
}

/**
 * Directional cast shadow placement for a room + period.
 * @param {unknown} room
 * @param {unknown} period
 */
export function computeCastShadow(room, period) {
  const preset = resolveRoomLightPreset(room);
  const tone = resolveCircadianTone(period);
  const stretch = tone.castScaleX;
  return {
    room: preset.id,
    period: tone.id,
    // Opposite to the light source; evening stretches it a little further.
    shiftX: round2(preset.castShiftX * stretch),
    shiftY: round2(preset.castShiftY),
    scaleX: stretch,
    castAlpha: tone.castAlpha,
    contactAlpha: tone.contactAlpha
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function isFn(v) {
  return typeof v === 'function';
}

function safeGetAttr(el, name) {
  try {
    if (el && isFn(el.getAttribute)) return el.getAttribute(name);
  } catch {
    // ignore
  }
  return null;
}

function safeSetAttr(el, name, value) {
  try {
    if (el && isFn(el.setAttribute)) el.setAttribute(name, value);
  } catch {
    // ignore
  }
}

function safeRemoveAttr(el, name) {
  try {
    if (el && isFn(el.removeAttribute)) el.removeAttribute(name);
  } catch {
    // ignore
  }
}

function setStyle(el, prop, value) {
  try {
    const st = el?.style;
    if (!st) return;
    if (isFn(st.setProperty) && prop.startsWith('--')) st.setProperty(prop, value);
    else st[prop] = value;
  } catch {
    // ignore
  }
}

function getStyle(el, prop) {
  try {
    const v = el?.style?.[prop];
    return typeof v === 'string' ? v : '';
  } catch {
    return '';
  }
}

function readImgSrc(img) {
  const attr = safeGetAttr(img, 'src');
  if (typeof attr === 'string') return attr;
  try {
    return typeof img?.src === 'string' ? img.src : '';
  } catch {
    return '';
  }
}

function readOpacity(img) {
  const raw = getStyle(img, 'opacity');
  if (raw === '') return 1;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
}

let cssText = '';
let cssRequested = false;

/**
 * Lazy CSS load through Vite `?inline`. Plain `node --test` cannot load CSS,
 * so this stays dynamic and failure is swallowed (same pattern as
 * homeLayoutV2ZenLighting.js).
 */
function loadCss(doc, onReady) {
  if (cssText || cssRequested) return;
  cssRequested = true;
  import('../styles/yin-zen-room-lighting.css?inline')
    .then((m) => {
      cssText = typeof m?.default === 'string' ? m.default : '';
      if (cssText) onReady(doc);
    })
    .catch(() => {});
}

function injectStyles(doc) {
  try {
    if (!doc?.head || !isFn(doc.createElement) || !cssText) return;
    let style = isFn(doc.getElementById) ? doc.getElementById(YIN_ZEN_LIGHTING_STYLE_ID) : null;
    if (!style) {
      style = doc.createElement('style');
      style.id = YIN_ZEN_LIGHTING_STYLE_ID;
      if (isFn(doc.head.appendChild)) doc.head.appendChild(style);
    }
    if (style.textContent !== cssText) style.textContent = cssText;
  } catch {
    // ignore
  }
}

function makeLayer(doc, className, marker) {
  const el = doc.createElement('div');
  el.className = className;
  safeSetAttr(el, 'aria-hidden', 'true');
  safeSetAttr(el, marker, 'true');
  setStyle(el, 'pointerEvents', 'none');
  return el;
}

/**
 * Attach the lighting engine to a SpriteSequencePlayer instance.
 * @param {{ stageEl?: any, imgEl?: any, outgoingImgEl?: any }} player
 * @param {{ document?: any, MutationObserver?: any }} [options]
 * @returns {YinZenRoomLighting | null}
 */
export function attachYinZenRoomLighting(player, options = {}) {
  try {
    const stage = player?.stageEl;
    const img = player?.imgEl;
    if (!stage || !img) return null;
    const doc = options.document ?? stage.ownerDocument ?? globalThis.document;
    if (!doc || !isFn(doc.createElement)) return null;
    // Real DOM only: mocks used by existing unit tests lack these methods.
    if (!isFn(stage.insertBefore) || !isFn(stage.appendChild) || !isFn(doc.createElement('div')?.setAttribute)) {
      return null;
    }
    const lighting = new YinZenRoomLighting(player, doc, options);
    lighting.mount();
    return lighting;
  } catch {
    return null;
  }
}

export class YinZenRoomLighting {
  constructor(player, doc, options = {}) {
    this.player = player;
    this.doc = doc;
    this.stage = player.stageEl;
    this.img = player.imgEl;
    this.outgoing = player.outgoingImgEl ?? null;
    this.MO = options.MutationObserver ?? globalThis.MutationObserver;
    this.destroyed = false;
    /** @type {any[]} */
    this.observers = [];
    this.ground = null;
    this.cast = null;
    this.contact = null;
    this.light = null;
    this.lightGlow = null;
    this.outgoingLight = null;
    this.outgoingGlow = null;
    /** Programmatic overrides (null = follow the backdrop DOM). */
    this.roomOverride = null;
    this.periodOverride = null;
    this.room = YIN_ZEN_DEFAULT_ROOM;
    this.period = YIN_ZEN_DEFAULT_PERIOD;
    this._syncing = false;
  }

  mount() {
    const doc = this.doc;
    const stage = this.stage;

    // Layer 3: ground shadows below the frame images.
    const ground = makeLayer(doc, YIN_ZEN_GROUND_CLASS, 'data-yin-zen-ground');
    const cast = doc.createElement('div');
    cast.className = YIN_ZEN_GROUND_CLASS + '__cast';
    safeSetAttr(cast, 'aria-hidden', 'true');
    const contact = doc.createElement('div');
    contact.className = YIN_ZEN_GROUND_CLASS + '__contact';
    safeSetAttr(contact, 'aria-hidden', 'true');
    ground.appendChild(cast);
    ground.appendChild(contact);
    const firstFrame = this.outgoing?.parentNode === stage ? this.outgoing : this.img;
    stage.insertBefore(ground, firstFrame ?? null);
    this.ground = ground;
    this.cast = cast;
    this.contact = contact;

    // Layer 1: silhouette light above the frame images.
    const outLight = this._makeLight('outgoing');
    const light = this._makeLight('current');
    stage.appendChild(outLight.layer);
    stage.appendChild(light.layer);
    this.outgoingLight = outLight.layer;
    this.outgoingGlow = outLight.glow;
    this.light = light.layer;
    this.lightGlow = light.glow;
    // Ping-pong buffers: the visible light keeps its previous mask until the
    // next frame mask has decoded, so a mask-image swap cannot blank the glow.
    this._lightBuffers = null;
    this._maskDecode = null;

    safeSetAttr(stage, 'data-yin-zen-lit', 'true');

    loadCss(doc, (d) => {
      if (!this.destroyed) injectStyles(d);
    });
    injectStyles(doc);

    this._observeFrames();
    this._observeEnvironment();
    this.syncEnvironment();
    this.syncFrames();
  }

  _makeLight(role) {
    const layer = makeLayer(this.doc, YIN_ZEN_LIGHT_CLASS, 'data-yin-zen-light');
    safeSetAttr(layer, 'data-yin-zen-light-role', role);
    const glow = this.doc.createElement('div');
    glow.className = YIN_ZEN_LIGHT_CLASS + '__glow';
    safeSetAttr(glow, 'aria-hidden', 'true');
    layer.appendChild(glow);
    setStyle(layer, 'opacity', '0');
    return { layer, glow };
  }

  _observeFrames() {
    if (!isFn(this.MO)) return;
    try {
      const obs = new this.MO(() => this.syncFrames());
      const opts = { attributes: true, attributeFilter: ['src', 'style'] };
      obs.observe(this.img, opts);
      if (this.outgoing) obs.observe(this.outgoing, opts);
      this.observers.push(obs);
    } catch {
      // ignore
    }
    try {
      // Keep the light layers above late siblings (e.g. the lip-sync overlay).
      const childObs = new this.MO(() => this._keepLightsOnTop());
      childObs.observe(this.stage, { childList: true });
      this.observers.push(childObs);
    } catch {
      // ignore
    }
  }

  _observeEnvironment() {
    if (!isFn(this.MO)) return;
    const root = this.doc.documentElement ?? this.doc.body;
    if (!root) return;
    try {
      const obs = new this.MO(() => this.syncEnvironment());
      obs.observe(root, {
        attributes: true,
        childList: true,
        subtree: true,
        attributeFilter: ['data-circadian-period', 'data-mode', 'data-zen-room', 'src']
      });
      this.observers.push(obs);
    } catch {
      // ignore
    }
  }

  _backdrop() {
    try {
      return isFn(this.doc.getElementById) ? this.doc.getElementById(YIN_ZEN_BACKDROP_ID) : null;
    } catch {
      return null;
    }
  }

  /** Read room + period from the backdrop (unless overridden) and apply. */
  syncEnvironment() {
    if (this.destroyed) return;
    const backdrop = this._backdrop();
    let room = this.roomOverride;
    let period = this.periodOverride;
    if (room == null) {
      const explicit = safeGetAttr(backdrop, 'data-zen-room');
      const mode = safeGetAttr(backdrop, 'data-mode');
      let src = '';
      try {
        const img = isFn(backdrop?.querySelector)
          ? backdrop.querySelector('.ft-zen-space-backdrop__image')
          : null;
        src = img ? readImgSrc(img) : '';
      } catch {
        src = '';
      }
      room = normalizeYinZenRoom(explicit ?? (mode != null ? mode : src));
      if (room === YIN_ZEN_DEFAULT_ROOM && mode == null && src) room = normalizeYinZenRoom(src);
    }
    if (period == null) period = normalizeYinZenPeriod(safeGetAttr(backdrop, 'data-circadian-period'));
    this._applyEnvironment(normalizeYinZenRoom(room), normalizeYinZenPeriod(period));
  }

  /**
   * Programmatic update. Pass null to return a field to backdrop tracking.
   * @param {{ room?: string | null, roomId?: string | null, period?: string | null }} [patch]
   */
  update(patch = {}) {
    if (this.destroyed) return this.getState();
    const room = patch.room !== undefined ? patch.room : patch.roomId;
    if (room !== undefined) this.roomOverride = room == null ? null : normalizeYinZenRoom(room);
    if (patch.period !== undefined) {
      this.periodOverride = patch.period == null ? null : normalizeYinZenPeriod(patch.period);
    }
    this.syncEnvironment();
    return this.getState();
  }

  _applyEnvironment(room, period) {
    const stage = this.stage;
    const shadowKey = room + '|' + period;
    if (
      this._appliedKey === shadowKey &&
      safeGetAttr(stage, YIN_ZEN_ROOM_ATTR) === room &&
      safeGetAttr(stage, YIN_ZEN_PERIOD_ATTR) === period
    ) {
      return;
    }
    this._appliedKey = shadowKey;
    this.room = room;
    this.period = period;
    safeSetAttr(stage, YIN_ZEN_ROOM_ATTR, room);
    safeSetAttr(stage, YIN_ZEN_PERIOD_ATTR, period);
    const shadow = computeCastShadow(room, period);
    setStyle(stage, '--yin-zen-cast-x', shadow.shiftX + '%');
    setStyle(stage, '--yin-zen-cast-y', shadow.shiftY + '%');
    setStyle(stage, '--yin-zen-cast-scale-x', String(shadow.scaleX));
    setStyle(stage, '--yin-zen-cast-alpha', String(shadow.castAlpha));
    setStyle(stage, '--yin-zen-contact-alpha', String(shadow.contactAlpha));
  }

  /** Mirror src / displayFit transform / opacity of both frame images. */
  syncFrames() {
    if (this.destroyed || this._syncing) return;
    this._syncing = true;
    try {
      this._mirror(this.img, 'current');
      this._mirror(this.outgoing, 'outgoing');
      this._keepLightsOnTop();
    } catch {
      // Decorative only; never break playback.
    } finally {
      this._syncing = false;
    }
  }

  _roleLayers(role) {
    if (role === 'outgoing') {
      return { front: this.outgoingLight, back: this.outgoingLightBack ?? null };
    }
    return { front: this.light, back: this.lightBack ?? null };
  }

  _setRoleFront(role, layer) {
    if (role === 'outgoing') this.outgoingLight = layer;
    else this.light = layer;
  }

  _ensureMaskBuffers() {
    if (this._lightBuffers || typeof Image === 'undefined') return;
    const doc = this.doc;
    const stage = this.stage;
    if (!doc || !stage || !isFn(stage.appendChild)) return;
    const mk = (role) => {
      const made = this._makeLight(role);
      safeSetAttr(made.layer, 'data-yin-zen-light-buffer', 'true');
      setStyle(made.layer, 'opacity', '0');
      stage.appendChild(made.layer);
      return made.layer;
    };
    this.lightBack = mk('current-buffer');
    this.outgoingLightBack = this.outgoingLight ? mk('outgoing-buffer') : null;
    this._lightBuffers = true;
    this._shownMask = { current: '', outgoing: '' };
    this._maskGen = { current: 0, outgoing: 0 };
  }

  _paintMask(layer, img, src) {
    if (!layer) return;
    const mask = cssMaskUrl(src);
    for (const prop of ['maskImage', 'webkitMaskImage']) setStyle(layer, prop, mask);
    for (const prop of ['maskSize', 'webkitMaskSize']) setStyle(layer, prop, 'contain');
    for (const prop of ['maskPosition', 'webkitMaskPosition']) setStyle(layer, prop, 'center');
    for (const prop of ['maskRepeat', 'webkitMaskRepeat']) setStyle(layer, prop, 'no-repeat');
    setStyle(layer, 'objectFit', img ? (getStyle(img, 'objectFit') || 'contain') : 'contain');
    if (img) {
      setStyle(layer, 'transform', getStyle(img, 'transform'));
      setStyle(layer, 'transformOrigin', getStyle(img, 'transformOrigin'));
    }
    const opacity = src && img ? readOpacity(img) : 0;
    setStyle(layer, 'opacity', String(opacity));
    safeSetAttr(layer, 'data-yin-zen-mask-src', src || '');
  }

  _mirror(img, role) {
    this._ensureMaskBuffers();
    const layers = this._roleLayers(role);
    const front = layers.front;
    if (!front) return;
    if (!img) {
      setStyle(front, 'opacity', '0');
      if (layers.back) setStyle(layers.back, 'opacity', '0');
      return;
    }
    const src = normalizeFrameSrc(readImgSrc(img));
    const canBuffer = Boolean(layers.back) && typeof Image !== 'undefined';
    const shown = this._shownMask ? this._shownMask[role] : safeGetAttr(front, 'data-yin-zen-mask-src') || '';

    // Same silhouette, or no decoded buffer available: paint the visible layer.
    // First paint (nothing shown yet) also lands immediately so the glow is not late.
    if (!canBuffer || !src || !shown || src === shown) {
      if (this._maskGen) this._maskGen[role] += 1;
      this._paintMask(front, img, src);
      if (layers.back) setStyle(layers.back, 'opacity', '0');
      if (this._shownMask) this._shownMask[role] = src;
      return;
    }

    // Keep the previous decoded mask visible. Prepare the next mask on the
    // hidden buffer, and swap only after that image has decoded.
    const back = layers.back;
    this._paintMask(back, img, src);
    setStyle(back, 'opacity', '0');
    // Visible layer keeps its old mask; still follow transform / opacity.
    setStyle(front, 'transform', getStyle(img, 'transform'));
    setStyle(front, 'transformOrigin', getStyle(img, 'transformOrigin'));
    setStyle(front, 'opacity', String(readOpacity(img)));

    const gen = (this._maskGen[role] ?? 0) + 1;
    this._maskGen[role] = gen;
    const decode = this._decodeMask(src);
    const finish = () => {
      if (this.destroyed || this._maskGen[role] !== gen) return;
      const latest = normalizeFrameSrc(readImgSrc(img));
      if (latest !== src) return;
      this._paintMask(back, img, src);
      setStyle(front, 'opacity', '0');
      this._setRoleFront(role, back);
      if (role === 'outgoing') this.outgoingLightBack = front;
      else this.lightBack = front;
      this._shownMask[role] = src;
      this._keepLightsOnTop();
    };
    if (decode && typeof decode.then === 'function') decode.then(finish, finish);
    else finish();
  }

  _decodeMask(src) {
    try {
      const img = new Image();
      img.decoding = 'sync';
      img.src = src;
      if (typeof img.decode === 'function') return img.decode().catch(() => {});
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      });
    } catch {
      return Promise.resolve();
    }
  }

  _keepLightsOnTop() {
    if (this.destroyed || this._orderingLights) return;
    // Re-appending the light buffers mutates the stage child list. A synchronous
    // child observer would otherwise re-enter here before this.light is last.
    this._orderingLights = true;
    try {
      const stage = this.stage;
      if (!isFn(stage.appendChild) || !this.light) return;
      const last = stage.lastElementChild ?? stage.lastChild;
      if (last === this.light) return;
      if (this.outgoingLightBack && this.outgoingLightBack.parentNode === stage) stage.appendChild(this.outgoingLightBack);
      if (this.outgoingLight && this.outgoingLight.parentNode === stage) stage.appendChild(this.outgoingLight);
      if (this.lightBack && this.lightBack.parentNode === stage) stage.appendChild(this.lightBack);
      if (this.light.parentNode === stage) stage.appendChild(this.light);
    } catch {
      // ignore
    } finally {
      this._orderingLights = false;
    }
  }

  getState() {
    return {
      room: this.room,
      period: this.period,
      destroyed: this.destroyed,
      shadow: computeCastShadow(this.room, this.period),
      tone: resolveCircadianTone(this.period)
    };
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const obs of this.observers) {
      try {
        obs.disconnect();
      } catch {
        // ignore
      }
    }
    this.observers = [];
    for (const node of [this.ground, this.light, this.outgoingLight, this.lightBack, this.outgoingLightBack]) {
      try {
        node?.remove?.();
      } catch {
        // ignore
      }
    }
    this.ground = this.cast = this.contact = null;
    this.light = this.lightGlow = null;
    this.outgoingLight = this.outgoingGlow = null;
    const stage = this.stage;
    this._appliedKey = null;
    safeRemoveAttr(stage, 'data-yin-zen-lit');
    safeRemoveAttr(stage, YIN_ZEN_ROOM_ATTR);
    safeRemoveAttr(stage, YIN_ZEN_PERIOD_ATTR);
    for (const prop of [
      '--yin-zen-cast-x',
      '--yin-zen-cast-y',
      '--yin-zen-cast-scale-x',
      '--yin-zen-cast-alpha',
      '--yin-zen-contact-alpha'
    ]) {
      try {
        if (isFn(stage?.style?.removeProperty)) stage.style.removeProperty(prop);
      } catch {
        // ignore
      }
    }
    try {
      const style = isFn(this.doc.getElementById) ? this.doc.getElementById(YIN_ZEN_LIGHTING_STYLE_ID) : null;
      style?.remove?.();
    } catch {
      // ignore
    }
  }
}
