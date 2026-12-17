# StudyThai.ai iOS 1.0.16 —「复习（Review）」逻辑证据链 SPEC（第 2 轮 B2 路）

> 证据来源：`decomp/A/decompiled.js`（hermes-dec 0.1.8 反编译输出，2,123,259 行 / 80 MB，Hermes bytecode v96）。
> 所有行号 = `decompiled.js` 的 1-based 行号；函数号 `_funNNNNN` = 该函数内 switch 分派标签（可在 `disasm.hasm` 用同名标签定位）。
> 标注约定：**【实证】**＝有直接行号+代码；**【推断】**＝由代码结构推出但未见显式实现；**【待验证】**＝需抓包/服务端确认。
> 复现脚本：`R2_review/fnrange.py`（函数名→行号范围）、`R2_review/fname_lines.json`（50,356 条 `// Original name:` → 行号索引）。

---

## 0. 一句话结论

- 复习是**纯服务端权威（server-authoritative SRS）**：客户端只做 **取队列（`GET /api/study/session/v3?mode=review`）→ 本地判分 → 逐题 fire-and-forget 上报（`POST /api/study/session`）→ 展示**。
- 客户端**没有任何 SM-2 / FSRS / 间隔计算 / 下次复习时间推算代码**（见 §5 反证）。
- `nextReview` 这个字段在客户端只出现 4 次，全部是「从服务端响应里读出来」的字段（`unsuspendWord` 的返回值），没有一处由客户端计算。
- 客户端唯一的「算法级」实现是**刷题模式（drill）的错题队列**：`createDrillQueue / drillAnswerWrong / drillNextChunk`（纯函数，`DRILL_MAX_RETRIES = 3`）。
- i18n 里 `study:earlyReview.*`（含 `startEarlyReview` / `nextReviewTime` / `timeMinutes|timeHours|timeDays|timeNow|timeLater`）**在代码中 0 引用 = 死文案**；本版本「暂无到期复习」页只提供「去学新词 / 换词书」，**没有提前复习入口**。

---

## 1. 入口：用户怎么进到复习

| 入口 | 行为 | 证据 |
|---|---|---|
| 背单词落地页（`StudyLandingScreen`）的复习卡 | `goSession('review')` → `router.push('/study/session', {mode:'review', wordListId?})` | `2022752` 函数头；`goSession` 定义 `2023082`；复习块 `2023253`（`{'tonal':'review','testID':'study-review-block'}`）；CTA `2023283`（`testID:'study-landing-review'`）→ 文案 `landing.review.cta` `2023292` → `goSession('review')` `2023294`–`2023300` |
| 仪表盘（`dashboard`）今日复习卡 | `router.push('/study/session?mode=review')` | `1407137`（`{'tonal':'review','testID':'dashboard-review-block'}`）、`1407221`（`r0 = '/study/session?mode=review'`） |
| 学习完成后「去复习」 | `onGoReview` → `restartSession('review', true)` | `2031350`（`onGoReview`）、`2024041`（`restartSession` 定义） |
| 复习 session 内「重练错题 / 再来一组」 | `router.replace('/study/session', {…, retryNonce: String(Date.now())})` | `2031207`–`2031262`（`_fun73484` 构造 params；`pathname:'/study/session'`、`questionType`、`wordListId`、`mode`、`retryNonce=String(Date.now())`、`router.replace`） |

路由与页面组件链 **【实证】**：

- `StudySessionScreen`（`2031375`）：读 `useLocalSearchParams()` → `{questionType, retryNonce, wordListId, mode}`（`2031381`–`2031384`），调 `resolveStudySessionKind({mode, questionType})`（`2031387`–`2031391`）得 `sessionKind`，渲染 `StudySessionScreenInner`，并给了一个 **以 `questionType|wordListId|mode|retryNonce` 拼成的 `key`**（`2031427`–`2031432` 拼接，`2031436` 作为 `children` 的 key）→ **`retryNonce` 的变化 = 强制 remount 重新拉 session**。
- `resolveStudySessionKind`（`2032241`–`2032283`）：
  ```
  questionType 有值            → 'focus'        (专项练习)
  mode === 'learn'             → 'learn'
  mode === 'review'            → 'review'
  mode === undefined           → 'daily'        ← 默认（不带 mode 进 /study/session）
  else → throw Error('未知的背单词会话 mode: ' + mode)   // 2032261-2032272
  ```
  > 「daily」（每日复习）分支在 `applyLoaded`/`settingsQuery` 里 **不会** 走 `mode==='review'` 的专属逻辑（见 §3、§6 注意点）。
- `studySessionTone`（`2032286`）：`focus→'focus'`、`learn→'learn'`、其余→`'review'`；用于 `SessionToneProvider` 主题色。

---

## 2. 到期数（due count）来源

两套来源，二选一 **【实证】**（`StudyLandingScreen`，`2022752`–`2023483`）：

1. **无 `wordListId` 时**：`useFocusEffect` 内
   `withCurrentWordList(currentWordListPath('/api/study/due-count', undefined, id))` → `GET /api/study/due-count` → **取 `response.count`** 存入 state（`_closure2_slot3`）。
   证据：`2022856`–`2022949`，其中 **`2022908: r3 = '/api/study/due-count'`**、**`2022924: r1 = r0.count`** → 写入 state `_closure2_slot3`；失败日志 `'Due count load failed'`（`2022928` 之后 catch 分支）。
2. **有 `wordListId` 时**：`fetchWordListDetail(wordListId)` → **取 `data.dueReviewCount`**。
   证据：`2022960`–`2023053`；**`2023026: r1 = r1.dueReviewCount`** → 写入 state `_closure2_slot6`；失败日志 `'Word list detail load failed'`（`2023062` 处 warn）。

UI 消费（同一函数）：
- `dashboard:today.review.dueCaption`（`{count}` 插值）或 `landing.review.none`（**`2023118`**，count==0）、`dashboard:today.valueUnavailable`（**`2023136`**，count 未知）→ `2023115`–`2023140`；
- 复习块：`label='landing.review.title'`、`value=count|'—'`、`caption`、`summaryLabel`、CTA `landing.review.cta`（`2023253`–`2023320`）。
- i18n 文案（zh）：`dashboard.today.review = {'dueCaption_one/other': '个词到期待复习', 'empty':'今天没有要复习的', 'cta':'去复习'}`（`701971`）。

另外两处 `dueCount` **不是** 词汇复习（勿混淆）：
- `2074155`：`useIpaTraining(...).progressStats.dueCount` → 字母/发音训练（initials/vowels/finals），不是词。
- `2092234` / `2093782`：词书/词表统计里的 `dueCount`（列表展示）。

---

## 3. session 请求怎么构造（复习核心）

`StudySessionScreenInner`（**`2023751`–`2031372`，7,622 行**）内，闭包 `_closure2_slot*` 结构：

### 3.1 基础查询串 **【实证】**
`2023998`–`2024043`：
```js
const sp = new URLSearchParams();           // _closure2_slot26
if (questionType) sp.set('questionType', questionType);   // 2024014-2024020
if (wordListId)   sp.set('wordListId', wordListId);       // 2024022-2024026
if (mode)         sp.set('mode', mode);                   // 2024028-2024032  ('learn' | 'review')
sp.set('locale', locale);                                  // 2024033-2024036
// 最终 URL: '/api/study/session/v3?' + sp.toString()       // 2024038-2024042
```

### 3.2 设置追加串 `settingsQuery`（`2024137`–`2024178`）**【实证】**
```js
const s = useUiStore.getState();
let q = s.reviewWriting ? '' : '&reviewWriting=0';   // 2024148（r3='&reviewWriting=0'；truthy→case 56 置空）
if (mode === 'review') q += '&reviewSize=' + s.reviewSize + '&reviewMode=' + s.reviewMode;  // 2024161-2024165（'&reviewSize=' / '&reviewMode='）
if (mode === 'learn')  q += '&learnOrder=' + s.learnOrder;                                  // 2024176
```
> 即：**普通/刷题（reviewMode）、每组题数（reviewSize）、是否含书写题（reviewWriting）都是「查询参数」直接下发给服务端**，客户端不做任何题型编排。

### 3.3 实际请求 `fetchSession`（`2024182`–`2024250`）**【实证】**
```js
const params = new URLSearchParams(sp.toString() + settingsQuery());   // 2024194-2024210
const get = (wl) => apiClient.get(
    currentWordListPath('/api/study/session/v3', params, wl),          // 2024211-2024219（路径常量 2024213）
    { suppressPaymentRequired: mode==='learn' || (mode==='review' && !!X) }   // 2024233
);
return wordListId ? get(null) : withCurrentWordList(get);              // 2024242-2024250
```
- `suppressPaymentRequired` 里的 `X` = `_closure2_slot0`（推测为「是否已订阅/词书来源」布尔，**【待验证】**）。
- `currentWordListPath(path, params, wordListId)`（**`934928`–`934959`**）：`URLSearchParams(params)`；若第三参给值则 `set('currentWordListId', wordListId)`（常量 `CURRENT_WORD_LIST_PARAM='currentWordListId'`，**`935219`**）；返回 `path + '?' + qs`。
- `withCurrentWordList(fn)`（**`934964`**；被包装的 `_withCurrentWordList` 在 `934818`–`934906`）：先 `useCurrentWordListStore.getState().ensureLoaded()`，用其返回值（当前词书 id）调 `fn`；若抛 `isCurrentWordListNotSubscribed`（`934787`）则 `reset()` + 重新 `ensureLoaded()` 重试一次。→ **不发 `wordListId` 时，用「当前词书」`currentWordListId` 兜底**。

### 3.4 请求头/签名
`apiClient`（`_closure1_slot8`）统一封装；签名由原生模块 `StudyThaiSignature` + `isStudyThaiApiUrl` 判定（见 B 路报告 §1/§8）。复习链路本身无额外签名逻辑。

### 3.5 响应消费者 `applyLoaded`（`2024377`–`2024610`）**【实证】**
响应对象用到这些字段：`session`（含 `id`）、`questions[]`（每项 `{id, type, …}`）、`questionMeta{questionId → {wordId, senseKey, isNewWord, appearanceCount, …}}`、`wordEntries{wordId → …}`、`vocabulary[]`、`audioIndex{}`、`meta.hasDueReview`。
```js
if (mode === 'learn') { /* 过滤缺少 questionMeta/wordEntry 的题，日志 'Learn items missing questionMeta / wordEntry, skipped' 2024459 */ }
const isDrill = (mode === 'review') && (useUiStore.getState().reviewMode === 'drill');   // 2024464-2024478
setSession(payload);            // _closure2_slot32
setQuestions(payload.questions);// _closure2_slot34
if (mode === 'learn') learnFlow = createLearnFlow(payload.questions.map(q=>q.id));       // 2024516-2024536
drillQueueRef.current = isDrill ? createDrillQueue() : null;   // 2024502-2024523（createDrillQueue 调用 2024512）
```
> **题型（看词选义/拼写/书写…）由服务端在 `questions[].type` 里给出**；客户端只按 `type` 渲染与判分，不自己选型（客户端唯一的「按类型选」是字母训练 `fillKindsFor`，`2049674`，与词无关）。题型枚举见 B 路：`study:questionTypes.{thaiToChinese,audioToChinese,chineseToThai,chineseToWrite,oralPractice,syllableAssembly}`。

---

## 4. 复习一轮的完整流程（状态机）

```
进 /study/session?mode=review
   │
   ├─ StudySessionScreen: 解析 params → sessionKind='review' → key="/study/session" 拼接
   │
   ├─ StudySessionScreenInner:
   │    ① 等 uiStore.persist.hasHydrated()（未 hydrate 时 await onFinishHydration）  2024062-2024080
   │    ② fetchSession() → applyLoaded()  → session / questions / questionMeta / vocabulary / audioIndex
   │         · 空队列 → 渲染 "暂无到期" 空态（§4.4）
   │    ③ 逐题作答 handleAnswer(isCorrect)（§4.2）
   │    ④ 下一题 handleNext() / continueDrill()（§4.3）
   │    ⑤ 组末：普通模式 → 结算面板 roundComplete（重练错题 / 结束）；刷题模式 → 继续下一片
   │    ⑥ 退出：exitModal（'session.exitTitle' 退出复习）→ 结算/返回
   └─
```

### 4.1 加载与等待
- 先等 zustand persist hydrate：`2024062`–`2024080`（`useUiStore.persist.hasHydrated()` / `onFinishHydration`，`Promise` 包装）。
- `loadSession`（`2024845` 附近，`Original name: loadSession`）+ 重试/错误分支：`errors.loadFailed`、`session.loadingQuestions`、`errors.noVocabulary`（`2025806` 附近）。
- 加载态 UI 文案键：`loading.totalQuestions / newWords / reviewWords / startStudy / autoPlayHint`；`loading.startStudy` 是「手动开始」按钮（`2025890` 附近）。**【实证】** 键引用见 `sess_inner` 键表（本报告 §4.6）。

### 4.2 判分与上报 `handleAnswer`（**`2026188`**–，`_fun73385`）**【实证】**
1) 计时：`responseTimeMs = Date.now() - 题目展示时间戳(useRef)`（`2026190`–`2026197`）。
2) 防重复：`_closure2_slot48.current = true`。
3) 本地计分 **只在本组内**：`_closure2_slot61.current` = `{answered, correct}`（ref 声明 `2024994`）；`answered += 1`（`2026241` 起）、正确时 `correct += 1`（`2026249` 起）。
4) **刷题模式错题入队**：错答且 `drillQueueRef.current` 存在时
   - **普通模式（无 drill 队）**：`_closure2_slot43(prev => [...prev, currentQuestion])`（`2026254`–`2026271`）——`slot42/slot43` 是第二个 `useState([])` 数组，**推测**为本轮内错题追加（即「普通模式：每组做完先练错题」的本地实现之一）；语义 **⚠️待验证**
   - 否则（有 drill 队且该题已重试过/不满足向上分支）：`queue.current = drillAnswerWrong(queue.current, qId)`（调用点 **`2026282`**；函数体见 §4.5）
5) **PostHog 埋点** `trackStudyAnswerSubmitted`（`_closure2_slot10` 调用，`2026213`–`2026235` 组装 payload；字段见 `792187`）。
6) **进度上报（唯一写回接口）**：
   ```js
   POST /api/study/session                                         // 2026416
   { sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey? }   // 2026403-2026414
   ```
   仅当 `queueRef===null || sessionRef.current` 且 `questionMeta[qId]` 存在时发送（`2026301`–`2026320`、`2026355`–`2026374`）；**`.catch()` 只做 warn，不阻塞 UI（乐观更新）**（`2026420` 起 `catch` 分支：403 + `SENSE_CARD_UNAVAILABLE` 特殊处理，`2026490` 附近）。
   > 这是「答案 → 服务端 SRS 调度」的唯一通道：**客户端把 isCorrect/timeSpent/senseKey 报上去，服务端算下次到期**。**【实证 + 待验证服务端契约】**
7) 未找到 `questionMeta` 时 warn：`'questionMeta not found for progress sync'`（`2026290`–`2026296`）。

### 4.3 推进：`handleNext`（**`2027879`**，`_fun73443`）
```js
const next = index + 1;
if (next < questions.length) {                 // 2027891-2027892
   if (drillQueueRef.current) continueDrill(index);     // 刷题：走 continueDrill 分支（2027896/2027934）
   else { reveal(next) }                                 // 普通：直接翻到下一题
} else {
   setIndex(i => i + 1); revealed = false;               // 2027990-2028005 → 触发「组完成」视图
}
```
- **普通模式组末**：`index` 越过 `questions.length` → 渲染结算（见 §4.4），文案 `roundComplete.*`。
- **刷题模式组末**：`continueDrill(index)`（§4.5）。

### 4.4 组末结算 / 空态
结算 UI（`2031031`–`2031320`）**【实证】**：
- `testID = isRoundMode ? 'session-round-complete' : 'session-complete'`（`2031168` / `2031165`）
- `<StudySessionResult title correctCount totalCount xpEarned onContinue continueLabel onRetry retryLabel />`（`2031190`–`2031310`）
  - `continueLabel = isRoundMode ? 'roundComplete.endStudy' : 'session.backToHome'`（`2031218` / `2031245`）
  - `retryLabel = isRoundMode ? 'roundComplete.retryWrong' : 'complete.tryAgain'`（`2031298` / `2031305`）
  - `onRetry` = `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce: String(Date.now())})`（`2031204`–`2031259`）
  - `xpEarned`：本地合成后作为 prop 传入（`2031200: r15['xpEarned'] = r22`），数值来源 = `Math.round((Date.now() - startTs)/1000)` 等本地计时（`2031128`–`2031136`），**非服务端值**（`StudySessionResult` 消费见 `2032034`–`2032183`）
- 文案（zh，**`701875`**）：`roundComplete = {'title':'第一轮完成！','correct':'正确','wrong':'错误','wrongCount':'有 {count} 道题答错了，是否重新练习？','allCorrect':'全部答对，继续保持！','endStudy':'结束学习','retryWrong':'重练错题'}`
- 「重练错题」= **重新拉一次 session**（同一 mode/wordListId + 新 `retryNonce` 强制 remount）。客户端**不**把错题 id 传给服务端；错题集由服务端按 `POST /api/study/session` 的 `isCorrect` 记录后自行决定（**【推断 + 待验证】** 抓包确认服务端是否在原 session 内保留错题队列）。

**空态（进入复习但无到期）**（`2029980`–`2030120`）**【实证】**：
- 外层 `testID='study-review-empty-current-list'`（**`2029651`**）、内层 `testID='study-review-empty-state'`（**`2029674`**）
- `icon = 'calendar_today'`（或 `'book'`）；标题：`wordbook.noLearnedInCurrent`（词书里没有已学词）或 **`review.emptyTitle`**（**`2029686`**，`'暂时没有到期的词'`，i18n `701907`）（`2029678`–`2029696`）
- 主按钮：**`testID='study-review-go-learn'`**（**`2029709`**）→ `restartSession('learn')`，文案 `review.goLearn`（`'去学新词'`）；若词书无已学词则换成 `WordbookSwitcher`（`testID='study-review-empty-switch-wordbook'`，**`2029742`**）
- **没有** 「提前复习 N 个词」按钮 → 见 §6 `earlyReview` 死文案。

### 4.5 刷题模式（drill，Pro）——客户端唯一算法 **【实证】**
纯函数模块（`1462405`–`1462561`，同模块导出 `REVIEW_SIZE_OPTIONS=['10','15','20']`、`DEFAULT_REVIEW_SIZE='10'`、`REVIEW_MODE_OPTIONS=['normal','drill']`、`DEFAULT_REVIEW_MODE='normal'`、`LEARN_ORDER_OPTIONS=['sequential','shuffle']`、`DRILL_MAX_RETRIES=3`）：

```js
createDrillQueue() → { carry: [], retries: new Map(), exhausted: false }   // 1462414-1462429
isDrillRetry(q, id) → q.retries.has(id)                                    // 1462431-1462437
drillAnswerWrong(q, id) {                                                  // 1462440-1462463(返回新队) / 1462488 导出
  const n = q.retries.get(id) ?? 0;
  if (n >= DRILL_MAX_RETRIES /*3*/) return q;                              // 不重复入队
  retries = new Map(q.retries).set(id, n + 1);
  return { ...q, retries, carry: [...q.carry, id] };                       // 追加到 carry 队尾
}
drillNextChunk(q, nextIds) {                                              // 1462489-1462541
  if (nextIds && nextIds.length) return { state: {...q, carry: []},  append: [...nextIds, ...q.carry] };  // 新片在前、错题穿插在后
  return { state: {...q, carry: [], exhausted: true}, append: [...q.carry] };  // 没新题 → 冲掉 carry 并置 exhausted
}
```
`continueDrill(nextIndex, isRetrying?)`（`2027934` 生成器 / `2028237` 具名）**【实证】**：
```
if (slot62.current === nextIndex) return;               // 幂等去重（2027986-2027995）
slot62.current = nextIndex; status = isRetrying ? 'retrying' : 'idle'
q = drillQueueRef.current
if (!q.exhausted && uiStore.getState().reviewMode === 'drill') {    // 2027978（exhausted 判断）、2028008-2028020
   await Promise.all(_closure2_slot64.current)        // 等所有在飞的上报 POST 落地（2028062）
   data = await fetchSession()                         // 再拉一片：GET /api/study/session/v3(同参数)（2028065）
   if (data.meta?.hasDueReview && data.questions.length > 0) next = data   // 2028017（hasDueReview）、2028018-2028026
}
{state, append} = drillNextChunk(q, next?.questions)   // 2028102（调用点）
drillQueueRef.current = state
newQs = resolve(append, {...questionMeta, ...next.questionMeta})        // 2028124
if (newQs.length) {
   if (next) setSession(prev => ({...prev, questionMeta:{...}, audioIndex:{...},
                                  vocabulary:[...prev.vocabulary, ...next.vocabulary], session: next.session}))  // 2028160-2028200
   setQuestions(prev => [...prev, ...newQs]); setIndex(i => i + 1); revealed = false
} else { finish(); setExhausted(true) }                 // 无题可续 → 结束（2028240-2028255 附近）
```
> 结论：**刷题模式 = 客户端分片循环拉取同一个 session 接口**，靠 `meta.hasDueReview` 判断还有没有到期词；错题由本地 `carry` 队列穿插在后面重出（重试上限 3 次）。这**不是** SRS 调度，只是「本轮呈现顺序」。

### 4.6 其它与复习相关的点
- **顶部进度**：`countLabel = t('session.answeredCount', {count})`（`2028924`，仅非 learn，`slot23`/`slot59` 判断）→ `'已答 {count} 题'`。
- **跳过**：`t('session.skipQuestion')` `'这题先跳过'`（`2030481`）；埋点 `trackStudyQuestionSkipped`（`792346`）。
- **退出**：`study:session = {'exitTitle':'退出复习','exitConfirm':'已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。','exit':'退出','dailyReview':'每日复习','backToHome':'返回首页','loadingQuestions':'加载题目中...','skipQuestion':'这题先跳过','answeredCount':'已答 {count} 题'}`（i18n **`701881`**）；`study:exitModal = {'title':'确认退出？','description':'退出后将结束本次学习并显示结算','progressSaved':'当前学习进度将被保存为本次成绩','continue':'继续学习','exit':'退出并结算'}`（i18n **`701869`**）。
- **断续/恢复**：`session.loadingQuestions`（`2030903`/`2030982` 骨架屏）、`errors.noVocabulary`（`2029807`）、`errors.loadFailed`。
- **暂停/悬浮窗**：`useFocusDisplaySession`（`2023874` 起）只控制屏幕亮度/常亮，与调度无关。
- **标为已掌握 / 取消（suspend）**：`suspendWord`=`PUT /api/study/suspended-words/{id}`、`unsuspendWord`=`DELETE /api/study/suspended-words/{id}(?undo=1)`、`suspendWords`/`undoSuspendWords`=`POST /api/study/suspended-words {action:'suspend'|'undo', globalWordIds}`（`1984944`/`1984956`/`1984988`/`1985002`，`isWordNotSuspended` 判 404+`WORD_NOT_SUSPENDED`，`1985016`）。
  - 复习中「标为已掌握」= 把词挂起（不再出题，由服务端处理）：`handleSuspendReviewWord`（`2027536`，会话内 UI 键 `suspend.markKnown` / `suspend.undo` / `suspend.done`）。
  - **`unsuspendWord` 的响应 `nextReview` 是客户端唯一读取 `nextReview` 的地方**（`1983114`、`1983392`；另两处在 `2106604`、`2106871`，同一 learned-words 列表逻辑）：
    ```js
    r8 = r5.nextReview;
    r6 = (r8 === null) ? null : r8;      // 仅做 null 兜底，无任何时间运算
    // 1983415/1983418: 若 nextReview 非 null → 'learnedWords.unsuspendDoneReview'（'已取消，会重新进入复习'）
    //                  否则          → 'learnedWords.unsuspendDoneNew'（'已取消，这个词回到新词'）
    ```
    → **`nextReview` 由服务端返回、客户端只判空 + 选文案，不计算、不格式化**。
- 埋点：`trackStudySessionStarted`（`792147`，字段 `session_id/mode/focus_question_type/word_list_id/total_questions/new_words_count/review_words_count`）、`trackStudyAnswerSubmitted`（`792187`，含 `is_retry_round`、`appearance_count`）、`trackStudySessionCompleted`（`792239`）、`trackStudySessionAbandoned`（`792281`，字段含 `pending_count`）、`trackStudyQuestionSkipped`（`792346`）、`trackStudyWordGraduated`（`792406`）。全部 PostHog，**不含任何 SRS 参数（无 interval/ease/due）**。

---

## 5. 复习设置项：存哪里、怎么生效

存储：**zustand `useUiStore` + `persist`（AsyncStorage）**，非服务端。
- 默认值（`1461892`–`1461905`）**【实证】**：
  ```js
  { autoPlay:true, autoPlayExample:true, speakingShowThai:true, …, focusShowTranslation:true,
    reviewWriting: true,                 // ← 复习包含书写题，默认开
    reviewSize: DEFAULT_REVIEW_SIZE,     // '10'      (1462542)
    reviewMode: DEFAULT_REVIEW_MODE,     // 'normal'  (1462549)
    learnOrder: DEFAULT_LEARN_ORDER,     // 'sequential'
    thaiInputMode:'screen', … }
  ```
- 取值/落盘：`partialize`（`1461858`–`1461888`）显式挑字段持久化（含 `reviewWriting/reviewSize/reviewMode/learnOrder`，`1461868`–`1461875`）。
- 修改器：`toggleReviewWriting`（`1462109`，取反）、`setReviewSize`（`1462124`）、`setReviewMode`（`1462134`）、`setLearnOrder`（`1462143`）。
- 校验器：`isReviewSizeOption`（`1462357`，成员判断 `['10','15','20']`）、`isReviewModeOption`（`1462365`，`['normal','drill']`）。
- 设置面板：`useReviewSessionSettings`（`1800865`–`1800913`）用 `useSubscription().requirePro`（刷题模式是 **Pro 门禁**）；`useStudySettingsSections`（`1800047`）里三项定义在 `1800362`–`1800425`：
  `{'kind':'toggle','key':'reviewWriting'}`、`{'kind':'choice','key':'reviewMode'}`（option `{'value':'drill', testID:'study-settings-review-mode-drill'}` `1800391`）、`{'kind':'choice','key':'reviewSize'}`（options 来自 `REVIEW_SIZE_OPTIONS` `1800420`）。
- 生效方式：**只影响下一次请求的 query**（§3.2）+ 客户端 `isDrill` 判定（§3.5）；文案明确写「修改从下一组题开始生效」（`701834` / `701836` / `701838` 三处 description）。
- Pro 过期回退：`switchDrillToNormal`（**`2024114`**–`2024136`）：`uiStore.setReviewMode('normal')` + `toast.show(t('settings.reviewMode.proExpired'),'warning')` + `restartSession('review', true)`。
  i18n：`settings.reviewMode.proExpired = '刷题模式需要 Pro，已切回普通模式'`（`701836`）。
- 书写题开关文案（zh `701834`）：`{'label':'复习包含书写题','description':'复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。修改从下一组题开始生效。'}`
- 复习模式文案（zh `701836`；其 `['reviewMode']` 赋值在 `701837`）：`{'label':'复习模式','description':'普通模式：每组做完先练错题、看结算，再手动进下一组。刷题模式（Pro）：把到期的词一口气连续复习完，中途不停，错题穿插在后面再出。…','normal':'普通模式','drill':'刷题模式 · Pro'}`
- 每组题数文案（zh `701838`）：`{'label':'每组题数','description':'每组复习出多少题，两种模式都按这个数。…'}`

---

## 6. 「SRS / 艾宾浩斯 / 间隔重复 / 熟练度 / mastery / streak」在客户端到底做了什么

### 6.1 结论：**算法不在客户端**
| 检查项 | 结果 | 证据 |
|---|---|---|
| `intervalDays / intervalHours / easeFactor / repetitions / srsStage / boxLevel / nextReviewAt / fsrs / sm2 / SM-2` | **0 命中** | `rg -n 'intervalDays\|intervalHours\|easeFactor\|repetitions\|srsStage\|boxLevel\|nextReviewAt\|fsrs\|sm2\|SM-2' decompiled.js` → 空 |
| `86400000 / 86400` 出现 5 处 | 全部与 SRS 无关：`ms/timeago 常量表`（`592946`、`667831`）、PostHog 限流（`716208`、`734049`）、**音频缓存 TTL 24h**（`1468816`）、**倒计时展示**（`1818401`，days/hours 换算） | 见各行上下文 |
| `nextReview` 出现 4 处 | 全部是读取服务端响应的对象属性（`1983114`、`1983392`、`2106604`、`2106871`），紧跟 `=== null` 判空 | §4.6 |
| `dueCount / dueReviewCount / count` | 服务端数字，直接塞进 state 展示 | §2 |
| `hasDueReview` | 服务端布尔（`meta.hasDueReview`），仅用于刷题模式判断「还有没有下一片」 | `2028017`（全文件唯一 1 处） |
| `mastery` / `masteryLevelOf` / `isDueReview` | **字母/发音训练**（initials/vowels/finals）的 UI 分档：`mastery>=80→'high'`, `>=50→'mid'`, `>=20→'low'`, else `'none'`（`2077208`–`2077241`）；`isDue = item.isDue && !skipTraining && mastery<100`（`2077244`–`2077263`）；消费方 `MasteryGrid`（`2076253`，`mastery-grid-due-*` 小圆点 `2076601`）。**与词汇复习调度无关** | |
| 词汇「已掌握」 | 只有枚举 filter（`learnedWords.filterAll/filterMastered/filterLearning` → `GET /api/study/learned?filter=&page=&limit=`，`1982097`）+ `markKnown/unsuspend` 手工标掌握；**客户端不判掌握** | |
| `streak` | `longestStreak`（`1908402`）= 打卡/学习连续天数统计展示，不参与复习调度 | |
| 本地通知提醒复习 | **无**：`expo-notifications` / `scheduleNotificationAsync` / `cancelScheduledNotification` **0 命中** → 「SRS 会提醒你复习」只是保存成功 toast 的副标题 | `1456976`（`toast.srsReminder` → `savedSubtitle`，Cap Snap 拍照识词保存到生词本时弹） |
| 「艾宾浩斯」文案 | 4 处全在营销 i18n 函数 `702378` 附近（`702382/702388/702404/702502`），**是宣传语，不是实现** | A 路已证 |
| 「熟练度阈值 60 解锁冷僻义项」 | i18n 说明文案（`sensePrompt`/词书说明），实现由服务端返回 `senseKey`（`SENSE_CARD_UNAVAILABLE` 403 处理在 `2026490` 附近） | 【待验证】 |

### 6.2 客户端唯一「像算法」的东西
1. **drill 错题队列**（§4.5）——只影响本轮顺序，不产生任何到期时间。
2. **`masteryLevelOf` 阈值分档 80/50/20**（`2077208`）——训练格子的颜色/小红点。
3. **`DRILL_MAX_RETRIES=3`**（**`1462554`** `r0 = 3` → `_closure1_slot6`，被 `drillAnswerWrong` 用作重试上限；R6 闭合校验修正：原写 1462543 实为 `_closure1_slot0` 赋值）。

### 6.3 数据写回通道（进度上报）
- `POST /api/study/session`（逐题，`2026416`）—— `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}`，fire-and-forget。
- `PUT /api/study/suspended-words/{id}` / `DELETE …?undo=1` / `POST /api/study/suspended-words {action, globalWordIds}` —— 标掌握/取消。
- `GET /api/study/session/v3`、`GET /api/study/due-count`、`GET /api/study/learned`、`GET /api/study/daily-usage`（`949655`）—— 只读。
- **没有** 任何 `/api/study/progress`、`/api/srs/*`、`/api/review/*` 端点（B 路 114 条端点表交叉核对）。

---

## 7. 复习设置 → 请求参数 → 效果 对照表

| 设置（uiStore 键） | 默认 | 落盘 | 进入请求的方式 | 客户端副作用 |
|---|---|---|---|---|
| `reviewWriting` | `true` | persist | 关闭时追加 `&reviewWriting=0` | 无（是否出书写题由服务端决定） |
| `reviewMode` | `'normal'` | persist | `mode==='review'` 时 `&reviewMode=normal|drill` | `drill` → `createDrillQueue()` + `continueDrill()` 分片循环 |
| `reviewSize` | `'10'` | persist | `mode==='review'` 时 `&reviewSize=10|15|20` | 无（仅展示当前组题数） |
| `learnOrder` | `'sequential'` | persist | `mode==='learn'` 时 `&learnOrder=…` | —— （A2 路） |
| Pro 订阅 | — | 服务端 | —— | 非 Pro 选 drill → 自动回退 normal + toast |

---

## 8. 未解问题 / 需抓包验证
1. **服务端 SRS 算法**：字段只有 `nextReview`（`unsuspendWord` 响应）与 `hasDueReview`（`meta`）；真正的间隔计算、每日新词/复习配额、`questionType` 分配、书写题是否下发，全在服务端。需抓 `GET /api/study/session/v3?mode=review` 完整响应体。
2. **「重练错题」的错题集来源**：客户端仅重发同一请求 + `retryNonce`；服务端是否在原 session 内保留错题队列（或按最近 `isCorrect=false` 重排）→ 待抓包。
3. `suppressPaymentRequired` 的 `_closure2_slot0` 语义（`2024240` 附近）待确认（推测与词书/订阅来源有关）。
4. `nextReviewTime` 的格式化函数：**代码里不存在**（i18n 有键、代码 0 引用）。若后续版本启用，格式化也应只在 UI 层（`timeMinutes/timeHours/timeDays/timeNow/timeLater`）。
5. `study:earlyReview.*` 是否在 Web 端/下一版启用 → 待查服务端/OTA（当前 B 路已证无 OTA 包）。
6. `daily`（无 mode）会话分支的服务端行为（`resolveStudySessionKind` 返回 `'daily'`，`settingsQuery` 不会附带 `reviewSize/reviewMode`）→ 与 `review` 的差异待抓包。
7. `xpEarned` 的计算（`2031128` 附近）仅客户端展示，是否与服务端一致未知。

---

## 9. 复现
```bash
cd /var/minis/workspace/StudyThai/decomp/A
rg -n "study/session/v3|due-count" decompiled.js            # 端点位置
python3 ../R2_review/fnrange.py StudySessionScreenInner     # 组件行号范围
rg -n "nextReview|hasDueReview|drillNextChunk" decompiled.js
# 片段原文见 ../R2_review/snippets/*.txt（11 个）
```
