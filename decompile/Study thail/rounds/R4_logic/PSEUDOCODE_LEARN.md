# PSEUDOCODE_LEARN — 学新词（Learn）可读伪代码

> 真实函数名 / 字段名 / 行号来自 `decomp/A/decompiled.js`（1-based）。
> `slotNN` = 闭包 `_closure2_slotNN`（React 闭包变量），保留原名以便对照原文。
> 伪代码是**重写**（去掉 Hermes 寄存器噪声），语义与原字节码一致；有疑义处标 **[推测]**。

## 0. 用到的常量与 slot 速查

```js
// —— Learn 状态机常量（module 8857；decompiled.js 2032995-2033000，disasm.hasm Function #73523）
const LEARN_STUDY_BEFORE_TEST = { min: 2, max: 3 };  // 学几张卡后弹测验
const LEARN_TEST_BLOCK        = { min: 1, max: 2 };  // 每次测验挖几题
const LEARN_MAX_WRONG         = 3;                   // 单题最多错 3 次，第 3 次放弃

// —— Session 屏内 slot 语义（本轮核对）
slot0  = questionType (路由参数)        2023756
slot1  = wordListId                    2023758
slot2  = mode ('learn'|'review'|undefined)
slot24 = mode（传给埋点/POST 的同名量） 2023963
slot26 = URLSearchParams（基础 query）  2024013
slot27 = restartSession                 2024113
slot28 = switchDrillToNormal            2024136
slot29 = settingsQuery                  2024181
slot30 = fetchSession                   2024252
slot31 = session（整份响应 data）        2024262
slot32 = setSession                     2024274
slot34 = setQuestions                   2024276
slot36 = setLoading                     2024296+
slot47 = setAnswered / slot48 = answeredRef(bool)              2024919/2024923
slot49 = setCompleted                                          2024932（advanceLearn 用）
slot51 = localRetryPrompt（useState<bool>，重练确认弹窗）        2024942
slot58 = drillQueueRef（useRef）                                2024979
slot61 = scoreRef = useRef({answered:0, correct:0})             2024994
slot65 = learnFlow (state)              2027245 区（本文件 §4）
slot66 = setLearnFlow
slot68 = setTick（重渲染计数）
slot71 = resultMap  / slot72 = syncedList / slot74 = failedList
slot76 = quotaReached
slot77 = settledKeys（useRef<Set>)       2025106
slot78 = inflight（useRef<Set<Promise>>）2025116
slot86 = questionStartRef（useRef<number>）2025283
slot114 = syncLearnGraduation            2027017
slot115 = handleLearnAnswer              2027114
slot116 = advanceLearn                   2027213
slot121 = busyRef（在途锁）              2027251
slot128 = handleLearnTestDone            2027765
```

---

## 1. 入口：从落地页进 Learn

```js
// StudyLandingScreen 2022752 — 「开始学习」卡
// 文案：study:landing.learn = { title:'学新词', progress:'今日已学 {learned} 项', cta:'开始学习',
//                              noSubscription, booksExhausted:'当前词书的新词都学完了',
//                              quotaReached:'今日新词额度已用完，明天再来', scopeUweOnly, goSettings }   697115/699503/701892
function goSession(mode /* 'learn' | 'review' */) {          // 2023082
  router.push({ pathname: '/study/session', params: { mode, wordListId: currentWordListId } });
}

// StudySessionScreen 2031375
function StudySessionScreen() {
  const { questionType, retryNonce, wordListId, mode } = useLocalSearchParams();   // 2031381-2031384
  const sessionKind = resolveStudySessionKind({ mode, questionType });            // 2031387 / 2032241
  const key = `${questionType}|${wordListId}|${mode}|${retryNonce}`;              // 2031427-2031432
  return <StudySessionScreenInner key={key} ... />;                               // 2031436（强制 remount）
}

function resolveStudySessionKind({ mode, questionType }) {                       // 2032241-2032285
  if (questionType) return 'focus';
  if (mode === 'learn')  return 'learn';
  if (mode === 'review') return 'review';
  if (mode === undefined) return 'daily';
  throw new Error('未知的背单词会话 mode: ' + mode);                            // 2032261-2032272
}

// 完成页「再学一组」 → 换 retryNonce 重新挂载并重拉 session
function restartSession(mode, keepQuestionType = false) {                       // 2024041-2024113
  router.replace({
    pathname: '/study/session',
    params: {
      mode,
      ...(mode === 'review' && questionType ? { questionType } : {}),            // 2024067-2024084
      ...(wordListId ? { wordListId } : {}),                                    // 2024084-2024099
      retryNonce: String(Date.now()),                                           // 2024100-2024108
    },
  });
}
```

---

## 2. 拉会话（请求构造 + 加载）

```js
// ——— query 基础串（2024006-2024040，闭包 slot26 只构造一次）
const sp = new URLSearchParams();                 // slot26, 2024007-2024013
if (questionType) sp.set('questionType', questionType);   // 2024015-2024020（仅 focus 时非空）
if (wordListId)   sp.set('wordListId', wordListId);       // 2024021-2024025
if (mode)         sp.set('mode', mode);                   // 2024026-2030
sp.set('locale', locale);                                 // 2024031-2034
const baseQueryString = '/api/study/session/v3?' + sp.toString();   // 2035-2040

// ——— 设置追加串（2024137-2024179，slot29）
function settingsQuery() {
  const s = useUiStore.getState();                          // 2024140-2024143
  let q = s.reviewWriting ? '' : '&reviewWriting=0';        // 2024144-2024151
  if (mode === 'review') q += '&reviewSize=' + s.reviewSize + '&reviewMode=' + s.reviewMode;   // 2024153-2024164
  if (mode === 'learn')  q += '&learnOrder=' + s.learnOrder;                                   // 2024166-2024176
  return q;
}

// ——— 实际请求（2024182-2024251，slot30）
async function fetchSession() {                             // 2024182
  const params = new URLSearchParams(baseQueryString + settingsQuery());   // 2024186-2024201
  const get = (wl) => apiClient.get(                                       // 2024203-2024237
    currentWordListPath('/api/study/session/v3', params, wl),              // 2024210-2024215；路径字面量 2024213
    { suppressPaymentRequired: mode === 'learn' || (mode === 'review' && !!questionType) }   // 2024217-2024233
  );
  return wordListId ? get(null) : withCurrentWordList(get);                // 2024238-2024249
  // 无 wordListId → withCurrentWordList 注入 query `currentWordListId=<当前词书>`（934928/934964）
}

// ——— 加载与错误（loadSession 2024845；错误分支 2024556-2024680）
async function loadSession() {
  await waitForPersistHydration(useUiStore);              // 2024062-2024080
  try {
    const data = await fetchSession();
    applyLoaded(data);                                    // §3
  } catch (err) {
    if (err?.status === 429) { /* 429 独立分支，走 2024565/2024567 → 重试文案 */ }
    else if (mode === 'learn' && err instanceof ApiError && err.requiresPro) {
      showPaywall('study_learn_pro');                     // 2024573-2024590（失败/取消 → toast）
    } else {
      studyLogger.warn('Study session load failed', { error: err, status: err.status });   // 2024654
      toast(t('errors.loadFailed'), 'error');
      router.back();                                      // 2024662-2024670
    }
  }
}
```

---

## 3. 应用响应：`applyLoaded`（2024377）

```js
function applyLoaded(data) {                                        // 2024377
  if (mode === 'learn') {                                           // 2024382-2024385
    const kept = data.questions.filter(q =>                        // 2024389-2024416
      data.questionMeta[q.id] !== undefined &&
      (data.wordEntries == null ? undefined : data.wordEntries[data.questionMeta[q.id].wordId]) !== undefined
    );
    if (kept.length < data.questions.length) {                     // 2024418-2024422
      studyLogger.warn('Learn items missing questionMeta / wordEntry, skipped', {   // 2024457
        sessionId: data.session?.id,
        questionIds: data.questions.filter(q => !kept.includes(q)).map(q => q.id),   // 2024438-2024456
      });
    }
    if (kept.length !== 0) data = { ...data, questions: kept };     // 2024459-2024469
    // kept.length === 0 → 走「空/阻断」分支 (slot38(true) + setLoading(false))  2024522-2024529
  }
  const isDrill = mode === 'review' && useUiStore.getState().reviewMode === 'drill';   // 2024470-2024483

  setSession(data);                                                 // slot32, 2024484-2024486
  setQuestions(data.questions);                                     // slot34, 2024487-2024489

  if (mode === 'learn') {                                           // 2024490-2024491
    setLearnFlow(createLearnFlow(data.questions.map(q => q.id)));    // 2024492-2024505 ★ items = 服务端题序
  }
  drillQueueRef.current = isDrill ? createDrillQueue() : null;      // 2024506-2024515（slot58）
  setIsDrill(isDrill);                                              // 2024516-2024517
  setLoading(false);                                                // 2024518-2024520
}
```

---

## 4. Learn 状态机（module 8857，纯函数）

```js
// ——— 工具
function randomInt({ min, max }, rand = Math.random) { return min + Math.floor(rand() * (max - min + 1)); }   // 2032320
function sample(arr, k, rand = Math.random) {          // 2032335-2032375（splice 抽不重复）
  const pool = [...arr], out = [];
  while (out.length < k && pool.length > 0) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

// ——— 状态
function createLearnFlow(items, rand = Math.random) {  // 2032580-2032626
  const state = {
    items, nextNewIndex: 0, current: null,
    studied: [], awaitingTest: [], relearn: [], testQueue: [], passed: [], removed: [],
    wrongCount: {}, studiedSinceTest: 0,
    studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand),   // 每轮随机 2 或 3
  };
  return advance(state, rand);                            // 2032623（归一化：立刻给出第一张卡）
}

function withTestBlock(state, rand = Math.random) {       // 2032377-2025
  const block = sample(state.awaitingTest, randomInt(LEARN_TEST_BLOCK, rand), rand);   // 1 或 2 题
  return {
    ...state,
    current:      { kind: 'test', itemId: block[0] },     // 2032392-2032397
    testQueue:    block.slice(1),                         // 2032400-2032404
    awaitingTest: state.awaitingTest.filter(x => !block.includes(x)),   // 2032405-2032417
    studiedSinceTest: 0,                                  // 2032418-2032419
    studyGap:     randomInt(LEARN_STUDY_BEFORE_TEST, rand),   // 2032420-2032423
  };
}

function advance(state, rand = Math.random) {             // 2032426-2032537（私有，不导出）
  if (state.testQueue.length > 0)                          // 2032432-2032435
    return { ...state, current: { kind:'test', itemId: state.testQueue[0] }, testQueue: state.testQueue.slice(1) };  // 2032517-2032535

  if (state.studiedSinceTest >= state.studyGap) {          // 2032437-2032439
    if (state.awaitingTest.length > 0) return withTestBlock(state, rand);   // 2032441-2032470
  }
  if (state.relearn.length > 0)                            // 2032445-2032447
    return { ...state, current: { kind:'study', itemId: state.relearn[0] }, relearn: state.relearn.slice(1) };   // 2032491-2032510

  if (state.nextNewIndex < state.items.length)             // 2032448-2032452
    return { ...state, current: { kind:'study', itemId: state.items[state.nextNewIndex] }, nextNewIndex: state.nextNewIndex + 1 };  // 2032471-2032490

  if (state.awaitingTest.length > 0) return withTestBlock(state, rand);   // 2032453-2032470
  return { ...state, current: null };                      // 2032457-2032465（flow 结束）
}

// ——— 对外迁移函数（导出于 2032627/2032661/2032747/2032829/2032875/2032994）
function completeLearnStudy(state, rand = Math.random) {   // 2032662-2032746（「看答案 / 下一词」）
  if (state.current?.kind !== 'study') throw new Error('completeLearnStudy: current step is not a study card');   // 2032740
  const id = state.current.itemId;
  return advance({
    ...state,
    studied:      state.studied.includes(id) ? state.studied : [...state.studied, id],   // 2032698-2032718（去重）
    awaitingTest: [...state.awaitingTest, id],                                            // 2032719-2032728（无条件追加，可重复）
    studiedSinceTest: state.studiedSinceTest + 1,                                          // 2032729-2032732
  }, rand);
}

function markLearnStudyKnown(state, rand = Math.random) {   // 2032748-2032829（「认识」）
  if (state.current?.kind !== 'study') throw new Error('markLearnStudyKnown: current step is not a study card');   // 2032822
  const id = state.current.itemId;
  return advance({
    ...state,
    studied: state.studied.includes(id) ? state.studied : [...state.studied, id],   // 2032784-2032804
    removed: [...state.removed, id],                                                // 2032805-2032814（不进测验）
    // 注意：不动 studiedSinceTest（不推进“该弹测验了”的计数）
  }, rand);
}

function unmarkLearnStudyKnown(state, itemId) {             // 2032830-2032874（toast Undo）
  if (state.current !== null && state.removed.includes(itemId)) {   // 2032836-2032843
    return { ...state, removed: state.removed.filter(x => x !== itemId), relearn: [...state.relearn, itemId] };
  }
  return state;                                             // 2032871-2032872（flow 已结束时 Undo 无效）
}

function completeLearnTest(state, correct, rand = Math.random) {   // 2032876-2032993
  if (state.current?.kind !== 'test') throw new Error('completeLearnTest: current step is not a test');   // 2032987
  const id = state.current.itemId;
  if (correct) {                                            // 2032908-2032909 → case 286
    return advance({ ...state, passed: [...state.passed, id] }, rand);   // 2032964-2032981
  }
  const n = (state.wrongCount[id] ?? 0) + 1;                // 2032910-2032923
  const wrongCount = { ...state.wrongCount, [id]: n };
  if (n >= LEARN_MAX_WRONG) {                               // 2032924-2032925 → case 216
    return advance({ ...state, wrongCount, removed: [...state.removed, id] }, rand);   // 2032945-2032963
  }
  return advance({ ...state, wrongCount, relearn: [...state.relearn, id] }, rand);     // 2032926-2032944
}

function learnFlowIntroducedCount(state) {                  // 2032628-2032660（进度展示用）
  const extra = state.current?.kind === 'study' && !state.studied.includes(state.current.itemId) ? 1 : 0;
  return state.studied.length + extra;
}
```

**Learn 循环（把上面拼起来看到的行为）**

```
items = [q1, q2, q3, q4, q5]          studyGap = 3 (随机)
1) study q1 → 下一词 → study q2 → 下一词 → study q3 → 下一词 (studiedSinceTest=3 >= gap=3)
2) awaitingTest=[q1,q2,q3] → withTestBlock 抽 1~2 题 → test 步
3) 答对 → passed += q ; 答错 → wrongCount++ → relearn 或 removed(第3次错)
4) relearn 的先重学（study 步），再回到 awaitingTest 池被再抽考（同一词可能被考多次）
5) 新卡耗尽 & 池空 → current=null → 结算
```

---

## 5. study 步（认识卡）交互

```js
// 「看答案」/「下一词」按钮 onPress（2030795-2030813）
function handleLearnStudyDone() {
  if (busyRef.current) return;                              // 2027251
  advanceLearn(completeLearnStudy(learnFlow));              // slot65/slot66
}

// 「认识」按钮（2027548-2027638）
async function handleLearnKnown() {
  const ok = await markKnownConfirm.ask({ thai: wordEntry.thai });   // useMarkKnownConfirm / MarkKnownConfirmDialog 1985138
  if (!ok) return;
  advanceLearn(markLearnStudyKnown(learnFlow));
  // toast Undo → unmarkLearnStudyKnown(learnFlow, itemId) → setLearnFlow(next)
}

// 推进 + 结束判定（2027115-2027213，slot116）
async function advanceLearn(nextFlow) {
  ttsStop(); setSheet(null);                                // 2027128-2027134
  if (nextFlow.current !== null) {                          // 2027135
    flowRef.current = nextFlow; setLearnFlow(nextFlow);      // 2027137-2027141
    setTick(t => t + 1);                                    // 2027142-2027149（强制重渲染）
    answeredRef.current = false; setAnswered(false);         // 2027150-2027154
    testResultRef.current = null;                            // 2027155-2027156
    questionStartRef.current = Date.now();                   // 2027157-2027162
  } else {
    await Promise.all(inflight.current);                     // 2027164-2027171 ★ 等所有上报落地
    if (!finishedRef.current) { trackSessionCompleted(); setCompleted(true); }   // 2027177-2027187
  }
}
```

> study 步 UI：`LearnWordHead`(2033163) / `LearnWordDetail`(2033273) 读 `wordEntries[wordId]`（`thai`/`ipa`/`senses[]`/`audioUrl`）；
> 跟读 `useLearnShadowing`(2035852)；洗脑循环 TTS `brainwash`(2033163–2035900)；本组词表 `learn.sessionWords`（只读，`learn.revisitHint='只读 · 不计入学习'`）；挂起 `suspendWord`(2027287)。

---

## 6. test 步：作答判分 → 毕业上报

```js
// 通用答题入口（2026188）
function handleAnswer(isCorrect) {
  const timeSpent = Date.now() - questionStartRef.current;   // 2026190-2026197
  answeredRef.current = true; setAnswered(true);             // 2026198-2026206
  if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); return; }   // 2026207 → case 820 @2026509
  /* review/focus/daily 分支见 PSEUDOCODE_REVIEW.md */
}

function handleLearnAnswer(correct, timeSpentMs) {           // 2027082-2027113（slot115）
  if (learnFlow?.current?.kind === 'test') testResultRef.current = { correct, timeSpentMs };
  // 非 test 步（study 卡）的作答直接丢弃
}

function handleLearnTestDone() {                             // 2027643-2027746（slot128）
  const st = learnFlow, step = st.current, res = testResultRef.current;

  if (res.correct) {                                         // 2027659-2027660 ★ 只有“答对”才毕业上报
    const meta = session.questionMeta[step.itemId];          // 2027662-2027665
    const cardKey = learnCardKey(meta);                      // 2027666-2027668（wordId 或 wordId:senseKey，2023728）
    const payload = {
      wordId: meta.wordId, senseKey: meta.senseKey,
      isCorrect: (st.wrongCount[step.itemId] ?? 0) === 0,     // 2027682-2027684 ★ 之前错过 → false
      timeSpentMs: res.timeSpentMs,
    };                                                        // 2027669-2027686
    setResultMap(prev => ({ ...prev, [cardKey]: payload })); // 2027688-2027699（slot71）
    if (!settledKeys.current.has(cardKey)) {                 // 2027700-2027704（slot77）
      settledKeys.current.add(cardKey);
      const p = syncLearnGraduation(cardKey, payload);        // 2027710-2027712（slot114）
      inflight.current.add(p); p.finally(() => inflight.current.delete(p));   // 2027713-2027726（slot78）
    }
  }
  await advanceLearn(completeLearnTest(st, res.correct));     // 2027727-2027733
}

async function syncLearnGraduation(cardKey, result) {        // 2026573-2026996（slot114）
  const sessionId = session?.session?.id;                    // 2026611-2026627
  if (!sessionId) return;
  if (!result) {                                             // 2026629-2026673
    studyLogger.warn('Learn graduation result missing', { sessionId, cardKey });
    markFailed(cardKey); return;
  }
  try {
    await apiClient.post('/api/study/session', {            // 2026704 ★ Learn 唯一写操作
      sessionId,
      globalWordId: result.wordId,                           // 2026687
      isCorrect: result.isCorrect,                           // 2026688（= 本题是否一次通过）
      timeSpent: result.timeSpentMs,                         // 2026689
      ...(result.senseKey ? { senseKey: result.senseKey } : {}),   // 2026698
    });
    onSynced({ sessionId, wordId: result.wordId });          // 2026712-2026719（slot15，匿名 **[推测]** 乐观更新今日已学）
    invalidateDailyWordCache();                              // 2026720-2026722 ★ 让落地页额度重取
    markSynced(cardKey);                                     // 2026726-2026752
  } catch (e) {
    if (e.status === 403 && e.problem?.code === 'DAILY_NEW_WORD_LIMIT_REACHED') {   // 2026781-2026795
      setQuotaReached(true);                                 // 2026959-2026962（slot76）
      toast(t('learn.quotaReachedToast'), 'warning');        // 2026963-2026969（'今日新词额度已用完，本组到此结束'）
      trackSessionCompleted(); setCompleted(true);           // 2026970-2026973 ★ 直接收尾
    } else if (e.status === 403 && e.problem?.code === 'LEARN_SESSION_EXPIRED') {  // 2026802-2026817
      finishedRef.current = true;                            // 2026934-2026952
      toast(e.userMessage, 'warning');
      router.replace('/study');
    } else if (e.status === 403 && e.problem?.code === 'SENSE_CARD_UNAVAILABLE') { // 2026824-2026839
      unmarkFailed(cardKey);                                 // 2026906-2026931（从待重试里移除 = 不再重试）
      toast(e.userMessage, 'warning');
    } else {
      studyLogger.warn('Learn graduation failed', { sessionId, wordId: result.wordId, senseKey: result.senseKey, status: e.status, error: e });   // 2026869
      markFailed(cardKey);                                   // 2026875-2026901
    }
  }
}
```

---

## 7. 进度保存与重试（Learn 的「待重试」集合）

```js
// syncedList = slot72，failedList = slot74（数组，元素为 cardKey）
markSynced(cardKey)  → 从 failedList 移除、加入 syncedList          // 2026726-2026752
markFailed(cardKey)  → 加入 failedList（保持 pending），从 syncedList 移除   // 2026875-2026901
unmarkFailed(cardKey)→ 从 failedList 移除（SENSE_CARD_UNAVAILABLE 时不再重试） // 2026906-2026931

// 完成页（2031328-2031370）
<LearnCompleteView
  learnedCount={syncedList.length}          // slot72
  pendingCount={failedList.length}          // slot74
  isRetryingPending={...} onRetryPending={() => retryFailed()}   // 文案 study:learn.pending.*  697124
  quotaBlocked={quotaReached}               // slot76
  onLearnMore={() => restartSession('learn', true)}    // 2031341-2031348
  onGoReview={() => restartSession('review')}          // 2031350-2031357
  onBackHome={() => router.dismissTo('/(tabs)/(home)')} // 2031358-2031366
/>
```

---

## 8. 挂起（Learn 会话内「屏蔽此词」）

```js
async function handleSuspend(wordId) {                       // 2027287-2027420
  if (busyRef.current) return;
  busyRef.current = true; setSuspending(true);
  try {
    await studyApi.suspendWord(wordId);                      // PUT /api/study/suspended-words/{encodeURIComponent(wordId)}  1984944/1985113
    busKeyRef.current.add(wordId);
    toast(t('suspend.done'), 'success', {
      duration: UNDO_TOAST_DURATION_MS,
      actionButton: { label: t('suspend.undo'), onPress: () => studyApi.unsuspendWord(wordId, { undo: true }) },
    });                                                      // DELETE ...?undo=1  1984956
  } catch (e) {
    studyApi.reportSuspendFailure('Suspend word failed', wordId, e, show, t);   // 1985046
  } finally { busyRef.current = false; setSuspending(false); }
}
// 注意：挂起【不】改 learnFlow（不写 removed）；只由服务端把该词排除出后续 session。
// isMastered(word) = word.suspendedAt != null || word.mastery >= 80     1984883
```

---

## 9. 额度（每日新学）

```js
function useDailyWordUsage() {                              // module 2436，949619-949692
  // fetcher: () => apiClient.get('/api/study/daily-usage')  949655
  // onError: studyLogger.warn('Failed to load daily word usage')  949681
  const d = data ?? {};
  return {
    used:         d.used         ?? 0,
    limit:        d.limit        ?? 30,     // ★ 免费默认 30
    remaining:    d.remaining    ?? 30,
    canStudy:     d.canStudy     ?? true,
    isPro:        d.isPro        ?? false,
    learnedToday: d.learnedToday ?? 0,
  };                                        // 950060-950130
}
// 缓存失效点：每次 learn 毕业成功 → invalidateDailyWordCache()（2026721）；导出在 949635
// 额度耗尽唯一信号：403 DAILY_NEW_WORD_LIMIT_REACHED（2026794）
```

---

## 10. 一屏时序（Learn）

```mermaid
sequenceDiagram
    autonumber
    participant U as 用户
    participant S as StudySessionScreenInner
    participant API as apiClient
    participant DG as learnFlow(module 8857)
    U->>S: 点「开始学习」
    S->>API: GET /api/study/session/v3?mode=learn&locale=..&learnOrder=..
    API-->>S: {session{id}, questions[], questionMeta{}, wordEntries{}, vocabulary, audioIndex, meta{}}
    S->>S: applyLoaded(): 过滤缺 meta/wordEntry 的题
    S->>DG: createLearnFlow(questions.map(q=>q.id)) → current={study,q1}
    loop study 步（2~3 张）
        U->>DG: 下一词 → completeLearnStudy()
        DG-->>S: advance() → 下一张 study 或 {test,itemId}
    end
    U->>S: test 步作答 → handleAnswer(isCorrect) → handleLearnAnswer
    S->>DG: completeLearnTest(state, correct)
    alt correct
        S->>API: POST /api/study/session {sessionId,globalWordId,isCorrect:(wrongCount==0),timeSpent,senseKey?}
        API-->>S: 200（响应体不消费）；随后 invalidateDailyWordCache()
    else wrong & wrongCount<3
        DG-->>S: relearn 追加（回 study 重学）
    else wrong & wrongCount>=3
        DG-->>S: removed 追加（放弃该词）
    end
    S->>DG: advanceLearn(next) 直到 current===null
    S->>S: await Promise.all(inflight) → setCompleted(true) → LearnCompleteView
```

---

## 11. Learn 相关文案（zh，i18n 行号）

| key | 文案 | 行号 |
|---|---|---|
| `landing.learn.*` | 学新词 / 今日已学 {learned} 项 / 开始学习 / 当前词书的新词都学完了 / 今日新词额度已用完，明天再来 | 701892（繁 697115、英 699503） |
| `dailyUsage` | label 今日新词 · compact 今日 {used}/{limit} · limitReachedToast 今日已学 {limit} 个单词 | 697112 |
| `learn.complete` | 本组完成！/ 本组学了 {count} 项 / 今日已学 {learned} 项 / 再学一组 / 去复习 | 697121 / 701898 / 699509 |
| `learn.pending` | {count} 项没储存成功 / 网络或服务异常…可以重试 / 重试储存 / 储存中… / 还有 {count} 项没储存成功 / 还有 {count} 项没储存，退出后不会记进学习进度 | 697124 |
| `learn.empty.title` | 暂时没有新词可学 | 697122 |
| `learn.quotaReachedToast` | 今日新词额度已用完，本组到此结束 | 2026963 引用 |
| `suspend.*` | suspend.done / suspend.undo / suspend.failed / suspend.markKnown | 2027300 区 |
| `questionTypes.*` | audioToChinese / thaiToChinese / chineseToThai / chineseToWrite / oralPractice / syllableAssembly | i18n `study:questionTypes` |
