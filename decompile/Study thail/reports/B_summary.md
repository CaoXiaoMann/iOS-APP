# B 路摘要（原生/元数据/存储/网络面）— StudyThai.ai 1.0.16 (ai.studythai.mobile)

完整报告：`/var/minis/workspace/StudyThai/decomp/B/REPORT.md`
产物目录：`/var/minis/workspace/StudyThai/decomp/B/{plists,strings,ota,jsbundle_strings_hits.txt}`
OTA 已实测：**无更新包**（见下）。所有结论来自 plist、主二进制 strings、main.jsbundle 原始字节扫描（**未做反编译**）。

## 1. 关键 API / 域名
- base：`https://studythai.ai`（app.config extra.baseUrl/apiUrl/webUrl 一致）
- `https://media.studythai.ai`（媒体），`https://dev.studythai.ai`（dev override）
- 标识式子域/邮箱：`phone.studythai.ai` `wechat.studythai.ai` `apple.studythai.ai` `support@studythai.ai`
- 第三方：`classic-assets.eascdn.net`、`da08ctfrofx1b.cloudfront.net`、RevenueCat(`api.revenuecat.com`, `api-production.8-lives-cat.io`)、Google Sign-In、Firebase AppCheck、PostHog、Sentry、`ai-sdk/gateway`
- **学习/SRS 端点**
  `/api/study/session/v3`（核心学习/复习会话）、`/api/study/due-count`、`/api/study/learned`、`/api/study/word-lists`、
  `/api/study/current-word-list-detail`、`/api/study/suspended-words`、`/api/study/daily-usage`、
  `/api/dictionary/word-lists`、`/api/word-lists/public?tab=official&limit=100`、`/api/word-lists/search?search=`、
  `/api/subscriptions?wordListId=`、`/api/subscriptions/impact?wordListId=`、
  `/api/training/typing/v3/session?level=`、`/api/training/syllable/session`、`/api/initials|vowels|finals/training/basics`、`/api/letter-training/result`、
  `/api/dictionary/lookup-v2|reverse-lookup|analysis-stream|save|suggest?q=|translate-text-xs|usage?feature=|batch/`、
  `/api/pronunciations?globalWordId=`、`/api/listen/{units,progress,queue}`、`/api/course/v3/{units,progress,talk-time}`、`/api/course/evaluateSpeech`
- **Cap Snap（拍照识词）**：`/api/cap/{snap,entries,enrich?globalWordId=,usage,collectAnalyticsEvents,gallery}`、`/api/lens/captures`、`/api/lens/sentence_cloze`
- **账号/支付**：`/api/auth/[...all]`、`/api/auth/get-session`、`/api/phone-otp/sendOTP`、`/api/user/{preferences,blocks,ai-consent,delete-account,apple/authorization-code}`、
  `/api/iap/apple/{verify,notifications,account-token}`、`/api/subscription/sync`、`/api/stripe/{create-checkout,mobile-callback,webhook}`、`/api/alipay/webhook`、`/api/wechat/webhook`、`/api/revenuecat/webhook`
- **音频路径**：`/audio/vocab/`、`/audio/sentences/`、`Assets/audio/tts/v3/`（TTS v3）、`ai/prod/audio/grammar/consonants/<hash>.mp3`
- 其他：`/api/app/config`、`/api/app/version?channel=`、`/api/signature/bootstrap`、`/api/feature-promo`、`/api/promo/active`、
  `/api/leaderboard?type=weekly&limit=`、`/api/messages*`、`/api/conversation/*`、`/api/referral/{code,validate,apply}`、`/api/surveys/?token=`、`/api/feedback/*`、`/api/health`、`/api/updates/manifest`
- ⚠️ JS 内契约：`pathname === '/api' || pathname.indexOf('/api/') === 0` → `isStudyThaiApiUrl`（签名只对本站 API）

## 2. OTA（实测）
```
curl -H 'expo-runtime-version: f2a5722aa10c515568abdda08a48bbc9b5862091' -H 'expo-platform: ios' \
  -H 'expo-protocol-version: 1' -H 'expo-channel-name: production' \
  -H 'accept: multipart/mixed,application/expo+json,application/json' \
  https://studythai.ai/api/updates/manifest
→ 200 multipart/mixed boundary=ota-boundary  {"type":"noUpdateAvailable"}   (protocol 0 同)
无 header → 400 {"error":"Missing or invalid expo-runtime-version header"}
```
→ 端点存活（Cloudflare + Next.js app router），但**无更新包、无明文 JS 可下载**。runtimeVersion=`file:fingerprint`=`f2a5722aa10c515568abdda08a48bbc9b5862091`；EXUpdates 内嵌 manifest（id `d29d398c-5389-4130-9867-67c4908f3a27`, commitTime 1794760734477）只有 82 个 png/ttf/mp3/webp 资源，无 JS 条目。抓取留档 `B/ota/`。

## 3. 原生模块 / 二进制
- 自定义 Pod：**`StudyThaiSignature`**（`StudyThaiSignatureModule`，请求签名：canonicalRequest / nonce / timestamp / keyIdentifier / SHA256，读 **`StudyThaiSignatureSecretIOSV1`**）、
  **`NativeAudio`**（`NativeAudioModule`，`[NativeAudio] configureSession: .playback + .duckOthers`、`.ambient`、`deactivateSession (explicit unduck)`；bundle `ai.studythai.NativeAudio`）、
  **`NativeRecorder`**（`NativeRecorderModule` + `WaveformMeterHub`/`WaveformView`，`ai.studythai.NativeRecorder.pcm`）、
  **`CapML`**（`CapMLModule`/`CapCameraView`/`CapPhotoCaptureDelegate`，Vision 系，拍照识词）
- Swift 入口：`StudyThai.AppDelegate` / `ReactNativeDelegate` / `SceneDelegate`；`RCTNewArchEnabled=true`（Fabric/TurboModules，RN 0.83.10，Expo SDK 55.0.0）
- 模块清单：ExpoUpdates、EXConstants、EASClient、EXApplication、ExpoAudio、ExpoCrypto(AES)、ExpoSecureStore、ExpoFileSystem、ExpoMediaLibrary、ExpoImage(Picker/Manipulator)、ExpoLocalization、ExpoSplashScreen、ExpoSymbols、ExpoSystemUI、ExpoWebBrowser、ExpoRouter/ExpoHead/LinkPreview、ExpoDomWebView、ExpoNetwork、ExpoHaptics、ExpoKeepAwake、ExpoClipboard、ExpoGlassEffect、ExpoSwiftUI、ExpoAppleAuthentication、ExpoAdapterGoogleSignIn、GoogleSignIn(GTMAppAuth/GAC)、FirebaseAppCheck、RNCAsyncStorage、RNScreens、GestureHandler、Reanimated、Worklets、RNSVG(+Filters)、react-native-webview、RevenueCat(+UI)、SDWebImage、ReachabilitySwift
- **无** WatermelonDB / Realm / expo-sqlite / op-sqlite / MMKV / CoreData（0 命中）
- 二进制内**不含 studythai.ai**（全在 JS bundle）；只含第三方域名 + `apps.apple.com/account/subscriptions`
- 泄漏：CI 路径 `.../actions-runner/_work/thai-learn-web/thai-learn-web/node_modules/.pnpm/...`（monorepo 名 **thai-learn-web**）、本机 `/Users/sanvi/...`、pnpm 版本：`expo@55`、`expo-modules-core@55.0.26`、`expo-router@55.0.17`、`@react-navigation/{native@7.3.14,drawer@7.9.4,elements@2.9.36}`、`react-native@0.83.10`、`react-native-worklets@0.7.4`

## 4. 配置（plist）
- bundle `ai.studythai.mobile` v1.0.16 build **258**，minOS **15.1**，iPhone 仅竖屏 + iPad 四向，支持 iPad
- URL schemes：`studythai`、`ai.studythai.mobile`、`com.googleusercontent.apps.789476923490-oc2jjolbjd4imlma6g138r7fdbenrvdu`、`exp+studythai`；**无 LSApplicationQueriesSchemes**
- ATS：`NSAllowsArbitraryLoads=false`，`NSAllowsLocalNetworking=true`
- `UIBackgroundModes=[audio]`；权限：Camera/PhotoLibrary/PhotoLibraryAdd/Microphone/FaceID（中文文案见 REPORT）
- App 级 `PrivacyInfo.xcprivacy`：tracking=false，CollectedDataTypes 空；Required-Reason：FileTimestamp/UserDefaults/SystemBootTime/DiskSpace
- ⚠️ **`StudyThaiSignatureSecretIOSV1 = 452e039de1eff05bc6252ed42d21df02fb40f9f709846a31c704b11d420b4e1b`**（由 plugin `withRequestSigningSecrets` 注入 Info.plist）
- app.config：scheme studythai、sdkVersion 55.0.0、owner sanvibyfish、eas.projectId 3b535e14-50d1-4a4d-a631-50349a8452f4、releaseChannel production、
  appRegion global、useIAP true、googleWebClientId `789476923490-odun1ie12hr3q423lsagcovb5i4canll...`、iosClientId `...oc2jjolbjd4imlma6g138r7fdbenrvdu...`、appleTeamId C3NL524YS6、usesAppleSignIn
- 插件里 `withAutolinkingExclude` 排除了 `@thai-learn/native-wechat`、`@jayming/expo-alipay`、`expo-iap`（→ iOS 走 RevenueCat）；私有插件：withIos/AndroidSigningConfig、withRevenueCatXcode27Fix、withXcodeEnvLocal、withUiSceneLifecycle、withRequestSigningSecrets、withGradleOptimizations、withStoreKitConfig、withStoreKitConfig
- 内嵌资源：字体 30+（Kanit/Mitr/Niramit/NotoSansThai(±Looped)/Pridi/Prompt/Sarabun/GentiumPlus/InterTight subset）、tab-icons(home/course/dictionary/explore/profile)、splash、paywall-illustration，音频仅 4 个 `silence-600|800|1500|3000.mp3`（后台音频保活）

## 5. 存储
- **AsyncStorage**（RNCAsyncStorage + TurboModule spec）为主；**ExpoSecureStore/Keychain** 存令牌；**Expo FileSystem** 存音频/图片/词典缓存；无 SQL 引擎
- 服务端权威、本地乐观缓存（i18n 原文：学习进度/词汇熟练度/复习记录自动同步云端）
- 离线词典数据内嵌在 JS bundle（UTF-16LE 巨块，`简体 繁體|` 格式，位于 0x5d2758/0x5f5068/0x645bae/0x670bbc 等）

## 6. 背单词/复习 线索（原始字符串表，偏移见 `B/jsbundle_strings_hits.txt`）
- `基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）`(0x698c50)；`平台采用艾宾浩斯遗忘曲线算法`(0x583884)；`詞彙學習（間隔重複演算法）`(0x5b0ed2)
- `SRS 会提醒你复习 {count} 个待复习词汇`(0x5a5c60) + i18n key **`toast.srsReminder`** + EN `SRS will remind you to review`
- **两阶段模型**：`先学后复习：新卡都在「学新词」里学一次，之后按自己的进度复习。`(≈0x69c78a)
- **熟练度阈值 60**：`高频 / 冷僻义项：默认义项熟练度到 60 后解锁，同样先在「学新词」里学一次，再进复习。`(≈0x6b29de)；`默认按到期 / 学习顺序`
- **卡片阶段**：`24 种卡片，5 个认知阶段`(0x5832d8) + 枚举 `Perception → Knowledge → Recognition → Production → Application`(0x5a3176)；`所有卡片将翻开进入记忆阶段`(0x6a6462)
- **复习题型可选**：`{count}个词汇待复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。`(0x5b08a2)
- 今日/计数：`{count} 张 · 本周 +{weekly}`、`{count} 待复习包含书写题`、`{count} 本混合 · 已学 {learned} 词`、`{count} 个词到期待复习`、`product_info.total_due_today`、
  i18n key **`dashboard:today.review.dueCaption_one` / `_other`**
- 生词本/词书：`收藏到生词本`、`自动加入生词本`、`已在生词本 (Pro)`、`默认生词本`、`保存到词书中心`、`{count} 个已在词书，跳过去重后仍有 … 超出单次上限 {max}`、`{count} 个词未导入：{words}`
- 游戏→进度的桥：`拼对的词计入复习进度`(0x6a69d0)、`已填对的词会结算分数和复习进度`、`局复习进度保存失败，请检查网络后重试`
- 其他 UI key：`cap-word-card-{skeleton,metadata-skeleton,playTts,collectButton,translation,backdrop}`、`ns-word-card-*`、`includeReview`、`course-v3-check-in`
- 稀有英文标识符（各 1 处，均为相邻串粘连）：`nextReviewTim…`、`masteryLeve…`、`correctCount`、`wrongCount`、`mastery`(16)、`mastered`(25)、`srs`(3+6)、`interval`(27)、`streak`(8)、`spaced`(6)；**未见 SM-2/FSRS/easeFactor/intervalDays**

## 7. 建议 A 路优先定位的 JS 侧符号
`study/session/v3`、`study/due-count`、`daily-usage`、`suspended-words`、`current-word-list-detail`、`SignatureBody`/`canonicalRequest`（签名串拼接与 header 名）、
`signature_sign_skipped_nonstring_body`、`mastery`/`masteryLevel`、`includeReview`、`dashboard:today.review.dueCaption_one`、`toast.srsReminder`、
`trainer artifacts in AsyncStorage`、`cap-word-card-*`、`Perception|Knowledge|Recognition|Production|Application`。

## 8. 第二轮追加（Mach-O 类导出 + JS 侧线索）
- Mach-O 有 dyld chained fixups（指针 = `(v & 0xFFFFFFFFF)+0x100000000`）；`__objc_classlist` 共 **1308 个 ObjC 类**；自定义类：`StudyThaiSignatureModule`、`NativeAudioModule`(+PlayerDelegate)、`NativeRecorderModule`/`WaveformMeterHub`/`WaveformView`/`DisplayLinkProxy`、`CapMLModule`/`CapCameraView`/`CapPhotoCaptureDelegate`/`CapFocusConvergenceWaiter`。Expo 模块类 0 个 ObjC 方法（功能名是 Expo DSL 里的 Swift 字符串，由 JS 侧 `requireNativeModule` 决定）。
  ⚠️ `__swift5_reflstr` 里的 `SignatureHeaderInfo/SignatureValidationResult/KeyIdMismatchError/allowUnsignedManifests` 属于 **EXUpdates code-signing 校验**，勿与 App 的 StudyThaiSignature 混淆。签名函数 Swift 符号返回 `(signature: String, keyIdentifier: String, nonce: String, timestamp: Int)`。
- JS 侧原生引用：`StudyThaiSignature`、**`canonicalizeSignatureQuery`**(0x280aa4)、`addSignature`(0x28d77b)、`isNativeSignatureModule`、`NativeAudioModule.stop() timed out after …`、`NativeRecorderModule`、`CapMLModule`/`CapSnapModule`/`CapWordCardSheetShellTsx`
- SRS 字段名：`dueCount`(0x23fd89)、`newCount`、`learnedCount`、`progressMap`(0x26e630)、`masteryLevel`(0x2739f3)、`totalWords`、`questionType`、`isMastered`；
  **无** `intervalIndex/srsStage/boxLevel/easeFactor/nextReviewAt/fsrs` → **算法参数只在服务端**，客户端只存派生值
- **题型枚举 `study:questionTypes.*`**：`audioToChinese`、`thaiToChinese`、`chineseToThai`、`chineseToWrite`(书写)、`oralPractice`、`syllableAssembly`
- i18n 命名空间：`study:`、`dashboard:`、`training:`、`course:`、`review.`、`course-v3`；关键 key：**`study:landing.learn.title` / `study:landing.review.title`**（学新词 / 复习 双落地页）、`study:landing.learn.progress_percent`、`study:landing.learn.quotaReachedToast`、`study:session.exitConfirm`、`study:suspend.undoMarkWordKnown`、`dashboard:today.review.dueCaption_one`、`dashboard:progress.newWordsLabel`、`dashboard:focusPractice.*`、`training.items.{initials,vowels,finals,letterTraining,syllable,typing}.name`
- expo-router 路径：`/study/session?questionType=`、`/training/session?`、`/course/learn/[subId]`、`/course/vocabulary/[unitId]`、`/messages?id=`、`/tutor?ask=`、`/tutor?word=`、`/webview/reading?from=course&unitId=`、`/v1/credits`、`/v1/generation?id=`、`/v1/report?`
- 新增产物：`B/strings/{objc_custom_classes.txt,swift5_reflstr.txt,jsbundle_native_module_refs.txt,jsbundle_study_field_names.txt,i18n_keys_study.txt}`、`B/macho_objc_dump.py`
