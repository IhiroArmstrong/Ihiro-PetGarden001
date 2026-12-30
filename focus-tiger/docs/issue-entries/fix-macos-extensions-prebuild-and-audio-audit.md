---
ledger: "macos-extensions 4 份原生 Swift 扩展编签前代码自检与补齐 + 音频版权合规清单核查"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# macOS 原生扩展编签前自检与音频版权核查（2026-12-30，Asia/Shanghai）

分支 fix/macos-extensions-prebuild-and-audio-audit，基线 origin/develop @ 7dfe0a5f62404d437f4071dbfa3b11f229db79e7。以绿包交付，未 push、未开 PR、未合入、未标已验。不改 ISSUE_LEDGER.md。Linux 侧不能编译 Swift，本记录不代表真机编签通过。

## 一、4 份 Swift 扩展自检

扩展源码目录：focus-tiger/desktop/native/macos-extensions/。

| 扩展 | 源码 | 核对结果 |
| --- | --- | --- |
| T149 Shortcuts | SamatiaAppIntents.swift | 4 个 AppIntent 与 AppShortcutsProvider；链接 samatia://practice?start=sit&minutes=2/3/5/10、start=breathing、start=grounding、start=ritual&id=…，与 practiceDeepLinkDispatch / practiceDeepLinkParse 接收口径一致。原目录缺少 App Intents 扩展的 @main 入口文件（只在 README 代码块里），本次补入 SamatiaIntentsExtension.swift。 |
| T150 Apple Focus | SamatiaFocusFilterIntent.swift | SetFocusFilterIntent（Apple 文档标注 macOS 13.0+），4 个模式 work/personal/dnd/off，发 samatia://focus?mode=…，不激活窗口。桌面端已由 desktop/focusDeepLink/focusDeepLinkDispatch.js 与 desktop/main.js 接收；README 第 6 节原先仍写「ipcGuard 忽略 focus 链接」，已更新。扩展另写 focus-mode.json 提示文件，应用端目前不读取（走 URL，不影响功能）。 |
| T151 WidgetKit | SamatiaQuietWidget.swift | 只读 group.com.twinsology.samatia/widget-snapshot.json，字段恰为 lastPracticeTitle、lastPracticeAt、quote、dayPhase，拒绝未知字段；small/medium；点击 samatia://practice?start=sit&minutes=3。写入端 widgetSnapshot.js 输出 toISOString（毫秒 + Z），Swift 端同时支持带/不带小数秒的 ISO 8601。文件权限 0600，同一用户的扩展可读。 |
| T153 Wallpaper Helper | SamatiaWallpaperHelper.swift | 命令行工具，@main，校验本地 PNG、16 MiB 上限；运行时由 widgetAndWallpaperIpc.js 在 path.dirname(process.execPath)/samatia-wallpaper-helper 查找，即 Samatia.app/Contents/MacOS/。原先 electron-builder 没有任何步骤把 helper 放进该目录。 |

### App Group 与 entitlements

- 扩展 entitlements SamatiaExtensions.entitlements.plist：app-sandbox + group.com.twinsology.samatia，与 Swift 中的 App Group、desktop package.json 的 build.appId（com.twinsology.samatia）一致。
- 宿主 desktop/entitlements.mac.plist 原先没有 com.apple.security.application-groups。默认签名文件保持不变（避免在尚未准备 provisioning profile 时改变现有发布签名）；新增 desktop/entitlements.mac.app-group.plist，内容为现有 5 项 hardened-runtime 权限加 group.com.twinsology.samatia，供 Mac 嵌入扩展后重签宿主使用。
- 仓库内全部 .plist 用 Python plistlib 解析通过。

### 已离线补齐

1. 新增 focus-tiger/desktop/entitlements.mac.app-group.plist（宿主 App Group 权限文件）。
2. 新增 SamatiaIntentsExtension.swift（App Intents 扩展入口，仅在 Xcode 模板未生成入口时加入该 target）。
3. 新增 desktop/scripts/bakeWallpaperHelperForPack.js 与 npm 脚本 wallpaper:bake：macOS 上按 README 参数编译并签名 helper 到 native/wallpaper-prebuilt/（已加入 .gitignore）；非 macOS 直接跳过并退出 0；macOS 上编译或签名失败只告警，不阻断打包。
4. 新增 desktop/scripts/embedMacNativeExtensionsAfterPack.js，并在 desktop/package.json 设置 build.afterPack：在 electron-builder 签名前把已烘焙的 helper 复制到 Samatia.app/Contents/MacOS/ 并设为可执行；没有烘焙产物时不做任何事。desktop/scripts/pack.js 在打包前调用烘焙脚本。
5. 新增 desktop/native/macos-extensions/macosExtensionsPrebuild.test.js（6 项）。
6. 更新 macos-extensions/README.md：文件表、自动嵌入说明、宿主 entitlements 改用已备好的文件、helper 已嵌入时跳过复制、第 6 节剩余事项状态。

Widget 与 App Intents 扩展没有放进 afterPack：它们需要自己的 sandbox + App Group entitlements，若在 electron-builder 签名前放入，可能被按宿主 entitlements 重签而丢失 App Group；仍按 README 在 Electron 构建完成后由内向外签名。

### 仍待处理（非本次离线可闭环）

- WidgetKit 时间线刷新：写入快照后没有任何代码请求 WidgetKit 刷新，小组件按自身时间线更新（约每小时及日段切换）。独立命令行 helper 调用 WidgetCenter 不可靠（刷新请求按宿主 App 的 bundle 身份归属，且 helper 可能在 XPC 送达前退出），未添加此类 helper。是否需要即时刷新、采用何种原生方案，留待 Mac 真机与产品决定。
- 启动接线：快照只在用户点击 Apple Widget 卡片的同步按钮时写入；启动时或练习完成后不会自动写入。自动写入需要渲染端启动流程配合，本次未改。
- focus-mode.json 提示文件应用端不读取（当前通过 URL 传递模式）。

## 二、Mac Xcode 一次性编签 4 份扩展步骤清单（Mac 真机 Xcode 步骤）

1. 安装 Xcode 15+，选择 Command Line Tools，登录 Twinsology 开发者团队。
2. 在开发者后台注册 App Group group.com.twinsology.samatia；为 com.twinsology.samatia、com.twinsology.samatia.widget、com.twinsology.samatia.intents 启用该 App Group，并生成对应签名方式的 provisioning profile（Team ID 与证书在真机填写）。
3. 在 focus-tiger/desktop 运行 npm run pack。macOS 上会自动烘焙壁纸 helper 并由 afterPack 嵌入 Contents/MacOS/；如需分发身份预签 helper，先设 SAMATIA_WALLPAPER_SIGN_IDENTITY。确认 Samatia.app/Contents/MacOS/samatia-wallpaper-helper 存在且可执行。
4. 复制一份 Samatia.app 作为工作副本。
5. 在仓库外新建 Xcode macOS App 容器工程（如 com.twinsology.samatia.extensionbuilder，最低 macOS 13.0）。
6. 新建 Widget Extension target：SamatiaQuietWidget，bundle id com.twinsology.samatia.widget；移除模板 Swift，加入 SamatiaQuietWidget.swift；确认 NSExtensionPointIdentifier = com.apple.widgetkit-extension。
7. 新建 App Intents Extension target：SamatiaIntents，bundle id com.twinsology.samatia.intents；加入 SamatiaAppIntents.swift 与 SamatiaFocusFilterIntent.swift；若模板没有 @main 入口，加入 SamatiaIntentsExtension.swift（只能有一个 @main）；确认 NSExtensionPointIdentifier = com.apple.appintents-extension，并保持 App Intents 元数据提取开启。
8. 两个扩展：Deployment Target 13.0、Swift 5、arm64；Signing & Capabilities 选团队并加 App Group group.com.twinsology.samatia；Code Signing Entitlements 指向 SamatiaExtensions.entitlements.plist 的副本。
9. 分别 Build（分发用 Archive），在 Products 中找到两个 .appex。
10. 复制两个 .appex 到工作副本 Contents/PlugIns/，并放入 widget、intents、host 三个 embedded.provisionprofile。
11. 由内向外签名：先用 SamatiaExtensions.entitlements.plist 签两个 .appex，再用 desktop/entitlements.mac.app-group.plist 签宿主 Samatia.app（不要用扩展模板替换宿主权限）。
12. codesign --verify --deep --strict 校验，并分别查看宿主与扩展 entitlements 中的 application-groups；分发前公证并 staple，安装到 /Applications。
13. 验证：桌面编辑小组件能添加 Samatia；Shortcuts 中能看到 4 个 Samatia 操作（否则检查 Metadata.appintents）；系统设置 Focus 中能添加 Samatia Focus；按 README 第 5 节逐条打开 samatia:// 链接；在应用内同步一次小组件并设置一次壁纸，确认 helper 生效。

## 三、音频版权合规只读核查

只读列举主仓 /workspace/samatia-develop/focus-tiger/public/audio/：磁盘 17 个文件（ambient 12 首 mp3 + ATTRIBUTION.md，cues 3 个 mp3 + ATTRIBUTION.md），与 git 跟踪的 17 个文件一致，无未跟踪文件。未修改、未删除任何音频。

| 文件 | 前端引用 | 台账来源 / 许可 | CC0？ |
| --- | --- | --- | --- |
| ambient/mer-ka-ba.mp3 | AMBIENT_TRACKS（singing-bowl） | YouTube Audio Library · Jesse Gallagher | 否，未标 CC0 |
| ambient/divine-life-society-jesse-gallagher.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Jesse Gallagher | 否 |
| ambient/lord-of-the-dawn-jesse-gallagher.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Jesse Gallagher | 否 |
| ambient/maestro-tlakaelel-jesse-gallagher.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Jesse Gallagher | 否 |
| ambient/the-inner-sound-jesse-gallagher.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Jesse Gallagher | 否 |
| ambient/somnia-variation-3-reed-mathis.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Reed Mathis | 否 |
| ambient/somnia-variation-10-reed-mathis.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Reed Mathis | 否 |
| ambient/meditation-impromptu-02.mp3 | AMBIENT_TRACKS（rain） | YouTube Audio Library / incompetech · Kevin MacLeod，台账写通常需 CC BY 署名 | 否（CC BY） |
| ambient/dreamland-aakash-gandhi.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Aakash Gandhi | 否 |
| ambient/invisible-beauty-aakash-gandhi.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Aakash Gandhi | 否 |
| ambient/kiss-the-sky-aakash-gandhi.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Aakash Gandhi | 否 |
| ambient/frozen-in-love-aakash-gandhi.mp3 | AMBIENT_TRACKS | YouTube Audio Library · Aakash Gandhi | 否 |
| cues/session-start-bell.mp3 | SessionCueController | Pixabay Content License · SoundReality 410608 | 否（Pixabay 许可） |
| cues/session-interval-bell.mp3 | SessionCueController | Pixabay Content License · DRAGON-STUDIO 376885 | 否（Pixabay 许可） |
| cues/session-end-chime.mp3 | SessionCueController | Pixabay Content License · linhmitto 254774 | 否（Pixabay 许可） |

仓内另有 marketing-site/assets/audio/ 三段试听：preview-mer-ka-ba.mp3、preview-dreamland.mp3（YouTube Audio Library 曲目裁剪）、preview-meditation-impromptu.mp3（Kevin MacLeod，CC BY），来源记录在对应 issue entry，页面附署名。引导冥想的两段 m4a 位于远程 media.twinsology.com，不在 public/audio；guided-meditation-source-inventory.md 记录配乐由 PO 于 2026-11-05 书面核实 App 内播放，但未另交曲名/作者细目。

结论：

- 是否残留非 CC0 的 YouTube Audio Library 音轨：是。ambient 目录 12 首全部来自 YouTube Audio Library，台账没有任何一首标为 CC0；其中 Meditation Impromptu 02 为 Kevin MacLeod CC BY。官网 2 段试听也是这些曲目的裁剪。与 2026-12-30 审计中「彻底避开 YouTube Audio Library 非 CC0 曲目」的已拍板口径不一致，替换或取得授权需 Armstrong 决定；本次只记录，不删资源。
- 是否存在无来源说明的曲目：public/audio 下 15 个音频文件都在对应 ATTRIBUTION.md 中有来源记录；THIRD_PARTY_AUDIO_LICENSES.md 索引覆盖 ambient 与 cues。引导冥想远程配乐缺曲名/作者细目。
- 孤立或文档不一致：12 首 ambient 与 3 个 cue 均被前端引用，无孤立文件；前端引用的文件全部存在。ATTRIBUTION 中的工程 id singing-bowl、rain 是稳定标识，对应文件名 mer-ka-ba.mp3、meditation-impromptu-02.mp3，不是缺失文件。

## 四、验证

见交付回报。
