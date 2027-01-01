/**
 * Samatia — macOS Speech helper (Slice 0 probe).
 * Commands: gate | transcribe [--max-seconds N] | tts-gate | speak [--text T] [--rate R]
 * Stop early: write "stop\n" to stdin during transcribe or speak.
 */

import AVFoundation
import Darwin
import Foundation
import Speech

let defaultLocale = "en-US"

let emitLock = NSLock()
let terminationLock = NSLock()
var activeTerminationHandler: (() -> Void)? = nil
var signalSources: [DispatchSourceSignal] = []

func setActiveTerminationHandler(_ handler: (() -> Void)?) {
  terminationLock.lock()
  activeTerminationHandler = handler
  terminationLock.unlock()
}

func installTerminationSignalHandlers() {
  let queue = DispatchQueue.global(qos: .utility)
  for sig in [SIGTERM, SIGINT] {
    signal(sig, SIG_IGN)
    let source = DispatchSource.makeSignalSource(signal: sig, queue: queue)
    source.setEventHandler {
      terminationLock.lock()
      let handler = activeTerminationHandler
      terminationLock.unlock()
      if let handler {
        handler()
      } else {
        exit(0)
      }
    }
    source.resume()
    signalSources.append(source)
  }
}

func emitJson(_ payload: [String: Any]) {
  guard
    let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
    let line = String(data: data, encoding: .utf8)
  else {
    fputs("{\"ok\":false,\"error\":\"json_encode_failed\"}\n", stderr)
    exit(2)
  }
  emitLock.lock()
  print(line)
  fflush(stdout)
  emitLock.unlock()
}

func runCatching(_ body: @escaping () -> Void) -> String? {
  var reason: NSString?
  let ok = FTRunCatching({ body() }, &reason)
  return ok ? nil : (reason as String?)
}

func validRecordingFormat(for node: AVAudioInputNode) -> AVAudioFormat? {
  let output = node.outputFormat(forBus: 0)
  if output.sampleRate > 0 && output.channelCount > 0 {
    return output
  }
  let input = node.inputFormat(forBus: 0)
  if input.sampleRate > 0 && input.channelCount > 0 {
    return input
  }
  return nil
}

func resolvedRecordingFormat(for engine: AVAudioEngine) -> (node: AVAudioInputNode, format: AVAudioFormat)? {
  engine.prepare()
  let node = engine.inputNode
  if let format = validRecordingFormat(for: node) {
    return (node, format)
  }
  // Cold audio hardware wake on macOS can transiently report 0 Hz / 0 ch;
  // reset and retry once after a brief settle pause.
  Thread.sleep(forTimeInterval: 0.12)
  engine.reset()
  engine.prepare()
  let retryNode = engine.inputNode
  if let format = validRecordingFormat(for: retryNode) {
    return (retryNode, format)
  }
  return nil
}

func speechAuthLabel(_ status: SFSpeechRecognizerAuthorizationStatus) -> String {
  switch status {
  case .authorized: return "authorized"
  case .denied: return "denied"
  case .restricted: return "restricted"
  case .notDetermined: return "notDetermined"
  @unknown default: return "unknown"
  }
}

func microphoneAuthLabel() -> String {
  if #available(macOS 14.0, *) {
    switch AVAudioApplication.shared.recordPermission {
    case .granted: return "granted"
    case .denied: return "denied"
    case .undetermined: return "notDetermined"
    @unknown default: return "unknown"
    }
  }
  switch AVCaptureDevice.authorizationStatus(for: .audio) {
  case .authorized: return "granted"
  case .denied: return "denied"
  case .notDetermined: return "notDetermined"
  case .restricted: return "restricted"
  @unknown default: return "unknown"
  }
}

func pumpRunLoop(until shouldStop: () -> Bool, timeoutSeconds: Double) -> Bool {
  let deadline = Date().addingTimeInterval(timeoutSeconds)
  while !shouldStop() && Date() < deadline {
    RunLoop.current.run(mode: .default, before: Date(timeIntervalSinceNow: 0.05))
  }
  return shouldStop()
}

func requestSpeechAuthorization() -> SFSpeechRecognizerAuthorizationStatus {
  let initial = SFSpeechRecognizer.authorizationStatus()
  if initial != .notDetermined {
    return initial
  }
  let lock = NSLock()
  var result = initial
  var finished = false
  SFSpeechRecognizer.requestAuthorization { status in
    lock.lock()
    result = status
    finished = true
    lock.unlock()
  }
  _ = pumpRunLoop(until: {
    lock.lock()
    let done = finished
    lock.unlock()
    return done
  }, timeoutSeconds: 60)
  lock.lock()
  let finalStatus = result
  lock.unlock()
  return finalStatus
}

func requestMicrophoneAuthorization() -> String {
  if #available(macOS 14.0, *) {
    if AVAudioApplication.shared.recordPermission == .granted {
      return "granted"
    }
    if AVAudioApplication.shared.recordPermission == .denied {
      return "denied"
    }
    let lock = NSLock()
    var granted = false
    var finished = false
    AVAudioApplication.requestRecordPermission { ok in
      lock.lock()
      granted = ok
      finished = true
      lock.unlock()
    }
    _ = pumpRunLoop(until: {
      lock.lock()
      let done = finished
      lock.unlock()
      return done
    }, timeoutSeconds: 60)
    lock.lock()
    let ok = granted
    lock.unlock()
    return ok ? "granted" : "denied"
  }
  let status = AVCaptureDevice.authorizationStatus(for: .audio)
  if status == .authorized {
    return "granted"
  }
  if status == .denied || status == .restricted {
    return "denied"
  }
  let lock = NSLock()
  var granted = false
  var finished = false
  AVCaptureDevice.requestAccess(for: .audio) { ok in
    lock.lock()
    granted = ok
    finished = true
    lock.unlock()
  }
  _ = pumpRunLoop(until: {
    lock.lock()
    let done = finished
    lock.unlock()
    return done
  }, timeoutSeconds: 60)
  lock.lock()
  let ok = granted
  lock.unlock()
  return ok ? "granted" : "denied"
}

func onDeviceSupported(for localeId: String) -> Bool {
  guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: localeId)) else {
    return false
  }
  if #available(macOS 13.0, *) {
    return recognizer.supportsOnDeviceRecognition
  }
  return false
}

/// Keep in lockstep with `foldVoiceRecognitionHypothesis` in voiceInputBridge.js.
func isMuchShorterVoiceHypothesis(previous: String, incoming: String) -> Bool {
  previous.count >= 40 && incoming.count * 10 <= previous.count * 6
}

func foldVoiceRecognitionHypothesis(previous: String, incoming: String) -> (text: String, shrunk: Bool) {
  let prev = previous.trimmingCharacters(in: .whitespacesAndNewlines)
  let next = incoming.trimmingCharacters(in: .whitespacesAndNewlines)
  if next.isEmpty { return (prev, false) }
  if prev.isEmpty { return (next, false) }
  if next.hasPrefix(prev) { return (next, false) }
  if isMuchShorterVoiceHypothesis(previous: prev, incoming: next) { return (prev, true) }
  return (next, false)
}

func runGate(localeId: String) {
  var speechStatus: SFSpeechRecognizerAuthorizationStatus = .notDetermined
  var micStatus = "unknown"
  var supported = false
  var available = false
  let thrown = runCatching {
    speechStatus = requestSpeechAuthorization()
    micStatus = requestMicrophoneAuthorization()
    let recognizer = SFSpeechRecognizer(locale: Locale(identifier: localeId))
    supported = onDeviceSupported(for: localeId)
    available = recognizer?.isAvailable ?? false
  }
  if let thrown {
    emitJson([
      "command": "gate",
      "ok": false,
      "error": "recognizer_unavailable",
      "detail": thrown,
      "locale": localeId
    ])
    exit(1)
  }
  emitJson([
    "command": "gate",
    "ok": true,
    "locale": localeId,
    "onDeviceSupported": supported,
    "recognizerAvailable": available,
    "speechAuthorization": speechAuthLabel(speechStatus),
    "microphoneAuthorization": micStatus,
    "requiresOnDeviceRecognition": true
  ])
}

func runTranscribe(localeId: String, maxSeconds: Double) {
  let started = Date()
  var speechStatus: SFSpeechRecognizerAuthorizationStatus = .notDetermined
  var micStatus = "unknown"
  let authThrown = runCatching {
    speechStatus = requestSpeechAuthorization()
    if speechStatus == .authorized {
      micStatus = requestMicrophoneAuthorization()
    }
  }
  if let authThrown {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "recognizer_unavailable",
      "detail": authThrown,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  if speechStatus != .authorized {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "speech_authorization_denied",
      "speechAuthorization": speechAuthLabel(speechStatus),
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  if micStatus != "granted" {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "microphone_authorization_denied",
      "microphoneAuthorization": micStatus,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  var supported = false
  var recognizer: SFSpeechRecognizer? = nil
  let recognizerThrown = runCatching {
    supported = onDeviceSupported(for: localeId)
    if supported {
      recognizer = SFSpeechRecognizer(locale: Locale(identifier: localeId))
    }
  }
  if let recognizerThrown {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "recognizer_unavailable",
      "detail": recognizerThrown,
      "locale": localeId,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  guard supported else {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "on_device_not_supported",
      "locale": localeId,
      "requiresOnDeviceRecognition": true,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  guard let activeRecognizer = recognizer, activeRecognizer.isAvailable else {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "recognizer_unavailable",
      "locale": localeId,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  let request = SFSpeechAudioBufferRecognitionRequest()
  request.shouldReportPartialResults = true
  // Lockstep with VOICE_PRODUCT_CONTEXTUAL_STRINGS in src/core/voiceProductLexicon.js
  request.contextualStrings = [
    "Yin",
    "Samatia",
    "Confide",
    "Chat with Yin", "Thought Drop",
    "Sanctuary",
    "Quiet Together",
    "Focus Circle",
    "Zen Cinema",
    "Honesty",
    "Twinsology"
  ]
  if #available(macOS 13.0, *) {
    request.requiresOnDeviceRecognition = true
    request.addsPunctuation = true
  }
  if #available(macOS 14.0, *) {
    request.taskHint = .dictation
  }

  let engine = AVAudioEngine()
  var finalText = ""
  var hypothesisShrunk = false
  var failure: String? = nil
  var finished = false
  var audioEnded = false
  var didSignal = false
  var bufferCount = 0
  var peakRms: Float = 0
  var latestRms: Float = 0
  var emitLevels = false
  let finalizeLock = NSLock()
  var inputNode: AVAudioInputNode? = nil
  var recordingFormat: AVAudioFormat? = nil
  var tapInstalled = false
  var engineStartError: String?

  func isFinished() -> Bool {
    finalizeLock.lock()
    let done = finished
    finalizeLock.unlock()
    return done
  }

  func signalWhenReady() {
    finalizeLock.lock()
    defer { finalizeLock.unlock() }
    guard audioEnded, !didSignal else { return }
    didSignal = true
  }

  func isReadyToFinalize() -> Bool {
    finalizeLock.lock()
    let ready = didSignal
    finalizeLock.unlock()
    return ready
  }

  func endCapture() {
    finalizeLock.lock()
    let alreadyEnded = audioEnded
    audioEnded = true
    finalizeLock.unlock()
    guard !alreadyEnded else { return }
    _ = runCatching {
      request.endAudio()
    }
    // On-device STT can need several seconds after endAudio for short utterances.
    DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + 6.0) {
      signalWhenReady()
    }
  }

  func markFinishedAndEndCapture() {
    finalizeLock.lock()
    finished = true
    finalizeLock.unlock()
    endCapture()
  }

  setActiveTerminationHandler {
    markFinishedAndEndCapture()
  }

  DispatchQueue.global(qos: .utility).async {
    while !isFinished() {
      var chunk = Data()
      let readErr = runCatching {
        chunk = FileHandle.standardInput.availableData
      }
      if readErr != nil || chunk.isEmpty {
        break
      }
      let line = String(data: chunk, encoding: .utf8) ?? ""
      if line.contains("stop") {
        markFinishedAndEndCapture()
        break
      }
      Thread.sleep(forTimeInterval: 0.05)
    }
  }

  DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + maxSeconds) {
    if !isFinished() {
      markFinishedAndEndCapture()
    }
  }

  // Recognition callbacks are delivered on the main run loop. Start the task
  // before capture and pump the run loop while waiting — sem.wait would stall it.
  var task: SFSpeechRecognitionTask? = nil
  let taskThrown = runCatching {
    task = activeRecognizer.recognitionTask(with: request) { result, error in
      if let result {
        let text = result.bestTranscription.formattedString
        finalizeLock.lock()
        if !text.isEmpty {
          let folded = foldVoiceRecognitionHypothesis(previous: finalText, incoming: text)
          if folded.shrunk {
            hypothesisShrunk = true
          }
          finalText = folded.text
        }
        let hasText = !finalText.isEmpty
        let ended = audioEnded
        finalizeLock.unlock()
        if result.isFinal {
          signalWhenReady()
        } else if hasText && ended {
          signalWhenReady()
        }
      }
      if let error {
        finalizeLock.lock()
        failure = error.localizedDescription
        audioEnded = true
        finalizeLock.unlock()
        signalWhenReady()
      }
    }
  }
  if let taskThrown {
    setActiveTerminationHandler(nil)
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "recognizer_unavailable",
      "detail": taskThrown,
      "locale": localeId,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  let thrown = runCatching {
    guard let resolved = resolvedRecordingFormat(for: engine) else {
      engineStartError = "input node sample rate is 0"
      return
    }
    inputNode = resolved.node
    recordingFormat = resolved.format
    resolved.node.installTap(onBus: 0, bufferSize: 4096, format: resolved.format) { buffer, _ in
      finalizeLock.lock()
      let ended = audioEnded
      finalizeLock.unlock()
      if ended { return }
      request.append(buffer)
      finalizeLock.lock()
      bufferCount += 1
      if let channel = buffer.floatChannelData?[0] {
        let frames = Int(buffer.frameLength)
        if frames > 0 {
          var sum: Float = 0
          for i in 0..<frames {
            let sample = channel[i]
            sum += sample * sample
          }
          let rms = sqrt(sum / Float(frames))
          latestRms = rms
          if rms > peakRms {
            peakRms = rms
          }
        }
      }
      finalizeLock.unlock()
    }
    tapInstalled = true
    do {
      try engine.start()
    } catch {
      engineStartError = error.localizedDescription
    }
  }
  if let thrown {
    setActiveTerminationHandler(nil)
    _ = runCatching {
      engine.stop()
      if tapInstalled, let node = inputNode {
        node.removeTap(onBus: 0)
      }
      task?.cancel()
    }
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "audio_engine_start_failed",
      "detail": thrown,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }
  if let engineStartError {
    setActiveTerminationHandler(nil)
    _ = runCatching {
      engine.stop()
      if tapInstalled, let node = inputNode {
        node.removeTap(onBus: 0)
      }
      task?.cancel()
    }
    let code = engineStartError.contains("sample rate") ? "audio_format_invalid" : "audio_engine_start_failed"
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": code,
      "detail": engineStartError,
      "latencyMs": Int(Date().timeIntervalSince(started) * 1000)
    ])
    exit(1)
  }

  let activeSampleRate = recordingFormat?.sampleRate ?? 0
  let activeChannelCount = Int(recordingFormat?.channelCount ?? 0)
  emitJson([
    "command": "transcribe",
    "ok": true,
    "phase": "listening",
    "locale": localeId,
    "sampleRate": activeSampleRate,
    "channelCount": activeChannelCount
  ])

  let levelQueue = DispatchQueue(label: "focus-tiger.speech-level")
  let levelTimer = DispatchSource.makeTimerSource(queue: levelQueue)
  levelTimer.schedule(deadline: .now() + .milliseconds(100), repeating: .milliseconds(100))
  levelTimer.setEventHandler {
    finalizeLock.lock()
    let shouldEmit = emitLevels && !audioEnded
    let level = latestRms
    finalizeLock.unlock()
    if !shouldEmit { return }
    emitJson([
      "command": "level",
      "ok": true,
      "rms": Double(level)
    ])
  }
  finalizeLock.lock()
  emitLevels = true
  finalizeLock.unlock()
  levelTimer.resume()

  _ = pumpRunLoop(until: { isReadyToFinalize() }, timeoutSeconds: maxSeconds + 12.0)
  setActiveTerminationHandler(nil)
  finalizeLock.lock()
  finished = true
  emitLevels = false
  finalizeLock.unlock()
  levelTimer.cancel()
  levelQueue.sync {}
  _ = runCatching {
    engine.stop()
    if tapInstalled, let node = inputNode {
      node.removeTap(onBus: 0)
    }
  }
  let capturedBuffers: Int
  let capturedPeak: Float
  let capturedFinalText: String
  let capturedShrunk: Bool
  let capturedFailure: String?
  finalizeLock.lock()
  capturedBuffers = bufferCount
  capturedPeak = peakRms
  capturedFinalText = finalText
  capturedShrunk = hypothesisShrunk
  capturedFailure = failure
  finalizeLock.unlock()
  _ = runCatching {
    task?.cancel()
  }

  let latencyMs = Int(Date().timeIntervalSince(started) * 1000)
  if capturedBuffers == 0 {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "audio_tap_empty",
      "sampleRate": activeSampleRate,
      "channelCount": activeChannelCount,
      "bufferCount": capturedBuffers,
      "peakRms": Double(capturedPeak),
      "latencyMs": latencyMs
    ])
    exit(1)
  }
  if let capturedFailure, capturedFinalText.isEmpty {
    emitJson([
      "command": "transcribe",
      "ok": false,
      "error": "recognition_failed",
      "detail": capturedFailure,
      "requiresOnDeviceRecognition": true,
      "sampleRate": activeSampleRate,
      "channelCount": activeChannelCount,
      "bufferCount": capturedBuffers,
      "peakRms": Double(capturedPeak),
      "latencyMs": latencyMs
    ])
    exit(1)
  }

  emitJson([
    "command": "transcribe",
    "ok": true,
    "locale": localeId,
    "transcript": capturedFinalText,
    "hypothesisShrunk": capturedShrunk,
    "requiresOnDeviceRecognition": true,
    "onDeviceEnforced": true,
    "sampleRate": activeSampleRate,
    "channelCount": activeChannelCount,
    "bufferCount": capturedBuffers,
    "peakRms": Double(capturedPeak),
    "latencyMs": latencyMs
  ])
}

func defaultSpeakRate(for _: String) -> Float {
  return AVSpeechUtteranceDefaultSpeechRate
}

func normalizedTtsLocaleId(_ localeId: String) -> String {
  if localeId.hasPrefix("ja") {
    return "ja-JP"
  }
  if localeId.hasPrefix("en") {
    return "en-US"
  }
  return localeId
}

func preferredTtsVoiceName(for localeId: String) -> String {
  return normalizedTtsLocaleId(localeId).hasPrefix("ja") ? "Otoya" : "Joelle"
}

func preferredTtsVoice(for localeId: String) -> AVSpeechSynthesisVoice? {
  let normalized = normalizedTtsLocaleId(localeId)
  let preferredName = preferredTtsVoiceName(for: normalized)
  let candidates = AVSpeechSynthesisVoice.speechVoices().filter { voice in
    voice.language == normalized
      || voice.language.hasPrefix(String(normalized.prefix(2)))
  }
  if candidates.isEmpty {
    return AVSpeechSynthesisVoice(language: normalized)
  }
  let named = candidates.filter { $0.name.contains(preferredName) }
  let pool = named.isEmpty ? candidates : named
  if let enhanced = pool.first(where: { $0.quality == .enhanced }) {
    return enhanced
  }
  return pool.first ?? AVSpeechSynthesisVoice(language: normalized)
}

func runTtsGate(localeId: String) {
  let voice = preferredTtsVoice(for: localeId)
  emitJson([
    "command": "tts-gate",
    "ok": true,
    "locale": localeId,
    "voiceAvailable": voice != nil,
    "voiceName": voice?.name ?? "",
    "requiresNetwork": false,
    "requiresMicrophone": false
  ])
}

final class SpeakDelegate: NSObject, AVSpeechSynthesizerDelegate {
  let startedAt = Date()
  var didEmitStart = false
  var finished = false
  var cancelled = false
  var startLatencyMs = 0

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
    guard !didEmitStart else { return }
    didEmitStart = true
    startLatencyMs = Int(Date().timeIntervalSince(startedAt) * 1000)
    emitJson([
      "command": "speak",
      "ok": true,
      "phase": "started",
      "locale": utterance.voice?.language ?? "",
      "startLatencyMs": startLatencyMs
    ])
  }

  /// Lip-sync timing: emit the UTF-16 range about to be spoken. `elapsedMs`
  /// shares the `startedAt` baseline used for `startLatencyMs`.
  func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer,
    willSpeakRangeOfSpeechString characterRange: NSRange,
    utterance: AVSpeechUtterance
  ) {
    guard didEmitStart, !finished else { return }
    let nsText = utterance.speechString as NSString
    let elapsedMs = Int(Date().timeIntervalSince(startedAt) * 1000)
    emitJson([
      "command": "speak",
      "ok": true,
      "phase": "range",
      "location": characterRange.location,
      "length": characterRange.length,
      "charCount": nsText.length,
      "elapsedMs": elapsedMs
    ])
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    finished = true
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    cancelled = true
    finished = true
  }
}

func runSpeak(localeId: String, text: String, rate: Float) {
  let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
  guard !trimmed.isEmpty else {
    emitJson([
      "command": "speak",
      "ok": false,
      "error": "empty_text",
      "locale": localeId
    ])
    exit(1)
  }

  let voice = preferredTtsVoice(for: localeId)
  guard let voice else {
    emitJson([
      "command": "speak",
      "ok": false,
      "error": "voice_unavailable",
      "locale": localeId
    ])
    exit(1)
  }

  let started = Date()
  let synthesizer = AVSpeechSynthesizer()
  let delegate = SpeakDelegate()
  synthesizer.delegate = delegate
  let utterance = AVSpeechUtterance(string: trimmed)
  utterance.voice = voice
  utterance.rate = rate
  utterance.volume = 1.0
  utterance.preUtteranceDelay = 0
  utterance.postUtteranceDelay = 0

  let speakLock = NSLock()
  var stdinStop = false

  func stopSpeakingNow() {
    speakLock.lock()
    stdinStop = true
    speakLock.unlock()
    _ = runCatching {
      synthesizer.stopSpeaking(at: .immediate)
    }
  }

  setActiveTerminationHandler {
    stopSpeakingNow()
  }

  DispatchQueue.global(qos: .utility).async {
    while !delegate.finished {
      var chunk = Data()
      let readErr = runCatching {
        chunk = FileHandle.standardInput.availableData
      }
      if readErr != nil || chunk.isEmpty {
        break
      }
      let line = String(data: chunk, encoding: .utf8) ?? ""
      if line.contains("stop") {
        stopSpeakingNow()
        break
      }
      Thread.sleep(forTimeInterval: 0.05)
    }
  }

  synthesizer.speak(utterance)
  _ = pumpRunLoop(until: { delegate.finished }, timeoutSeconds: 120)
  setActiveTerminationHandler(nil)

  speakLock.lock()
  let wasStopped = stdinStop
  speakLock.unlock()

  let totalMs = Int(Date().timeIntervalSince(started) * 1000)
  emitJson([
    "command": "speak",
    "ok": true,
    "phase": wasStopped || delegate.cancelled ? "stopped" : "finished",
    "locale": localeId,
    "voiceName": voice.name,
    "rate": Double(rate),
    "startLatencyMs": delegate.startLatencyMs,
    "durationMs": totalMs,
    "requiresNetwork": false,
    "requiresMicrophone": false
  ])
}

let args = CommandLine.arguments
setbuf(stdout, nil)
setbuf(stderr, nil)
signal(SIGPIPE, SIG_IGN)
installTerminationSignalHandlers()
guard args.count >= 2 else {
  emitJson([
    "ok": false,
    "error": "usage",
    "detail": "macos-speech-helper gate|transcribe|tts-gate|speak [--locale L] [--text T] [--rate R] [--max-seconds N]"
  ])
  exit(2)
}

var localeId = defaultLocale
var maxSeconds = 15.0
var speakText = ""
var speakRate = defaultSpeakRate(for: localeId)
if let localeIndex = args.firstIndex(of: "--locale"), localeIndex + 1 < args.count {
  localeId = args[localeIndex + 1]
}
if let maxIndex = args.firstIndex(of: "--max-seconds"), maxIndex + 1 < args.count {
  maxSeconds = Double(args[maxIndex + 1]) ?? maxSeconds
}
if let textIndex = args.firstIndex(of: "--text"), textIndex + 1 < args.count {
  speakText = args[textIndex + 1]
}
if let rateIndex = args.firstIndex(of: "--rate"), rateIndex + 1 < args.count {
  speakRate = Float(args[rateIndex + 1]) ?? speakRate
}

switch args[1] {
case "gate":
  runGate(localeId: localeId)
case "transcribe":
  runTranscribe(localeId: localeId, maxSeconds: maxSeconds)
case "tts-gate":
  runTtsGate(localeId: localeId)
case "speak":
  runSpeak(localeId: localeId, text: speakText, rate: speakRate)
default:
  emitJson(["ok": false, "error": "unknown_command", "detail": args[1]])
  exit(2)
}
