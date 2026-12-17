# StudyThai.ai 1.0.16 — 背单词(Learn) + 复习(Review) 逻辑总览

> 第 4 轮 A4 路产出。把 R2 的三份证据（`R2_learn/`、`R2_review/`、`R2_contract/`）合并重写为
> **开发者可直接对照实现**的规格：状态机 + 伪代码 + API 时序 + 客户端/服务端边界。
>
> - 目标：StudyThai.ai 1.0.16 (`ai.studythai.mobile`, build 258)，RN 0.83 + Expo 55 + Hermes v96
> - 证据源（只读）：`/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行）、`decomp/A/disasm.hasm`
> - **所有行号都是 `decompiled.js` 的 1-based 行号**；标注 `disasm.hasm:` 的是字节码偏移。
> - 标注约定：**[确证]** = 本轮回读原文逐行核对过；**[推测]** = 由命名/文案推断；**[待验证]** = 需抓包/服务端确认。
> - 本轮核对方式：`rg -n` 定位 + `sed -n`/`awk` 取原文；对每条 R2 断言做行号回读，发现偏差记录在 §0.2。
>
> 配套文件（同目录）：
> - `PSEUDOCODE_LEARN.md` — Learn 全链路伪代码
> - `PSEUDOCODE_REVIEW.md` — Review 全链路伪代码（含 drill / 本地重练轮 / skip）
> - `API_SEQUENCE.md` — 每个请求的方法/路径/参数/响应字段/调用时机
> - `../shared/R4_logic.md` — 共享摘要

---

## 0. 结论摘要与修正记录

### 0.1 一句话结论 **[确证]**

| 维度 | 结论 | 关键证据 |
|---|---|---|
| 题型/取词 | **服务端权威**：`GET /api/study/session/v3` 返回 `questions[].type` + `questionMeta` + `wordEntries`，客户端按 `type` 渲染、不选型 | 2024039 / 2024387–2024416 / 2029852–2029858 |
| Learn 组内节奏 | **客户端纯函数状态机**（module 8857）：学 2–3 张卡 → 弹 1–2 题测验 → 错则重学、错满 3 次放弃 | 2032580 / 2032426–2032535 / 2032662–2032994；常量 `disasm.hasm` Function #73523 |
| Learn 记忆落点 | 测验**答对**才 `POST /api/study/session`（单题粒度） | 2027643–2027746（★2027659–2027660）、2026704 |
| Review 调度 | **纯服务端 SRS**：客户端无 easeFactor/interval/FSRS/下次到期时间计算 | 全 bundle 无 `intervalDays|easeFactor|srsStage|fsrs|sm2` 命中（R2 复核，本轮再抽样一致） |
| Review 写回 | 逐题 `POST /api/study/session`，fire-and-forget（catch 只 warn） | 2026416 / 2026640–2026710 |
| 结算 | 客户端本地计分 + 本地 `xpEarned`（答题秒数），**不是**服务端值 | 2031139–2031150 / 2031190–2031310 |
| 每日额度 | 服务端权威：`GET /api/study/daily-usage` + 403 `DAILY_NEW_WORD_LIMIT_REACHED` | 949655 / 950060–950130 / 2026794 |
| 挂起(已掌握) | `PUT/DELETE/POST /api/study/suspended-words*` | 1984944–1985124 |

### 0.2 对 R2 文档的修正（以 `decompiled.js` 原文为准）**[确证]**

| # | R2 说法 | 原文实际 | 证据 |
|---|---|---|---|
| C1 | `R2_contract/SPEC_CONTRACT.md` §2 表行 3：`GET /api/study/due-count` 消费 `dueCount`、`newCount` | 学习落地页读的是 **`response.count`**（`r0 = a0; r1 = r0.count`），写入 state 后用于「{count} 个词到期待复习」。`dueCount`/`newCount` 三处命中（2074155/2074170、2092234/2092239、2093782）全部属于**字母/发音训练**的 `progressStats`，不是词汇复习 | `2022924`（`a0.count`）；`2022908`（路径字面量）；2074149–2074175、2092225–2092242 |
| C2 | `R2_review/SPEC_REVIEW.md` §3.3：`suppressPaymentRequired` 里 `X = _closure2_slot0` **语义待验证** | `_closure2_slot0` = **`questionType`**（路由参数，2023756 赋值；2024070/2024077 作为 `questionType` 传进 `restartSession`），故表达式为 `mode==='learn' \|\| (mode==='review' && !!questionType)` | 2023756 / 2024070–2024079 / 2024217–2024233 |
| C3 | `R2_review/SPEC_REVIEW.md` §4.2(6)：POST 条件写作「仅当 `queueRef===null \|\| sessionRef.current` 且 `questionMeta[qId]` 存在」 | 原文是**四道闸门**（顺序执行，任一不满足直接 `return`）：① 当前题存在（`slot91` 真值）② **本地重练轮 `retryRound(slot44) === 0`** ③ `!isDrillRetry(drillQueue, qId)` ④ `questionMeta[qId]` 存在。→ **本地重练轮（round≥1）与 drill 重试题都不再上报、也不发 PostHog 埋点** | 2026288–2026296（①②③）、2026298–2026327（④，warn `'questionMeta not found for progress sync'`）、2026328–2026416（埋点+POST） |
| C4 | R2 只记录了「重练错题 = 重新拉 session + `retryNonce`」（`router.replace`） | 另有一条**纯本地重练轮**通道：`handleNext` 组末把 `wrongList` 过滤后交 `_closure2_slot129` 决策；`retryRound===0` → 弹确认（`slot51=true`，对应文案 `roundComplete.wrongCount`）；`retryRound<3` → 本地 `setQuestions(wrongQs)` 开新一轮（`retryRound+1`、清空 wrongList、`index=0`）；`retryRound>=3` → 结算。**不重发 GET** | 2027774–2027827（决策）、2027829–2027863（确认开新轮）、2027865–2027877（结束）、2027879–2027926（handleNext）、`slot46=3`（2024910） |
| C5 | `R2_learn/SPEC_LEARN.md` §3 只写「跳过」文案 | 「跳过」有独立处理器 `_closure2_slot132`（`_fun73452`）：以 `` `${retryRound}:${index}:${questionId}` `` 去重 → `trackStudyQuestionSkipped{questionType,skipSource,sessionId,isNewWord,mode}` → `Keyboard.dismiss()` → 无 drill 队时把当前题压入 `wrongList`（`slot43`）并走同一套轮次决策 | 2028280–2028418（键 2028296–2028306，埋点 2028307–2028351，压错题 2028359–2028370） |

> 未被推翻的 R2 断言（本轮已回读原文确认）：Learn 状态机 6 个导出函数与 3 个常量、`advance` 六分支、`applyLoaded` 过滤、`handleLearnTestDone` 只在答对时上报、`isCorrect = (wrongCount[itemId] ?? 0) === 0`、`due-count → count`、`wordListDetail → dueReviewCount`、`nextReview` 4 处只判空、`meta.hasDueReview` 全文件仅 1 处（2028017）、`study:earlyReview.*` 只存在于 i18n（697100/699488/701877）且代码 0 引用。

---

## 1. 系统全景：谁在客户端、谁在服务端

```
┌──────────────────────────── 客户端（JS, decompiled.js）────────────────────────────┐
│ 路由 StudySessionScreen(2031375) → StudySessionScreenInner(2023751)                │
│  ├─ 组请求参数：mode / questionType / wordListId / locale / reviewSize / reviewMode  │
│  │              / reviewWriting / learnOrder                                        │
│  ├─ Learn 状态机 module 8857（纯函数）：learn 组内「学-测-重学」节奏                  │
│  ├─ Drill 错题队列 module ~1462405（纯函数）：review 刷题模式的本地重排               │
│  ├─ 本地重练轮 retryRound(slot44, 上限 3)：把 wrongList 重排成新一轮（不上报）        │
│  ├─ 本地计分 {answered, correct}（slot61 ref）＋本地 xpEarned                        │
│  └─ 渲染：题型组件按 questions[].type 渲染，判分后回调 onAnswer(isCorrect)           │
└─────────────────────────────────────────────────────────────────────────────────┘
        │ 只读：session/v3、due-count、daily-usage、learned、word-lists
        │ 写：POST /api/study/session（逐题）、suspended-words（标掌握）
        ▼
┌──────────────────────────── 服务端（Next.js/Cloudflare，**未见实现**）────────────────┐
│ · 今天学哪些新词 / 学几个 / learnOrder 排序 / 每词义项(senseKey) 与解锁（熟练度门槛）  │
│ · 到期队列（due）、复习队列、hasDueReview、hasDueReview 之后的下一片                   │
│ · SRS 间隔与 nextReview 计算、掌握度 mastery、每日新词配额(limit/used/remaining)      │
│ · 题型分配（question.type）、书写题是否下发、错题是否保留（重练错题）                 │
│ · 全部错误码：DAILY_NEW_WORD_LIMIT_REACHED / LEARN_SESSION_EXPIRED /                │
│   SENSE_CARD_UNAVAILABLE / WORD_LIST_REQUIRED / ACCESS_DENIED / WORD_NOT_SUSPENDED │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**边界铁律（有证据支撑）**
1. 客户端**不生成题目、不排序、不抽样**（除 learn 状态机的随机抽考块与 drill 的 carry 队列）；题目与顺序都是服务端 `questions[]` 给定 → 2024387 / 2024492–2024505。
2. 客户端**没有** SRS：无 `interval*/ease*/srs*/fsrs/sm2` 字样；`nextReview` 只出现在 4 个「读服务端响应属性 + 判 null」点（1983114、1983392、2106604、2106871）。
3. 客户端唯一的「算法」三件：Learn 状态机、drill 错题队列(`DRILL_MAX_RETRIES=3`)、本地重练轮（上限 `slot46=3`）。
4. 一切「为什么今天只有这些题」都在服务端，客户端只消费 `meta.learnEmptyReason` 等派生值（2029447–2029559）。

---

## 2. 用户旅程（端到端）

```mermaid
flowchart TD
    A["Tab 首页 DashboardScreen"] -->|"/study"| B["StudyLandingScreen<br/>landing.learn / landing.review 卡"]
    A -->|"dashboard-review-block<br/>1407137/1407221"| R0["/study/session?mode=review"]
    B -->|"GET /api/study/daily-usage<br/>GET /api/study/due-count → count"| B
    B -->|"CTA 开始学习<br/>goSession('learn') 2023082"| S["/study/session?mode=learn"]
    B -->|"CTA 开始复习<br/>goSession('review') 2023294-2023300"| R0
    S --> SS["StudySessionScreen<br/>resolveStudySessionKind → learn"]
    R0 --> SS2["StudySessionScreen<br/>sessionKind=review"]
    SS --> L["applyLoaded → createLearnFlow(qIds)<br/>学卡/测验循环"]
    SS2 --> LR["applyLoaded → isDrill? createDrillQueue()"]
    L -->|"flow.current===null 且 inflight 全部落地"| LC["LearnCompleteView<br/>本组完成"]
    LR -->|"最后一题 handleNext"| RC["StudySessionResult<br/>session-round-complete"]
    L -->|"POST /api/study/session 403 DAILY_NEW_WORD_LIMIT_REACHED"| LC
    RC -->|"重练错题 retryWrong → router.replace + retryNonce"| R0
    RC -->|"结束学习 roundComplete.endStudy"| HOME["返回首页/退出"]
    LC -->|"再学一组 restartSession('learn',true)"| S
    LC -->|"去复习 restartSession('review')"| R0
```

**步骤表**

| 步 | 页面/组件 | 用户可见 | 触发 | 证据 |
|---|---|---|---|---|
| J1 | `DashboardScreen` 今日卡 | 「N 个词到期待复习」/「去复习」 | `router.push('/study/session?mode=review')` | 1407137 / 1407221 |
| J2 | `StudyLandingScreen` | 学新词卡（今日已学 `{learned}`）、复习卡（`{count}` 个到期） | `useFocusEffect` 拉 `daily-usage` + `due-count` | 2022752 / 2022856–2022949 / 2023115–2023140 |
| J3 | 同上 | 「开始学习」/「开始复习」 | `goSession(mode)` → `router.push('/study/session',{mode,wordListId?})` | 2023082 / 2023283–2023300 |
| J4 | `StudySessionScreen`(2031375) | 加载骨架 | 解析 params → `sessionKind`；key=`questionType\|wordListId\|mode\|retryNonce` 强制 remount | 2031381–2031436 / 2032241–2032285 |
| J5 | `StudySessionScreenInner`(2023751) | 题目/学卡 | 等 uiStore hydrate → `loadSession()` → `fetchSession()` → `applyLoaded()` | 2024062–2024080 / 2024845 / 2024182 / 2024377 |
| J6 | 题型组件 | 判分反馈 | 用户作答 → `onAnswer(isCorrect)` → `handleAnswer` | 2026188 |
| J7 | — | — | learn → `handleLearnAnswer`(2027082)；否则走 review 上报分支(2026288–2026416) | 2026207–2026208 / 2026509–2026511 |
| J8 | 完成页 | 「本组完成！」/ 结算 | learn: `advanceLearn`(2027115) → `setCompleted(true)`；review: `handleNext` 组末(2027879) | 2027177–2027187 / 2031328–2031370 / 2031031–2031320 |
| J9 | 完成页按钮 | 再学一组 / 去复习 / 返回 | `restartSession` / `router.back()` / `router.dismissTo('/(tabs)/(home)')` | 2031341–2031366 |

---

## 3. 会话类型状态机（`resolveStudySessionKind`）**[确证]**

```mermaid
flowchart LR
    P["路由 params<br/>{questionType, mode, wordListId}"] --> Q{"questionType 有值?"}
    Q -->|"是"| F["'focus' 专项练习"]
    Q -->|"否"| M{"mode"}
    M -->|"learn"| L["'learn'"]
    M -->|"review"| R["'review'"]
    M -->|"undefined"| D["'daily' 每日（默认）"]
    M -->|"其它"| E["throw Error('未知的背单词会话 mode: '+mode)"]
```

| 项 | 值 | 证据 |
|---|---|---|
| `resolveStudySessionKind` | definition 2032241，导出 2032285 | 2032241–2032285 |
| 非法 mode 错误串 | `'未知的背单词会话 mode: '` | 2032261–2032272 |
| 色调 `studySessionTone(kind)` | focus→'neutral'（R2）/ learn→'learn' / review→'review' | 2032286–2032310 |
| 参数总集合 | `{mode, questionType, wordListId, retryNonce}` | 2031381–2031384 |
| remount key | `questionType+"\|"+wordListId+"\|"+mode+"\|"+retryNonce` | 2031426–2031440 |
| `restartSession(mode, keepQuestionType?)` | `router.replace({pathname:'/study/session', params:{mode, [questionType 仅 mode==='review' && 有值], [wordListId], retryNonce:String(Date.now())}})` | 2024041–2024113 |
| `switchDrillToNormal()` | Pro 过期回退：`setReviewMode('normal')` + toast `settings.reviewMode.proExpired` + `restartSession('review', true)` | 2024114–2024136 |
| 无 mode 进入（`daily`） | `settingsQuery` 不加 `reviewSize/reviewMode`（因为 mode!=='review'）也不会进入 `applyLoaded` 的 review 分支 | 2024153–2024176 / 2024470–2024483 |

---

## 4. Learn（学新词）流程

### 4.1 请求构造 **[确证]**

| 步骤 | 内容 | 证据 |
|---|---|---|
| L1 | `URLSearchParams`（slot26）依次 `set`：`questionType?`（仅 focus）、`wordListId?`、`mode`、`locale`（界面语言）→ 前置 `'/api/study/session/v3?'` | 2024006–2024040 |
| L2 | `settingsQuery()`（slot29）：`reviewWriting` 为假 → `'&reviewWriting=0'`；`mode==='review'` → `'&reviewSize=<n>&reviewMode=<m>'`；`mode==='learn'` → `'&learnOrder=<sequential\|shuffle>'` | 2024137–2024179 |
| L3 | `fetchSession`（slot30）：`new URLSearchParams(baseQs + settingsQuery())`；`apiClient.get(currentWordListPath('/api/study/session/v3', params, wl), {suppressPaymentRequired: mode==='learn' \|\| (mode==='review' && !!questionType)})`；有 `wordListId` 传 `null`，否则包 `withCurrentWordList`（注入 `currentWordListId`） | 2024182–2024251 |
| L4 | 错误分支：402/`requiresPro` + mode==='learn' → 付费墙 `'study_learn_pro'`；429 单独分支；其它 → `studyLogger.warn('Study session load failed')` + toast `errors.loadFailed` + `router.back()` | 2024565–2024670 |
| L5 | 空态原因 `meta.learnEmptyReason`：`no_subscription` / `scope_uwe_only` / `books_exhausted` / `question_type_unavailable` → 不同 CTA（切换词书 / 去设置 / 浏览词书） | 2029447–2029559 |

### 4.2 `applyLoaded(data)`（2024377）**[确证]**

```
applyLoaded(data):
  if (mode === 'learn'):                                       // 2024382-2024385
     kept = data.questions.filter(q => data.questionMeta[q.id] !== undefined
                                    && (data.wordEntries == null ? undefined : data.wordEntries[data.questionMeta[q.id].wordId]) !== undefined)   // 2024389-2024416
     if (kept.length < data.questions.length)                  // 2024418-2024422
        warn('Learn items missing questionMeta / wordEntry, skipped', {sessionId, questionIds})   // 2024424-2024458
     if (kept.length !== 0) data = {...data, questions: kept}   // 2024459-2024469（全被过滤掉则保留原 data，转 blocked 分支）
  isDrill = (mode === 'review') && uiStore.reviewMode === 'drill'   // 2024470-2024483
  setSession(data)                                             // slot32
  setQuestions(data.questions)                                 // slot34
  if (mode === 'learn') setLearnFlow(createLearnFlow(data.questions.map(q => q.id)))   // 2024492-2024505 ★
  drillQueueRef.current = isDrill ? createDrillQueue() : null   // 2024506-2024515
  setIsDrill(isDrill)                                          // slot60（判定态）
  setLoading(false)                                            // slot36
  // kept.length === 0 分支：slot38(true) + setLoading(false)     // 2024522-2024529
```

### 4.3 Learn 状态机（module 8857，纯函数）**[确证]**

常量（`disasm.hasm` Function #73523 尾部环境写入；`decompiled.js` 末尾 2032995–2033000）：

| 常量 | 值 | 证据 |
|---|---|---|
| `LEARN_STUDY_BEFORE_TEST` | `{min:2, max:3}` | 2032996 / disasm #73523 |
| `LEARN_TEST_BLOCK` | `{min:1, max:2}` | 2032998 |
| `LEARN_MAX_WRONG` | `3` | 2032995（`r0 = 3` → slot2） |

state 形状（`createLearnFlow(items, rand=Math.random)` 2032580–2032626）：
`items[] · nextNewIndex · current{kind,itemId}|null · studied[] · awaitingTest[] · relearn[] · testQueue[] · passed[] · removed[] · wrongCount{} · studiedSinceTest · studyGap`（结尾统一交 `advance` 归一化）。

```mermaid
flowchart TD
    N["advance(state)"] --> TQ{"testQueue.length > 0?<br/>2032432-2032435"}
    TQ -->|"是"| T1["current={kind:'test', itemId:testQueue[0]}<br/>testQueue=testQueue.slice(1)<br/>2032517-2032535"]
    TQ -->|"否"| G{"studiedSinceTest >= studyGap?<br/>2032437-2032439"}
    G -->|"是"| AT{"awaitingTest.length > 0?"}
    AT -->|"是"| WB1["withTestBlock(state)<br/>2032466-2032470 / 2032377-2032425"]
    AT -->|"否"| RL{"relearn.length > 0?"}
    G -->|"否"| RL
    RL -->|"是"| R2["current={kind:'study', itemId:relearn[0]}<br/>relearn=relearn.slice(1) 2032491-2032510"]
    RL -->|"否"| NN{"nextNewIndex < items.length?"}
    NN -->|"是"| R3["current={kind:'study', itemId:items[nextNewIndex]}<br/>nextNewIndex+=1  2032471-2032490"]
    NN -->|"否"| AT2{"awaitingTest.length > 0?"}
    AT2 -->|"是"| WB2["withTestBlock(state)  2032511-2032515"]
    AT2 -->|"否"| END["current = null（flow 结束）<br/>2032457-2032465"]
```

| 迁移函数 | 触发 UI | 行为 | 证据 |
|---|---|---|---|
| `completeLearnStudy(state)` | study 步「下一词 / 看答案后继续」 | 断言 kind==='study'（否则抛 `'completeLearnStudy: current step is not a study card'`）；`studied` 去重追加；`awaitingTest` **无条件追加**；`studiedSinceTest+1`；→ `advance` | 2032662–2032746（断言 2032740） |
| `markLearnStudyKnown(state)` | study 步「认识」 | 断言 kind==='study'（`'markLearnStudyKnown: current step is not a study card'`）；`studied` 去重追加；`removed` 追加（**不进测验**）；不动 `studiedSinceTest`；→ `advance` | 2032748–2032829（断言 2032822） |
| `unmarkLearnStudyKnown(state, itemId)` | 「认识」的 Undo | 仅当 `current !== null && removed.includes(itemId)`：从 `removed` 移除并压入 `relearn`；否则原样返回 | 2032830–2032874 |
| `completeLearnTest(state, correct)` | test 步判分后 | 断言 kind==='test'（`'completeLearnTest: current step is not a test'`）；正确 → `passed.push()`；错误 → `wrongCount[id]++`，`<3` → `relearn.push(id)`，`>=3` → `removed.push(id)`；→ `advance` | 2032876–2032993（断言 2032987） |
| `learnFlowIntroducedCount(state)` | 进度展示 | `studied.length + (current?.kind==='study' && !studied.includes(current.itemId) ? 1 : 0)` | 2032628–2032660 |
| `randomInt({min,max},rand)` / `sample(arr,k,rand)` | 内部 | `min+floor(rand()*(max-min+1))` / splice 抽不重复 | 2032320–2032334 / 2032335–2032375 |
| `withTestBlock(state, rand)` | 内部 | `block=sample(awaitingTest, randomInt(LEARN_TEST_BLOCK))`；`current={kind:'test',itemId:block[0]}`；`testQueue=block.slice(1)`；`awaitingTest=awaitingTest.filter(x=>!block.includes(x))`；`studiedSinceTest=0`；`studyGap=randomInt(LEARN_STUDY_BEFORE_TEST)` | 2032377–2032425 |

**循环语义**：每学 2–3 张卡（`studyGap` 随机）→ 若 `awaitingTest` 非空弹 1–2 题测验块；测验答对毕业（`passed`）；答错回 `relearn` 重学，最多 3 次，第 3 次错直接 `removed`（不再出现）；新卡耗尽后继续把 `awaitingTest` 考完 → `current=null`。

### 4.4 study 步 / test 步交互 **[确证]**

| 交互 | 实现 | 证据 |
|---|---|---|
| 「看答案 / 下一词」 | `handleLearnStudyDone`（slot? @2030795）：`if (busyRef.current) return;` → `advanceLearn(completeLearnStudy(learnFlow))` | 2030795–2030813 |
| 「认识」 | `handleLearnKnown`(2027548–2027638)：先 `useMarkKnownConfirm()`（首次弹 `MarkKnownConfirmDialog`）→ `markLearnStudyKnown` + `advanceLearn`；toast Undo → `unmarkLearnStudyKnown` | 2027548–2027638 / 1985138 |
| `advanceLearn(nextFlow)`（slot116 @2027115） | `ttsStop(); setSheet(null)`；`current!==null` → 替换 flow / `setTick+1` / `answeredRef=false` / `testResultRef=null` / `questionStartRef=Date.now()`；`current===null` → `await Promise.all(inflight.current)` 后 `if(!finishedRef.current){ trackComplete; setCompleted(true) }` | 2027115–2027213 |
| 作答入口 | `handleAnswer(isCorrect)`（2026188）→ `timeSpent=Date.now()-questionStartRef`（slot86，2025283）→ `if (mode==='learn') return handleLearnAnswer(isCorrect, timeSpent)` | 2026188–2026198 / 2026207–2026208 / case 820 @2026509–2026511 |
| `handleLearnAnswer`（slot115 @2027082） | `if (learnFlow?.current?.kind === 'test') testResultRef.current = {correct, timeSpentMs}`（非 test 步丢弃） | 2027082–2027113 |
| `handleLearnTestDone`（slot128 @2027643） | 见 §4.5 | 2027643–2027746 |
| 挂起（屏蔽此词） | `handleSuspend` → `studyApi.suspendWord(wordId)` + toast(Undo) | 2027287–2027420 |
| 跟读 / 洗脑 / 收藏 / 本组词表 | `useLearnShadowing`(2035852) / `LearnShadowHoldButton`(2036887) / `LearnShadowCard`(2037062) / `brainwash`(2033163–2035900) / `learn.favorite`(697120) / `learn.revisitHint='只读 · 不计入学习'` | 2033163–2037300 |

### 4.5 毕业上报（Learn 唯一写操作）**[确证]**

```
handleLearnTestDone():                                       // 2027643-2027746
  st = learnFlow; step = st.current; res = testResultRef.current
  if (res.correct) {                                         // 2027659-2027660 ★ 只有答对才上报
     meta = session.questionMeta[step.itemId]                // 2027662-2027665
     cardKey = learnCardKey(meta)                            // 2027666-2027668（wordId 或 wordId:senseKey，2023728）
     payload = { wordId: meta.wordId, senseKey: meta.senseKey,
                 isCorrect: (st.wrongCount[step.itemId] ?? 0) === 0,   // 2027682-2027684 ★ 之前错过就记 false
                 timeSpentMs: res.timeSpentMs }            // 2027669-2027686
     setResultMap(prev => ({...prev, [cardKey]: payload}))   // 2027688-2027699
     if (!settledKeys.current.has(cardKey)) {               // 2027700-2027704 去重
        settledKeys.current.add(cardKey)
        p = syncLearnGraduation(cardKey, payload)            // 2027710-2027712
        inflight.current.add(p); p.finally(()=>inflight.current.delete(p))   // 2027713-2027726
     }
  }
  await advanceLearn(completeLearnTest(st, res.correct))     // 2027727-2027733

syncLearnGraduation(cardKey, result):                        // slot114 @2026573-2026996
  sessionId = session?.session?.id; if (!sessionId) return    // 2026611-2026627
  if (!result) { warn('Learn graduation result missing'); markFailed(cardKey); return }   // 2026629-2026673
  try {
    await apiClient.post('/api/study/session', {             // 2026704
      sessionId, globalWordId: result.wordId, isCorrect: result.isCorrect,
      timeSpent: result.timeSpentMs, ...(result.senseKey ? { senseKey: result.senseKey } : {}) })   // 2026680-2026705
    onSynced({sessionId, wordId})                            // 2026712-2026719
    invalidateDailyWordCache()                               // 2026720-2026722 ★ 额度缓存失效
    markSynced(cardKey)                                      // 2026726-2026752
  } catch (e) {
    if (e.status===403 && e.problem?.code==='DAILY_NEW_WORD_LIMIT_REACHED')   // 2026794
       { setQuotaReached(true); toast('learn.quotaReachedToast','warning'); trackComplete; setCompleted(true) }   // 2026959-2026973
    else if (e.status===403 && e.problem?.code==='LEARN_SESSION_EXPIRED')     // 2026816
       { finishedRef.current = true; toast(e.userMessage,'warning'); router.replace('/study') }   // 2026934-2026952
    else if (e.status===403 && e.problem?.code==='SENSE_CARD_UNAVAILABLE')    // 2026838
       { unmarkFailed(cardKey); toast(e.userMessage,'warning') }                // 2026906-2026931
    else { warn('Learn graduation failed', {sessionId,wordId,senseKey,status,error}); markFailed(cardKey) }   // 2026869-2026901
  }
```

> 对比 review 的 POST：review 带 `isNewWord`，learn **不带** `isNewWord`（learn payload 2026680–2026705 vs review 2026395–2026414）。两者都是单题对象，**不是数组**。

### 4.6 Learn 结算 / 完成页 **[确证]**

| prop | 来源 | 证据 |
|---|---|---|
| `learnedCount` | `syncedList.length`（slot72） | 2031328–2031370 |
| `pendingCount` | `failedList.length`（slot74） | 同上 |
| `isRetryingPending` / `onRetryPending` | 失败项重试 | 同上；文案 `study:learn.pending.*`(697124) |
| `quotaBlocked` | `quotaReached`（slot76） | 2026959–2026973 / 2031328–2031370 |
| `onLearnMore` | `restartSession('learn', true)` | 2031341–2031348 |
| `onGoReview` | `restartSession('review')` | 2031350–2031357 |
| `onBackHome` | `router.dismissTo('/(tabs)/(home)')` | 2031358–2031366 |
| 完成条件 | `flow.current===null`（`advanceLearn` else 分支）**且** `await Promise.all(inflight.current)` 落地 | 2027135 / 2027164–2027187 |
| 文案 | `study:learn.complete = {title:'本组完成！', learnedItemCount:'本组学了 {count} 项', todayProgress:'今日已学 {learned} 项', learnMore:'再学一组', goReview:'去复习', learnedStat:'本组学了', todayStat:'今日已学', itemUnit:'项'}` | 697121 / 701898 / 699509 |
| 空态 | `study:learn.empty.title='暂时没有新词可学'` | 697122 |
| 阻断页 | `study-learn-blocked`（`isLearnWordListBlocked`：`WORD_LIST_REQUIRED｜WORD_LIST_PRO_REQUIRED｜ACCESS_DENIED｜isCurrentWordListNotSubscribed`） | 2023640–2023726 / 2031059 |

---

## 5. Review（复习）流程

### 5.1 到期数（due count）两个来源 **[确证]**

```mermaid
flowchart LR
    A["StudyLandingScreen useFocusEffect"] --> B{"有 wordListId?"}
    B -->|"否"| C["withCurrentWordList(currentWordListPath('/api/study/due-count'))<br/>GET /api/study/due-count?currentWordListId=.."]
    C --> C2["取 response.count → setState(slot3)"]
    B -->|"是"| D["fetchWordListDetail(wordListId)"]
    D --> D2["取 data.dueReviewCount → setState(slot6)"]
    C2 --> UI["复习卡：label landing.review.title<br/>value=count 或 '—'<br/>caption=landing.review.none(count==0)<br/>/dashboard:today.valueUnavailable(count 未知)"]
    D2 --> UI
```

| 内容 | 证据 |
|---|---|
| `/api/study/due-count` 路径字面量 | 2022908 |
| 响应字段 = **`count`** | 2022924 |
| 失败日志 `'Due count load failed'` | 2022955 附近 catch |
| `fetchWordListDetail` → `dueReviewCount` | 2023026（失败日志 `'Word list detail load failed'`） |
| 展示分支（`landing.review.none` / `valueUnavailable`） | 2023115–2023140 |
| 复习块 testID `study-review-block` / CTA `study-landing-review` | 2023253 / 2023283 |
| 不属于词汇复习的 `dueCount`（字母/发音训练 progressStats） | 2074155、2092234、2093782 |

### 5.2 到期判断 & 提前复习 **[确证]**

- **到期与否完全由服务端决定**：客户端能拿到的「到期」信号只有三个数字/布尔：
  1. `GET /api/study/due-count → count`（落地页，2022924）
  2. `wordListDetail.dueReviewCount`（词书详情，2023026）
  3. `meta.hasDueReview`（session v3 响应；全文件**唯一**一处消费在 drill 续片判断，2028017）
- 进入 `/study/session?mode=review` 后，**若服务端返回空 `questions`** → 渲染空态 `study-review-empty-state`（2029674）：
  - 标题 `review.emptyTitle`（'暂时没有到期的词'，i18n 701907）或 `wordbook.noLearnedInCurrent`（当前词书无已学词，`current_list_no_learned` 分支 2029640–2029720）
  - 主按钮 `study-review-go-learn` → `restartSession('learn')`（2029709–2029715）；词书无已学词时换成 `WordbookSwitcher`（`study-review-empty-switch-wordbook`，2029742）
- **没有「提前复习 N 个词」入口**：i18n 里有 `study:earlyReview = {title:'太棒了！暂无到期复习', nextReviewTime:'最近复习时间：{time}', startEarlyReview:'提前复习 {count} 个词', timeNow/timeLater/timeMinutes/timeHours/timeDays}`（701877，繁体 697100，英文 699488），但 `earlyReview` 在全文件只出现 3 次，**全是 i18n 表定义**（697101 / 699489 / 701878），代码 0 引用 → **死文案**。
- 客户端**不计算** `nextReview`：全文件 4 处命中（1983114、1983392、2106604、2106871）都是读服务端响应属性后紧跟 `=== null` 判空，只用来选文案（`learnedWords.unsuspendDoneReview` / `unsuspendDoneNew`，i18n 701446）。

### 5.3 复习作答与上报（四道闸门）**[确证]**

```
handleAnswer(isCorrect):
  timeSpent = Date.now() - questionStartRef.current           // 2026190-2026197
  answeredRef.current = true; setAnswered(true)               // 2026198-2026206
  if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); return }   // 2026207 / 2026509
  // ↓ review / focus / daily
  if (drillQueue && isDrillRetry(drillQueue, qId)) { /* 不计分 */ }            // 2026215-2026253
  else { score.answered++; if (isCorrect) score.correct++ }                    // 2026240-2026253
  if (!isCorrect && currentQuestionExists) {                                   // 2026255-2026258
     if (drillQueue) drillQueueRef.current = drillAnswerWrong(drillQueueRef.current, qId)   // 2026279-2026287
     else setWrongList(prev => [...prev, currentQuestion])                     // 2026259-2026278
  }
  // ——— 闸门 ———
  if (!currentQuestion) return                                // 2026288-2026290
  if (retryRound !== 0) return                                // 2026291-2026294 ★ 本地重练轮不上报
  if (isDrillRetry(drillQueue, qId)) return                   // 2026295-2026296 ★ drill 重试题不上报
  meta = session?.questionMeta?.[qId]
  if (!meta) { warn('questionMeta not found for progress sync', {questionId, currentIndex}); return }   // 2026298-2026327
  // ——— 埋点 ———
  trackStudyAnswerSubmitted({ sessionId, wordId, questionType, isCorrect, isNewWord,
                              responseTimeMs: timeSpent, mode, appearanceCount, isRetryRound: retryRound > 0 })   // 2026328-2026360
  // ——— 唯一写回 ———
  if (isCorrect) setStreakLike(slot41, n => n + slot67)       // 2026361-2026374（本地「连续答对/奖励」计数）
  apiClient.post('/api/study/session', {                      // 2026380-2026416（路径字面量 2026416）
      sessionId: session.session.id, globalWordId: meta.wordId,
      isCorrect, timeSpent, isNewWord: meta.isNewWord,
      ...(meta.senseKey ? { senseKey: meta.senseKey } : {}) })   // 2026395-2026414
    .catch(e => {
        if (e instanceof ApiError && e.status===403 && e.problem?.code==='SENSE_CARD_UNAVAILABLE') { toast(e.userMessage,'warning'); return }   // 2026428-2026442（case 192）
        warn('Per-question progress sync failed', {sessionId, wordId, error})   // 2026465-2026488
    })
    // 由 slot64(Set) 托管在飞 Promise，供 continueDrill / 结算前 await
```

### 5.4 推进：`handleNext`（2027879，slot130）**[确证]**

```
handleNext():
  next = index + 1
  if (next < questions.length) {                    // 2027882-2027894（双否定跳 97）
     setIndex(i => i + 1); answeredRef.current = false; setAnswered(false)   // case 97 @2027907-2027925
  } else {                                          // 组末
     if (drillQueueRef.current) continueDrill(index)                        // 2027896-2027900 → case 80
     else {
        wrongQs = filterWrongList(wrongList, questionMeta)   // slot122 @2027256-2027284：保留 meta[q.id]?.wordId 存在且不在 slot118(Set) 里的题
        setWrongList(wrongQs)
        handleRoundEnd(wrongQs)                              // slot129 @2027774-2027827
     }
  }
```

**`handleRoundEnd`（本地重练轮，slot129）**

```
handleRoundEnd(wrongQs):
  if (wrongQs.length === 0) { trackSessionCompleted(); setCompleted(true); return }   // 2027778-2027782 / case 52
  if (retryRound === 0) { setLocalRetryPrompt(true); return }                         // case 14 → 152（slot51=true）
  if (retryRound < 3) {                                     // case 37（slot46 = 3，2024910）
     setQuestions(wrongQs); setIndex(0); answeredRef.current=false; setAnswered(false)
     setRetryRound(r => r + 1); setWrongList([])            // case 78 @2027795-2027811
  } else { trackSessionCompleted(); setCompleted(true) }     // case 52
```

| 回调 | 行为 | 证据 |
|---|---|---|
| `重练错题`（确认开新一轮） | `setLocalRetryPrompt(false); setQuestions(slot42=wrongList); setIndex(0); answeredRef=false; setAnswered(false); setRetryRound(r+1); setWrongList([])` | 2027829–2027863 |
| `结束学习` | `setLocalRetryPrompt(false); trackSessionCompleted(); setCompleted(true)` | 2027865–2027877 |
| `重练错题`（服务端版） | `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce: String(Date.now())})` → 强制 remount 重新 `GET session/v3` | 2031204–2031262 |
| 文案 | `roundComplete = {title:'第一轮完成！', correct:'正确', wrong:'错误', wrongCount:'有 {count} 道题答错了，是否重新练习？', allCorrect:'全部答对，继续保持！', endStudy:'结束学习', retryWrong:'重练错题'}` | 701875 |

### 5.5 刷题模式（drill，Pro）**[确证]**

纯函数模块（1462405–1462561）导出 `REVIEW_SIZE_OPTIONS=['10','15','20']`、`DEFAULT_REVIEW_SIZE='10'`、`REVIEW_MODE_OPTIONS=['normal','drill']`、`DEFAULT_REVIEW_MODE='normal'`、`LEARN_ORDER_OPTIONS=['sequential','shuffle']`、`DRILL_MAX_RETRIES=3`。

```js
createDrillQueue()  → { carry: [], retries: new Map(), exhausted: false }        // 1462414-1462429
isDrillRetry(q, id) → q.retries.has(id)                                          // 1462431-1462437
drillAnswerWrong(q, id) {                                                        // 1462440-1462488
  n = q.retries.get(id) ?? 0
  if (n >= 3) return q                      // 已达上限，不再入队
  return { ...q, retries: new Map(q.retries).set(id, n+1), carry: [...q.carry, id] }
}
drillNextChunk(q, nextIds) {                                                     // 1462489-1462541
  if (nextIds?.length) return { state:{...q, carry:[]}, append:[...nextIds, ...q.carry] }   // 新片在前，错题穿插在后
  return { state:{...q, carry:[], exhausted:true}, append:[...q.carry] }          // 没新题 → 置 exhausted
}
```

`continueDrill(nextIndex, isRetrying?)`（slot131 @2027934–2028250）：

```
if (slot62.current === nextIndex) return                  // 2028040-2028050 幂等
slot62.current = nextIndex; setDrillStatus(isRetrying ? 'retrying' : 'idle')   // slot63
q = drillQueueRef.current
if (!q.exhausted && uiStore.reviewMode === 'drill') {      // 2028052-2028060 / case 179
   await Promise.all(slot64.current)                       // 2028066-2028078 等所有在飞上报落地
   data = await fetchSession()                             // 2028080（同参数再拉一片）
   if (data?.meta?.hasDueReview && data.questions.length > 0) next = data    // case 235-289（2028017 hasDueReview）
}
{ state, append } = drillNextChunk(q, next?.questions)      // 2028101-2028116
drillQueueRef.current = state
newQs = filterWrongList(append, {...session.questionMeta, ...next.questionMeta})   // 2028134-2028137
if (newQs.length !== 0) {                                   // 2028138-2028140
   setSession(prev => ({...prev, questionMeta:{...prev.questionMeta, ...next.questionMeta},
                        audioIndex:{...}, vocabulary:[...prev.vocabulary, ...next.vocabulary], session: next.session}))   // 2028145-2028190
   setQuestions(prev => [...prev, ...newQs]); setIndex(i => i + 1)   // 2028191-2028212
   answeredRef.current = false; setAnswered(false)
} else { trackSessionCompleted(); setCompleted(true) }      // case 731 @2028218-2028224
```

### 5.6 跳过 / 退出 / 继续 **[确证]**

| 交互 | 实现 | 证据 |
|---|---|---|
| 跳过（`session.skipQuestion` '这题先跳过'） | 处理器 slot132：去重键 `` `${retryRound}:${index}:${questionId}` `` → `trackStudyQuestionSkipped({questionType, skipSource, sessionId, isNewWord, mode})` → `Keyboard.dismiss()` → 无 drill 队时 `setWrongList([...wrongList, currentQuestion])` → 与 handleNext 同分支（`retryRound+1 < questions.length ? 计数 : 走轮次决策`） | 2028280–2028418 |
| 退出弹窗 | `study:exitModal = {title:'确认退出？', description:'退出后将结束本次学习并显示结算', progressSaved:'当前学习进度将被保存为本次成绩', continue:'继续学习', exit:'退出并结算'}` | 701869 |
| 会话文案 | `study:session = {exitTitle:'退出复习', exitConfirm:'已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。', exit:'退出', dailyReview:'每日复习', backToHome:'返回首页', loadingQuestions:'加载题目中...', skipQuestion:'这题先跳过', answeredCount:'已答 {count} 题'}` | 701881 |
| 顶部进度 | `t('session.answeredCount',{count})`（仅非 learn） | 2028924 |
| 亮度常亮 | `useFocusDisplaySession`（与调度无关） | 2023874 起 |

---

## 6. 判分规则 **[确证]**

| 项 | 规则 | 证据 |
|---|---|---|
| 判分位置 | 题型组件内本地判分，回调 `onAnswer(isCorrect:boolean)` → `handleAnswer` | 2026188；题型注册表 `registerQuestionScreen`(1847675) / `useSessionQuestionScreen`(1847763) |
| 精确匹配函数 | `gradeAnswer(a0,a1) = a0.answerId === a1`（仅用于字母填空 `BasicsDrillScreen`，与词汇会话无关） | 2050151；唯一调用点 2047726 |
| learn 判分 | 测验步的 `isCorrect` 就是 `handleAnswer(isCorrect)` 传入值；但**上报给服务端的 `isCorrect` = 「本题此前一次都没错过」**：`(wrongCount[itemId] ?? 0) === 0` | 2027669–2027686 |
| review 判分 | 上报 `isCorrect` = 本次作答结果（first attempt 才上报，见 §5.3 闸门） | 2026295–2026296 / 2026398 |
| 计时 | `timeSpent = Date.now() - questionStartRef.current`；`questionStartRef` 在 `advanceLearn`（learn）与进入下一题时重置 | 2026193–2026198 / 2027157–2027162 |
| 本地计分 | `slot61 = useRef({answered:0, correct:0})`（仅 review/focus/daily，drill 重试不计） | 2024994 / 2026240–2026253 |
| 本地 xp | `xpEarned = Math.round((Date.now() - startTs)/1000)`（本地秒数，非服务端） | 2031139–2031150（case 11281）、2031200 |
| 题型枚举 | `audioToChinese` 听音辨意 · `thaiToChinese` 看词选义 · `chineseToThai` 看义选词 · `chineseToWrite` 书写/拼写 · `oralPractice` 口语 · `syllableAssembly` 音节拼装 | i18n `study:questionTypes.*`；2031446–2032241 区 |

---

## 7. 结算 **[确证]**

| 场景 | 触发 | 组件 / testID | 证据 |
|---|---|---|---|
| Learn 完成 | `advanceLearn` else 分支（flow 耗尽 & inflight 落地）或额度/会话过期分支 | `LearnCompleteView` | 2027177–2027187 / 2031328–2031370 |
| Review 普通模式组末 | `handleRoundEnd`（wrongQs 空 或 retryRound≥3）→ `setCompleted(true)` | `session-round-complete` | 2027778–2027782 / 2031168 |
| Review（非轮次路径） | 同上但 `isRoundMode=false` | `session-complete` | 2031165 |
| 结算组件 props | `{title, correctCount, totalCount, xpEarned, onContinue, continueLabel, onRetry, retryLabel}` | `StudySessionResult` | 2031190–2031310 |
| continueLabel | round 模式 `roundComplete.endStudy`；否则 `session.backToHome` | 2031218 / 2031245 |
| retryLabel | round 模式 `roundComplete.retryWrong`；否则 `complete.tryAgain` | 2031298 / 2031305 |
| 结算标题 | `roundComplete.title`('第一轮完成！') / `complete.title`('太棒了！') + `complete.subtitle`('本次学习已完成') | 701875 / 701877 区 |

---

## 8. 每日配额与付费条件 **[确证]**

| 项 | 内容 | 证据 |
|---|---|---|
| 读取 | `useDailyWordUsage`（module 2436）：`apiClient.get('/api/study/daily-usage')`（949655）；错误只 warn `'Failed to load daily word usage'` | 949619–949692 |
| 响应归一化 | `{used: data.used ?? 0, limit: data.limit ?? 30, remaining: data.remaining ?? 30, canStudy: data.canStudy ?? true, isPro: data.isPro ?? false, learnedToday: data.learnedToday ?? 0}` | 950060–950130 |
| 缓存失效 | 每次 learn 毕业上报成功 → `invalidateDailyWordCache()`（949635 导出） | 2026720–2026722 |
| 配额耗尽信号 | `403 + problem.code === 'DAILY_NEW_WORD_LIMIT_REACHED'` → `setQuotaReached(true)` + toast `learn.quotaReachedToast`('今日新词额度已用完，本组到此结束') + 立刻结算 | 2026794 / 2026959–2026973 |
| 展示 | `LearnQuotaLines({usage, notice})` → `testID="dashboard-stat-new-words"`；文案 `dailyUsage.compact='今日 {used}/{limit}'` | 1405325–1405382 / 697112 |
| 付费门禁 A：刷题模式 | `useReviewSessionSettings` 用 `useSubscription().requirePro`；非 Pro 选 drill → `switchDrillToNormal()`（toast `settings.reviewMode.proExpired`） | 1800865–1800913 / 2024114–2024136 |
| 付费门禁 B：词书 | `isLearnWordListBlocked`：`WORD_LIST_REQUIRED｜WORD_LIST_PRO_REQUIRED｜ACCESS_DENIED｜isCurrentWordListNotSubscribed` → `study-learn-blocked` | 2023640–2023726 |
| 付费门禁 C：learn 专属付费墙 | `suppressPaymentRequired = mode==='learn' \|\| (mode==='review' && !!questionType)`；learn 捕获 `requiresPro` → `'study_learn_pro'` | 2024217–2024233 / 2024573–2024590 |
| 空态原因 | `meta.learnEmptyReason`：`no_subscription` / `scope_uwe_only` / `books_exhausted`（+`question_type_unavailable`） | 2029447–2029559 |
| 专项练习 | `errors.proRequired = '专项练习是 Pro 专属功能'` | 701877 区 |

---

## 9. 挂起 / 已掌握（suspend）**[确证]**

| 函数 | 请求 | 证据 |
|---|---|---|
| `suspendedWordUrl(id)` | `'/api/study/suspended-words/' + encodeURIComponent(id)` | 1985113–1985124 |
| `suspendWord(wordId)` | `PUT /api/study/suspended-words/{id}` | 1984944–1984954 |
| `unsuspendWord(wordId,{undo})` | `DELETE /api/study/suspended-words/{id}[?undo=1]` | 1984956–1984986 |
| `suspendWords(ids)` | `POST /api/study/suspended-words {action:'suspend', globalWordIds}` | 1984988–1985000 |
| `undoSuspendWords(ids)` | `POST /api/study/suspended-words {action:'undo', globalWordIds}` | 1985002–1985014 |
| `isWordNotSuspended(err)` | `status===404 && problem.code==='WORD_NOT_SUSPENDED'` | 1985016–1985044 |
| `reportSuspendFailure(...)` | warn + toast `e.userMessage` 或 `study:suspend.failed` | 1985046–1985099 |
| 会话内「标为已掌握」 | `handleSuspend` → `suspendWord` → toast `suspend.done` + Undo（`UNDO_TOAST_DURATION_MS`） | 2027287–2027420 / 2027536 |
| 掌握定义 | `isMastered(word) = suspendedAt != null \|\| mastery >= 80` | 1984883–1984898 |
| 撤销后文案分流 | `nextReview !== null` → `learnedWords.unsuspendDoneReview`('已取消，会重新进入复习')；否则 `unsuspendDoneNew`('已取消，这个词回到新词') | 1983415–1983418 / 2106871 |

---

## 10. 掌握度 / 熟练度 / 到期 / 复习模式（能力边界）**[确证]**

| 客户端有什么 | 值/行为 | 证据 |
|---|---|---|
| `masteryLevelOf({mastery, skipTraining})` | `skipTraining→'none'`；`>=80→'high'`；`>=50→'mid'`；`>=20→'low'`；否则 `'none'` | 2077208–2077241 |
| `isDueReview` | `isDue && !skipTraining && mastery < 100` | 2077244–2077263 |
| `MasteryGrid` / `masteryCellColors` | 按上面分档上色 + 到期小红点（字母/发音训练 UI） | 2076253 / 2077151 / 2076601 |
| 词汇「已掌握」 | 仅 `suspendedAt != null \|\| mastery>=80`（服务端下发的派生值）+ 手工标掌握；**客户端不判掌握** | 1984883 / 1982097 |
| 「有序/乱序 / 每组题数 / 刷题 / 书写题」 | 全部是**请求参数**，客户端不本地排序/抽样 | 2024137–2024179 |
| 不存在 | 任何 SRS 参数（`easeFactor/interval*/repetitions/srsStage/boxLevel/nextReviewAt/fsrs/sm2`）、任何本地通知提醒复习（`expo-notifications` 0 命中） | R2 复核；本轮抽样一致 |
| i18n 里的「熟练度到 60 解锁义项」 | 宣传/说明文案，实现由服务端返回 `senseKey` 或 403 `SENSE_CARD_UNAVAILABLE` 表达 | 2026838 区；**[待验证]** |

**uiStore 复习/学习设置（zustand + persist，AsyncStorage key `ui-store`，version 2）**

| 键 | 默认 | 落盘 | 生效方式 | 证据 |
|---|---|---|---|---|
| `reviewWriting` | `true` | ✔ | `&reviewWriting=0` | 1461892–1461905 / 2024144–2024152 |
| `reviewSize` | `'10'`（`REVIEW_SIZE_OPTIONS=['10','15','20']`） | ✔ | `&reviewSize=…`（仅 mode==='review'） | 1462542 / 2024161 |
| `reviewMode` | `'normal'`（`['normal','drill']`） | ✔ | `&reviewMode=…`；同时决定 `isDrill` 与 `createDrillQueue` | 1462549 / 2024163 / 2024470–2024483 |
| `learnOrder` | `'sequential'`（`['sequential','shuffle']`） | ✔ | `&learnOrder=…`（仅 mode==='learn'） | 1462393 / 2024174 |
| 修改器 | `toggleReviewWriting`(1462109) `setReviewSize`(1462124) `setReviewMode`(1462134) `setLearnOrder`(1462143) | | | |
| 校验器 | `isReviewSizeOption`(1462357) `isReviewModeOption`(1462365) | | | |
| 生效时机 | 文案明写「修改从下一组题开始生效」 | | | 701834 / 701836 / 701838 |

---

## 11. 字段模型（session v3 响应 + 写回体）

**`GET /api/study/session/v3` 响应（客户端只读以下字段）**

| 字段 | 类型 | 用途 | 证据 |
|---|---|---|---|
| `session.id` | string | 上报/埋点的 sessionId | 2024435 / 2026341 / 2030193 |
| `session.newWordsCount` / `reviewWordsCount` | number | 加载态统计（缺省 0） | 2029151–2029170 |
| `questions[]` | `{id, type}` | 逐题渲染；learn 的 `items` = `questions.map(q=>q.id)` | 2024387 / 2024492–2024505 |
| `questionMeta[qid]` | `{wordId, senseKey?, isNewWord, appearanceCount, learnKind?, type?}` | 上报体、learn 过滤、drill 重试判定 | 2024393 / 2026343–2026360 / 2030221 |
| `wordEntries[wordId]` | `{id?, thai, ipa?, senses[]?, audioUrl?}` | 学卡渲染（`thai`/`audioUrl` 直读） | 2024402 / 2025517 / 2025522 / 2033163+ |
| `vocabulary` | object/array | 词书域信息（`vocabulary.name` 被读）；drill 续片时**数组拼接** | 2025691 / 2028173–2028183 |
| `audioIndex` | number/object | 取音频索引；drill 续片时对象合并 | 2025705 / 2028163–2028172 |
| `meta.hasDueReview` | boolean | 仅 drill 续片判断还有没有下一片（全文件唯一 1 处） | 2028017 |
| `meta.learnEmptyReason` | string | learn 空态原因 | 2029447–2029559 |
| `message` | string | 可选提示文案 | 2029400 区 |

**`POST /api/study/session` 写回体（两处调用点，字段略异）**

| 调用点 | body | 证据 |
|---|---|---|
| Learn 毕业（`syncLearnGraduation`） | `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}` | 2026680–2026705 |
| Review / focus / daily（`handleAnswer`） | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | 2026395–2026414 |
| 响应 | 客户端 **不消费**（只 `await` 成功/失败；失败只 warn 或特判 403） | 2026417–2026490 / 2026710–2026719 |

---

## 12. 客户端 / 服务端边界一览（结论表）

| 能力 | 归属 | 依据 |
|---|---|---|
| 今天学哪些词、几个、顺序（`learnOrder`） | 服务端实现，客户端仅透传参数 | 2024174 / 2024492 |
| 新词义项与解锁（`senseKey`） | 服务端实现，客户端仅消费 `senseKey` / 403 `SENSE_CARD_UNAVAILABLE` | 2026402–2026410 / 2026838 |
| 题型分配（`question.type`） | 服务端实现，客户端按 type 渲染 | 2026346–2026348 / 2029852–2029858 |
| Learn 组内「学-测-重学」节奏 | **客户端**（module 8857 纯函数） | 2032580–2033000 |
| 记住一个词（Learn 毕业）= 一次 POST | **客户端**触发，服务端落库（落库逻辑未见） | 2026704 |
| Review 到期队列 / 间隔 / `nextReview` | 服务端实现，客户端仅消费 `count` / `dueReviewCount` / `hasDueReview` / `nextReview(null 判定)` | 2022924 / 2023026 / 2028017 / 1983114 |
| 掌握度 `mastery` 与 `isMastered` | 服务端派生值；客户端只做阈值展示（80/50/20、100） | 1984883 / 2077208 / 2077244 |
| 每日新词配额 | 服务端权威（`daily-usage` + 403 码） | 949655 / 2026794 |
| 复习错题是否保留（「重练错题」服务端版） | 推测服务端实现；客户端仅重发同一 GET + `retryNonce` | 2031204–2031262 **[待验证]** |
| drill 错题穿插 / 重试上限 3 | **客户端**（`drillAnswerWrong` / `drillNextChunk`） | 1462440–1462541 |
| 本地重练轮（重练答错题，最多 3 轮，不上报） | **客户端**（`retryRound` + `handleRoundEnd`） | 2027774–2027863 / 2026288–2026296 |
| 结算分数 / xp | **客户端**本地计算 | 2031139–2031150 |
| 挂起（标掌握）/ 撤销 | 客户端调 API，服务端决定后续是否再出题 | 1984944–1985124 / 2027287–2027420 |

---

## 13. 已知未解 / 待抓包

1. **服务端 SRS 算法**：无任何客户端线索；`nextReview` 只在 `unsuspendWord` 响应出现 4 次。需抓 `GET /api/study/session/v3?mode=review` 完整响应。
2. `POST /api/study/session` **响应体结构**未知（客户端不读）。
3. `_closure2_slot15({sessionId, wordId})`（2026712–2026719）与 `_closure2_slot11`（2026544）是匿名回调，推测是「本地今日已学乐观更新 / 会话失效重取」，未确证。
4. `syncLearnGraduation` 里 `markSynced / markFailed / unmarkFailed`（slot72/slot74 相关）的列表结构（syncedList/failedList 用 cardKey 还是 wordId）只按 `learnCardKey` 推断，未逐字段核对。
5. `_closure2_slot118`（Set）过滤 `wrongList` 的语义（是「已毕业词」「已挂起词」还是「已计入的词」）未展开 → **[推测]** 与「同词不重复出题」有关。
6. `_closure2_slot41 / slot67`（`setStreakLike(n => n + slot67)`，2026361–2026374）的自增语义（连对奖励/立即量）未确认。
7. `questionMeta.learnKind` 值域未在 JS 中枚举（2030221 唯一读取点）。
8. `learnOrder=sequential|shuffle` 的服务端语义、`daily`（无 mode）与 `review` 的差异 → 待抓包。
9. `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 的服务端触发条件未知。
10. learnFlow **无持久化**（未见 AsyncStorage 落盘）→ 推测 Learn 会话不可跨进程恢复。
11. `xpEarned` 是否与服务端一致未知；`trackStudyAnswerSubmitted` 的采样率机制未验证（R2 记录 792187 含 `sample_rate`）。
