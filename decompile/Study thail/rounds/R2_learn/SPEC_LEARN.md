# R2 / A2 路 — StudyThai.ai「背单词（Learn / 学新词）」逻辑规格 + 证据链

- 目标 App：StudyThai.ai 1.0.16 (`ai.studythai.mobile`, build 258)，RN 0.83 + Expo 55 + Hermes v96
- 证据源：`/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行）+ `disasm.hasm`
- 所有行号均为 `decompiled.js` 行号（除标注 `disasm.hasm:` 者）
- 读取方式：`python3 decomp/R2_learn/dump.py <起始行> [-n N]`；snippets 见 `decomp/R2_learn/snippets/`
- 结论分级：**[确证]** = 字节码/反编译直读；**[推测]** = 由命名/文案推断，未见调用点

> ⚠️ 反编译通用坑：`decompiled.js` 中 `if(!(r0 > r4)) { ip = X }` 这类 `JGreater/JLess` 分支，
> 极性偶有反转。本报告中所有**状态机分支**均已回查 `disasm.hasm` 逐条核对（见 §2.1 注）。

---

## 1. 总览：客户端 Learn 是什么

**一句话**：Learn（学新词）是「一次性的认识卡 + 客户端自建的测验循环（study → test → 毕业上报）」，**不是 SRS 调度**。

| 层面 | 谁负责 | 证据 |
|---|---|---|
| 「今天该学哪些词 / 学几个 / 每个词的义项」 | **服务端**（`/api/study/session/v3` 返回 questions + questionMeta + wordEntries） | 2024387/2024472/2025473 |
| 「同一组里先学 2–3 张卡，再抽 1–2 个词考试，错了重学，错 3 次放弃」 | **客户端纯函数状态机** module 8857（`createLearnFlow`/`advance`/`completeLearnTest`…） | 2032377–2033000；常量见 `disasm.hasm:2493800+` |
| 「记住一个词 = 该词在 test 中答对」 | 客户端逐题 `POST /api/study/session`（毕业/graduation 上报） | 2026680–2026705；`'Learn graduation failed'` 2026870 |
| 「今天还能学几个 / 额度用完」 | 服务端权威，客户端读 `/api/study/daily-usage` + 捕获 403 `DAILY_NEW_WORD_LIMIT_REACHED` | 949649–949695、950060–950130、2026794 |
| 熟练度 / 到期日 / 掌握度 | **服务端**（客户端只读 `mastery`/`isDue`/`nextReview`/`suspendedAt` 展示） | 1984883、2077208、1983114 |
| SRS 间隔算法（SM-2/FSRS 等） | **客户端完全不存在**（重复确认 A 路结论） | 全文无 `easeFactor/intervalDays/FSRS`；`mastery` 仅做阈值比较 |

**客户端 Learn 数据流（高层）**：

```
Landing(学新词卡)  --/api/study/daily-usage--> {used,limit,remaining,canStudy,isPro,learnedToday}
        |  点「开始学习」→ router /study/session?mode=learn[&wordListId=&learnOrder=]
        v
StudySessionScreen → StudySessionScreenInner
        |  GET /api/study/session/v3?questionType=&wordListId=&mode=learn&locale=xx&learnOrder=..
        v
applyLoaded(): 过滤掉缺 questionMeta/wordEntry 的题 → createLearnFlow(questionIds)
        v
循环（客户端状态机）:
   study 步  [看答案 → 下一词 / 认识]
   test  步  [作答 → 对:毕业上报 + passed；错: wrongCount++ → relearn 或 removed]
        v
flow.current === null → Promise.all(待上报) → 完成页 LearnCompleteView
        (learnedCount / pendingCount / quotaBlocked / onLearnMore / onGoReview)
```

---

## 2. 步骤级规格

### S0. 入口与路由

| 项 | 值 | 证据 |
|---|---|---|
| 路由 | `/study/session` | 2024063 (`restartSession`) |
| 路由参数 | `mode`(learn\|review\|空=每日) · `questionType` · `wordListId` · `retryNonce` | 2024041–2024110 |
| sessionKind 解析 | `resolveStudySessionKind({mode,questionType})`：`questionType` 优先 → `'focus'`；`mode==='learn'`→`'learn'`；`'review'`→`'review'`；`mode==null`→`'daily'`；否则抛 `'未知的背单词会话 mode: '` | 2032241–2032285（函数定义 2032241；导出 2032285） |
| 色调 | `studySessionTone(kind)`：focus→'neutral'，learn/review→自身 | 2032286–2032305（导出 2032310） |
| 屏幕重挂载键 | `questionType|wordListId|mode|retryNonce|questionType` 拼串作为 React key | 2031426–2031440 |
| `restartSession(mode, keepQuestionType?)` | `router.replace({pathname:'/study/session', params:{mode, questionType?, wordListId?, retryNonce:String(Date.now())}})` | 2024041；`retryNonce`=Date.now() 2024100–2024108 |

`/study` 落地页（Learn 卡片）文案键 **[确证]**：
- `study:landing.learn.*` = {title:'学新词', progress:'今日已学 {learned} 项', cta:'开始学习', noSubscription, booksExhausted:'当前词书的新词都学完了', quotaReached:'今日新词额度已用完，明天再来', scopeUweOnly:'你只开了「自建释义」…', goSettings} — 701892（zh）/ 697115（zh-Hant）/ 699503（en）
- `study:landing.review.*` = {due:'{count} 个词到期待复习', none:'暂时没有到期的词', cta:'开始复习'} — 701894 附近
- `study:dailyUsage` = {label:'今日新词', compact:'今日 {used}/{limit}', limitReachedToast:'今日已学 {limit} 个单词'} — 697112

### S1. 进入会话 → 拉取 session v3

**请求（[确证]）** `GET /api/study/session/v3?<query>`，query 由两段拼成：

1. `URLSearchParams`（构造 2024007–2024013 → `_closure2_slot26`）：
   - `questionType=<q>`（2024015–2024018，仅 focus 模式，r47 非空才 set）
   - `wordListId=<id>`（2024021–2024024，r31 非空）
   - `mode=learn|review`（2024027–2024030）
   - `locale=<当前界面语言>`（2024031–2024034）
   - `.toString()` 后拼到 `'/api/study/session/v3?'`（2024035–2024039）
2. `settingsQuery()` 追加串（2024137–2024180）：读 `useUiStore.getState()`：
   - `reviewWriting`(bool, 2024144/2024148) → 假时追加 `&reviewWriting=0`
   - 若 `mode==='review'`：`&reviewSize=<reviewSize>&reviewMode=<reviewMode>`（2024161–2024163）
   - 若 `mode==='learn'`：`&learnOrder=<learnOrder>`（2024174–2024175）
     - `learnOrder` 取值 `'sequential'|'shuffle'`（i18n `settings.learnOrder.sequential/shuffle`，1800461/1800467；选项常量 `LEARN_ORDER_OPTIONS`@1462382、默认 `DEFAULT_LEARN_ORDER`@1462393，uiStore 持久化 1462144 `setLearnOrder`）
     - **含义 [推测]**：由服务端决定返回新词的顺序（顺序/乱序），客户端只透传，不做本地排序。

**调用封装（[确证]）** `fetchSession()` @ 2024182：

```
qs = new URLSearchParams(queryString + settingsQuery())      // 2024186–2024201
get(opts) = apiClient.get(
      withCurrentWordList.currentWordListPath('/api/study/session/v3', qs, opts),
      { suppressPaymentRequired: mode==='learn' || (mode==='review' && !!questionType) }   // 2024216–2024234
)
return wordListId ? get(null) : withCurrentWordList(get)     // 2024238–2024248
```

- `suppressPaymentRequired=true` → 402 付费墙**不弹**，由 Learn 自己处理 `requiresPro`（见 S6）
- `withCurrentWordList` / `currentWordListPath`：模块 `_closure1_slot38`，把当前订阅词书注入 URL（函数名为 2024242 `withCurrentWordList` / 2024210 `currentWordListPath`）

**错误处理（[确证]）** loadSession @ 2024845（可读片段在 `applyLoaded` 之后的 catch 区 2024556–2024680）：
- `ApiError.status === 429` → 独立分支（2024565/2024567 `goto 757`）
- `mode==='learn'` 且 `err instanceof ApiError && err.requiresPro` → 走 `'study_learn_pro'`（付费墙）(2024573–2024590)；失败/取消则回退 `_closure2_slot37` toast
- 其它：`studyLogger.warn('Study session load failed', {error,status})` (2024654) → toast `errors.loadFailed` + `router.back()` (2024662–2024670)

**响应消费（[确证]）** `applyLoaded(data)` @ 2024377：

```
questions      : Question[]   （每项有 .id / .type）                      2024387 / 2025292
questionMeta   : { [questionId]: { wordId, senseKey, isNewWord, appearanceCount } }  2024393, 2026344-2026356, 2027670-2027672
wordEntries    : { [wordId]: { id(globalWordId), thai, ipa, senses[], audioUrl } }   2024402, 2025473-2025477, 2033163+
session        : { id }       （毕业上报的 sessionId 来源）                2026336-2026341
vocabulary / audioIndex                                                 2025698 / 2025705
user           : （normalizeSessionData 用 data.session !== null || data.user !== null 判断是否有效）545940-545958
```

`applyLoaded` 的 learn 专属逻辑：

```
if (mode === 'learn') {                                            // 2024382-2024385
   kept = questions.filter(q => questionMeta[q.id] !== undefined
                             && wordEntries[questionMeta[q.id].wordId] !== undefined)   // 2024389-2024416
   if (kept.length < questions.length)
        studyLogger.warn('Learn items missing questionMeta / wordEntry, skipped',
                         {sessionId, questionIds})                 // 2024457-2024458
   data = {...data, questions: kept}                               // 2024462-2024469
}
setSession(data); setQuestions(data.questions)                     // 2024484-2024489
if (mode === 'learn')
     setLearnFlow(createLearnFlow(data.questions.map(q => q.id)))  // 2024492-2024505  ★
if (isDrillReview) setDrillQueueCurrent(createDrillQueue())         // 2024506-2024515
setLoading(false)                                                  // 2024518-2024520
```

★ **Learn 的 items = 服务端 questions 的 id 序列（顺序即服务端返回顺序）**。客户端不排序、不抽样。

---

### S2. 客户端学习状态机（module 8857，纯函数，无副作用）

**模块契约（[确证]，`disasm.hasm`）** 工厂 `Function #73523` 尾部环境写入 + 导出：

| 符号 | 值 | 证据 |
|---|---|---|
| `LEARN_STUDY_BEFORE_TEST` | `{min:2, max:3}` | `disasm.hasm` Function #73523 偏移 0x11d `NewObjectWithBufferLong … # Object: {'min': 2, 'max': 3}` → env slot 0 |
| `LEARN_TEST_BLOCK` | `{min:1, max:2}` | 同函数 0x12f `# Object: {'min': 1, 'max': 2}` → env slot 1 |
| `LEARN_MAX_WRONG` | `3` | 同函数 0x11a `LoadConstUInt8 3` → env slot 2 |
| 内部函数 | slot3=`randomInt`, slot4=`sample`, slot5=`withTestBlock`, slot6=`advance` | 同函数 0x05/0x10/0x1b/0x26 |
| 导出 | `createLearnFlow`(#73529) `learnFlowIntroducedCount`(#73530) `completeLearnStudy`(#73531) `markLearnStudyKnown`(#73532) `unmarkLearnStudyKnown`(#73533) `completeLearnTest`(#73535) | 同函数 0xd3–0x114；`advance` **不导出**（只被上面四个内部调用） |

**State 形状（[确证]）** `createLearnFlow(items, rand=Math.random)` @ 2032580：

```js
{ items,                 // string[] = questionId 列表
  nextNewIndex: 0,       // 下一张新卡指针
  current: null,         // {kind:'study'|'test', itemId}  （唯一“当前步”）
  studied: [],           // 已展开过的 itemId
  awaitingTest: [],      // 学过、等着被抽考的 itemId 池
  relearn: [],           // 待重学的 itemId 队列（测验答错）
  testQueue: [],         // 本轮测验块剩下的 itemId
  passed: [],            // 测验答对的 itemId
  removed: [],           // 放弃（错满 3 次 / 手动“认识”）的 itemId
  wrongCount: {},        // {itemId: n} 测验答错次数
  studiedSinceTest: 0,   // 自上次出测验块以来又学了几张（达到 studyGap 就出测验）
  studyGap: randomInt({min:2,max:3}, rand)   // 每轮重新随机
}
```
（`createLearnFlow` 末尾把 state 交给 `advance`(slot6) 归一化后再返回。）

**辅助函数**

| 函数 | 语义 | 证据 |
|---|---|---|
| `randomInt({min,max}, rand)` | `min + floor(rand()*(max-min+1))` | 2032320–2032334（`disasm` #73524） |
| `sample(arr, k, rand)` | 从副本里随机抽 `min(k, len)` 个不重复元素（`splice` 法） | 2032336–2032376 |
| `learnFlowIntroducedCount(state)` | `studied.length + (current?.kind==='study' && !studied.includes(current.itemId) ? 1 : 0)` | 2032628–2032661 |
| `withTestBlock(state, rand)` | `block = sample(awaitingTest, randomInt(LEARN_TEST_BLOCK), rand)`；`current={kind:'test',itemId:block[0]}`；`testQueue=block.slice(1)`；`awaitingTest=awaitingTest.filter(x=>!block.includes(x))`；`studiedSinceTest=0`；`studyGap=randomInt(LEARN_STUDY_BEFORE_TEST)` | 2032377–2032425 |
| `advance(state, rand)` | 见下 | 2032426–2032553；`disasm` #73528 偏移 0x00–0x18d |

**`advance` 决策树（[确证]，按 `disasm.hasm` Function #73528 逐条核对）**
```
advance(state, rand):
  if (state.testQueue.length > 0)                       // JGreaterLong -> 0x143
      return {...state, current:{kind:'test', itemId:testQueue[0]}, testQueue:testQueue.slice(1)}
  if (state.studiedSinceTest >= state.studyGap)         // JNotGreaterEqual -> 0x3c
      if (state.awaitingTest.length > 0)                // JGreaterLong -> 0x132
          return withTestBlock(state, rand)             // 出新测验块
  if (state.relearn.length > 0)                         // JGreaterLong -> 0xe6
      return {...state, current:{kind:'study', itemId:relearn[0]}, relearn: relearn.slice(1)}
  if (state.nextNewIndex < state.items.length)          // JLess -> 0x9b
      return {...state, current:{kind:'study', itemId:items[nextNewIndex]}, nextNewIndex:+1}
  if (state.awaitingTest.length > 0)                    // JGreater -> 0x8a
      return withTestBlock(state, rand)
  return {...state, current:null}                       // 队列耗尽，flow 结束
```
> 注：`advance` 的 4 个分支已用 `disasm.hasm` Function #73528（偏移 0x00–0x18d）逐条核对，
> 与 `decompiled.js` 2032430–2032553 **完全一致**（含 `if(!(!(r0>r4)))` 双重否定形式）。
> 阅读时注意：`if(!(!(cond))) { ip = X }` = `if (cond) goto X`；`if(!(cond)) { ip = X }` = `if (!cond) goto X`。

**状态迁移函数（[确证]）**

| 函数 | 触发 | 行为 | 证据 |
|---|---|---|---|
| `completeLearnStudy(state)` | study 步点「下一词 / 看答案后继续」 | 要求 `current.kind==='study'`（否则抛 `'completeLearnStudy: current step is not a study card'`）；`studied += current.itemId`（去重）；`awaitingTest += current.itemId`（**无条件追加**，允许重复）；`studiedSinceTest += 1`；然后 `advance()` | 2032662–2032746 |
| `markLearnStudyKnown(state)` | study 步点「认识」 | 要求 kind==='study'（否则抛 `'markLearnStudyKnown: current step is not a study card'`）；`studied += itemId`（去重）；`removed += itemId`（**不进测验**）；不增加 `studiedSinceTest`；然后 `advance()` | 2032748–2032829 |
| `unmarkLearnStudyKnown(state, itemId)` | 「认识」的撤销（toast Undo） | 若 `current!=null && removed.includes(itemId)`：`removed` 过滤掉它，`relearn += itemId`；否则原样返回 | 2032830–2032875 |
| `completeLearnTest(state, correct)` | test 步判分后 | 要求 kind==='test'（否则抛 `'completeLearnTest: current step is not a test'`）；**correct=true** → `passed += itemId`；**correct=false** → `wrongCount[itemId] = (wrongCount[itemId] ?? 0)+1`，若 `< LEARN_MAX_WRONG(3)` → `relearn += itemId`（回去重学），否则 → `removed += itemId`（放弃）；然后 `advance()` | 2032876–2032993 |

**由此得到的循环语义 [确证]**：
- 每学 2–3 张 study 卡（`studyGap` 随机 2/3），若 `awaitingTest` 非空 → 弹一个 1–2 题的测验块；
- 测验题答对 → 该词「毕业」（passed）；答错 → 进入 `relearn` 重学，最多 3 次，第 3 次错直接 `removed`（不再出现）；
- 所有新卡学完后，若 `awaitingTest` 还有词 → 继续出测验块直到队列清空；然后 `current=null` → 会话结束；
- 「认识」= 学过但**不进测验**（等价于跳过测验直接算学过）。

---

### S3. study 步（认识卡）UI 与交互

| 交互 | 实现 | 证据 |
|---|---|---|
| 主体 | `LearnWordDetail`(2033273) / `LearnWordHead`(2033163)，读 `wordEntry`：`thai`/`ipa`/`senses[]`/`audioUrl`/`globalWordId` | 2033163–2035900 字段访问统计；2025517（`audioUrl`）、2025522（`thai`） |
| 「看答案」`learn.reveal` / 「下一词」`learn.next` | 按钮 `onPress = handleLearnStudyDone`（见下） | 2030795–2030820（`r65['onPress'] = r69`；`r68='learn.next'`） |
| 「认识」 | `handleLearnKnown`：先过 `useMarkKnownConfirm()`（首次弹 `MarkKnownConfirmDialog`，模块 8789，props `{visible,thai,onConfirm,onCancel}`），确认后 `markLearnStudyKnown` + `advanceLearn`；toast 里的 undo → `unmarkLearnStudyKnown` + 重新 setFlow | 2027548–2027638；markKnown 对话框 1985138 |
| 洗脑/循环播放 `learn.brainwash`(+`brainwashProgress/Stop`) | 本地 TTS 循环（`stopBrainwash`/`brainwash` 状态） | 2033163–2035900（`stopBrainwash` 5 次、`brainwash`） |
| 跟读 `learn.shadowing` | `useLearnShadowHoldButton`/`LearnShadowHoldButton`(2036887) / `LearnShadowCard`(2037062) / `useLearnShadowing`(2035852)：按住录音→松手打分→可上传 | 2035852–2037300 |
| 收藏 | `learn.favorite/unfavorite`（生词本） | 697120 i18n |
| 本组词表 `learn.sessionWords` | 只读回看，`learn.revisitHint = '只读 · 不计入学习'` | 697120；2033163–2035900 区（`revisitEntry` ×5） |
| 挂起 | 「屏蔽此词」→ `suspendWord`（见 §S5） | 2027287–2027400 |

**`handleLearnStudyDone`（[确证]）** 2030795–2030813：
```
if (busyRef.current) return;                                  // _closure2_slot121 = 挂起/在途锁
advanceLearn( completeLearnStudy(learnFlow) );                // slot65=learnFlow  state, slot66=setLearnFlow
```

**`advanceLearn(nextFlow)`（[确证]）** 2027115–2027213（`_closure2_slot116`）：
```
ttsStop(); setSheet(null);                                    // 2027128-2027134
if (nextFlow.current !== null) {                              // 2027135
   flowRef.current = nextFlow; setLearnFlow(nextFlow);         // 2027137-2027141
   setTick(t => t+1);                                          // 2027142-2027149 (_closure2_slot68)
   answeredRef.current = false; setAnswered(false);            // 2027150-2027154
   testResultRef.current = null;                               // 2027155-2027156
   questionStartRef.current = Date.now();                      // 2027157-2027162
} else {
   await Promise.all(inflight.current);                        // 2027164-2027171  (_closure2_slot78=Set<promise>)
   if (!finishedRef.current) { invalidate(); setCompleted(true); }  // 2027177-2027187
}
```
→ `flow.current === null` 才是「本来意义上的会话结束」，且**会等所有上报 Promise 落地**再进完成页。

---

### S4. test 步（测验）与「毕业上报」

**答题入口（[确证]）** 通用 `handleAnswer(isCorrect)` @ 2026188：
```
  timeSpent = Date.now() - questionStartRef.current            // 2026193-2026198
  answeredRef.current = true; setAnswered(true)                // 2026199-2026206
  if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); return }   // 2026207-2026208 → case 820 @2026509-2026511
  ... review/drill 分支 ...
```
**`handleLearnAnswer(correct, timeSpentMs)`（[确证]）** 2027082–2027113：
```
if (learnFlow?.current?.kind === 'test') testResultRef.current = {correct, timeSpentMs};
// 非 test 步直接丢弃（返回 undefined）
```

**`handleLearnTestDone`（[确证]）** 2027643–2027746（`_closure2_slot128`）：
```
const st   = learnFlow;                     // state
const step = st.current;                    // {kind:'test', itemId}
const res  = testResultRef.current;         // {correct, timeSpentMs}
if (res.correct) {                                                    // 2027659-2027660  ★ 只有“答对”才上报
   const meta = session.questionMeta[step.itemId];                     // 2027662-2027665
   const cardKey = learnCardKey(meta);                                 // 2027666-2027668  wordId 或 wordId:senseKey
   const payload = { wordId: meta.wordId, senseKey: meta.senseKey,
                     isCorrect: (st.wrongCount[step.itemId] ?? 0) === 0,   // ★ 之前错过 → 记 false
                     timeSpentMs: res.timeSpentMs };                      // 2027669-2027686
   setResultMap(prev => ({...prev, [cardKey]: payload}));              // 2027688-2027699 (_closure2_slot71)
   if (!settledKeys.current.has(cardKey)) {                            // 2027700-2027704 (_closure2_slot77=Set)
      settledKeys.current.add(cardKey);
      const p = syncLearnGraduation(cardKey, payload);                 // 2027710-2027712 (_closure2_slot114)
      inflight.current.add(p); p.finally(() => inflight.current.delete(p));   // 2027713-2027726
   }
}
await advanceLearn( completeLearnTest(st, res.correct) );             // 2027727-2027733
```

**`syncLearnGraduation(cardKey, result)`（[确证]）** 2026573–2026996（`_closure2_slot114`）：
```
sessionId = session?.session?.id;   if (!sessionId) return;                   // 2026611-2026627
if (!result) { studyLogger.warn('Learn graduation result missing', {sessionId, cardKey});
               markFailed(cardKey); return; }                                  // 2026629-2026673
try {
  await apiClient.post('/api/study/session', {                                 // 2026679-2026705  ★
      sessionId, globalWordId: result.wordId,
      isCorrect: result.isCorrect, timeSpent: result.timeSpentMs,
      ...(result.senseKey ? { senseKey } : {}) } );
  onSynced({sessionId, wordId});                                               // 2026712-2026719 (_closure2_slot15)
  invalidateDailyWordCache();                                                  // 2026720-2026722  ★ 额度缓存失效
  markSynced(cardKey);                                                         // 2026726-2026752
} catch (e) {
  if (e.status===403 && e.problem?.code==='DAILY_NEW_WORD_LIMIT_REACHED')      // 2026781-2026795 → case 942
        { setQuotaReached(true);                       // 2026959-2026962 (_closure2_slot76)
          toast(t('learn.quotaReachedToast'), 'warning');   // '今日新词额度已用完，本组到此结束' 2026963-2026969
          invalidate(); setCompleted(true); }              // 2026970-2026973  ★ 直接收尾
  else if (e.status===403 && e.problem?.code==='LEARN_SESSION_EXPIRED')        // 2026802-2026817 → case 863
        { finishedRef.current = true; toast(e.userMessage,'warning'); router.replace('/study'); }  // 2026934-2026952
  else if (e.status===403 && e.problem?.code==='SENSE_CARD_UNAVAILABLE')       // 2026824-2026839 → case 800
        { unmarkFailed(cardKey); toast(e.userMessage,'warning'); }              // 2026906-2026931
  else { studyLogger.warn('Learn graduation failed', {sessionId,wordId,senseKey,status,error});  // 2026869-2026870
         markFailed(cardKey); }                                            // 2026875-2026901
}
```

**结论**：`POST /api/study/session` 是 Learn 的**唯一写操作**（记住一个词 = 一次 POST）。请求体为单题粒度：`{sessionId, globalWordId, isCorrect, timeSpent, [senseKey]}`；注意**不是** array，也没有 `questionType`（对比 review 分支 2026343–2026359 的本地记录才带 `questionType/appearanceCount/isRetryRound`）。

**题型枚举 [确证]** `study:questionTypes.*` = `audioToChinese, thaiToChinese, chineseToThai, chineseToWrite, oralPractice, syllableAssembly` — 2031446–2032241 区间的 i18n key 扫描（`'questionTypes.audioToChinese'` 等 6 条）。测验步复用同一套题型组件（`handleAnswer(isCorrect)` 由题型组件在本地判分后回调）；题型组件注册表见 `registerQuestionScreen`(1847675)/`useSessionQuestionScreen`(1847763)。**Learn 的 test 步用哪种题型由服务端 question.type 决定，客户端不挑选、不重新生成**。

---

### S5. 挂起 / 取消挂起（suspend）

**API 模块（module 8788，[确证]）** 1984932–1985126：

| 函数 | 请求 |
|---|---|
| `suspendedWordUrl(id)` | `'/api/study/suspended-words/' + encodeURIComponent(id)` （1985113–1985124） |
| `suspendWord(wordId)` | `PUT /api/study/suspended-words/{wordId}`（1984944–1984954） |
| `unsuspendWord(wordId, {undo})` | `DELETE /api/study/suspended-words/{wordId}[?undo=1]`（1984956–1984986） |
| `suspendWords(globalWordIds)` | `POST /api/study/suspended-words {action:'suspend', globalWordIds}`（1984988–1985000） |
| `undoSuspendWords(globalWordIds)` | `POST /api/study/suspended-words {action:'undo', globalWordIds}`（1985002–1985014） |
| `isWordNotSuspended(err)` | `ApiError.status===404 && problem.code==='WORD_NOT_SUSPENDED'`（1985016–1985044） |
| `reportSuspendFailure(title,wordId,err,show,t)` | `studyLogger.warn(...)` + toast `e.userMessage` 或 `'study:suspend.failed'`（1985046–1985099） |

**UI 流程（[确证]）** 2027287–2027420（`suspendWord` 处理器）：
```
if (busyRef.current) return; busyRef.current = true; setSuspending(true);
try {  await studyApi.suspendWord(wordId); busKeyRef.current.add(wordId);
       toast(t('suspend.done'), 'success', { duration: UNDO_TOAST_DURATION_MS,
             actionButton: { label: t('suspend.undo'), onPress: () => unsuspend(wordId) } }); }
catch (e) { studyApi.reportSuspendFailure('Suspend word failed', wordId, e, show, t); }
finally { busyRef.current = false; setSuspending(false); }
```
- 挂起**不改** learnFlow 状态机（不 `removed`），只在服务端把这些词排除出后续 session（`isMastered` 认为 `suspendedAt != null` 即视为已掌握，1984883–1984898 `isMastered = suspendedAt != null ? true : mastery>=80`）
- 撤销：`unsuspendWord(wordId, {undo:true})`

---

### S6. 额度（每日新学数量）与「已学」

**额度读取（[确证]）**
- Hook：`useDailyWordUsage`（module 2436，949619–949691）；`fetcher: () => apiClient.get('/api/study/daily-usage')`（949651–949658）；`onError` 只 `studyLogger.warn('Failed to load daily word usage')`（949681）；导出 `invalidateDailyWordCache`（949635）
- 响应归一化（950060–950130）：
  ```
  { data, isLoading, refresh,
    used:        data.used        ?? 0,
    limit:       data.limit       ?? 30,     ★ 免费默认 30
    remaining:   data.remaining   ?? 30,
    canStudy:    data.canStudy    ?? true,
    isPro:       data.isPro       ?? false,
    learnedToday:data.learnedToday?? 0 }
  ```
- 缓存失效点：每次毕业上报成功后 `invalidateDailyWordCache()`（2026720–2026722）
- 额度用尽的服务端信号：`403 + problem.code === 'DAILY_NEW_WORD_LIMIT_REACHED'`（2026794），客户端仅 toast + 结束本组（S4）

**额度展示（[确证]）**
- `LearnQuotaLines({usage, notice})` @ 1405325–1405382：渲染 `<Text testID="dashboard-stat-new-words">{usage}</Text>` + 可选 `{notice}`（`fontWeight:'600'`）
- 文案源 `study:dailyUsage.compact = '今日 {used}/{limit}'`、`limitReachedToast = '今日已学 {limit} 个单词'`（697112）
- Dashboard 落地页另有 `study:landing.review.quotaReached/Desc = '今日新词额度已用完' / '已学 {used}/{limit} 项'`、`usageSubtle/usageAmber`（701956）
- **`daily-usage` 也是付费墙判定数据源**（`canStudy`/`isPro`）

**「已学单词」列表（[确证]）** `GET /api/study/learned?filter=<all|mastered>&page=<n>&limit=<n>`（1982069–1982101，URLSearchParams 构造 1982069–1982089；hook 2022102 段 `_closure2_slot33`，`useEffect` 依赖 [page?, filter?, limit?]）。
- `filter`：`'all'` | `'mastered'`，`inFilter(word, filter)` = `filter==='all' ? true : (filter==='mastered') === isMastered(word)`（1984900–1984924）
- 行渲染：`LearnedWordsScreen`(1981830) / `LearnedWordItem`(1980726) / `LearnedWordSenses`(1980592) / `LearnedWordDetail`(1981498)；字段 `mastery`、`nextReview`（1983114/1983392）、`suspendedAt`

**掌握度（[确证]）**
- `masteryLevelOf({mastery, skipTraining})` @ 2077208：`skipTraining → 'none'`；`mastery>=80 → 'high'`；`>=50 → 'mid'`；`>=20 → 'low'`；否则 `'none'`
- `isMastered(word)` @ 1984883：`suspendedAt != null || mastery >= 80`
- `isDueReview` @ 2077244：`isDue && !skipTraining && mastery < 100`
- `MasteryGrid` @ 2076253 + `masteryCellColors` @ 2077151：按 `masteryLevelOf` 上色
- ⚠️ **客户端不存在「熟练度阈值 60」**：`60` 在 mastery 相关函数里没有出现（B 路文案“默认义项熟练度到 60 后解锁高频/冷僻义项”是**服务端**逻辑，客户端仅消费解锁结果 = 服务端给不给这个 question/sense）。同样不存在任何 SRS 间隔计算。
- **`fillKindsFor`** @ 2049674 与背单词 Learn **无关**：它把 `'fill-consonant'|'fill-vowel'|'mix'` 映射成字母填空题型（错误串 `'填空出题范围 mode='`/`' 不认识'`），属于 `BasicsDrillScreen`(2047550) 的字母训练（`/api/training/*`），不是词汇 Learn。

---

### S7. 结算 / 完成页

**完成态来源（[确证]）**：`advanceLearn` 的 `else` 分支（2027177–2027187）或额度/会话过期分支（2026959–2026973）→ `setCompleted(true)`（`_closure2_slot49`）。

**完成页 props（[确证]）** 2031328–2031370：
```
LearnCompleteView( _closure1_slot76 )
   learnedCount   = syncedList.length      // _closure2_slot72（成功上报的 cardKey 列表）
   pendingCount   = failedList.length      // _closure2_slot74（失败待重试）
   isRetryingPending, onRetryPending
   quotaBlocked   = quotaReached           // _closure2_slot76 state
   onLearnMore    = () => restartSession('learn', true)     // 2031341-2031348
   onGoReview     = () => restartSession('review')          // 2031350-2031357
   onBackHome     = () => router.dismissTo('/(tabs)/(home)')// 2031358-2031366
```
**文案（[确证]）** `study:learn.complete` = {title:'本组完成！', learnedItemCount:'本组学了 {count} 项', todayProgress:'今日已学 {learned} 项', learnMore:'再学一组', goReview:'去复习', learnedStat:'本组学了', todayStat:'今日已学', itemUnit:'项'}（697121 / 701898 / 699509）；完成页还复用 `complete.questionUnit/complete.xpEarned/complete.congratulations/complete.baseReward`（2032068–2032150）。
**失败重试（[确证]）** `study:learn.pending` = {title:'{count} 项没储存成功', description:'网络或服务异常，还没记进学习进度，可以重试。', retry:'重试储存', retrying:'储存中…', stillFailed:'还有 {count} 项没储存成功', exitWarning:'还有 {count} 项没储存，退出后不会记进学习进度'}（697124）
→ 对应 `syncLearnGraduation` 的 `markFailed/markSynced` 与 `onRetryPending`。

**空态 [确证]** `study:learn.empty.title = '暂时没有新词可学'`（697122）；另有 `study-learn-load-failed` / `study-learn-blocked`（词书未订阅/无权限，`isLearnWordListBlocked` @ 2023678：`WORD_LIST_REQUIRED|WORD_LIST_PRO_REQUIRED|ACCESS_DENIED|isCurrentWordListNotSubscribed`，2023640–2023726）。

---

## 3. 未解 / 待验证

1. **`POST /api/study/session` 响应的具体结构**未知（客户端 `.then` 只取成功与否；2026712 之后只调 `_closure2_slot15({sessionId,wordId})`）。服务端是否返回新的 `mastery`/`nextReview` 无法从 bundle 判断。
2. **`_closure2_slot15({sessionId, wordId})`** 未展开（2026712–2026719）—— 推测是写入本地「今日已学」缓存/乐观更新（与 `invalidateDailyWordCache` 配对）。**[推测]**
3. **`LEARN_STUDY_BEFORE_TEST`/`LEARN_TEST_BLOCK` 是否按 Pro/难度调参**：bundle 里只有硬编码 `{2,3}`/`{1,2}`，未见远程配置读取。**[待抓包验证]**
4. **`learnOrder=sequential|shuffle` 的服务端语义**（是否影响 `questions` 顺序 or 词书内取词顺序）未在客户端体现。**[推测]**
5. **自建释义（UWE, user word entry）**：只在 i18n 里体现（`landing.learn.scopeUweOnly`，697115/701892，含 “你只开了「自建释义」”），设置项在 2017094 `SettingsLearningScreen` / 1800284 区；**未见独立的 UWE Learn 拉取逻辑**，推测走同一 session v3（由服务端按 scope 过滤）。**[待验证]**
6. `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 的服务端触发条件未知。
7. `_closure2_slot15` / `_closure2_slot11`（session 失效重取）两个回调的确切名称未能从 `// Original name:` 恢复（匿名 useCallback）。
8. `learnFlow` 的 `studied` 只用于 `learnFlowIntroducedCount` 与去重；`awaitingTest` 允许**重复追加**（completeLearnStudy 无条件 push，2032719–202728），即同一 itemId 可在池里出现多次 → 同一词可能被抽考多次（第一次错后重学再抽）。此为**代码事实**，其业务意图待确认。
