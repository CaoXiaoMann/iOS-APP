# B 路报告：StudyThai.ai iOS 1.0.16 原生二进制 / Expo 配置 / 存储与网络面

生成时间：2026-12-17 · 分析者：B 路（原生层与元数据）
输入：`/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/`（未修改原 IPA）
所有中间产物在 `/var/minis/workspace/StudyThai/decomp/B/`：

| 路径 | 内容 |
|---|---|
| `plists/_index.json` | 59 个 plist/xcprivacy 的解析索引（原格式/大小/键） |
| `plists/*.xml` | 全部 plist 转 XML 可读版（同名 `.json` 为等价 JSON） |
| `strings/main_strings.txt` | 主二进制 `strings -a -n4`（103,007 行） |
| `strings/main_strings_utf16le.txt` | 主二进制 UTF-16LE 串（86 行，几乎全为中文错误文案） |
| `strings/api_paths_from_bundle.txt` / `api_endpoints_clean.txt` | 从 main.jsbundle 原始字节扫出的 `/api/...` 路径与 URL |
| `strings/jsbundle_utf16_cjk_all.txt` | jsbundle 中所有 CJK UTF-16LE 串区段（266,624 条，给 A 路交叉校验） |
| `strings/storage_and_cache_mentions.txt` | jsbundle 中 storage/keychain/cache 关键词窗口 |
| `jsbundle_strings_hits.txt` | **主交付物之一**：按关键词的偏移+解码窗口命中（966 行） |
| `jsbundle_strings_runs.txt` | 更粗的“字符串区段合并”命中（含超长词典块，留档） |
| `ota/` | OTA manifest 抓取记录（`body_0.bin`/`body_1.bin`/`h_0.txt`/`h_1.txt`/`headers_noauth.txt`/`manifest_body.bin`） |
| `strings/objc_custom_classes.txt` | 自定义 Swift/ObjC 类的 ObjC 方法与属性导出（Mach-O 解析） |
| `strings/swift5_reflstr.txt` | `__swift5_reflstr` 全量 Swift 反射串（7,295 条） |
| `strings/jsbundle_native_module_refs.txt` | JS 侧引用原生模块（StudyThaiSignature/NativeAudio/CapML…）的上下文 |
| `strings/jsbundle_study_field_names.txt` | SRS 业务字段名（dueCount/progressMap/masteryLevel…）上下文 |
| `strings/i18n_keys_study.txt` | `study:/dashboard:/training:/course:` 等 i18n key 全清单 |
| `parse_plists.py`, `hits_by_keyword.py`, `scan_jsbundle_strings.py`, `macho_objc_dump.py` | 可复现脚本 |

---

## 1. Plist / Expo 配置层

### 1.1 应用身份
- `CFBundleIdentifier` **ai.studythai.mobile**；`CFBundleShortVersionString` 1.0.16；`CFBundleVersion` **258**
- `MinimumOSVersion` **15.1**；`DTSDKName iphoneos27.2` / `DTXcode 2720` / `DTXcodeBuild 27B52` / `BuildMachineOSBuild 26B5101f`
- `UIDeviceFamily` [1,2]（iPhone+iPad，`supportsTablet`），`UIRequiresFullScreen=false`
- `RCTNewArchEnabled` **true**（RN 新架构 / Fabric），`RCTRootViewBackgroundColor 4294375412`（= 0xFFF6F7F4，与 app.config `backgroundColor #F6F7F4` 一致）
- `UIApplicationSceneManifest` → `UISceneDelegateClassName = StudyThai.SceneDelegate`（自定义插件 `withUiSceneLifecycle`）
- `NSUserActivityTypes` = `ai.studythai.mobile.expo.index_route`（expo-router typedRoutes）
- `UIBackgroundModes` = **audio**（后台播放，对应 expo-audio `enableBackgroundPlayback`）
- 仅竖屏（iPhone）；iPad 四向

### 1.2 URL Schemes（`CFBundleURLTypes`）
1. `studythai`（app.config `scheme`）
2. `ai.studythai.mobile`
3. `com.googleusercontent.apps.789476923490-oc2jjolbjd4imlma6g138r7fdbenrvdu`（Google Sign-In 反向 client id）
4. `exp+studythai`（Expo dev-client / expo-linking）

**`LSApplicationQueriesSchemes` 不存在**（未声明任何 canOpenURL 白名单）。

### 1.3 ATS
```xml
NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true }
```
→ 强制 HTTPS（除本地网络），无例外域。

### 1.4 权限 / 隐私文案（Info.plist）
| Key | 文案 |
|---|---|
| NSCameraUsageDescription | StudyThai 需要访问相机，以便在 AI 对话中拍摄图片 |
| NSPhotoLibraryUsageDescription | StudyThai 需要读取你相册的照片用于 Cap Snap 识图 |
| NSPhotoLibraryAddUsageDescription | StudyThai 需要保存照片到你的相册 |
| NSMicrophoneUsageDescription | StudyThai needs microphone access to practice Thai pronunciation. |
| NSFaceIDUsageDescription | Allow StudyThai to access your Face ID biometric data. |
| ITSAppUsesNonExemptEncryption | false |

`PrivacyInfo.xcprivacy`（App 级）：`NSPrivacyTracking=false`，`NSPrivacyCollectedDataTypes = []`（空声明），
Required-Reason API：FileTimestamp(C617.1/0A2A.1/3B52.1)、UserDefaults(CA92.1/C56D.1)、SystemBootTime(35F9.1)、DiskSpace(E174.1/85F4.1)。未见 `NSPrivacyTrackingDomains`。

### 1.5 ⚠️ 自定义签名密钥（原生层泄露，价值高）
`Info.plist` 内含（由自定义 config plugin `./plugins/withRequestSigningSecrets` 注入）：
```
StudyThaiSignatureSecretIOSV1 = 452e039de1eff05bc6252ed42d21df02fb40f9f709846a31c704b11d420b4e1b
```
与二进制中的原生模块 `StudyThaiSignatureModule`（Swift Pod `StudyThaiSignature`）对应，配合服务端
`/api/signature/bootstrap` 端点使用 → **客户端请求签名（HMAC）+ 服务端发 keyIdentifier/nonce/timestamp**。
符号：`canonicalRequestForRequest:`、`signature`、`signatureAlgorithm`、`signatureVerificationEnabled`、
`SignatureParameters/SignatureData/SignatureInfo/...`、`needsSignatureVerification`、`x-fromBounciness…`。
同时看到 `signature_sign_skipped_nonstring_body`（跳过非字符串 body 签名）。

### 1.6 Expo 更新配置（`Expo.plist`）
| Key | 值 |
|---|---|
| EXUpdatesURL | `https://studythai.ai/api/updates/manifest` |
| EXUpdatesEnabled | true |
| EXUpdatesCheckOnLaunch | ALWAYS |
| EXUpdatesLaunchWaitMs | 0 |
| EXUpdatesRuntimeVersion | `file:fingerprint` |
| EXUpdatesRequestHeaders | `{ "expo-channel-name": "production" }` |

`EXUpdates.bundle/fingerprint` = **f2a5722aa10c515568abdda08a48bbc9b5862091**
`EXUpdates.bundle/app.manifest`（26KB，内嵌 manifest）= `{id: d29d398c-5389-4130-9867-67c4908f3a27, commitTime: 1794760734477, assets:[82]}`；
82 个资源为 **png/ttf/mp3/webp**（无 JS 条目 → bundle 内嵌于 `main.jsbundle`，不走 OTA 资源表）。
其中暴露出 pnpm 依赖版本：
- `@react-navigation/drawer@7.9.4`、`@react-navigation/elements@2.9.36`、`@react-navigation/native@7.3.14`
- `expo-router@55.0.17`、`@expo/log-box@55.0.13`、`expo-modules-core@55.0.26`
- `react-native@0.83.10`、`react-native-worklets@0.7.4`、`@babel/core@7.28.5`
- 音频资源仅 4 个静音文件：`assets/audio/silence-600|800|1500|3000.mp3`（保持后台音频会话的“静音保活”技巧）

### 1.7 `EXConstants.bundle/app.config`（内嵌完整 app.json，最有价值元数据）
- name StudyThai / slug studythai / version 1.0.16 / scheme **studythai** / sdkVersion **55.0.0**
- owner `sanvibyfish`；eas.projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`；`releaseChannel production`
- extra：`baseUrl/apiUrl/webUrl = https://studythai.ai`，`useIAP=true`，`appRegion=global`，`capUseCustomGallery=false`
- Google OAuth：webClientId `789476923490-odun1ie12hr3q423lsagcovb5i4canll.apps.googleusercontent.com`，
  iosClientId `789476923490-oc2jjolbjd4imlma6g138r7fdbenrvdu.apps.googleusercontent.com`
- appleTeamId `C3NL524YS6`，`usesAppleSignIn=true`
- plugins（全量）：expo-apple-authentication、expo-dev-client(launcher)、expo-updates、expo-build-properties(minSdk 26 / deploymentTarget 15.1)、
  私有 `./plugins/withAndroidSigningConfig` `withIosSigningConfig` `withIosMinimumDeploymentTarget` `withRevenueCatXcode27Fix`
  `withXcodeEnvLocal` `withUiSceneLifecycle` **`withRequestSigningSecrets`** `withGradleOptimizations` `withStoreKitConfig` `withAutolinkingExclude`、
  expo-router、expo-secure-store、expo-media-library、expo-image-picker、expo-document-picker、expo-font、expo-image、expo-web-browser、
  expo-audio(mic + background playback)、expo-splash-screen、@react-native-google-signin/google-signin、**expo-iap**
- `withAutolinkingExclude`：iOS 与 Android 均**排除** `@thai-learn/native-wechat`、`@jayming/expo-alipay`、**`expo-iap`**（说明 IAP 走 RevenueCat，且微信/支付宝原生仅中国版启用）
- android 权限：RECORD_AUDIO、MODIFY_AUDIO_SETTINGS、READ/WRITE_EXTERNAL_STORAGE、READ_MEDIA_VISUAL_USER_SELECTED、FOREGROUND_SERVICE(_MEDIA_PLAYBACK)；屏蔽 SYSTEM_ALERT_WINDOW、READ_MEDIA_VIDEO/IMAGES

---

## 2. 主二进制 `StudyThai`（19.8MB Mach-O，arm64，TEXT 段未加密 cryptid=0）

### 2.1 构建信息 / 路径泄露
- `@(#)PROGRAM:StudyThai PROJECT:StudyThai-1`；`PodsDummy_Pods_StudyThai`
- 调试信息路径泄露：CI = `.../actions-runner/_work/thai-learn-web/thai-learn-web/node_modules/.pnpm/...`，开发者本机 `/Users/sanvi/...`
  → 仓库名 **thai-learn-web**（App 与 Web 同 monorepo，pnpm，路径 `/assets/...` 也为 Next.js/web 共用）
- 二进制链接 `libsqlite3.dylib`、`CryptoKit`、`CommonCrypto(_CC_SHA256/_CC_SHA512)`、`SecRandomCopyBytes`、`Vision`、`AVFoundation`

### 2.2 自定义原生模块（非 Expo/RN 官方，最重要）
| Pod / 模块 | 类 | 说明 |
|---|---|---|
| `StudyThaiSignature` | `StudyThaiSignatureModule` (`_TtC18StudyThaiSignature24StudyThaiSignatureModule`) | 请求签名：canonicalRequest、nonce、timestamp、keyIdentifier、HMAC/SHA256；读 `StudyThaiSignatureSecretIOSV1` |
| `NativeAudio` | `_TtC11NativeAudio17NativeAudioModule` + `PlayerDelegate` | 独立音频会话管理；日志：`[NativeAudio] configureSession: .playback + .duckOthers (no activation)`、`.ambient`、`deactivateSession (explicit unduck)`、`playback finished (flag=%d), deactivating session to unduck`、`decode error, deactivating session`；bundle id `ai.studythai.NativeAudio` |
| `NativeRecorder` | `_TtC14NativeRecorder20NativeRecorderModule`、`WaveformMeterHub`、`WaveformView` | 录音 + 波形表（发音打分）；`ai.studythai.NativeRecorder.pcm` |
| `CapML` | `_TtC5CapML11CapMLModule`、`CapCameraView`、`CapFocusConvergenceWaiter`、`CapPhotoCaptureDelegate` | Cap Snap 拍照识词（Vision 框架；日志 `[CapML] preview sampling failed, fell back to full decode`、`[CapML] cannot reset continuous focus`）；配合 JS `[cap-camera] /api/cap/snap response must be an object with an elements array` |
| App 自身 Swift | `StudyThai.AppDelegate` / `StudyThai.ReactNativeDelegate` / `StudyThai.SceneDelegate` | Expo AppDelegate 子类化 |

### 2.3 存在的 RN / Expo 原生模块（完整清单，来自二进制类名）
Expo：ExpoModulesCore、ExpoAppDelegate、ExpoReactNativeFactory、ExpoUpdates(UpdatesModule/ExpoUpdatesReactDelegateHandler/SignatureValidationResult)、
EXConstants(ConstantsModule)、EASClient(EASClientID)、EXApplication、ExpoAudio/AudioRecorder、ExpoAsset、ExpoClipboard、ExpoCrypto(AesCryptoModule)、
ExpoDevice、ExpoDocumentPicker、ExpoDomWebView、ExpoFileSystem(FileSystemLegacyModule+FileSystemModule)、ExpoFont、ExpoGlassEffect、ExpoHaptics、
ExpoImage、ExpoImageManipulator、ExpoImagePicker、ExpoKeepAwake、ExpoLinearGradient、ExpoLinking/ExpoRouter/ExpoHead/ExpoLinkingRegistry、
ExpoLocalization、ExpoMediaLibrary(MediaLibraryModule/Next)、ExpoNetwork、ExpoSecureStore、ExpoSplashScreen、ExpoSymbols、ExpoSystemUI、
ExpoWebBrowser、ExpoSwiftUI、ExpoFetch、ExpoAdapterGoogleSignIn、ExpoAppleAuthentication、LinkPreview(RouterToolbarModule)、
GoogleSignIn、GTMAppAuth/GAC、Firebase AppCheck（recaptcha enterprise、firebaseappcheck.googleapis.com）
RN 生态：RNCAsyncStorage（含 TurboModule spec `NativeAsyncStorageModuleSpecJSI`）、expo-secure-store(KeychainWrapper/KeychainStore)、
React Native Screens、GestureHandler、Reanimated、Worklets、RNSVG(SVG/Filters)、react-native-webview、AsyncStorageAccessFramework、
RevenueCat + RevenueCatUI（Paywalls）、PurchasesHybridCommon、SDWebImage、ReachabilitySwift、lottie?
**不存在**：WatermelonDB / Realm / expo-sqlite / op-sqlite / MMKV / CoreData（字符串 0 命中）→ **本地无 SQL 数据库，学习数据走 AsyncStorage + 云端同步**。

### 2.4 二进制中有价值的字符串
- 通知/跟踪 SDK setter（RevenueCat 归因桥）：`setOnesignalID:` `setAdjustID:` `setAmplitudeDeviceID:` `setAppsFlyerConversionData:` `setFirebaseAppInstanceID:` `setMixpanelDistinctID:` `setPostHogUserID:` `setOnesignalUserID:`（仅 setter 存在，代表 SDK 可选，未集成实体）
- 域名：只有第三方（revenuecat.com / rev.cat / api-production.8-lives-cat.io / accounts.google.com / firebaseappcheck / itunes.apple.com / classic-assets.eascdn.net）。**studythai.ai 不在主二进制里，全部在 JS bundle**。
- App Store 评分/订阅管理链接：`https://apps.apple.com/account/subscriptions`、`itunes.apple.com/app/id`
- `StudyThaiSignatureSecretIOSV1`、`ai.studythai.NativeAudio`、`ai.studythai.NativeRecorder.pcm`

---

## 3. OTA（Expo Updates）—— 端点可达，但无新包

```
$ curl -H 'expo-runtime-version: f2a5722aa10c515568abdda08a48bbc9b5862091' \
       -H 'expo-platform: ios' -H 'expo-protocol-version: 1' -H 'expo-channel-name: production' \
       -H 'accept: multipart/mixed,application/expo+json,application/json' \
       https://studythai.ai/api/updates/manifest
HTTP/2 200   content-type: multipart/mixed; boundary=ota-boundary
--ota-boundary
Content-Disposition: inline; name="directive"
Content-Type: application/json

{"type":"noUpdateAvailable"}
--ota-boundary--
```
- 首次无 `expo-runtime-version` → **400** `{"error":"Missing or invalid expo-runtime-version header"}`（端点活着，Cloudflare 前置，`cf-ray` NRT，Next.js app router — 响应有 `vary: rsc, next-router-state-tree`）
- protocol 0 与 1 结果一致：`noUpdateAvailable` → **服务器没有比内嵌 1.0.16 bundle 更新的 OTA，且不提供明文 JS 下载**。
- 记录保存在 `ota/body_0.bin`、`ota/body_1.bin`、`ota/h_0.txt`、`ota/h_1.txt`、`ota/headers_noauth.txt`。
- 残留可能性（未穷举，供后续）：该端点按 runtimeVersion 命中，若服务端为旧/其他 fingerprint 保留历史更新，需要知道别的 runtimeVersion 才能拉到（无法枚举）。**结论：OTA 路线无收益，A 路的 Hermes 反编译是唯一 JS 来源。**

---

## 4. 网络面（从 main.jsbundle 原始字节扫出）

域名：
- `https://studythai.ai`（API base、`/api/*`、OTA manifest）
- `https://media.studythai.ai`（媒体/音频 CDN）
- `https://dev.studythai.ai`（开发环境，被 feature flag/底址覆盖用到）
- 子域前缀式服务标识：`phone.studythai.ai`、`wechat.studythai.ai`、`apple.studythai.ai`、`support@studythai.ai`
- 第三方：`classic-assets.eascdn.net`(Expo)、`da08ctfrofx1b.cloudfront.net`(CloudFront，`/api/health` 附近)、RevenueCat、Google、Firebase AppCheck
- 本地调试：`http://localhost:8081`（Metro）、`/api/dev/asr-test`、`/api/test/*`

API 端点（按功能分类；原始串相邻粘连，个别尾部有噪声字符）：
**学习/SRS（与背单词·复习直接相关）**
- `/api/study/session/v3`（学习/复习会话主接口，v3）
- `/api/study/due-count`（到期数）
- `/api/study/learned`（已学词）
- `/api/study/word-lists`、`/api/study/current-word-list-detail`、`/api/study/suspended-words`、`/api/study/daily-usage`
- `/api/dictionary/word-lists`、`/api/word-lists/public?tab=official&limit=100`、`/api/word-lists/search?search=`
- `/api/subscriptions?wordListId=`、`/api/subscriptions/impact?wordListId=`（按词书订阅/配额）
- `/api/training/typing/v3/session?level=`（拼写/打字训练 v3）、`/api/training/syllable/session`
- `/api/initials/training/basics`、`/api/vowels/training/basics`、`/api/finals/training/basics-drill`（声母/韵母/尾音专项）
- `/api/letter-training/result`
- `/api/course/v3/units`、`/api/course/v3/progress`、`/api/course/v3/talk-time`、`/api/course/evaluateSpeech`
- `/api/listen/units`、`/api/listen/progress`、`/api/listen/queue?`
- `/api/pronunciations?globalWordId=`（真人发音）
- `/api/dictionary/lookup-v2`、`/api/dictionary/reverse-lookup`、`/api/dictionary/analysis-stream`、`/api/dictionary/save`、
  `/api/dictionary/suggest?q=`、`/api/dictionary/translate-text-xs`、`/api/dictionary/translate`、`/api/dictionary/usage?feature=`、`/api/dictionary/batch/`
- `/api/cap/snap`、`/api/cap/entries`、`/api/cap/enrich?globalWordId=`、`/api/cap/usage`、`/api/cap/collectAnalyticsEvents`、`/api/cap/gallery`
- `/api/lens/captures`、`/api/lens/sentence_cloze`
- `/api/ai/explainSyllableToneBreak`、`/api/ai/conversation/chat`
- 音频资源路径：**`/audio/vocab/`**（词音频）、`/audio/sentences/`、`Assets/audio/tts/v3/`（TTS v3 缓存）、`ai/prod/audio/grammar/consonants/<hash>.mp3`
  → 词/句发音以「服务端生成 + 本地缓存」方式提供（`/assets/assets/...` 本地仅静音文件）

**账号/订阅/支付**：`/api/auth/[...all]`、`/api/auth/get-session`、`/api/auth/update-user`、`/api/phone-otp/sendOTP`、`/api/user/apple/authorization-code`、
`/api/user/preferences`、`/api/user/blocks`、`/api/user/ai-consent`、`/api/user/delete-account`、
`/api/iap/apple/verify`、`/api/iap/apple/notifications`、`/api/iap/apple/account-token`、`/api/subscription/sync`、
`/api/stripe/create-checkout`、`/api/stripe/mobile-callback`、`/api/stripe/webhook`、`/api/alipay/webhook`、`/api/wechat/webhook`、`/api/revenuecat/webhook`
**其它**：`/api/app/config`、`/api/app/version?channel=`、`/api/feature-promo`、`/api/promo/active`、`/api/leaderboard?type=weekly&limit=`、
`/api/messages?cursor=`、`/api/messages/read-all`、`/api/messages/unread-count`、`/api/conversation/list?limit=`、`/api/conversation/upload`、
`/api/conversation/file?key=`、`/api/conversation/scenarios/create`、`/api/referral/code`、`/api/referral/validate?code=`、`/api/referral/apply`、
`/api/signature/bootstrap`、`/api/surveys/?token=`、`/api/feedback/*`、`/api/completion`、`/api/health`、`/api/admin/impersonate-user`、`/api/updates/manifest`
**Web/API 路由契约**：bundle 内含 `pathname === '/api' || pathname.indexOf('/api/') === 0` 的 `isStudyThaiApiUrl` 判定（签名仅对本站 API 生效）。

SDK/埋点：**PostHog**（`posthog.capture`、`setPersonProperties`）、**Sentry**（`feedback-segment-…`、`o11y-request-id`）、RevenueCat、`ai-sdk/gateway`（AI SDK，模型网关）、Capacitor 风格 `cap-*` 前缀（实为 app 内部 camera 模块前缀）。

---

## 5. 存储面

- **AsyncStorage**（`RNCAsyncStorage` + `NativeAsyncStorageModuleSpecJSI`，TurboModule）为主存储；bundle 中有 `trainer artifacts in AsyncStorage`、`buildOptimisticAsyncStorage`、`RNCAsyncStorageProtocolFromSourceCode` 等引用。
- **SecureStore / Keychain**（`ExpoSecureStore`、`SecureStoreAccessible`、`SecureStoreOptions`）用于令牌/凭据（`Invalid key provided to SecureStore. Keys must not be empty and contain only alphanumeric…`）。
- **Expo FileSystem**（含 legacy 模块）存音频/图片/词典缓存；`expo-file-system` 的 `AsyncStorageAccessFramework` 亦在包内。
- **无 SQLite / Realm / MMKV / WatermelonDB**（0 命中）。`libsqlite3.dylib` 仅被系统/GMS 依赖链接。
- 服务端权威：`/api/study/*` + `yes, 学习进度/词汇熟练度/复习记录会自动同步云端`（i18n 原文）→ 本地为乐观缓存，云端为真值。
- 词典：bundle 内含巨大的离线中泰/繁简对照词典数据块（UTF-16LE 约 70KB×3 段，格式 `简体 繁體|简体 繁體|…`，位于 0x5d2758 / 0x5f5068 / 0x645bae / 0x670bbc 等），离线词典查询不依赖网络。

---

## 6. 与「背单词 / 复习」相关的字符串线索（原始字符串表，非反编译）

完整清单见 `jsbundle_strings_hits.txt`（每个关键词的所有偏移 + 两侧解码窗口）。中文串为 UTF-16LE，集中区段 **0x0058xxxx–0x006Bxxxx**（Hermes stringStorage）。核心线索：

**算法/机制自述**
- `基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）全方位巩固与拓展`（0x698c50）
- `采用艾宾浩斯间隔重复算法`（0x5a8a28）、`艾宾浩斯间隔重复算法`（0x5848f4）、`平台采用艾宾浩斯遗忘曲线算法`（0x583884）
- `間隔重複複習已學詞彙` / `间隔重复复习已学词汇`（0x582fe2）
- `詞彙學習（間隔重複演算法）`（0x5b0ed2）、`词汇学习（间隔重复算法）`（0x69fe6e）
- `SRS 会提醒你复习 {count} 个待复习词汇`（0x5a5c60）；i18n key **`toast.srsReminder`**；EN `SRS will remind you to review`
- `SRS reviews, XP, study streak`（英文协议文案）
- `先学后复习：新卡都在「学新词」里学一次，之后按自己的进度复习。`（0x69c78a 附近）
- `高频 / 冷僻义项：默认义项熟练度到 60 后解锁，同样先在「学新词」里学一次，再进复习。`（0x6b29de 附近）→ **熟练度阈值 60 是硬编码业务常量**
- `默认按到期 / 学习顺序`（0x6b29de 附近，SRS 排序策略文案）
- `{count}个词汇待复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。修改从下一组题开始生效。`（0x5b08a2）→ 复习时可选“书写题”开关
- `24 种卡片，5 个认知阶段`（0x5832d8）；认知阶段枚举：**`Perception → Knowledge → Recognition → Production → Application`**（0x5a3176）
- `已精通 · 已完成 {total} 題`、`已掌握 {mastered}/{total} 个字母`、`{pattern} [{ipa}]: {mastery}% 掌握`
- 仅出现 `appear in word` / `mastery` 之类英文标识符；**未见 FSRS/SM-2/easeFactor/intervalDays 等实现级标识符**（`nextReviewTim`、`masteryLeve`、`correctCount`、`wrongCount` 各 1 处，均被相邻串粘连）

**UI/文案（可用于还原界面与状态机）**
- `今日`：`{count} 张 · 本周 +{weekly}`、`{count} 待复习包含书写题`、`{count} 本混合`、`{count} 本混合 · 已学 {learned} 词`
- `本日お支払い…`等为本地化噪音，忽略。
- `所有卡片将翻开进入记忆阶段`（0x6a6462）→ 卡片翻面流程
- `认识 {count} 词` / `本局认识 {count} 词`、`本局剩余 {remaining} 次重看机会`、`本局换词次数已用完`、`本局揭示整词次数已用完`
- `收藏到生词本`、`自动加入生词本`、`已在生词本 (Pro)`、`已加入生词本 (Pro)`、`默认生词本`、`从生词本移除`、`保存到词书中心`、`将 {count} 个词到期待复习`
- `拼对的词计入复习进度`（0x6a69d0）、`已填对的词会结算分数和复习进度，没填完的不计`、`局复习进度保存失败，请检查网络后重试` → 游戏化局内产出会写回 SRS 进度
- `本单元的 {count} 个词汇进行专项练习，巩固所学内容`、`AI 閱讀複習（每日 3 次）` / `AI 阅读复习（无限次）`（Pro 配额）
- `答对可提升词汇熟练度`、`词汇熟练度`、`尾音熟练度`、`熟练度还没有订阅`、`熟练度到 60`
- `{count} 个词未导入：{words}`、`{count} 个已在词书，跳过去重后仍有 {count} 个新词，超出单次上限 {max}，请删减后再导入`（词书导入上限）
- `所有学习进度、生词本、订阅和个人数据将被永久删除`
- i18n key：**`dashboard:today.review.dueCaption_one` / `_other`**（今日到期提示复数键）、`product_info.total_due_today`、`includeReview`、`course-v3-check-in`、`ns-word-card-*`（背单词卡片 UI 的 native-stack/样式 key 群：`cap-word-card-skeleton`、`cap-word-card-metadata-skeleton`、`cap-word-card-playTts`、`cap-word-card-collectButton`、`cap-word-card-translation`、`cap-word-card-backdrop`、`ns-word-card-scroll`）
- 其它：`背诵`类文案未直接出现（0 命中 `听写`/`错词`）；`错题重练错题`、`{count} 道題答錯了，是否重新練習？`

---

## 7. 对还原「背单词 / 复习」的结论（B 路视角）

1. **数据来源在服务端**：`/api/study/session/v3` 下发待学/待复习队列，`/api/study/due-count` 给角标，`/api/study/daily-usage` 管每日配额，`/api/study/learned` 与 `/api/study/suspended-words`（暂停词）管理词状态；`/api/dictionary/word-lists`、`/api/study/word-lists`、`/api/word-lists/{public,search}` 是词书中心。
2. **算法是艾宾浩斯间隔重复（自研，非 SM-2/FSRS 库）**，5 个认知阶段刻在 UI 文案里（Perception→Knowledge→Recognition→Production→Application），熟练度 0–100 且**≥60 解锁冷僻义项**；4 种题型：听音辨意 / 看词选义 / 拼写 / 语境理解；复习可选“书写（打泰文）题”。
3. **「学新词」与「复习」是两阶段**：新卡先在“学新词”学一次，之后进 SRS 复习队列（到期顺序 / 学习顺序）。游戏局内答对也写回复习进度。
4. **本地无 SQL，全部 AsyncStorage/SecureStore + 云端同步**；离线词典内嵌在 JS bundle；音频（词/句/TTS）走服务端 `/audio/vocab/`、`/audio/sentences/`、`Assets/audio/tts/v3/` + 本地缓存。
5. **请求需签名**：`StudyThaiSignatureModule` + `StudyThaiSignatureSecretIOSV1` + `/api/signature/bootstrap`（返回 keyIdentifier/nonce/时间戳，客户端 HMAC/SHA256）。要调用真实 API 复现逻辑，需逆向该模块的规范化串格式（A 路可在 Hermes 侧找到 `SignatureBody`/`canonicalRequest` 的 JS 侧调用与 header 名）。
6. **无法从 OTA 拿明文 JS**（已实测 200 但 `noUpdateAvailable`），继续依赖 A 路的 Hermes v96 反编译。

### 待办 / 交给 A 路的关键字
`study/session/v3`、`study/due-count`、`daily-usage`、`suspended-words`、`current-word-list-detail`、`SignatureBody`、`signature_sign_skipped_nonstring_body`、
`mastery`/`mastered`/`masteryLevel`、`Perception|Knowledge|Recognition|Production|Application`、`includeReview`、`dashboard:today.review.dueCaption_one`、
`toast.srsReminder`、`trainer artifacts in AsyncStorage`、`cap-word-card-*`。

---

## 8. 追加：Mach-O ObjC 类导出 + JS 侧原生模块/路由/key 线索（第二轮）

### 8.1 Mach-O 解析结果（`macho_objc_dump.py`，含 dyld chained-fixups 解包）
- 段：`__TEXT` vm 0x100000000（fileoff 0）、`__DATA_CONST`（fileoff 15892480）、`__DATA`（fileoff 16613376）、`__LINKEDIT`；`LC_DYLD_CHAINED_FIXUPS` 存在（指针需 `(v & 0xFFFFFFFFF) + 0x100000000` 还原）
- `__objc_classlist`（__DATA_CONST @0x100FC0000，10464 字节）= **1308 个 ObjC 类**
- 匹配到的自定义类（`strings/objc_custom_classes.txt`）：
  `_TtC18StudyThaiSignature24StudyThaiSignatureModule`、`_TtC11NativeAudio17NativeAudioModule`(+`PlayerDelegate` 4 方法)、
  `_TtC14NativeRecorder20NativeRecorderModule`、`_TtC14NativeRecorder16WaveformMeterHub`、`_TtC14NativeRecorder12WaveformView`(6 方法)、`_TtC14NativeRecorder…DisplayLinkProxy`(1 方法)、
  `_TtC5CapML11CapMLModule`、`_TtC5CapML13CapCameraView`(6 方法)、`_TtC5CapML23CapPhotoCaptureDelegate`(3 方法)、`_TtC5CapML25CapFocusConvergenceWaiter`
  → **Expo 模块类本身 0 个 ObjC 方法**（Expo Modules DSL 的 `Function("…")` 名字是 Swift 字符串字面量，不是 selector；功能名由 JS 侧 `requireNativeModule('StudyThaiSignature')` 等调用决定）
- Swift 反射串 `__swift5_reflstr`（133,763 字节，7,295 条）已导出到 `strings/swift5_reflstr.txt`；自定义部分仅有 `SignatureHeaderInfo`/`SignatureValidationResult`/`KeyIdMismatchError`/`allowUnsignedManifests` 等，**注意这些属于 EXUpdates 的 code-signing 校验，不要与 App 的 StudyThaiSignature 混淆**
- 签名相关 Swift 符号：`signature_SS13keyIdentifier5nonceSi9timestampt` → 返回元组 `(signature: String, keyIdentifier: String, nonce: String, timestamp: Int)`；另有 `canonicalRequestForRequest:`、`needsSignatureVerification`、`signatureVerificationEnabled`、`signatureAlgorithm`

### 8.2 JS 侧如何引用这些原生模块（`strings/jsbundle_native_module_refs.txt`）
| JS 侧字符串 | 偏移 | 说明 |
|---|---|---|
| `StudyThaiSignature` | 0x28d737 附近 | `requireNativeModule('StudyThaiSignature')`（Expo 模块名） |
| `canonicalizeSignatureQuery` | 0x280aa4 附近 | **签名规范化函数名（JS 侧）**，与原生 `canonicalRequestForRequest:` 对应 |
| `addSignature` | 0x28d77b 附近 | 附加签名 header 的辅助名 |
| `isNativeSignatureModule` | 0x57ab65 附近 | 校验原生模块是否可用 |
| `NativeAudioModule.stop() timed out after …` | 0x56f308 | JS 侧对 `NativeAudioModule.stop()` 做超时兜底 |
| `NativeRecorderModule` | 0x20a1d8 | 录音模块名 |
| `CapMLModule` / `CapSnapModule` / `CapWordCardSheetShellTsx` | 0x2dd9b0 | Cap Snap 原生模块与词卡 sheet |

### 8.3 SRS 业务字段名（JS 侧，`strings/jsbundle_study_field_names.txt`）
`dueCount`(0x23fd89, 与文案 “No reviews due” 相邻)、`newCount`(0x2af62e, 邻近 i18n key `add-to-word-list-newCount`)、`learnedCount`、`progressMap`(0x26e630)、`masteryLevel`(0x2739f3, 邻近 `masteryLevelOf`)、`totalWords`(0x2acd4b)、`wordListId`（仅出现在 `/api/subscriptions?wordListId=` 等 URL 中）、`questionType`(0x307c05 路由 `/study/session?questionType=`)、`isMastered`(0x57ab32)
**未出现**：`intervalIndex` `srsStage` `boxLevel` `easeFactor` `nextReviewAt` `stability` `fsrs` → 客户端不保存算法参数，队列/到期时间由服务端计算下发。

### 8.4 i18n 命名空间与题型枚举（`strings/i18n_keys_study.txt`，完整清单）
- 命名空间：`study:`、`dashboard:`、`training:`、`course:`、`review.`（另一套扁平 key）、`course-v3`、`ns.`（native-stack）
- **题型枚举 `study:questionTypes.*`**：`audioToChinese`（听音辨意）、`thaiToChinese`（看词选义）、`chineseToThai`（看义选词）、`chineseToWrite`（看义写泰文＝书写题）、`oralPractice`（口语）、`syllableAssembly`（音节拼装）
- 学习/复习落地页：`study:landing.title`、**`study:landing.learn.title`**（学新词）、**`study:landing.review.title`**（复习）、`study:landing.learn.progress_percent`、`study:landing.learn.quotaReachedToast`
- 卡片/会话：`study:learn.tapToRevealSenses`、`study:learn.favoriteFailed`、`study:learn.revisitHint`、`study:learn.revisiting`、`study:learn.sessionWordsDescription`、`study:learn.currentTag`、`study:learn.pronounce`、`study:learn.slowSpeech`(慢速播放)、`study:learn.shadowingHint`(跟读)、`study:learn.lookup`、`study:session.exitConfirm`
- 反馈/举报：`study:feedback.{wordIn,correctAnswer,yourAnswerPrefix,copyWord,playWordAudio,explain.finalStep,...}`、`study:report.{toneIssue,pronunciationIssue,translationIssue,wrongAnswer,annotationIssue,...}`
- 标记已掌握/暂停：`study:suspend.undoMarkWordKnown`、`study:suspend.done`、`study:suspend.failed`（对应服务端 `/api/study/suspended-words`）
- 首页：`dashboard:today.review.dueCaption_one`、`dashboard:progress.newWordsLabel`、`dashboard:today.valueUnavailable`、`dashboard:focusPractice.*`、`dashboard.myCaps.*`、`dashboard.promo.*`
- 专项训练项：`training.items.{initials,vowels,finals,letterTraining,syllable,typing}.name`、`training:stats.completed`、`training:exitModal.*`
- 课程：`course:section.continueLearning`、`course:selectionQuestion.selectChineseMeaning`、`course:selectionQuestion.selectCorrectThai`、`course:speakingPractice.permissionRequired*`、`course:vocabularyPreview.wordCountLabel`

### 8.5 App 内路由（从 JS 侧扫出的 expo-router 路径）
`/study/session?questionType=`、`/study/...`、`/training/session?`、`/course/learn/[subId]`、`/course/vocabulary/[unitId]`、`/course/[id]/learn/[subId]`、
`/messages?id=`、`/tutor?ask=`、`/tutor?word=`、`/webview/reading?from=course&unitId=`、`/v1/credits`、`/v1/generation?id=`、`/v1/report?`

### 8.6 结论补充
Backend 才是 SRS 计算方：客户端只持有 `progressMap / masteryLevel / dueCount / newCount / learnedCount` 这类派生值，队列由 `/api/study/session/v3` 下发；
熟练度阈值 60、5 认知阶段、6 种题型是客户端可见的业务常量/枚举；签名 header 由 `StudyThaiSignature` 原生模块 + `StudyThaiSignatureSecretIOSV1` 生成，JS 侧函数名疑为 `canonicalizeSignatureQuery` / `addSignature`（A 路可据此定位请求拦截器）。
