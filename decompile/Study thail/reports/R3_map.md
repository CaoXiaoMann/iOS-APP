# R3 共享摘要 — A3 路：全 App 路由 / 页面 / 功能模块地图

- 产物：`decomp/R3_map/APP_MAP.md`（模块地图+路由表）、`decomp/R3_map/EVIDENCE.md`（逐条行号证据）
- 中间产物：`_route_table.txt`（80 行路由↔模块↔组件）、`_all_modules.json`（8,999 模块 id→注册行+原名）、`_nav_groups.txt` / `_navscan.json`（429 条路由/API 命中）、`_index.json`
- 工具：`modtable.py` `loc.py`（任意字面量→行号+模块+函数） `strs.py` `navscan.py`

## 1. 方法与确定性

**expo-router 路由表 = `require.context('./app')` 上下文对象**。
- 80 个 key（`L368097–369137`）＋80 项依赖数组 `r7 = [1081, 2447, …, 8997]`（`L369155`），顺序一一对应。
- Metro 模块注册三行式 `<factory>…; r8=<id>; r7=[deps]; r=r10.bind(r2)(r9,r8,r7);`。⚠️ **factory 在注册行之前**，归属区间必须「上一注册行→本注册行」，否则整体错位一格。
- ⚠️ 只匹配 `r8/r7/r10` 固定寄存器会漏 60%；依赖形态有 `[…]` 与 `new Array(N)` 两种。全 bundle **8,999 模块**。
- `// Original name:` 原名保留 ⇒ 80 个路由的组件名全部还原（见 `_route_table.txt`）。

## 2. 路由清单（80 文件）

**tab 5 个**（L1506361–1506377）：`home` · `course` · `dictionary` · `explore` · `profile`

- **(auth) 8**：`_layout`(AuthLayout) `login`(LoginScreen) `register`(RegisterScreen) `forgot-password`(ForgotPasswordScreen) `login-otp`(LoginOtpScreen) `reset-password-otp`(ResetPasswordOtpScreen) `verify-email-otp`(VerifyEmailOtpScreen) `phone-otp`(PhoneOtpScreen)。栈屏名 L369356–369410。
- **(tabs) 8**：`_layout`(TabLayout/IOSTabs) `(home)/_layout`(HomeLayout) `(home)/index`(**DashboardScreen**) `course/_layout`(CourseLayout) `course/index`(**CourseScreen**) `dictionary`(**DictionaryTab**) `explore/_layout`(ExploreLayout) `explore/index`(**ExploreScreen**) `profile`(**ProfileTab**)（注：含 2 个 layout 共 9 项，其中 tab 定义 5 个）。
- **根/学习**：`_layout`(**RootLayout**/RootNavigator/AppContent/GlobalAiConsent) · `study/_layout`(StudyLayout；屏 `index`,`session`) · `study/index`(**StudyLandingScreen**) · `study/session`(**StudySessionScreenInner** + `StudySessionResult`) · `study/focus-practice`(**FocusPracticeScreen**)。
- **training 11**：`_layout`(TrainingLayout，10 屏 L2047294–2047385) + `initials`/`vowels`/`finals`/`letter-training`/`quiz`/`syllable`/`syllable-quiz`/`typing`/`basics`/`basics-drill`（组件 InitialsTrainingScreen / VowelsTrainingScreen / FinalsTrainingScreen / LetterTrainingScreen / TrainingQuizScreen / SyllableTrainingScreen / SyllableQuizScreen / TypingTrainingScreen / BasicsScreen / BasicsDrillScreen；另有 `IpaTrainingSetupScreen` mod8922）。
- **词典/词书**：`dictionary/_layout`(DictionaryLayout，屏 `lookup`) · `dictionary/lookup`(**DictionaryLookupScreen**) · `learned-words`(**LearnedWordsScreen**) · `word-lists/_layout`(屏 `[id]`) · `word-lists/index`(WordListsIndexRedirect) · `word-lists/public`(PublicWordListsRedirect) · `word-lists/[id]`(**WordListDetailScreen**)。
- **course v3 7**：`course/_layout` · `course/v3/_layout`（屏 index / level/[levelId] / [unitId]/index / [unitId]/vocabulary / [unitId]/learn/[subOrder]）· `course/v3/index`(CourseV3IndexScreen) · `course/v3/level/[levelId]`(**CourseV3LevelScreen**) · `.../vocabulary`(**CourseV3LevelVocabularyScreen**) · `course/v3/[unitId]/index`(**CourseV3UnitScreen**) · `.../learn/[subOrder]`(**CourseV3LearnScreen**) · `.../vocabulary`(**CourseV3UnitVocabularyScreen**)。
- **Cap Snap / Lens**：`cap/scan/[captureId]`(**CapScanScreen**) · `cap/entry/[entryId]`(**CapEntryScreen**) · `cap/gallery`(**CapGalleryScreen**)（相机层 mod7876 `CapCameraView`，卡片 `CapWordCardSheet` mod7885）。
- **AI/Tutor**：`tutor/_layout`(TutorDrawerLayout + **buildTutorWordPrompt** L2103746) · `tutor/(chat)/_layout`(屏 index) · `tutor/(chat)/index`(**TutorRoute**) · `conversation`(ConversationRedirect) · `conversation-settings`(**ConversationSettingsScreen**) · `conversation-custom-themes`(**ConversationCustomThemesScreen**)。
- **其它**：`listen/index`(**ListenScreen**) · `messages/index`(**MessagesScreen**) · `webview/_layout` + `webview/[...slug]`(**WebViewScreen**) · `subscription`(**SubscriptionScreen** + RevenueCat `InternalPaywall`) · `personal-info`(**PersonalInfoScreen**) · `settings/_layout`(SettingsLayout/SettingsStackHost/SettingsSplitView) + `index`/`general`/`learning`/`dictionary`/`font`/`privacy`/`compliance`/`profile`/`help` · `question-showcase` · `thai-debug`(**ThaiDebugScreen**) · `dev/index`(DevToolsScreen) `dev/asr-test`(AsrTestScreen) `dev/recorder-test`(RecorderTestScreen) `dev/v3-showcase`(V3ShowcaseScreen) `dev/wide-probe`(WideProbe)。

## 3. 核心链路（学新词 / 复习）

```
tab home(DashboardScreen)  --/study-->  StudyLandingScreen  --/study/session?mode=learn-->  StudySessionScreenInner
                                        ↓ /study/focus-practice --questionType-->  (专项)
dashboard 卡片 / 复习入口  --------/study/session?mode=review----->  StudySessionScreenInner
                                        ↓ 结束  ->  StudySessionResult
```
- 入口字面量：L1406036 `?mode=learn`、L1407221 `?mode=review`、L1407351、L1413757/L1413771 `?questionType=`、L1413920 `/study/focus-practice`
- API：`GET /api/study/session/v3?`(L2024039/L2024213) · `POST /api/study/session`(L2026416/L2026704) · `GET /api/study/due-count`(L2022908) · `GET /api/study/daily-usage`(L949655) · `PUT /api/study/current-word-list`(L1443141) · `GET /api/study/learned?`(L1982097) · `POST/DELETE /api/study/suspended-words`(L1984997/L1985011/L1985121)
- `study/session.tsx`(mod8854) 内部原名：`StudySessionScreenInner` `StudySessionResult` `restartSession` `switchDrillToNormal` `learnCardKey` `isDrillProExpired` `isLearnWordListBlocked` `fetchSession` `loadSession` `applyLoaded` `playAudio` `playTts` `stopTts` `onBeforeRecord` `onRecorded` `onBackPress`
- `learned-words.tsx`(mod8787)：`LearnedWordsScreen` `LearnedWordItem/Detail/Senses` `LearnedPaneRow` `toggleKnown` `playEntry` `scrollEntryIntoView` `suspendWord/unsuspendWord/suspendWords/undoSuspendWords`

## 4. 其它模块 → 主 API

| 模块 | 入口 | 主 API（行号见 APP_MAP） |
|---|---|---|
| 词典 | tab dictionary / `/dictionary/lookup` | `/api/dictionary/{lookup-v2,batch,save,usage,suggest,reverse-lookup,analysis,analysis-stream,translate,translate-text,translate-explain,word-lists}` |
| 词书 | `/word-lists/[id]` `/word-lists/public` `dictionary?tab=wordlists` | `/api/word-lists{,/public,/search}` `/api/subscriptions{,/impact}` `/api/study/word-lists` `/api/study/current-word-list` |
| 课程 v3 | `course` tab → `/course/v3/level/[levelId]` → `[unitId]` → `learn/[subOrder]` | `/api/course/v3/{progress,units/,talk-time}` `/api/course/evaluate` |
| 听力 | `/listen` | `/api/listen/{units,queue,progress}` |
| 发音/声调 | `/training/{initials,vowels,finals,letter-training,quiz}` | `/api/{initials,vowels,finals}` `/api/letter-training/result` `/api/thai/transcribe` `/api/pronunciations*` |
| 打字 | `/training/typing` | `/api/training/typing/v3/session?level=` |
| 音节 | `/training/syllable{,quiz}` | `/api/training/syllable/session` |
| 基础字母 | `/training/basics` `/training/basics-drill?kind=` | （纯本地参考表 + `/api/reference`） |
| Cap Snap | `/cap/scan/[captureId]` `/cap/entry/[entryId]` `/cap/gallery` | `/api/cap/{snap,enrich,collect,entries,usage}` `/api/lens/{captures,sentence}` |
| AI 对话 | `/tutor` `/tutor?ask=` `/tutor?word=` `/conversation-settings` | `/api/ai/conversation/chat` `/api/conversation/{id,list,scenarios,upload,file}` `/api/chat` `/api/completion` |
| 统计 | dashboard | `/api/dashboard` `/api/statistics` `/api/study/daily-usage` `/api/messages/unread-count` |
| 排行榜 | 内嵌 `LeaderboardPreview` | `/api/leaderboard?type=weekly&limit=` |
| 订阅/支付 | `/subscription` `(auth)/*` `/personal-info` | RevenueCat（`InternalPaywall`, `onPurchase*`）· `/api/iap/apple/{verify,account-token,notifications}` · `/api/stripe/{create-checkout,status,mobile-callback,webhook}` · `/api/subscription/sync` · `/api/referral/*` · `/api/promo/active` |
| 设置 | tab profile → `/settings/*` | `/api/app/config` `/api/app/version?channel=` `/api/user/{preferences,ai-consent,delete-account}` `/api/feedback` |
| 站内信 | `/messages`（`?id=`） | `/api/messages{,?cursor=,/{id},/read-all,/unread-count}` |
| WebView | `/webview/[...slug]` | 内嵌 `reading` / `games/syllable-match` / `messages`；注入 `buildWebViewFetchPatchSource` / `buildThaiFontSyncScript` |

## 5. 重要澄清（纠前轮认知）

1. **`/v1/credits` `/v1/generation?id=` `/v1/report?` 不是 App 页面路由**，是 **Vercel AI Gateway** 内部端点：mod7984 `getAvailableModels`(L1571082) / `GatewayGenerationInfoFetcher`(L1571911) / `GatewaySpendReport`(L1571523)。
2. `/course/[id]/learn/[subId]`、`/course/vocabulary/[unitId]`、`/course/learn/[subId]` 等是 **Web 站路径→原生路由翻译表**（mod8806 `resolveWebPath`/`build` L2001753+、mod7968 `mapWebHrefToMobileRoute` L1503507+），**不是**路由文件；真实文件是 `course/v3/[unitId]/learn/[subOrder]` 等。
3. **签名白名单**：免签 24 条在 L799472；强制签名 3 条 `/api/thai/transcribe` `/api/tts` `/api/leaderboard` 在 L799467（与 R2 一致）。
4. RevenueCat v1 内部路径另有一套：`/v1/subscriptions/{status,entitlements,bind-user}/` `/v1/products/`（mod2431，L948696–949050）。

## 6. 待验证

- `/training/session`（L2075642）无对应路由文件 → 疑 Web/旧路由残留。
- 排行榜无独立页面（仅 `LeaderboardPreview` 组件）。
- `CapWordCardSheetShellTsx`（前轮命名）本轮未在 `// Original name:` 复核到；已确认 `CapWordCardSheet`(mod7885 L1464610)、`CapCorrectionSheet`(mod7906)。
- `MasteryGrid`(A 路 L2,076,253) 与 `LearnShadowCard`(A 路 L2,037,062) 的所属模块未逐一复核。
- `study/session` 内 4 种题型（听音辨意/看词选义/拼写/语境）分支归属需读 mod8854 全文。
- 部分模块（8998–9003）为共享 chunk，未归入路由表，不影响结论。
