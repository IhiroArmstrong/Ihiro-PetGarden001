/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UserAmbientLibrary,
  createMemoryUserAmbientBackend,
  validateUserAmbientUpload,
  mergeAmbientPanelTracks,
  sanitizeUserAmbientLabel,
  isUserAmbientTrackId,
  USER_AMBIENT_MAX_TRACKS,
  USER_AMBIENT_MAX_FILE_BYTES,
  USER_AMBIENT_MAX_TOTAL_BYTES
} from './UserAmbientLibrary.js';
import {
  AmbientSoundscapeController,
  AMBIENT_TRACKS,
  AMBIENT_TRACK_OFF,
  DEFAULT_AMBIENT_TRACK_ID,
  normalizeAmbientPref
} from './AmbientSoundscapeController.js';

function fakeMeta({
  name = 'calm.mp3',
  type = 'audio/mpeg',
  size = 1024
} = {}) {
  return { name, type, size };
}

function fakeFile({
  name = 'calm.mp3',
  type = 'audio/mpeg',
  bytes = 64
} = {}) {
  const blob = new Blob([new Uint8Array(bytes)], { type });
  Object.defineProperty(blob, 'name', { value: name });
  return /** @type {File} */ (blob);
}

test('isUserAmbientTrackId recognizes user- prefix only', () => {
  assert.equal(isUserAmbientTrackId('user-1'), true);
  assert.equal(isUserAmbientTrackId('singing-bowl'), false);
  assert.equal(isUserAmbientTrackId(null), false);
});

test('validateUserAmbientUpload rejects bad format and oversize', () => {
  assert.equal(
    validateUserAmbientUpload(fakeMeta({ name: 'x.wav', type: 'audio/wav' }), {
      trackCount: 0,
      totalBytes: 0
    }).ok,
    false
  );
  assert.equal(
    validateUserAmbientUpload(
      fakeMeta({ size: USER_AMBIENT_MAX_FILE_BYTES + 1 }),
      { trackCount: 0, totalBytes: 0 }
    ).errorKey,
    'AMBIENT_UPLOAD_ERR_FILE_SIZE'
  );
  assert.equal(
    validateUserAmbientUpload(fakeMeta(), {
      trackCount: USER_AMBIENT_MAX_TRACKS,
      totalBytes: 0
    }).errorKey,
    'AMBIENT_UPLOAD_ERR_LIMIT'
  );
  assert.equal(
    validateUserAmbientUpload(fakeMeta({ size: 100 }), {
      trackCount: 0,
      totalBytes: USER_AMBIENT_MAX_TOTAL_BYTES
    }).errorKey,
    'AMBIENT_UPLOAD_ERR_LIMIT'
  );
  assert.equal(
    validateUserAmbientUpload(fakeMeta(), { trackCount: 0, totalBytes: 0 }).ok,
    true
  );
});

test('mergeAmbientPanelTracks puts recent user tracks above built-ins', () => {
  const merged = mergeAmbientPanelTracks(
    [
      { id: 'user-old', label: 'Old', addedAt: 1, byteLength: 1, mime: 'audio/mpeg' },
      { id: 'user-new', label: 'New', addedAt: 9, byteLength: 1, mime: 'audio/mpeg' }
    ],
    AMBIENT_TRACKS
  );
  assert.deepEqual(
    merged.userTracks.map((t) => t.id),
    ['user-new', 'user-old']
  );
  assert.equal(merged.builtInTracks[0].id, AMBIENT_TRACKS[0].id);
});

test('sanitizeUserAmbientLabel strips extension and clips', () => {
  assert.equal(sanitizeUserAmbientLabel('My Calm Loop.mp3'), 'My Calm Loop');
});

test('UserAmbientLibrary add / list recent-first / remove', async () => {
  let t = 1000;
  const lib = new UserAmbientLibrary({
    backend: createMemoryUserAmbientBackend(),
    now: () => t++,
    createObjectURL: () => 'blob:fake',
    revokeObjectURL: () => {}
  });
  const a = await lib.addFromFile(fakeFile({ name: 'first.mp3' }));
  const b = await lib.addFromFile(fakeFile({ name: 'second.mp3' }));
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  const list = await lib.listMeta();
  assert.equal(list[0].id, b.track.id);
  assert.equal(list[1].id, a.track.id);
  const src = await lib.resolveSrc(b.track.id);
  assert.equal(src, 'blob:fake');
  await lib.remove(b.track.id);
  assert.equal((await lib.listMeta()).length, 1);
});

test('normalizeAmbientPref keeps user-* track ids', () => {
  assert.deepEqual(
    normalizeAmbientPref({ enabled: true, trackId: 'user-abc' }),
    { enabled: true, trackId: 'user-abc' }
  );
  assert.deepEqual(
    normalizeAmbientPref(
      { enabled: true, trackId: 'user-missing' },
      { knownUserTrackIds: ['user-abc'] }
    ),
    { enabled: true, trackId: DEFAULT_AMBIENT_TRACK_ID }
  );
});

test('setTrack plays user library src; delete falls back pref', async () => {
  const urls = new Map();
  const backend = createMemoryUserAmbientBackend();
  const lib = new UserAmbientLibrary({
    backend,
    now: () => 42,
    createObjectURL: (blob) => {
      const u = `blob:mem-${urls.size}`;
      urls.set(u, blob);
      return u;
    },
    revokeObjectURL: () => {}
  });
  const added = await lib.addFromFile(fakeFile({ name: 'mine.mp3' }));
  assert.equal(added.ok, true);

  const audio = {
    loop: false,
    volume: 1,
    muted: false,
    paused: true,
    src: '',
    currentTime: 0,
    addEventListener() {},
    removeEventListener() {},
    async play() {
      this.paused = false;
    },
    pause() {
      this.paused = true;
    },
    load() {},
    removeAttribute(name) {
      if (name === 'src') this.src = '';
    }
  };
  const storage = {
    map: new Map(),
    getItem(k) {
      return this.map.has(k) ? this.map.get(k) : null;
    },
    setItem(k, v) {
      this.map.set(k, String(v));
    }
  };
  const ctrl = new AmbientSoundscapeController({
    audio,
    storage,
    mountToDocument: false,
    userLibrary: lib
  });
  await ctrl.setTrack(added.track.id);
  assert.equal(ctrl.getTrackId(), added.track.id);
  assert.match(audio.src, /^blob:mem-/);
  await ctrl.onUserTrackRemoved(added.track.id);
  assert.equal(ctrl.getPreferredTrackId(), DEFAULT_AMBIENT_TRACK_ID);
  assert.equal(ctrl.getTrackId(), AMBIENT_TRACK_OFF);
});


// --- Wave 10-P regressions ---

function wave10pMockAudio() {
  return {
    loop: false,
    volume: 1,
    muted: false,
    paused: true,
    src: '',
    currentTime: 0,
    addEventListener() {},
    removeEventListener() {},
    async play() {
      this.paused = false;
    },
    pause() {
      this.paused = true;
    },
    load() {},
    removeAttribute(name) {
      if (name === 'src') this.src = '';
    }
  };
}

function wave10pStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

async function wave10pLibWithTrack() {
  const backend = createMemoryUserAmbientBackend();
  const lib = new UserAmbientLibrary({
    backend,
    createObjectURL: () => 'blob:wave10p',
    revokeObjectURL: () => {}
  });
  const added = await lib.addFromFile(fakeFile({ name: 'mine.mp3' }));
  return { backend, lib, id: added.track.id };
}

function wave10pDelayGet(backend) {
  const origGet = backend.get.bind(backend);
  let release = null;
  backend.get = (k) =>
    new Promise((resolve) => {
      release = () => origGet(k).then(resolve);
    });
  return () => release?.();
}

for (const [label, stop] of [
  ['stopPlaybackEphemeral', (c) => c.stopPlaybackEphemeral()],
  ['mute', (c) => c.mute()],
  ['endSession', (c) => c.endSession()],
  ['setTrack(off)', (c) => c.setTrack(AMBIENT_TRACK_OFF)]
]) {
  test('user track resolving after ' + label + ' must not start playback', async () => {
    const { backend, lib, id } = await wave10pLibWithTrack();
    const release = wave10pDelayGet(backend);
    const audio = wave10pMockAudio();
    const ctrl = new AmbientSoundscapeController({
      audio,
      storage: wave10pStorage(),
      mountToDocument: false,
      userLibrary: lib
    });
    const pending = ctrl.setTrack(id);
    await new Promise((r) => setTimeout(r, 5));
    await stop(ctrl);
    release();
    await pending;
    assert.equal(ctrl.getTrackId(), AMBIENT_TRACK_OFF);
    assert.equal(ctrl.isAudiblePlaying(), false);
  });
}

test('newer built-in selection wins over a user track still resolving', async () => {
  const { backend, lib, id } = await wave10pLibWithTrack();
  const release = wave10pDelayGet(backend);
  const audio = wave10pMockAudio();
  const ctrl = new AmbientSoundscapeController({
    audio,
    storage: wave10pStorage(),
    mountToDocument: false,
    userLibrary: lib
  });
  const pending = ctrl.setTrack(id);
  await new Promise((r) => setTimeout(r, 5));
  await ctrl.setTrack(DEFAULT_AMBIENT_TRACK_ID);
  release();
  await pending;
  assert.equal(ctrl.getTrackId(), DEFAULT_AMBIENT_TRACK_ID);
  assert.doesNotMatch(audio.src, /^blob:/);
});

test('setTrack on a user track resolves quietly when IndexedDB read rejects', async () => {
  const { backend, lib, id } = await wave10pLibWithTrack();
  backend.get = async () => {
    throw new DOMException('closed', 'InvalidStateError');
  };
  const ctrl = new AmbientSoundscapeController({
    audio: wave10pMockAudio(),
    storage: wave10pStorage(),
    mountToDocument: false,
    userLibrary: lib
  });
  await ctrl.setTrack(id);
  assert.equal(ctrl.getTrackId(), AMBIENT_TRACK_OFF);
});

test('toggleSessionAmbientEphemeral survives SecurityError from storage.getItem', async () => {
  const storage = {
    getItem() {
      throw new DOMException('denied', 'SecurityError');
    },
    setItem() {
      throw new DOMException('denied', 'SecurityError');
    },
    removeItem() {
      throw new DOMException('denied', 'SecurityError');
    }
  };
  const ctrl = new AmbientSoundscapeController({
    audio: wave10pMockAudio(),
    storage,
    mountToDocument: false
  });
  const on = await ctrl.toggleSessionAmbientEphemeral();
  assert.equal(typeof on, 'boolean');
});

test('UserAmbientLibrary retries IndexedDB open after a transient failure', async () => {
  let calls = 0;
  const factory = {
    open() {
      calls += 1;
      const req = {};
      const attempt = calls;
      setTimeout(() => {
        if (attempt === 1) {
          req.error = new Error('transient');
          req.onerror?.();
          return;
        }
        req.result = {
          objectStoreNames: { contains: () => true },
          transaction() {
            return {
              objectStore() {
                return {
                  getAll() {
                    const r = {};
                    setTimeout(() => {
                      r.result = [];
                      r.onsuccess?.();
                    }, 0);
                    return r;
                  }
                };
              }
            };
          }
        };
        req.onsuccess?.();
      }, 0);
      return req;
    }
  };
  const prev = globalThis.indexedDB;
  globalThis.indexedDB = factory;
  try {
    const lib = new UserAmbientLibrary();
    await assert.rejects(() => lib.listMeta());
    assert.deepEqual(await lib.listMeta(), []);
    assert.equal(calls, 2);
  } finally {
    globalThis.indexedDB = prev;
  }
});
