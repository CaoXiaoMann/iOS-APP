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
| Learn 组内节奏 | **客户端纯函数状态机**（module 8857）：学 2–3 张卡 → 弹 1–2 题测验 → 错则重学、错满 3 次放弃 | 2032580 / 2032426–2032535 / 2032662–2032994；常量 `disasm.hasan` Function #73523 |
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
| L1 | `URLSearchParams`（slot26）依次 `set`：`questionType?`（仅 focus）、`wordListId?`、`mode`、`locale`（界面语言）→ 前置 `'/api/study/session/v3?'` | 2024006–2040 |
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
    AT -->|"是"| WB1["withTestBlock(state)<br/>2032466-2032470 / 2032377-2025"]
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
