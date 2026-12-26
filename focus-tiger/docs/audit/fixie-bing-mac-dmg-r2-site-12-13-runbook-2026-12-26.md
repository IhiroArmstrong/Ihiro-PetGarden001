# Fixie-修复丙 · 排队表 #12 + #13 Mac 合并发版手册（公证 DMG + R2 + 自动更新 → 官网 twinsology.com 上线）

- **日期**：2026-12-26（UTC+8）
- **基线**：`origin/develop` `9b1f8e4e3`（开工与收尾核对：HEAD 与 origin/develop 均为 `9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`，`git status --short` 为空）
- **覆盖队列**：`#12` 构建签名公证 macOS DMG、上传 Cloudflare R2 并打通自动更新通道（`#631`）；`#13` 部署独立市场官网 `twinsology.com`（`#644`）并收尾旧 PR `#1898`
- **推荐模型与思考强度**：L2 常规发版运维用 **Composer 2.5** 或 **Grok 4.7 (Medium)**。理由：打包、公证、上传与验收命令均已静检定型，属标准单次发布流程；若遇 Apple 签名/公证报错排查再切 **Grok 4.7 (High)**。
- **只读声明**：本手册基于仓库静态阅读写成。编写过程未改仓库、未打包、未构建、未启动 Electron、未出 bundle、未 push、未开 PR、未执行任何部署或上传，也未读取任何证书、密钥或 `.p8` 内容。下文只列键名与档案名。
- **排队表原文**（`focus-tiger/docs/audit/ledgie-unified-architecture-task-queue-2026-12-26.md:56-57`）：`#12` 依赖 `#08`–`#11` 真机验收通过；`#13` 依赖 `#02`、`#07`、`#12`（R2 公开地址先就绪）。硬先后：`#12` 必须排在 `#13` 之前（同文 `:89`）。

---

## 1. 静检结论与打包/官网配置缺口汇总

**总体**：签名 → 公证 → 贴票 → 自动更新产物的脚本链在 `9b1f8e4e3` 上是完整且互相衔接的（`pack` → `notarize:prep` → `staple:prep` 自动接 `updater:prep`）。没有发现会直接让打包失败的配置错误。但有下列缺口与待拍板项，建议在 Mac 开工前先处理或确认。

### 1.1 打包 / 签名 / 公证 / 更新缺口

| # | 缺口 | 依据 | 影响 | 建议 |
|---:|---|---|---|---|
| G1 | **版本号仍是 `0.0.0`** | `focus-tiger/desktop/package.json:4`、`focus-tiger/package.json:4`；`desktop/macUpdaterArtifacts.test.js` 产物名样例为 `Samatia-0.0.0-arm64.dmg`、`Samatia-0.0.0-arm64-mac.zip` | 产物名与 `latest-mac.yml` 的 `version` 都会是 `0.0.0`；以后发修复版必须升版本，electron-updater 才会判定有更新 | **Armstrong 拍板**首包对外版本号（演练文档举例为 `1.0.0`）。若要改，须在打包前以单独小 PR 改 `desktop/package.json` 的 `version` |
| G2 | **仓库没有 R2 上传脚本，也没有记录桶名** | `t95-desktop-release-week-checklist.md` §3.2「本仓库暂未包含 R2 上传脚本；上传凭证不进 Git」 | 上传只能由持有 R2 写权限的人在 Mac 上手工做（控制台或 wrangler），桶名需 Armstrong 现场确认 | 本手册 §2.6 给出按对象名上传的核对表，不写死桶名与凭证 |
| G3 | **对客根 `/` 与内部 `/prep/` 两条路径** | 清单 §3.1：`/prep/` 只放内部试包；根 `/` 为公开发布日对客包 | 打包后的应用默认 feed 是根 `https://updates.twinsology.com/`（`desktopUpdateFeedUrl.js:10`） | `#12` 对客包上传到**根路径**，不要传到 `/prep/` |
| G4 | **`npm run pack`（对客）只产出 DMG，不产出 zip / latest-mac.yml** | `pack.js` 对客分支为 `electron-builder --mac dmg --arm64`，随后 `process.exit(0)`；仓库未配置 publish provider，electron-builder 26 不会自动写 `latest-mac.yml`（`macUpdaterArtifacts.js:12-13`） | 只跑 `pack` 就上传，会缺自动更新 zip | 必须继续跑 `notarize:prep` → `staple:prep`；`staple:prep` 贴票后自动生成 zip、zip.blockmap 与 `latest-mac.yml` |
| G5 | **一条龙 `prep:sign-notarize-staple` 用的是试包 `pack:prep`** | `runPrepSignNotarizeStaple.js` 第一步是 `pack:prep`（`FT_T95_PACK_PROBE=1`，先打 dir、跑探针再打 DMG） | 清单 §2.2 写明对客发行包用 `npm run pack`，再走同一套公证贴票 | 对客首包**分步**执行，不用一条龙 |
| G6 | **公证/贴票脚本默认取 `release/` 里第一个 `.dmg`** | `packSignatureInspect.js` `findReleaseDmg` 用 `readdirSync(...).find(...)`，注释写「Newest」但实现不按时间排序 | 若 `release/` 残留旧 DMG，可能公证到旧包 | 打包前确认 `release/` 无旧产物；或给脚本显式传入 DMG 路径（`notarizePrepDmg.js` 支持第 1 个参数） |
| G7 | **仅 arm64，不是 universal** | `desktop/package.json` `build.mac.target`：dmg 与 zip 均 `arch: ["arm64"]` | Intel Mac 无法安装 | 官网系统要求可写 Apple Silicon（12-25 方案 §2.5 要求先核实构建配置，此处已核实为仅 arm64）；是否写明由 Armstrong 定 |
| G8 | **线上更新清单当前 404** | 修复乙只读核对：`https://updates.twinsology.com/latest-mac.yml` 与 `/prep/latest-mac.yml` 均 404，主机已有 Cloudflare 响应 | 与排队表 `#12`「解决 R2 下载地址 404」一致，属待上传状态，不是配置错误 | `#12` 上传后复查 200 |
| G9 | 文档口径滞后（不影响打包） | `plan-a-live-ship-release-flags.md` 写云备份打包默认 OFF；`pack.js:56-65` 现行默认 ON（F-170 / T121），显式 `VITE_FT_PRACTICE_BACKUP_CLOUD=0` 才关 | 仅文档不一致 | 首包按现行代码默认 ON；如需离线包再显式设 0 |

配置本身正常的项：`hardenedRuntime: true`、`entitlements` 与 `entitlementsInherit` 均指向 `entitlements.mac.plist`（含 allow-jit、allow-unsigned-executable-memory、disable-library-validation、audio-input、speech-recognition）、`minimumSystemVersion: 13.0`、`appId: com.twinsology.samatia`、`productName: Samatia`、输出目录 `release`、无 `artifactName` 自定义（用 electron-builder 默认命名）。`gatekeeperAssess: false` 只是不让 electron-builder 自己跑评估，发版前仍须手工跑 `spctl`。公证不走 electron-builder 内置 notarize，而是独立的 `notarytool` 脚本。

### 1.2 官网缺口与待拍板项

| # | 缺口 / 待拍板 | 依据 | 说明 |
|---:|---|---|---|
| S1 | 仓库仍是过渡态 | `marketing-site/index.html:70` 主按钮 `Get early access` → `mailto:hello@twinsology.com?subject=Samatia%20early%20access`；`ja.html:63` 为 `早期アクセスを申し込む` | 符合 2026-12-25 Armstrong 已拍板的过渡口径（无公开 DMG 前用 early access） |
| S2 | `share.html` 下载按钮落点是首页 | `marketing-site/share.html:198` `<a class="cta-secondary" id="share-download" href="./">Download Samatia for Mac</a>` | 文案写 Download，链接却是 `./` |
| S3 | **契约测试锁住过渡态** | `responsive-contract.test.js:71-72` 与 `:86-89`：禁止页面出现 `.dmg`，并断言 `Get early access` / `早期アクセスを申し込む`；`share.test.js:78` 断言 `id="share-download" href="./"` | 一刀改字必须同步改这些测试；12-25 方案刀 4 写明「同步更新 never links straight to a DMG download 契约测试需 PO 同意」 |
| S4 | **`$99.99` 价格是否展示：待 Armstrong 拍板** | 排队表 `#13` 写「上线……`$99.99` 价格」；12-25 方案 §2.5 `:125` 写「首包阶段不放价格」 | 两处口径不一致，本手册不替 Armstrong 决定 |
| S5 | 日文页是否同步换下载按钮：待确认 | `ja.html:63` 仍是 early access | 排队表 `#13` 未单列日文页 |
| S6 | 线上官网落后于仓库 | 修复乙核对：线上 `twinsology.com` 首屏仍是旧按钮 `See the companion`，`/share.html` 返回 404 | `#13` 部署后应同时解决 share 落地页 404 |
| S7 | 部署分支要求 | `marketing-site/README.md`：Pages 项目 `twinsology-marketing` 的生产分支是 `develop`，不带 `--branch develop` 只会生成预览部署 | 部署命令必须带 `--branch develop` |
| S8 | `samatia.net` 301 开关 | README 与 `samatia-dns-cutover.txt`：`SAMATIA_CANONICAL_LIVE` 未开前 `twinsology.com` 继续服务本目录 | `#13` 不翻这个开关，不动邮件 DNS 记录 |

---

## 2. `#12` 打包、签名、公证、R2 上传与自动更新核对清单

### 2.1 前置（证书机，一次配置）

    security find-identity -v -p codesigning

通过：列表中有 `Developer ID Application:` 身份，且 `valid identities found` 不为 0。

公证档案（只在尚未建立时执行；`.p8` 不进仓库，路径与 ID 由 Armstrong 在 Mac 上填写）：

    xcrun notarytool store-credentials samatia-notary --key <AuthKey 文件路径> --key-id <KEY_ID> --issuer <ISSUER_UUID>

### 2.2 环境变量与证书键名（只列键名）

| 键名 / 档案名 | 用途 | 默认 / 要求 |
|---|---|---|
| 登录钥匙串中的 `Developer ID Application` 身份 | electron-builder 自动发现并签名 | 必须存在；叶子证书信任保持系统默认 |
| `CSC_IDENTITY_AUTO_DISCOVERY` | electron-builder 签名身份自动发现开关 | 对客 `npm run pack` 不要设为 `false`；仅 `pack:prep` 在无 Developer ID 时自动设 |
| `CSC_NAME` / `CSC_LINK` / `CSC_KEY_PASSWORD` | electron-builder 通用签名变量 | 仓库脚本未引用；本机钥匙串已有身份时无需设置 |
| 公证钥匙串档案 `samatia-notary` | `notarytool submit --keychain-profile` | 由 App Store Connect API 密钥建立 |
| `FT_NOTARY_PROFILE` | 覆盖公证档案名 | 未设时用 `samatia-notary` |
| `FT_QA_BOOT` / `VITE_FT_QA_BOOT` | QA 启动开关 | 打包时必须未设置，否则 `pack.js` 直接退出 |
| `VITE_FT_PRACTICE_BACKUP_CLOUD` | 加密云备份打包开关 | 未设时默认 `1`（开）；设 `0` 打离线包 |
| `FT_UPDATE_FEED_URL` | 覆盖更新源 | 可不设；若设，必须是 https 且主机为 `updates.twinsology.com`。对客包不要指向 `/prep/` |
| `FT_UPDATE_CHANNEL` | 更新通道 | 默认 `direct` 才启用自托管更新；`setapp` / `mas` 会关闭 |
| `FT_PREP_SKIP_PACK` / `FT_PREP_SKIP_NOTARIZE` / `FT_PREP_SKIP_STAPLE` / `FT_PREP_SKIP_PROBE` | 一条龙跳步 | 对客分步流程不用 |
| `FT_PREP_SKIP_UPDATER_ARTIFACTS` | 跳过贴票后生成更新产物 | 不要设为 `1` |
| R2 上传凭证 | 上传对象 | 不进 Git，由 Armstrong 在 Mac 上使用 |

### 2.3 对客打包命令（工作目录 `focus-tiger/desktop`）

    cd focus-tiger/desktop
    ls release 2>/dev/null
    npm run pack

`npm run pack` 内部顺序：拒绝 QA 环境 → 校验 Electron 版本钉 → 烘焙 llama 与语音 helper → 在 `focus-tiger/` 执行 `npm run build` → `build:verify-no-qa-boot` → `build:verify-cloud-gate -- --require-dist` → `build:verify-update-feed` → `build:verify-confide-release-no-generate` → `electron-builder --mac dmg --arm64`。任一校验失败即停止。

更新源静态校验（无命令行参数，只查 canonical 主机、隐私声明与源码常量，不访问 R2）：

    cd focus-tiger
    node scripts/verify-first-pack-update-feed.js

通过：输出 `verify-first-pack-update-feed: OK (updates.twinsology.com)`。

### 2.4 公证与贴票（工作目录 `focus-tiger/desktop`）

    cd focus-tiger/desktop
    npm run notarize:prep
    npm run staple:prep

- 公证通过：输出含 `status: Accepted`，脚本打印 `notarize prep: accepted id=…`。若为 `Invalid`，用 `xcrun notarytool log <submission-id> --keychain-profile samatia-notary` 查看原因，停止上传。
- 贴票通过：DMG 与 `.app` 各打印 `staple prep: ok <path>`。
- `staple:prep` 随后写 `release/t95-sign-note.json`，并自动执行 `updater:prep`，从已贴票的 `.app` 生成 zip（`--prepackaged`，不重新签名）。通过：终端 `updater artifacts: ok zip=… latest-mac.yml`。若提示 `.app` 未贴票的 warning，停止。
- 如需单独重建更新产物：`npm run updater:prep`。

### 2.5 签名 / 贴票 / Gatekeeper 判据（工作目录 `focus-tiger/desktop`）

    cd focus-tiger/desktop
    codesign --verify --deep --strict "release/mac-arm64/Samatia.app"
    codesign -dv --verbose=4 "release/mac-arm64/Samatia.app"
    xcrun stapler validate "release/mac-arm64/Samatia.app"
    xcrun stapler validate "release/Samatia-<version>-arm64.dmg"
    spctl --assess --type execute -vv "release/mac-arm64/Samatia.app"
    spctl -a -vv -t install "release/Samatia-<version>-arm64.dmg"
    cat release/t95-sign-note.json

| 命令 | 通过标准 |
|---|---|
| `codesign --verify --deep --strict` | 退出码 0，无报错 |
| `codesign -dv --verbose=4` | 含 `Authority=Developer ID Application:`；`flags=` 括号内含 `runtime`（Hardened Runtime）；不是 `Signature=adhoc` |
| `xcrun stapler validate`（`.app` 与 DMG） | 退出码 0，且输出 `The validate action worked!` |
| `spctl --assess --type execute -vv`（`.app`） | `accepted`，`source=Notarized Developer ID` |
| `spctl -a -vv -t install`（DMG） | `accepted`，`source=Notarized Developer ID` |
| `release/t95-sign-note.json` | `developerIdSigned`、`hardenedRuntimeVerified`、`notarized` 均为 `true`，`adHocSigned` 为 `false` |

任一失败 → 不得上传 R2。

### 2.6 R2 上传对象清单（对客根路径 `https://updates.twinsology.com/`）

产物名按 electron-builder 默认命名，`<version>` 取 `desktop/package.json` 的 `version`（当前 `0.0.0`，见 G1）。上传前以 `ls -la release` 实际文件名为准。

| 本地文件（`focus-tiger/desktop/release/`） | R2 对象（根路径） | 用途 |
|---|---|---|
| `Samatia-<version>-arm64.dmg` | `Samatia-<version>-arm64.dmg` | 首次安装下载，官网下载按钮指向它 |
| `Samatia-<version>-arm64-mac.zip` | `Samatia-<version>-arm64-mac.zip` | 自动更新包（macOS 上 electron-updater 只从 zip 安装） |
| `Samatia-<version>-arm64-mac.zip.blockmap` | 同名 | 差量下载 |
| `latest-mac.yml` | `latest-mac.yml` | 更新清单，`files` 必须含 `.zip` |

`release/t95-sign-note.json` 与探针报告不上传。DMG 自身若生成 `.dmg.blockmap`，自动更新不依赖它，可不上传。

上传前在本地记录 DMG 校验值，供收口验收比对：

    cd focus-tiger/desktop/release
    shasum -a 256 Samatia-<version>-arm64.dmg
    ls -l
    cat latest-mac.yml

### 2.7 更新源上传后校验

    curl -sfI https://updates.twinsology.com/latest-mac.yml
    curl -sf https://updates.twinsology.com/latest-mac.yml
    curl -sfI https://updates.twinsology.com/Samatia-<version>-arm64-mac.zip
    curl -sfI https://updates.twinsology.com/Samatia-<version>-arm64.dmg

通过：`latest-mac.yml` 返回 200；yml 的 `version` 等于本次版本，`files` 含 `.zip`，`path`/`url` 指向的 zip 返回 200 且 `Content-Length` 与本地一致；DMG 返回 200。

自动更新真机链路（干净 arm64 Mac）：首包本身没有更低的公开版本可升级，所以「旧版 → 新版」只能在以后发修复版时验证，或用内部 `/prep/` 演练（`t95-prep-update-e2e-rehearsal.md`）。`#12` 本次至少确认：安装后的首包启动、Idle 约 3 秒后检查更新不报错、没有错误地把同版本提示为可更新。未跑通 V_low → V_high 前，不写「自动更新已就绪」。

---

## 3. `#13` 独立官网 `twinsology.com` 上线前改字清单与部署步骤

前提：`#12` 的 R2 DMG 地址已返回 200。改字是一次代码改动，须另开分支、走 PR 合入 `develop` 后再部署；本手册不改仓库。

### 3.1 一刀改字范围

| 文件 | 现状 | 改法 |
|---|---|---|
| `marketing-site/index.html:70` | `Get early access` → mailto | 主按钮改为 `Download for Mac`，`href` 指向 R2 DMG 公开地址；绑定 `samatiaTrack('download_click')`（`analytics.js` 白名单已有该事件，目前无页面调用） |
| `marketing-site/index.html` 下载按钮附近 | 无安装承接 | 加 3 步安装卡（12-25 方案 §2.6 建议稿）：1. `Open the downloaded file and drag Samatia into Applications.` 2. `Open Samatia from Applications.` 3. `Choose how you'd like to be here today.` 可附系统要求（仅 Apple Silicon，macOS 13 或更高）与实测 DMG 体积 |
| `marketing-site/share.html:198` | `Download Samatia for Mac` → `./` | 改为指向同一 R2 DMG 地址，或保持回首页但确保首页已有下载按钮；二选一由改字刀按 Armstrong 意见定 |
| `marketing-site/ja.html:63` | `早期アクセスを申し込む` | 是否同步改为日文下载按钮：**待确认** |
| `marketing-site/index.html` 定价区 | 无价格 | 是否展示 `$99.99` Sanctuary：**Armstrong 上线前拍板**（排队表 `#13` 要求展示；12-25 方案写首包阶段不放价格） |
| `marketing-site/responsive-contract.test.js:71-72, 86-89` | 禁止 `.dmg`，锁定 early access 文案 | 同步更新断言（需 PO 同意放开 DMG 直链） |
| `marketing-site/share.test.js:78` | 断言 `href="./"` | 若改 share 按钮落点，同步更新 |
| `marketing-site/ja-hero-trust-badges.test.js:50` | 锁定日文 early access | 若改日文页，同步更新 |

改字后本地契约测试：

    node --test marketing-site/slice0-contract.test.js marketing-site/responsive-contract.test.js marketing-site/share.test.js marketing-site/ja-hero-trust-badges.test.js marketing-site/analytics-contract.test.js marketing-site/www-redirect.test.js

### 3.2 部署方式（Cloudflare Pages，项目 `twinsology-marketing`）

    cd marketing-site
    git branch --show-current
    git rev-parse HEAD
    npx wrangler pages deploy . --project-name twinsology-marketing --branch develop --commit-dirty=true

部署前确认当前分支是已合入改字刀的 `develop`。不要设置 `SAMATIA_CANONICAL_LIVE`，不要改 twinsology.com 的 MX / SPF / DKIM / DMARC 记录。

部署后：

    curl -sI https://www.twinsology.com/
    curl -s https://twinsology.com/ | grep -nE 'Download for Mac|early access'
    curl -sI https://twinsology.com/share.html

通过：`www` 返回 301 到 `https://twinsology.com/`；首页出现 `Download for Mac` 且不再是 early access；`share.html` 返回 200。

---

## 4. Mac 端到端顺序执行步骤

顺序：前置确认 → `#12` 打包公证 → `#12` 上传与更新源校验 → `#13` 改字与部署 → 全链路收口。共 16 步。

1. 确认 `#08`–`#11` 已通过，`#07` 生产 Worker 已部署。记录本次基线：

    git fetch origin develop
    git rev-parse origin/develop
    git status --short

2. 确认 Armstrong 已定首包版本号（G1）。若需改版本，先以小 PR 合入 `develop`。
3. 确认证书与公证档案（§2.1）。
4. 确认 `focus-tiger/desktop/release/` 没有旧 DMG / zip（G6）。
5. 对客打包：

    cd focus-tiger/desktop
    npm run pack
    ls -la release

6. 公证：

    npm run notarize:prep

7. 贴票并生成自动更新产物：

    npm run staple:prep
    ls -la release

8. 签名与 Gatekeeper 核对（§2.5 全部命令）。任一失败即停。
9. 真界面探针（可选但建议）：

    node scripts/probePackagedLlamaGui.js

   通过：`guiProcessLoaded=true`。
10. 记录 DMG 的 SHA-256 与文件大小（§2.6）。
11. 上传 §2.6 四个对象到 R2 根路径（由持有 R2 写权限的 Armstrong 执行）。
12. 更新源与 DMG 下载校验（§2.7）。
13. 干净 arm64 Mac 下载 DMG，拖入 Applications，首次打开无 Gatekeeper 阻断，进入产品首页。
14. `#13` 一刀改字（§3.1），PR 合入 `develop` 后部署（§3.2），并做部署后检查。旧 PR `#1898` 的关闭由 Armstrong 决定后另行处理。
15. 全链路收口验收（工作目录 `focus-tiger`；脚本只读，不写生产数据，不创建结账会话；参数为 `--worker-url`、`--site-url`、`--dmg-url`，没有 `--share-url`，share 页由 `--site-url` 自动拼 `/share.html`）：

    cd focus-tiger
    node scripts/verify-first-pack-launch-readiness.mjs \
      --worker-url https://focus-tiger-cloud.ihiro.workers.dev \
      --site-url https://twinsology.com \
      --dmg-url https://updates.twinsology.com/Samatia-<version>-arm64.dmg \
      --expected-sha256 <第 10 步记录的 64 位 hex>

    通过：四项 `sanctuary-pricing-and-payment`（#11）、`encrypted-backup-round-trip`（#11）、`dmg-download-availability`（#12）、`site-share-cors-and-deeplink`（#13）均非 FAIL，末行 `RESULT: PASS`。
16. 人工看一眼官网：下载按钮、3 步安装卡、share 落地页「Open in Samatia」深链唤起 App、跨站预览。给出明确结论：有无 bug、体验问题、排版问题，以及是否可接受。结论不等于账本已验，不标已验。

---

## 5. 异常止损与回滚提示

1. **公证 `Invalid` 或签名不是 Developer ID**：停止，不上传。用 `notarytool log` 查原因；不要对 `.app` 做 ad-hoc 重签（会使 Electron Framework 团队 ID 不匹配，GUI 无法启动）。
2. **上传后发现错包或 sha 不一致**：先把官网下载按钮保持或退回过渡态，再用正确的已公证产物覆盖同名 R2 对象，并重新上传 `latest-mac.yml`；覆盖后重跑 §2.7 与第 15 步。
3. **官网部署出错**：在 Cloudflare Pages 项目 `twinsology-marketing` 的部署列表回滚到上一份生产部署；不要用预览部署代替生产。
4. **同一失败连续出现两次**：停止重试，记录命令、退出码与关键输出，交回 Grokie / Armstrong 判断，不在 Mac 上边试边改。

