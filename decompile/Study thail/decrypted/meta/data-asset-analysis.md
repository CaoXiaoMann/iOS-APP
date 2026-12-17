# 数据资产 / 词库 / 加密数据 专项分析 — StudyThai.ai 1.0.16

结论先行：

| 问题 | 结论 |
|---|---|
| App 包内是否存在离线词库（词表/词典数据库/json/csv/sqlite/db）？ | **不存在**。全包 249 个文件中没有任何 `.json`（除 Expo 配置）、`.js`（除 Hermes 字节码）、`.db/.sqlite/.csv/.tsv/.pack/.bin` 数据文件。 |
| 是否存在加密数据 / 加密载荷？ | **不存在**。主二进制与 3 个内嵌 Framework 的 `LC_ENCRYPTION_INFO_64.cryptid = 0`（仅 App Store FairPlay 占位，同一趟解密残留），`main.jsbundle` 是明文 Hermes 字节码 v96，可直接反编译。 |
| 是否有 OTA 热更新包下载到本地的数据？ | 仅**资源型** manifest（82 个 png/webp/ttf/mp3，无 JS/数据资产），JS bundle 内嵌在 `main.jsbundle`。 |
| 词典/单词数据从哪来？ | 全部走服务端 `https://studythai.ai` 的 `/api/dictionary/*`、`/api/word-lists/*`、`/api/study/*`（98 条端点见 `api-endpoints.txt`）。App 是纯表现层，词库在云上。 |
| 唯一的「数据文件」有哪些？ | `EXConstants.bundle/app.config`（Expo 配置 JSON）、`EXUpdates.bundle/app.manifest`（EAS 资源清单 JSON）、`EXUpdates.bundle/fingerprint`（40 字节 runtime 指纹）、35 个 `.plist`。 |

---

## 1. 全量文件盘点（详见 `inventory.csv` / `inventory.md`）

App 解包体积 **70,987,522 字节（67.7 MiB）**，共 **249** 个文件：

| 类别 | 文件数 | 字节 | 占比 | 说明 |
|---|---:|---:|---:|---|
| native_binary | 16 | 36.7 MB | 54.2% | `StudyThai` 主二进制 18.9 MiB + React 11.8 MiB + hermesvm 4.7 MiB + RNDeps 1.2 MiB + 各 Framework plist |
| hermes_bytecode | 1 | 21.1 MB | 31.1% | `main.jsbundle`（Hermes v96，A 路已反编译出 83 MB JS） |
| font | 36 | 6.0 MB | 8.5% | 13 个泰文字族（Kanit/Mitr/Niramit/NotoSansThai/Pridi/Prompt/Sarabun/GentiumPlus…）+ InterTight 子集 + GoogleSignIn Roboto |
| asset_catalog | 2 | 1.8 MB | 2.5% | `Assets.car` 1.59 MiB（BOMStore，LZFSE 压缩）、`RevenueCat_RevenueCatUI.bundle/Assets.car` 267 KiB |
| image | 47 | 1.7 MB | 2.4% | app 图 3、tab 图标 15、node_modules 依赖图 23、Google logo 3、RevenueCat 背景 1、AppIcon 2 |
| localization | 84 | 105 KB | 0.2% | GoogleSignIn 40 语言 `.strings` + RevenueCatUI 43 语言 `Localizable.strings` |
| expo_metadata | 3 | 29 KB | 0.04% | `app.config`、`app.manifest`、`fingerprint` |
| plist | 28 | 26 KB | — | 全部为 Apple 二进制 plist，已转 XML |
| privacy_manifest | 22 | 17 KB | — | `PrivacyInfo.xcprivacy` |
| audio | 4 | 25 KB | — | `silence-600/800/1500/3000.mp3` —— **纯静音占位**，无语音/听力内容，课程音频全部流式拉取 |
| metal_shader | 2 | 7 KB | — | RNSVGFilters metallib |
| ui_nib | 2 | 3 KB | — | SplashScreen nib（启动图无文字，只有背景色/图） |
| signature | 1 | 107 KB | — | `_CodeSignature/CodeResources` |
| other | 1 | 8 B | — | `PkgInfo` (`APPL???`) |

`assets/` 目录 80 个文件：4 个静音 mp3、35 个 ttf（含 `fonts/subset/`）、3 个图片、15 个 tab 图标、23 个来自 `assets/__node_modules/.pnpm/...`（@react-navigation/drawer、@react-navigation/elements、expo-router）的 UI 图标。**没有任何 JSON/词表随 assets 打包。**

## 2. main.jsbundle 是否内嵌词库数据

只做轻量探查（未重复 A 路反编译），在 22,088,219 字节的 Hermes 字节码上：

- 头部 `c6 1f bc 03 c1 03 19 1f` → Hermes magic + **version 96 (0x60)**，未加密字节码。
- `sqlite`/`INSERT INTO`/`CREATE TABLE`/`openDatabase`：**0 命中**（反编译产物里 `SQLite` 4 次命中全部是 `RNC_AsyncSQLiteDBStorage` 模块名，即 @react-native-async-storage 的内部实现名，不含业务数据）。
- `lexicon` 0 命中；`cefr` 1 次（结算页/等级文案）；`wordlist`/`wordList` 各 4 次、`vocab` 28/89 次，均为字段名与 UI 文案。
- 泰文文本：UTF-8 视角 0 命中；正确对齐后是 **UTF-16LE**，共 279 段合法泰文串，内容为 **i18n 文案**（如 `แต่ได้รับ`、`คุณสามารถยกเลิกได้ตลอดเวลาก่อนวันดังกล่าว`、`สวัสดี ภาษาไทย เสียง`、`ขอบคุณ think you`）——即多语言 UI 词条（泰/中/英/日/韩/俄/阿/印地/高棉/缅甸/孟加拉等），**不是词条-释义词典**。A 路 `decompiled.js` 交叉验证一致：泰文字符 12,625 个、≥3 字连续串 1,513 段，最长串均为 RevenueCat 订阅/税务条款译文。
- 长 base64 样字符串 ≥500 字符共 51 段，合计 55 KB —— 均为压缩过的 JS 常量/内联 SVG/base64 图标，无 gzip 词库块。
- 服务端地址：`https://studythai.ai`（baseUrl/apiUrl/webUrl）、`studythai.localhost`、`studythai.com.cn`、`*.studythai.ai`（phone/media/dev/apple/wechat 子域）；另有 posthog、RevenueCat、Stripe、阿里云验证码等第三方。
- `/api/` 端点 98 条（`api-endpoints.txt`）：词典/词库相关 `/api/dictionary/{lookup-v2,batch,save,usage,suggest,word-lists,analysis-stream,reverse-lookup,translate-text-xs,translate-explain}`、`/api/word-lists/{search,public}`、`/api/study/{word-lists,current-word-list-detail,session/v3,learned,due-count,daily-usage,suspended-words}`、`/api/cap/{snap,entries,enrich,usage,collect}`、`/api/course/v3/*`、`/api/ai/conversation/chat`、`/api/tts/invalidation`、`/api/thai/transcribe`、`/api/iap/apple/*`、`/api/subscription(s)/sync/impact`、`/api/referral/*` 等。
- 其它明文 `.js`/`.json`：**无**。`find` 全集仅命中 `EXConstants.bundle/app.config` 与 `EXUpdates.bundle/app.manifest`（纯 JSON 文本）+ 35 个 plist。没有 `.map`、没有 sourcemap、没有额外 bundle。

→ **判定：无离线词库、无内嵌词表数据、无加密数据；词库/释义/例句/发音音频均由 auth API 在线提供，App 侧只做 AsyncStorage + SecureStore 缓存。**

## 3. Expo 更新与配置（`metadata/app.manifest.json` / `app.config.json`）

- `app.config`：name `StudyThai`，slug `studythai`，version `1.0.16`，scheme `studythai`，sdkVersion `55.0.0`，platforms ios/android/web；`extra.baseUrl = extra.apiUrl = extra.webUrl = https://studythai.ai`，`releaseChannel: production`，`appRegion: global`，`useIAP: true`，EAS projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`，两个 Google OAuth client id（Google 侧公开值），`ios.appleTeamId C3NL524YS6`。
- 自定义 config plugin（说明构建期有签名/隐私改造）：`withRequestSigningSecrets`、`withStoreKitConfig`、`withIosSigningConfig`、`withAndroidSigningConfig`、`withUiSceneLifecycle`、`withXcodeEnvLocal`、`withRevenueCatXcode27Fix`、`withGradleOptimizations`、`withIosMinimumDeploymentTarget`。
- `app.manifest`：EAS 内嵌更新清单 `id d29d398c-5389-4130-9867-67c4908f3a27`，commitTime 2026-11-15T16:38:54Z，**82 个 asset 条目**（png 42 / ttf 35 / mp3 4 / webp 1），**无 launchAsset**（JS 走内嵌 `main.jsbundle`，因此不存在"下载新 JS 到本地"的二次逆向面）。每条含 `packagerHash`、`nsBundleDir`，可用于资源去重校验。
- `fingerprint`：`f2a5722aa10c515568abdda08a48bbc9b5862091`；`Expo.plist`: `EXUpdatesURL = https://studythai.ai/api/updates/manifest`，`EXUpdatesCheckOnLaunch = ALWAYS`，`EXUpdatesRuntimeVersion = file:fingerprint`。
- 附注（敏感常量，B 路可归档）：`Info.plist` 含自定义键 `StudyThaiSignatureSecretIOSV1`（64 hex，`452e039d…4e1b`）—— 与 `withRequestSigningSecrets` 配套的请求签名密钥，硬编码在包内，属可伪造签名的设计弱点。

## 4. 无法拆解 / 已知限制

- `Assets.car`（1.6 MB）为 BOMStore 归档（头 `BOMStore`，块表 LZFSE 压缩），容器内**无 Apple `assetutil`**、也无可在 aarch64 musl 运行的开源 CAR 解析器，故未逐张拆解；文件中仅能以明文搜到 `AppIcon`、`SplashScreen` 两个名字，其余名字表已压缩。已按原样完整保留在 `resources/Assets.car`，可在 macOS 上用 `xcrun assetutil --info` 处理。RevenueCatUI 的 `Assets.car`（267 KiB）同理。
- `SplashScreen.storyboardc` 的 2 个 nib 为编译格式（3 KB），仅含启动图/背景色引用，无逻辑。
- `GoogleSignIn.bundle` / `RevenueCat_RevenueCatUI.bundle` 的 `.strings` 已保留原文（UTF-16 `.strings`），未做转码。
