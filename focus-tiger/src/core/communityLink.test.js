/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMUNITY_EXTERNAL_URL,
  openCommunityExternalLink
} from './communityLink.js';

describe('communityLink', () => {
  it('exports the marketing site community URL', () => {
    assert.equal(typeof COMMUNITY_EXTERNAL_URL, 'string');
    assert.equal(COMMUNITY_EXTERNAL_URL, 'https://samatia.app/#community');
  });

  it('opens with noopener target', () => {
    /** @type {{ url: string, target: string, features: string }[]} */
    const calls = [];
    const ok = openCommunityExternalLink({
      open: (url, target, features) => {
        calls.push({ url, target, features });
        return null;
      }
    });
    assert.equal(ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, COMMUNITY_EXTERNAL_URL);
    assert.equal(calls[0].target, '_blank');
    assert.match(calls[0].features, /noopener/);
  });

  it('does not keep a user-facing Slack invite', async () => {
    const mod = await import('./communityLink.js');
    assert.equal('COMMUNITY_SLACK_INVITE_URL' in mod, false);
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const source = readFileSync(fileURLToPath(new URL('./communityLink.js', import.meta.url)), 'utf8');
    assert.doesNotMatch(source, /slack/i);
    assert.doesNotMatch(COMMUNITY_EXTERNAL_URL, /slack/i);
  });
});
