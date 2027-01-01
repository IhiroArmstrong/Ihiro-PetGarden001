/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assertConfideSpeechProvider,
  createSpeechProvider,
  formatSpeechCaptureDiagnostics,
  mapSpeechFailureReason
} from './speechProvider.js';

describe('speechProvider', () => {
  it('forbids cloud STT at construction', () => {
    assert.throws(
      () => createSpeechProvider({ allowCloudStt: true }),
      /cloud_stt_not_implemented_in_slice0/
    );
    assert.throws(
      () => assertConfideSpeechProvider({ allowCloudStt: true }),
      /confide_cloud_stt_forbidden/
    );
  });

  it('maps on-device gate failure to a visible user message', () => {
    const message = mapSpeechFailureReason({ error: 'on_device_not_supported' });
    assert.match(message, /On-device speech recognition is not available/i);
  });

  it('formats capture diagnostics from helper json', () => {
    const text = formatSpeechCaptureDiagnostics({
      bufferCount: 42,
      peakRms: 0.0123,
      sampleRate: 48000
    });
    assert.match(text, /buffers=42/);
    assert.match(text, /peak=1\.23e-2/);
    assert.match(text, /48000Hz/);
  });

  it('maps empty audio tap to a visible user message', () => {
    const message = mapSpeechFailureReason({ error: 'audio_tap_empty' });
    assert.match(message, /no audio reached/i);
  });

  it('maps helper crash without JSON to warm product copy without leaking technical details', () => {
    const message = mapSpeechFailureReason({
      error: 'helper_crashed',
      detail: 'exit_134'
    });
    assert.doesNotMatch(message, /Speech helper crashed/i);
    assert.doesNotMatch(message, /exit_134/);
    assert.match(message, /try again or type instead/i);
    const engine = mapSpeechFailureReason({
      error: 'audio_engine_start_failed',
      detail: 'AVAudioEngine err -10868'
    });
    assert.doesNotMatch(engine, /AVAudioEngine|-10868/);
    assert.match(engine, /microphone/i);
    const unknown = mapSpeechFailureReason({
      error: 'spawn ENOENT',
      detail: '/Applications/Samatia.app/helper stderr'
    });
    assert.doesNotMatch(unknown, /ENOENT|Applications/);
    assert.match(unknown, /try again or type instead/i);
  });

  it('refuses start when on-device gate fails (no silent cloud fallback)', async () => {
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({
        ok: false,
        gatePassed: false,
        json: { ok: false, error: 'on_device_not_supported' },
        stderr: '',
        exitCode: 1
      })
    });
    const result = await provider.startListening();
    assert.equal(result.ok, false);
    assert.equal(result.status, 'error');
    assert.match(result.userMessage, /On-device speech recognition is not available/i);
  });

  it('runs speak → stop with mocked native transcribe', async () => {
    /** @type {import('node:child_process').ChildProcess | null} */
    let child = {
      stdin: { destroyed: false, write() {}, end() {} }
    };
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: {
          ok: true,
          onDeviceSupported: true,
          recognizerAvailable: true
        },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => ({
        child,
        finished: Promise.resolve({
          ok: true,
          json: {
            ok: true,
            transcript: 'hello focus tiger',
            latencyMs: 1200,
            requiresOnDeviceRecognition: true
          },
          stderr: '',
          exitCode: 0
        })
      })
    });

    const start = await provider.startListening();
    assert.equal(start.ok, true);
    assert.equal(start.status, 'listening');

    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, 'hello focus tiger');
    assert.equal(stop.hypothesisShrunk, false);
    assert.equal(provider.snapshot().allowCloudStt, false);
  });

  it('forwards live microphone level only while listening', async () => {
    const levels = [];
    /** @type {((rms: number) => void) | null} */
    let pushLevel = null;
    const provider = createSpeechProvider({
      platform: 'darwin',
      onLevel: (rms) => levels.push(rms),
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: (_locale, _max, hooks) => {
        pushLevel = hooks.onLevel;
        return {
          child: { stdin: { destroyed: false, write() {}, end() {} } },
          finished: Promise.resolve({
            ok: true,
            json: { ok: true, transcript: 'hi' },
            stderr: '',
            exitCode: 0
          })
        };
      }
    });
    pushLevel?.(0.9);
    assert.deepEqual(levels, []);
    await provider.startListening();
    pushLevel?.(0.02);
    await provider.stopListening();
    pushLevel?.(0.4);
    assert.deepEqual(levels, [0.02]);
  });

  it('forwards hypothesisShrunk when the helper kept a dropped prefix', async () => {
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: { ok: true, onDeviceSupported: true, recognizerAvailable: true },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => ({
        child: { stdin: { destroyed: true, write() {}, end() {} }, kill() {} },
        finished: Promise.resolve({
          ok: true,
          json: {
            ok: true,
            transcript: 'kept the beginning of a long line',
            hypothesisShrunk: true
          },
          stderr: '',
          exitCode: 0
        })
      })
    });
    await provider.startListening();
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.hypothesisShrunk, true);
  });

  it('returns ok with empty transcript when recognition yields no speech', async () => {
    const provider = createSpeechProvider({
      platform: 'darwin',
      gateRunner: async () => ({
        ok: true,
        gatePassed: true,
        json: {
          ok: true,
          onDeviceSupported: true,
          recognizerAvailable: true
        },
        stderr: '',
        exitCode: 0
      }),
      transcribeStarter: () => ({
        child: { stdin: { destroyed: false, write() {}, end() {} } },
        finished: Promise.resolve({
          ok: true,
          json: {
            ok: true,
            transcript: '',
            latencyMs: 400,
            bufferCount: 18,
            peakRms: 0,
            sampleRate: 48000
          },
          stderr: '',
          exitCode: 0
        })
      })
    });
    await provider.startListening();
    const stop = await provider.stopListening();
    assert.equal(stop.ok, true);
    assert.equal(stop.transcript, '');
    assert.equal(stop.bufferCount, 18);
    assert.equal(stop.peakRms, 0);
    assert.equal(stop.sampleRate, 48000);
    assert.match(stop.captureDiagnostics, /buffers=18/);
    assert.match(stop.captureDiagnostics, /48000Hz/);
  });

  it('surfaces non-darwin as visible failure', async () => {
    const provider = createSpeechProvider({ platform: 'linux' });
    const gate = await provider.probeOnDeviceGate();
    assert.equal(gate.gatePassed, false);
    const start = await provider.startListening();
    assert.equal(start.ok, false);
    assert.match(start.userMessage, /macOS/);
  });
});
