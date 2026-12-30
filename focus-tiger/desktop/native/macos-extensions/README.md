# Samatia macOS native extensions

Source for the first release of four macOS integrations (macOS 13 Ventura or later):

| File | Purpose |
| --- | --- |
| `SamatiaWallpaperHelper.swift` | T153: sets the desktop wallpaper through `NSWorkspace`. |
| `SamatiaAppIntents.swift` | T149: Shortcuts actions for Just Sit, Breathe, Ground, and Personal Ritual. |
| `SamatiaFocusFilterIntent.swift` | T150: receives the mode selected in a user-configured Focus Filter. |
| `SamatiaQuietWidget.swift` | T151: small and medium WidgetKit widgets. |
| `SamatiaExtensions.entitlements.plist` | Sandbox and App Group entitlements for the extensions. |
| `macosExtensionsContract.test.js` | Static contract tests that also run on Linux. |
| `SamatiaIntentsExtension.swift` | T149/T150: `@main` entry point for the App Intents extension, used only when the Xcode template did not generate one. |
| `macosExtensionsPrebuild.test.js` | Pre-build checks for host App Group entitlements and wallpaper helper packaging. |
| `../../entitlements.mac.app-group.plist` | Host entitlements: the current Electron entitlements plus `group.com.twinsology.samatia`. |

This directory is source only. Compile, sign, and try it on Armstrong's Mac with Xcode.
The Linux contract tests do not compile Swift.

## 1. Prepare the Mac and the App Group

1. Install Xcode 15 or later (needed for the macOS 14 widget background API), select it in
   **Xcode > Settings > Locations > Command Line Tools**, and sign in to the Twinsology
   developer team under **Accounts**.
2. Build and install the Electron Samatia app into `/Applications/Samatia.app`. Its bundle
   identifier is `com.twinsology.samatia` (`focus-tiger/desktop/package.json`, `build.appId`).
3. In the Apple Developer account, under **Certificates, Identifiers & Profiles > Identifiers >
   App Groups**, register `group.com.twinsology.samatia`.
4. Register or select the App IDs below and enable **App Groups** with
   `group.com.twinsology.samatia` for each:
   - `com.twinsology.samatia` (Electron host)
   - `com.twinsology.samatia.widget`
   - `com.twinsology.samatia.intents`
5. Create provisioning profiles for these identifiers and signing methods (Apple Development
   for local testing, or Developer ID for direct distribution).

The widget reads:

```text
~/Library/Group Containers/group.com.twinsology.samatia/widget-snapshot.json
```

The JSON contains exactly `lastPracticeTitle`, `lastPracticeAt`, `quote`, and `dayPhase`.
The first three may be `null`; `lastPracticeAt` is an ISO 8601 timestamp, and `dayPhase` is
`morning`, `afternoon`, `evening`, or `night`. This matches the T151-K1a writer.
Missing or invalid snapshots display **Take a quiet breath.** Unknown fields are rejected.

## 2. Compile and sign the wallpaper helper

Run from the repository root. Keep build output outside the repository.

```bash
export SAMATIA_SRC="$PWD/focus-tiger/desktop/native/macos-extensions"
export SAMATIA_BUILD="$(mktemp -d /tmp/samatia-native.XXXXXX)"
export SAMATIA_SIGN="Apple Development"   # or: Developer ID Application: Your Name (TEAMID)

xcrun swiftc -O -parse-as-library \
  -target arm64-apple-macos13.0 -module-name SamatiaWallpaperHelper \
  -framework Foundation -framework AppKit \
  "$SAMATIA_SRC/SamatiaWallpaperHelper.swift" \
  -o "$SAMATIA_BUILD/samatia-wallpaper-helper"

codesign --force --options runtime --timestamp --identifier com.twinsology.samatia.wallpaper-helper \
  --sign "$SAMATIA_SIGN" "$SAMATIA_BUILD/samatia-wallpaper-helper"
codesign --verify --strict --verbose=2 "$SAMATIA_BUILD/samatia-wallpaper-helper"
```

Sign the helper as a command-line tool without the extension sandbox entitlements: it needs to
read the PNG saved in Electron's user data directory. Use `--timestamp=none` only for a local
development build if you are offline.

Usage (this changes the actual desktop wallpaper):

```bash
"$SAMATIA_BUILD/samatia-wallpaper-helper" --help
"$SAMATIA_BUILD/samatia-wallpaper-helper" "/absolute/path/to/card.png"
"$SAMATIA_BUILD/samatia-wallpaper-helper" --screen main "/absolute/path/to/card.png"
"$SAMATIA_BUILD/samatia-wallpaper-helper" --screen all "file:///absolute/path/to/card.png"
```

`main` is the default and means the primary display with the menu bar. `all` applies the image
to every connected display. Input must be an absolute local path or a local `file://` URL to a
regular `.png` file (case-insensitive), on a local volume, at most 16 MiB, with a valid PNG
signature. Parent directories are resolved to their canonical path; `.`/`..` components and
final symbolic links are rejected.

| Exit code | Meaning |
| --- | --- |
| 0 | Success, or help displayed |
| 2 | Invalid command-line arguments |
| 3 | Unsafe, missing, or unreadable file |
| 4 | Invalid PNG signature or file size |
| 5 | No display, or macOS failed to set one or more displays |

Errors go to stderr. The helper never runs shell commands or automation scripts and needs no
Automation permission. The future T153-K2b adapter can launch the embedded helper with an argument
array and `shell: false`, returning success only for exit code 0; any other result lets
`applyOrRevealWallpaper` reveal the file in Finder. Embed the signed helper in
`Samatia.app/Contents/MacOS/` before signing the outer app.

Packaging can do this automatically. `npm run pack` (from `focus-tiger/desktop/`) first runs
`scripts/bakeWallpaperHelperForPack.js`, which on macOS compiles and signs the helper into
`native/wallpaper-prebuilt/samatia-wallpaper-helper` (gitignored; ad-hoc signed unless
`SAMATIA_WALLPAPER_SIGN_IDENTITY` or `--sign-identity` is set). The electron-builder
`afterPack` hook `scripts/embedMacNativeExtensionsAfterPack.js` then copies it into
`Samatia.app/Contents/MacOS/` before electron-builder signs the app. If the helper was not
baked, packaging continues and applying a wallpaper falls back to revealing it in Finder.
Run `npm run wallpaper:bake` on its own to compile the helper without packaging.

## 3. Create the Xcode extension targets

Use a separate Xcode project outside the repository as the build container. Do not compile all
four Swift files into one module: the wallpaper helper and the widget each have their own entry
point.

1. In Xcode, choose **File > New > Project > macOS > App**. Use a distinct bundle identifier for
   this temporary container app, for example `com.twinsology.samatia.extensionbuilder`, and set
   **Minimum Deployments** to **macOS 13.0**. Only the extensions built here are copied into
   Electron's Samatia.
2. Select the project and choose **File > New > Target > macOS > Widget Extension**.
   - Product name: `SamatiaQuietWidget`
   - Bundle identifier: `com.twinsology.samatia.widget`
   - Leave configuration and Live Activities disabled if offered.
3. Remove the widget target's generated Swift files from its **Build Phases > Compile Sources**.
   Add the existing `SamatiaQuietWidget.swift` to that target (reference the file or copy it).
   Confirm the extension's Info contains `NSExtensionPointIdentifier` =
   `com.apple.widgetkit-extension`.
4. Add a **macOS > App Intents Extension** target.
   - Product name: `SamatiaIntents`
   - Bundle identifier: `com.twinsology.samatia.intents`
   - Remove its generated sample intent from Compile Sources, but keep the generated
     `@main` type conforming to `AppIntentsExtension`. If there is no entry point, add a new
     Swift file named `SamatiaIntentsExtension.swift` to this target containing:

     ```swift
     import AppIntents

     @main
     struct SamatiaIntentsExtension: AppIntentsExtension {}
     ```

   - Add both `SamatiaAppIntents.swift` and `SamatiaFocusFilterIntent.swift` to its Compile
     Sources. Both can share this target. Do not add the widget or wallpaper files here.
   - Confirm `NSExtensionPointIdentifier` = `com.apple.appintents-extension`. If your Xcode
     template uses a different extension setup, keep the template's generated entry point and
     Info configuration.
5. In **Build Settings** for every extension, set **macOS Deployment Target** to **13.0**,
   **Swift Language Version** to **Swift 5**, and **Architectures** to **arm64** (matching the
   Electron build). Leave **Generate App Intents Metadata** / metadata extraction enabled for
   the intents target.
6. For each extension, open **Signing & Capabilities**, choose the Twinsology team, select
   **+ Capability > App Groups**, and add `group.com.twinsology.samatia`.
7. Set each extension's **Build Settings > Code Signing Entitlements** to a separate copy of
   `SamatiaExtensions.entitlements.plist`, using the contents of
   `focus-tiger/desktop/native/macos-extensions/SamatiaExtensions.entitlements.plist`.
   The wallpaper helper does not use this file.
8. Build each extension scheme for **My Mac** with **Product > Build**. For distribution, choose
   **Any Mac (Apple Silicon)** and use **Product > Archive**, or build the schemes with
   `xcodebuild -project ... -scheme ... -configuration Release build`.
   Locate the built `.appex` bundles with **Products** in Xcode (**Show in Finder**).

Xcode extracts App Intents metadata during its normal target build; compiling these intent or
widget files alone with `swiftc` is not sufficient to make them discoverable.

## 4. Embed and sign inside Samatia

Work on a copy of the built Electron app before notarizing or creating the DMG.

1. Use the prepared host entitlements file, which is focus-tiger/desktop/entitlements.mac.plist plus only the App Group:

   ```bash
   export SAMATIA_BUILD="${SAMATIA_BUILD:-$(mktemp -d /tmp/samatia-native.XXXXXX)}"
   cp focus-tiger/desktop/entitlements.mac.app-group.plist "$SAMATIA_BUILD/SamatiaHost.entitlements.plist"
   plutil -lint "$SAMATIA_BUILD/SamatiaHost.entitlements.plist"
   ```

   Do **not** replace the Electron host entitlements with the extension template: the current
   Electron app is not sandboxed and needs its existing hardened-runtime entitlements.
2. Copy the built extensions, wallpaper helper, and provisioning profiles. Substitute the actual
   paths printed by Xcode and the profiles downloaded for the same signing method:

   ```bash
   export SAMATIA_APP="/absolute/path/to/working-copy/Samatia.app"
   mkdir -p "$SAMATIA_APP/Contents/PlugIns"
   ditto "/absolute/path/to/SamatiaQuietWidget.appex" "$SAMATIA_APP/Contents/PlugIns/SamatiaQuietWidget.appex"
   ditto "/absolute/path/to/SamatiaIntents.appex" "$SAMATIA_APP/Contents/PlugIns/SamatiaIntents.appex"
   # Skip this copy when the afterPack hook already embedded the baked helper.
   test -x "$SAMATIA_APP/Contents/MacOS/samatia-wallpaper-helper" || \
     cp "$SAMATIA_BUILD/samatia-wallpaper-helper" "$SAMATIA_APP/Contents/MacOS/samatia-wallpaper-helper"

   cp "/absolute/path/widget.provisionprofile" "$SAMATIA_APP/Contents/PlugIns/SamatiaQuietWidget.appex/Contents/embedded.provisionprofile"
   cp "/absolute/path/intents.provisionprofile" "$SAMATIA_APP/Contents/PlugIns/SamatiaIntents.appex/Contents/embedded.provisionprofile"
   cp "/absolute/path/host.provisionprofile" "$SAMATIA_APP/Contents/embedded.provisionprofile"
   ```
3. Sign from the inside out, using the same team for every component:

   ```bash
   for ext in SamatiaQuietWidget SamatiaIntents; do
     codesign --force --options runtime --timestamp --sign "$SAMATIA_SIGN" \
       --entitlements "$SAMATIA_SRC/SamatiaExtensions.entitlements.plist" \
       "$SAMATIA_APP/Contents/PlugIns/$ext.appex"
   done
   codesign --force --options runtime --timestamp --sign "$SAMATIA_SIGN" \
     --entitlements "$SAMATIA_BUILD/SamatiaHost.entitlements.plist" "$SAMATIA_APP"

   codesign --verify --deep --strict --verbose=2 "$SAMATIA_APP"
   codesign -d --entitlements :- "$SAMATIA_APP"
   codesign -d --entitlements :- "$SAMATIA_APP/Contents/PlugIns/SamatiaQuietWidget.appex"
   ```

   Check the host signature before installing; existing nested Electron frameworks and helpers
   must already be signed. For distribution, notarize and staple the app afterwards, then install
   it in `/Applications`.
4. Open Samatia once. Check the extensions and Shortcuts:
   - Control-click the desktop > **Edit Widgets**, search for **Samatia**, and add the small or
     medium widget.
   - Open **Shortcuts** and search for **Samatia**. If actions are absent, relaunch Samatia and
     confirm `Contents/PlugIns/SamatiaIntents.appex/Contents/Resources/Metadata.appintents`
     exists.
   - Open **System Settings > Focus**, choose a Focus, and add **Samatia Focus** under
     **Focus Filters**.
   - List registered extensions if needed:
     `pluginkit -m -v -p com.apple.widgetkit-extension` and
     `pluginkit -m -v -p com.apple.appintents-extension`.

## 5. Verify the `samatia://` URL scheme

```bash
/usr/libexec/PlistBuddy -c 'Print :CFBundleURLTypes' /Applications/Samatia.app/Contents/Info.plist
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister \
  -f /Applications/Samatia.app

open "samatia://practice?start=sit&minutes=3"
open "samatia://practice?start=breathing"
open "samatia://practice?start=grounding"
open "samatia://practice?start=ritual&id=morning-arrival"
```

Run these one at a time and end the current practice before trying the next. Quote URLs so the
shell does not interpret `&`. These links start real practices.

| Action | Link |
| --- | --- |
| Just Sit | `samatia://practice?start=sit&minutes=N`, where N is 2, 3, 5, or 10; default 3 minutes |
| Breathe | `samatia://practice?start=breathing` |
| Ground | `samatia://practice?start=grounding` |
| Personal Ritual | `samatia://practice?start=ritual&id=<id>`; default `morning-arrival` |
| Widget click | `samatia://practice?start=sit&minutes=3` |
| Focus Filter | `samatia://focus?mode=work`, `personal`, `dnd`, or `off` |

The receiver in `focus-tiger/src/core/practiceDeepLinkParse.js` discards Just Sit links without
minutes, ritual links without an ID, and `start=breathe`. The native sources therefore always
send a supported duration, an explicit ritual ID, and the canonical `start=breathing`.
Ritual IDs are preserved exactly and must be 1–128 ASCII characters, begin with a letter or digit,
and contain only letters, digits, `_`, or `-`. Reserved prototype names and other unsafe input
are rejected.

The Focus Filter defaults to `off`, which macOS restores when that Focus ends. It requests that
the URL open without activating Samatia. It also writes an optional best-effort
`focus-mode.json` (`{"mode":"<mode>"}`) beside the widget snapshot; the widget never reads this
file. No personal text is stored.

## 6. Remaining integration (status at the pre-build audit)

- T151 snapshot writing is wired: the renderer bridge, `desktop/widgetAndWallpaperIpc.js`,
  preload and `build.files` write `widget-snapshot.json` into the App Group container.
  Still open: nothing asks WidgetKit to reload after a write, so the widget updates on its own
  timeline (about hourly and at day-phase transitions). A detached command-line helper is not a
  reliable way to call `WidgetCenter`, because reload requests are scoped to the containing app's
  bundle identity; decide on the Mac whether an immediate refresh is needed.
- Still open: the snapshot is written only when the user presses sync on the Apple Widget card.
  There is no automatic write at app launch or after a practice completes.
- T150 Focus links are wired: `desktop/focusDeepLink/focusDeepLinkDispatch.js` claims
  `samatia://focus?mode=...` before the practice classifier, and `desktop/main.js` delivers the
  validated mode to the renderer. The optional `focus-mode.json` hint is written by the extension
  but not read by the app.
- T153 wallpaper helper: runtime lookup and packaging embed are wired (section 2). Signing with the
  distribution identity and checking the embedded helper on a real Mac remain.
- Still open: embed the widget and App Intents extensions after the Electron build, and re-sign the
  host with `entitlements.mac.app-group.plist` plus its provisioning profile (section 4).
- The consolidated one-pass Xcode checklist is in
  `focus-tiger/docs/issue-entries/fix-macos-extensions-prebuild-and-audio-audit.md`.

## Run the static tests

From `focus-tiger/`:

```bash
node --test desktop/native/macos-extensions/macosExtensionsContract.test.js
```

On a Mac, syntax-check each file with `xcrun swiftc -parse <file>` and validate the entitlements
with `plutil -lint SamatiaExtensions.entitlements.plist`.
