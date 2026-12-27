/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit · T128 Why Samatia deck copy sync (category hook + Zero-Chat Co-Sitting).
 * Locks the Armstrong 2026-12-28 positioning copy on P1 and the co-sitting line
 * appended to P5, in EN / ZH / JA, and checks the cloud freeze mirrors it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const deck = JSON.parse(readFileSync(join(here, 'slices/why-samatia-deck.json'), 'utf8'));
const freezeSrc = readFileSync(
  join(here, '../../cloud/src/lib/tasteUiCopySlicesFreeze.ts'),
  'utf8'
);

const EXPECTED = {
  en: {
    WHY_SAMATIA_DECK_P1_TITLE: 'The first local AI companion that knows how to stay silent with you.',
    WHY_SAMATIA_DECK_P1_BODY:
      'A quiet room inside your Mac. 100% offline neural voice & local AI — zero cloud chatter, zero streak guilt.',
    coSit:
      'No avatars. No chat boxes. No cameras. Just 1–3 quiet lights focusing beside you, and a silent bow before you leave.'
  },
  ja: {
    WHY_SAMATIA_DECK_P1_TITLE: '沈黙をともにできる、Mac のためのローカル AI コンパニオン。',
    WHY_SAMATIA_DECK_P1_BODY:
      'クラウドに頼らず、記録で急かさない。Mac の中に開く、もうひとつの静かな部屋。',
    coSit:
      '無言の同席——アイコンも、チャットも、カメラもない。同じ時刻に静かに集中する 1〜3 つの灯りと、離れる前の無言の一礼だけ。'
  },
  zh: {
    WHY_SAMATIA_DECK_P1_TITLE: '第一个懂得陪你沉默、需要时才轻声回应的本地 AI 伙伴。',
    WHY_SAMATIA_DECK_P1_BODY:
      'Mac 里的一间安静房间。100% 离线神经语音与本地 AI——没有云端喧谈，没有断签愧疚。',
    coSit: '没有头像，没有聊天框，没有摄像头。只有 1–3 盏在你身旁一同专注的微光，以及离开前无声的一礼。'
  }
};

const P5_STREAK_PREFIX = {
  en: 'Missed days are not failure here.',
  ja: '空いた日も、失敗ではありません。',
  zh: '空过的日子不算失败。'
};

const EN_RELIGIOUS_RE = /\b(zen|buddh\w*|meditat\w*|spiritual\w*|sacred|prayer|temple|monk|dharma|mindful\w*)\b/i;
const AI_OFF_RE = /turn(ed)? off (the )?ai|ai (is )?turned off|disable[sd]? (the )?ai|关掉 ?AI|关闭 ?AI|AI をオフ/i;

for (const locale of ['en', 'zh', 'ja']) {
  test(`T128 Why Samatia deck ${locale}: P1 carries the category hook`, () => {
    assert.equal(deck[locale].WHY_SAMATIA_DECK_P1_TITLE, EXPECTED[locale].WHY_SAMATIA_DECK_P1_TITLE);
    assert.equal(deck[locale].WHY_SAMATIA_DECK_P1_BODY, EXPECTED[locale].WHY_SAMATIA_DECK_P1_BODY);
  });

  test(`T128 Why Samatia deck ${locale}: P5 keeps the no-streak line and adds co-sitting`, () => {
    const body = deck[locale].WHY_SAMATIA_DECK_P5_BODY;
    assert.ok(body.startsWith(P5_STREAK_PREFIX[locale]), 'no-streak opening kept');
    assert.ok(body.includes(EXPECTED[locale].coSit), 'co-sitting line present');
    assert.ok(body.length <= 600, 'fits remote copy-slice length cap');
  });

  test(`T128 Why Samatia deck ${locale}: cloud freeze mirrors the synced keys`, () => {
    for (const key of [
      'WHY_SAMATIA_DECK_P1_TITLE',
      'WHY_SAMATIA_DECK_P1_BODY',
      'WHY_SAMATIA_DECK_P5_BODY'
    ]) {
      const literal = `"${key}": ${JSON.stringify(deck[locale][key])},`;
      assert.ok(freezeSrc.includes(literal), `freeze missing ${locale} ${key}`);
    }
  });
}

test('T128 Why Samatia deck: English copy has no religious words and never says AI is off', () => {
  for (const key of ['WHY_SAMATIA_DECK_P1_TITLE', 'WHY_SAMATIA_DECK_P1_BODY', 'WHY_SAMATIA_DECK_P5_BODY']) {
    assert.doesNotMatch(deck.en[key], EN_RELIGIOUS_RE);
  }
  for (const locale of ['en', 'zh', 'ja']) {
    for (const value of Object.values(deck[locale])) assert.doesNotMatch(value, AI_OFF_RE);
  }
});
