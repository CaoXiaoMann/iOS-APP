# StudyThai.ai iOS 1.0.16 — 全 App 路由 / 页面 / 功能模块地图（第 3 轮 A3 路）

- 目标物：`main.jsbundle`（Hermes v96，21.1 MiB）→ A 路 `decompiled.js`（80.0 MB / 2,123,259 行）
- 本轮产物目录：`/var/minis/workspace/StudyThai/decomp/R3_map/`
  - `APP_MAP.md`（本文）、`EVIDENCE.md`（逐条行号摘录）
  - `_route_table.txt` / `_all_modules.json` / `_nav_groups.txt` / `_navscan.json`（机器可读中间产物）
  - 工具：`modtable.py`（模块表）、`modmap.py`（早期版）、`loc.py`（字符串定位器，含模块+函数归属）、`strs.py`（行区间字符串提取）、`navscan.py`（路由/API 字面量全量扫描）
- 约定：**L#### = `decompiled.js` 行号；mod#### = Metro 模块号**（bundle 内 `__d(factory, id, deps)` 的第一/第二参数）。
  `loc.py`/`navscan.py` 的输出字段 `fn=` 是「命中行之前最近的 `// Original name:`」，即该行所属函数名的近似归属（同一行可能落在闭包内，故标为近似）。

---

## 0. 结论速览

| 指标 | 数值 | 证据 |
|---|---|---|
| expo-router 路由文件数 | **80**（`app/` 目录下 `.tsx`） | L368097–369137，`require.context` 上下文模块 mod1080 的 80 个 key |
| 路由模块依赖表 | `r7 = [1081, 2447, 7592, …, 8997]`（80 项，顺序与 key 一致） | L369171（mod1080 = metroContext） |
| 顶层 Stack 页面（app 根） | 47 个非 `(auth)`/`(tabs)` 路由 | 见 §1 |
| Tab 数 | **5**：home / course / dictionary / explore / profile | L1506361/1506365/1506369/1506373/1506377 |
| 嵌套 Stack 屏（`Stack.Screen name`） | auth 7、training 10、course-v3 5、settings 3+、dictionary 1、study 2、tutor 1、word-lists 1 | 见 §2 |
| API 路径字面量命中 | 170 条（含重复调用点）→ 去重 230 个「类路由/类 API/web」目标 | `_nav_groups.txt` |
| WebView 内嵌页（`/webview/[...slug]`） | reading / games/syllable-match / messages | L1864748、L1864788、L1998025 |

**重要澄清**：任务书给的 `/v1/credits`、`/v1/generation?id=`、`/v1/report?` **不是 App 页面路由**，而是 **Vercel AI Gateway** 的内部 REST 路径，出现在 mod7984（`getAvailableModels` L1571082 / `GatewayGenerationInfoFetcher` L1571911 / `GatewaySpendReport` L1571523）。

---

## 1. 全量路由表（80 个 expo-router 文件）

> 列含义：路由文件（相对 `app/`）｜Metro 模块｜模块注册行｜该模块内 `// Original name:` 顶层组件/函数。
> 组件名恢复依据：Hermes 保留了 `// Original name: <原名>` 注释（function name inference）。

### 1.1 (auth) 认证组 —— 8 个

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `(auth)/_layout.tsx` | 1081 | L369496 | `AuthLayout`（守卫：`useSession`→token、`requiresPhoneBinding`、`useSegments`；L369278 `'/(tabs)/(home)'`、L369289 `'/(auth)/phone-otp'`、L369306 `'/(auth)/login'`） |
| `(auth)/login.tsx` | 7597 | L1370798 | `LoginScreen` + `handleLogin` `handleGoogleLogin` `handleAppleLogin` `handleResendVerification` `handleForgotPassword` `handleSignInWithOtp` `handleGoToRegister` `handlePhoneOtpSuccess` `handleWechatLogin` `renderReferralField` `navigateAfterSuccessfulAuth` `applyReferralAfterSuccessfulAuth` `registerAppleAuthorizationCode` |
| `(auth)/register.tsx` | 7709 | L1402899 | `RegisterScreen` + `validateForm` `handleRegister` `handleGoogleRegister` `handleAppleRegister` `handlePhoneRegister` |
| `(auth)/forgot-password.tsx` | 2447 | L952866 | `ForgotPasswordScreen` + `handleSubmit` |
| `(auth)/login-otp.tsx` | 7592 | L1366343 | `LoginOtpScreen` + `requestOtp` `submitOtp` `handleResend` `onComplete` |
| `(auth)/reset-password-otp.tsx` | 7710 | L1403968 | `ResetPasswordOtpScreen` + `validate` `submit` `handleResend` |
| `(auth)/verify-email-otp.tsx` | 7711 | L1404901 | `VerifyEmailOtpScreen` + `submit` `handleResend` |
| `(auth)/phone-otp.tsx` | 7708 | L1400769 | `PhoneOtpScreen` + `handleSuccess` `handleSignOut` |

### 1.2 (tabs) 底部 Tab 组 —— 8 个

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `(tabs)/_layout.tsx` | 7977 | L1506383 | `TabLayout`、`IOSTabs`、`NativeTabBarTopTabSync`、`topTabFromSegments`；**5 个 tab 名**：`home`(L1506361) `course`(L1506365) `dictionary`(L1506369) `explore`(L1506373) `profile`(L1506377) |
| `(tabs)/(home)/_layout.tsx` | 7712 | L1404980 | `HomeLayout`（headerShown/title/headerTintColor/screenOptions，L1404918–1404954） |
| `(tabs)/(home)/index.tsx` | 7714 | L1407994 | **`DashboardScreen`** / `DashboardContent` / `computeUsageLevel` / `computeMission` / `missionHeroLevelKey` / `LearnQuotaLines` / `fetchDashboard`（L1408030 → `GET /api/dashboard`） |
| `(tabs)/course/_layout.tsx` | 8279 | L1758569 | `CourseLayout` |
| `(tabs)/course/index.tsx` | 8280 | L1759903 | **`CourseScreen`** / `CourseContent` / `CourseSkeletonHero` / `CourseSkeletonSheet`；数据层：`parseBootstrap` `parseContentEnvelope` `fetchCourseV3Bootstrap` `findUnit` `accessError` `openCourseV3Unit` `saveCourseV3Progress` `transcribeCourseV3Thai` `writeUnitCache` |
| `(tabs)/dictionary.tsx` | 8295 | L1767493 | **`DictionaryTab`** / `DictionaryTabScene` / `HistoryChip`；查词主页（含 `?tab=wordlists`、`?tab=wordlists&subTab=community` 参数，L2121128/L2121179） |
| `(tabs)/explore/_layout.tsx` | 8340 | L1795264 | `ExploreLayout` |
| `(tabs)/explore/index.tsx` | 8341 | L1796804 | **`ExploreScreen`** / `ExploreContent` / `AiToolRow` / `SectionHeading` / `SectionDivider` / `EntryTile`；`preloadTutor` |
| `(tabs)/profile.tsx` | 8356 | L1802102 | **`ProfileTab`**（`ProfileHubScreen`，L1802104 附近）→ 跳 `/learned-words`(L1802472) `/personal-info`(L1802643) |

### 1.3 根与学习容器（study / training）

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `_layout.tsx` | 8367 | L1809166 | **`RootLayout`** / `RootNavigator` / `AppContent` / `GlobalAiConsent` / `markNativeThemeSynced` / `applyNativeTheme` |
| `study/_layout.tsx` | 8851 | L2022236 | `StudyLayout`；嵌套屏 `index`(L2022143) + `session`(L2022157) |
| `study/index.tsx` | 8853 | L2023625 | **`StudyLandingScreen`**（学新词/复习首页）+ `LearnNotes` + `goSession`；**`/api/study/session/v3`**(L2024039/L2024213)、`/api/study/session`(L2026416/L2026704)、`/api/study/due-count`(L2022908)、`onPress`→`/study/session?mode=learn`(L1407351) / `?mode=review`(L1407221) |
| `study/session.tsx` | 8854 | L2032020 | **`StudySessionScreenInner`**（背单词/复习主会话）+ `restartSession` `switchDrillToNormal` `learnCardKey` `isDrillProExpired` `isLearnWordListBlocked` `fetchSession` `loadSession` `applyLoaded` `playAudio` `playTts` `stopTts` `onBeforeRecord` `onRecorded` `onBackPress`；结果页 **`StudySessionResult`**（L2032022 起） |
| `study/focus-practice.tsx` | 8852 | L2022683 | **`FocusPracticeScreen`** + `onSelectType` + `_selectFocusPracticeType`(L1413757，写 `/study/session?questionType=`) |

### 1.4 训练（字母/发音/声调/打字）—— training 组 11 个

`training/_layout.tsx` mod8872 L2047450 `TrainingLayout`；**嵌套屏 10 个**（L2047294–2047385）：
`initials` · `vowels` · `finals` · `letter-training` · `quiz` · `syllable` · `syllable-quiz` · `typing` · `basics` · `basics-drill`

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `training/initials.tsx` | 8927 | L2078488 | `InitialsTrainingScreen`（辅音）→ `POST /api/letter-training/result`(L2078977) |
| `training/vowels.tsx` | 8946 | L2095024 | `VowelsTrainingScreen`（元音）；`isTypingV3Level` |
| `training/finals.tsx` | 8921 | L2074082 | `FinalsTrainingScreen`（尾辅音）；跳 `/training/quiz`(L2074188) |
| `training/letter-training.tsx` | 8928 | L2080718 | `LetterTrainingScreen` + `LetterTrainingProgress` + `LetterTrainingQuestion` + `displayLetterIpa` `hasVisibleExampleDetails` `getCardAudioText` `consonantClassColor` |
| `training/quiz.tsx` | 8935 | L2083793 | `TrainingQuizScreen`（IPA 听辨填空：`IpaFillBlank` `renderMaskedIpa` `getThaiHighlightRanges` `getOptionStyle`） |
| `training/syllable.tsx` | 8943 | L2092373 | `SyllableTrainingScreen`（音节切分 UI：`SyllableSlicer` `syllableUnitMetrics` `PhoneToneRow` `resolveSilentLetterPositions` `toneColor`） |
| `training/syllable-quiz.tsx` | 8937 | L2086865 | `SyllableQuizScreen` + `fetchSession`；`POST /api/training/syllable/session`(L2085756 / L2092054)；跳 `/training/syllable-quiz`(L2092275) |
| `training/typing.tsx` | 8944 | L2094935 | `TypingTrainingScreen`（泰文打字训练；`onModeChange` `onStart` `onSubmit` `onScrollLayout`） |
| `training/basics.tsx` | 8900 | L2063536 | `BasicsScreen`（字母表/参考 3 段式：`ConsonantChart` `selectLetter` `submitSearch` `openRule` `onSegmentChange` `renderReferenceBody` `renderPracticeBody` `startGroupDrill` `onStartDrill`）→ `/training/basics-drill?kind=`(L2063144) `?kind=listen-consonant&group=`(L2063163) |
| `training/basics-drill.tsx` | 8873 | L2048648 | `BasicsDrillScreen` + `answer` `advance` `goNext` `skip` `restart` `applyMode` `optionById` `wordOptionById` |
| `training/letter-training.tsx` 之外的 IPA 训练 hook | 8922 | L2074615 | `IpaTrainingSetupScreen`（`useIpaTraining`；`/api/initials` `/api/vowels` `/api/finals` 全部 L2076207）+ `/training/session?`(L2075189) `/training/session`(L2075642) |

> 注：`/training/session`（L2075642）**没有对应的路由文件**，属「Web/教学路径」字面量，见 §5。

### 1.5 词典 / 生词本 / 词书

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `dictionary/_layout.tsx` | 8785 | L1980349 | `DictionaryLayout`；嵌套屏 `lookup`(L1980281) `name='lookup'` + `dictionary` 路由根(L1980284) |
| `dictionary/lookup.tsx` | 8786 | L1980569 | **`DictionaryLookupScreen`** / `PhoneLookup` / `onLookupLimitUpgrade`；`GET /api/study/learned?`(L1982097) |
| `learned-words.tsx` | 8787 | L1984930 | **`LearnedWordsScreen`**（已学词/熟练度网格）+ `LearnedWordItem` `LearnedWordDetail` `LearnedWordSenses` `LearnedPaneRow` `toggleKnown` `playEntry` `scrollEntryIntoView`；暂停/恢复：`suspendWord` `unsuspendWord` `suspendWords` `undoSuspendWords` `isWordNotSuspended` `suspendedWordUrl` → `/api/study/suspended-words`(L1984997/L1985011) `/api/study/suspended-words/{id}`(L1985121) |
| `word-lists/_layout.tsx` | 8995 | L2121116 | `WordListsLayout`（嵌套屏 `[id]` L2121065） |
| `word-lists/index.tsx` | 8996 | L2121167 | `WordListsIndexRedirect`（`/word-lists` 重定向壳） |
| `word-lists/public.tsx` | 8997 | L2121218 | `PublicWordListsRedirect`（公共词书重定向壳） |
| `word-lists/[id].tsx` | 8984 | L2112409 | **`WordListDetailScreen`**（词书详情/词表/批量标记）+ `RenameWordListModal` `toggleSelecting` `selectionFor` `toggleEntrySelected` `handleSelectAll` `knownToggleFor` `pickMenuIntent` `pickRowIntent` `rowLongPress` `renderPrimaryButton` |

### 1.6 课程 v3

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `course/_layout.tsx` | 8476 | L1846789 | `CourseLayout`（嵌套屏 `v3` L1846737） |
| `course/v3/_layout.tsx` | 8772 | L1968035 | `CourseV3Layout`；嵌套屏 `index`(L1967890, title `Course v3` L1967893) · `level/[levelId]`(L1967905) · `[unitId]/index`(L1967919) · `[unitId]/vocabulary`(L1967932) · `[unitId]/learn/[subOrder]`(L1967945) |
| `course/v3/index.tsx` | 8775 | L1968619 | `CourseV3IndexScreen`（v3 入口，重定向/选择） |
| `course/v3/level/[levelId].tsx` | 8776 | L1969574 | **`CourseV3LevelScreen`**（关卡/单元列表）+ `LevelUnitListPane` `UnitRow` `resolveLevelSelectedUnitId` `SelectedUnitPane` |
| `course/v3/level/[levelId]/vocabulary.tsx` | 8778 | L1972160 | **`CourseV3LevelVocabularyScreen`** + `LevelVocabularySplit` `backToUnitDetail` |
| `course/v3/[unitId]/index.tsx` | 8477 | L1847236 | **`CourseV3UnitScreen`**（单元详情；`leaveAfterPaywallDeclined`、`LessonLockedView` L1847238） |
| `course/v3/[unitId]/learn/[subOrder].tsx` | 8495 | L1857233 | **`CourseV3LearnScreen`**（课程学习主屏）+ `playAudio` `playTts` `stopTts` `requestTalkTimeReply` `backToUnit` `finishLesson` `goToSubLesson` `headerOnBack` |
| `course/v3/[unitId]/vocabulary.tsx` | 8770 | L1967175 | **`CourseV3UnitVocabularyScreen`** + `UnitVocabularyBody` `onToggle` |

课程数据层（非路由）：`/api/course/v3/progress`(L1760122/L1760680) · `/api/course/v3/units/`(L1760401) · `/api/course/v3/talk-time`(L1856557/L1925344) · `/api/course/evaluate`(L1952278/L1966827/L2036443)。

### 1.7 Cap Snap（拍照识词）/ Lens

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `cap/scan/[captureId].tsx` | 8470 | L1843984 | **`CapScanScreen`**（拍照识别结果）+ `handleDelete` `leave`；相机/OCR 层 mod7876 `CapCameraView`（`recognizeText` `getCameraPermissionStatus` `requestCameraPermission` `_normalizeOrientation`，`/api/cap/snap` L1457731、`/api/cap/enrich?globalWordId=` L1456226） |
| `cap/entry/[entryId].tsx` | 8456 | L1834008 | **`CapEntryScreen`**（`CapEntryDetail`）+ `pickTranslation` `pickExampleTrans` `confirmDeleteCapEntry` |
| `cap/gallery.tsx` | 8463 | L1839782 | **`CapGalleryScreen`** + `CapGalleryGrid` `GridCell` `GridSkeleton` `capEntryGloss` `openEntry` `openCapture` `deleteEntry` `deleteCapture` `openRowMenu` |

数据层：`/api/cap/snap` · `/api/cap/collect`(L1453477) · `/api/cap/entries?limit=`(L1451982) · `/api/cap/entries?entryId=`(L1452001/L1834168) · `/api/cap/usage`(L949250)；Lens 独立一套：`/api/lens/captures`(L1499857) `/api/lens/captures/{id}`(L1499971/L1500024) `/api/lens/sentence`(L1495688)。
卡片弹层：mod7885 `CapWordCardSheet`（L1464610 起）、任务书提到的 `CapWordCardSheetShellTsx` 同族。

### 1.8 AI 对话 / Tutor

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `tutor/_layout.tsx` | 8978 | L2103938 | `TutorDrawerLayout` + `drawerContent` + **`buildTutorWordPrompt`**（L2103746；中文提示词 L2103676–2103700、英文 L2103712–2103735） |
| `tutor/(chat)/_layout.tsx` | 8947 | L2095132 | `TutorChatLayout`（嵌套屏 `index` L2095075） |
| `tutor/(chat)/index.tsx` | 8948 | L2095770 | **`TutorRoute`**（聊天页）+ `ConversationHistoryDrawer` `ConversationHistoryList` `HistoryRow` `renderRightActions`；`GET /api/conversation/list?limit=`(L2095972) |
| `conversation.tsx` | 8475 | L1846694 | `ConversationRedirect`（旧路径转发） |
| `conversation-settings.tsx` | 8474 | L1846626 | **`ConversationSettingsScreen`** + `handleMemoryToggle` `handleLockedMemoryPress` |
| `conversation-custom-themes.tsx` | 8471 | L1845473 | **`ConversationCustomThemesScreen`** + `handleCreate` `handleDelete` `confirmDelete` `handleSelect` → `POST /api/conversation/scenarios/create`(L1844412) `/api/conversation/scenarios/{id}`(L1844575) |

对话数据层：`/api/ai/conversation/chat`(L1507972, `ConversationChat`) · `/api/conversation/{id}`(L1739936/L1740013) · `/api/conversation/scenarios`(L1740079) · `/api/conversation/upload`(L1511991) · `/api/conversation/file?key=`(L1742526) · `/api/chat`(L1565075, `HttpChatTransport`) · `/api/completion`(L1512957)。
恢复会话的 prompt 构造：L1784701 `/tutor?word=`（mod8319 `useDictionarySearch`）、L1466178 `/tutor?ask=`（mod7889 `buildTutorAskUrl`）。

### 1.9 听力 / 消息 / WebView

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `listen/index.tsx` | 8790 | L1986687 | **`ListenScreen`** + `ListenControls` `IconButton` `parseOptions` `goBack` `openPaywall` `onJumped`；数据层 mod7842：`/api/listen/units`(L1443702) `/api/listen/queue?`(L1443561/L1443636/L1443675) `/api/listen/progress`(L1443730) |
| `messages/index.tsx` | 8804 | L1998314 | **`MessagesScreen`**（站内信，原生列表 + web 面板）+ `pickActive` `paneWebPath`；列表/已读：`/api/messages`(L2005045) `/api/messages?cursor=`(L2005054) `/api/messages/{id}`(L2005458) `/api/messages/read-all`(L2005582)；未读数 hook `useUnreadMessagesCount`(L1048111→L1408111，`/api/messages/unread-count`) |
| `webview/_layout.tsx` | 8983 | L2104639 | `WebViewLayout`（嵌套屏 `[...slug]`） |
| `webview/[...slug].tsx` | 8982 | L2104530 | **`WebViewScreen`**（`AppWebView` / `needsExitConfirm`）；Web 内嵌页：`/webview/reading?from=course&unitId=`(L1864748)、`/webview/games/syllable-match?from=course&unitId=`(L1864788)、`/webview/messages/`(L1998025/L2005545)、`/webview/messages?id=`(L2104280) |
| — | 8806 | L2001753 | **`resolveWebPath` / `build` / `isAppReturnPath`**：Web 站路径⇄原生路由翻译层（`/course/[id]/learn/[subId]`、`/course/vocabulary/[unitId]`、`/settings/profile`、`/training/syllable` 等全部在此构造） |
| — | 7968 | L1503507 | **`mapWebHrefToMobileRoute`**：Web href → 移动端路由映射（`/course` `/course/v3` `/training/letter-training` `/settings` `/study` `/dictionary/lookup` `/subscription`，多处 L1503700） |

### 1.10 账户 / 订阅 / 设置 / 其它

| 路由文件 | mod | 行 | 组件/关键函数 |
|---|---|---|---|
| `subscription.tsx` | 8864 | L2040868 | **`SubscriptionScreen`** + `handleManageSubscription`；**RevenueCat `InternalPaywall`** + `createPurchaseLogicHandlers` `handlePerformPurchase` `handlePerformRestore` `resolveLogicResult` `onPurchaseCancelled` 等（L2040868 起）；Stripe 分支 `_presentStripePayment`(L1408314, `/api/stripe/create-checkout?`) |
| `personal-info.tsx` | 8817 | L2007748 | **`PersonalInfoScreen`** → `/api/auth/update-user`(L2007413) |
| `settings/_layout.tsx` | 8819 | L2008573 | **`SettingsLayout`** / `SettingsStackHost` / `SettingsSplitView`(L2008573 附近) / `rootPathOf` `rootRouteOf` `toExpandedStack` `toNarrowStack` `toNarrowRestoredStack`；`/settings/`(L2007832) `/settings/profile`(L2007916) `profile`(L2008443) `compliance`(L2008453) |
| `settings/index.tsx` | 8839 | L2017088 | `SettingsScreen` / `SettingsHome` |
| `settings/general.tsx` | 8833 | L2015329 | `SettingsGeneralScreen` + `GeneralSettingsSections` `onOpenThaiFont` |
| `settings/learning.tsx` | 8840 | L2017218 | `SettingsLearningScreen`（复习设置区块 `ReviewSection` `RowWithFootnote` `onChange`） |
| `settings/dictionary.tsx` | 8829 | L2013815 | `SettingsDictionaryScreen`（`DictionarySection`） |
| `settings/font.tsx` | 8832 | L2015208 | `SettingsFontScreen`（泰文字体；`errorKindOf`） |
| `settings/privacy.tsx` | 8844 | L2018507 | `SettingsPrivacyScreen`（`AiConsentSection`、`parseSenseScopes` `toggleSenseScope` `isSenseScopeLocked`） |
| `settings/compliance.tsx` | 8827 | L2013430 | `SettingsComplianceScreen`（`CnComplianceSection`、`getFeaturePromoLabel` `getFeaturePromoEndsAt` `isFeaturePromoActive`） |
| `settings/profile.tsx` | 8848 | L2021293 | `SettingsProfileScreen`（绑定微信/邮箱 OTP：`handleBindWechat` `sendBindEmailOtp` `verifyBindEmailOtp` `resetBindEmail` `mapEmailOtpError`）；`/api/user/delete-account`(L2021019) |
| `settings/help.tsx` | 8835 | L2015851 | `SettingsHelpScreen`（`AboutSection` `openStore` `backToLegacy` `getReleaseChannel`） |
| `question-showcase.tsx` | 8818 | L2007786 | `QuestionShowcaseRoute`（题型展示/调试页） |
| `thai-debug.tsx` | 8870 | L2047180 | `ThaiDebugScreen`（`ThaiRNTextMatrix` `LogPanel` `ProductionSurfaceMatrix` `displayThaiLetter`） |
| `dev/index.tsx` | 8780 | L1976378 | `DevToolsScreen`（`reloadAppAfterBackendSwitch` `getReleaseChannel`） |
| `dev/asr-test.tsx` | 8779 | L1974367 | `AsrTestScreen`（`/api/dev/asr-test` L1972620；跳 `/dev/asr-test` `/dev/recorder-test` `/dev/v3-showcase` L1975762/L1975846/L1975677） |
| `dev/recorder-test.tsx` | 8782 | L1978149 | `RecorderTestScreen`（`readWavSamples` `headRmsProfile`） |
| `dev/v3-showcase.tsx` | 8783 | L1979845 | `V3ShowcaseScreen`（`TonalSwatchText` `StaticAiContent`） |
| `dev/wide-probe.tsx` | 8784 | L1980207 | `WideProbe`（`tierOf` `CqBox`） |

---

## 2. 嵌套 Stack 屏名（`Stack.Screen` name 字面量）

| 容器 | 屏名（按出现顺序） | 证据行 |
|---|---|---|
| `(auth)/_layout` | `login` `register` `forgot-password` `verify-email-otp` `login-otp` `reset-password-otp` (＋`phone-otp` 语义见 L369228/L369290) | L369356–369410 |
| `(tabs)/_layout` | tab: `home` `course` `dictionary` `explore` `profile` | L1506361–1506377 |
| `dictionary/_layout` | `lookup`(name) + 根 `dictionary` | L1980281/L1980284 |
| `study/_layout` | `index` `session` | L2022143/L2022157 |
| `training/_layout` | `initials` `vowels` `finals` `letter-training` `quiz` `syllable` `syllable-quiz` `typing` `basics` `basics-drill` | L2047294–2047385 |
| `course/_layout` | `v3` | L1846737 |
| `course/v3/_layout` | `index` · `level/[levelId]` · `[unitId]/index` · `[unitId]/vocabulary` · `[unitId]/learn/[subOrder]` | L1967890–1967945 |
| `settings/_layout` | `index`(L2007858) + `profile`(L2008443) + `compliance`(L2008453) + 通过 `rootPathOf` 派生 `/settings/*` 全部子页 | L2007832–2008453 |
| `tutor/_layout` | drawer（`drawerContent` `drawerType: slide` `drawerPosition: left`） | L2103832–2103854 |
| `tutor/(chat)/_layout` | `index` | L2095075 |
| `word-lists/_layout` | `[id]` | L2121065 |
| `webview/_layout` | `[...slug]` | L2104530 起 |

---

## 3. 功能模块地图（按业务归类）

> 每格：入口路由 → 主要页面组件 → 主要 API → 关键行号

### 3.1 学习 / 背单词（学新词）— **核心**
- 入口：tab `home`(`DashboardScreen`) → `/study`(`StudyLandingScreen`) → `/study/session?mode=learn`；也支持 `/study/focus-practice?questionType=` 直达专项
- 组件：`StudyLandingScreen`(mod8853 L2023625)、`StudySessionScreenInner`(mod8854 L2032020)、`StudySessionResult`(L2032022 起)、`FocusPracticeScreen`(mod8852 L2022683)、`LearnNotes`、`LearnShadowCard`（A 路已定位 L2,037,062）、`learnCardKey`
- API：`GET /api/study/session/v3`(L2024039/L2024213) · `POST /api/study/session`(L2026416/L2026704) · `GET /api/study/due-count`(L2022908) · `GET /api/study/daily-usage`(L949655) · `PUT /api/study/current-word-list`(L1443141) · `GET /api/study/word-lists`(L935063)
- 详情契约见 `shared/R2_contract.md`；判分 `gradeAnswer` L2,050,151

### 3.2 复习（Review）— **核心**
- 入口：`/study/session?mode=review`(L1407221) · dashboard 卡片(onPress L1406036/L1407351) · `/study/focus-practice`
- 组件：同 3.1（`StudySessionScreenInner` 按 `mode` 分支）+ `MasteryGrid`（A 路 L2,076,253，熟练度网格）
- API：`/api/study/session/v3?mode=review`（L2024039 同函数，mode 由路由参数注入）；`/api/study/due-count`
- 复习相关设置：`settings/learning.tsx`（`ReviewSection` L2017218 起）；埋点 `focus_question_type`（见 R2）

### 3.3 词典（查词 / 翻译 / 反查）
- 入口：tab `dictionary`(`DictionaryTab` mod8295) · `/dictionary/lookup`(`DictionaryLookupScreen` mod8786) · 悬浮球 `FloatingDictionaryButton`(mod8401，跳 `/training` `/word-lists`，L1816913)
- API：`/api/dictionary/lookup-v2`(L908647) `/api/dictionary/batch`(L1494996) `/api/dictionary/save`(L908661/L908685) `/api/dictionary/usage`(L908534/L908540) `/api/dictionary/suggest?q=`(L1475393/L1783787) `/api/dictionary/reverse-lookup`(L905936) `/api/dictionary/analysis`(L906493) `/api/dictionary/analysis-stream`(L906231) `/api/dictionary/translate`(L906747) `/api/dictionary/translate-text`(L1786423) `/api/dictionary/translate-explain`(L1786738) `/api/dictionary/word-lists`(L1780173)
- 组件：`TranslateScreenContent`(mod8323)、`CapCorrectionSheet`(mod7906)

### 3.4 词书 / 生词本
- 入口：`/word-lists`(重定向壳) · `/word-lists/public`(重定向壳) · `/word-lists/[id]`(`WordListDetailScreen` mod8984) · `/learned-words`(`LearnedWordsScreen` mod8787) · tab `dictionary?tab=wordlists`(L2121128) 与 `&subTab=community`(L2121179)
- API（mod7842 数据层 L1443303 起）：`GET /api/word-lists`(L1443188/L1443215) · `POST /api/word-lists` · `/api/word-lists/{id}`(L1443200/L1443234/L2105285/L2107648) · `/api/word-lists/public`(L1443037) · `/api/word-lists/public?tab=official&limit=100`(L1790839) · `/api/word-lists/search?search=`(L1793884) · `/api/study/word-lists` · `/api/study/current-word-list` · 订阅/退订：`POST /api/subscriptions?wordListId=`(L1443086) · `GET /api/subscriptions/impact?wordListId=`(L1792670)
- 组件：`WordbookSwitcher`(mod7846 L1445158 `CurrentWordbookRow`)、`useStudyWordLists`(mod7841 L1443010)、`OfficialContent`(mod8330 `WordListScreen` L1790740)、`CommunityContent`(mod8338 L1793793)、`WordSearchResults`、`WordListRowSkeleton`(mod8337)
- 生词本暂停：`/api/study/suspended-words`(L1984997/L1985011) `/api/study/suspended-words/{id}`(L1985121)

### 3.5 课程（Course v3）
- 入口：tab `course`(`CourseScreen` mod8280) → `/course/v3`(`CourseV3IndexScreen`) → `/course/v3/level/[levelId]`(`CourseV3LevelScreen`) → `/course/v3/[unitId]`(`CourseV3UnitScreen`) → `/course/v3/[unitId]/learn/[subOrder]`(`CourseV3LearnScreen`)；词汇：`/course/v3/[unitId]/vocabulary`、`/course/v3/level/[levelId]/vocabulary`
- API：`/api/course/v3/progress`(L1760122/L1760680) `/api/course/v3/units/{id}`(L1760401) `/api/course/v3/talk-time`(L1856557/L1925344) `/api/course/evaluate`(L1952278/L1966827/L2036443)
- 缓存：`course-v3:trainer-artifacts:<id>`（R2 已证）；`writeUnitCache`(mod8280 内)
- 语音：`transcribeCourseV3Thai` → `/api/thai/transcribe`(L1493883/L2072083)、`/api/tts`、`/api/tts/invalidations`

### 3.6 听力（Listen）
- 入口：`/listen`(`ListenScreen` mod8790 L1986687)；也由 `/listen`(L1416719, mod7740 `start`) 触发
- 组件：`ListenControls`、`IconButton`、`playAudio`/`playTts`/`stopTts`（共享）
- API：`/api/listen/units`(L1443702) `/api/listen/queue?`(L1443561/1443636/1443675) `/api/listen/progress`(L1443730)
- 本地设置：`listen-settings-store`(v1)（R2）

### 3.7 发音 / 声调训练
- 入口：`/training/initials` `/training/vowels` `/training/finals` `/training/letter-training` `/training/quiz` + `IpaTrainingSetupScreen`(mod8922 L2074615)
- 组件：`InitialsTrainingScreen` `VowelsTrainingScreen` `FinalsTrainingScreen` `LetterTrainingScreen` `TrainingQuizScreen` `IpaFillBlank` `PhoneToneRow` `toneColor`
- API：`/api/initials` `/api/vowels` `/api/finals`（同 L2076207）· `/api/letter-training/result`(L2078977) · `/api/thai/transcribe`(L2072083) · `/api/pronunciations`(L2036728) `/api/pronunciations/{id}`(L2038222/L2038346/L2038587) `/api/pronunciations?globalWordId=`(L2037807)（用户发音投稿/点赞/举报：`UserPronunciationsSheet` mod8859、`/api/user/blocks` L2038471）

### 3.8 打字训练
- 入口：`/training/typing`(`TypingTrainingScreen` mod8944 L2094935)
- API：`/api/training/typing/v3/session?level=`（字符串表命中，见 EVIDENCE）
- 相关：`isTypingV3Level`(L2094935 模块内)

### 3.9 音节 / 声调切分训练
- 入口：`/training/syllable`(`SyllableTrainingScreen` mod8943 L2092373)、`/training/syllable-quiz`(`SyllableQuizScreen` mod8937 L2086865)
- 组件：`SyllableSlicer` `syllableUnitMetrics` `resolveSilentLetterPositions` `withBase`
- API：`POST /api/training/syllable/session`(L2085756/L2092054)
- 小游戏（WebView）：`/webview/games/syllable-match?from=course&unitId=`(L1864788)

### 3.10 基础字母表（Basics 参考/操练）
- 入口：`/training/basics`(`BasicsScreen` mod8900 L2063536)、`/training/basics-drill?kind=&group=`(`BasicsDrillScreen` mod8873 L2048648)
- 入口参数：`/training/basics?from=`(L1444103) `?seg=practice`(L1798057)；`kind=listen-consonant&group=`(L2063163)
- 组件：`ConsonantChart` `LetterCell` `optionById` `wordOptionById`

### 3.11 Cap Snap 拍照识词 / Lens
- 入口：相机（mod7876 `CapCameraView`）→ `/cap/scan/[captureId]`(`CapScanScreen`) → `/cap/entry/[entryId]`(`CapEntryScreen`) → `/cap/gallery`(`CapGalleryScreen`)
- API：`/api/cap/snap`(L1457731) `/api/cap/enrich?globalWordId=`(L1456226) `/api/cap/collect`(L1453477) `/api/cap/entries?limit=`(L1451982) `/api/cap/entries?entryId=`(L1452001/L1834168) `/api/cap/usage`(L949250)
- Lens 支线：`/api/lens/captures`(L1499857) `/api/lens/captures/{id}`(L1499971/L1500024) `/api/lens/captures?`(L1499928) `/api/lens/sentence`(L1495688)（`useLensWordBriefs` mod7944 / `useLensSentence` mod7946）
- UI：`CapWordCardSheet`(mod7885 L1464610)、`CapCorrectionSheet`(mod7906)

### 3.12 AI 对话 / Tutor
- 入口：tab `explore`(`ExploreScreen` → `AiToolRow` / `preloadTutor`) · `/tutor`(`TutorRoute`, drawer) · `/tutor?ask=`(L1466178) · `/tutor?word=`(L1784701, `buildTutorWordPrompt` L2103746) · `/conversation`(重定向) · `/conversation-settings` · `/conversation-custom-themes`
- API：`/api/ai/conversation/chat`(L1507972) `/api/conversation/{id}`(L1739936/L1740013) `/api/conversation/list?limit=`(L2095972) `/api/conversation/scenarios`(L1740079) `/scenarios/create`(L1844412) `/api/conversation/upload`(L1511991) `/api/conversation/file?key=`(L1742526) `/api/chat`(L1565075) `/api/completion`(L1512957) `/api/dictionary/analysis`（AI 解释）
- 设置：`conversation-settings` store（`playbackRate/style/autoPlay/studyThaiMemoryEnabled/hasSeenStudyThaiMemoryBadge`，R2）；`custom-theme-favorites`
- 额度/网关：mod7984 → `/v1/credits`(L1571082) `/v1/generation?id=`(L1571911) `/v1/report?`(L1571523)

### 3.13 统计 / 仪表盘
- 入口：tab `home` → `DashboardScreen`(mod7714 L1407994)；`/v1/...` 计费报表不属此类
- API：`GET /api/dashboard`(L1408030 `fetchDashboard`) · `/api/statistics`(L1804727 `useProfileStats`) · `/api/study/daily-usage`(L949655) · `/api/messages/unread-count`(L1408111)
- 组件：`computeUsageLevel` `computeMission` `missionHeroLevelKey` `LearnQuotaLines`、`ProfileTab` 内 `useProfileStats`

### 3.14 排行榜
- 入口：`LeaderboardPreview`(mod7846 L1445286) —— 在 dashboard/词书页内嵌（**独立路由待验证**）
- API：`GET /api/leaderboard?type=weekly&limit=`(L1445286)；签名强制清单含 `/api/leaderboard`(L799467)

### 3.15 账户 / 订阅 / 支付
- 入口：`/subscription`(`SubscriptionScreen` mod8864) · `(auth)/*` 全套 · `/personal-info` · `settings/profile`
- 支付：RevenueCat（`InternalPaywall`、`createPurchaseLogicHandlers` L2040868 起；`RevenueCatUI.bundle` 43 语言）· Stripe（`/api/stripe/create-checkout?` L1408314、`/api/stripe/status`、`/api/stripe/mobile-callback`、`/api/stripe/webhook`）· Apple IAP（`/api/iap/apple/verify` L936079、`/api/iap/apple/account-token` L935919、`/api/iap/apple/notifications`）· 微信/支付宝（`/api/wechat/webhook`、`/api/alipay/webhook`）
- 其它：`/api/subscription/sync`(L1408863) · `/api/referral/code`(L1803443) `/api/referral/apply`(L691941) `/api/referral/validate?code=`(L1400191) · `/api/promo/active`(L1413497) · `/api/feature-promos`(L2012974) · `/api/user/delete-account`(L2021019) · `/api/user/preferences`(L908746/L908759) · `/api/user/ai-consent`(L904820/L904920/L905036) · `/api/announcements/`、`/api/surveys/?token=`(L731247)
- better-auth 端点族（`/api/auth/*`）：`sign-in/email` `sign-in/email-otp` `sign-in/phone-number` `sign-up/email` `email-otp/request-email-change` `email-otp/verify-email` `phone-number/update` `phone-number/verify` `change-email` `change-password` `link-social` `two-factor/*` `organization/*` `jwks` `get-session` `revoke-session` `multi-session/set-active`（全部来自 strings.tsv 的 Identifier/String 常量，基址 `/api/auth`，L540450/L540580/L541261/L560855）

### 3.16 设置
- 入口：tab `profile` → `/settings`(mod8819 `SettingsLayout`/`SettingsStackHost`)；子页 `general` `learning` `dictionary` `font` `privacy` `compliance` `profile` `help` `index`
- 存储：`locale-store` `theme-store` `ui-store` `thai-font-store` `dictionary-ui-store` `ai-consent-store` `cn-privacy-consent` `announcement-store` `edition-banner-dismissed-v1`（R2 §4）
- API：`/api/app/config`(L799472) `/api/app/version?channel=`(L1815531) `/api/updates/manifest` `/api/health` `/api/feedback`(L1776342) `/api/feature-promos` `/api/promo/active`

### 3.17 站内信 / 公告
- 入口：`/messages`(`MessagesScreen` mod8804)、dashboard 铃铛（`useUnreadMessagesCount`）
- API：`/api/messages` `/api/messages?cursor=` `/api/messages/{id}` `/api/messages/read-all` `/api/messages/unread-count`
- 公告跳转：`_navigateAnnouncementCta`(mod7966，跳 `/subscription` L2011434)

### 3.18 WebView / 内嵌 Web
- 入口：`/webview/[...slug]`(`WebViewScreen` mod8982)、`WebViewLayout`(mod8983)
- 关键函数：`buildWebViewFetchPatchSource`（注入 fetch 补丁以带签名）、`buildThaiFontSyncScript`、`AppWebView`、`goBack`、`requestExit`、`needsExitConfirm`（同模块内，见 EVIDENCE）
- 站内页面：`/reading/...`(L1998487 `isReadingPath`)、`/webview/reading?from=course&unitId=`、`/webview/games/syllable-match?…`、`/webview/messages/`、`/messages?id=`(L2104280)
- 法律页：`/zh/legal/cn/privacy`(L1367250)、`/zh/legal/cn/terms`(L1367257)

### 3.19 开发/调试（生产包内仍存在）
- `/dev` `DevToolsScreen`（后端切换 + reload）、`/dev/asr-test`、`/dev/recorder-test`、`/dev/v3-showcase`、`/dev/wide-probe`、`/thai-debug`、`/question-showcase`
- 触发入口：`handleVersionTap`(mod8821 L2010585，连续点击版本号进 `/dev`)

---

## 4. 路由参数与深链（已从字面量确认）

| 目标 | 参数 | 行号 |
|---|---|---|
| `/study/session` | `mode=learn` / `mode=review` / `questionType=`(focus) | L1406036 L1407221 L1407351 L1413757 L1413771 |
| `/study/focus-practice` | （进入后选 `questionType`） | L1413920 |
| `/training/basics` | `from=` `seg=practice` | L1444103 L1798057 |
| `/training/basics-drill` | `kind=` / `kind=listen-consonant&group=` | L2063144 L2063163 |
| `/training/session` | `?`（`useIpaTraining`） | L2075189 L2075190+ L2075642 |
| `/training/typing` | 由 `/api/training/typing/v3/session?level=` 传 level | strings.tsv |
| `/dictionary` (tab) | `tab=wordlists` / `subTab=community` | L2121128 L2121179 |
| `/tutor` | `ask=` / `word=` | L1466178 L1784701 |
| `/messages` | `id=` | L2104280 |
| `/cap/gallery` | `?`（带初始选中） | L950536 L1451354 |
| `/webview/reading` | `from=course&unitId=` | L1864748 |
| `/webview/games/syllable-match` | `from=course&unitId=` | L1864788 |
| `/subscription` | 公告/降级入口 | L2011434 |
| `/v1/products?id=` 等 | RevenueCat/网关内部 | L948817 L948867 |

---

## 5. 澄清：非 expo-router 路由的「路径」字面量

| 字面量 | 真身 | 证据 |
|---|---|---|
| `/course/[id]` `/course/[id]/learn/[subId]` `/course/[id]/vocabulary` `/course/learn/[subId]` `/course/vocabulary/[unitId]` | **Web 站路由 → 原生路由翻译**（`resolveWebPath` / `build`，mod8806），并非 App 内真实文件 | L2002454 L2002478 L2002499 L2002639 L2002677 |
| `/training/session` | Web/教学路径（`useIpaTraining` 内构造） | L2075642 |
| `/v1/credits` `/v1/generation?id=` `/v1/report?` `/v1/subscribers` `/v1/receipts` `/v1/products/` `/v1/events` | **Vercel AI Gateway / 计费内部 API** | L1571082 L1571911 L1571523 L886464 L887060 L948817 L889322 |
| `/api/*` | 业务 API（签名强制，见 R2_contract） | 170 处，`_nav_groups.txt` |
| `/settings/learned-words` `/learned-words` | 同一页面（`/learned-words` 为原生路由；带 `/settings/` 前缀者在 `resolveWebPath` 映射表内） | L1802472 L2002362 |

---

## 6. 证据强度分级

| 结论 | 强度 | 依据 |
|---|---|---|
| 80 个路由文件清单 | **确定** | `require.context` 上下文对象的 80 个 key（L368097–369137）+ 80 项依赖数组（L369171），一一对应 |
| 路由→Metro 模块号→组件名 | **确定** | 模块注册三行式（`__d`）严格匹配；`// Original name:` 原名保留 |
| 5 个 tab | **确定** | L1506361–1506377 连续 5 个字面量 |
| 各 layout 的 `Stack.Screen name` | **确定** | 布局模块内 `['name']=` 赋值 + 字面量 |
| 主要 API 端点归属到模块/函数 | **高**（函数名为近似归属：取命中行前最近 `// Original name:`） | `navscan.py` 输出 429 条命中 |
| 页面组件名与路由文件的对应 | **高** | 每个路由模块内仅 1 个 default 导出（`get` getter + `default`），组件名唯一 |
| `/training/session` 是否真实路由 | **待验证** | 无对应路由文件，疑为 Web 路径或旧路由 |
| 排行榜独立页面 | **待验证** | 仅见 `LeaderboardPreview` 组件（L1445286），无路由文件 |
| `study/session` 内部各题型分支（听音辨意/看词选义/拼写/语境） | **待验证**（R2 已部分覆盖） | 需读 mod8854 全文 |
| `CapWordCardSheetShellTsx` | **待验证**（A 路命名，未在 `Original name` 中复核到） | 见 EVIDENCE §7 |
