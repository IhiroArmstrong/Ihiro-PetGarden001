/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'customRitualsLibraryPlaybackEntry.js'), 'utf8');
const idle = readFileSync(join(here, 'customRitualsLibraryIdleSurface.js'), 'utf8');

test('start practice is attached on list and saved editor', () => {
  assert.match(src, /CUSTOM_RITUALS_START/);
  assert.match(src, /custom-rituals-editor-start/);
  assert.match(src, /onStartPractice/);
  assert.match(src, /_startFromEditor/);
  assert.match(src, /_blockIfLocked/);
  assert.match(idle, /hasCustomRitualAccess/);
  assert.match(idle, /onMembership/);
  assert.match(idle, /showFreeUserPaidFeatureNotice/);
  assert.match(src, /custom-rituals-list-item-\$\{ritual\.id\}/);
  assert.match(src, /custom-rituals-library-panel__list-actions/);
  assert.match(idle, /CustomRitualsLibraryPanelWithPlayback/);
  assert.match(idle, /createCustomRitualPlaybackController/);
  assert.doesNotMatch(src, /onPracticeDay/);
  assert.doesNotMatch(idle, /practiceAggregate/);
});

test('Begin practice is docked into the footer editor actions, not the share preview actions', () => {
  // The share preview reuses the editor-actions class, so a class query
  // would append "Begin practice" inside share preview / paste import / revoked views.
  assert.match(src, /this\.editorActionsEl\?\.append\(this\.startEditorBtn\)/);
  assert.doesNotMatch(
    src,
    /querySelector\(\s*'\.custom-rituals-library-panel__editor-actions'\s*\)/
  );
});

test('share preview, paste import and revoked views hide the footer editor actions (Begin practice); editor restores them', () => {
  const panelSrc = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');
  const previewSrc = readFileSync(join(here, 'customRitualSharePreviewUI.js'), 'utf8');
  // Footer editor-actions container exists and carries [hidden] => display:none.
  assert.match(panelSrc, /this\.editorActionsEl = editorActions/);
  assert.match(
    panelSrc,
    /this\.footerEl\.insertBefore\(this\.editorActionsEl, this\.closeBtn\)/
  );
  assert.match(
    panelSrc,
    /\.custom-rituals-library-panel__editor-actions\[hidden\] \{\s*display: none !important;/
  );
  // Share host (deep-link preview, paste import, revoked error) hides footer actions.
  assert.match(
    panelSrc,
    /_showSharePreviewHost\(\) \{[\s\S]*?this\.editorActionsEl\.hidden = true;[\s\S]*?this\.previewHost\.hidden = false;/
  );
  assert.match(panelSrc, /openPracticeShare\(shareId\) \{[\s\S]*?_hasAccess\(\)[\s\S]*?_showSharePreviewHost\(\);/);
  assert.match(panelSrc, /openPracticeShare\(shareId\) \{[\s\S]*?showFreeUserPaidFeatureNotice/);
  assert.match(panelSrc, /_showShareImport\(\) \{[\s\S]*?this\._showSharePreviewHost\(\);[\s\S]*?this\.sharePreview\.showPasteForm\(\);/);
  // Back to list keeps them hidden; opening the editor restores them.
  assert.match(panelSrc, /_showList\(\) \{[\s\S]*?this\.editorActionsEl\.hidden = true;/);
  assert.match(panelSrc, /_openNewEditor\(\) \{[\s\S]*?this\.editorActionsEl\.hidden = false;/);
  assert.match(panelSrc, /_openEditEditor\(id\) \{[\s\S]*?this\.editorActionsEl\.hidden = false;/);
  // Preview cancel returns to the list through onClose.
  assert.match(panelSrc, /onClose: \(\) => this\._showList\(\)/);

  // Placeholder: paste row gives the input the full row width; copy stays short in en/zh/ja.
  assert.match(previewSrc, /custom-rituals-share-preview__paste-row/);
  assert.match(
    panelSrc,
    /\.custom-rituals-share-preview__paste-row \.custom-rituals-library-panel__input \{\s*flex: 1 1 100%;/
  );
  const slice = JSON.parse(
    readFileSync(join(here, '..', 'locales', 'slices', 'custom-rituals-library.json'), 'utf8')
  );
  for (const loc of ['en', 'zh', 'ja']) {
    const ph = slice[loc].CUSTOM_RITUALS_IMPORT_PLACEHOLDER;
    assert.ok(ph && ph.length > 0, loc);
    assert.doesNotMatch(ph, /10/, loc + ' placeholder should not carry the length hint');
  }
  assert.ok(slice.en.CUSTOM_RITUALS_IMPORT_PLACEHOLDER.length <= 30);
  assert.ok(slice.ja.CUSTOM_RITUALS_IMPORT_PLACEHOLDER.length <= 18);
  assert.ok(slice.zh.CUSTOM_RITUALS_IMPORT_PLACEHOLDER.length <= 14);
});
