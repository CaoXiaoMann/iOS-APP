# StudyThai.ai — 「学新词（Learn）/ 复习（Review）」React Native (Expo) 源码重建（B 路）

> 本目录是**可读的等价重写**，不是原码字节级恢复。原 App 的 `main.jsbundle` 是 Hermes v96 字节码 →
> 由 hermes-dec 反编译成寄存器级伪 JS（`decomp/A/decompiled.js`，2,123,259 行，不可直接运行）。
> 依据：`decomp/R2_*`、`R4_logic/*`、`R5_report/FINAL_REPORT.md`、`R6_types/QUESTION_TYPES.md`、
> 以及 **`reconstructed/UI_SPEC.md`（本轮的主要对齐标尺）**。
> 所有行号 `Lxxxxxxx` 均指 `decomp/A/decompiled.js` 的 1-based 行号；`§x.y` 指 UI_SPEC 的章节。

**本轮（B 路补全）结论（先看这一行）**

| 指标 | 结果 |
|---|---|
| 按钮对齐（UI_SPEC §7 去重后的 **44 条**） | **36 条完全对齐** / **6 条部分对齐（UI+testID 有，能力或子 testID 缺）** / **2 条未实现** |
| 题型覆盖（18 种 snake_case） | **18/18** 注册表可分派 + 组件可渲染 + mock 可覆盖（`audio_to_tone / concept_choice / sentence_to_meaning / dialogue_reply / assemble_thai / assemble_audio / assemble_word / writing_check` 已补进 `mockSession`） |
| `SINGLE_ATTEMPT_TYPES`（4 型） | 生效：全局一次性上报守卫 + 4 型「提交」按钮 `course-v3-check-inactive` + 非 SINGLE_ATTEMPT 才允许组件内重试 |
| 渲染分支（§1.5 共 11 个） | 11/11 全部落地（顺序见 §4） |
| 静态自检 | `node tools/check_consistency.mjs` → **0 错误**（import 解析 / 题型 / SINGLE_ATTEMPT / 文案 key） |
| 类型检查 | `tsc --noEmit --strict`（自写 shim）→ 仅剩 4 条 shim 假错误（JSX `key` 属性） |

---

## 1. 文件树（36 文件 / 约 7.7 千行）

```
rn/                                          384 KB / 36 文件
├── README.md                             ← 本文件
├── tools/
│   └── check_consistency.mjs        165   ← 静态一致性自检（import/导出/题型/SINGLE_ATTEMPT/文案 key/testID 清单）
├── app/                                  ← expo-router 文件路由
│   ├── _layout.tsx                   19
│   └── study/
│       ├── index.tsx                310   ← StudyLandingScreen（§2：双卡片 + 浏览词书 + 当前词书行）
│       └── session.tsx             1569   ← StudySessionScreen + Inner（§1.5 的 11 个渲染分支全部落地）
└── src/
    ├── theme.ts                      55   ← 占位色值 + toneAccent(studySessionTone)
    ├── learn/learnFlow.ts           288   ← Learn 状态机（mod 8857）纯函数
    ├── review/reviewQueue.ts         247   ← drill 队列 + retryRound + 四道闸门（mod 7883 / 8731）
    └── study/
        ├── types.ts                 338
        ├── api.ts                   598   ← query/头/body 契约 + mock（含 word-lists / word-list detail / 18 型 mock）
        ├── grading.ts               280   ← 判分纯函数 + normalizeThaiText + expectedToneV3
        ├── strings.ts               188   ← zh-Hans 文案（122 key，逐条标来源）
        ├── questionRegistry.ts       84   ← 18 type → 11 组件 + SINGLE_ATTEMPT_TYPES + contractViolation
        └── components/
            ├── questionProps.ts           63   ← 题型组件公共 props（含 singleAttempt / registerSubmit 桥）
            ├── QuestionCardV3.tsx        200   ← 查表 + 一次性守卫 + course-v3-feedback + course-v3-check-inactive + study-skip-link
            ├── StatusScaffold.tsx         75   ← 空态/阻断/失败/开始卡脚手架（本轮新增）
            ├── ExitConfirmModal.tsx       75   ← 退出确认弹窗（本轮新增）
            ├── MarkKnownConfirmDialog.tsx 65   ← 「认识」首次确认弹窗（本轮新增）
            ├── StudySettingsPanel.tsx    215   ← 学习设置面板：reviewWriting / reviewMode / reviewSize / learnOrder（本轮新增）
            ├── LearnBottomBar.tsx        194   ← learn-bottom-bar：词表/洗脑/跟读/下一词 + 词表 sheet（本轮新增）
            ├── WordCard.tsx              309   ← 学卡本体 study-learn-detail（restyle 到 §3.4 的 testID 表）
            ├── ChoiceQuestion.tsx        192   ← 6 个 choice 家族 + DialogueReplyQuestion
            ├── AssembleQuestion.tsx      175   ← assemble_thai/audio/word
            ├── SentenceClozeQuestion.tsx 149
            ├── ToneDecisionQuestion.tsx  173   ← 注册底栏提交
            ├── MatchingQuestionV3.tsx    175   ← 注册底栏提交
            ├── WordBoundaryQuestionV3.tsx178   ← course-v3-boundary-retry（答错后 + retryAllowed）
            ├── SpeechRepeatQuestion.tsx  150   ← 注册底栏提交
            ├── WritingCheckQuestion.tsx  163   ← 注册底栏提交（打分仍为骨架）
            ├── MeaningToWritingQuestion.tsx 115
            ├── NumberInputQuestion.tsx    79
            ├── SessionResultView.tsx     129   ← 结算页 course-complete / session-complete / session-round-complete
            ├── LearnCompleteView.tsx     146   ← 学习完成页 study-learn-complete*
            ├── PrimaryButton.tsx          98
            ├── ProgressBar.tsx            46
            └── FeedbackBar.tsx            76
```

本轮**新增**：`tools/check_consistency.mjs`、`StatusScaffold.tsx`、`ExitConfirmModal.tsx`、
`MarkKnownConfirmDialog.tsx`、`StudySettingsPanel.tsx`、`LearnBottomBar.tsx`（+5 组件）。
本轮**重写/大改**：`app/study/session.tsx`、`app/study/index.tsx`、`WordCard.tsx`、`QuestionCardV3.tsx`、
`questionProps.ts`、`SessionResultView.tsx`、`strings.ts`、`api.ts`。

---

## 2. 一句话行为（与原 App 等价的部分）

- **Learn**：`GET /api/study/session/v3` → `learnFlow` 状态机控制「学 2–3 张卡 → 抽 1–2 题测验 →
  答对毕业并 `POST /api/study/session` 上报（body **无 `isNewWord`**、`isCorrect = (wrongCount ?? 0) === 0`、
  同一 cardKey 只报一次）/ 答错回炉（错满 3 次放弃）→ 新卡耗尽后把待考池考完 → `study-learn-complete`」。
- **Review**：客户端只是「播放器」。唯一的本地「算法」是 ① 本地重练轮 `retryRound`（上限 3，不上报）
  ② Pro 刷题模式的 drill carry 队列（`DRILL_MAX_RETRIES = 3`，同参数再拉一片）。
  **间隔重复（谁到期、下次何时复习）全在服务端，包内不存在。**

---

## 3. 按钮对齐表（UI_SPEC §7 去重后 44 条）

> 状态口径：**✅ 完全对齐** = testID + `t()` 文案 + onPress 全部按规格接线；
> **⚠ 部分** = 按钮/testID/文案在，但底层能力（音频 / 录音 / 落库 / 子 testID）缺失；
> **❌ 未实现** = 代码里没有该入口。每行「文件」列给出实现位置。

| # | 按钮（规格） | testID / 文案 key | 文件 | 状态 |
|---|---|---|---|---|
| 1 | 开始复习 | `study-landing-review` / `landing.review.cta` | app/study/index.tsx | ✅ → `goSession('review')`（带 wordListId） |
| 2 | 开始学习 | `study-landing-learn` / `landing.learn.cta` | app/study/index.tsx | ✅ `disabled = quotaReached` |
| 3 | 浏览词书 | `study-landing-browse` / `landing.browseWordLists` | app/study/index.tsx | ✅ `accessibilityRole:'link'` → `/word-lists/public` |
| 7 | 标为已掌握（挂起） | `learn-mark-known` / `suspend.markKnown` | app/study/session.tsx（顶栏）+ ExitConfirm/… | ✅ PUT → toast `suspend.done` + **Undo → `DELETE ?undo=1`** |
| 8 | 打开学习设置 | `study-settings-button` / `settings.openButtonLabel` | session.tsx + StudySettingsPanel.tsx | ✅ 面板含 reviewWriting / reviewMode(normal·drill) / reviewSize(10·15·20) / learnOrder(sequential·shuffle)，drill 非 Pro 时 disabled |
| 9 | 退出弹窗·继续学习 | `exitModal.continue`='继续学习' | ExitConfirmModal.tsx | ✅ 只关弹窗 |
| 10 | 退出弹窗·退出并结算 | `exitModal.exit`='退出并结算' | ExitConfirmModal.tsx → `handleExitConfirm` | ✅ 关弹窗 → 埋点（推测 `trackAbandoned`）→ `router.back()` |
| 11 | 待重试提示 | `learn.pending.title`（subInfoText） | ExitConfirmModal.tsx | ✅ `failedList.length > 0` 才显示 |
| 12 | 开始学习（手动） | `study-start-button` / `loading.startStudy` | session.tsx（`study-entry`） | ✅ 写计时起点 + `setStarted(true)` + `study_session_started` 日志 |
| 13 | 检查/提交（SINGLE_ATTEMPT） | `course-v3-check-inactive` / `strings.submit` | QuestionCardV3.tsx + 4 个组件 `registerSubmit` | ✅ 仅 4 型且未解决时渲染 |
| 14 | 看答案 / 检查（choice 类） | `study-learn-reveal` → `learn.reveal`；已选 `feedback.check`='检查' | ChoiceQuestion.tsx | ✅ `checkSelectionAnswer` 只信服务端 `isCorrect` |
| 15 | 看答案 / 检查（assemble 类） | `study-learn-reveal` | AssembleQuestion.tsx | ✅ `arraysEqual(texts, question.pieces)` |
| 16 | 这题先跳过 | `study-skip-link` / `session.skipQuestion` | QuestionCardV3.tsx（`!learnMode` 才渲染）+ session `handleSkip` | ✅ `reason = type==='meaning_to_writing' ? 'typing_skip' : 'generic'` + 埋点日志 + 错题入 `wrongList` |
| 17 | 连线（进度/配对） | `course-v3-match-progress` | MatchingQuestionV3.tsx | ⚠ 配对交互与判分已实现（全配对命中才算对），**进度 testID 未加**（现为 `course-v3-match-thai-*` / `-meaning-*`） |
| 18 | 词边界·重试 | `course-v3-boundary-retry` | WordBoundaryQuestionV3.tsx | ✅ 仅「已答错 + 非 SINGLE_ATTEMPT」显示（`retryAllowed`） |
| 19 | 口语·录音 开始/停止/跳过 | `course-v3-speech-record` / `-recording-stop` / `-recording-start` / `-speech-skip` | SpeechRepeatQuestion.tsx | ⚠ 有 `-record`（按钮）/`-recording-stop`（提交）；**`-recording-start`、`-speech-skip` 未加**；无真实录音/ASR（mock 用 expected 文本） |
| 20 | 反馈继续 | `feedback-continue-button` | session.tsx（`session-footer-submit` 内） | ✅ review → `handleNext` / learn 测验 → `handleLearnTestDone` |
| 21 | AI 解析重试 | `course-v3-ai-explain-*` | —（AiExplainCard 未重建） | ❌ 未实现（模块 8736 的界面与请求契约未在证据里展开） |
| 22 | 下一词 | `feedback-continue-button` / `learn.next` | LearnBottomBar.tsx → `handleLearnStudyDone` | ✅ busyRef 门禁 |
| 23 | 本轮词表 | `learn-session-words` + sheet `learn-session-words-sheet(-content/-list)` / `learn-session-word-*` | LearnBottomBar.tsx | ✅ 打开前先停洗脑；未学词遮罩 `learn-session-word-masked` |
| 24 | 洗脑 / 停止 | `learn-brainwash` / `learn.brainwash` · `learn.brainwashProgress` | LearnBottomBar.tsx | ⚠ 状态与文案（`洗脑 {current}/{total}`）已接线，**不播音频**（无 TTS 引擎） |
| 25 | 跟读（按住录音） | `learn-` 前缀（现 `learn-shadowing-hold`）、结果 `learn-shadowing-record` | LearnBottomBar.tsx | ⚠ 按钮在、只打日志；**无录音/DTW/上传** |
| 26 | 返回当前词 | `learn-back-to-current` / `learn.backToCurrent` | LearnBottomBar.tsx + `revisiting` state | ✅ |
| 27 | 播放发音 / 慢速 | `learn-play-word` / `learn-play-word-slow` / `learn.playWord`、`learn.slow` | WordCard.tsx | ⚠ 按钮与文案已接线，**`playAudio/playTts` 未实现**（只 warn） |
| 28 | 收藏 / 取消收藏 | `learn-favorite`（icon `learn-favorite-icon`） | WordCard.tsx | ⚠ 本地 toggle 文案切换，**未落库**（生词本接口未确证） |
| 29 | 义项详情 sheet | `learn-detail-sheet`（入口 `learn-detail-sheet-open`） | WordCard.tsx | ✅ 多义项时显示 |
| 30 | 跟读 sheet | `learn-shadowing-sheet` | — | ❌ 未实现（依赖 25 的录音能力） |
| 31 | 再学一组 | `study-learn-more` / `learn.complete.learnMore` | LearnCompleteView.tsx → `restartSession('learn', true)` | ✅ |
| 32 | 去复习 | `study-learn-go-review` / `learn.complete.goReview` | LearnCompleteView.tsx → `restartSession('review')` | ✅ |
| 33 | 返回首页 | `study-learn-back-home` / `session.backToHome` | LearnCompleteView.tsx → `/(tabs)/(home)` | ✅（原 App 是 `router.dismissTo`，这里 `replace`） |
| 34 | 重试储存 | `study-learn-retry-pending` / `learn.pending.retry` · `retrying` | LearnCompleteView.tsx → `handleRetryPending` | ✅ **本轮补上 `resultMapRef`**：按 cardKey 重放未成功的 `POST` |
| 35 | 浏览词书（learn 空态） | `study-learn-empty-browse` | session.tsx 分支 2 | ✅ `no_subscription` |
| 36 | 去设置（learn 空态） | `study-learn-empty-settings` | session.tsx 分支 2 | ✅ `scope_uwe_only` → `/settings/learning` |
| 37 | 切换词书（learn 空态） | `study-learn-empty-switch-wordbook` | session.tsx 分支 2 → `handleSwitchWordbook` | ✅（词书切换器本身为 mock：`restartSession` 重拉） |
| 38 | 切换词书（阻断态） | `study-learn-blocked-switch-wordbook` | session.tsx 分支 8 | ✅ 同上 |
| 39 | 返回首页（阻断态） | `study-learn-blocked-back` | session.tsx 分支 8 | ✅ 无可切换词书时才渲染（mock 有 2 本 → 默认走 38） |
| 40 | 重试（learn 加载失败） | `page-error-retry` / `common:retry` | session.tsx 分支 7 → `restartSession('learn', true)` | ✅ |
| 41 | 去学新词（review 空态） | `study-review-go-learn` / `review.goLearn` | session.tsx 分支 4 | ✅ `restartSession('learn')` |
| 42 | 切换词书（review 空态） | `study-review-empty-switch-wordbook` | session.tsx 分支 4 | ✅ `current_list_no_learned` |
| 43 | 换题型（专项空态） | `study-review-empty-change-question-type` | session.tsx 分支 3 | ✅ `/study/focus-practice`（原 App `dismissTo`，这里 `replace`） |
| 44 | 返回首页（通用空态） | `session-empty-back` | session.tsx 通用空态 | ✅ |
| 45 | 重试（drill 加载失败） | `study-drill-load-error-state-retry` | session.tsx 分支 6 | ✅ 重新 `continueDrill(index)` |
| 46 | 重练错题 / 继续练习 | `course-complete-retry-primary-button` | SessionResultView.tsx | ✅ 普通：`router.replace` + 新 `retryNonce`（**不传错题 id**）；重练轮：本地 `setQuestions(wrongList)` |
| 47 | 结束学习 / 返回首页 | `course-complete-continue-button` | SessionResultView.tsx | ✅ 普通：`router.back()`；重练轮：关提示 → `trackSessionCompleted` → 结算 |

**统计：44 条中 ✅ 36 条、⚠ 6 条（#17 #19 #24 #25 #27 #28）、❌ 2 条（#21 #30）。**
（未在 44 条内的另两个 Dashboard 入口 #5/#6 与 `CurrentWordbookRow` #4 属 Dashboard/组件内，未实现 Dashboard 路由。）

**额外落地、规格里点名但不在按钮表的 testID**（均逐条接线）：
`study-landing-header` · `study-landing-current-wordbook` · `study-landing-loading` ·
`study-review-block` / `study-learn-block` / `dashboard-stat-new-words` ·
`study-learn-from-word-list` / `study-learn-quota-notice` / `study-learn-today-value` ·
`study-landing-tick` · `progress-section-header-row` / `progress-section-bar` / `progress-count-label` ·
`study-progress-in-content` · `study-review-source` · `session-footer` / `-host` / `-submit` ·
`session.loadingQuestions` · `study-entry` / `study-start-button` · `study-learn-empty`(+`-state` `-message`) ·
`study-learn-blocked`(+`-state`) · `study-learn-load-failed`(+`-state`) · `study-review-empty(-state)` ·
`study-review-empty-current-list` · `study-review-empty-question-type(-state)` · `session-empty(-state)` ·
`study-drill-retrying` / `study-drill-load-error(-state)` · `course-v3-question-<type>` · `course-v3-feedback` ·
`course-v3-check-inactive` · `study-learn-complete`(+`-result` `-stats` `-quota`) · `study-learn-pending` ·
`session-complete` / `session-round-complete` / `course-complete` / `course-complete-score` ·
`study-learn-detail` / `learn-main-card` / `learn-audio-bar` / `learn-word-thai` / `learn-word-ipa` /
`learn-senses` / `learn-sense` / `learn-senses-masked` / `learn-examples` / `learn-parts` / `learn-part` /
`learn-revisit-banner` / `learn-bottom-bar` · `study-settings-sheet`(+各选项) · `mark-known-confirm-dialog` ·
`exit-confirm-modal` · `study-toast`(+`-undo`)。
（完整清单：`DUMP_TESTIDS=1 node tools/check_consistency.mjs`，当前 **152** 个 testID。）

---

## 4. 渲染分支顺序（UI_SPEC §1.5，1:1 落地在 `session.tsx`）

| 顺序 | 分支 | 判定 | 外层 testID | 状态 |
|---|---|---|---|---|
| 1 | 加载 | `loading` | `session.loadingQuestions` | ✅ |
| 2 | 学习空态 | `mode==='learn'` 且 `meta.learnEmptyReason` | `study-learn-empty` | ✅ 四种 reason 的 CTA 各自对应（`no_subscription→browse`、`scope_uwe_only→settings`、`books_exhausted→switch-wordbook`、`quota_reached→无 CTA`） |
| 3 | 专项空态 | `reviewEmptyReason==='question_type_unavailable'` | `study-review-empty-question-type` | ✅ |
| 4 | 复习空态 | `reviewEmptyReason` 存在 | `study-review-empty-current-list` / `study-review-empty` | ✅ |
| 5 | 通用空态 | 无题 / 非 learn 无 session | `session-empty` | ✅ |
| 6 | drill 重试 / 失败 | `drillStatus==='retrying' \| 'error'` | `study-drill-retrying` / `study-drill-load-error` | ✅ |
| 7 | Learn 加载失败 | `isLearn && (loadFailed \|\| !session)` | `study-learn-load-failed` | ✅（为可达性**提前**到分支 3/4 之后，见下注） |
| 8 | 词书阻断 | `isLearnWordListBlocked(meta)` | `study-learn-blocked` | ✅（原因码字段名**未确认**，防御式读 3 个候选字段） |
| 9 | 结算 | `completed` | `session-complete` / `session-round-complete` | ✅ |
| 10 | 学习完成 | `mode==='learn' && completed` | `study-learn-complete` | ✅ |
| 11 | 正常答题 | — | `study-entry` → 学卡 / 题卡 | ✅ |

> 注：规格里分支 7 排在 5/6 之后，但「加载失败 ⇒ 无题」会让分支 5 先命中、7 永不可达。
> 本实现把 7 提前到 4 之后（行为等价，且 5 的通用空态只服务非 learn），已在代码注释标明。

## 5. 关键流程对齐

| 流程 | 规格 | 实现位置 | 状态 |
|---|---|---|---|
| remount key | `questionType\|wordListId\|mode\|retryNonce` | `StudySessionScreen` | ✅ |
| `resolveStudySessionKind` | focus > learn > review > daily，非法 mode 抛错 | 同文件导出纯函数 | ✅ |
| 请求 query | `questionType? wordListId? mode locale` + `learnOrder`(learn) + `reviewWriting=0`(review,关时) + `reviewSize` + `reviewMode`(review) + 自动 `currentWordListId` | `src/study/api.ts` | ✅（`buildSessionUrl`，有单测脚本覆盖） |
| `suppressPaymentRequired` | `mode==='learn' \|\| (mode==='review' && !!questionType)` | api.ts | ✅ |
| 402/requiresPro | learn 弹付费墙 `study_learn_pro` | session.tsx 错误分支 | ⚠ 只有 warn + 文案占位（无付费墙 UI 组件） |
| 429 独立分支 | 独立 toast | session.tsx | ✅ |
| 四道闸门 | 无题/重练轮/drill 重试/缺 meta 都不报 | `reviewQueue.shouldSyncProgress` + `handleAnswer` | ✅ |
| 组末三分支 | 全对→结算；`retryRound===0`→`session-round-complete`；`<3`→本地重练；否则结算 | `handleRoundEnd` | ✅ |
| 本地重练轮「确认弹窗」 | 规格 §3.6.2 注：就是 `session-round-complete` 本身（无独立 Modal） | `SessionResultView isRoundMode` | ✅ 以 `roundComplete.wrongCount`（'有 {count} 道题答错了，是否重新练习？'）作描述行（**该 key 原 JS 0 消费，标推测**） |
| drill 续片 | `meta.hasDueReview` 驱动；`drillNextChunk` 新片在前、错题穿插；耗尽 → 结算 | `continueDrill` | ✅ |
| 挂起（已掌握） | PUT + toast `suspend.done` + Undo | `handleSuspend` | ✅ Undo 走 `DELETE /suspended-words/{id}?undo=1` |
| learn「认识」 | 首次 `MarkKnownConfirmDialog` → `markLearnStudyKnown` → toast Undo `unmarkLearnStudyKnown` | `handleLearnKnown` / `doLearnKnown` | ✅（`hasSeenMarkKnownConfirm` 用组件内 state 代替 uiStore 持久化） |
| learn 403 三码 | `DAILY_NEW_WORD_LIMIT_REACHED`（toast + 立刻结算）/ `LEARN_SESSION_EXPIRED`（`router.replace('/study')`）/ `SENSE_CARD_UNAVAILABLE`（移出重试队列） | `syncLearnGraduation` | ✅ |
| 学习设置面板 | `study-settings-*` 全套 + 「修改从下一组题开始生效」 | StudySettingsPanel.tsx | ✅（uiStore 用组件内 state 代替持久化；`switchDrillToNormal`（Pro 过期回退）未实现） |
| 会话不可恢复 | 不写 AsyncStorage | 全文件无 storage 调用 | ✅ |

## 6. 18 题型覆盖

| # | `question.type` | 组件 | 分派 | 判分 | 底栏提交（SINGLE_ATTEMPT） | mock 覆盖 |
|---|---|---|---|---|---|---|
| 1 | `thai_to_meaning` | ChoiceQuestion | ✅ | `option.isCorrect` | — | ✅ |
| 2 | `meaning_to_thai` | ChoiceQuestion | ✅ | 同上 | — | ✅ |
| 3 | `audio_to_thai` | ChoiceQuestion | ✅ | 同上 | — | ✅ |
| 4 | `audio_to_tone` | ChoiceQuestion | ✅ | 同上 | — | ✅（本轮补） |
| 5 | `concept_choice` | ChoiceQuestion | ✅ | 同上 | — | ✅（本轮补） |
| 6 | `sentence_to_meaning` | ChoiceQuestion | ✅ | 同上 | — | ✅（本轮补） |
| 7 | `dialogue_reply` | DialogueReplyQuestion | ✅ | 同上 | — | ✅（本轮补） |
| 8 | `matching` | MatchingQuestionV3 | ✅ | 全部配对命中 | ✅ `registerSubmit` | ✅ |
| 9 | `assemble_thai` | AssembleQuestion | ✅ | `arraysEqual(texts, pieces)` | — | ✅（本轮补） |
| 10 | `assemble_audio` | AssembleQuestion | ✅ | 同上 | — | ✅（本轮补） |
| 11 | `assemble_word` | AssembleQuestion | ✅ | 同上 | — | ✅ |
| 12 | `word_boundary` | WordBoundaryQuestionV3 | ✅ | `arraysMatchExact(splits, correctSplit)` | 非 SINGLE → `retryAllowed` 重试 | ✅ |
| 13 | `writing_check` | WritingCheckQuestion | ✅ | ⚠ mock：≥1 笔即过；**DTW/角度/曲率/覆盖率未实现** | ✅ `registerSubmit` | ✅（本轮补） |
| 14 | `meaning_to_writing` | MeaningToWritingQuestion | ✅ | `checkWriteAnswer`（NFC+去零宽+`\u0E4D\u0E32→ำ`+空白折叠） | — | ✅ |
| 15 | `speech_repeat` | SpeechRepeatQuestion | ✅ | `isSpeechTextMatch`（归一化严格相等，无相似度阈值）；⚠ 无真实 ASR | ✅ `registerSubmit` | ✅ |
| 16 | `audio_to_number` | NumberInputQuestion | ✅ | `typed === expected` | — | ✅ |
| 17 | `tone_decision` | ToneDecisionQuestion | ✅ | `expectedToneV3({mark,liveDead,initialClass,vowelLength})` | ✅ `registerSubmit` | ✅ |
| 18 | `sentence_cloze` | SentenceClozeQuestion | ✅ | `selectedText === blank.thai` | — | ✅ |

- `SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}` → QuestionCardV3 计算
  `singleAttempt` 并下传：① 4 型显示 `course-v3-check-inactive`；② `retryAllowed = !singleAttempt`
  （`word_boundary` 的 `course-v3-boundary-retry` 因此只在非 SINGLE 型出现）；③ 组件的 `registerSubmit`
  把提交动作注册给底栏按钮（`tools/check_consistency.mjs` 会校验这 4 个文件都有 `registerSubmit?.(`）。
- 一次性上报守卫在 `QuestionCardV3.handleAttempt`（`hasAttempted` ref）：**每道题只向 session 回报一次**。
- 未注册 type → `contractViolation('mobile question.type 未注册题型组件')` + **不渲染、不上报**。

**题内 testID 与规格 §4.1 的对照（已改名对齐）**

| 组件 | 规格 testID | 本重建 |
|---|---|---|
| Choice/Dialogue 选项 | `course-v3-option-` / `question-option-` | `question-option-<id>` |
| Dialogue | `course-v3-reply-stimulus` / `-answer` | 复用 Choice 选项（未单独加 stimulus testID） |
| Assemble | `course-v3-assemble-bank` / `-answer-box` | ✅ 同名（提交 = `course-v3-assemble-check`，规格未给名） |
| SentenceCloze | `course-v3-cloze-tile-` / `-blank` / `-sentence` | tile ✅；`-sentence`/`-blank` 未加 |
| Number | `course-v3-number-input` | ✅（提交 `course-v3-number-check`） |
| MeaningToWriting | `course-v3-meaning-writing-input` | ✅（提交 `course-v3-meaning-writing-check`；`-wrong` 未加） |
| Speech | `course-v3-speech-paragraph` / `-record` / `-recording-start` / `-recording-stop` / `-speech-skip` | `-paragraph-thai` / `-record` / `-recording-stop` 有；`-recording-start`、`-speech-skip` 缺 |
| Matching | `course-v3-match-thai-*` / `-meaning-*` / `-progress` | 左右列 ✅；`-progress` 缺 |
| WordBoundary | `course-v3-boundary-` / `-retry` | ✅（提交 `course-v3-boundary-check`） |
| Writing | `course-v3-writing-*` | `-canvas` / `-letter`（规格只给到 `character.letter`） |

---

## 7. 已知未实现 / 未确认（**如实列出，未编造**）

### 7.1 未实现（能力缺，按钮多半是桩）
1. **网络**：`USE_MOCK = true`；真实 `apiClient` + 原生签名（`StudyThaiSignature`，11 段 canonical + `X-App-*` 头）**未实现**，签名算法**未从包里取出**。
2. **音频**：`playAudio`(L2025986) / `playTts`(L2026035)、洗脑 TTS 循环、答对音频、音频条播放 —— 全为桩。
3. **录音 / ASR**：`NativeRecorder` + `useRecorder` + 音文打分 —— `speech_repeat` mock 用 expected 文本；`learn` 跟读（`LearnShadowHoldButton`/`LearnShadowCard`）只有按钮。
4. **手写打分**：`scoreStroke` / `dtwDistance` / 角度·曲率剖面 / 覆盖率（mod 8752–8754）未实现 → `writing_check` mock 下「≥1 笔即过」。
5. **AI 解析**：`AiExplainCard`（mod 8736）与其重试（按钮 #21）、`FeedbackDrawerBody` 的义项/AI 两个 tab 未实现。
6. **跟读 sheet**（按钮 #30）、**`course-v3-match-progress`**、**`-recording-start` / `-speech-skip`**、`-cloze-sentence/-blank`、`-meaning-writing-wrong` 等子 testID 缺。
7. **词书切换器**：`WordbookSwitcher` 组件与 `PUT /api/study/current-word-list` 的 UI 未实现（落地页用「点一下切到下一本」的 mock，会话内 `handleSwitchWordbook` 只 `restartSession`）。
8. **uiStore**：zustand + persist（key `ui-store`，version 2）未实现 → 设置放组件 `useState`，不落盘；`hasSeenMarkKnownConfirm`、`thaiInputMode`、`typingHints` 等其它字段未纳入；`switchDrillToNormal`（Pro 过期回退 `normal`）未实现。
9. **全局 toast 组件**：用顶部 banner（含 Undo）代替；样式/动效非原样。
10. **埋点**：PostHog 6 事件只 `console.log`（`study_session_started` / `study_question_skipped` / `study_session_completed` / `study_session_abandoned` 等）。
11. **付费墙 `study_learn_pro`**：只有 warn + 文案，没有弹窗组件。
12. **Dashboard 入口**（按钮 #5/#6）与 `(tabs)` 路由组未实现（`app/_layout.tsx` 是最小根布局）。
13. **字体/色值/间距/圆角**：原主题系统（`SessionToneProvider` + levelTheme + 深色）未在证据里出现 → `theme.ts` 为占位；图标字体用 emoji 占位。

### 7.2 未确认（用推测值，代码里已标「未确认/推测」）
1. **词书阻断原因码挂在哪**：`isLearnWordListBlocked` 的 4 个码只知集合，不知字段名 → 防御式读 `meta.learnBlockedReason ?? meta.blockedReason ?? meta.wordListBlockedReason` + `meta.learnBlocked === true`。
2. **`roundComplete.title/wrongCount/allCorrect`** 在原 JS 中 0 消费（§10 #1）→ 本实现把 `wrongCount` 当 round 模式的描述行显示（业务上是「确认弹窗」的原意），**标注推测**。
3. **退出弹窗 onConfirm 的 `_closure2_slot134()`** 推测 = `trackAbandoned` → 只打日志。
4. **`MarkKnownConfirmDialog` 的正文文案**、`learn.know / learn.unknown` 的 key 名、`toneDecisionStrings` 中文措辞、`matching` 文案 → 推测。
5. **题干字段名**（`thai/text/prompt/sentence/phrase/expression`）、句子池 / chip bank / examples / parts 的结构 → 防御式读取。
6. **`learn.brainwashProgress` 的 `{current}/{total}` 语义**（当前词序号 / 总词数）→ 推测。
7. **`xpEarned`** = `Math.round((Date.now()-startTs)/1000)`（秒数当 XP）→ 照抄规格。
8. **`speech_repeat` 的 `scoreBasis` / `speechFeedbackKind` 分支展示** 未实现（只判通过/不通过）。

---

## 8. 校验情况（怎么跑、结果如何）

本机（iSH Alpine aarch64）**没有 RN / Expo 工具链**，无法 `expo start` / 真机构建。

**A. 静态一致性（可复现，零依赖）**

```bash
cd reconstructed/rn && node tools/check_consistency.mjs
# 扫描 35 个源码文件
# 题型：18/18 在注册表 ✓
# 文案 key：用到 92 个，已定义 122 个
# testID：152 个
# ✅ 无错误（import 解析 / 题型 / SINGLE_ATTEMPT / 文案 key）
```

脚本做 5 件事：① 每个相对 `import` 的目标文件存在、命名导入的符号在目标文件里 `export` 过；
② 18 个 snake_case 题型都在 `COURSE_V3_QUESTION_REGISTRY`；③ 4 个 SINGLE_ATTEMPT 组件都 `registerSubmit?.(`；
④ 代码里 `t('...')` 的 key 都在 `strings.ts` 里定义；⑤ 导出 testID 清单（`DUMP_TESTIDS=1`）。

**B. 类型检查（tsc 5.6.3 + 自写 shim，shim 不在交付目录内）**

```
tsc --noEmit --strict --jsx react-jsx --moduleResolution bundler --skipLibCheck
→ 仅剩 4 条 `Property 'key' does not exist on type ...`，全部来自 shim（自写 shim 没有声明
  JSX 的 key 属性；真实 @types/react 下不报）。0 语法错误、0 缺模块、0 类型不匹配。
```

**C. 未做**：RN 渲染测试（无渲染器）、E2E、真实后端联调、音频/录音/手写打分。

**D. 复现（在有 node 的环境）**

```bash
npm i -D typescript
npx tsc --noEmit --strict --jsx react-jsx --moduleResolution bundler --skipLibCheck \
  --lib ES2020,DOM app/**/*.tsx src/**/*.ts src/**/*.tsx
```

---

## 9. 与 `decomp/R7_refimpl/*.js` 的关系

`learnFlow.js` → `src/learn/learnFlow.ts`、`reviewQueue.js` → `src/review/reviewQueue.ts`、
`grading.js` → `src/study/grading.ts`（逐行等价 + 类型 + `expectedToneV3` / `isSpeechTextMatch` /
`deriveExpectedAnswerText` / `pickSenseText`）。`R7_refimpl/test.js` 的断言可按导出名一一对应接上。
