# R4 A4 路共享摘要 — 背单词(Learn) + 复习(Review) 逻辑可读化重写

产物目录：`/var/minis/workspace/StudyThai/decomp/R4_logic/`

| 文件 | 内容 |
|---|---|
| `LEARN_REVIEW_LOGIC.md` | 主文档：全景、用户旅程(Mermaid)、会话类型状态机、Learn/Review 分步规格表(每步带行号)、判分、结算、配额/付费、挂起、掌握度、字段模型、**客户端/服务端边界表**、未解问题 |
| `PSEUDOCODE_LEARN.md` | Learn 可读伪代码（拉会话→出题→作答判分→认识/不认识/挂起→进度保存→结算），附 slot 语义表、时序图、文案表 |
| `PSEUDOCODE_REVIEW.md` | Review 可读伪代码（due-count→到期判断→提前复习(无)→会话→判分上报→错题处理→drill→本地重练轮→skip→结算→nextReview 展示） |
| `API_SEQUENCE.md` | 12 个请求的方法/路径/query/body/响应消费字段/调用时机/行号 + 埋点表 + 反证 |

全部行号 = `decomp/A/decompiled.js`（1-based）。**本轮的 5 条修正以 `decompiled.js` 原文为准**（见下）。

## 1. 核心结论（有行号）

1. **谁做什么**：服务端给题（`GET /api/study/session/v3` 的 `questions[].type` + `questionMeta` + `wordEntries`）；客户端只做「组内节奏 + 本地判分 + 逐题上报 + 展示」。客户端**无 SRS**（无 interval/ease/fsrs/sm2），`nextReview` 只在 4 处读服务端属性并判 null（1983114/1983392/2106604/2106871）。
2. **Learn 状态机 = 客户端纯函数 module 8857**（2032580–2033000）：常量 `LEARN_STUDY_BEFORE_TEST{2,3}` / `LEARN_TEST_BLOCK{1,2}` / `LEARN_MAX_WRONG 3`（2032995–2033000，disasm #73523）。学 2–3 卡 → 抽 1–2 题测验 → 错则 `relearn`、错满 3 次 `removed`；「认识」= `studied`+`removed`（不进测验、不推进 `studiedSinceTest`）。6 个导出：`createLearnFlow` / `learnFlowIntroducedCount` / `completeLearnStudy` / `markLearnStudyKnown` / `unmarkLearnStudyKnown` / `completeLearnTest`（`advance` 私有）。
3. **Learn 唯一写操作**：`POST /api/study/session`，**只在测验答对时**（2027659–2027660）发，body `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（2026680–2026705）；其中 **`isCorrect = (wrongCount[itemId] ?? 0) === 0`**（本题是否一次通过，2027682–2027684）；`cardKey = wordId | wordId:senseKey`，`settledKeys` 去重；成功后 `invalidateDailyWordCache()`（2026721）；失败进 `failedList`（完成页可重试），403 三个码各有分支（配额/会话过期/义项不可用）。
4. **Review 上报四道闸门（本轮修正，替代 R2 的说法）**：① 当前题存在 ② **`retryRound === 0`** ③ **`!isDrillRetry`** ④ `questionMeta[qId]` 存在（2026288–2026327）。任一不满足 → 既不 POST 也不发 PostHog 埋点。body 比 learn 多 `isNewWord`（2026395–2026414），fire-and-forget（catch 只 warn / 403 `SENSE_CARD_UNAVAILABLE` 弹 toast）。
5. **到期数**：`GET /api/study/due-count` → **`response.count`**（2022924；修正 R2_contract 的 `dueCount`）；有 `wordListId` 时用 `fetchWordListDetail().dueReviewCount`（2023026）；`meta.hasDueReview` 全文件只 1 处（2028017，drill 续片）。
6. **「提前复习」不存在**：`study:earlyReview.*`（含 `startEarlyReview`/`nextReviewTime`/`timeMinutes…`）只在 i18n 表里定义（定义于 697101 / 699489 / 701878，繁体/英文/简体三套），代码 0 引用；空态只有「去学新词」/「切换词书」（2029709/2029742）。
7. **本地重练轮（本轮新增发现）**：`handleNext`(2027879) 组末 → `filterWrongList`(slot122) → `handleRoundEnd`(slot129, 2027774–2027827)：`wrongQs` 空 → 结算；`retryRound===0` → 弹「有 N 道题答错了，是否重新练习？」(`slot51`)；`retryRound<3`（`slot46=3`）→ **本地** `setQuestions(wrongQs); setIndex(0); retryRound+1; setWrongList([])`（**不重发 GET、不上报**）；`>=3` → 结算。另有 `router.replace + retryNonce` 的「服务端版重练错题」（2031204–2031262）。
8. **drill（刷题模式，Pro）**：纯函数 `createDrillQueue/isDrillRetry/drillAnswerWrong/drillNextChunk`（1462414–1462541，`DRILL_MAX_RETRIES=3`，新题在前错题穿插在后）；`continueDrill`(2027934–2028250) = `await Promise.all(inflight)` → **同参数再拉 session/v3** → `meta.hasDueReview && questions.length>0` 才续片；无题则置 `exhausted` 并结算。非 Pro 选 drill → `switchDrillToNormal`（2024114–2024136）。
9. **skip**：slot132（2028280–2028418），去重键 `` `${retryRound}:${index}:${questionId}` ``，埋点 `trackStudyQuestionSkipped`，无 drill 队时把当前题压入 `wrongList`。
10. **结算**：learn `LearnCompleteView`（`learnedCount=syncedList.length` / `pendingCount=failedList.length` / `quotaBlocked` / `onLearnMore=restartSession('learn',true)`，2031328–2031370）；review `StudySessionResult`（testID `session-round-complete` vs `session-complete`，`xpEarned = Math.round((Date.now()-startTs)/1000)` **本地值**，2031139–2031150）。
11. **配额/付费**：`daily-usage` 归一化缺省 `limit/remaining=30`（950060–950130）；耗尽 = `403 DAILY_NEW_WORD_LIMIT_REACHED`（2026794）→ toast + 立刻结算（2026959–2026973）；`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`（**已确证 slot0=questionType**，2023756/2024070/2024217–2024233）；刷题模式 Pro 门禁在 `useReviewSessionSettings`（1800865–1800913）。
12. **掌握度阈值只有 20/50/80/100**（`masteryLevelOf` 2077208、`isDueReview` 2077244、`isMastered = suspendedAt!=null || mastery>=80` 1984883）；客户端无「60」阈值、无 SRS 参数、无本地通知提醒。

## 2. 本轮对 R2 的 5 条修正

| # | 修正 | 证据 |
|---|---|---|
| C1 | `/api/study/due-count` 消费字段是 **`count`**（不是 `dueCount/newCount`；后者属 IPA 训练 progressStats） | 2022924；2074155/2074170、2092234/2092239、2093782 |
| C2 | `suppressPaymentRequired` 的 `_closure2_slot0` = **`questionType`**（不再是「待验证」） | 2023756 / 2024070 / 2024217–2024233 |
| C3 | review POST 的闸门补全为四道（含 `retryRound===0`、`!isDrillRetry`；重练轮/drill 重试**不上报也不埋点**） | 2026288–2026296 |
| C4 | 存在**纯本地重练轮**通道（`retryRound` 上限 3；`slot51` 确认弹窗；不重发 GET） | 2027774–2027877 / 2024910 / 2026288–2026294 |
| C5 | 存在 **skip 处理器**（`_closure2_slot132`，含去重键与压错题） | 2028280–2028418 |

## 3. 关键行号速查（R4 复核后）

| 内容 | 行号 |
|---|---|
| `resolveStudySessionKind` / `studySessionTone` | 2032241–2032285 / 2032286–2032310 |
| remount key / `restartSession` / `switchDrillToNormal` | 2031426–2031440 / 2024041–2024113 / 2024114–2024136 |
| session v3 query 拼装 / settingsQuery / fetchSession | 2024006–2040 / 2024137–2179 / 2024182–2251 |
| `suppressPaymentRequired` 选项 | 2024217–2024233 |
| `applyLoaded` | 2024377–2024531（learn 过滤 2024382–2024469；createLearnFlow 2024492–2024505；isDrill 2024470–2024483） |
| Learn 状态机（advance/withTestBlock/6 导出） | 2032426–2032537 / 2032377–2032425 / 2032580–2032994；常量 2032995–2033000 |
| `handleAnswer`（四道闸门 2026288–2026296） | 2026188–2026512（review POST 2026395–2026416） |
| `handleLearnAnswer` / `advanceLearn` | 2027082–2027113 / 2027115–2027213 |
| `syncLearnGraduation` | 2026573–2026996（POST 2026704；403 码 2026794/2026816/2026838） |
| `handleLearnStudyDone` / `handleLearnKnown` / `handleLearnTestDone` | 2030795–2030813 / 2027548–2027638 / 2027643–2027746 |
| `handleNext` / `handleRoundEnd`(slot129) / 重练确认 / 结束 | 2027879–2027926 / 2027774–2027827 / 2027829–2027863 / 2027865–2027877 |
| `filterWrongList`(slot122) | 2027256–2027284 |
| `continueDrill`(slot131) | 2027934–2028250（hasDueReview 2028017） |
| `handleSkip`(slot132) | 2028280–2028418 |
| drill 纯函数模块 | 1462405–1462561（`DRILL_MAX_RETRIES=3`） |
| 结算 / 完成页 | 2031031–2031320 / 2031328–2031370 |
| due-count / dueReviewCount / daily-usage | 2022908+2022924 / 2023026 / 949655 + 950060–950130 |
| 挂起 API / isMastered / masteryLevelOf / isDueReview | 1984944–1985124 / 1984883 / 2077208 / 2077244 |
| learned 列表 | 1982069–1982101（消费 1982140–2158） |
| 早复习死文案 | 697100 / 699488 / 701877（代码 0 引用） |

## 4. 未解 / 待抓包

1. 服务端 SRS 算法、`POST /api/study/session` 响应体结构（客户端不读）。
2. `_closure2_slot15({sessionId,wordId})`、`_closure2_slot11`、`_closure2_slot118`（Set）、`slot41/slot67`（连对奖励自增）语义未展开 → 推测类。
3. `questionMeta.learnKind` 值域；`learnOrder` 与 `daily`（无 mode）的服务端差异。
4. `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 触发条件；「熟练度 60 解锁义项」服务端规则。
5. learnFlow 无持久化 → 会话不可跨进程恢复（推测）；`xpEarned` 是否与服务端一致未知。
6. 本地重练轮（round≥1）不上报是否服务端有意设计 → 待抓包核对服务端是否按 `appearanceCount` 计轮次。
