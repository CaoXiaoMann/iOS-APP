# R2 / A2 路 — EVIDENCE 清单（Learn / 学新词）

格式：**行号/函数号 → 原文片段 → 说明了什么**
全部行号为 `decompiled.js`（除 `disasm.hasm:`）。片段已用 `python3 decomp/R2_learn/dump.py <行> [-n N]` 复检。
关键函数完整原文见 `decomp/R2_learn/snippets/`（18 个文件）。

---

## E1. 会话请求 `GET /api/study/session/v3`

### E1.1 query 构造（2024007–2024039）
```
2024007:                r0 = r16.URLSearchParams;
2024013:                var _closure2_slot26 = r1;          <- URLSearchParams 实例存进闭包
2024015: case 807:
2024016:                r2 = r1.set;
2024017:                r0 = 'questionType';
2024018:                r0 = r2.bind(r1)(r0, r47);
2024021: case 825:
2024023:                r0 = 'wordListId';
2024027: case 843:
2024029:                r0 = 'mode';
2024031: case 858:
2024033:                r0 = 'locale';
2024035:                r0 = r1.toString;
2024039:                r0 = '/api/study/session/v3?';
```
→ v3 的 query 参数共 4 个：`questionType`(仅 focus)、`wordListId`(仅订阅词书)、`mode`、`locale`。

### E1.2 settingsQuery()（2024137–2024181）
```
2024137:                r1 = function() { // Original name: settingsQuery, environment: r8
2024140:                    r1 = _closure1_slot37;  r0 = r1.useUiStore; ...
2024144:                    r0 = r1.reviewWriting;
2024145:                    r8 = r1.reviewSize;
2024146:                    r7 = r1.reviewMode;
2024147:                    r4 = r1.learnOrder;
2024148:                    r3 = '&reviewWriting=0';
2024161:                    r5 = '&reviewSize=';
2024162:                    r1 = '&reviewMode=';
2024174:                    r1 = '&learnOrder=';
```
→ **learn 模式只追加一个参数 `&learnOrder=<learnOrder>`**（review 才追加 reviewWriting/reviewSize/reviewMode）。

### E1.3 fetchSession()（2024182–2024250）
```
2024182:                r1 = function() { // Original name: fetchSession, environment: r8
2024186-2024201:        qs = new URLSearchParams( slot26.toString() + slot29() )   // slot29 = settingsQuery
2024206:                    r1 = _closure1_slot8;  r3 = r1.apiClient;  r2 = r3.get;
2024210:                    r6 = r0.currentWordListPath;
2024213:                    r1 = '/api/study/session/v3';
2024221-2024233:            { suppressPaymentRequired: mode==='learn' || (mode==='review' && questionType) }
2024238-2024248:            wordListId ? get(null) : withCurrentWordList(get)
```
→ 请求封装：`apiClient.get(currentWordListPath('/api/study/session/v3', qs, opts), {suppressPaymentRequired})`。

### E1.4 参数名/路由（restartSession，2024041–2024110）
```
2024063:                        r3 = '/study/session';
2024066:                        r3['mode'] = r7;
2024078:                        r7['questionType'] = r8;
2024094:                        r5['wordListId'] = r7;
2024100-2024107:                retryNonce = String(Date.now())
```
→ 路由 `/study/session`，参数 `mode/questionType/wordListId/retryNonce`。

### E1.5 sessionKind 解析（2032241–2032305，函数名 2032241）
```
2023253:                    r0 = r3.questionType;   if (questionType) return 'focus'   (2023268: r0='focus')
2023260:                    r1 = r3.mode; r0='learn'  → return 'learn'
2023268 area:                'review' → return 'review'
2023286:                    '未知的背单词会话 mode: '   (mode 为 undefined 时)
2023287:                    r2 = 'daily'; return r2
```
→ mode 缺省 = `'daily'`（每日混合）；非法 mode 抛中文错误串。

---

## E2. 响应消费 `applyLoaded`（2024377–2024531）

```
2024382:                                            r0 = _closure2_slot2;    // mode
2024385:                                            if(!(r0 === 'learn')) goto 227
2024387:                                            r5 = r4.questions;
2024393:                                                    r2 = r0.questionMeta;
2024396:                                                    r3 = r2[r0.id];        // q.id
2024399-2024412:                                            keep = questionMeta[q.id] !== undefined
2024402:                                                    r4 = r1.wordEntries;
2024408:                                                    r3 = r3.wordId;  r1 = r4[r3];
2024411:                                                    keep = keep && wordEntries[wordId] !== undefined
2024418-2024422:                                    if (kept.length < questions.length) → 记日志
2024428-2024436:                                    sessionId = data.session?.id
2024457:                                            'Learn items missing questionMeta / wordEntry, skipped'
2024462-2024469:                                    data = {...data, questions: kept}
2024484-2024489:                                    setSession(data); setQuestions(data.questions)
2024492:                                            r5 = _closure2_slot66;          // setLearnFlow
2024494:                                            r6 = _closure1_slot45;          // learnFlow 模块
2024495:                                            r6 = r6.createLearnFlow;
2024496-2024504:                                    createLearnFlow( data.questions.map(q => q.id) )
2024518-2024520:                                    setLoading(false)
```
→ **Learn 的 items = 服务端 question id 列表**；缺 `questionMeta`/`wordEntry` 的题会被丢弃并记 warn。

`normalizeSessionData`（545940–545958）：`data.session !== null || data.user !== null` 才视为有效响应体 → 响应含 `session` 与 `user` 两个顶层字段。

---

## E3. 客户端状态机 module 8857（`disasm.hasm` + 2032377–2032993）

### E3.1 常量与依赖（`disasm.hasm` Function #73523，工厂尾部 0x11a–0x143）
```
==> 0000011a: <LoadConstUInt8>: <Reg8: 0, UInt8: 3>
==> 0000011d: <NewObjectWithBufferLong>: ... # Object: {'min': 2, 'max': 3}
==> 0000012b: <StoreToEnvironment>: <Reg8: 1, UInt8: 0, Reg8: 2>     // LEARN_STUDY_BEFORE_TEST
==> 0000012f: <NewObjectWithBuffer>: ... # Object: {'min': 1, 'max': 2}
==> 00000139: <StoreToEnvironment>: <Reg8: 1, UInt8: 1, Reg8: 2>     // LEARN_TEST_BLOCK
==> 0000013d: <StoreNPToEnvironment>: <Reg8: 1, UInt8: 2, Reg8: 0>   // LEARN_MAX_WRONG = 3
```
```
==> 0000000e: <CreateClosureLongIndex>: function_id: 73524  # randomInt      → env slot 3
==> 00000010: <CreateClosureLongIndex>: function_id: 73525  # sample         → env slot 4
==> 0000001b: <CreateClosureLongIndex>: function_id: 73526  # withTestBlock  → env slot 5
==> 00000026: <CreateClosureLongIndex>: function_id: 73528  # advance        → env slot 6
==> 000000d3: PutById 'createLearnFlow'   / 0xd9 'learnFlowIntroducedCount'
==> 000000e6: PutById 'completeLearnStudy' / 0xf3 'markLearnStudyKnown'
==> 00000100: PutById 'unmarkLearnStudyKnown' / 0x10d 'completeLearnTest'
```
→ **三个硬编码常量**：学 2–3 张卡出一个测验块、每块 1–2 题、最多错 3 次；`advance` **未导出**。

### E3.2 createLearnFlow（2032580–2032626）
```
2032600:                r0 = {'items': null, 'nextNewIndex': 0, 'current': null};
2032602-2032622:        items, studied:[], awaitingTest:[], relearn:[], testQueue:[],
                        passed:[], removed:[], wrongCount:{}, studiedSinceTest:0,
                        studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand)
2032623:                r0 = r1.bind(r3)(r0, r2);   // 交给 advance 归一化（slot6）
```
→ state 字段全集。

### E3.3 advance（2032426–2032553；`disasm.hasm` Function #73528）
```
2032429 (case 0)   : if (testQueue.length > 0) → 2032516(case 323): {current:{kind:'test',itemId:tq[0]}, testQueue:tq.slice(1)}
2032436 (case 26)  : if (!(studiedSinceTest >= studyGap)) → 2032444
2032440 (case 42)  : if (awaitingTest.length > 0) → 2032511(case 306) withTestBlock
2032444 (case 60)  : if (relearn.length > 0) → 2032491(case 230): {current:{kind:'study',itemId:relearn[0]}, relearn: relearn.slice(1)}
2032448 (case 78)  : if (nextNewIndex < items.length) → 2032471(case 155): {current:{kind:'study',itemId:items[nextNewIndex]}, nextNewIndex+1}
2032453 (case 98)  : if (awaitingTest.length > 0) → 2032465(case 138) withTestBlock
2032457 (case 113) : else {current: null}
```
```
disasm 对照：
==> 00000013: <JGreaterLong> -> 0x143   (testQueue.length > 0)
==> 00000026: <JNotGreaterEqual> -> 0x3c (studiedSinceTest < studyGap)
==> 00000035: <JGreaterLong> -> 0x132  (awaitingTest.length > 0 → withTestBlock)
==> 00000047: <JGreaterLong> -> 0xe6   (relearn.length > 0)
==> 0000005e: <JLess> -> 0x9b          (nextNewIndex < items.length)
==> 0000006d: <JGreater> -> 0x8a       (awaitingTest.length > 0 → withTestBlock)
==> 00000083: PutOwnByVal 'current' = null
```
→ 6 步优先级顺序完全确认。

### E3.4 withTestBlock（2032377–2032425）
```
2032380-2032386:  block = sample(state.awaitingTest, randomInt(LEARN_TEST_BLOCK, rand), rand)
2032393-2032399:  current = {kind:'test', itemId: block[0]}
2032400-2032404:  testQueue = block.slice(1)
2032405-2032417:  awaitingTest = awaitingTest.filter(x => !block.includes(x))
2032418-2032419:  studiedSinceTest = 0
2032420-2032423:  studyGap = randomInt(LEARN_STUDY_BEFORE_TEST, rand)
```
→ 测验块抽样 + 重置计数 + 重新随机 gap。

### E3.5 completeLearnStudy（2032662–2032746）
```
2032740:  'completeLearnStudy: current step is not a study card'   (kind !== 'study' 时抛错)
2032699-2032718:  studied = studied.includes(itemId) ? studied : [...studied, itemId]
2032719-2032728:  awaitingTest = [...awaitingTest, itemId]         // 无条件追加
2032729-2032732:  studiedSinceTest += 1
2032733:          return advance(newState, rand)
```

### E3.6 markLearnStudyKnown / unmarkLearnStudyKnown（2032748–2032875）
```
2032822:  'markLearnStudyKnown: current step is not a study card'
2032784-2032804:  studied += itemId (去重)
2032805-2032814:  removed += itemId          // 「认识」= 不考
```
```
2032838-2032843:  if (state.current !== null && state.removed.includes(itemId))
2032849-2032859:     removed = removed.filter(x => x !== itemId)
2032860-2032869:     relearn = [...relearn, itemId]
2032871-2032872:  else return state
```

### E3.7 completeLearnTest（2032876–2032993）
```
2032987:  'completeLearnTest: current step is not a test'
2032907-2032925:  if (!correct) { wrongCount[itemId] = (wrongCount[itemId] ?? 0) + 1;
2032924-2032925:                  if (wrongCount[itemId] < _closure1_slot2 /* = 3 */) → relearn += itemId
2032945-2032962:                  else → removed += itemId }
2032964-2032980:  if (correct) → passed += itemId
```

### E3.8 辅助（2032320–2032376）
```
2032320:  randomInt({min,max}, rand) = min + floor(rand()*(max-min+1))
2032336:  sample(arr,k,rand) = 从副本随机 splice 出 min(k,len) 个
2032628:  learnFlowIntroducedCount(state)
2032638-2032658:  studied.length + (current?.kind==='study' && !studied.includes(current.itemId) ? 1 : 0)
```

---

## E4. study 步处理器

### E4.1 handleLearnStudyDone（2030795–2030813）
```
2030798-2030800:  if (_closure2_slot121.current) goto 50   // 在途锁（挂起/上报）
2030803-2030808:  _closure2_slot116( _closure1_slot45.completeLearnStudy(_closure2_slot65) )
2030817-2030819:  button label = t('learn.next'); r65['onPress'] = r69
```
→ 「下一词」→ `advanceLearn(completeLearnStudy(learnFlow))`。

### E4.2 advanceLearn（2027115–2027213）
```
2027129:          slot102.stop()                     // 停 TTS
2027134:          slot100(null)                      // 关 bottom sheet
2027135-2027139:  if (nextFlow.current !== null) { flowRef.current = nextFlow
2027140-2027141:     setLearnFlow(nextFlow)
2027142-2027149:     setTick(t => t+1)
2027150-2027154:     answeredRef.current=false; setAnswered(false)
2027155-2027156:     testResultRef.current = null
2027157-2027162:     questionStartRef.current = Date.now()
2027164-2027171:  } else { await Promise.all(inflightRef.current)
2027177-2027187:     if (!finishedRef.current) { slot113(); setCompleted(true) } }
```

### E4.3 handleLearnKnown（2027548–2027638）
```
2027544-2027546:  slot126 = useMarkKnownConfirm()
2027562-2027566:  itemId = flowRef.current.current.itemId
2027567-2027586:  slot123(wordId, restore)   // restore = () => { flow = unmarkLearnStudyKnown(flow, itemId); setLearnFlow(flow) }
2027598-2027604:  handleLearnKnown(): advanceLearn( markLearnStudyKnown(flowRef.current) )
```

### E4.4 study 步 wordEntry 字段（2033163–2035900 统计）
```
thai(12) · ipa(6) · senses(6) · globalWordId(11) · audioUrl(2) · senseKey(3) · revisitEntry(5) · stopBrainwash(5)
2033163 LearnWordHead / 2033273 LearnWordDetail / 2035852 useLearnShadowing /
2036887 LearnShadowHoldButton / 2037062 LearnShadowCard
```
→ 卡片读 `wordEntry.{id,thai,ipa,senses,senseKey,audioUrl}`；字幕/洗脑/跟读都是本地组件。

---

## E5. test 步 = 判分 + 毕业上报

### E5.1 handleAnswer 分流（2026188–2026208, 2026505–2026512）
```
2026193-2026198:  timeSpent = Date.now() - questionStartRef.current
2026199-2026206:  answeredRef.current = true; setAnswered(true)
2026207-2026208:  if (_closure2_slot23 /* mode==='learn' */) goto 820
2026509-2026511:  case 820: _closure2_slot115(isCorrect, timeSpent)   // = handleLearnAnswer
```

### E5.2 handleLearnAnswer（2027082–2027113）
```
2027085-2027100:  if (flow?.current?.kind === 'test')
2027102-2027108:     testResultRef.current = {correct: a0, timeSpentMs: a1}
2027110-2027111:  else return undefined
```

### E5.3 handleLearnTestDone（2027643–2027746）
```
2027655-2027659:  st = learnFlow; step = st.current; res = testResultRef.current; r7 = res.correct
2027660:          if (!res.correct) goto 277            // 只有答对才上报
2027662-2027665:  meta = session.questionMeta[step.itemId]
2027666-2027668:  cardKey = _closure1_slot73(meta)      // learnCardKey
2027669-2027686:  payload = {wordId, senseKey, isCorrect: (wrongCount[itemId] ?? 0) === 0, timeSpentMs}
2027688-2027699:  setResultMap(prev => ({...prev, [cardKey]: payload}))
2027700-2027704:  if (!settledKeys.current.has(cardKey)) {
2027710-2027716:     p = slot114(cardKey, payload); inflight.current.add(p)
2027717-2027726:     p.finally(() => inflight.current.delete(p)) }
2027727-2027733:  await advanceLearn( completeLearnTest(st, res.correct) )
```

### E5.4 syncLearnGraduation（2026573–2026996）
```
2026604-2026605:  result = resultMap[cardKey] ?? arg
2026611-2026622:  sessionId = session?.session?.id;  if (!sessionId) return
2026639:          'Learn graduation result missing'   (2026632-2026640 warn)
2026651-2026670:  失败 → setFailedList(append cardKey)
2026675-2026678:  wordId / senseKey / isCorrect / timeSpentMs
2026684-2026704:  apiClient.post('/api/study/session', {sessionId, globalWordId, isCorrect, timeSpent, ...(senseKey?{senseKey}:{})})
2026712-2026719:  slot15({sessionId, wordId})
2026721:          invalidateDailyWordCache()
2026726-2026752:  setSyncedList(append cardKey); setFailedList(remove cardKey)
```
错误分支（403 + `problem.code`）：
```
2026794:  'DAILY_NEW_WORD_LIMIT_REACHED'  → 2026960-2026973 setQuotaReached(true)
                                            + toast 'learn.quotaReachedToast'
                                            + slot113(); setCompleted(true)
2026816:  'LEARN_SESSION_EXPIRED'        → 2026938-2026951 finishedRef=true; toast(userMessage)
                                            + router.replace('/study')
2026838:  'SENSE_CARD_UNAVAILABLE'       → 2026906-2026930 移除 failed + toast(userMessage)
2026870:  'Learn graduation failed'       (默认分支 warn + markFailed)
```

### E5.5 learnCardKey（2023728–2023750）
```
2023732-2033745:  key = meta.senseKey ? wordId + ':' + senseKey : wordId
```
→ 同一 wordId 不同 senseKey = 不同「卡片」（义项粒度）。

### E5.6 review 分支的逐题同步（对照，2026328–2026513）
```
2026329-2026359: 本地记录 {sessionId, wordId, questionType, isCorrect, isNewWord, responseTimeMs,
                            mode, appearanceCount, isRetryRound}
2026394-2026416: POST /api/study/session {sessionId, globalWordId, isCorrect, timeSpent, isNewWord, [senseKey]}
2026477:         'Per-question progress sync failed'
2026441:         'SENSE_CARD_UNAVAILABLE' (403) → toast(userMessage,'warning')
2026325:         'questionMeta not found for progress sync'
```
→ 与 Learn 的 body 差别：review 额外带 `isNewWord`；Learn 没有。两者同一端点。

---

## E6. 额度 / 已学 / 掌握度

### E6.1 daily-usage（949649–949695, 950060–950130）
```
949649:  r3 = r1.createDailyWordUsageHook;   r1 = {fetcher, onError}
949655:  r0 = '/api/study/daily-usage';  r0 = apiClient.get(r0)
949681:  'Failed to load daily word usage'
949635:  'invalidateDailyWordCache'
950068-950129:  used??0 / limit??30 / remaining??30 / canStudy??true / isPro??false / learnedToday??0
```
→ 免费每日新词默认 **30**；`canStudy/isPro` 为付费墙字段。

### E6.2 i18n 额度文案
```
697112:  {'label': '今日新詞', 'compact': '今日 {used}/{limit}', 'limitReachedToast': '今日已學 {limit} 個單詞'}
701889:  (zh 简体)  699500: (en)
701892:  'landing.learn.quotaReached': '今日新词额度已用完，明天再来'
701956:  'landing.review.quotaReachedDesc': '已学 {used}/{limit} 项'
697120:  'quotaReachedToast': '今日新词额度已用完，本组到此结束'   (study:learn)
```

### E6.3 LearnQuotaLines（1405325–1405382）
```
1405329-1405330:  props: usage, notice
1405346-1405359:  <Text testID="dashboard-stat-new-words">{usage}</Text>
1405364-1405375:  notice && <Text style={{fontWeight:'600'}}>{notice}</Text>
```

### E6.4 已学单词（1982069–1982101）
```
1982069:  useCallback((page, filter, limit) => {
1982074:     params.filter = filter;  1982079: params.page = String(page);  1982083: params.limit = String(limit)
1982097:     apiClient.get('/api/study/learned?' + qs) })
```
```
1984900-1984924:  inFilter(word, filter) = filter==='all' ? true : (filter==='mastered') === isMastered(word)
```

### E6.5 掌握度阈值（1984883 / 2077208 / 2077244）
```
1984887-1984894:  isMastered: return suspendedAt != null || mastery >= 80
2077212-2077240:  masteryLevelOf: skipTraining → 'none'; >=80 'high'; >=50 'mid'; >=20 'low'; else 'none'
2077248-2077260:  isDueReview: isDue && !skipTraining && mastery < 100
```
→ 客户端阈值只有 **20 / 50 / 80 / 100**，**没有 60**；「熟练度到 60 解锁义项」是服务端规则。

### E6.6 待复习计数（2022900–2022930）
```
2022908:  r3 = '/api/study/due-count';  r0 = currentWordListPath(r3, undefined, a0) → apiClient.get
2022924:  r1 = r0.count          // 响应字段 count
```

---

## E7. 挂起（1984944–1985126）
```
1984944:  suspendWord(wordId)      → apiClient.put(suspendedWordUrl(wordId))       // PUT /api/study/suspended-words/{id}
1984956:  unsuspendWord(wordId, {undo}) → apiClient.delete(url + (undo ? '?undo=1' : ''))
1984988:  suspendWords(ids)        → POST /api/study/suspended-words {action:'suspend', globalWordIds}
1985002:  undoSuspendWords(ids)    → POST /api/study/suspended-words {action:'undo', globalWordIds}
1985016:  isWordNotSuspended(err)  → status===404 && problem.code==='WORD_NOT_SUSPENDED'
1985046:  reportSuspendFailure(...) → toast 'study:suspend.failed' / userMessage
1985113:  suspendedWordUrl(id) = '/api/study/suspended-words/' + encodeURIComponent(id)
```
UI（2027287–2027400）：成功 toast `suspend.done` + undo 按钮（`UNDO_TOAST_DURATION_MS`），失败 `reportSuspendFailure('Suspend word failed', ...)`；撤销调 `unsuspendWord(wordId, {undo:true})`。

---

## E8. 完成页与重试

```
2031334-2031340:  LearnCompleteView{ learnedCount: syncedList.length, pendingCount: failedList.length,
                                     isRetryingPending, onRetryPending, quotaBlocked }
2031341-2031348:  onLearnMore = () => restartSession('learn', true)
2031350-2031357:  onGoReview  = () => restartSession('review')
2031358-2031366:  onBackHome  = () => router.dismissTo('/(tabs)/(home)')
2031313:          testID 'study-learn-complete'
2031446-2032241:  LearnCompleteView 内部使用键：learn.complete.{title,learnedStat,todayStat,learnMore,goReview,itemUnit}
                  learn.pending.{title,description,retry,retrying}
                  questionTypes.{audioToChinese,thaiToChinese,chineseToThai,chineseToWrite,oralPractice,syllableAssembly}
                  landing.learn.{noSubscription,booksExhausted,quotaReached,scopeUweOnly}
                  session.backToHome / complete.{questionUnit,xpEarned,congratulations,baseReward}
697121 / 701898 / 699509:  study:learn.complete = {title:'本组完成！', learnedItemCount:'本组学了 {count} 项',
                            todayProgress:'今日已学 {learned} 项', learnMore:'再学一组', goReview:'去复习',
                            learnedStat:'本组学了', todayStat:'今日已学', itemUnit:'项'}
697124:  study:learn.pending = {title:'{count} 项没储存成功', description:'…还没记进学习进度，可以重试。',
                              retry:'重试储存', retrying:'储存中…', stillFailed:'还有 {count} 项没储存成功',
                              exitWarning:'还有 {count} 项没储存，退出后不会记进学习进度'}
697122:  study:learn.empty = {'title': '暂时没有新词可学'}
2023678-2023726: isLearnWordListBlocked: WORD_LIST_REQUIRED / WORD_LIST_PRO_REQUIRED / ACCESS_DENIED /
                                        isCurrentWordListNotSubscribed  → testID 'study-learn-blocked' (2031059)
```

---

## E9. 排除项（澄清 B 路线索）

| 线索 | 结论 | 证据 |
|---|---|---|
| `fillKindsFor` | **不是**背单词逻辑，是字母填空题型映射（`fill-consonant`/`fill-vowel`/`mix`） | 2049674–2049735；错误串 `'填空出题范围 mode='…' 不认识'` 2049725–2049726；调用方 `BasicsDrillScreen`(2047550)/`FillLetterQuestion`(2058169) |
| `gradeAnswer` / `createDrillScore` / `summarizeDrill` | 只被 BasicsDrill 用；**study session 的判分在题型组件内部** | 2050151 `gradeAnswer(a0,a1)={return a0.answerId===a1}`；唯一调用点 2047726（BasicsDrillScreen） |
| 熟练度 60 | 客户端无此阈值 | §E6.5 |
| SRS 算法 | 客户端无 | 全文无 `easeFactor/intervalDays/FSRS/SM-2`；`mastery/isDue/nextReview` 仅只读展示 |
| `finishSession/handleQuotaExhausted`（1991419+） | 属 **Listen** 播放器模块（ensureUnit/fetchUnits/isListenInvalidWord），与 Learn 无关 | 1991501–1991560 `ensureUnit`/`freshUnit`/`unitsInFlight`/`isListenInvalidWord` |
