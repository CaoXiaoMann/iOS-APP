# EVIDENCE.md — 第 3 轮 A3 路（全 App 路由/模块地图）证据摘录

全部行号对应 `/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行）。
`mod####` = Metro 模块号（`__d(factory, id, deps)` 的 id）。
复现命令均在 `/var/minis/workspace/StudyThai/decomp/R3_map/` 下执行。

---

## A. 路由表是怎么拿到的（决定性的 3 条证据）

### A1. `require.context('./app')` 的 80 个 key

expo-router 在 Metro 下用 `require.context` 收集 `app/` 下全部路由文件。Hermes 反编译后表现为一个
`metroContext` 模块（mod1080），其 exports 上有 80 个 getter key，按字典序排列，值 = `require(depMap[i])`：

```
L368097:        r3['./(auth)/_layout.tsx'] = r2;
L368110:        r3['./(auth)/forgot-password.tsx'] = r2;
L368123:        r3['./(auth)/login-otp.tsx'] = r2;
L368136:        r3['./(auth)/login.tsx'] = r2;
L368149:        r3['./(auth)/phone-otp.tsx'] = r2;
L368162:        r3['./(auth)/register.tsx'] = r2;
L368175:        r3['./(auth)/reset-password-otp.tsx'] = r2;
L368188:        r3['./(auth)/verify-email-otp.tsx'] = r2;
L368201:        r3['./(tabs)/(home)/_layout.tsx'] = r2;
L368214:        r3['./(tabs)/(home)/index.tsx'] = r2;
L368227:        r3['./(tabs)/_layout.tsx'] = r2;
L368240:        r3['./(tabs)/course/_layout.tsx'] = r2;
L368253:        r3['./(tabs)/course/index.tsx'] = r2;
L368266:        r3['./(tabs)/dictionary.tsx'] = r2;
L368279:        r3['./(tabs)/explore/_layout.tsx'] = r2;
L368292:        r3['./(tabs)/explore/index.tsx'] = r2;
L368305:        r3['./(tabs)/profile.tsx'] = r2;
L368318:        r3['./_layout.tsx'] = r2;
L368331:        r3['./cap/entry/[entryId].tsx'] = r2;
L368344:        r3['./cap/gallery.tsx'] = r2;
L368357:        r3['./cap/scan/[captureId].tsx'] = r2;
L368370:        r3['./conversation-custom-themes.tsx'] = r2;
L368383:        r3['./conversation-settings.tsx'] = r2;
L368396:        r3['./conversation.tsx'] = r2;
L368409:        r3['./course/_layout.tsx'] = r2;
L368422:        r3['./course/v3/[unitId]/index.tsx'] = r2;
L368435:        r3['./course/v3/[unitId]/learn/[subOrder].tsx'] = r2;
L368448:        r3['./course/v3/[unitId]/vocabulary.tsx'] = r2;
L368461:        r3['./course/v3/_layout.tsx'] = r2;
L368474:        r3['./course/v3/index.tsx'] = r2;
L368487:        r3['./course/v3/level/[levelId].tsx'] = r2;
L368500:        r3['./course/v3/level/[levelId]/vocabulary.tsx'] = r2;
L368513:        r3['./dev/asr-test.tsx'] = r2;
L368526:        r3['./dev/index.tsx'] = r2;
L368539:        r3['./dev/recorder-test.tsx'] = r2;
L368552:        r3['./dev/v3-showcase.tsx'] = r2;
L368565:        r3['./dev/wide-probe.tsx'] = r2;
L368578:        r3['./dictionary/_layout.tsx'] = r2;
L368591:        r3['./dictionary/lookup.tsx'] = r2;
L368604:        r3['./learned-words.tsx'] = r2;
L368617:        r3['./listen/index.tsx'] = r2;
L368630:        r3['./messages/index.tsx'] = r2;
L368643:        r3['./personal-info.tsx'] = r2;
L368656:        r3['./question-showcase.tsx'] = r2;
L368669:        r3['./settings/_layout.tsx'] = r2;
L368682:        r3['./settings/compliance.tsx'] = r2;
L368695:        r3['./settings/dictionary.tsx'] = r2;
L368708:        r3['./settings/font.tsx'] = r2;
L368721:        r3['./settings/general.tsx'] = r2;
L368734:        r3['./settings/help.tsx'] = r2;
L368747:        r3['./settings/index.tsx'] = r2;
L368760:        r3['./settings/learning.tsx'] = r2;
L368773:        r3['./settings/privacy.tsx'] = r2;
L368786:        r3['./settings/profile.tsx'] = r2;
L368799:        r3['./study/_layout.tsx'] = r2;
L368812:        r3['./study/focus-practice.tsx'] = r2;
L368825:        r3['./study/index.tsx'] = r2;
L368838:        r3['./study/session.tsx'] = r2;
L368851:        r3['./subscription.tsx'] = r2;
L368864:        r3['./thai-debug.tsx'] = r2;
L368877:        r3['./training/_layout.tsx'] = r2;
L368890:        r3['./training/basics-drill.tsx'] = r2;
L368903:        r3['./training/basics.tsx'] = r2;
L368916:        r3['./training/finals.tsx'] = r2;
L368929:        r3['./training/initials.tsx'] = r2;
L368942:        r3['./training/letter-training.tsx'] = r2;
L368955:        r3['./training/quiz.tsx'] = r2;
L368968:        r3['./training/syllable-quiz.tsx'] = r2;
L368981:        r3['./training/syllable.tsx'] = r2;
L368994:        r3['./training/typing.tsx'] = r2;
L369007:        r3['./training/vowels.tsx'] = r2;
L369020:        r3['./tutor/(chat)/_layout.tsx'] = r2;
L369033:        r3['./tutor/(chat)/index.tsx'] = r2;
L369046:        r3['./tutor/_layout.tsx'] = r2;
L369059:        r3['./webview/[...slug].tsx'] = r2;
L369072:        r3['./webview/_layout.tsx'] = r2;
L369085:        r3['./word-lists/[id].tsx'] = r2;
L369098:        r3['./word-lists/_layout.tsx'] = r2;
L369111:        r3['./word-lists/index.tsx'] = r2;
L369124:        r3['./word-lists/public.tsx'] = r2;
```

复现：`python3 strs.py 368090 369140 4 | rg '^\./'` 或直接
`rg -n -o "'\./[^']*\.tsx'" decompiled.js | wc -l` → **80**。

### A2. 依赖数组 = 80 个路由模块 id（顺序与 key 一致）

```
L369154:    r8 = 1080;
L369155:    r7 = [1081, 2447, 7592, 7597, 7708, 7709, 7710, 7711, 7712, 7714, 7977, 8279, 8280,
                 8295, 8340, 8341, 8356, 8367, 8456, 8463, 8470, 8471, 8474, 8475, 8476, 8477,
                 8495, 8770, 8772, 8775, 8776, 8778, 8779, 8780, 8782, 8783, 8784, 8785, 8786,
                 8787, 8790, 8804, 8817, 8818, 8819, 8827, 8829, 8832, 8833, 8835, 8839, 8840,
                 8844, 8848, 8851, 8852, 8853, 8854, 8864, 8870, 8872, 8873, 8900, 8921, 8927,
                 8928, 8935, 8937, 8943, 8944, 8946, 8947, 8948, 8978, 8982, 8983, 8984, 8995,
                 8996, 8997];
L369156:    r7 = r10.bind(r2)(r9, r8, r7);
```

getter 体（说明「key 顺序 i ↔ depMap[i]」）：

```
L368099:        r2['get'] = r7;
L368100:        r3['./(auth)/_layout.tsx'] = r2;      → i=0
L368113:        r3['./(auth)/forgot-password.tsx'] = r2;  → i=1
...
（每个 getter 内 `r0 = <i>; r1 = r1[r0]; require(r1)`）
```

⇒ `'./(auth)/_layout.tsx'`(i=0) ↔ `1081`，`'./word-lists/public.tsx'`(i=79) ↔ `8997`。**一一对应，无缺口。**

### A3. 模块注册三行式（用于把 id 还原成行号+原名）

`decompiled.js` 里每个 Metro 模块的注册形如：

```
    r9  = function(a0,a1,a2,a3,a4,a5,a6){ ... // Original name: <组件名> ... };   ← factory
    r8  = <moduleId>;
    r7  = [<depId>, ...]      // 或 r5 = new Array(0)
    r7  = r10.bind(r2)(r9, r8, r7);
```

⚠️ 关键坑：**factory 在注册三行式之前**。所以「某 `// Original name:` 属于哪个 id」必须按
「上一个注册行 → 本注册行」的区间归属，而不是「本注册行之后」。工具 `modtable.py` 已按此实现。
只匹配 `r8/r7/r10` 固定寄存器会漏 60%（本 bundle 共 **8,999** 个模块），必须同时接受
`[..]` 与 `new Array(N)` 两种依赖形态（`modtable.py` 的 `depre`）。

---

## B. Tab 栏（5 个）

```
L1506359:        r1['home'] = r3;
L1506363:        r1['course'] = r3;
L1506367:        r1['dictionary'] = r3;
L1506371:        r1['explore'] = r3;
L1506375:        r1['profile'] = r3;
```

（位于 mod7977 = `(tabs)/_layout.tsx`，组件 `TabLayout` / `IOSTabs` / `NativeTabBarTopTabSync` / `topTabFromSegments`）

## C. 各 layout 的 `Stack.Screen name`

### C1. `(auth)/_layout.tsx`（mod1081，bind L369496）
```
L369278:        '/(tabs)/(home)'
L369289:        '/(auth)/phone-otp'
L369290:        'pathname'
L369306:        '/(auth)/login'
L369356:        'login'
L369370:        'register'
L369380:        'forgot-password'
L369390:        'verify-email-otp'
L369400:        'login-otp'
L369410:        'reset-password-otp'
L369233:        '(auth)'
L369228:        'phone-otp'      ← 守卫：segments 末段 === 'phone-otp'
```
（守卫逻辑可见 `requiresPhoneBinding` 引用，见 `loc.py "'/(auth)/phone-otp'"`）

### C2. `dictionary/_layout.tsx`（mod8785，bind L1980349）
```
L1980281:        'lookup'      ← name
L1980282:        'name'
L1980284:        'dictionary'
```

### C3. `study/_layout.tsx`（mod8851，bind L2022236）
```
L2022143:        'index'
L2022157:        'session'
```

### C4. `training/_layout.tsx`（mod8872，bind L2047450）—— 10 屏
```
L2047294: initials   L2047305: vowels   L2047315: finals   L2047325: letter-training
L2047335: quiz       L2047345: syllable L2047355: syllable-quiz L2047365: typing
L2047375: basics     L2047385: basics-drill
```

### C5. `course/_layout.tsx`（mod8476，bind L1846789）
```
L1846737:        'v3'
```

### C6. `course/v3/_layout.tsx`（mod8772，bind L1968035）—— 5 屏
```
L1967890:        'index'
L1967893:        'Course v3'          ← title
L1967905:        'level/[levelId]'
L1967919:        '[unitId]/index'
L1967932:        '[unitId]/vocabulary'
L1967945:        '[unitId]/learn/[subOrder]'
```

### C7. `settings/_layout.tsx`（mod8819，bind L2008573）
```
L2007832:        '/settings/'
L2007858:        'index'
L2007916:        '/settings/profile'
L2008293:        'Settings'
L2008325:        'split'
L2008443:        'profile'
L2008453:        'compliance'
```
（`SettingsLayout` / `SettingsStackHost` / `SettingsSplitView` / `rootPathOf` / `rootRouteOf` /
`toExpandedStack` / `toNarrowStack` / `toNarrowRestoredStack` / `screenLayout`）

### C8. `tutor/_layout.tsx`（mod8978，bind L2103938）——抽屉
```
L2103676..2103700  中文提示词：'我想学习泰语单词 ' '已知释义：' '发音：' '请直接从这个词开始，不要问我要学哪个词。'
L2103712..2103735  英文提示词：'I want to learn the Thai word ' 'Known meaning: ' 'Pronunciation: ' 'Start directly with this word; do not ask which word I mean.'
L2103746:        'buildTutorWordPrompt'
L2103832:        'drawerContent'
L2103833:        'drawerType' / 'slide' / 'drawerPosition' / 'left'
```

### C9. `tutor/(chat)/_layout.tsx`（mod8947，bind L2095132）
```
L2095075:        'index'
```

### C10. `word-lists/_layout.tsx`（mod8995，bind L2121116）
```
L2121065:        '[id]'
```

---

## D. 学习 / 复习（核心）证据

### D1. 会话页与两个 mode 的入口
```
L1406036:  '/study/session?mode=learn'   (mod7713 fn=onPress)
L1407221:  '/study/session?mode=review'  (mod7713 fn=onPress)
L1407351:  '/study/session?mode=learn'
L2086612:  '/study/session?mode=learn'   (mod8937 fn=onPress)
L1413757:  '/study/session?questionType='   (mod7731 fn=_selectFocusPracticeType)
L1413771:  '/study/session?questionType='   (同上，第二处赋值)
L1413920:  '/study/focus-practice'          (mod7731 fn=FocusPracticeCard)
```

### D2. 主会话模块（mod8854 = `study/session.tsx`，bind L2032020）内的原始名
```
StudySessionScreenInner · StudySessionResult · restartSession · switchDrillToNormal
learnCardKey · isDrillProExpired · isLearnWordListBlocked · fetchSession · loadSession ·
applyLoaded · playAudio · playTts · stopTts · onBeforeRecord · onRecorded · onBackPress
```

### D3. Study API 调用点
```
L2024039:  '/api/study/session/v3?'   (mod8853 fn=StudySessionScreenInner)
L2024213:  '/api/study/session/v3'    (mod8853 fn=get → useQuery fetcher)
L2026416:  '/api/study/session'       (mod8853 fn=handleAnswer)   ← 提交作答
L2026704:  '/api/study/session'       (mod8853 fn=handleAnswer)   ← 第二处（乐观/重试分支）
L2022908:  '/api/study/due-count'     (mod8852 fn=StudyLandingScreen)
L949655:   '/api/study/daily-usage'   (mod2435 fn=fetcher)
L1443141:  '/api/study/current-word-list'  (mod7841 ← 实为 mod7842 fn=_setCurrentWordList)
L935063:   '/api/study/word-lists'    (mod2410 fn=fetchWordLists)
L1982097:  '/api/study/learned?'      (mod8786 fn=LearnedWordsScreen)
L1984997/L1985011: '/api/study/suspended-words'  (mod8787 fn=suspendWords)
L1985121:  '/api/study/suspended-words/'         (mod8787 fn=suspendedWordUrl)
```

### D4. 已学词/熟练度（复习可视化）
`learned-words.tsx` mod8787（bind L1984930）内原始名：
```
LearnedWordsScreen · LearnedWordItem · LearnedWordDetail · LearnedWordSenses ·
LearnedPaneRow · toggleKnown · playEntry · scrollEntryIntoView ·
suspendWord · unsuspendWord · suspendWords · undoSuspendWords · isWordNotSuspended ·
reportSuspendFailure · suspendedWordUrl
```

### D5. 逐字摘录
```
L2024038:                r0 = '/api/study/session/v3?';
L2024039:                r0 = r1.bind(r0)(r2);
L2024040:                r1 = function(a0) { // Original name: restartSession, environment: r8
L2022907:                                r3 = '/api/study/due-count';
L2022908:                                r0 = a0;
L2022909:                                r0 = r5.bind(r4)(r3, r4, r0);
```

---

## E. 词典 / 词书 / 生词本 证据

```
L908647   '/api/dictionary/lookup-v2'    (mod2334 fn=lookupDictionaryWord)
L908661   '/api/dictionary/save'         (mod2334 fn=saveDictionaryWord)
L908685   '/api/dictionary/save'
L908534   '/api/dictionary/usage'        (mod2334 fn=fetchDictionaryUsage)
L908540   '/api/dictionary/usage?feature='
L905936   '/api/dictionary/reverse-lookup' (mod2330 fn=aiSearch)
L906231   '/api/dictionary/analysis-stream' (mod2330 fn=reverseLookup)
L906493   '/api/dictionary/analysis'     (mod2330 fn=reverseLookup)
L906747   '/api/dictionary/translate'    (mod2330 fn=checkUsage)
L1786423  '/api/dictionary/translate-text'    (mod8323 fn=TranslateScreenContent)
L1786738  '/api/dictionary/translate-explain' (mod8323 fn=TranslateScreenContent)
L1494996  '/api/dictionary/batch'        (mod7944 fn=_fetchWordBriefs)
L1475393  '/api/dictionary/suggest?q='   (mod7906 fn=CapCorrectionSheet)
L1783787  '/api/dictionary/suggest?q='
L1780173  '/api/dictionary/word-lists'   (mod8314 fn=handleCreated)
```

词书数据层 mod7842（bind L1443303）内的原始名：
```
_subscribeWordList · _unsubscribeWordList · _setCurrentWordList · fetchMyWordLists ·
fetchWordListDetail · createWordList · updateWordList · subscribeWordList ·
unsubscribeWordList · setCurrentWordList
```
```
L1443188/L1443215 '/api/word-lists'        (fn=fetchMyWordLists)
L1443200/L1443234 '/api/word-lists/'       (fn=fetchWordListDetail)
L1443037          '/api/word-lists/public' (fn=_subscribeWordList)
L1443086          '/api/subscriptions?wordListId='        (fn=_unsubscribeWordList)
L1792670          '/api/subscriptions/impact?wordListId=' (mod8335 fn=_confirmUnsubscribe)
L1790839          '/api/word-lists/public?tab=official&limit=100' (mod8330 fn=OfficialContent)
L1793182          '/api/word-lists/public?'               (mod8337 fn=CommunityContent)
L1793884          '/api/word-lists/search?search='        (mod8338 fn=WordSearchResults)
```

Tab 深链：`L2121128 '/(tabs)/dictionary?tab=wordlists'`、`L2121179 '/(tabs)/dictionary?tab=wordlists&subTab=community'`

---

## F. 课程 v3 证据

```
L1760122  '/api/course/v3/progress'   (mod8280 fn=_fetchCourseV3Bootstrap)
L1760680  '/api/course/v3/progress'
L1760401  '/api/course/v3/units/'     (mod8280 fn=_openCourseV3Unit)
L1856557  '/api/course/v3/talk-time'  (mod8494 fn=stopTts)
L1925344  '/api/course/v3/talk-time'
L1952278  '/api/course/evaluate'      (mod8744 fn=SpeechRepeatQuestion)
L1966827  '/api/course/evaluate'
L2036443  '/api/course/evaluate'
```
路由构造器（mod7860，bind L1450825）：
```
L1450837  '/course/v3/level/'   (fn=courseV3LevelRoute)
L1450880  '/vocabulary?unit='  (fn=courseV3LevelVocabularyRoute)
L1450893  '/course/v3/'        (fn=courseV3UnitRoute)
L1450907  '/vocabulary'        (fn=courseV3UnitVocabularyRoute)
L1450924  '/learn/'            (fn=courseV3LearnRoute)
L1450923  '/course/v3/'
```
组件模块名：`CourseScreen`(8280) `CourseV3IndexScreen`(8775) `CourseV3LevelScreen`(8776)
`CourseV3LevelVocabularyScreen`(8778) `CourseV3UnitScreen`(8477) `CourseV3LearnScreen`(8495)
`CourseV3UnitVocabularyScreen`(8770)

WebView 小游戏/阅读入口：
```
L1864748  '/webview/reading?from=course&unitId='              (mod8513 fn=onPress)
L1864788  '/webview/games/syllable-match?from=course&unitId='  (mod8513 fn=onPress)
```

---

## G. 训练（字母/发音/声调/打字/音节）证据

```
L2076207  '/api/initials'  '/api/vowels'  '/api/finals'   (三处同模块 mod8922 = useIpaTraining)
L2078977  '/api/letter-training/result'   (mod8927 fn=LetterTrainingScreen)
L2085756  '/api/training/syllable/session' (mod8936 fn=fetchSession)
L2092054  '/api/training/syllable/session'
L2075189  '/training/session?'            (mod8922  fn=useIpaTraining)
L2075642  '/training/session'
L2074188  '/training/quiz'                (mod8921 fn=IpaTrainingSetupScreen)
L2092275  '/training/syllable-quiz'       (mod8942 fn=handleStart)
L2063144  '/training/basics-drill?kind='  (mod8899 fn=onStartDrill)
L2063163  '/training/basics-drill?kind=listen-consonant&group=' (mod8899 fn=startGroupDrill)
L1444103  '/training/basics?from='        (mod7844 fn=onPress)
L1798057  '/training/basics?seg=practice' (mod8343 fn=parent)
L2047579  '/training/basics-drill: 缺少 kind 参数'   ← 错误串，固定 kind 契约（mod8872 fn=BasicsDrillScreen）
L2061782  '/training/basics: 无效的 '               ← 参数校验串（mod8899 fn=parseParam）
```
`/api/training/typing/v3/session?level=` 见 `strings.tsv`（未在 `navscan` 的 429 条里，因其出现在模板拼接而非单引号字面量）。

---

## H. Cap Snap / Lens 证据

```
L1457731  '/api/cap/snap'                 (mod7876 fn=isStale)
L1456226  '/api/cap/enrich?globalWordId=' (mod7876 fn=CapCameraView)
L1453477  '/api/cap/collect'              (mod7868 fn=stale)
L1451982  '/api/cap/entries?limit='       (mod7867 fn=fetchCapEntries)
L1452001  '/api/cap/entries?entryId='     (mod7867 fn=fetchCapEntry)
L1834168  '/api/cap/entries?entryId='     (mod8456 fn=CapEntryDetail)
L949250   '/api/cap/usage'                (mod2433 fn=fetcher)
L1499857  '/api/lens/captures'            (mod7955 fn=_uploadLensCapture)
L1499928  '/api/lens/captures?'           (mod7955 fn=_listLensCaptures)
L1499971  '/api/lens/captures/'           (mod7955 fn=_getLensCapture)
L1500024  '/api/lens/captures/'
L1495688  '/api/lens/sentence'            (mod7946 fn=_fetchSentenceTranslation)
L950501   '/cap/entry/'   L950514 '/cap/scan/'   L950536 '/cap/gallery?'   (mod2438 路由构造器)
```
协议/权限（mod7876 原始名）：`getCameraPermissionStatus` `requestCameraPermission`
`recognizeText` `normalizeOrientation` `_recognizeText` `_getCameraPermissionStatus`
`_requestCameraPermission` `_normalizeOrientation`。

---

## I. AI 对话 / Tutor 证据

```
L1507972  '/api/ai/conversation/chat'  (mod7978 fn=ConversationChat)
L1739936  '/api/conversation/'         (mod8203 fn=_fetchConversationMessages)
L1740013  '/api/conversation/'
L1740079  '/api/conversation/scenarios'  (mod8203 fn=_fetchCustomScenarios)
L1844412  '/api/conversation/scenarios/create' (mod8470 fn=ConversationCustomThemesScreen)
L1844575  '/api/conversation/scenarios/'       (mod8470 fn=handleCreate)
L1742526  '/api/conversation/file?key='  (mod8207 fn=resolveFilePartOpenUrl)
L1511991  '/api/conversation/upload'     (mod2288 白名单 + 上传点)
L1565075  '/api/chat'                    (mod7982 fn=HttpChatTransport)
L1512957  '/api/completion'              (mod7981 fn=useCompletion)
L2095972  '/api/conversation/list?limit='  (mod8948 fn=ConversationHistoryList)
L1466178  '/tutor?ask='                  (mod7889 fn=buildTutorAskUrl)
L1784701  '/tutor?word='                 (mod8319 fn=useDictionarySearch)
```

---

## J. 订阅 / 支付 / 账户 证据

```
L2040868  SubscriptionScreen 模块（mod8864）原始名：
          SubscriptionScreen · InternalPaywall · createPurchaseLogicHandlers ·
          handlePerformPurchase · handlePerformRestore · resolveLogicResult ·
          onPurchaseStarted/Completed/Error/Cancelled · onRestoreStarted/Completed/Error ·
          throwIfNativeModulesNotAvailable · onDismiss
L936079   '/api/iap/apple/verify'          (mod2416 fn=verifyAndFinishApplePurchase)
L935919   '/api/iap/apple/account-token'   (mod2416 fn=_fetchAppAccountToken)
L1408314  '/api/stripe/create-checkout?'   (mod7716 fn=_presentStripePayment)
L1408863  '/api/subscription/sync'         (mod7717 fn=syncSubscription)
L1370830  '/api/user/apple/authorization-code' (mod7597 fn=registerAppleAuthorizationCode)
L2021019  '/api/user/delete-account'       (mod8847 fn=onClose)
L691941   '/api/referral/apply'            (mod1939 fn=_applyReferralCodeAfterSignIn)
L1400191  '/api/referral/validate?code='   (mod7706 fn=useAutomaticReferral)
L1803443  '/api/referral/code'             (mod8358 fn=ReferralModal)
L1413497  '/api/promo/active'              (mod7728 fn=usePromoInfo)
L2012974  '/api/feature-promos'            (mod8827 fn=isFeaturePromoActive)
L731247   '/api/surveys/?token='           (mod2082)
L799472   （签名免签白名单，24 条：/api/health /api/app/config /api/app/version /
           /api/updates/manifest /api/feature-promos /api/stripe/* /api/*/webhook
           /api/signature/bootstrap /api/captcha/aliyun/h5 /api/feedback/{upload,export,triage}
           /api/conversation/{upload,file} /api/test/* /api/auth/[...all] 等）
L799467   （必须签名：'/api/thai/transcribe' '/api/tts' '/api/leaderboard'）
```

RevenueCat v1 内部路径（与 AI Gateway 分开，mod2431）：
```
L948696  '/v1/subscriptions/status/'        (fn=status)
L948716  '/v1/subscriptions/entitlements/'  (fn=entitlements)
L948817  '/v1/products/'                    (fn=products)
L948867  '/v1/products/'
L949050  '/v1/subscriptions/bind-user/'     (fn=bindUser)
```
（另 `/v1/subscribers` L886464、`/v1/receipts` L887060、`/v1/events` L889322 属 HTTP 客户端 urlPath 构造）

---

## K. 站内信 / 公告 证据

```
L2005045  '/api/messages'              (mod8811 fn=MessageList)
L2005054  '/api/messages?cursor='      (mod8811 fn=MessageList)
L2005458  '/api/messages/'             (mod8811 fn=MessageList)
L2005582  '/api/messages/read-all'     (mod8811 fn=MessageList)
L1408111  '/api/messages/unread-count' (mod7715 fn=useUnreadMessagesCount)
L1406201 / L1406391 / L1446392 / L1802539  '/messages'  （4 处跳转）
L2104280  '/messages?id='              (mod8981 fn=WebViewScreen)
L1998025 / L2005545 '/webview/messages/' (mod8803 fn=paneWebPath / MessagesScreen)
L2011434  '_navigateAnnouncementCta' → '/subscription' (mod7966)
```

---

## L. WebView 与 web→native 路由翻译 证据

`messages/index.tsx`（mod8804，bind L1998314）内原始名：
```
MessagesScreen · pickActive · paneWebPath · renderHeader ·
isNativeRoute · stripLocalePrefix · getNativeRouteForWebPath · isPricingPath ·
isReadingPath · withQueryParam · getOrigin ·
buildWebViewFetchPatchSource · buildThaiFontSyncScript · AppWebView · goBack · requestExit · onLoadEnd
```
```
L1998487  '/reading/'   (mod8804 fn=isReadingPath)
```

`resolveWebPath` / `build`（mod8806，bind L2001753）：
```
L2001971   '/auth'            L2001976  '/auth/'
L2002013   '/dictionary'      L2002096  '/dictionary/lookup'
L2002111   '/login'
L2002362/L2002551  '/learned-words' '/settings/font' '/settings/profile'
                   '/settings/learned-words' '/training/finals' '/training/initials'
                   '/training/syllable' '/training/typing' '/training/vowels' '/study/session'
                   '/word-lists' '/word-lists/public' '/conversation'  ← isAppReturnPath 白名单
L2002381   '/course/v3/'      L2002382 '/learn/'
L2002390   '/course/v3/[unitId]/vocabulary'
L2002405   '/vocabulary'      L2002412 '/course/v3/level/[levelId]'
L2002426   '/course/v3/level/' L2002433 '/course/v3/[unitId]'
L2002454   '/course/[id]/learn/[subId]'
L2002470   '/course/learn/'   L2002478 '/course/[id]/vocabulary'
L2002492   '/course/vocabulary/'  L2002499 '/course/[id]'
L2002513   '/course/'
L2002520   '/word-lists/[id]'
L2002639   '/course/learn/[subId]'   L2002677 '/course/vocabulary/[unitId]'
```

`mapWebHrefToMobileRoute`（mod7968，bind L1503507）：
```
L1502960 / L1503700  '/(tabs)/course' '/course' '/course/v3' '/training/letter-training'
                     '/settings' '/study' '/dictionary/lookup' '/subscription' '/training'
```
（`L1503700` 单行内出现 8 次字面量，是映射表常量行）

---

## M. 非路由澄清

### M1. AI Gateway（Vercel）—— 不是 App 页面
```
L1571082  '/v1/credits'        (mod7984 fn=getAvailableModels)
L1571911  '/v1/generation?id=' (mod7984 fn=GatewayGenerationInfoFetcher)
L1571523  '/v1/report?'        (mod7984 fn=GatewaySpendReport)
```
⇒ 任务书把它们列为已知 expo-router 路径，实为 **AI Gateway 计费/模型端点**，无对应页面组件。

### M2. better-auth 端点族（基址 `/api/auth`）
```
L540450 / L540580 / L541261 / L560855  '/api/auth'   (mod1639 fn=resolvePublicAuthUrl)
strings.tsv 中 Identifier 常量：/sign-in/email /sign-in/email-otp /sign-in/phone-number
/sign-in/username /sign-up/email /email-otp/request-email-change /email-otp/verify-email
/phone-number/update /phone-number/verify /change-email /change-password /link-social
/two-factor/ /organization/* /jwks /get-session /revoke-session /update-user /update-session
/multi-session/set-active /delete-anonymous-user /verify-email /sign-in /sign-out 等
```

### M3. 法律页 / 定价页（WebView）
```
L1367250  '/zh/legal/cn/privacy'   (mod7593 fn=onDismiss)
L1367257  '/zh/legal/cn/terms'     (mod7593 fn=onDismiss)
L1998487  '/reading/'              (mod8804 fn=isReadingPath)
```

---

## N. 已知不完全匹配 / 待验证

| 项 | 现象 | 结论 |
|---|---|---|
| `/training/session`（L2075642） | 无对应 `app/training/session.tsx` | **待验证**：疑为 Web/旧路由，或 IPA 1.0.16 已移除但残留字面量 |
| `/training/typing` → `/api/training/typing/v3/session?level=` | 只在 `strings.tsv` 出现（模板拼接，非单引号字面量，故未进 `navscan` 429 条） | 端点存在，调用点在 mod8944 内**待验证** |
| 排行榜页面 | 仅 `LeaderboardPreview`(mod7846 L1445286)，无路由文件 | **待验证**：内嵌组件，非独立页 |
| `CapWordCardSheetShellTsx`（前轮命名） | 本轮在 `// Original name:` 中未复核到该确切标识 | **待验证**；同族已确认 `CapWordCardSheet`(mod7885 L1464610)、`CapCorrectionSheet`(mod7906) |
| `LearnShadowCard`（前轮 A 路 L2,037,062） | 位于 mod8854/8855 区间，属 `study/session` 子组件 | 已在 `APP_MAP §3.1` 引用，未单独复核行号 |
| `MasteryGrid`（前轮 A 路 L2,076,253） | 同类性质，属 `learned-words` 或 `study/session` 子组件 | **待验证**具体归属模块 |
| 模块号 8995–9003 区间 | 部分模块（如 8998–9003）未在路由表内，属共享 chunk | 不影响路由结论 |

---

## O. 复现脚本

```bash
cd /var/minis/workspace/StudyThai/decomp/R3_map
python3 modtable.py                       # → _all_modules.json（8,999 模块：id→bind行+原始名）
python3 loc.py "'/api/study/session/v3'"  # 任意字符串 → 行号+mod+函数名
python3 strs.py 1506300 1506484 2         # 行区间字符串提取（tab 名）
python3 navscan.py                        # → _navscan.json（429 条 nav/api/web 命中）
```
`_route_table.txt` 为 80 行路由→模块→组件对照（可直接 diff 复核）。
