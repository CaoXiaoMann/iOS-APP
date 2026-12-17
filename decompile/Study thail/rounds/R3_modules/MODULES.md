# StudyThai.ai iOS — 第 3 轮 B3 路：非学习类核心模块功能还原

范围：除「背单词(Learn)/复习(Review)」（R2 A2/B2 已覆盖）之外的主要功能模块。
全部行号 = `/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行，hermes-dec 0.1.8 / Hermes v96），
函数名 = 该文件内 `// Original name: <name>` 标注，取法 `python3 decomp/R3_modules/ctx.py --fnlist <子串>`。

产物：
- `MODULES.md`（本文，分模块章节：做什么 / 页面组件 / API / 本地状态 / 证据）
- `EVIDENCE.md`（行号 → 原文片段 → 结论，逐条复核过）
- `snippets/`（关键函数原文，带绝对行号头）
- `shared/R3_modules.md`（跨路共享摘要）

共 9 个模块（超过要求的 5–7 个，因九项均在 bundle 中证据充分）：

| # | 模块 | 一句话 | 主入口组件(行号) |
|---|---|---|---|
| M1 | 词典查询 | 客户端仅做「输入语言判别 + 状态机」，释义/联想/分析/翻译全由服务端 6 个端点给出，AI 兜底可开关 | `DictionaryScreenContent` 1767589 |
| M2 | 词书 / 生词本 | 词书 CRUD + 订阅/取消订阅 + 「当前学习词书」+ 文本导入 preview/submit；生词本走 `/api/study/learned` + 挂起 | `WordListDetailScreen` 2104639 区 |
| M3 | 课程 Course V3 | 引导数据 `progress`（含 revision）+ 单元 `content`（含 contentRevision）+ 25 种卡片渲染器 + 口语评测/自由对话 | `CourseV3UnitScreen` 1846814 / `CourseV3LearnScreen` 1856060 |
| M4 | 听力 Listen | 服务端给队列（游标分页），本地播控（词/义/例/译 4 轨 + repeat + rate + gap + loop），按秒数上报换免费额度 | `ListenScreen` 1985491 / `ListenControls` 1986792 |
| M5 | 训练（打字/音节/字母/语音） | 打字 v3 会话（6 个 level，其中 2 个非 v3）、音节练习上报、字母/元音/辅音/尾辅音本地题库 + 字母训练结果上报 | `TypingTrainingScreen` 2092396 / `LetterTrainingScreen` 2078646 |
| M6 | Cap Snap 拍照识词 | 拍照 → `cap/snap`（AI 识图，额度制）→ 词卡 → `cap/collect` 收录 → `cap/entries` 列表/详情 → `cap/enrich` 补全 | `CapScanScreen` 1843553 / `CapGalleryScreen` 1837606 |
| M7 | AI 对话 / Tutor | AI SDK 风格 chat，transport 指向 `/api/ai/conversation/chat`；场景/历史/自定义主题；`/api/ai/explain` 做逐卡解释 | `ConversationChat` 1507601 |
| M8 | 统计 / 仪表盘 / 排行榜 | 首页 `dashboard` 聚合 + `statistics` 统计 + `leaderboard` 预演卡片 + 未读消息角标 | `ProfileHubScreen` 1802125 |
| M9 | 账户 / 订阅 / 消息 | better-auth `get-session` 会话、偏好、Apple IAP 收据校验、RevenueCat 包装、Stripe webview 支付、站内消息 | `InternalPaywall` 2041367 |

---

## M1 词典查询（Dictionary）

### 1.1 用户视角
底部 Tab「词典」→ 搜索框输入**泰语/中文**任意一侧 → 命中则展示词条卡（词头、音节切分、词性/义项、例句、TTS 音频），
未命中给「你是不是要找…」联想或「用 AI 查」按钮；词条可一键加入词书（`isSaved`），
还能触发「AI 深度分析」（流式）、「分块翻译」；Pro 与额度通过 `isPro/aiLockedMessage/lookupLimitExceeded/translateLimitExceeded` 驱动升级提示。
另有全局浮动按钮 / 快速词典弹层（在课程、阅读等页面长按查词）。

### 1.2 入口页面 / 组件（fnames + 行号）
| 组件 / 函数 | 行号 | 作用 |
|---|---|---|
| `DictionaryTab` / `DictionaryTabScene` | 1766886 / 1766905 | Tab 壳 / 场景容器 |
| `DictionaryScreenContent` | 1767589 | 词典主屏（组装搜索、结果、历史、联想、分析） |
| `DictionarySearchBar` | 1769415 | 搜索栏（含历史 chip、模式提示） |
| `DictionaryEntryCard` / `Header` / `Body` | 1770188 / 1770449 / 1770950 | 词条卡：头/体分离 |
| `DictionaryReportDialog` | 1770233 | 报错/反馈弹窗 |
| `DictionaryPopupCard` | 1772891 | 弹层词卡（在别处查词时用） |
| `DictionaryListDetail` | 1783248 | 词典内「词书/收藏」详情侧栏 |
| `useDictionarySearch` | 1783429 | 搜索 hook（接 suggest + 历史） |
| `DictionaryLookupScreen` | 1980355 | 独立路由 `/dictionary/lookup`（deeplink） |
| `FloatingDictionaryButton` / `QuickDictionarySheet` | 1816546 / 1816948 | 全局浮动查词入口 / 快查面板 |
| `handleOpenDictionary` | 1774953 | 打开词典（带词参数）的跳转封装 |
| `DictionarySection` (设置页) | 2013829 | 词典设置分区（自动加入词书/自动分析开关，见 1.4） |

关键 testID（1767493–1770400 区间统计）：`dictionary`、`dictionary-search-sheet`、`dictionary-suggestions`、`dictionary-suggestions-loading`、
`dictionary-not-found`、`dictionary-notfound-ai-search-button`、`dictionary-ai-search-button`、`dictionary-ai-locked-notice`、
`dictionary-did-you-mean`、`dictionary-did-you-mean-thai`、`dictionary-lookup-limit-upgrade`、`dictionary-analysis-limit-notice`、
`dictionary-translate-limit-notice`、`dictionary-search-history`、`dictionary-search-history-chip`、`dictionary-loading-skeleton`、
`dictionary-detail-sheet`、`dictionary-list-sheet`、`dictionary-list-detail`、`dictionary-list-count`。

### 1.3 关键 API
| 方法 | 路径 | 关键参数 | 响应字段（客户端实际读取） | 行号 |
|---|---|---|---|---|
| POST | `/api/dictionary/lookup-v2` | `{word, aiFallback?}`（`aiFallback` 仅 AI 搜索时置 true） | `{outcome:'entry'|'not_found'|'suggestions', data{…, globalWordId}, isPro, isAiResult, savable, inMyWordLists, translateLimitExceeded, aiLockedMessage}` | 908643–908651（路径 908647）；调用 905369；响应处理 905393–905560 |
| POST | `/api/dictionary/reverse-lookup` | `{word, locale, aiFallback}` | `{data: reverseLookupResult, usage}` | 905936；调用 905926–905937；读取 905948–905952 |
| POST | `/api/dictionary/analysis-stream` | headers `X-Locale`；body `{word, locale, note, senses, metadata}` | 流式（SSE 风格）增量 | 906231；请求构造 906206–906232 |
| POST | `/api/dictionary/analysis` | 同上（非流式） | — | 906493 |
| POST | `/api/dictionary/translate` | — | `translateUsage` | 906747 |
| POST | `/api/dictionary/translate-text` / `translate-explain` | — | 分块翻译 / 翻译讲解 | 1786423 / 1786738 |
| GET | `/api/dictionary/usage?feature=` | `feature` | 用量 → `translateUsage` | 908527（`fetchDictionaryUsage`）、908534/908540 |
| POST | `/api/dictionary/save` | body = `buildDictionarySaveRequest(...)` | 收藏到词书 | 908653–908672（路径 908661）；构造器 934751 |
| DELETE | `/api/dictionary/save` | body `{thai}` | 取消收藏 | 908673–908687（body 908680、路径 908685） |
| GET | `/api/dictionary/suggest?q=` | `q` | 联想列表 → `nearSuggestions` | 1475393、1783787 |
| GET | `/api/dictionary/batch` | — | 批量词条 | 1494996 |
| — | `/api/dictionary/word-lists` | 常量（slot18） | 词典内词书列表 | 1780173 |

错误码：`DICTIONARY_LOOKUP_LIMIT_REACHED`（905689）→ `lookupLimitExceeded=true`（905702-905704）。
HTTP 451（AI 地域/合规）与 403（AI 额度）在 analyze 中被分别处理（906244–906256，走 `aiQuotaErrorMessage` 934676）。
注意：任务提示的 `/api/dictionary/translate-text-xs` 在 bundle 中**未见**；实际只有 `translate-text` / `translate-explain`（1786423 / 1786738），`-xs` 可能属 web 端或已下线（**待验证**）。

### 1.4 本地状态（zustand `useDictionaryStore`，无持久化）
初始 state（905737，重置 907209；每次普通 lookup 的 patch 905895）：

```
{'searchQuery':'','searchMode':'thai','isLoading':false,'error':null,'lookupResult':null,
 'nearSuggestions':null,'lookupOutcome':null,'missedWord':'','isAiResult':false,'savable':false,
 'reverseLookupResult':null,'translateLimitExceeded':false,'translateUsage':null,
 'aiLockedMessage':null,'lookupLimitExceeded':false,'translatedParts':null,'isTranslatingParts':false,
 'isAnalyzing':false,'isStreaming':false,'analysisResult':null,'analysisError':null,'analysisUsage':null,
 'isSaving':false,'isSaved':false,'preferences':null,'userPersonalNote':null}
```
- `preferences` 默认 `{'autoAddToWordbook': false, 'autoAnalyze': false}`（905742），来源 `GET /api/user/preferences`（`fetchUserPreferences` 908742）。
- `searchMode` 由 `detectSearchMode`（905155）决定：`/[\u0E00-\u0E7F]/`（slot17，905270）命中 → `'thai'`，否则一律 `'chinese'`（`/[\u4e00-\u9fff]/` 只影响分支，两分支都返回 `'chinese'`，905172–905196）。
- `setSearchQuery(q)` 同时写 `searchQuery` 与 `searchMode`（905744）。
- `smartSearch(q)`：`searchMode==='thai'` → `store.lookup(q)`，否则 `store.reverseLookup(q)`（905759–905825）。
- 自动保存：`preferences.autoAddToWordbook` 为真时走 `saveWord`（905420–905450 区），`autoAnalyze` 同理接 `analyze`。
- 搜索历史用 `DictionarySearchBar` 的 chip 列表（`dictionary-search-history`），存储实现未在本模块内（**推测**：来自 uiStore/AsyncStorage，待验证）。

### 1.5 证据要点
- `lookupDictionaryWord` = 纯 `apiClient.post('/api/dictionary/lookup-v2', a0)`（908643–908651）→ 客户端不做任何解析排序，只有归一化：过滤 `syllables`/`wordParts` 的合法泰语音节段（`filterValidThaiSyllableSegments` 907260 / `isValidThaiSyllableSegment` 907233），并把 `globalWordId` 注入 `lookupResult`（905478–905484）。
- `outcome:'suggestions'` → 写 `lookupOutcome:'suggestions'`（905620），`'not_found'` → 写 `lookupOutcome:'not_found'`（905608）——「AI 查」按钮就是在这两种态下出现。
- 词典的 `isSaved` 完全由服务端 `inMyWordLists` 决定（905546 附近）。

---

## M2 词书 / 生词本（Word Lists & Wordbook）

### 2.1 用户视角
「词书」是学习单位：我的词书列表 → 新建/改名/删除 → 订阅（官方公开词书）或取消订阅 → 设为「当前学习词书」。
词书详情页可浏览词条、批量选中、把某词「标记已知/取消已知」、从词书移除、导出/导入（导入有 preview → submit 两步）。
生词本（learned words）是独立页面，展示已学词 + 掌握度，可挂起/恢复单词。

### 2.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 作用 |
|---|---|---|
| `WordListsIndexRedirect` / `PublicWordListsRedirect` | 2121116 / 2121167 | `/word-lists`、`/word-lists/index` 重定向 |
| `WordListDetailScreen`（所在模块） | 2104639（模块起） | 词书详情（选择/批量/移除/更多菜单） |
| `CreateWordListModal` | 1780210 | 新建词书弹窗（`/api/dictionary/word-lists` 同模块 1780173） |
| `RenameWordListModal` | 2112409 区 | 重命名 |
| `AddToWordListSheet` | fnames 中无行号锚点（**待验证**） | 加入词书底部弹层 |
| `LearnedWordsScreen` / `LearnedWordItem` / `LearnedWordDetail` / `LearnedWordSenses` | 1980569–1984929 | 生词本页（含已知切换、播放、滚动定位） |
| `suspendWord` / `unsuspendWord` / `suspendWords` / `undoSuspendWords` | 1984930 区 | 挂起（与 R2_learn 一致） |
| `useCurrentWordListStore` | 934926（store 名常量） | 当前学习词书 store |
| `useStudyWordLists` | 见 ListenScreen 内引用 1985581 | 学习词书列表 hook（加 /api/study/word-lists） |

testID：`word-list`、`word-list-header`、`word-list-primary-action`、`word-list-unsubscribe`、`word-list-more`、
`word-list-more-circle`、`word-list-listen`、`word-list-empty`、`word-list-error`、`word-list-footer`、
`word-list-pane`、`word-list-pane-rows`、`word-list-pane-detail`、`word-list-pane-controls`、`word-list-detail-empty`、
`word-list-header-column`、`word-list-single`、`word-list-footer-bar`、`word-list-import-preview`、`word-list-import-submit`、
`word-list-import-footer`、`word-list-import-errors`、`word-list-import-stop`、`word-list-import-repreview`、`word-list-import-done`。

### 2.3 关键 API（模块 57435，行 1443018–1443300 —— 全部词书写操作集中于此）
| 导出函数 | 方法/路径 | 参数 | 行号 |
|---|---|---|---|
| `subscribeWordList` (`_subscribeWordList`) | POST `/api/word-lists/public` | `{listId}` | 1443024 / 路径 1443037 |
| `unsubscribeWordList` (`_unsubscribeWordList`) | DELETE `/api/subscriptions?wordListId={id}` | 无 body；成功后 `useCurrentWordListStore.getState().clearIfCurrent(id)` | 1443072 / 路径 1443086 / 清理 1443097 |
| `setCurrentWordList` (`_setCurrentWordList`) | PUT `/api/study/current-word-list` | `{wordListId}`；成功后 `setCurrentId(id)` | 1443128 / 路径 1443141 / 状态 1443151 |
| `fetchMyWordLists` | GET `/api/word-lists` | — | 1443184（路径 1443188） |
| `fetchWordListDetail` | GET `/api/word-lists/{id}` | 路径拼接 | 1443193（1443200） |
| `createWordList` | POST `/api/word-lists` | body + 可选 config | 1443207（1443215） |
| `updateWordList` | PUT `/api/word-lists/{id}` | body | 1443227（1443234） |

其他：
- `GET /api/study/word-lists`（935063，`fetchWordLists` 935047）→ 响应读 `currentId`（935084–935090），带 generation 防并发（935052–935065）。
- `useCurrentWordListStore`：`currentWordListPath` 934928、`withCurrentWordList` 934964、`setCurrentId` 935014、`clearIfCurrent` 935027、`ensureLoaded` 935120、`reset` 935167；query 参数名常量 `CURRENT_WORD_LIST_PARAM`（被 listen 的 `scopeQuery` 1443440 使用）。
- 公开词书：`GET /api/word-lists/public?tab=official&limit=100`（1790839）、`GET /api/word-lists/public?{URLSearchParams(tab,limit,search)}`（1793160–1793192）、`GET /api/word-lists/search?search={q}`（1793884，非 zh-Hant 时先 `toHansQuery`，1793870–1793882）。
- 词书详情页写操作：DELETE `/api/word-lists/{id}`（删整本，2107648）、DELETE `/api/word-lists/{id}/entries/{entryId}`（移出单词，2108539）、POST `/api/word-lists/{id}/import`（body `{...opts, preview:false, locale}`，请求 config `{timeoutMs, suppressPaymentRequired:true}`，2118294–2118320）。
- 生词本：`GET /api/study/learned?filter&page&limit`（1982069）、挂起 `PUT/DELETE /api/study/suspended-words/{id}`（1984944–1985126，见 R2_learn）。
- 相关：`GET /api/subscriptions?wordListId=`（1443086 的 DELETE 对应 GET 在 1443086 区/见 EVIDENCE）、`GET /api/subscriptions/impact?wordListId=`（1792670）、`GET /api/promo/active`（1413497）。

### 2.4 本地状态
- `useCurrentWordListStore`（zustand，934926–935230）：字段 `currentId` + `generation/request` 内部防抖（935052–935118）；**持久化**：`ensureLoaded` 首读 `/api/study/word-lists`（935120–935160）。
- `useStudyWordLists()`（1985581 引用）→ 包 `/api/study/word-lists` 的 query hook，供 Listen/Study 复用。
- 「已知」标记（**已解**）：词书详情页 `knownToggleFor`（2109706）以 `suspendedAt != null` 判「已知」，开关调用 `suspendWord`/`unsuspendWord`/`suspendWords`/`undoSuspendWords`（绝对行 2106472 / 2106591 / 2106861 / 2107158 / 2107350）→ 打 `/api/study/suspended-words`（见 R2_learn）。列表进度另读 `entry.progress`（2108540 附近）。

### 2.5 证据要点
- 「订阅」不是本 App 自己的订阅表，而是打 `/api/word-lists/public`（POST）+ `/api/subscriptions`（DELETE）：订阅/退订走两套路由（1443037 vs 1443086）。
- 取消订阅后立刻清当前词书（1443097–1443102）→ 说明「当前词书必须已订阅」是客户端强约束。
- 导入是两阶段：`word-list-import-preview` → `word-list-import-repreview` → `word-list-import-submit`（2114748/2114794/2114880），对应 `preview:false` 参数（2118310）。

---

## M3 课程 Course V3

### 3.1 用户视角
底部 Tab「课程」→ 课程首页（`/course`）显示当前等级卡与「下一单元」；进入 `/course/v3` 等级总览 → 单元列表 → 单元学习页（逐卡推进，25 种卡片：词汇/辅音/元音/元音位置/声调/短语/语法/理论/选择/句子/书写/音标板/对比训练/…/对话训练/自由对话 talk_time/AI 报告）。
单元学完写进度；口语卡录音走 `/api/course/evaluate`；自由对话轮次走 `/api/course/v3/talk-time`（按轮扣额度）。

### 3.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 作用 |
|---|---|---|
| `CourseScreen` / `CourseContent`（/(tabs)/course） | 1758569–1760913 | Tab 首页（bootstrap + 引导卡 + 重试） |
| `CourseV3IndexScreen` | 1968376 | `/course/v3` |
| `CourseV3LevelScreen` / `CourseV3LevelOverview` | 1968627 / 1763166 | 等级页 / 等级总览卡 |
| `CourseV3UnitScreen` | 1846814 | 单元外壳（错误/上锁/底栏/继续） |
| `CourseV3LearnScreen` | 1856060 | 单元学习主屏（卡片流） |
| `CourseV3CardRenderer` | 1865192 | **卡片分发器**（25 种卡片注册表） |
| `CourseV3UnitVocabularyScreen` / `CourseV3LevelVocabularyScreen` | 1967002 / 1971290 | 单元/等级词汇表 |
| `CourseV3UnitPreviewPanel` | 1766284 | 单元预览面板 |
| `CourseV3ContractError` | 1764959 | 契约校验失败（文案 `course-v3 契约违规: ` 1764986） |
| `CourseV3RuntimeProvider` / `ScrollEnd` / `ScrollControl` / `ScrollLock` / `RecordingOverlay` | 1849892 起（至 1850044） | 运行时上下文（滚动、录音浮层、锁定） |
| `useCourseV3UnitDetail` / `useOpenCourseV3Unit` | 1848310 / 1766739 | 单元数据 / 打开单元 |
| `playCourseV3Audio` / `_playCourseV3Audio` | 1855390 / 1855319 | 课程音频播放 |
| `buildCourseV3AudioUrl` / `resolveCourseV3AssetEnvironment` / `applyCourseV3AssetUrls` | 1850775 / 1852950 / 1853163 | 音频/图片 URL 组装 |

testID：`course-v3-retry`(1759438)、`course-v3-sheet`(1759470)、`course-v3-disabled`(1759741)、`course-v3-level-rows`(1763226)、
`course-v3-next-unit`(1762807)、`course-v3-unit-screen`(1847036)、`course-v3-unit-error`(1846945)、`course-v3-unit-locked`(1846967)、
`course-v3-unit-continue`(1847109)、`course-v3-unit-footer`(1847091)、`course-v3-check`、`course-v3-ai-explain`、
`course-v3-writing-{canvas,grid,clear,undo,skip,check,replay,prev,next}`、`course-v3-speech-result-feedback`、
`course-v3-talk-message-`、`course-v3-option-`、`course-v3-trainer-*`、`course-v3-vocab-builder-*`。

**25 种卡片**（`CourseV3CardRenderer` 注册表，1865397–1865441）：
`vocab, consonant, vowel, vowel_position, tone, phrase, grammar, theory, question, sentence, writing, ipa_board,
contrast_drill, markdown, teach, note, vocab_builder, pattern, pattern_trainer, dialogue_trainer, dialogue,
reading(=null 占位), talk_time, ai_report`（`reading` 注册值为 `null`，1865439-1865440）→ 实际组件 23 个 + 1 空位。
紧随其后有一张布尔/空值表（1865445）`{vocab:false, consonant:true, …, theory:null, …, reading:true, talk_time:false, ai_report:true}`
—— 用途未在模块内追到唯一调用点（**推测**：卡片是否参与进度/是否需要进度上报，待验证）。

### 3.3 关键 API
| 方法 | 路径 | 参数 | 响应 | 行号 |
|---|---|---|---|---|
| GET | `/api/course/v3/progress` | — | `{revision, access, progress, nextUnitId, devRevision}`（归一化 1760330–1760370） | 1760105（路径 1760122） |
| GET | `/api/course/v3/units/{encodeURIComponent(unitId)}/content` | path | `{unit, audioUrls, audioRevision, cdnOrigin}`；错误 → `{unitId, error}` | 1760383–1760410（路径 1760401） |
| POST | `/api/course/v3/progress` | 进度体（含 unit/subLesson 进度与答题） | `{success, passed, score, isUnitComplete, unitJustCompleted, xpAwarded}`（严格 typeof 校验 1760664–1760760） | 1760664（路径 1760680） |
| POST | `/api/course/v3/talk-time` | 轮次体 | zod `CourseV3TalkTimeOutputSchema`（1857265） | 1856557；校验 1856568 |
| POST | `/api/course/evaluate` | `{audioData, audioFormat, targetText, locale, evaluationMode:'pronunciation'}` + `{timeoutMs: SPEECH_EVALUATE_TIMEOUT_MS}` | `{score, scoreBasis, recognizedText, pronunciationTip}` → 映射 `{score, scoreBasis, recognizedText, feedback}` | 1966827；构造 1966810–1966830；映射 1966845–1966865 |
| POST | `/api/ai/explain` | 逐卡 AI 解释 | — | 1966919 |
| POST | `/api/thai/transcribe` | 课程内泰语转写 | — | 1760764 (`_transcribeCourseV3Thai`) |
| — | `/api/course/extract` | — | （存在 `CourseV3AccessError` 分支：403 locked / 404 not_found，见 1760937 `courseV3AccessErrorCode`） | 1760937 |

访问控制：`_openCourseV3Unit` 先看 `canAccess`，否 → `accessError`（1760196）(...) 抛 `ApiError{status:404|403, code:'COURSE_V3_UNIT_NOT_FOUND'|…, reason, requiredUnitId}`（1760260–1760320 / 1760196–1760250）。

### 3.4 本地状态 / 存储
- **单元内容文件缓存**（非 AsyncStorage）：`expo-file-system` `new Directory(Paths.document, 'course-v3')`（1761526–1761537），
  `readCourseV3Unit(unitId, locale, contentRevision)` 1761485 / `writeCourseV3Unit(...)` 1761496（实现 `_readCourseV3Unit` 1761172、`_writeCourseV3Unit` 1761328，
  写入前校验 `_closure1_slot7` 参数，1761335）。缓存键带 `contentRevision` → revision 变了自动失效。
- 进度**不在本地**：每次提交直接 POST（1760664），响应里的 `xpAwarded/isUnitComplete/unitJustCompleted` 只用于 UI 反馈。
- 运行时上下文（React Context）：`CourseV3RuntimeProvider`（1849892）暴露 `onPersistComplete/passed/score/revision/sessionToken/unitId/subLessonOrder/unitCompleted/unitJustCompleted/hasNextUnit/nextUnitId`（相关键见 1856900–1857300 区）。

### 3.5 证据要点
- 卡片全部由**服务端 JSON 驱动**：`CourseV3CardRenderer` 用一个 `type → Component` 映射（1865397），未见任何本地 seed 内容。
- 口语评测是**独立端点 + 独立额度**：`{feature:'speech_evaluate', endpoint:'/api/course/evaluate'}`（1952278、2036443）。
- 自由对话按轮计费：`{feature:'talk_time', ...}` 埋点 `trackCourseV3TalkTimeTurn`（794196），接口超时 60s（1856574）。

---

## M4 听力 Listen

### 4.1 用户视角
「听单词」：选来源（复习/已学/新词）与范围（当前词书或全部）→ 进入 `/listen` 播放器 →
自动按 `playWord/playMeaning/playExample/playTranslation` 顺序播报，词间有 `gap`（用内置静音 mp3 填充）、`repeat` 次数、`wordRate/exampleRate` 语速、`loop` 循环；
控制条有上一首/播放暂停/下一首/循环/盲听（`listen-blind`）；播放按秒累计上报换免费额度，超额抛 `ListenQuotaExceededError`。

### 4.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 作用 |
|---|---|---|
| `ListenScreen` | 1985491 | 播放器主体（params `source/list/shuffle/fromStart`，1985502–1985515） |
| `ListenControls` | 1986792 | 播控条（play/pause/prev/next/loop/blind） |
| `useListenSessionStore` | 1994016（state 1994024） | 会话 store |
| `useListenSettingsStore` / `DEFAULT_LISTEN_SETTINGS` | 1994355 区 / 1994559 | 播报设置（持久化） |
| `applyFreeSeconds` | 1993284 | 额度回写 |
| `report`（report 生成器） | 1992810–1992900 区 | `postListenProgress({...scope, seconds, current?:{wordId}})` 上报 |
| `defaultListenSource` / `isLastThaiToggle` | 1443903 / 1443927 | 默认来源 / 播报开关 |
| 常量 `LISTEN_SOURCES` / `LISTEN_DAILY_LIMIT` / `LISTEN_PROGRESS_SAMPLE_RATE` / `LISTEN_LIMITS` | 1443901 / 1443349 / 793611 / 1482629 | 来源枚举 / 每日额度 / 上报采样率 / 限额表 |

testID：`listen`、`listen-controls`、`listen-play-pause`、`listen-prev`、`listen-next`、`listen-loop`、`listen-blind`、`listen-playlist`（1986687–1987118 区）。

### 4.3 关键 API
| 方法 | 路径 | 参数 | 响应读取 | 行号 |
|---|---|---|---|---|
| GET | `/api/listen/queue?countsOnly=1[&<currentWordListId>]` | `fetchListenCounts(currentWordListId)` | `.counts` | 1443540（路径 1443561） |
| GET | `/api/listen/queue?...` | `{currentWordListId, source, shuffle→shuffle=1, fromStart→fromStart=1, afterWordId, beforeWordId}` | 队列 | 1443580（路径 1443636–1443638） |
| GET | `/api/listen/queue?…&previewOnly=1` | `{currentWordListId, source}` | 预览（不推进） | 1443649（1443675） |
| POST | `/api/listen/units` | `{items}` | `.units` | 1443687（1443702） |
| POST | `/api/listen/progress` | `{...scope, seconds, current?{wordId}}` | `.freeSecondsLeft` | 1443717（1443730） |

所有请求都带 `{suppressPaymentRequired:true}`（1443565/1443630/1443670/1443705/1443726）→ 付费墙由页面自己处理。
错误识别：`isListenCursorNotFound`（1443469，码 `LISTEN_CURSOR_NOT_FOUND` 1443486）、`isListenInvalidWord`（1443493，`LISTEN_INVALID_WORD`，需 400）、
`isListenBadRequest`（1443523，400）、`ListenQuotaExceededError`（1443787 / 构造 1443467，码 `LISTEN_DAILY_LIMIT` 1443796）。

### 4.4 本地状态
`useListenSessionStore` 初始 state（1994024）：
```
{'status':'idle','source':'review','scope':'all','queue':null,'units':null,'index':0,
 'segmentIndex':0,'currentSegment':null,'freeSecondsLeft':null,'error':null,'startOrdinal':1,
 'total':0,'hasMore':false,'nextAfterWordId':null,'hasPrevious':false,'prevBeforeWordId':null,
 'loadingPrevious':false,'loadingMore':false,'failedPrevious':false,'failedMore':false}
```
→ 典型的「服务端游标分页队列」：`hasMore/nextAfterWordId/hasPrevious/prevBeforeWordId` 双向翻页（1988127、1990702 调用 `fetchListenQueue`）。

`DEFAULT_LISTEN_SETTINGS`（**1994555**，持久化 store 1994355 区）：
```
{'playWord':true,'playMeaning':true,'playExample':true,'playTranslation':true,
 'order':'thaiFirst','repeat':2,'wordRate':1,'exampleRate':0.8,'gap':'medium','loop':false}
```
`gap` 用内置静音资源填充：`silence-600/800/1500/3000.mp3`（注册资产 1994572–1994660 区；`registerAsset ... 'httpServerLocation':'/assets/assets/audio'`），
即 gap 档位 ↔ 静音时长（推测：short/medium/long → 600/800/1500 ms，**待验证**）。

### 4.5 证据要点
- 队列完全服务端决定：客户端只传 `source/shuffle/afterWordId/beforeWordId`（1443600–1443632），无本地排序/去重算法。
- 额度是「秒」：`postListenProgress` 返回 `freeSecondsLeft`（1443735），由 `applyFreeSeconds`（1993284）写回 store；额度耗尽由 403 `LISTEN_DAILY_LIMIT` 触发（1992966/1993031）。
- `LISTEN_PROGRESS_SAMPLE_RATE` 仅见常量导出（793611），**未找到调用点** → 上报采样率在当前 RN 版本很可能未启用（每累计若干秒直接发一次 `postListenProgress`，见 1992844–1992880 的 `report(seconds, …)`）；采样率字段来自 web 端遗留（**推测**）。

---

## M5 训练（打字 / 音节 / 字母 / 语音）

### 5.1 用户视角
「探索 → 训练」下有：打字（typing）、音节切分（syllable）、字母训练（letter-training）、辅音(initials)/元音(vowels)/尾辅音(finals) 的 IPA 练习，
以及「Basics 填空练习」（basics / basics-drill）。字母系列掌握度用 `MasteryGrid` 展示（80/50/20 阈值），到期会提示复习。

### 5.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 说明 |
|---|---|---|
| `TypingTrainingScreen` | 2092396 | 打字训练（v3 会话） |
| `isTypingV3Level` / `TYPING_V3_LEVELS` | 2094958 / 2094964 | `TYPING_V3_LEVELS = [1,3,4,5,6,7]` |
| `training/typing.tsx` 路由组件 | 2094935–2095023 | 路由包装（非 v3 level 走旧实现） |
| `fetchSyllableSession` | 2092010（端点 2092054） | 音节会话（GET，带 `currentWordListPath`，可选 `unitId`） |
| `SyllableSlicer` / `PhoneToneRow`（syllable-quiz） | 2087109 / 2086865 区 | 音节切片 UI、声调行 |
| `LetterTrainingScreen` / `LetterTrainingProgress` | 2078646 / 2078488 区 | 字母训练 + 进度环 |
| `LetterTrainingQuestion` | 2080718 区 | 题目渲染 |
| `MasteryGrid` / `masteryLevelOf` / `isDueReview` | 2076253 / 2077208 / 2077244 | 掌握度网格（R2 已证 80/50/20） |
| `IpaTrainingSetupScreen` | 2074098 | 辅音/元音/尾辅音共用设置页（组选择/模式） |
| `BasicsDrillScreen` | 2047550 | Basics 填空 drill（`fillKindsFor` 2049674 / `gradeAnswer` 2050151） |
| `ConsonantChart` / `LetterCell` | 2063536 区 | 辅音表（/training/basics） |
| 路由 | `training/{initials,vowels,finals,letter-training,syllable,typing,basics,basics-drill}.tsx`（R3_map/_routes.tsv） | — |

### 5.3 关键 API
| 方法 | 路径 | 参数 | 响应/读取 | 行号 |
|---|---|---|---|---|
| GET | `/api/training/typing/v3/session?level={level}&limit={limit}` | level ∈ {1,3,4,5,6,7}，limit | `.sentences`（句子题） | 2093016（路径 2093016，拼接 2093018–2093022）；`.sentences.length` 判断 2093030 |
| GET | `/api/training/typing/v3/session?level={level}&limit=0` | limit=0 = 只取统计 | `.stats` | 2092859（2092862–2092864），读 stats 2092888–2092893 |
| POST | `/api/training/typing/v3/session` | 一组答题结果 | — | 2093336 |
| GET | `/api/training/syllable/session` | `currentWordListPath` + 可选 `unitId`（URLSearchParams，2092040–2092047） | 音节题 | 函数 2092010 / 路径 2092054 |
| POST | `/api/training/syllable/session` | `{wordId, isCorrect}`，fire-and-forget（`.catch(()=>{})`） | — | 2085756（构造 2085748–2085758） |
| POST | `/api/letter-training/result` | `{groupId, totalCards, attempts, …}` | — | 2078977（构造 2078970–2078990） |
| POST | `/api/course/evaluate` | 见 M3（语音评测共用） | `{score, scoreBasis, recognizedText, feedback}` | 1966827 |
| POST | `/api/pronunciations` | `{globalWordId, audioData, …}`（用户跟读上传 + `score` 存在则上传） | — | 2036728（构造 2036715–2036735） |
| GET | `/api/pronunciations?globalWordId=` / `/api/pronunciations/{id}` | 用户录音列表/详情 | — | 2037807 / 2038222、2038346、2038587 |
| POST | `/api/thai/transcribe` | 泰语 ASR 转写 | — | 2072083 |

注意：任务提示的 `/api/initials|/api/vowels|/api/finals/training/basics` 在 bundle 中**只见字符串常量级引用**（接口清单来自 IPA），
RN 侧真实调用未定位到（字母/元音/尾辅音题库在本地 `initials.ts` 数据文件，见 2050549/2051657 的报错文案「`initials.ts 里没有 …`」）→ **待验证**（可能是 web 端接口或已弃用）。

### 5.4 本地状态
- 打字 v3 本地统计对象：`{total, correct, streak, maxStreak, totalTimeMs}`（2093310–2093345 区，纯本地累加；`correct` 仅在正确时 +1，`maxStreak = max(maxStreak, streak)`）。
- 打字会话的 level/limit 由设置进 query（`TYPING_V3_LEVELS` 2094964 决定哪些 level 走 v3）。
- 音节：`wordId`/`isCorrect` 逐题上报（2085756），无本地队列。
- 字母训练：`LetterTrainingProgress`/`MasteryGrid` 依赖 `/api/pronunciations` 或统计接口（**推测**，待验证具体字段来源）。

### 5.5 证据要点
- 打字 `limit=0` 这一招说明**会话端点兼任统计端点**（2092862），客户端调用两次（先 stats 再 sentences）。
- 音节上报无重试（2085756 后 `.catch` 空函数，2085760–2085765）。
- 语音评测端点在课程与训练之间**共用** `/api/course/evaluate`（M3 1966827 与 2036443 的 feature 标记都是 `speech_evaluate`）。

---

## M6 Cap Snap 拍照识词（Cap / Lens）

### 6.1 用户视角
「拍一张 → 认出泰语词 → 收进我的 Cap 词库」：相机拍照（或相册选图）→ 上传识别（`/api/cap/snap`，AI 额度 `CAP_SNAP_AI`）→ 得到词卡（词、音节、义项、AI 解释）→ 确认/纠错（`CapCorrectionSheet`）→ 收录（`/api/cap/collect`）→ 图库 `/cap/gallery` 浏览 → 详情 `/cap/entry/[entryId]` 可补全（`/api/cap/enrich`）。
另有 Lens 路线：整句翻译/识别（`/api/lens/sentence`）与拍照历史（`/api/lens/captures`）。

### 6.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 说明 |
|---|---|---|
| `CapEntryScreen` / `CapEntryDetail` | 1833583 / 1834008 区 | 词条详情（含例句/翻译切换 `pickExampleTrans`） |
| `CapGalleryScreen` / `CapGalleryGrid` | 1837606 / 1839782 区 | 图库网格（分页 `onEndReached`、删除） |
| `CapScanScreen` / `CapCameraView` | 1843553 / 1843984 区 | 拍照/识别页（route `/cap/scan/[captureId]`） |
| `CapSnapModal` | 1452193 | 拍照识词主流程状态机（含 analyze/额度） |
| `CapWordCardSheet` | 1462881 | 识别结果词卡弹层 |
| `CapCorrectionSheet` / `CapSenseRow` / `CapSyllableBadges` / `CapStampFrame` / `CapAiPill` / `CapSnapPromoCard` | fnames（同模块 1452xxx–1463xxx） | 纠错、义项行、音节徽标、印章框、AI 标记、推广卡 |

### 6.3 关键 API
| 方法 | 路径 | 参数 | 行号 |
|---|---|---|---|
| GET | `/api/cap/usage` | — | 949250（fetcher 949235 区） |
| GET | `/api/cap/entries?limit={n}&cursor={c}` | limit、cursor | 函数 1451960 / 路径 1451982 |
| GET | `/api/cap/entries?entryId={encodeURIComponent(id)}` | entryId | 函数 1451990 / 路径 1452001（encode 1452003） |
| POST | `/api/cap/snap` | `{imageBase64, imageFormat}` + config `{timeoutMs}`（超时错误码 `api_timeout`） | 1457731（构造 1457725–1457740） |
| POST | `/api/cap/collect` | `{…, matchMethod, aspect, mlLabels:[{label, confidence:1}]}` | 1453477（构造 1453440–1453485） |
| — | `/api/cap/enrich?globalWordId={id}` | 单词补全 | 1456226 |
| POST | `/api/lens/sentence` | 整句识别 | 1495688 |
| GET | `/api/lens/captures`、`?…`、`/{id}` | Lens 拍照历史 | 1499857 / 1499928 / 1499971 / 1500024 |

额度：`CAP_SNAP_AI`、`CAP_ENRICH`、`VOCAB_BOOK_ADD` 等 feature 枚举（1482720），限额表 `LISTEN_LIMITS`/`VOCAB_BOOK_LIMITS`（1482629 区）。

### 6.4 本地状态
- 拍照识别结果为**一次性**：`CapSnapModal` 内局部 state（图片 base64、识别结果、纠错中状态），未见持久化到 AsyncStorage。
- 词库列表/详情全部走服务端 `cap/entries`（1451982/1452001），客户端只做 `capEntryGloss` 取义（1839782 区）。

### 6.5 证据要点
- 识别是**整图 base64 直传**（`imageBase64` + `imageFormat`，1457729-1457731），不做本地压缩逻辑可见部分（**推测**：压缩在相机组件里，待验证）。
- `cap/collect` 带 `mlLabels`（置信度写死 1）与 `matchMethod/aspect` → 客户端会传「靠什么匹配上的」，用于服务端归因（1453450–1453480）。

---

## M7 AI 对话 / Tutor

### 7.1 用户视角
「AI 老师」：Tutor 会话页（聊天）里按场景对话（`/api/conversation/scenarios` 提供场景），可收藏自定义主题（`useCustomThemeFavoritesStore`），
历史会话列表/抽屉可删除重试；课程内每张卡有「AI 解释」按钮（`course-v3-ai-explain` → `/api/ai/explain`）；词典里也能打开 AI 分析/翻译讲解。
AI 功能受「AI 同意书」（`/api/user/ai-consent`）与额度（403 → `aiQuotaErrorMessage`）约束。

### 7.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 说明 |
|---|---|---|
| `ConversationChat` | 1507601 | 聊天主组件（AI SDK transport，api `/api/ai/conversation/chat` 1507972） |
| `TutorRoute` / `/tutor/(chat)/index.tsx` | 2095770–2097508 | Tutor 路由（`onOpenManager/onOpenSettings`） |
| `ConversationHistoryList` / `ConversationHistoryDrawer` / `HistoryRow` | 2095820 区 | 历史会话列表/抽屉（删除、重试） |
| `preloadConversationChat` / `scheduleConversationChatPreload` | 1506391 / 1506431 | Tab 预加载（(tabs)/_layout） |
| `ConversationCustomThemesScreen` | 1843984 区（routes） | 自定义主题增删（`/conversation-custom-themes`） |
| `AiExplainCard` | 1943875 | 课程/学习内 AI 解释卡 |
| `AiConsentModal` / `AiConsentSection` | fnames | AI 同意书弹窗/设置分区 |
| `AiQuotaErrorMessage` (`aiQuotaErrorMessage`) | 934676 | 403 → 额度文案 |
| `preloadTutor` | (tabs)/explore 1795264 区 | 探索页预加载 |

### 7.3 关键 API
| 方法 | 路径 | 说明 | 行号 |
|---|---|---|---|
| POST | `/api/ai/conversation/chat` | `DefaultChatTransport` 的 `api`；实际 fetch 走 `aiFetch` 包装（`_closure1_slot25.aiFetch`） | 1507972（transport 构造 1507955–1507975）、调用 1507990 区 |
| POST | `/api/ai/explain` | 卡片/词条解释 | 1966919 |
| GET/POST | `/api/conversation/scenarios`、`/api/conversation/scenarios/create` | 场景列表/自建 | endpoints 清单 |
| GET/POST | `/api/conversation/list`、`/api/conversation/file`、`/api/conversation/upload` | 历史列表 / 文件 / 上传 | endpoints 清单 |
| GET/POST/DELETE | `/api/user/ai-consent` | AI 同意书（读 904820、写 904920、撤销 905036） | 904802–905120 |
| — | `/api/dictionary/analysis-stream`（M1） | 词典内 AI 分析（流式） | 906231 |

额度：`AI_TUTOR`、`AI_CONVERSATION`、`AI_READING*` 等 feature（1482720）；429/403 由 `aiQuotaErrorMessage` 映射文案（934676）。

### 7.4 本地状态
- `useCustomThemeFavoritesStore`（`favoriteIds`，1507920 区）→ 自定义主题收藏（**持久化推测为 zustand persist**，待验证）。
- 聊天消息流由 AI SDK 的 `useChat`/transport 持有（1507900–1507960 区 `useState([])` + `DefaultChatTransport`），未见本地落库；历史由服务端 `/api/conversation/list` 提供。

### 7.5 证据要点
- 聊天端点是**流式**的 AI SDK transport（`api: '/api/ai/conversation/chat'` 作为 `DefaultChatTransport` 的 `api` 字段 1507965–1507975），非普通 `apiClient.post`。
- AI 同意书是独立资源（`/api/user/ai-consent`）且支持 `grantConsent`/`revokeConsent`/`clear` 三态（904995/905100/905114）。

---

## M8 统计 / 仪表盘 / 排行榜

### 8.1 用户视角
首页（`/dashboard`）聚合今天该学什么：今日新词/复习到期、课程进度卡、排行榜预览、未读消息角标；个人页有累计统计（XP、学习天数、正确率、完成单元、词书掌握）。

### 8.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 说明 |
|---|---|---|
| `fetchDashboard` | 1408008（端点 1408030） | `GET /api/dashboard` |
| 首页/仪表盘路由 `(tabs)/(home)/index.tsx` | 1407994–1408049（R3_map） | 仪表盘 screen |
| `dashboard-review-block` / `dashboard-review-block` CTA | 1407137 / 1407221 | 复习入口（R2 已证） |
| `LeaderboardPreview` | 1445261（端点 1445286） | 排行榜预览卡（dashboard 内） |
| `useUnreadMessagesCount` | 1408111 | 未读消息角标 → `.unreadCount` |
| `useProfileStats` | 1804727 区 | 个人统计（`GET /api/statistics`） |
| `ProfileHubScreen` | 1802125 | `/profile` 页（含统计入口） |
| `MembershipRow` | 2021293 区 | 设置-个人页会员行 |

### 8.3 关键 API
| 方法 | 路径 | 响应字段（实际读取） | 行号 |
|---|---|---|---|
| GET | `/api/dashboard` | 今日区块（`today.learn/review`，文案 key `dashboard:today.review.dueCaption` 2023118 等） | 函数 1408008 / 路径 1408030 |
| GET | `/api/leaderboard?type=weekly&limit={n}` | 榜单 | 函数 1445261 / 路径 1445286 |
| GET | `/api/statistics` | `totalXP, totalLearningDays, learnedToday, reviewedToday, correctRate, correctRateChange, completedUnits, calendarData, wordbookId, wordbookWordCount, vocabMastered` | 1804727（字段读取 1804820–1804850） |
| GET | `/api/messages/unread-count` | `.unreadCount` | 1408111（读取 1408125–1408135） |
| GET | `/api/study/due-count` / `daily-usage` | 见 R2 | 2022908 / 949651 |

### 8.4 本地状态
无独立 store；首页数据来自 query 缓存（React Query 风格 `useApi` hook，见 1793186–1793200 的 `useApi(fetcher)` 用法）。

### 8.5 证据要点
- 排行榜只是 dashboard 的**预览**组件（`LeaderboardPreview` 1445286），未见独立排行榜页面/路由（R3_map 80 条路由中无 leaderboard 页）→ 榜单完整页可能只在 web 端（**待验证**）。
- 正确率变化用 `correctRateChange` 单独字段给出（服务端算好），客户端不自己比历史。

---

## M9 账户 / 订阅 / 消息

### 9.1 用户视角
登录（Apple / Google / 邮箱 OTP / 手机 OTP）→ 会话由 better-auth 持有（`get-session`），
设置里可改偏好（`/api/user/preferences`）、AI 同意书、删除账号；付费有两条路：
① App 内 Apple IAP（RevenueCat 包装 + 服务端收据校验 `/api/iap/apple/verify`），② Stripe（webview 支付，回到 `/api/stripe/mobile-callback`）。
另有推荐码（referral）、促销（promo/active）、站内消息（`/api/messages`）。

### 9.2 入口页面 / 组件
| 组件 / 函数 | 行号 | 说明 |
|---|---|---|
| `InternalPaywall` / `handlePerformPurchase` / `handlePerformRestore` | 2041367 / 2040868 区 | 付费墙（`/subscription` 路由 2040868–2042854） |
| `createPurchaseLogicHandlers` / `throwIfNativeModulesNotAvailable` | 2040868 区 | 购买逻辑适配 |
| `Purchases`（RevenueCat 包装） | 801420 | RNWait：`isConfigured()`/`shouldUseBrowserMode`（807488） |
| `syncSubscription` | 1408859（端点 1408863） | `POST /api/subscription/sync` |
| `registerAppleAuthorizationCode` | 1370806（`/api/user/apple/authorization-code` 1370830） | Apple 登录授权码上传 |
| 登录路由 | `(auth)/login.tsx` 1370798、`(auth)/phone-otp.tsx` 1400769、`(auth)/login-otp.tsx` 1366343、`(auth)/register.tsx` 1402899、`(auth)/reset-password-otp.tsx` 1403968 | 各登录/注册流程 |
| `AuthScreenShell` / `AuthBanner` / `AuthLayout` | fnames | 认证 UI 壳 |
| `ReferralModal` | 1803369 | 推荐码弹窗（`/api/referral/code` 1803443） |
| `useAutomaticReferral` | 1400145 | 自动填推荐码（`/api/referral/validate?code=` 1400191） |
| 消息页 `/messages` | 1998314–2001597 | WebView/原生混合消息中心 |

### 9.3 关键 API
| 方法 | 路径 | 参数/说明 | 行号 |
|---|---|---|---|
| GET | `/api/auth/get-session` | 会话（`fetchUser` 904675；WebView 探针 2003341） | 904412 |
| POST | `/api/auth/update-user` | 改用户信息 | 2007413 |
| GET/PUT | `/api/user/preferences` | 偏好（`fetchUserPreferences` 908742 / `updateUserPreferences` 908751） | 908742 / 908751 |
| POST | `/api/phone-otp/send` | 手机验证码 | 693147 |
| POST | `/api/iap/apple/account-token` | RevenueCat 账户 token | 935919 |
| POST | `/api/iap/apple/verify` | `{purchaseToken}`（= `jwsRepresentation`，936056-936062 无 token 抛错） | 936079 |
| POST | `/api/subscription/sync` | 同步订阅状态 | 1408863 |
| GET | `/api/promo/active` | 促销 | 1413497 |
| GET | `/api/subscriptions?wordListId=` | 词书订阅状态 | 1443086（DELETE 同路径） |
| GET/POST | `/api/referral/{code,validate,apply}` | 推荐 | 1803443 / 1400191 / 691941 |
| GET | `/api/messages`、`?cursor=`、`/{id}`、`/read-all` | 站内消息 | 2005045 / 2005054 / 2005458 / 2005582 |
| POST | `/api/user/delete-account` | 注销 | 2021019 |
| GET | `/api/feature-promos` | 功能推广条 | 2012974 |
| GET | `/api/app/version?channel=` | 版本检查 | 1815531 |
| POST | `/api/stripe/create-checkout`、`/api/stripe/mobile-callback`、`/api/stripe/status` | Stripe 流程（webview） | endpoints 清单 |

### 9.4 本地状态
- 会话/用户：`fetchUser` 904675 / `setUser` 904690 / `clear` 904700（zustand + `partialize` 904314/904781）→ **持久化白名单**（推测为登录用户缓存）。
- `SessionProvider` 订阅 RevenueCat 配置状态（538585 `subscribeRevenueCatConfigured`、538960 `isRevenueCatConfigured`）。
- 付费墙：`throwIfNativeModulesNotAvailable`（2040868 区）→ 无原生模块时禁用 App 内购买（Expo Go/Web 回退 Browser Mode，807510-807526）。

### 9.5 证据要点
- **两条支付轨**：Apple IAP 走 RevenueCat SDK（现金/收据）+ 服务端 `/api/iap/apple/verify`；网页支付走 `/api/stripe/*` + webview（`isPricingPath` 2002362 区路由映射）。
- Apple 登录需要额外把 `authorizationCode` 传后端（1370830）——better-auth 的 idToken 之外的第二凭证。
- 消息接口有游标分页（`?cursor=`，2005054）与 `read-all`（2005582）。

---

## 跨模块共性结论（强证据）

1. **所有业务请求统一走 `apiClient`**（`_closure1_slot*.apiClient.get/post/put/delete`），错误统一为 `ApiError{status, code, reason, requiredUnitId?}`；AI 相关走 `aiFetch`（150797? / 906206），其余走 `apiClient`。
2. **额度/付费墙机制是统一的 feature 枚举**：`doc/feature` 表在 1482720 —— 含
   `DICTIONARY_LOOKUP / DICTIONARY_ANALYSIS / DICTIONARY_TRANSLATE / TEXT_TRANSLATE / TEXT_TRANSLATE_EXPLAIN / WORD_LIST_IMPORT(+AI) / AI_TUTOR / AI_CONVERSATION / AI_READING* / SPEECH_EVALUATE / TALK_TIME_TURN / DAILY_WORD_LIMIT / CAP_SNAP_AI / CAP_ENRICH / VOCAB_BOOK_ADD / TTS_SYNTH / LISTEN_SECONDS / SYLLABLE_GAME* / MEMORY_GAME* / WORDLE_* / CROSSWORD_* / GAME_PEEK / STUDY_EXPLAIN / WORD_LIST_GENERATE`。
   「免费额度」限值集中在 `LISTEN_LIMITS / VOCAB_BOOK_LIMITS / WORD_LIST_GENERATE_LIMITS`（1482629 区）。
3. **凭据/资源前缀统一由 apiClient 注入**，201/202 行号可见 `resolveApiUrl`（934615）与 `buildDictionarySaveRequest`（934751）。
4. **绝大多数模块不本地落库**：只有 (a) 课程单元内容文件缓存 `Directory(document,'course-v3')`（1761533）、(b) 设置类 zustand persist（uiStore/dictionary prefs/listen settings）、(c) 当前词书 id 缓存（`useCurrentWordListStore` 935047）会持久化。

## 产物索引

- `EVIDENCE.md`：96 条证据块（行号 + 原文），由 `make_evidence.py` 生成，覆盖 M1–M9 + i18n 命名佐证。
- `snippets/`：43 个函数原文（带绝对行号头），索引 `snippets/_INDEX.tsv`（模块	函数	起行	止行	文件）。
  重要：`M1_detectSearchMode_L905155`、`M1_lookupDictionaryWord_L908643`、`M2_fetchWordLists_L935047`、
  `M3__fetchCourseV3Bootstrap_L1760105`、`M3__openCourseV3Unit_L1760260`、`M3__saveCourseV3Progress_L1760664`、
  `M4_fetchListenQueue_L1443580`、`M4_postListenProgress_L1443717`、`M4_applyFreeSeconds_L1993284`、
  `M5_fetchSyllableSession_L2092010`、`M6_fetchCapEntries_L1451960`、`M7_ConversationChat_L1507601`、
  `M8_fetchDashboard_L1408008`、`M9_fetchUser_L904675`。
- 工具：`ctx.py`（--at/--fn/--fnlist/--grep）、`make_evidence.py`、`make_snippets.py`（全部只读 decompiled.js）。

## 未解 / 待验证清单
1. `/api/dictionary/translate-text-xs` 在 RN bundle 中不存在（只有 `translate-text`/`translate-explain`）。
2. `/api/initials`、`/api/vowels`、`/api/finals`、`/api/training/basics` 未在 RN 侧找到真实调用（字母题库本地 `initials.ts`）。
3. `CourseV3CardRenderer` 的布尔表（1865445）语义未定。
4. 听力 gap 档位 ↔ 静音 mp3 时长映射未直接证实；`LISTEN_PROGRESS_SAMPLE_RATE` 用法未追到调用点。
5. 词典搜索历史（chips）的持久化位置未定位。
6. 排行榜独立页面是否存在（仅见 dashboard 预览）。
7. `cap/snap` 图片压缩参数与 cap 词库的本地缓存未证实。
8. 付费墙 `InternalPaywall` 内部产品 ID / offering 读取细节未展开（RevenueCat `getOfferings` 仅在 `866622` 附近见到错误文案）。
9. AI 聊天消息是否落本地库未证实（推测不落）。
10. ~~`word-lists` 详情页的「已知」开关端点~~ → **已解**：`knownToggleFor`（2109706）用 `suspendedAt` 判定「已知」（与 R2 的 `isMastered` 一致），开关直接调 `suspendWord/unsuspendWord/suspendWords/undoSuspendWords`（2104639 模块内 +1834/+1953/+2223/+2520/+2712 → 绝对行 2106472 / 2106591 / 2106861 / 2107158 / 2107350），即 `/api/study/suspended-words`。
