# PSEUDOCODE_REVIEW — 复习（Review）可读伪代码

> 真实函数名 / 字段名 / 行号来自 `decomp/A/decompiled.js`（1-based）。
> `slotNN` = `_closure2_slotNN`（React 闭包变量）。
> 覆盖：due-count → 到期判断 → 提前复习（不存在）→ 复习会话 → 判分/上报 → 错题处理 → 刷题模式 → 本地重练轮 → skip → 结算 → `nextReview` 展示。

## 0. slot 速查（本轮核对）

```
slot0  = questionType         slot1  = wordListId        slot2  = mode
slot24 = mode（传给埋点）      slot26 = URLSearchParams   slot27 = restartSession
slot28 = switchDrillToNormal   slot29 = settingsQuery    slot30 = fetchSession
slot31 = session(data)         slot32 = setSession       slot34 = setQuestions
slot39 = index                 slot40 = setIndex         slot89 = questions.length
slot42 = wrongList             slot43 = setWrongList     slot44 = retryRound     slot45 = setRetryRound
slot46 = 3（重练轮上限常量）     slot47 = setAnswered      slot49 = setCompleted
slot51 = localRetryPrompt(+setter)   slot58 = drillQueueRef(useRef)
slot61 = scoreRef{answered,correct}  slot62 = drillIndexGuard(useRef)
slot63 = setDrillStatus            slot64 = inflightPosts(useRef<Set<Promise>>)
slot86 = questionStartRef          slot91 = currentQuestion
slot113= trackSessionCompleted?（会话完成埋点）  slot122 = filterWrongList
slot129= handleRoundEnd            slot130 = handleNext  slot131 = continueDrill
slot132= handleSkip
```

---

## 1. 到期数（due count）

```js
// StudyLandingScreen 2022752 —— 复习卡的唯一数据来源
useFocusEffect(useCallback(() => {                       // 2022856-2022900
  if (wordListId) {                                      // 2023000 区（有词书）
    fetchWordListDetail(wordListId)
      .then(d => !cancelled && setDueInWordList(d.dueReviewCount))    // 2023026 → slot6
      .catch(e => studyLogger.warn('Word list detail load failed', { error: e }));   // 2023062
  } else {
    withCurrentWordList(currentWordListPath('/api/study/due-count', undefined, wl))   // 2022901-2022912（路径字面量 2022908）
      .then(r => !cancelled && setDueCount(r.count))      // 2022924 ★ 字段名 = count（不是 dueCount）
      .catch(e => studyLogger.warn('Due count load failed', { error: e }));
  }
  // 同时拉 GET /api/study/daily-usage 供「学新词」卡使用（949655）
}, [...]));

// 展示分支（2023115-2023140）
// count === 0        → t('landing.review.none')      '暂时没有到期的词'
// count === undefined→ t('dashboard:today.valueUnavailable')
// 否则               → t('dashboard:today.review.dueCaption', { count })
```

---

## 2. 到期判断 / 提前复习：客户端能力边界

```js
// 客户端能拿到的「到期」信号只有 3 个：
//  1) GET /api/study/due-count              → .count                  （2022924）
//  2) fetchWordListDetail(id)               → .dueReviewCount         （2023026）
//  3) GET /api/study/session/v3 (review)    → .meta.hasDueReview     （全文件唯一消费点 2028017，仅 drill 续片用）
//
// 客户端【不存在】：
//   - 任何「到期时间 ≤ now」的本地比较（nextReview 只判 null：1983114/1983392/2106604/2106871）
//   - 任何间隔/难度参数（无 intervalDays / easeFactor / srsStage / fsrs / sm2 命中）
//   - 任何「提前复习」入口：
//       i18n study:earlyReview = { title:'太棒了！暂无到期复习', nextReviewTime:'最近复习时间：{time}',
//                                  startEarlyReview:'提前复习 {count} 个词', timeNow/timeLater/timeMinutes/timeHours/timeDays }
//       定义处：701877（711 繁 697100、英 699488）；`earlyReview` 在代码中 0 引用 → 死文案

// 到期队列为空时（session/v3 返回 questions=[]）→ 空态（2029640-2029760）
function ReviewEmptyState({ reason }) {
  const noLearnedInCurrent = reason === 'current_list_no_learned';        // 2029640-2029646
  return (
    <View testID={noLearnedInCurrent ? 'study-review-empty-current-list' : 'study-review-empty'}>   // 2029651/2029662
      <StatusScaffold testID="study-review-empty-state"                    // 2029674
        mark={{ icon: noLearnedInCurrent ? 'book' : 'calendar_today' }}     // 2029682-2029693
        title={noLearnedInCurrent ? t('wordbook.noLearnedInCurrent') : t('review.emptyTitle')}   // 2029686：'暂时没有到期的词'
        description={noLearnedInCurrent ? t('wordbook.noLearnedInCurrentHint') : undefined}
        primaryAction={noLearnedInCurrent
          ? <WordbookSwitcher onSwitched={() => restartSession('review')}
                              trigger={(open) => <PrimaryButton testID="study-review-empty-switch-wordbook" onPress={open}/>}/>   // 2029742-2029760
          : <PrimaryButton testID="study-review-go-learn" onPress={() => restartSession('learn')}>{t('review.goLearn')}</PrimaryButton>}  // 2029709-2029715
      />
    </View>
  );
}
```

---

## 3. 进入复习 → 拉 session

```js
// 入口（3 个）
router.push('/study/session?mode=review');        // 仪表盘 1407221
goSession('review');                              // 落地页 2023294-2023300
restartSession('review', true);                   // 完成页 / Pro 回退 2031350 / 2024130-2024133

// 请求与 Learn 完全同一条通道（见 PSEUDOCODE_LEARN §2）
//   GET /api/study/session/v3?mode=review&locale=..[&questionType=..][&wordListId=..]
//       [&reviewWriting=0][&reviewSize=10|15|20&reviewMode=normal|drill][&currentWordListId=..]
//   suppressPaymentRequired = (mode==='review' && !!questionType)   // 2024217-2024233

function applyLoaded(data) {                        // 2024377（review 相关部分）
  // learn 过滤分支不进入（mode!=='learn'）
  const isDrill = mode === 'review' && useUiStore.getState().reviewMode === 'drill';   // 2024470-2024483
  setSession(data);                                 // 2024484
  setQuestions(data.questions);                     // 2024487
  drillQueueRef.current = isDrill ? createDrillQueue() : null;   // 2024506-2024515
  setIsDrill(isDrill);
  setLoading(false);
  // 加载态文案：session.loadingQuestions / errors.noVocabulary / errors.loadFailed（2029807/2030903/2030982）
}
```

---

## 4. 作答判分 + 上报（`handleAnswer` 的 review 分支）

```js
function handleAnswer(isCorrect) {                        // 2026188
  const timeSpent = Date.now() - questionStartRef.current;         // 2026190-2026197
  answeredRef.current = true; setAnswered(true);                   // 2026198-2026206
  if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); return; }   // 2026207 → 2026509

  const qId = currentQuestion.id;
  const drill = drillQueueRef.current;                             // slot58
  const isRetryOfThisQ = drill ? isDrillRetry(drill, qId) : false;  // 2026215-2026239

  // ① 本地计分（drill 重试题不计）
  if (!drill || !isRetryOfThisQ) {                                 // 2026240-2026253
    scoreRef.current.answered += 1;
    if (isCorrect) scoreRef.current.correct += 1;
  }

  // ② 错题收集
  if (!isCorrect && currentQuestion) {                             // 2026255-2026258
    if (drill) drillQueueRef.current = drillAnswerWrong(drill, qId);   // 2026279-2026287
    else setWrongList(prev => [...prev, currentQuestion]);             // 2026259-2026278
  }

  // ——— 四道闸门：不满足则直接 return（既不上报也不埋点）—————
  if (!currentQuestion) return;                     // 2026288-2026290
  if (retryRound !== 0) return;                     // 2026291-2026294 ★ 本地重练轮不上报
  if (isRetryOfThisQ) return;                       // 2026295-2026296 ★ drill 重试题不上报
  const meta = session?.questionMeta?.[qId];
  if (!meta) {                                      // 2026298-2026327
    studyLogger.warn('questionMeta not found for progress sync', { questionId: qId, currentIndex: index });
    return;
  }

  // ——— 埋点（PostHog）———
  trackStudyAnswerSubmitted({                       // 2026328-2026360（实现 792187-792230）
    sessionId: session?.session?.id, wordId: meta.wordId,
    questionType: currentQuestion.type, isCorrect, isNewWord: meta.isNewWord,
    responseTimeMs: timeSpent, mode,
    appearanceCount: meta.appearanceCount,
    isRetryRound: retryRound > 0,
  });

  if (isCorrect) setSomething(prev => prev + REWARD);   // 2026361-2026374（本地连对/奖励计数 **[推测]**）

  // ——— 唯一写回：逐题 fire-and-forget ———
  apiClient.post('/api/study/session', {             // 2026416（路径字面量）
    sessionId: session.session.id,                   // 2026395
    globalWordId: meta.wordId,                       // 2026397
    isCorrect,                                       // 2026398
    timeSpent,                                       // 2026399（ms）
    isNewWord: meta.isNewWord,                       // 2026401
    ...(meta.senseKey ? { senseKey: meta.senseKey } : {}),   // 2026402-2026414
  }).catch(e => {
    if (e instanceof ApiError && e.status === 403 && e.problem?.code === 'SENSE_CARD_UNAVAILABLE') {
      toast.show(e.userMessage, 'warning'); return;   // 2026428-2026442（case 192）
    }
    studyLogger.warn('Per-question progress sync failed', { sessionId, wordId: meta.wordId, error: e });   // 2026465-2026488
  }).finally(...)                                    // 托管进 slot64(Set)，供 continueDrill/结算 await（2026489-2026508）
}
```

---

## 5. 推进与组末决策

```js
function handleNext() {                                 // 2027879-2027926（slot130）
  const next = index + 1;
  if (next < questions.length) {                        // 2027882-2027894（双否定 → 真时跳 case 97）
    setIndex(i => i + 1); answeredRef.current = false; setAnswered(false);
    return;
  }
  if (drillQueueRef.current) { continueDrill(index); return; }        // 2027896-2027900
  const wrongQs = filterWrongList(wrongList, session.questionMeta);   // slot122, 2027256-2027284
  setWrongList(wrongQs);
  handleRoundEnd(wrongQs);                                            // slot129
}

// 把错题对象列表按 questionMeta 过滤（只留 meta[q.id]?.wordId 存在且未在 slot118(Set) 中的题）
function filterWrongList(list, questionMeta) {          // 2027256-2027284
  return list.filter(q => {
    const wordId = questionMeta?.[q.id]?.wordId;
    return !wordId || !slot118.current.has(wordId);      // 2027271-2027282（slot118 语义 **[推测]**：已计入词集合）
  });
}

function handleRoundEnd(wrongQs) {                      // 2027774-2027827（slot129）
  if (wrongQs.length === 0) { trackSessionCompleted(); setCompleted(true); return; }   // 2027778-2027782
  if (retryRound === 0) { setLocalRetryPrompt(true); return; }        // 2027785-2027787 → case 152
  if (retryRound < 3) {                                               // 2027790-2027792（slot46 = 3）
    setQuestions(wrongQs); setIndex(0);
    answeredRef.current = false; setAnswered(false);
    setRetryRound(r => r + 1); setWrongList([]);                      // 2027795-2027811
    return;
  }
  trackSessionCompleted(); setCompleted(true);                        // case 52（retryRound >= 3）
}

// 「重练错题」确认（匿名 useCallback 2027829-2027863）
function confirmLocalRetry() {
  setLocalRetryPrompt(false);
  setQuestions(wrongList); setIndex(0);
  answeredRef.current = false; setAnswered(false);
  setRetryRound(r => r + 1); setWrongList([]);
}

// 「结束学习」（匿名 useCallback 2027865-2027877）
function endStudy() { setLocalRetryPrompt(false); trackSessionCompleted(); setCompleted(true); }
```

> 说明：**本地重练轮（retryRound≥1）不会再 POST**（§4 第二道闸门）。所以「重练错题」只影响本轮呈现与结算分数，
> 不会把第二轮的结果写回服务端；服务端侧要重排错题只能走 `retryNonce` 重新拉 session（结算页的 `onRetry`）。

---

## 6. 跳过题目（`session.skipQuestion`）

```js
function handleSkip(skipSource) {                       // slot132（_fun73452, 2028280-2028418）
  if (!currentQuestion) return;                         // 2028283-2028287
  const dedupeKey = `${retryRound}:${index}:${currentQuestion.id}`;   // 2028289-2028300
  if (skipGuardRef.current === dedupeKey) return;       // 2028301-2028303（slot87）
  skipGuardRef.current = dedupeKey;
  trackStudyQuestionSkipped({                           // 2028307-2028351
    questionType: currentQuestion.type, skipSource,
    sessionId: session?.session?.id,
    isNewWord: session?.questionMeta?.[currentQuestion.id]?.isNewWord,
    mode,
  });
  Keyboard.dismiss();                                   // 2028352-2028355
  if (!drillQueueRef.current) {                         // 2028356-2028358
    setWrongList([...wrongList, currentQuestion]);      // 2028359-2028370（跳过的题也进错题表）
  }
  if (index + 1 < questions.length) { /* 计数/翻页同 handleNext 的快路径 */ }   // 2028371-2028400
  else { filterWrongList(...) → handleRoundEnd(...) }   // 2028376-2028416
}
```

---

## 7. 刷题模式（drill，Pro）

```js
// 纯函数模块（1462405-1462561）
const DRILL_MAX_RETRIES = 3;                              // 1462554（值 r0=3；1462543 为 slot0 赋值）
const REVIEW_SIZE_OPTIONS = ['10', '15', '20'];           // 1462542 区
const REVIEW_MODE_OPTIONS = ['normal', 'drill'];
const LEARN_ORDER_OPTIONS = ['sequential', 'shuffle'];

function createDrillQueue() { return { carry: [], retries: new Map(), exhausted: false }; }   // 1462414-1462429
function isDrillRetry(q, id) { return q.retries.has(id); }                                     // 1462431-1462437
function drillAnswerWrong(q, id) {                                                             // 1462440-1462488
  const n = q.retries.get(id) ?? 0;
  if (n >= DRILL_MAX_RETRIES) return q;                    // 已达上限：不再入 carry
  return { ...q, retries: new Map(q.retries).set(id, n + 1), carry: [...q.carry, id] };
}
function drillNextChunk(q, nextIds) {                                                          // 1462489-1462541
  if (nextIds && nextIds.length) return { state: { ...q, carry: [] }, append: [...nextIds, ...q.carry] };
  return { state: { ...q, carry: [], exhausted: true }, append: [...q.carry] };
}

async function continueDrill(nextIndex, isRetrying) {      // slot131, 2027934-2028250
  if (drillIndexGuard.current === nextIndex) return;       // 2028040-2028050（slot62 幂等）
  drillIndexGuard.current = nextIndex;
  setDrillStatus(isRetrying ? 'retrying' : 'idle');         // 2028058-2028075（slot63）
  const q = drillQueueRef.current;
  let next = null;
  if (!q.exhausted && useUiStore.getState().reviewMode === 'drill') {   // 2028052-2028060
    await Promise.all(inflightPosts.current);               // 2028066-2028078 ★ 等在飞上报落地
    const data = await fetchSession();                      // 2028080（同参数再拉一片）
    if (data?.meta?.hasDueReview && data.questions.length > 0) next = data;   // 2028017 / 2028105-2028110
  }
  const { state, append } = drillNextChunk(q, next?.questions);   // 2028101-2028116
  drillQueueRef.current = state;
  const newQs = filterWrongList(append, { ...session.questionMeta, ...next?.questionMeta });   // 2028134-2028137
  if (newQs.length !== 0) {                                 // 2028138-2028140
    if (next) setSession(prev => ({                         // 2028145-2028190
      ...prev, questionMeta: { ...prev.questionMeta, ...next.questionMeta },
      audioIndex: { ...prev.audioIndex, ...next.audioIndex },
      vocabulary: [...prev.vocabulary, ...next.vocabulary],
      session: next.session,
    }));
    setQuestions(prev => [...prev, ...newQs]);              // 2028191-2028204
    setIndex(i => i + 1);                                   // 2028205-2028212
    answeredRef.current = false; setAnswered(false);
  } else {
    trackSessionCompleted(); setCompleted(true);            // 2028218-2028224
  }
}
```

---

## 8. 结算（`StudySessionResult`）

```js
function RoundCompleteView() {                             // 2031031-2031320
  const isRoundMode = /* 是否轮次路径（普通模式组末）*/true;      // 决定 testID/label 三处（2031165/2031168）
  const xpEarned = Math.round((Date.now() - startTs.current) / 1000);   // 2031139-2031150 ★ 本地秒数
  const correctCount = /* 本地 scoreRef.correct */;       // 2031170 区
  const totalCount   = /* 本地 scoreRef.answered */;       // 2031178 区
  return (
    <View testID={isRoundMode ? 'session-round-complete' : 'session-complete'}>   // 2031165/2031168
      <StudySessionResult
        title={t(isRoundMode ? 'roundComplete.title' : 'complete.title')}
        correctCount={correctCount} totalCount={totalCount} xpEarned={xpEarned}
        onContinue={isRoundMode ? endStudy : () => router.back()}                 // 2031218-2031259
        continueLabel={isRoundMode ? 'roundComplete.endStudy' : 'session.backToHome'}
        onRetry={() => router.replace({ pathname:'/study/session',              // 2031204-2031262
                    params:{ ...(questionType?{questionType}:{}) ,
                             ...(wordListId?{wordListId}:{}), mode,
                             retryNonce: String(Date.now()) } })}
        retryLabel={isRoundMode ? 'roundComplete.retryWrong' : 'complete.tryAgain'}
      />
    </View>
  );
}

// 文案
// roundComplete = { title:'第一轮完成！', correct:'正确', wrong:'错误',
//                   wrongCount:'有 {count} 道题答错了，是否重新练习？',
//                   allCorrect:'全部答对，继续保持！', endStudy:'结束学习', retryWrong:'重练错题' }   701875
// complete      = { title:'太棒了！', subtitle:'本次学习已完成', wordsInvolved:'涉及词汇', accuracy:'正确率',
//                   time:'时长', totalQuestions:'共答 {total} 题，正确 {correct} 题',
//                   continueStudy:'继续学习', tryAgain:'继续练习', back:'返回', backToHome:'返回首页' }  701877 区
```

---

## 9. `nextReview` 展示（全文件 4 处）

```js
// ① learned-words 列表：取消挂起后（1983114 / 1983392）
const nextReview = resp.nextReview;                       // 1983114
const isStillInReview = nextReview !== null;              // 1983392（仅判空，无时间运算）
toast(t(isStillInReview ? 'learnedWords.unsuspendDoneReview' : 'learnedWords.unsuspendDoneNew'));
// 文案（zh 701446）：'已取消，会重新进入复习' / '已取消，这个词回到新词'

// ② 同一逻辑在另一列表组件（2106604 / 2106871）
const nextReview = resp.nextReview;                       // 2106604
const isStillInReview = nextReview !== null;              // 2106871

// 结论：nextReview 由服务端下发（ISO 字符串或时间戳），客户端【不解析、不格式化、不比较】
// i18n 里虽有 earlyReview.nextReviewTime='最近复习时间：{time}'（701877）+ timeMinutes/Hours/Days，
// 但代码 0 引用 → 当前版本不展示「下次复习时间」。
```

---

## 10. 复习设置 → 请求参数 → 客户端副作用

| uiStore 键 | 默认 | 进入请求 | 客户端副作用 | 证据 |
|---|---|---|---|---|
| `reviewWriting` | `true` | 关时 `&reviewWriting=0` | 无（是否出书写题由服务端决定） | 1461892–1905 / 2024144–2152 |
| `reviewSize` | `'10'` | `&reviewSize=10\|15\|20` | 无 | 1462542 / 2024161 |
| `reviewMode` | `'normal'` | `&reviewMode=normal\|drill` | `drill` → `createDrillQueue()` + `continueDrill()` 分片循环 | 1462549 / 2024163 / 2024470–2483 |
| Pro 订阅 | — | — | 非 Pro 选 drill → `switchDrillToNormal()`（toast `settings.reviewMode.proExpired`） | 2024114–2024136 / 1800865–1800913 |
| 生效时机 | — | — | 文案「修改从下一组题开始生效」 | 701834 / 701836 / 701838 |

> 另外 `questionType`（focus 专项）也会作为 query 参数下发并让 `suppressPaymentRequired=true`（2024217–2024233）；`daily`（无 mode）不会带 `reviewSize/reviewMode`。

---

## 11. 时序图（普通模式 vs 刷题模式）

```mermaid
sequenceDiagram
    autonumber
    participant U as 用户
    participant S as StudySessionScreenInner
    participant API as apiClient
    participant D as drillQueue(纯函数)
    U->>S: 点「开始复习」
    S->>API: GET /api/study/session/v3?mode=review&reviewSize=10&reviewMode=normal
    API-->>S: {session{id}, questions[], questionMeta{}, wordEntries{}, meta{hasDueReview}}
    loop 每题（index 0..n-1）
        U->>S: 作答 → handleAnswer(isCorrect)
        S->>API: POST /api/study/session {sessionId,globalWordId,isCorrect,timeSpent,isNewWord,senseKey?}
        U->>S: handleNext()
        alt 还有题
            S->>S: setIndex(i+1)
        else 组末（普通模式）
            S->>S: wrongQs = filterWrongList(wrongList) → handleRoundEnd
            alt wrongQs 空 或 retryRound>=3
                S->>S: setCompleted(true) → StudySessionResult(session-round-complete)
            else retryRound===0
                S->>U: 弹「有 N 道题答错了，是否重新练习？」
            else retryRound<3
                S->>S: 本地开新一轮（不上报）
            end
        else 组末（刷题模式）
            S->>API: await inflightPosts → GET session/v3（同参数再拉一片）
            API-->>S: 新 questions + meta.hasDueReview
            S->>D: drillNextChunk(queue, next.questions)
            D-->>S: {state, append=[...新题, ...错题carry]}
            S->>S: setQuestions(prev=>[...prev,...newQs]); setIndex(i+1)
        end
    end
```
