# R2 A2 路共享摘要 — 背单词（Learn / 学新词）完整证据链

产物目录：`/var/minis/workspace/StudyThai/decomp/R2_learn/`
- `SPEC_LEARN.md`（分步逻辑规格，带证据）
- `EVIDENCE.md`（行号→片段→说明了什么）
- `snippets/`（18 个函数原文，含行号）
- `dump.py` / `make_snippets.py`（复查工具）

## 1. 核心结论（全部有行号证据）

1. **Learn = 「认识卡 + 客户端自建测验循环 + 逐题毕业上报」**，不是 SRS 调度。
   服务端给题（`GET /api/study/session/v3`），客户端只做组内节奏；**没有任何间隔重复算法**（无 easeFactor/intervalDays/FSRS）。
2. **状态机是客户端纯函数模块（module 8857，函数 #73523–73535）**，硬编码三常量（`disasm.hasm` Function #73523）：
   - `LEARN_STUDY_BEFORE_TEST = {min:2,max:3}` → 每学 2–3 张卡弹一个测验块
   - `LEARN_TEST_BLOCK = {min:1,max:2}` → 每块 1–2 题
   - `LEARN_MAX_WRONG = 3` → 答错满 3 次放弃该词
   state 字段：`items/nextNewIndex/current/studied/awaitingTest/relearn/testQueue/passed/removed/wrongCount/studiedSinceTest/studyGap`（`createLearnFlow` 2032580–2032626）。
   导出 6 个函数：`createLearnFlow` `learnFlowIntroducedCount` `completeLearnStudy` `markLearnStudyKnown` `unmarkLearnStudyKnown` `completeLearnTest`（`advance` 内部私有）。
3. **唯一写操作**：`POST /api/study/session`，body 单题粒度
   `{sessionId, globalWordId, isCorrect, timeSpent, [senseKey]}`（2026680–2026705），
   **只有当测验答对时**才发（`handleLearnTestDone` 2027659–2027660），`isCorrect` 取 “该题此前没错过”（`(wrongCount[itemId]??0)===0`，2027682–2027684）。卡片粒度 = `wordId` 或 `wordId:senseKey`（`learnCardKey` 2023728）。
4. **服务端权威的额度**：`GET /api/study/daily-usage` → `{used,limit,remaining,canStudy,isPro,learnedToday}`，缺省 `limit/remaining=30`（950068–950129）；额度用尽由服务端以 `403 + problem.code='DAILY_NEW_WORD_LIMIT_REACHED'` 告知，客户端 toast `learn.quotaReachedToast` 并立刻收尾（2026794 / 2026960–2026973）。每次毕业成功后 `invalidateDailyWordCache()`（2026721）。
5. **会话过期/义项不可用**：`LEARN_SESSION_EXPIRED` → `router.replace('/study')`（2026816/2026938–2026951）；`SENSE_CARD_UNAVAILABLE` → 移出重试队列 + toast（2026838/2026906）。另有 `WORD_LIST_REQUIRED / WORD_LIST_PRO_REQUIRED / ACCESS_DENIED` → `study-learn-blocked`（2023678–2023726）。
6. **挂起**：`PUT/DELETE /api/study/suspended-words/{encodeURIComponent(id)}`（DELETE 带 `?undo=1`）、批量 `POST {action:'suspend'|'undo', globalWordIds}`（1984944–1985124）；`isMastered(word) = suspendedAt!=null || mastery>=80`（1984883）。
7. **掌握度阈值只有 20/50/80/100**（`masteryLevelOf` 2077208、`isDueReview` 2077244）——**客户端无「60」阈值**；B 路看到的「熟练度到 60 解锁义项」是服务端规则。
8. **`fillKindsFor` 与背单词无关**（2049674，属字母填空 `fill-consonant/fill-vowel`，BasicsDrillScreen）；**`gradeAnswer/createDrillScore/summarizeDrill` 也只被 BasicsDrill 使用**（2050151+，唯一调用点 2047726）；study 会话的判分在题型组件内完成，通过 `onAnswer(isCorrect)` 回调 `handleAnswer`（2026188）→ learn 模式转 `handleLearnAnswer`（2026207–2026208 / 2026509）。
9. **完成页**：`learnedCount=syncedList.length`、`pendingCount=failedList.length`、`quotaBlocked`、`onLearnMore=restartSession('learn',true)`、`onGoReview`、`onBackHome`（2031328–2031366）；`learn.pending.*` 文案 = 上报失败可重试（697124）。结束条件 `flow.current === null` 且 `await Promise.all(inflight)` 完成（2027164–2027187）。
10. **请求 query 全集**：v3 = `questionType?`+`wordListId?`+`mode`+`locale`+`&learnOrder=<sequential|shuffle>`（2024007–2024039 + `settingsQuery` 2024137–2024181）；learn 分支带 `suppressPaymentRequired:true`（2024233）→ 付费墙由 Learn 自己处理 `requiresPro`→`study_learn_pro`（2024573–2024590）。

## 2. 关键行号速查

| 内容 | 行号 |
|---|---|
| learnFlow 常量 | `disasm.hasm` Function #73523 偏移 0x11a–0x143 |
| createLearnFlow | 2032580 |
| advance / withTestBlock | 2032426–2032553（case 表见 EVIDENCE E3.3）/ 2032377 |
| completeLearnStudy / markLearnStudyKnown / unmarkLearnStudyKnown / completeLearnTest | 2032662 / 2032748 / 2032830 / 2032876 |
| fetchSession + URL | 2024182 / 2024007–2024039 / 2024137 |
| applyLoaded（learn 过滤 + 建 flow） | 2024377–2024531（★2024492–2024505） |
| handleAnswer → handleLearnAnswer | 2026188 / 2027082 |
| handleLearnStudyDone | 2030795 |
| handleLearnKnown | 2027548–2027638 |
| handleLearnTestDone | 2027643–2027746 |
| syncLearnGraduation | 2026573–2026996（POST 2026704；错误码 2026794/2026816/2026838） |
| advanceLearn | 2027115–2027213 |
| study 步 UI | LearnWordHead 2033163 / LearnWordDetail 2033273 / 跟读 2035852,2036887,2037062 |
| 完成页 / 阻断页 | LearnCompleteView 2031446；接线 2031328–2031370；`study-learn-blocked` 2031059 |
| sessionKind / 路由 | resolveStudySessionKind 2032241；StudySessionScreen 2031375 |
| daily-usage | fetcher 949651–949658；归一化 950060–950130；invalidate 949635 |
| LearnQuotaLines | 1405325 |
| learned 列表 | 1982069（`GET /api/study/learned?filter&page&limit`）；isMastered 1984883；MasteryGrid 2076253 |
| 挂起 API | 1984944–1985126 |
| 判分（非 Learn） | gradeAnswer 2050151；fillKindsFor 2049674 |

## 3. 未解决 / 待验证

1. `POST /api/study/session` 的**响应体**结构（客户端只关心成功/错误码）→ 需抓包。
2. `_closure2_slot15({sessionId, wordId})`（2026712–2026719）与 `_closure2_slot11`（2026544）是匿名回调，推测分别为「本地今日已学乐观更新」与「会话失效后重取」，**未确证**。
3. 「自建释义(UWE)」的 Learn 路径：仅 i18n（`landing.learn.scopeUweOnly`，701892/697115/699503）+ 设置项；未见独立拉取逻辑，推测服务端按 scope 过滤后走同一 v3（**待验证**）。
4. `learnOrder=sequential|shuffle` 的服务端语义未知（客户端纯透传）。
5. `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 的服务端触发条件未知；`study_learn_pro`（付费墙）的实际 UI 未展开。
6. 同一 itemId 可被多次压入 `awaitingTest`（`completeLearnStudy` 无条件 push，2032719–2032728）→ 同一词可能在同一组内被考多次，业务意图待确认（代码事实）。
7. `advance` 未导出，因此**无法从 bundle 侧直接验证**是否存在其它入口（如断点恢复/持久化 learnFlow）；目前未见 learnFlow 落盘（AsyncStorage）代码 → 推测 Learn 会话不可跨进程恢复（**推测**）。
