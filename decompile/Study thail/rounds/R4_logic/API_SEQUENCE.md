# API_SEQUENCE — Learn / Review 涉及的每一个请求

> 行号 = `decomp/A/decompiled.js`（1-based）。响应字段只列**客户端真正读取**的；「不消费」= `.then` 里未读任何字段。
> 通用封装见 `R2_contract/SPEC_CONTRACT.md`：`apiClient.{get,post,put,delete}` → `ai-fetch`，同源自动 `Authorization: Bearer`，带 `X-App-*` 7+ 头与 `StudyThaiSignature v1`（`isRequestSignatureProtectedPath` 强制签名 3 条）。

## 0. 时序总览

```mermaid
sequenceDiagram
    autonumber
    participant App as 落地页/仪表盘
    participant SS as StudySessionScreenInner
    participant API as studythai.ai
    App->>API: GET /api/study/daily-usage
    App->>API: GET /api/study/due-count?currentWordListId=..
    App->>API: GET /api/word-lists/detail?（fetchWordListDetail，有 wordListId 时）
    App->>SS: 进 /study/session?mode=learn|review
    SS->>API: GET /api/study/session/v3?mode=..&locale=..&learnOrder/reviewSize/reviewMode..
    loop 每题 / 每次毕业
        SS->>API: POST /api/study/session（learn 仅答对时；review 首答时）
    end
    SS->>API: GET /api/study/session/v3（drill 续片，同参数）
    SS->>API: PUT /api/study/suspended-words/{id}（标为已掌握）
    SS->>API: DELETE /api/study/suspended-words/{id}?undo=1（Undo）
    SS->>API: GET /api/study/learned?filter=&page=&limit=（已学单词页）
```

---

## 1. 请求清单（Learn / Review 相关）

| # | 方法 + 路径 | query / body | 响应被消费字段 | 何时调用 | 行号 |
|---|---|---|---|---|---|
| 1 | **GET** `/api/study/session/v3` | query: `questionType?`(focus) · `wordListId?` · `mode`(learn\|review) · `locale` · `reviewWriting=0?` · `reviewSize?` · `reviewMode?` · `learnOrder?` · `currentWordListId`(自动注入) | `session.id/newWordsCount/reviewWordsCount` · `questions[{id,type}]` · `questionMeta{qid:{wordId,senseKey,isNewWord,appearanceCount,learnKind,type}}` · `wordEntries{wordId:{thai,ipa?,senses?,audioUrl}}` · `vocabulary` · `audioIndex` · `meta.hasDueReview` · `meta.learnEmptyReason` · `message` | 进入会话屏（`loadSession`）；drill 每次续片（同参数） | 拼装 2024006–2040 + 2024137–2179；调用 2024182–2250；消费 2024387/2024393/2024402/2025473/2025691/2025705/2028017/2029447 |
| 2 | **POST** `/api/study/session` | **Learn 毕业**：`{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（无 `isNewWord`） | **不消费**响应体（只 `await`；失败分支特判 403 三个 code） | `handleLearnTestDone` 里 **仅 `res.correct === true`** 且该 `cardKey` 未上报过 | 2026680–2026705（体）、2026704（路径）、2027659–2027660（触发条件） |
| 2b | **POST** `/api/study/session` | **Review/focus/daily**：`{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | **不消费**响应体（catch 只 warn；403 `SENSE_CARD_UNAVAILABLE` → toast） | `handleAnswer` 每道「首答题」：四道闸门全过（当前题存在 · retryRound===0 · !isDrillRetry · questionMeta 存在） | 2026395–2026414、2026416、闸门 2026288–2026327 |
| 3 | **GET** `/api/study/due-count` | query: `currentWordListId`（`currentWordListPath` 注入） | **`count`**（★ 不是 `dueCount`） | 落地页 `useFocusEffect`（无 `wordListId` 时） | 2022908（路径）/ 2022924（字段） |
| 4 | **GET** `fetchWordListDetail(wordListId)`（词书详情端点，见 `APP_MAP`） | wordListId | **`dueReviewCount`** | 落地页（有 `wordListId` 时） | 2023026 |
| 5 | **GET** `/api/study/daily-usage` | —— | `used`, `limit`(默认 30), `remaining`(默认 30), `canStudy`(默认 true), `isPro`(默认 false), `learnedToday` | 落地页统计卡；每次毕业成功后缓存失效重取 | 949655 / 950060–950130 / 2026720–2026722 |
| 6 | **PUT** `/api/study/suspended-words/{encodeURIComponent(globalWordId)}` | 无 body | 不消费 | 会话内「标为已掌握 / 屏蔽此词」 | 1984944–1984954、1985113–1985124；调用 2027287–2027420 / 2027536 |
| 7 | **DELETE** `/api/study/suspended-words/{id}?undo=1` | `undo=1`（来自 `{undo:true}`） | `nextReview`（仅判 `!== null` → 选文案） | toast 的 Undo；已学单词页取消掌握 | 1984956–1984986；消费 1983114/1983392/2106604/2106871 |
| 8 | **POST** `/api/study/suspended-words` | `{action:'suspend'\|'undo', globalWordIds:string[]}` | 不消费（`404 WORD_NOT_SUSPENDED` 特判） | 批量标掌握/撤销（已学单词页多选） | 1984988–2014、1985016–2044 |
| 9 | **GET** `/api/study/learned?filter=&page=&limit=` | 三个 query 均 `String()` | `entries[]`, `stats{}`, `pagination.hasMore` | 「已学单词」页 | 1982097（拼接）/ 1982140–2158（消费） |
| 10 | **GET** `/api/study/word-lists` | —— | `currentId`（+ 词书数组） | 当前词书 store 初始化（决定 `currentWordListId`） | 935047–935100 |
| 11 | **PUT** `/api/study/current-word-list` | `{wordListId}` | 不消费（成功后本地 `setCurrentId`） | 用户切换词书 | 1443137–1443155 |
| 12 | **GET** `/api/study/suspended-words` | —— | —— | **无 GET**（实测 405） | 探测 09 |

---

## 2. 请求 1：`GET /api/study/session/v3` 细节

**query 拼接顺序（实际字符串）** **[确证]**

```
/api/study/session/v3?questionType=<qt>&wordListId=<id>&mode=<learn|review>&locale=<locale>
                      [&reviewWriting=0]
                      [&reviewSize=<10|15|20>&reviewMode=<normal|drill>]     // 仅 mode==='review'
                      [&learnOrder=<sequential|shuffle>]                      // 仅 mode==='learn'
                      [&currentWordListId=<id>]                               // 仅未显式传 wordListId 时由 withCurrentWordList 注入
```

| 参数 | 来源 | 何时带 | 行号 |
|---|---|---|---|
| `questionType` | 路由参数 | 非空 | 2024015–2024020 |
| `wordListId` | 路由参数 | 非空 | 2024021–2024025 |
| `mode` | 路由参数 | 非空（`learn`/`review`） | 2024026–2030 |
| `locale` | `getLocale()`（界面语言） | 总是 | 2024031–2034 |
| `reviewWriting=0` | `uiStore.reviewWriting` **为假**时 | 总是（假时） | 2024144–2152 |
| `reviewSize` / `reviewMode` | `uiStore` | `mode==='review'` | 2024153–2164 |
| `learnOrder` | `uiStore` | `mode==='learn'` | 2024166–2176 |
| `currentWordListId` | `useCurrentWordListStore` | 未传 `wordListId` | 934928–934974 / 2024238–2249 |

**调用选项**：`{ suppressPaymentRequired: mode==='learn' || (mode==='review' && !!questionType) }`（2024217–2024233）
→ 为真时 402 不弹全局付费墙；learn 自己在 catch 里处理 `err.requiresPro` → 付费墙 `'study_learn_pro'`（2024573–2024590）。

**响应结构（客户端消费视角）**

```jsonc
{
  "session": { "id": "…", "newWordsCount": 0, "reviewWordsCount": 0 },
  "questions": [ { "id": "q1", "type": "thaiToChinese" } ],
  "questionMeta": { "q1": { "wordId": "w1", "senseKey": null, "isNewWord": true,
                            "appearanceCount": 1, "learnKind": null, "type": "thaiToChinese" } },
  "wordEntries": { "w1": { "thai": "…", "ipa": "…", "senses": [ … ], "audioUrl": "…" } },
  "vocabulary": { "name": "…" },        // drill 续片时客户端按【数组】拼接（2028173–2028183）
  "audioIndex": { },                    // drill 续片时按【对象】合并（2028163–2028172）
  "meta": { "hasDueReview": true, "learnEmptyReason": "books_exhausted" },
  "message": "…"
}
```

**空态/异常分支**

| 情况 | 客户端行为 | 行号 |
|---|---|---|
| `meta.learnEmptyReason = 'no_subscription' \| 'scope_uwe_only' \| 'books_exhausted'` | learn 空态 + 对应 CTA（切换词书 / 去设置 / 浏览词书） | 2029447–2029535 |
| `meta.learnEmptyReason = 'question_type_unavailable'` | 专项题型空态 | 2029559 |
| learn 且 `questions` 过滤后为空 | 阻断/空态（`slot38(true)` + `setLoading(false)`） | 2024522–2024529 |
| review 且 `questions = []` | `study-review-empty-state`（`review.emptyTitle` / `wordbook.noLearnedInCurrent`） | 2029640–2029760 |
| 402 + `requiresPro`（learn） | 付费墙 `study_learn_pro` | 2024573–2024590 |
| 429 | 独立分支（限流） | 2024565–2024567 |
| 其它错误 | warn `'Study session load failed'` + toast `errors.loadFailed` + `router.back()` | 2024654–2024670 |

---

## 3. 请求 2/2b：`POST /api/study/session` 细节

| 维度 | Learn（毕业上报） | Review / focus / daily |
|---|---|---|
| 路径 | `/api/study/session` | 同 |
| 粒度 | 单题对象 | 单题对象 |
| body | `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}` | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` |
| `isCorrect` 语义 | **该题在本组内是否一次通过**：`(wrongCount[itemId] ?? 0) === 0`（2027682–2027684） | 本次作答结果（2026398） |
| 触发时机 | `handleLearnTestDone` 且 `res.correct`（2027659） | `handleAnswer` 且通过四道闸门（2026288–2026327） |
| 去重 | `settledKeys.current`（Set<cardKey>）→ 同 `cardKey` 只发一次（2027700–2027704） | `retryRound===0 && !isDrillRetry` 天然去重（2026291–2026296） |
| 并发 | 存入 `inflight.current`（Set<Promise>），结算前 `await Promise.all`（2027164–2027171） | 存入 `slot64.current`（Set<Promise>），drill 续片前 `await Promise.all`（2028066–2028078） |
| 失败处理 | 403 `DAILY_NEW_WORD_LIMIT_REACHED` → 额度收尾；403 `LEARN_SESSION_EXPIRED` → `router.replace('/study')`；403 `SENSE_CARD_UNAVAILABLE` → `unmarkFailed` + toast；其它 → warn `'Learn graduation failed'` + `markFailed`（进完成页 pending，可重试） | 403 `SENSE_CARD_UNAVAILABLE` → toast；其它 → warn `'Per-question progress sync failed'`（**不阻塞 UI，不重试**） |
| 成功后副作用 | `onSynced({sessionId, wordId})` + `invalidateDailyWordCache()` + `markSynced(cardKey)` | 无（fire-and-forget） |
| 行号 | 2026680–2026705 / 2026794 / 2026816 / 2026838 / 2026869 | 2026395–2026442 / 2026465–2026488 |

---

## 4. 请求 3/4：到期数（due）

```js
// 无 wordListId
withCurrentWordList(currentWordListPath('/api/study/due-count', undefined, wl))   // 2022901-2022912
  .then(r => setDueCount(r.count));                                              // 2022924（字段 = count）
// 有 wordListId
fetchWordListDetail(wordListId).then(d => setDueCount(d.dueReviewCount));        // 2023026
```

- 失败日志：`'Due count load failed'`（2022955 区）/ `'Word list detail load failed'`（2023062）
- 另一个「到期队列还有没有」的信号：session v3 响应 `meta.hasDueReview`，仅供 drill 续片判定（2028017，全文件唯一 1 处）
- ⚠️ 修正：`R2_contract` 表里把 `/api/study/due-count` 的消费字段写成 `dueCount/newCount` 是错的，那是字母/发音训练 `progressStats`（2074155/2074170、2092234/2092239、2093782）。

---

## 5. 请求 5：`daily-usage`

```js
apiClient.get('/api/study/daily-usage')            // 949655（module 2436 的 fetcher）
// 归一化（950060-950130）
{ used: d.used ?? 0, limit: d.limit ?? 30, remaining: d.remaining ?? 30,
  canStudy: d.canStudy ?? true, isPro: d.isPro ?? false, learnedToday: d.learnedToday ?? 0 }
// 缓存失效：invalidateDailyWordCache()（949635 导出；调用点 2026721）
// 配额耗尽走 403 而非此接口（2026794）
```

---

## 6. 请求 6/7/8：挂起（标为已掌握）

| 场景 | 调用 | 行号 |
|---|---|---|
| 会话内「屏蔽此词 / 标为已掌握」 | `studyApi.suspendWord(wordId)` → `PUT /api/study/suspended-words/{id}` | 1984944 / 1985113；调用 2027287–2027420、2027536 |
| toast Undo / 已学单词页取消 | `unsuspendWord(wordId, {undo:true})` → `DELETE /api/study/suspended-words/{id}?undo=1` | 1984956–1984986 |
| 批量 | `suspendWords(ids)` / `undoSuspendWords(ids)` → `POST /api/study/suspended-words` | 1984988–2014 |
| 404 特判 | `isWordNotSuspended(err)`：`status===404 && problem.code==='WORD_NOT_SUSPENDED'` → 视为已撤销 | 1985016–2044 |
| 失败上报 | `reportSuspendFailure(title, wordId, err, show, t)`：warn + toast `e.userMessage` 或 `study:suspend.failed` | 1985046–1985099 |

---

## 7. 埋点（非 API，但与会话一一对应；PostHog）

| 事件 | 字段 | 行号 |
|---|---|---|
| `study_session_started` | `session_id, mode, focus_question_type, word_list_id, total_questions, new_words_count, review_words_count` | 792147–792177 |
| `study_answer_submitted` | `session_id, word_id, question_type, is_correct, is_new_word, response_time_ms, mode, appearance_count, is_retry_round, sample_rate`（调用 2026328–2026360） | 792187–792230 |
| `study_session_completed` | ——（`trackSessionCompleted`，`slot113`） | 792239–792260 |
| `study_session_abandoned` | 含 `pending_count` | 792281 |
| `study_question_skipped` | `question_type, skip_source, session_id, is_new_word, mode`（调用 2028307–2028351） | 792346 |
| `study_word_graduated` | —— | 792406 |
| 共同点 | **不含任何 SRS 参数**（无 interval/ease/due） | R2 复核 |

---

## 8. 客户端从不调用的端点（反证，防误加）

- 无 `/api/study/progress`、`/api/srs/*`、`/api/review/*`（R2 B 路 114 条端点表交叉核对）
- 无 `/api/study/suspended-words` 的 GET（实测 405，探测 09）
- `/api/study/current-word-list-detail`：JS 未命中字面量（`R2_contract` §6 未解），不是 Learn/Review 链路所需
