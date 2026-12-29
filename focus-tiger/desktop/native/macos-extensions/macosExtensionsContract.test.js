/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyDesktopDeepLink } from '../../practiceDeepLinkDispatch.js';

const here = dirname(fileURLToPath(import.meta.url));
const fileNames = {
  wallpaper: 'SamatiaWallpaperHelper.swift',
  intents: 'SamatiaAppIntents.swift',
  focus: 'SamatiaFocusFilterIntent.swift',
  widget: 'SamatiaQuietWidget.swift',
  entitlements: 'SamatiaExtensions.entitlements.plist',
  readme: 'README.md'
};
const files = Object.fromEntries(
  Object.entries(fileNames).map(([key, name]) => [key, readFileSync(join(here, name), 'utf8')])
);
const swiftKeys = ['wallpaper', 'intents', 'focus', 'widget'];
const appGroup = 'group.com.twinsology.samatia';

function containsAll(source, values) {
  for (const value of values) assert.ok(source.includes(value), 'Missing: ' + value);
}

// Parse the restricted XML grammar of this plist without external dependencies.
function readPlist(xml) {
  const preamble = /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<!DOCTYPE plist PUBLIC "-[/][/]Apple[/][/]DTD PLIST 1\.0[/][/]EN" "http:[/][/]www\.apple\.com[/]DTDs[/]PropertyList-1\.0\.dtd">/;
  const first = preamble.exec(xml);
  assert.ok(first, 'Apple XML plist declaration');
  let cursor = first[0].length;
  const stack = [];
  let root = null;

  function decode(text) {
    assert.equal(/&(?!(?:amp|lt|gt|quot|apos);)/.test(text), false, 'Invalid XML entity');
    const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
    return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name]);
  }

  while (cursor < xml.length) {
    if (xml[cursor] !== '<') {
      const next = xml.indexOf('<', cursor);
      const end = next < 0 ? xml.length : next;
      const text = decode(xml.slice(cursor, end));
      if (stack.length) stack[stack.length - 1].text += text;
      else assert.equal(text.trim(), '');
      cursor = end;
      continue;
    }
    const close = /^<\/([a-z]+)>/.exec(xml.slice(cursor));
    if (close) {
      const node = stack.pop();
      assert.ok(node, 'Unexpected closing tag');
      assert.equal(node.name, close[1]);
      cursor += close[0].length;
      continue;
    }
    const open = /^<(plist version="1\.0"|dict|array|key|string|true|false)\s*(\/?)>/.exec(xml.slice(cursor));
    assert.ok(open, 'Malformed XML at ' + cursor);
    const node = { name: open[1].split(' ')[0], text: '', children: [] };
    if (stack.length) stack[stack.length - 1].children.push(node);
    else {
      assert.equal(root, null, 'Multiple roots');
      root = node;
    }
    if (!open[2]) stack.push(node);
    cursor += open[0].length;
  }
  assert.equal(stack.length, 0, 'Unclosed XML element');
  assert.ok(root);
  assert.equal(root.name, 'plist');
  assert.equal(root.children.length, 1);

  function convert(node) {
    switch (node.name) {
      case 'dict': {
        assert.equal(node.children.length % 2, 0);
        const result = Object.create(null);
        for (let i = 0; i < node.children.length; i += 2) {
          const key = node.children[i];
          assert.equal(key.name, 'key');
          assert.equal(Object.hasOwn(result, key.text), false);
          result[key.text] = convert(node.children[i + 1]);
        }
        return result;
      }
      case 'array': return node.children.map(convert);
      case 'string': return node.text;
      case 'true': return true;
      case 'false': return false;
      default: throw new Error('Unexpected plist node: ' + node.name);
    }
  }
  return convert(root.children[0]);
}

test('all six native files exist and Swift files follow repository header conventions', () => {
  for (const [key, value] of Object.entries(files)) {
    assert.ok(value.trim(), fileNames[key]);
  }
  for (const key of swiftKeys) {
    assert.ok(files[key].startsWith(
      '// Focus Tiger™ is a product of Twinsology.\n' +
      '// Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.\n'
    ));
  }
});

test('Swift files exclude automation, monitoring, network access, and pressure features', () => {
  const forbidden = [
    'osascript', 'AppleScript', 'NSAppleScript', 'Process(', 'AXUIElement', 'CGEvent',
    'addGlobalMonitorForEvents', 'remainingMinutes', 'growthPoints', 'dailyMustDo',
    'streak', 'leaderboard'
  ];
  for (const key of swiftKeys) {
    for (const token of forbidden) {
      assert.equal(files[key].toLowerCase().includes(token.toLowerCase()), false,
        fileNames[key] + ' contains ' + token);
    }
    assert.doesNotMatch(files[key], /(?<![.\w])(?:system|popen|execve|posix_spawn|NSTask)\s*\(/);
    assert.doesNotMatch(files[key], /(?<![.\w])(?:system|popen|execve|posix_spawn|NSTask)\s*\(/);
  }
});

test('App Group is consistent with the desktop app identifier', () => {
  const desktop = JSON.parse(readFileSync(join(here, '../../package.json'), 'utf8'));
  assert.equal(appGroup, 'group.' + desktop.build.appId);
  for (const key of ['widget', 'focus', 'entitlements', 'readme']) {
    const ids = files[key].match(/group\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+/g) || [];
    assert.ok(ids.length > 0, fileNames[key]);
    for (const id of ids) assert.equal(id, appGroup, fileNames[key]);
  }
  assert.ok(desktop.build.protocols.some((p) => p.schemes.includes('samatia')));
  containsAll(files.widget, [
    'containerURL(\n            forSecurityApplicationGroupIdentifier: appGroup\n        )'
  ]);
});

test('entitlements are a well-formed sandbox and App Group plist', () => {
  assert.deepEqual({ ...readPlist(files.entitlements) }, {
    'com.apple.security.app-sandbox': true,
    'com.apple.security.application-groups': [appGroup]
  });
  assert.throws(() => readPlist(files.entitlements.replace('</dict>', '</array>')));

  // Cross-check with an independent standard-library parser when Python is installed.
  const python = spawnSync('python3', [
    '-c',
    'import json,sys,plistlib; print(json.dumps(plistlib.loads(sys.stdin.buffer.read())))'
  ], { input: files.entitlements, encoding: 'utf8' });
  if (!python.error || python.error.code !== 'ENOENT') {
    assert.ifError(python.error);
    assert.equal(python.status, 0, python.stderr);
    assert.deepEqual(JSON.parse(python.stdout), { ...readPlist(files.entitlements) });
  }
});

test('wallpaper helper validates local PNG input before changing displays', () => {
  const s = files.wallpaper;
  assert.deepEqual([...s.matchAll(/^import\s+(\w+)/gm)].map((m) => m[1]).sort(), ['AppKit', 'Foundation']);
  containsAll(s, [
    'try NSWorkspace.shared.setDesktopImageURL(url, for: screen, options: [:])',
    '"--screen"', 'case main', 'case all',
    'var selection = ScreenSelection.main',
    'Array(NSScreen.screens.prefix(1))', 'screens = NSScreen.screens',
    'name.lowercased().hasSuffix(".png")',
    '[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]',
    '16 * 1024 * 1024', 'realpath(', '.typeRegular', 'O_NOFOLLOW',
    'parts.contains("..")', 'components.scheme?.lowercased() == "file"',
    'values.volumeIsLocal == true', 'FileHandle.standardError',
    'case .usage: return 2', 'case .unsafePath: return 3',
    'case .invalidImage: return 4', 'case .applyFailed: return 5'
  ]);
  assert.ok(s.indexOf('let url = try validatedImage(input)') <
    s.indexOf('NSWorkspace.shared.setDesktopImageURL'));
});

function intentBody(name) {
  const start = files.intents.indexOf('struct ' + name + ': AppIntent {');
  assert.notEqual(start, -1, name);
  assert.match(files.intents.slice(0, start), /@available\(macOS 13\.0, \*\)\s*$/);
  const end = files.intents.indexOf('\n}\n', start);
  assert.notEqual(end, -1);
  return files.intents.slice(start, end);
}

test('four Shortcuts intents and their provider match the desktop practice receiver', () => {
  const s = files.intents;
  assert.match(s, /^import AppIntents$/m);
  assert.match(s, /^import AppKit$/m);
  containsAll(s, [
    'var components = URLComponents()',
    'components.scheme = "samatia"',
    'components.host = "practice"',
    'NSWorkspace.shared.open(url)',
    'struct SamatiaAppShortcuts: AppShortcutsProvider',
    'static let defaultMinutes = 3',
    'static let defaultRitualID = "morning-arrival"',
    'URLQueryItem(name: "minutes", value: String(value))',
    'URLQueryItem(name: "id", value: id)',
    'bytes.count <= 128',
    'guard isSafeRitualID(id) else { throw SamatiaPracticeLinkError.invalidRitual }'
  ]);
  const cases = [
    ['StartJustSitIntent', 'Just Sit', 'sit', '&minutes=3'],
    ['StartBreatheIntent', 'Breathe', 'breathing', ''],
    ['StartGroundIntent', 'Ground', 'grounding', ''],
    ['StartPersonalRitualIntent', 'Personal Ritual', 'ritual', '&id=morning-arrival']
  ];
  assert.equal([...s.matchAll(/struct \w+: AppIntent \{/g)].length, 4);
  assert.equal([...s.matchAll(/AppShortcut\(\s*intent:/g)].length, 4);
  for (const [name, title, start, extra] of cases) {
    const body = intentBody(name);
    containsAll(body, ['title: LocalizedStringResource = "' + title + '"']);
    const action = body.match(/start: "(\w+)"/);
    assert.ok(action);
    assert.equal(action[1], start);
    assert.ok(s.includes('intent: ' + name + '()'));
    const result = classifyDesktopDeepLink('samatia://practice?start=' + action[1] + extra);
    assert.equal(result.kind, 'practice');
    assert.equal(result.intent.start, start);
  }

  const duration = s.match(/enum SamatiaSitDuration: Int, AppEnum \{([\s\S]*?)static var/);
  assert.ok(duration);
  const minutes = [...duration[1].matchAll(/case \w+ = (\d+)/g)].map((m) => Number(m[1]));
  assert.deepEqual(minutes, [2, 3, 5, 10]);
  assert.ok(intentBody('StartJustSitIntent').includes('var duration: SamatiaSitDuration?'));
  assert.ok(intentBody('StartPersonalRitualIntent').includes('var ritualID: String?'));
  for (const n of minutes) {
    const result = classifyDesktopDeepLink('samatia://practice?start=sit&minutes=' + n);
    assert.equal(result.kind, 'practice');
    assert.equal(result.intent.minutes, n);
  }
  const custom = classifyDesktopDeepLink('samatia://practice?start=ritual&id=crt_Custom-1');
  assert.equal(custom.intent.ritualId, 'crt_Custom-1');
});

test('Focus Filter declares exactly four modes and sends only the selected mode', () => {
  const s = files.focus;
  assert.match(s, /^import AppIntents$/m);
  assert.match(s, /^import AppKit$/m);
  assert.match(s, /@available\(macOS 13\.0, \*\)\s*struct SamatiaFocusFilterIntent: SetFocusFilterIntent/);
  assert.match(s, /@available\(macOS 13\.0, \*\)\s*enum SamatiaFocusMode: String, AppEnum/);
  const declaration = s.slice(s.indexOf('enum SamatiaFocusMode'), s.indexOf('static var typeDisplayRepresentation'));
  assert.deepEqual([...declaration.matchAll(/case\s+(\w+)/g)].map((m) => m[1]),
    ['work', 'personal', 'dnd', 'off']);
  containsAll(s, [
    'default: .off',
    'components.scheme = "samatia"',
    'components.host = "focus"',
    'URLQueryItem(name: "mode", value: selected.rawValue)',
    'configuration.activates = false',
    '["mode": selected.rawValue]'
  ]);
  assert.doesNotMatch(s, /NSScreen|NSWindow|NSEvent|CGWindow|frontmostApplication|runningApplications|ApplicationServices/);
});

test('widget uses exactly the four-field snapshot contract in both sizes', () => {
  const s = files.widget;
  assert.match(s, /^import WidgetKit$/m);
  assert.match(s, /^import SwiftUI$/m);
  containsAll(s, [
    'static let fileName = "widget-snapshot.json"',
    '.supportedFamilies([.systemSmall, .systemMedium])',
    '@available(macOS 13.0, *)',
    'if #available(macOS 14.0, *)',
    'containerBackground(for: .widget)',
    '0xFAF5EC', '0xF5EDE0', '0x3A2F26', '0x6E5A47', '0xA5822E',
    '"morning"', '"afternoon"', '"evening"', '"night"',
    '"Take a quiet breath."'
  ]);
  const body = s.match(/struct SamatiaWidgetSnapshot: Codable, Equatable \{([\s\S]*?)\n\}/);
  assert.ok(body);
  const fields = ['lastPracticeTitle', 'lastPracticeAt', 'quote', 'dayPhase'];
  const stored = [...body[1].matchAll(/^    let (\w+): (\S+)$/gm)];
  assert.deepEqual(stored.map((m) => [m[1], m[2]]), fields.map((f) => [f, 'String?']));
  const coding = body[1].match(/private enum CodingKeys: String, CodingKey, CaseIterable \{([\s\S]*?)\}/);
  assert.ok(coding);
  assert.deepEqual([...coding[1].matchAll(/\bcase\s+(\w+)/g)].map((m) => m[1]), fields);
  assert.ok(body[1].includes('where !allowed.contains(key.stringValue)'));

  const links = [...s.matchAll(/\.widgetURL\(URL\(string:\s*"([^"]+)"\)\)/g)].map((m) => m[1]);
  assert.deepEqual(links, ['samatia://practice?start=sit&minutes=3']);
  assert.equal(classifyDesktopDeepLink(links[0]).kind, 'practice');
  assert.doesNotMatch(s, /streak|goal|points|growthPoints|remainingMinutes|dailyMustDo|leaderboard|rank/i);
  assert.doesNotMatch(s, /\.write\s*\(/);
});

test('Mac setup guide covers compilation, signing, extensions, and URL verification', () => {
  containsAll(files.readme, [
    'xcrun swiftc', 'codesign', 'macOS > Widget Extension',
    'macOS > App Intents Extension', 'com.apple.widgetkit-extension',
    'com.apple.appintents-extension', 'App Groups', 'embedded.provisionprofile',
    'focus-tiger/desktop/entitlements.mac.plist', 'CFBundleURLTypes',
    'open "samatia://practice?start=sit&minutes=3"',
    'samatia://focus?mode=work'
  ]);
});
