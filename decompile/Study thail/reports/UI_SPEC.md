# UI_SPEC 摘要（UI 重建 C 路 · 界面/按钮/参数/题型规格）

**全文**：`/var/minis/workspace/StudyThai/reconstructed/UI_SPEC.md`（约 73 KB，10 章 + 表格为主）
配套代码：`reconstructed/prototype/`（可运行 HTML 原型）、`reconstructed/rn/`（RN TSX 重建）

## 一句话

学新词（Learn）= 客户端纯函数节奏状态机（学 2–3 卡 → 考 1–2 题 → 错则回炉 / 错满 3 次放弃）+ 唯一写操作 `POST /api/study/session`（**只在测验答对时**发，`isCorrect = 该词此前一次都没错过`）；
复习（Review）= 服务端 SRS 的"播放器"（拉队列 → 本地判分 → 逐题 fire-and-forget 上报 → 结算），客户端唯一算法是**本地重练轮（上限 3）**与 **drill carry 队列（重试上限 3）**。客户端 **0 处 SRS 间隔计算**。

## 页面与路由

| 路由 | 组件 | 证据 |
|---|---|---|
| `/study` | `StudyLandingScreen`（mod 8853，L2023625） | `study-landing-header` / `study-review-block` / `study-learn-block` / `study-landing-review`(L2023283) / `study-landing-learn`(L2023378) / `study-landing-browse`(L2023432) |
| `/study/session` | `StudySessionScreen` → `StudySessionScreenInner`（mod 8854，L2031375 / 正文 L2023751–2031372） | 参数 `mode / questionType / wordListId / retryNonce`；remount key = 四者拼接（L2031426–2031440） |
| `/study/focus-practice`、`/word-lists/public`、`/settings/learning`、`/(tabs)/(home)` | 各空态/完成页的跳转目标 | — |

`resolveStudySessionKind`（L2032241）：`questionType → 'focus'`；否则 `learn / review / daily(未传)`；非法 mode 抛错。

## 两个数字口径（易错）

- due count：无 `wordListId` → `GET /api/study/due-count` 读 **`count`**（L2022908/2022924）；有 `wordListId` → 词书详情 **`dueReviewCount`**（L2023026）。
- 每日额度：`GET /api/study/daily-usage` → `{used, limit(默认30), remaining, canStudy, isPro, learnedToday}`；耗尽信号是服务端 403 `DAILY_NEW_WORD_LIMIT_REACHED`（客户端不自己数）。

## Learn 状态机常量（L2032995–2033000）

`LEARN_STUDY_BEFORE_TEST={min:2,max:3}`、`LEARN_TEST_BLOCK={min:1,max:2}`、`LEARN_MAX_WRONG=3`；
`advance` 六步：testQueue → (studiedSinceTest≥gap && awaitingTest) → relearn → 新词 → awaitingTest → null（组末）。

## 关键 testID 一览（全部实测命中）

落地页：`study-landing-header|review|learn|browse`、`study-review-block`、`study-learn-block`、`dashboard-review-block`、`dashboard-review-pill`
顶栏：`progress-section-header-row` / `progress-section-bar`、`learn-mark-known`(L2028966)、`study-settings-button`(L1799373)、`study-settings-popover|sheet`、`study-settings-{review-mode,review-size,learn-order}{,-normal,-drill,-sequential,-shuffle}`
答题：`course-v3-question-<type>`、`course-v3-option-`、`course-v3-feedback`、`course-v3-check-inactive`(L1937775)、`study-learn-reveal`(L1947564/L1946101)、`study-skip-link`(L2030447)、`session-footer|-host|-submit`(L1847508/518/534)、`study-progress-in-content`(L2030039)、`study-review-source`(L2030237)、`feedback-continue-button`
learn 底栏与学卡：`learn-bottom-bar`(L2030513)、`learn-session-words`、`learn-brainwash`、`learn-back-to-current`(L2030849)、`study-learn-detail`(L2033997)、`learn-main-card`、`learn-word-thai|ipa`、`learn-audio-bar`、`learn-play-word(-slow)`、`learn-senses`、`learn-examples`、`learn-parts`、`learn-favorite`、`learn-detail-sheet`、`learn-shadowing-sheet`、`learn-session-words-sheet`、`learn-revisit-banner`、`learn-shadowing-record`(L2036218/2036550)
完成页：`study-learn-complete`(L2031313/1520)、`-result`、`-stats`、`study-learn-pending`(L2031566)、`study-learn-retry-pending`(L2031637)、`study-learn-more`(L2031663)、`study-learn-go-review`(L2031690)、`study-learn-back-home`(L2031702)
结算：`session-complete`(L2031165)、`session-round-complete`(L2031168)、`course-complete`、`course-complete-score`、`course-complete-retry-primary-button`、`course-complete-continue-button`
空/阻断/失败：`study-learn-empty(-state|-message|-switch-wordbook|-settings|-browse)`、`study-learn-blocked(-state|-switch-wordbook|-back)`、`study-learn-load-failed(-state)`、`page-error-retry`、`session-empty(-state|-back)`、`study-review-empty`、`study-review-empty-current-list`、`study-review-empty-state`、`study-review-go-learn`、`study-review-empty-switch-wordbook`、`study-review-empty-question-type(-state)`、`study-review-empty-change-question-type`、`study-entry`、`study-start-button`、`study-drill-retrying`、`study-drill-load-error(-state|-state-retry)`

## 按钮

**47 条**（含 Dashboard 3 条外部入口；会话+落地页去重 44 条），逐条给出「按钮名 / 界面 / testID 或 key / 动作 / 条件 / 行号」——见全文 §7（7.1 落地页、7.2 顶栏与退出、7.3 答题区、7.4 Learn 专属、7.5 空/阻断/失败态、7.6 结算页）。

## 题型（18 种 snake_case，11 个组件，4 个 SINGLE_ATTEMPT）

`thai_to_meaning / meaning_to_thai / audio_to_thai / audio_to_tone / concept_choice / sentence_to_meaning`（6 型共用 `ChoiceQuestion`）、`dialogue_reply`、`matching`、`assemble_thai / assemble_audio / assemble_word`（`AssembleQuestion`）、`word_boundary`、`writing_check`、`meaning_to_writing`、`speech_repeat`、`audio_to_number`、`tone_decision`、`sentence_cloze`。
`SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}`（L1938086–1938090）。未注册 type → `contractViolation('mobile question.type 未注册题型组件')`，不渲染不上报。
判分四类：(a) `option.isCorrect`（choice/dialogue）；(b) `normalizeThaiText` 后严格相等（write/cloze/speech）；(c) 数组顺序严格相等（assemble/word_boundary）；(d) 笔迹 DTW 打分（writing_check）；声调用 `expectedToneV3` 表。
`study:questionTypes.*` 那 6 个名字（thaiToChinese 等）**不是** `question.type`，只是 focus 的标题文案。

## 参数与接口

`GET /api/study/session/v3`：`questionType? / wordListId? / mode / locale` + `learnOrder`（仅 learn）+ `reviewWriting=0`（仅关闭时、仅 review）+ `reviewSize` + `reviewMode`（仅 review）+ 自动注入 `currentWordListId`；`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`。
`POST /api/study/session` 两种 body：Learn `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（无 `isNewWord`）；Review `{…, isNewWord, senseKey?}`。单题对象、单位 ms、不读响应。
响应：`session{id,newWordsCount,reviewWordsCount}`、`questions[{id,type}]`、`questionMeta[qid]{wordId,senseKey,isNewWord,appearanceCount,learnKind}`、`wordEntries[wordId]{thai,ipa,senses,audioUrl}`、`vocabulary`、`audioIndex`、`meta{hasDueReview,learnEmptyReason,reviewEmptyReason}`、`message`。
签名：`X-App-Signature = lower_hex(HMAC-SHA256(key=Info.plist 密钥, 11 段 canonical))`，`keyId='ios:v1'`（运行时拼接）。

## 本地状态

`uiStore` persist key **`ui-store` version 2**（L1461751）；默认 `reviewWriting=true`、`reviewSize='10'`、`reviewMode='normal'`、`learnOrder='sequential'`、`focusShowIpa=false` 等（L1461892 区）。
会话态**全在内存**（`StudySessionScreenInner` 全区间 AsyncStorage 0 命中）→ 不可跨进程恢复。总进度/已学单词/掌握度全服务端：`GET /api/study/learned`、`isMastered = suspendedAt != null || mastery >= 80`。

## 代码可行性

原始 TSX **无法恢复**（Hermes 字节码，JSX/Hook/样式全编译掉）→ **可 1:1 功能重写**。
两份重建代码入口：`reconstructed/prototype/index.html`（无构建 HTML 原型：core.js / mock-api.js / questions.js / app.js + test.js）；`reconstructed/rn/src/`（types/api/strings/grading + components/* + learn/learnFlow.ts + review/reviewQueue.ts + theme.ts；屏幕级 TSX 待补）。
原型内部 testID 与生产 ID 有差异，验收以全文 §7 的生产 testID 为准。

## 未确认项（15 条，全文 §10）

1 `session-round-complete` 判定 = `localRetryPrompt` state（代码实测），但 `roundComplete.title/wrongCount/allCorrect` **无消费点**（弹窗文案未渲染）· 2 退出弹窗 `onConfirm` 内 `_closure2_slot134()` 疑 `trackAbandoned` · 3 `audio-to-chinese` 对应的 `question.type` 不在注册表 · 4 `learnOrder` 服务端语义 · 5 `learnKind` 不上报（已确认为"不上报"而非未知） · 6 `filterWrongList` 去重 Set 语义 · 7 连对奖励计数消费点 · 8 `POST /api/study/session` 响应体 · 9 `LEARN_SESSION_EXPIRED`/`SENSE_CARD_UNAVAILABLE` 触发条件 · 10 `isDrillProExpired` 字段 · 11 `xpEarned` 业务含义（本地秒数占位） · 12 `study-review-source` 文案分支 · 13 `study-progress-in-content` 显示条件 · 14 原型 testID 对齐 · 15 `rn/` 屏幕级 TSX 尚未生成
