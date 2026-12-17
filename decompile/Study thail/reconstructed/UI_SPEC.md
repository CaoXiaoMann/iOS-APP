# StudyThai.ai 1.0.16 — UI 重建规格书（学新词 / 复习 界面·按钮·参数·题型）

> 用途：**开发可直接照做的「界面与交互规格」**。面向 React Native / Web 两个重建目标（`reconstructed/rn/`、`reconstructed/prototype/`）。
> 证据口径：所有 testID / 文案 / 行号均取自 `decomp/A/decompiled.js`（1-based 行号）与前序轮次文档；无依据的条目一律标注 **未确认**。
> 参考文档：`R5_report/FINAL_REPORT.md` §4–§6、`R6_types/QUESTION_TYPES.md`、`R4_logic/*`、`R2_learn/SPEC_LEARN.md`、`R2_review/SPEC_REVIEW.md`、`R2_contract/SPEC_CONTRACT.md`、`R3_map/APP_MAP.md`。
> 规范要点：本 bundle 是 **Hermes 字节码反编译产物**（无 TSX 源码），下文的「文案」是 zh-Hans 字典原值，「行号」是字节码反编译行号。

---

## 0. 命名与约定（先读）

| 约定 | 说明 |
|---|---|
| 会话组件 | `StudySessionScreenInner`（mod 8854，正文 `2023751–2031372`）+ 外层 `StudySessionScreen`（`2031375`，解析 params → remount key） |
| 落地页组件 | `StudyLandingScreen`（mod 8853，路由文件 `L2023625`） |
| 结算组件 | `StudySessionResult`（`2032034–2032183`，testID 前缀 `course-complete*`） |
| 学习完成页 | `LearnCompleteView`（`2031446`，testID 前缀 `study-learn-complete*`） |
| 题型组件表 | `COURSE_V3_QUESTION_REGISTRY`（mod 8729，`1938056–1938085`），由 `QuestionCardV3`（`1936868`）查表 |
| 判分纯函数 | mod 8731（`1939027–1939148`）：`arraysMatchExact / checkSelectionAnswer / checkWriteAnswer / checkSyllableOrder / checkWordBoundary` |
| 行号引用格式 | `L2031165` = `decompiled.js` 第 2031165 行；范围写成 `L2027771–2027827` |
| 文案引用格式 | `study:session.skipQuestion` = i18n key（`t('session.skipQuestion')`，命名空间 `study`） |

---

## 1. 页面与路由

### 1.1 路由表（expo-router，`R3_map/APP_MAP.md` §1.3）

| 路由 | 组件 | 模块/行 | 嵌套屏名 | 说明 |
|---|---|---|---|---|
| `/study`（`study/index.tsx`） | `StudyLandingScreen` | mod 8853 / `L2023625` | `index`（`L2022143`） | 学习落地页：学新词块 + 复习块 + 当前词书行 + 浏览词书 |
| `/study/session`（`study/session.tsx`） | `StudySessionScreen` → `StudySessionScreenInner` | mod 8854 / `L2032020`（`L2031375`） | `session`（`L2022157`） | 学新词/复习/专项/每日 会话 |
| `/study/focus-practice` | `FocusPracticeScreen` | mod 8852 / `L2022683` | — | 专项练习选题型（`questionType` 来源） |
| `/word-lists/public` | 公开词书列表 | — | — | `study-landing-browse` / `study-learn-empty-browse` 的跳转目标 |
| `/settings/learning` | `SettingsLearningScreen` | `L2017094` | — | `study-learn-empty-settings` 的跳转目标；复习设置面板也在会话内弹出 |
| `/(tabs)/(home)` | Dashboard | — | — | `LearnCompleteView.onBackHome` 的 `router.dismissTo` 目标（`L2031358–2031366`） |

### 1.2 路由参数（`/study/session`）

| 参数 | 取值 | 谁传 | 证据 |
|---|---|---|---|
| `mode` | `learn` \| `review` \| 省略(=每日 daily) | 落地页 `goSession(mode)`、Dashboard、`restartSession(mode)` | `L2023699+343`（goSession 在 landing 渲染区内，实测 `L2023082` 区）、`L2024041` |
| `questionType` | 专项题型（focus） | `FocusPracticeScreen`、`restartSession(mode, keepQuestionType=true)` | `L1414197`、`L1414201`、`L2024014–2024036` |
| `wordListId` | 词书 id | 词书详情页进入、落地页当前词书语境 | `L2024021–2024024`、`L2023026` |
| `retryNonce` | `String(Date.now())` | 结算页「重练错题」/ `restartSession` | `L2024100–2024108`、`L2031204–2031259` |

**remount key**（强制重挂载，`retryNonce` 生效的机制）：`questionType|wordListId|mode|retryNonce`（`L2031426–2031440`，报告写 `2031437`）。

### 1.3 路由 3 状态机：`resolveStudySessionKind`（`L2032241`）

```
params{questionType, mode, wordListId, retryNonce}
  questionType 有值        → 'focus'
  否则 mode==='learn'      → 'learn'
       mode==='review'     → 'review'
       mode==undefined     → 'daily'
       其它                → throw Error('未知的背单词会话 mode: ' + mode)     // L2032261–2032272
```
`studySessionTone(kind)`（`L2032286–2032310`）：`learn→'learn'`、`review→'review'`、`focus→'neutral'`。

### 1.4 三个关键路由辅助函数

| 函数 | 行为 | 证据 |
|---|---|---|
| `goSession(mode)`（landing 内） | `router.push({pathname:'/study/session', params:{mode, ...(wordListId?{wordListId}:{})}})` | `L2023082` 区（landing 渲染区 `_fun73306`） |
| `restartSession(mode, keepQuestionType?)` | `router.replace({pathname:'/study/session', params:{mode, questionType?, wordListId?, retryNonce:String(Date.now())}})` | `L2024041–2024113` |
| `switchDrillToNormal()` | Pro 过期时把 `reviewMode` 回退 `normal` + toast `settings.reviewMode.proExpired` + 重启会话 | `L2024114–2024136` |

### 1.5 页面态总览（同一路由内的互斥渲染分支，按代码顺序）

| 顺序 | 分支 | 判定 | 外层 testID | 证据 |
|---|---|---|---|---|
| 1 | 加载 | `loading` | `session.loadingQuestions`（`LessonLoadingSkeleton`） | `L2030935` 区 |
| 2 | 学习空态 | `mode==='learn'` 且 `learnEmptyReason` 命中 | `study-learn-empty` | `L2029401` |
| 3 | 专项空态 | `reviewEmptyReason==='question_type_unavailable'` | `study-review-empty-question-type` | `L2029567` |
| 4 | 复习空态 | `reviewEmptyReason` 存在 | `study-review-empty` / `study-review-empty-current-list` | `L2029651` |
| 5 | 通用空态 | 无题（`!questions.length`） | `session-empty` | `L2029771` |
| 6 | drill 重试/错误 | drilling | `study-drill-retrying` / `study-drill-load-error` | `L2030914` / `L2030918` |
| 7 | 加载失败 | `mode==='learn'` 且失败 | `study-learn-load-failed` | `L2030998` |
| 8 | 词书阻断 | `isLearnWordListBlocked(...)` | `study-learn-blocked` | `L2031059` |
| 9 | 结算 | `completed` | `session-complete` / `session-round-complete` | `L2031165` / `L2031168` |
| 10 | 学习完成 | `mode==='learn'` 且 `completed` | `study-learn-complete` | `L2031313` / `L2031520` |
| 11 | 正常答题 | — | `study-entry`（手动开始卡）→ 题卡 | `L2029248` |

---

## 2. StudyLandingScreen（`/study`）

### 2.1 结构（自上而下）

| 区块 | 实现 | testID | 文案 key | 证据 |
|---|---|---|---|---|
| 顶栏 | `SubpageTopBar`（`mode:'list'`、`titleVisible`、`scrolled`） | `study-landing-header` | `landing.title`（'背单词'） | `L2023164`、i18n `701890` 区 |
| 复习块 | `TodayModeBlock {tonal:'review', label, value, caption, summaryLabel, footer}` | `study-review-block` | `landing.review.title`（'复习'） | `L2023253` |
| → CTA | `PrimaryButton {variant:'tonal', fit:true}` | `study-landing-review` | `landing.review.cta`（'开始复习'） | `L2023283` |
| 学新词块 | `TodayModeBlock {tonal:'learn', label, value, caption, summaryLabel, footer}` | `study-learn-block` | `landing.learn.title`（'学新词'） | `L2023306` |
| → 说明行 | 传入一个 header 子组件（`fromWordList` / `quotaNotice` 两个可选 prop） | — | `landing.learn.fromWordList`（'来自「{name}」'）/ `landing.learn.quotaReached`（'今日新词额度已用完，明天再来'） | landing 渲染区（`fromWordList` 组装 `L2023340` 区） |
| → CTA | `PrimaryButton {tone:'primary', shape:'pill', fit:true, disabled:quotaReached}` | `study-landing-learn` | `landing.learn.cta`（'开始学习'） | `L2023378` |
| 当前词书行 | `CurrentWordbookRow {onSwitched:()=>setTick(t=>t+1)}` | （组件内） | — | landing 渲染区 |
| 浏览词书 | `Pressable {accessibilityRole:'link'}` → `/word-lists/public` | `study-landing-browse` | `landing.browseWordLists`（'浏览词书'） | `L2023432` |

### 2.2 两个卡片各自显示的字段

| 字段 | 复习块（`study-review-block`） | 学新词块（`study-learn-block`） |
|---|---|---|
| `label` | `landing.review.title` = **复习** | `landing.learn.title` = **学新词** |
| `value` | 到期数；未知显示 `—`（`L2023253` 区 `r29 == null → '—'`） | 今日已学数 `learnedToday`；未知 `—` |
| `caption` | 见 §2.3 三分支 | `dashboard:progress.newWordsLabel`（'今日新词'） |
| `summaryLabel` | `label + ' ' + caption`（无障碍朗读串） | 同构 |
| 附加行 | — | `fromWordList`（有当前词书时）+ `quotaNotice`（额度耗尽时） |
| `footer` | `study-landing-review` 按钮 | 说明行 + `study-landing-learn` 按钮 |
| CTA 样式 | `variant:'tonal'`, `fit:true` | `tone:'primary'`, `shape:'pill'`, `fit:true`, `disabled = quotaReached` |

### 2.3 due count 来源（两个来源，勿混）

| 场景 | 请求 | 消费字段 | 证据 |
|---|---|---|---|
| **无** `wordListId` | `GET /api/study/due-count`（自动注入 `currentWordListId`） | **`response.count`**（⚠️ 不是 `dueCount`） | `L2022908`、`L2022924` |
| **有** `wordListId` | `fetchWordListDetail(wordListId)` | **`dueReviewCount`** | `L2023026` |
| 展示 = 有值且 >0 | — | `{count} 个词到期待复习`（`dashboard:today.review.dueCaption`，`L2023125`）；`value` = 数字本身 | `L2023118–L2023136` |
| 展示 = 0 / 无 | — | `landing.review.none`（'暂时没有到期的词'） | `L2023118` |
| 展示 = 未知 | — | `dashboard:today.valueUnavailable`（'—'） | `L2023136` |

> `daily-usage`（`GET /api/study/daily-usage`）只在 `useFocusEffect` 里拉一次（`L2022752` 区），提供 `used/limit/remaining/canStudy/isPro/learnedToday`（`L949655`、`L950060–950130`）。

### 2.4 空态 / 阻断态（三处，注意区分）

**A. 落地页本身不渲染空态** —— 空态在**会话页**渲染（见 §3.6）。但落地页会通过 `quotaReached` 把学新词 CTA 置灰（`L2023378` 区 `r33['disabled'] = r36`）。

**B. Learn 空态（`mode==='learn'`，无新词）** —— `StatusScaffold`，`role` 无，icon `school`：

| 元素 | 值 | testID | 证据 |
|---|---|---|---|
| 容器 | — | `study-learn-empty` | `L2029401` |
| 主体 | `StatusScaffold` | `study-learn-empty-state` | `L2029423` |
| title | `learn.empty.title` = '暂时没有新词可学' | — | `L2029437` 区、i18n `697122` |
| description | 由 `learnEmptyReason` 映射（见下表） | `study-learn-empty-message` | `L2029437` |
| `primaryAction` | 按 reason 分支 | 见下表 | `L2029447–2029559` |

`learnEmptyReason` → 文案 / CTA 映射（映射表字面量在 `L2032006` 区：`{'no_subscription':…, 'books_exhausted':…, 'quota_reached':…, 'scope_uwe_only':…}`）：

| `meta.learnEmptyReason` | description key | CTA | CTA testID | CTA 动作 | 证据 |
|---|---|---|---|---|---|
| `no_subscription` | `landing.learn.noSubscription`（'还没有订阅词书，先挑一本'） | `landing.browseWordLists`（'浏览词书'） | `study-learn-empty-browse` | `router.push('/word-lists/public')` | `L2029520` 区 |
| `scope_uwe_only` | `landing.learn.scopeUweOnly`（'你只开了「自建释义」…'） | `landing.learn.goSettings`（'去设置'） | `study-learn-empty-settings` | `router.push('/settings/learning')` | `L2029499` 区 |
| `books_exhausted` | `landing.learn.booksExhausted`（'当前词书的新词都学完了'） | `wordbook.switchAnother` | `study-learn-empty-switch-wordbook`（`WordbookSwitcher.trigger`） | 打开词书切换器 → `restartSession('learn')` | `L2029480` 区 |
| `quota_reached` | `landing.learn.quotaReached`（'今日新词额度已用完，明天再来'） | 无（`primaryAction = undefined`） | — | — | `L2029447–2029559` |
| 其它 / 未命中 | 同上兜底 | 无 | — | — | — |

**C. Learn 阻断态（词书权限）** —— `isLearnWordListBlocked`（`L2023640–2023726`，判定 `WORD_LIST_REQUIRED｜WORD_LIST_PRO_REQUIRED｜ACCESS_DENIED｜isCurrentWordListNotSubscribed`）：

| 元素 | 值 | testID | 证据 |
|---|---|---|---|
| 容器 | — | `study-learn-blocked` | `L2031059` |
| 主体 | `StatusScaffold role:'alert'`，icon `lock`，title 由 reason 文案 | `study-learn-blocked-state` | `L2031060` 区 |
| 主按钮（有可切换词书时） | `WordbookSwitcher` trigger，label `wordbook.switchAnother` | `study-learn-blocked-switch-wordbook` | `L2031105` 区 |
| 主按钮（否则） | `session.backToHome`（'返回首页'）→ `router.back()` | `study-learn-blocked-back` | `L2031100` 区 |

**D. Learn 加载失败**：

| 元素 | 值 | testID | 证据 |
|---|---|---|---|
| 容器 | — | `study-learn-load-failed` | `L2030998` |
| 主体 | `StatusScaffold role:'alert'`, icon `cloud_off`, title `errors.loadFailed`（'加载学习会话失败，请稍后重试'） | `study-learn-load-failed-state` | `L2031005` 区 |
| 主按钮 | icon `replay`, label `common:retry`（'重试'）→ `restartSession('learn', true)` | `page-error-retry` | `L2031027` 区（`L2031033`） |

### 2.5 点击后的路由与参数

| 按钮 | 路由 | 参数 |
|---|---|---|
| `study-landing-learn` | `router.push('/study/session')` | `{mode:'learn', wordListId?}`（`goSession('learn')`） |
| `study-landing-review` | `router.push('/study/session')` | `{mode:'review', wordListId?}`（`goSession('review')`） |
| `study-landing-browse` | `router.push('/word-lists/public')` | — |
| `CurrentWordbookRow` 内切换词书 | 无跳转 | `onSwitched` → 本地 `setTick(+1)` 重取 due-count / daily-usage |

---

## 3. StudySessionScreenInner（会话核心）

### 3.1 生命周期（严格按代码顺序）

| # | 步骤 | 行为 | 证据 |
|---|---|---|---|
| 1 | 外层解析 params | `StudySessionScreen` 取 `{questionType, retryNonce, wordListId, mode}`，算 remount key，包内层 | `L2031375–2031436` |
| 2 | `resolveStudySessionKind` | 得 `kind: 'learn'\|'review'\|'focus'\|'daily'`（§1.3） | `L2032241` |
| 3 | 等 uiStore hydrate | `useUiStore.persist.hasHydrated()`；未完成则 `onFinishHydration` Promise 化 | `L2024062–2024080` |
| 4 | `loadSession()` | 调 `fetchSession()` → `GET /api/study/session/v3?...`（§5.1） | `L2024845`、`L2024182` |
| 5 | 错误分支 | `402/requiresPro`（learn 弹 `'study_learn_pro'` 付费墙）、`429` 独立分支、其它 `warn('Study session load failed')` + toast `errors.loadFailed` + `router.back()` | `L2024565–2024670` |
| 6 | `applyLoaded(data)` | 见 §3.2 | `L2024377–2024531` |
| 7 | 出题渲染 | `questions[index]` → `QuestionCardV3 card={{kind:'question', question}}` | `L2030100–2030230` |
| 8 | `handleAnswer(isCorrect)` | 见 §3.3（learn 直转 `handleLearnAnswer`） | `L2026188` |
| 9 | `handleNext()` | `index+1 < questions.length` → 下一题；否则组末 `handleRoundEnd(wrongQs)` | `L2027879`、`L2027882–2027925` |
| 10 | 组末 / 结算 | 见 §3.5 / §3.6 | `L2027771–2027827` |

> 手动开始卡：数据已到但用户未点开始 → `StatusScaffold`（`study-entry`，icon `school`，title = 会话标题，description = 汇总文案 + `\n` + `loading.autoPlayHint`） + `PrimaryButton{icon:'play_arrow'}`（`study-start-button` → `handleStart`：写 `startTs`、`questionStartRef`、`setStarted(true)`、`trackStudySessionStarted`）。证据 `L2029248`、`L2029269`、`L2029192` 区。

### 3.2 `applyLoaded(data)`（`L2024377`）

```
if (mode === 'learn'):
   kept = questions.filter(q => questionMeta[q.id] !== undefined
                             && wordEntries[questionMeta[q.id].wordId] !== undefined)
   if (kept.length < questions.length) warn('Learn items missing questionMeta / wordEntry, skipped')
   if (kept.length !== 0) data = {...data, questions: kept}
isDrill = (mode === 'review') && uiStore.reviewMode === 'drill'
setSession(data); setQuestions(data.questions)
if (mode === 'learn') setLearnFlow(createLearnFlow(data.questions.map(q => q.id)))
drillQueueRef.current = isDrill ? createDrillQueue() : null
setLoading(false)
```
证据：`L2024389–2024416`（过滤）、`L2024424–2024458`（warn）、`L2024470–2024483`（isDrill）、`L2024492–2024505`（建 flow ★）、`L2024506–2024515`（drill 队）、`L2024518–2024520`。

### 3.3 顶部条（进度 / 退出 / 设置 / 标为已掌握）

| 元素 | 组件 | testID | 文案 | 绑定 | 证据 |
|---|---|---|---|---|---|
| 顶栏整体 | `ProgressSection`（`L1862073` 定义） | `progress-section-header-row` / `progress-section-bar` | — | — | `L1862150` 区 |
| 进度条 | `LinearProgressIndicator{progress = round(current/total*100), unknownTotal}` | `progress-section-bar`（fill 可用 `fillTestID`） | — | `min(100, round(current/total*100))` | `L1862109–1862150` |
| 计数文字 learn | `countLabel` | — | `learn.itemProgress` = '第 {current} / {total} 项'；`current = learnFlowIntroducedCount(learnFlow)` | `L2029010` 区（`L2029035–2029105`） |
| 计数文字 review/focus/daily | `countLabel` | — | `session.answeredCount` = '已答 {count} 题' | `L2029057`（报告 `2028924`） |
| 右上角「标为已掌握」 | `Pressable{accessibilityRole:'button'}`，icon `check_circle` size 20 | **`learn-mark-known`** | contentDescription/`accessibilityLabel` = `suspend.markKnown`（'已掌握，跳过'），`disabled = suspending` | `L2028966`（`progressTrailing`） |
| 右上角学习设置 | `useNativeStudySettingsItem`（弹设置面板） | `study-settings-button`（组件内 `L1799373`） | — | `L2028940` 区、面板 testID `study-settings-popover`(`L1799538`) / `study-settings-sheet`(`L1799914`) |
| 返回/退出（iOS 手势、Android 硬件返回） | `addHardwareBackPressListener` → `onBackPress` | — | — | `L2024970` 区（`_fun73382`） |
| 退出确认弹窗 | `ExitConfirmModal` | （组件内） | title `exitModal.title`（'确认退出？'）、description `session.exitConfirm`（'已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。'）、continueLabel `exitModal.continue`（'继续学习'）、exitLabel `exitModal.exit`（'退出并结算'）、subInfoText `learn.pending.title`（'还有 {count} 项没储存…'，仅当待重试数 > 0） | `L2029095–2029125` 区（props 组装）、i18n `L701869` 区 |
| 弹窗 onConfirm | — | — | 隐藏弹窗 → 调 `_closure2_slot134()`（**推测** = `trackAbandoned`，未确认）→ `router.back()` | 同上 `onConfirm` |
| 弹窗 onCancel | — | — | 隐藏弹窗 | 同上 `onCancel` |

### 3.4 题卡区与底部（普通答题态）

| 元素 | 组件 | testID | 文案 | 何时显示 | 绑定动作 | 证据 |
|---|---|---|---|---|---|---|
| 题卡容器 | `QuestionCardV3` 内 `View` | `course-v3-question-<type>` | — | 有题时 | 查 `COURSE_V3_QUESTION_REGISTRY[type]`；未注册 → `contractViolation('mobile question.type 未注册题型组件')` | `L1937708`、`L1937231–1937244` |
| 选项（选择类） | `ChoiceQuestion` 内 | `course-v3-option-` / `question-option-` | — | 选择类题 | `handleSelect` | `L1947470`、`L2081109` |
| 反馈区 | `View` | `course-v3-feedback` | `feedback.correct`（'答对了'）/ `feedback.incorrect`（'再看一眼'）/ `feedback.correctAnswer` / `feedback.yourAnswer` | `solved === true` | — | `L1937790`、i18n `L701873` 区 |
| 「检查/提交」按钮（仅 4 个 SINGLE_ATTEMPT 题型） | `SessionFooter` + `SubmitPressable` | `course-v3-check-inactive` | `strings.submit`（'提交/检查'） | `solved===false && SINGLE_ATTEMPT_TYPES.has(type)` | `onSubmit` | `L1937775`（`L1937765–1937790`） |
| 「看答案 / 检查」按钮（choice 类） | 组件内主按钮 | `study-learn-reveal`（learn 且未揭晓时） | 未揭晓：`learn.reveal`（'看答案'）；已选：`feedback.check`（'检查'） | 未答（learn 模式先看答案再提交） | `handleCheck` → `checkSelectionAnswer` → `onAttempt(isCorrect)` | `L1947545–L195560`、`L1947564` |
| 「看答案 / 检查」按钮（assemble 类） | `AssembleQuestion` | `study-learn-reveal` | 同上 | 同上 | `handleSubmit` → `arraysEqual(texts, question.pieces)` | `L1946101`、`L1946037` |
| 跳过 | `SessionFooterDock` 内 `PointerRowPressable` | **`study-skip-link`** | `session.skipQuestion`（'这题先跳过'） | 非 learn 的答题态（learn 走自己的底栏） | `onPress` → `skipCurrent(reason)`，`reason = question.type==='meaning_to_writing' ? 'typing_skip' : 'generic'`；埋点 `study_question_skipped` | `L2030447`、`L2030460–2030470`、`L792346` |
| 底部 hosts | `SessionFooterProvider/Bar` | `session-footer` / `session-footer-host` / `session-footer-submit` | — | 始终（宽屏为 `WideFooterRow`） | — | `L1847508`、`L1847518`、`L1847534` |
| 内容内进度 | `View` | `study-progress-in-content` | — | 答题态 | — | `L2030039` |
| 复习来源标注 | `View` | `study-review-source` | `review.sourceCourse`（专项/每日来源） | `kind==='review'` | — | `L2030237` |

**底部（learn 专属底栏 `learn-bottom-bar`）** —— 仅 `kind==='learn'` 且处于 **study 步**时渲染，`L2030513`：

| 控件 | testID | 文案/图标 | 动作 | 证据 |
|---|---|---|---|---|
| 本轮词表 | `learn-session-words` | icon `format_list_bulleted` + `learn.sessionWordsShort`（'词表'）；accessibilityLabel `learn.sessionWords`（'本轮词表'） | 停止洗脑 → 打开词表 sheet（`learn-session-words-sheet`，`L2035373`） | `L2030558` |
| 洗脑（循环朗读） | `learn-brainwash` | 未播：icon `replay` + `learn.brainwash`（'洗脑'）；播放中：icon `stop`（前景色 inverse）+ `learn.brainwashProgress`（'洗脑 {current}/{total}'） | 切换 `brainwash.start()/stop()` | `L2030631`、i18n `L701916` 区 |
| 跟读 | `LearnShadowHoldButton`（testID 前缀 `learn-` + 后缀，`L2033699` 区） | `learn.shadowing`（'跟读'） | 按住录音 → 松手打分；录完的卡片 `learn-shadowing-record`（`L2036218`/`L2036550`） | `L2035852–2037300` |
| 主按钮 | `feedback-continue-button`（`tone:'primary'`） | `learn.next`（'下一词'） | `handleLearnStudyDone` → `advanceLearn(completeLearnStudy(learnFlow))`（`busyRef` 门禁） | `L2030700` 区（`L2030795–2030813`） |
| 回看态主按钮 | `learn-back-to-current` | `learn.backToCurrent`（'返回当前词'） | `setRevisitEntry(null)` | `L2030849` |

**learn 学卡本体（`StudyLearnDetail`，`study-learn-detail`，`L2033997`）** —— 学卡（study 步）的字段：

| 元素 | testID | 说明/文案 | 证据 |
|---|---|---|---|
| 回看横幅 | `learn-revisit-banner` | `learn.revisitHint`（'只读 · 不计入学习'） | `L2034010` |
| 主卡 | `learn-main-card` | — | `L2034123` |
| 音频条 | `learn-audio-bar` | 播放/慢速 | `L2034133` |
| 播放发音 | `learn-play-word` / `learn-play-word-slow` | `learn.playWord`（'播放发音'）/ `learn.slow`（'慢速'） | `L2034142`、`L2034193` |
| 泰文词 | `learn-word-thai` | `wordEntries[wordId].thai` | `L2033196` |
| 音标 | `learn-word-ipa` | `wordEntries[wordId].ipa` | `L2033206` |
| 义项区 | `learn-senses` / `learn-sense` | `senses[]`；徽标 `learn.complete`?→`sense-ordinal-badge`、`new-sense-hint` | `L2034327`、`L1937609` 区 |
| 例句 | `learn-examples` / `learn-sense-example` / `learn-example-tokens` | `learn.examples`（'例句'） | `L2034534`、`L2034557`、`L2034649` |
| 组成/拆解 | `learn-parts` / `learn-part` | `learn.parts`（'组成'）、`learn.lookupPart`（'查看 {thai}'） | `L2034982` |
| 收藏 | `learn-favorite`（icon `learn-favorite-icon`） | `learn.favorite`（'收藏到生词本'）/ `learn.unfavorite` | `L2033226`、`L2033242` |
| 详情 sheet | `learn-detail-sheet` | `learn.allSenses` / `feedback.flipHint`（'点击查看全部 {count} 个义项'） | `L2034090` |
| 跟读 sheet | `learn-shadowing-sheet` | `learn.shadowingHint`（'按住麦克风跟读，松手后打分'） | `L2035234` |
| 词表 sheet | `learn-session-words-sheet` / `-content` / `-list` / `learn-session-word-` | `learn.sessionWordsDescription`；未学词遮罩 `learn-session-word-masked` | `L2035373`、`L2035403`、`L2035451` |
| 已学词遮罩 | `learn-senses-masked` | `learn.tapToRevealSenses`（'点击查看释义'） | `L2033083` |

### 3.5 Learn 状态机的界面节点

状态机纯函数（mod 8857，常量在 `L2032995–2033000`）：

```
LEARN_STUDY_BEFORE_TEST = {min:2, max:3}   // 每学 2–3 张卡弹一个测验块（随机）  L2032996
LEARN_TEST_BLOCK        = {min:1, max:2}   // 每块测验 1–2 题（随机抽）        L2032998
LEARN_MAX_WRONG         = 3                // 同一词错满 3 次 → 放弃(removed)   L2032995
```

state 形状（`createLearnFlow(items, rand=Math.random)`，`L2032580–2032626`）：
`items[] · nextNewIndex · current{kind:'study'|'test', itemId} · studied[] · awaitingTest[] · relearn[] · testQueue[] · passed[] · removed[] · wrongCount{} · studiedSinceTest · studyGap`

`advance(state)`（私有 `L2032427`）决策顺序：

```
1) testQueue 非空             → current={test, testQueue[0]}，出队
2) studiedSinceTest >= studyGap
     └ awaitingTest 非空      → withTestBlock(state)
3) relearn 非空               → current={study, relearn[0]}，出队
4) nextNewIndex < items.length → current={study, items[nextNewIndex]}
5) awaitingTest 非空          → withTestBlock(state)
6) 否则                       → current=null（本组结束）
```

| 界面节点 | 触发 dismiss | 状态机调用 | 证据 |
|---|---|---|---|
| **学卡（study 步）** | 「下一词」`feedback-continue-button`（`learn.next`） | `completeLearnStudy(state)`：`studied` 去重追加 + **`awaitingTest` 无条件追加** + `studiedSinceTest+1` → `advance` | `L2032662–2032746` |
| **学卡「认识」** | `learn-mark-known`（顶栏 check_circle）→ 首次弹 `MarkKnownConfirmDialog`（`L1985138`）→ 确认 | `markLearnStudyKnown(state)`：`studied` + `removed` 追加，**不进测验、不推进 `studiedSinceTest`** → `advance`；toast 带 undo → `unmarkLearnStudyKnown` | `L2032748–2032829`、`L2032830–2032874`、`L2027548–2027638` |
| **测验（test 步）** | 题型组件本地判分 → `onAnswer(isCorrect)` → `handleAnswer` → `handleLearnAnswer`（仅缓存 `testResultRef = {correct, timeSpentMs}`） | `handleLearnTestDone`：**只有答对才上报**；随后 `advanceLearn(completeLearnTest(st, correct))` | `L2027082–2027113`、`L2027643–2027752` |
| 测验答对的界面结果 | 立即切下一节点（无结算） | `completeLearnTest`：对 → `passed.push()`；错 → `wrongCount[id]++`，<3 → `relearn.push(id)`，>=3 → `removed.push(id)` | `L2032876–2032993` |
| **本组结束** | `flow.current === null` 且 `await Promise.all(inflight)` 落地 → `setCompleted(true)` | — | `L2027135`、`L2027164–2027187` |
| **完成页（`study-learn-complete`）** | — | 见下表 | `L2031313`、`L2031446` |

**完成页 `LearnCompleteView` props（`L2031328–2031370` + `L2031446–2031700`）**：

| prop | 来源 | 显示 | 证据 |
|---|---|---|---|
| `learnedCount` | `syncedList.length`（successful POST 的 cardKey 列表） | `learn.complete.learnedStat`（'本组学了'）+ 数字 + `learn.complete.itemUnit`（'项'），容器 `study-learn-complete-stats`；标题行 `study-learn-complete-result` + `learn.complete.title`（'本组完成！'） | `L2031531`、`L2031520` |
| `pendingCount` | `failedList.length` | `study-learn-pending` 区块：title `learn.pending.title`（'{count} 项没储存成功'）、description `learn.pending.description`（'网络或服务异常，还没记进学习进度，可以重试。'） | `L2031566` 区 |
| `isRetryingPending` / `onRetryPending` | 重试状态 | 按钮 `study-learn-retry-pending`：`learn.pending.retry`（'重试储存'）/ `learn.pending.retrying`（'储存中…'） | `L2031637` 区 |
| `quotaBlocked` | `quotaReached`（403 `DAILY_NEW_WORD_LIMIT_REACHED`） | 影响今日进度行与文案（`learn.complete.todayProgress` / `landing.learn.quotaReached`） | `L2026959–2026973` |
| `onLearnMore` | `restartSession('learn', true)` | 主按钮 `study-learn-more`（`tone:'primary'`），`learn.complete.learnMore`（'再学一组'） | `L2031663` |
| `onGoReview` | `restartSession('review')` | `study-learn-go-review`（`size:'lg'`），`learn.complete.goReview`（'去复习'） | `L2031690` |
| `onBackHome` | `router.dismissTo('/(tabs)/(home)')` | `study-learn-back-home`（`variant:'ghost'`），`session.backToHome`（'返回首页'） | `L2031702`、`L2031358–2031366` |

完成页文案（i18n `L701896` 区，`learn.complete`）：`title:'本组完成！'`、`learnedItemCount:'本组学了 {count} 项'`、`todayProgress:'今日已学 {learned} 项'`、`learnMore:'再学一组'`、`goReview:'去复习'`、`learnedStat:'本组学了'`、`todayStat:'今日已学'`、`itemUnit:'项'`。

### 3.6 Review 与结算

#### 3.6.1 空态（暂无到期）

| 分支 | 外层 testID | 内层 testID | icon | title | description | primaryAction |
|---|---|---|---|---|---|---|
| `meta.reviewEmptyReason === 'current_list_no_learned'` | `study-review-empty-current-list`（`L2029651`） | `study-review-empty-state` | `book` | `wordbook.noLearnedInCurrent` | `wordbook.noLearnedInCurrentHint` | `WordbookSwitcher.trigger` → **`study-review-empty-switch-wordbook`**（`wordbook.switchWordbook`），`onSwitched` → `restartSession('review')`（`L2029742` 区） |
| 其它（正常无到期） | `study-review-empty`（`L2029567`） | `study-review-empty-state`（`L2029674`） | `calendar_today` | `review.emptyTitle` = '暂时没有到期的词' | — | `PrimaryButton{tone:'primary'}` → **`study-review-go-learn`**（`L2029709`），`review.goLearn`（'去学新词'），`onPress = restartSession('learn')` |
| `meta.reviewEmptyReason === 'question_type_unavailable'`（专项） | `study-review-empty-question-type`（`L2029567` 区） | `study-review-empty-question-type-state`（`L2029589`） | `track_changes` | `data.message`（服务端文案） | — | **`study-review-empty-change-question-type`**（`L2029603`）→ `router.dismissTo('/study/focus-practice')`，label `dashboard:focusPractice.viewAll` |

> 四个空态 testID（任务书点名的 4 个）：`study-review-empty-state`、`study-review-go-learn`、`study-review-empty-current-list`、`study-review-empty-switch-wordbook`（另有 `study-review-empty` 与专项两个）。**没有**「提前复习 N 个词」按钮（`earlyReview.startEarlyReview` 只有文案，未接线，报告 §4.4）。

#### 3.6.2 结算页（`StudySessionResult`，`L2032034–2032183`）

| 元素 | 值 | testID | 证据 |
|---|---|---|---|
| 外层容器（普通） | — | `session-complete` | `L2031165` |
| 外层容器（本地重练轮） | — | `session-round-complete` | `L2031168` |
| 主体 | `StatusScaffold{mark:'mai', title: t(evaluationKey), description: 'complete.congratulations{title}'\n motivationKey}` | `course-complete` | `L2032034` 区（`L2032107`） |
| 成绩区 | `NumberHero`：主值 **正确率%**（`accuracy`，`percent:true`）；副值 `correct/total`（`complete.questionUnit`='题'）与 `+xpEarned · complete.baseReward` | `course-complete-score` | `L2032118–2032160` |
| 主按钮 | `PrimaryButton{tone:'primary', icon:'replay'}`，`onPress = onRetry` | `course-complete-retry-primary-button` | `L2032165` 区 |
| 次按钮 | `SecondaryPressable{size:'lg'}`，`onPress = onContinue` | `course-complete-continue-button` | `L2032172` 区 |

字段来源（`L2031128–2031310`）：

| prop | 普通（`isRoundMode=false`） | 本地重练轮（`isRoundMode=true`） |
|---|---|---|
| `testID` | `session-complete` | `session-round-complete` |
| `title` | 会话标题（`review.title` / `learn.title`） | 同 |
| `correctCount` | `score.correct` | 同 |
| `totalCount` | `score.answered` | 同 |
| `xpEarned` | `Math.round((Date.now() - startTs)/1000)`（本地合成，**非服务端值**） | 同 |
| `continueLabel` | `session.backToHome`（'返回首页'） | `roundComplete.endStudy`（'结束学习'） |
| `onContinue` | `router.back()` | 关提示 → `trackSessionCompleted()` → 结算 |
| `retryLabel` | `complete.tryAgain`（'继续练习'） | `roundComplete.retryWrong`（'重练错题'） |
| `onRetry` | `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce:String(Date.now())})` | 本地：`setQuestions(wrongList); setIndex(0); retryRound+1; wrongList=[]` |

> ★ `isRoundMode` 在字节码里就是 `localRetryPrompt` 这个 state（`_closure2_slot50`，初始化 `false`，`L2024930` 区；setter `_closure2_slot51` 在 `L2027779–2027780` 置 `true`）——即**「第一轮完成！有 N 道题答错了，是否重新练习？」这个确认弹窗的真身就是 `session-round-complete` 结算页本身**（没有独立 Modal 组件；i18n 里的 `roundComplete.wrongCount` / `roundComplete.allCorrect` / `roundComplete.title` 在 JS 里 **0 处消费**，只有 `endStudy`/`retryWrong` 被用）。证据：`L2031168` 的 `if(!r18)` 判定 + `L2024926–2024932` state 声明。

#### 3.6.3 组末三分支（`handleRoundEnd(wrongQs)`，`L2027771–2027827`）

```
if (wrongQs.length === 0)  { trackSessionCompleted(); setCompleted(true); return }     // L2027775–2027777
if (retryRound === 0)      { setLocalRetryPrompt(true); return }                       // L2027779–2027780  → session-round-complete
if (retryRound < 3)        { setQuestions(wrongQs); setIndex(0); answeredRef=false;
                             setAnswered(false); setRetryRound(r=>r+1); setWrongList([]) } // L2027785–2027818
else                       { trackSessionCompleted(); setCompleted(true) }             // L2027783–2027795
```
常量：`retryRound` 上限 `3`（`_closure2_slot46 = 3`，`L2024910`）。

#### 3.6.4 普通模式 vs 刷题模式（drill）差异

| 维度 | 普通（`reviewMode='normal'`） | 刷题（`reviewMode='drill'`，Pro） |
|---|---|---|
| 出题 | 一次 `GET session/v3`，`questions[]` 全量 | 一次拉一片；组末 `continueDrill` 再拉 | 
| 错题 | `wrongList`（state 数组）→ 组末本地重练轮（上限 3） | `drillQueue = {carry[], retries Map, exhausted}`，错题 `carry` 队尾重出（`DRILL_MAX_RETRIES=3`） |
| 组末 | 结算页 / 重练轮（§3.6.3） | `continueDrill(index)`：`await Promise.all(inflight)` → `fetchSession()` → `meta.hasDueReview && questions.length>0` 时 `drillNextChunk` 追加；无题 → `finish(); setExhausted(true) → exhausted` 结束 |
| 结算 | `session-complete` / `session-round-complete` | 仅当续片耗尽/无新题才出现结算 |
| 上报 | 首次尝试必报（闸门①–④） | drill 重试题**不报**（闸门③） |
| 过渡 UI | — | `study-drill-retrying`（重试中）/ `study-drill-load-error`（`study-drill-load-error-state` + `study-drill-load-error-state-retry` 重试按钮） |
| 证据 | `L2027771–2027877` | `L2027934–2028250`、`L1462405–1462561`、`L2030914–L2030957` |

drill 纯函数（mod 7883，`L1462405–1462561`）：

```js
REVIEW_SIZE_OPTIONS=['10','15','20']; DEFAULT_REVIEW_SIZE='10';        // L1462542 / L1462544
REVIEW_MODE_OPTIONS=['normal','drill']; DEFAULT_REVIEW_MODE='normal';  // L1462546 / L1462548
LEARN_ORDER_OPTIONS=['sequential','shuffle']; DEFAULT_LEARN_ORDER='sequential'; // L1462550
DRILL_MAX_RETRIES=3;                                                    // L1462554
createDrillQueue()  → {carry:[], retries:new Map(), exhausted:false}    // L1462414
isDrillRetry(q,id)  → q.retries.has(id)                                 // L1462431
drillAnswerWrong(q,id): n=q.retries.get(id)??0; if(n>=3) return q;
                        return {...q, retries:set(id,n+1), carry:[...carry,id]}  // L1462440
drillNextChunk(q,nextIds): nextIds?.length
   ? {state:{...q,carry:[]}, append:[...nextIds, ...q.carry]}           // 新片在前、错题穿插在后
   : {state:{...q,carry:[],exhausted:true}, append:[...q.carry]}        // L1462489
```

#### 3.6.5 退出确认（两套文案）

| 场景 | 文案 key | 值 | 证据 |
|---|---|---|---|
| 弹窗标题 | `exitModal.title` | '确认退出？' | i18n `L701869` 区 |
| 弹窗正文 | `session.exitConfirm` | '已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。'（**注意：代码实际传的是 `session.exitConfirm`，不是 `exitModal.description`**） | props 组装 `L2029110` 区；i18n `L701881` 区 |
| 继续 | `exitModal.continue` | '继续学习' | 同上 |
| 退出 | `exitModal.exit` | '退出并结算' | 同上 |
| 待重试提示 | `learn.pending.title` | '还有 {count} 项没储存成功'（`subInfoText`，仅 `pending > 0`） | props 组装 `L2029130` 区 |
| 其它存在但未接线的键 | `exitModal.description`（'退出后将结束本次学习并显示结算'）、`exitModal.progressSaved`（'当前学习进度将被保存为本次成绩'）、`session.exitTitle`（'退出复习'）、`session.exit`（'退出'）、`session.dailyReview`（'每日复习'） | — | i18n `L701869`/`L701881`；**JS 中除 `session.exitConfirm` 外无消费点（未确认接线）** |

---

## 4. 题型规格（18 种 snake_case）

> 来源：`R6_types/QUESTION_TYPES.md` §2/§3/§4/§7（原始读码）。`questions[].type` 只认 **snake_case**；`study:questionTypes.*` 那 6 个名字（`thaiToChinese` 等）**只是 focus 的营销分类/标题文案**，不是 `question.type` 取值（证据：`L2030459` 区直接拿 `question.type === 'meaning_to_writing'` 比较；注册表只有 snake_case）。

### 4.1 总表（开发实现清单）

| # | `question.type` | 组件（mod/行） | 题干（音/词/义/句） | 作答形式 | 判分规则 | SINGLE_ATTEMPT | 正确答案/反馈展示 |
|---|---|---|---|---|---|---|---|
| 1 | `thai_to_meaning` | `ChoiceQuestion`（mod 8740 / `L1946290–1947653`） | 泰文词（`HeroThai`，`learn-word-thai` 同款渲染分支 `+2264`） | 选项列表（`options[]`，中文义项） | `checkSelectionAnswer(selectedId, options)` → `options.find(id)?.isCorrect`（**信服务端 `isCorrect`**，不在端上比文本）`L1939064` | 否 | `deriveExpectedAnswer` case 993：`option.text[locale]` 或 `option.thai`；缺失 `contractViolation('choice 题无正确选项')` |
| 2 | `meaning_to_thai` | `ChoiceQuestion`（`+1827`） | 中文义（题干文本） | 选项列表（泰文词） | 同上 | 否 | 同上 |
| 3 | `audio_to_thai` | `ChoiceQuestion` | 仅音频（`playAudio`/`getAudioTextForQuestion` mod 8748 `L1954896–1955054`） | 选项列表（泰文词） | 同上 | 否 | 同上 |
| 4 | `audio_to_tone` | `ChoiceQuestion` | 仅音频 | 选项列表（声调名） | 同上 | 否 | 同上 |
| 5 | `concept_choice` | `ChoiceQuestion` | 概念/语法题干文本 | 选项列表 | 同上 | 否 | 同上 |
| 6 | `sentence_to_meaning` | `ChoiceQuestion` | 泰文句（句子池 `sentenceId` → `sentence.thai`） | 选项列表（中文义） | 同上 | 否 | 同上 |
| 7 | `dialogue_reply` | `DialogueReplyQuestion`（mod 8741 / `L1947654–1948245`） | 对话刺激句：`course-v3-reply-stimulus` + 音频 `course-v3-reply-stimulus-audio` | 应答选项：`course-v3-reply-answer`（+ `-answer-audio`） | `handleCheck`（`L1948129`）取 `option.isCorrect` | 否 | 同 1（case 993 归入 7 个 choice 类） |
| 8 | `matching` | `MatchingQuestionV3`（mod 8742 / `L1948246–1950097`） | 左右两列（`course-v3-match-thai-` / `course-v3-match-meaning-`，进度 `course-v3-match-progress`） | 点选两两配对 | `handleSelect(side,itemId)`（`L1949034`）维护配对 Map；**全部配对命中才算对**（`chromeV3(locale).allMatchedCorrectly`，case 965） | **是** | `chromeV3(locale).allMatchedCorrectly` |
| 9 | `assemble_thai` | `AssembleQuestion`（mod 8738 / `L1944743–1946204`） | 中文目标句（句子池） | 从 chip 池（`course-v3-assemble-bank`）选词入答题框（`course-v3-assemble-answer-box`） | `handleSubmit`（`L1946037`）`arraysEqual(selectedChips.map(c=>c.text), question.pieces)`（顺序严格相等） | 否 | 句子池 `sentence.thai`；缺失 `contractViolation('assemble 题 sentenceId 未命中句子池')` |
| 10 | `assemble_audio` | `AssembleQuestion` | 仅音频 | 同 9 | 同 9 | 否 | 同 9 |
| 11 | `assemble_word` | `AssembleQuestion` | 目标词义/词（= i18n 的 **音节拼装 syllableAssembly**） | 从音节 chip 池拼词 | 同 9（`question.pieces`） | 否 | `question.pieces.join('')` |
| 12 | `word_boundary` | `WordBoundaryQuestionV3`（mod 8746 / `L1953397–1954695`） | 一整串泰文（字符簇 `course-v3-boundary-`） | 在字符簇间点切分点；可重试（`course-v3-boundary-retry`） | `toggleSlice`(`L1953863`) → `handleSubmit`(`L1954424`)：`checkWordBoundary(userSplits, boundary.correctSplit)` = `arraysMatchExact` | 否（`handleRetry` `L1954539`） | `boundary.correctSplit.join(' / ')` |
| 13 | `writing_check` | `WritingCheckQuestion`（mod 8751 / `L1955959–1957705`） | 示范字母 `question.character.letter` | 手写画布（PanResponder 笔画） | 笔迹重采样 + **DTW** + 角度/曲率剖面 + 覆盖率打分（mod 8752/8753/8754，`validateWritingStroke`/`sampleStrokes`/`scoreStroke`，`L1957706–1959977`）；超阈值判对 | **是** | `question.character.letter` |
| 14 | `meaning_to_writing` | `MeaningToWritingQuestion`（mod 8755 / `L1959978–1960654`） | 中文义（+ 目标提示） | 键盘打字（`course-v3-meaning-writing-input`，虚拟键盘 `ThaiTypingInput` mod 8756） | `handleSubmit`(`L1960281`) → `checkWriteAnswer(input, question.expected)`：NFC + 去零宽 + `\u0E4D\u0E32→ำ` + 空白折叠 + trim 后**严格相等**（`L1939104`） | 否 | `question.expected`；错时 `course-v3-meaning-writing-wrong` |
| 15 | `speech_repeat` | `SpeechRepeatQuestion`（mod 8745 / `L1951051–1953396`） | 目标句/段（`course-v3-speech-paragraph`、`-thai`；听音 `-paragraph-audio`） | 按住录音（`course-v3-speech-record` / `-recording-start` / `-recording-stop` / 跳过 `-speech-skip`） | ASR 文本 → `isSpeechTextMatch(normalizeForSpeech(spoken), expected)` = `checkWriteAnswer`（归一后严格相等，`L1938914`）；**无相似度阈值** | **是** | `resolveTrainerParagraph` / 短语池 / 句子池 → 泰文；缺失 `contractViolation`。评分区块 `course-v3-speech-score`/`-result`/`-evaluation` |
| 16 | `audio_to_number` | `NumberInputQuestion`（mod 8743 / `L1950098–1950512`） | 仅音频（泰语数字） | 数字键盘输入（`course-v3-number-input`） | `handleSubmit`(`L1950212`)：`typed === question.expected`（严格，无容差） | 否 | `question.expected`；错时 `course-v3-number-wrong` |
| 17 | `tone_decision` | `ToneDecisionQuestion`（mod 8750 / `L1955154–1955958`） | `vocab.thai` + `' → '` + 目标调名 | 4 步选择（①调号 ②辅音类 ③死活音节 ④元音长短） | `pick`(`L1955540`) 结果与 `expectedToneV3({mark,liveDead,initialClass,vowelLength})`（mod 8733 `L1939190–1939330`）比对 | **是** | 目标调名 + 4 步引导文案 `toneDecisionStrings(locale)`（zh/zh-Hant/en/ko/ja） |
| 18 | `sentence_cloze` | `SentenceClozeQuestion`（mod 8744 / `L1950513–1951050`） | 带空的句子（`course-v3-cloze-sentence`、空位 `-cloze-blank`、音频 `-cloze-audio`） | 选词填（tile `course-v3-cloze-tile-`） | `handleCheck`(`L1950943`)：`selectedText === blank.thai` | 否 | `resolveSentenceClozeBlank(question, unit)` → `thai` |
| — | **其它任意值** | — | — | — | `contractViolation('mobile question.type 未注册题型组件', {questionType, questionId})`，**不渲染、不上报** | — | — |

### 4.2 判分纯函数（mod 8731，逐行读出）

```js
// L1939031
arraysMatchExact(a,b) = a.length===b.length && a.every((v,i)=>v===b[i])
// L1939064
checkSelectionAnswer(selectedId, options) = {
   isCorrect: options.find(o=>o.id===selectedId)?.isCorrect ?? false,
   correctOption: options.find(o=>o.isCorrect) }
// L1939104
checkWriteAnswer(input, expected) = normalizeThaiText(input) === normalizeThaiText(expected)
// L1939120 / L1939128
checkSyllableOrder = checkWordBoundary = arraysMatchExact
// mod 8732 L1939160
normalizeThaiText(s) = s.normalize('NFC')
   .replace(/\u0E4D\u0E32/g,'ำ')
   .replace(/[\u200B-\u200F\u2060\uFEFF]/g,'')
   .replace(/\s+/g,' ').trim()
```

### 4.3 判分回调链（必须实现的一层守卫）

```
组件 onAttempt(isCorrect, feedback?, payload?)
  → QuestionCardV3 一次性守卫（hasAttempted ref）            L1937090–1937160
     ├─ setFirstCorrect/isCorrect
     ├─ props.onAnswer(isCorrect)  → study/session handleAnswer(isCorrect)   L2026188
     └─ if (skipCorrectFeedback && isCorrect) props.onComplete()
```
证据：`QuestionCardV3` 内 `_fun71398`（`R6_types` §7.1）；`onAnswer` = `L1936880–1936881`。

### 4.4 反馈显示

| 元素 | testID / key | 说明 | 证据 |
|---|---|---|---|
| 对/错标题 | `feedback.correct`（'答对了'）/ `feedback.incorrect`（'再看一眼'） | 反馈区头部 | i18n `L701873` 区 |
| 正确答案/你的答案 | `feedback.correctAnswer` / `feedback.yourAnswer` | — | 同上 |
| 解析 | `feedback.explain`（'解析'）→ `AiExplainCard`（mod 8736 `L1943768`） | testID `course-v3-ai-explain`、`-loading`、`-error`、`-result`、`-retry`（`L1944089`/`L1944256`/`L1944307`/`L1944329`/`L1944372`） | — |
| 反馈抽屉 | `FeedbackDrawerBody`（mod 8734）；按钮 `feedback-continue-button`（`L1940814`/`L1943330`） | — | — |
| 词汇信息 | `feedback.wordInfo` / `meaning` / `allSenses` / `sensesTab`（'义项 {count}'） / `aiTab`（'AI 解析'） | — | i18n `L701873` 区 |
| 答对音频 | `course-v3-feedback-answer-audio` | 播放正确答案 | `L1942057` |
| `revealAnswer` | prop `{label: t('learn.reveal'), onReveal}` | learn 模式先「看答案」再提交 | `L2030170` 区、`L1947545–L1947552` |

### 4.5 「6 个 study 题型名 → snake_case」推断表（**待抓包确认**）

| focus 路由 param（`questionType`） | i18n 名称 | 推测 `question.type` | 组件 |
|---|---|---|---|
| `thai-to-chinese` | 泰中选择 | `thai_to_meaning` | ChoiceQuestion |
| `audio-to-chinese` | 听音选义 | **注册表无 `audio_to_meaning`** → 最接近 `audio_to_thai`（**未确认**） | ChoiceQuestion |
| `chinese-to-thai` | 中泰选择 | `meaning_to_thai` | ChoiceQuestion |
| `chinese-to-write` | 中文写泰语 | `meaning_to_writing` | MeaningToWritingQuestion |
| `oral-practice` | 口语跟读 | `speech_repeat` | SpeechRepeatQuestion |
| `syllable-assembly` | 音节拼装 | `assemble_word` | AssembleQuestion |

---

## 5. 参数与接口

### 5.1 `GET /api/study/session/v3` —— 全部 query

query 由**两段**拼成：`URLSearchParams` 基础段（`L2024007–2024039`）+ `settingsQuery()` 追加段（`L2024137–2024180`）。

| 参数 | 取值 | 何时带 | 构造处 | 证据 |
|---|---|---|---|---|
| `questionType` | 题型字符串 | 仅 focus（`questionType` 参数非空） | 基础段 | `L2024014–2024036` |
| `wordListId` | 词书 id | 路由带 `wordListId` 时 | 基础段 | `L2024021–2024024` |
| `mode` | `learn` / `review`（daily 不传？→ 实测代码：`mode` 有值才 set） | 总是（有值时） | 基础段 | `L2024027–2024030` |
| `locale` | 界面语言（`zh-Hans` 等） | 总是 | 基础段 | `L2024031–2024034` |
| `learnOrder` | `sequential` \| `shuffle` | **仅 `mode==='learn'`** | settingsQuery | `L2024174` |
| `reviewWriting` | 关 → 追加 `reviewWriting=0`（开则不传该参数） | `mode==='review'` 且 `uiStore.reviewWriting===false` | settingsQuery | `L2024144`、`L2024148` |
| `reviewSize` | `10` \| `15` \| `20`（默认 `10`） | 仅 `mode==='review'` | settingsQuery | `L2024161`、`L1462542` |
| `reviewMode` | `normal` \| `drill`（默认 `normal`） | 仅 `mode==='review'` | settingsQuery | `L2024163`、`L1462546` |
| `currentWordListId` | 当前词书 id | **未显式传 `wordListId` 时**由 `withCurrentWordList` / `currentWordListPath` 自动注入 | `L2024242`、`L2024210`、`L934928` | — |

`fetchSession()`（`L2024182`）：

```js
qs = new URLSearchParams(queryString + settingsQuery())
get = (opts) => apiClient.get(
        withCurrentWordList.currentWordListPath('/api/study/session/v3', qs, opts),
        { suppressPaymentRequired: mode==='learn' || (mode==='review' && !!questionType) })
return wordListId ? get(null) : withCurrentWordList(get)
```
- `suppressPaymentRequired`：`L2024217–2024233`（learn 自己处理 402：捕获 `requiresPro` → 弹 `'study_learn_pro'`，`L2024573–2024590`）。
- 完整 URL 前缀：`'/api/study/session/v3?'`（`L2024039` / `L2024213`）。

### 5.2 `POST /api/study/session` —— 两种 body

| 调用点 | body | 语义 | 证据 |
|---|---|---|---|
| Learn 毕业（`syncLearnGraduation`） | `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（**无 `isNewWord`**） | `isCorrect = (wrongCount[itemId] ?? 0) === 0`（**不是本题对错**，而是「这个词此前一次都没错过」）；只在测验答对时发 | `L2026679–2026705`、`L2027674–2027684` |
| Review / focus / daily（`handleAnswer`） | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | `isCorrect` = 本次作答结果（仅首次尝试） | `L2026380–2026416`、body `L2026395–2026410` |

- 单题对象（非数组）；`timeSpent` 单位 **ms**；**不读响应体**（只判成功/失败，403 `SENSE_CARD_UNAVAILABLE` 特判，`L2026428–2026488`）。
- Learn 分支的 403 三码：`DAILY_NEW_WORD_LIMIT_REACHED`（`L2026794`）/ `LEARN_SESSION_EXPIRED`（`L2026816`）/ `SENSE_CARD_UNAVAILABLE`（`L2026838`）。

### 5.3 其它接口

| 接口 | 方法 | 请求参数 / body | 响应（客户端消费） | 证据 |
|---|---|---|---|---|
| `/api/study/due-count` | GET | 自动 `currentWordListId` | **`count`** | `L2022908`、`L2022924` |
| `/api/study/daily-usage` | GET | — | `used / limit(默认30) / remaining / canStudy / isPro / learnedToday` | `L949651–949658`、`L950060–950130` |
| `/api/study/learned` | GET | `filter=<all\|mastered>`、`page`、`limit` | `entries[]`、`stats{}`、`pagination.hasMore` | `L1982069–1982101` |
| `/api/study/word-lists` | GET | — | `currentId` + 词书数组 | `L935063`、`L935076` |
| `/api/study/current-word-list` | PUT | `{wordListId}` | 无（本地 `setCurrentId`） | `L1443141` |
| `/api/study/suspended-words/{id}` | PUT / DELETE | DELETE 可带 `?undo=1` | 404 `WORD_NOT_SUSPENDED` 特判；`nextReview` 只判空 | `L1984944–1984986`、`L1983114`/`L1983415` |
| `/api/study/suspended-words` | POST | `{action:'suspend'\|'undo', globalWordIds[]}` | — | `L1984988–1985014` |
| 词书详情（`fetchWordListDetail`） | GET | `wordListId`（+ `masteryFilter`） | **`dueReviewCount`** | `L2023026`、`L2105296` |

### 5.4 `session/v3` 响应字段表（客户端真正读到的）

| 字段 | 类型 | 用途 | 证据 |
|---|---|---|---|
| `session.id` | string | 上报 / 埋点 `sessionId` | `L2026341` |
| `session.newWordsCount` / `session.reviewWordsCount` | number（缺省 0） | 开始卡统计文案 `loading.newWords`（'学 {count} 个新词'）/ `loading.reviewWords`（'复习 {count} 个已学词'） | `L2029151–2029170` |
| `questions[]` | `{id, type, ...题面}` | 逐题渲染；Learn 的 `items = questions.map(q=>q.id)` | `L2024387`、`L2024492–2024505` |
| `questionMeta[qid]` | `{wordId, senseKey?, isNewWord, appearanceCount, learnKind?, type?}` | 上报体、Learn 过滤、drill 重试判定、`learnCardKey` | `L2024393`、`L2026343–2026360`、`L2023728` |
| `wordEntries[wordId]` | `{id, thai, ipa?, senses[]?, audioUrl?}` | 学卡渲染 | `L2024402`、`L2025517`、`L2025522` |
| `vocabulary` | object \| array | 词书域（`vocabulary.name`）；drill 续片**数组拼接** | `L2025691`、`L2028173–2028183` |
| `audioIndex` | number \| object | 音频索引；drill 续片**对象合并** | `L2025705`、`L2028163–2028168` |
| `meta.hasDueReview` | boolean | **仅** drill 续片判断（全文件唯一消费点） | `L2028017` |
| `meta.learnEmptyReason` | string | Learn 空态分支（§2.4） | `L2029447–2029559` |
| `meta.reviewEmptyReason` | string | Review 空态分支（`question_type_unavailable` / `current_list_no_learned`） | `L2029589` 区、`L2029651` 区 |
| `message` | string | 空态 title/描述兜底 与 `question_type_unavailable` 的标题 | `L2029589` 区、`L2029810` 区 |
| `user` | object | `normalizeSessionData` 用 `session !== null \|\| user !== null` 判有效 | `L545940–545958` |

**绑定关系**：题目 ↔ 词 完全靠 `questionMeta[qid].wordId` → `wordEntries[wordId]` 两表交叉索引；`senseKey` 把「义项卡」绑到题目/上报；Learn 的 `cardKey = wordId` 或 `wordId + ':' + senseKey`（`learnCardKey`，`L2023728`）。

### 5.5 埋点（PostHog，不含任何 SRS 参数）

| 事件 | 字段 | 行号 |
|---|---|---|
| `study_session_started` | `session_id, mode, focus_question_type, word_list_id, total_questions, new_words_count, review_words_count` | `L792147–792177` |
| `study_answer_submitted` | `session_id, word_id, question_type, is_correct, is_new_word, response_time_ms, mode, appearance_count, is_retry_round, sample_rate` | `L792187–792230` |
| `study_session_completed` | — | `L792239–792260` |
| `study_session_abandoned` | 含 `pending_count` | `L792281` |
| `study_question_skipped` | `question_type, skip_source, session_id, is_new_word, mode` | `L792346` |
| `study_word_graduated` | — | `L792406` |

### 5.6 请求签名（重建时必须自带，否则服务端 403）

`X-App-Signature = lower_hex(HMAC_SHA256(key = Info.plist 键 StudyThaiSignatureSecretIOSV1 的 UTF-8 字符串, msg = 11 段 canonical))`

canonical（`\n` 连接，`L799267–799313`）：
```
v1 ⏎ METHOD(大写) ⏎ pathname ⏎ canonicalQuery ⏎ timestampMs ⏎ nonce
   ⏎ sha256(body).hex().lower() ⏎ platform ⏎ appVersion||'unknown' ⏎ build||'unknown' ⏎ keyId
```
- `keyId = platform + ':v1'` → `'ios:v1'`（运行时拼接，`L799964–799967`；字面量在 bundle 中 0 命中）
- `canonicalQuery`：`URLSearchParams.entries()` 按 (key,value) 排序后 `toString()`（`L798983–799106`）
- `nonce` = 12 随机字节 hex（`L799376–799438`）；`timestampMs = Date.now() + clockOffset`
- 头（`L799453`）：`X-App-Signature`、`X-App-Signature-Version: v1`、`X-App-Timestamp`、`X-App-Nonce`、`X-App-Platform: ios`、`X-Platform: ios`、`X-App-Version`、`X-App-Build`、`X-Build-Number`、`X-App-Key-Id: ios:v1`、`X-App-Request-Source: ai-fetch`、`X-App-Signer-State`，另有 `X-Locale`、`Authorization: Bearer`
- 空 body 的 sha256 = `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- 时间窗 300000 ms、nonce TTL 600 s；可重试码 `TIMESTAMP_EXPIRED / INVALID_SIGNATURE / MISSING_SIGNATURE_HEADERS`（重签重放一次，`L931601–931800`）

---

## 6. 状态与本地数据

### 6.1 `uiStore`（zustand + persist）

| 项 | 值 | 证据 |
|---|---|---|
| 持久化 key（= AsyncStorage key） | **`ui-store`** | `L1461751` |
| `version` | **2**（含 `migrate`） | `L1461751`、`L1461756–1461800` |
| `storage` | `createJSONStorage(() => AsyncStorage)` | `L1461751` 区 |
| `partialize` | 只落盘偏好开关（见下） | `L1461830–1461890` |

**默认值（initialState，`L1461892` 区起）**：

| 字段 | 默认值 | 说明 | 证据 |
|---|---|---|---|
| `reviewWriting` | **`true`** | 「复习包含书写题」；关 → 请求追加 `reviewWriting=0` | `L1461892` 区、`L2024144/2024148` |
| `reviewSize` | **`DEFAULT_REVIEW_SIZE` = `'10'`** | 选项 `['10','15','20']` | `L1461892` 区（`L1462542/1462544`） |
| `reviewMode` | **`DEFAULT_REVIEW_MODE` = `'normal'`** | `['normal','drill']`；drill 需 Pro | `L1462546/1462548` |
| `learnOrder` | **`DEFAULT_LEARN_ORDER` = `'sequential'`** | `['sequential','shuffle']` | `L1462550` |
| `focusShowIpa` | `false` | 专项显示 IPA | 同上 |
| `focusShowThai/ThaiHint/Translation` | `true / false / true` | 专项显示开关 | 同上 |
| `autoPlay` / `autoPlayExample` | `true / true` | 自动播放 | 同上 |
| `speakingShowThai/Ipa/Translation` | `true / true / true` | 口语显示开关 | 同上 |
| `thaiInputMode` / `thaiInputModeChosen` | `'screen'` / `false` | 泰语输入法 | 同上 |
| `typingHints` | `{writing:{ghost:true,keyHint:false}, typing:{ghost:true,keyHint:true}}` | 输入提示 | 同上 |
| `thaiKeyboardDocked` / `haptic` | `false` / `true` | — | 同上 |
| `maiAskPrompt` / `hasSeenMarkKnownConfirm` | `null` / `false` | 「认识」确认弹窗是否已看过 | 同上 |

**修改器**：`toggleReviewWriting`(`L1462109`)、`setReviewSize`(`L1462124`)、`setReviewMode`(`L1462134`)、`setLearnOrder`(`L1462143`)、`toggleFocusShowIpa` 等。
**校验器**：`isReviewSizeOption`(`L1462357`)、`isReviewModeOption`(`L1462365`)、`useReviewSessionSettings`(`L1800865`，含 `requirePro`)。

### 6.2 学习设置面板（会话内 / 设置页各一份）

| 元素 | testID | 文案（zh） | 证据 |
|---|---|---|---|
| 入口按钮 | `study-settings-button` | accessibilityLabel `settings.openButtonLabel`（'打开学习设置'） | `L1799373`、`L1799376` |
| 面板（弹层） | `study-settings-popover` / `study-settings-sheet` | — | `L1799538`、`L1799914` |
| 复习模式项 | `study-settings-review-mode` | label `settings.reviewMode.label`（'复习模式'）；desc：'普通模式：每组做完先练错题、看结算，再手动进下一组。刷题模式（Pro）：把到期的词一口气连续复习完，中途不停，错题穿插在后面再出。修改从下一组题开始生效。' | `L1800408`、i18n `L701837` 区 |
| → 普通 | `study-settings-review-mode-normal` | `settings.reviewMode.normal` = '普通模式' | `L1800385` |
| → 刷题（Pro） | `study-settings-review-mode-drill` | `settings.reviewMode.drill` = '刷题模式 · Pro'；`disabled` 当非 Pro | `L1800391` |
| 每组题数项 | `study-settings-review-size` | label '每组题数'；desc '每组复习出多少题，两种模式都按这个数。修改从下一组题开始生效。' | `L1800445` |
| → 选项 | `study-settings-review-size-<n>`（`study-settings-review-size-` + 值） | 10 / 15 / 20 | `L1800430` |
| 新词顺序项 | `study-settings-learn-order` | label '新词顺序' | `L1800480` |
| → 顺序 / 乱序 | `study-settings-learn-order-sequential` / `-shuffle` | '顺序' / '乱序' | `L1800460`、`L1800466` |
| 复习含书写 | （toggle，key `reviewWriting`） | label '复习包含书写题'；desc '复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。修改从下一组题开始生效。' | i18n `L701834` 区 |
| 输入提示项 | `study-settings-typing-hint-<ctx>` | `typingHintsContext` = `chinese-to-write`→`'writing'`，否则 `'typing'` | `L1800546`、`L2023940` 区 |
| 设置页镜像 | `study-settings-learn-order-footnote` 等（设置页版 testID 带 `-stacked`/`-footnote`） | — | `L2017317–2017483` |

### 6.3 会话态（**全部在内存，不可跨进程恢复**）

| 状态 | 位置 | 说明 | 证据 |
|---|---|---|---|
| `session / questions / questionMeta / wordEntries` | `useState` | 会话数据 | `L2024377` 区 |
| `index` / `answered` / `answeredRef` | `useState` / `useRef` | 当前题号与作答标记 | `L2026188` 区 |
| `score = {answered, correct}` | `useRef`（`L2024994`） | 本地计分（只在首次尝试累加） | `L2026240–2026253` |
| `wrongList` | `useState([])` | 普通模式错题 | `L2026259–2026278` |
| `rejectedList`（去重 Set 语义） | `useState([])` | `filterWrongList`（`L2027256`）过滤 | — |
| `retryRound` | `useState(0)`，上限 `3`（`L2024910`） | 本地重练轮计数 | — |
| `localRetryPrompt` | `useState(false)` | = `isRoundMode`（决定 `session-round-complete`） | `L2024930` 区 |
| `drillQueueRef` | `useRef` | drill 队列（`createDrillQueue()`） | `L2024506–2024515` |
| `learnFlow` | `useState` | Learn 状态机 state | `L2024492–2024505` |
| `testResultRef` | `useRef` | 测验结果暂存 `{correct, timeSpentMs}` | `L2027082–2027113` |
| `settledKeys` / `inflight` / `syncedList` / `failedList` | `useRef(Set)` / `useRef(Set)` / `useState([])` | Learn 毕业上报去重、在飞 Promise、成功/待重试列表 | `L2027700–2027726`、`L2031328–2031370` |
| `questionStartRef` / `startTs` | `useRef` | 计时 | `L2026193–2026198`、`L2027157–2027162` |
| 本地已挂起词集合 | `useRef(Set)` | suspend 成功后本地隐藏（`_closure2_slot117`） | `L2027326–2027331` |
| **AsyncStorage** | — | **`StudySessionScreenInner` 全区间 `L2023751–2031372` 内 0 命中** → 会话不可恢复 | 报告 §6.6 |

### 6.4 其它本地 / 服务端数据

| 项 | 位置 | 说明 | 证据 |
|---|---|---|---|
| `locale-store` / `theme-store` / `auth-store`(v1) / … | AsyncStorage（zustand persist） | 其它持久化 store | 报告 §6.6 |
| `daily-usage` 缓存 | 内存 hook 缓存 + `invalidateDailyWordCache()`（`L949635`） | 每次 Learn 毕业成功即失效 | `L2026720–2026722` |
| 总进度 / 已学单词 | **服务端** `GET /api/study/learned?filter=&page=&limit=` | 列表 `entries[]`、`stats{}`、`pagination.hasMore`；`isMastered(word) = suspendedAt != null \|\| mastery >= 80`（`L1984883`）；`masteryLevelOf`（`L2077208`）：`>=80 high / >=50 mid / >=20 low / 其它 none` | `L1982069–1982101`、`L1984883`、`L2077208` |
| Dashboard 统计 | `GetAllStatsDaily`/`progressStats` 等（与词汇 due count **无关**） | `dueCount/newCount` 的三处其它命中属字母/发音训练 | 报告 §5.3 注 |
| 「已学单词」页入口 | `/learned-words`（`LearnedWordsScreen`，`L1981830`） | 取消挂起后按 `nextReview` 是否为空切文案（`learnedWords.unsuspendDoneReview` / `unsuspendDoneNew`） | `L1983114`、`L1983415` |
| 词书域 | `GET /api/study/word-lists` → `currentId`；`PUT /api/study/current-word-list` | 切换当前词书 | `L935063`、`L1443141` |

---

## 7. 按钮清单（总表）

> 条件列：`始终` / `仅 learn 学卡步` / `仅 SINGLE_ATTEMPT 题型` / 等。「≈」为渲染区内近似行号（同一函数体内偏移）。

### 7.1 落地页 `/study`

| # | 按钮 | 所在界面 | testID / key | 动作 | 显示/可用条件 | 行号 |
|---|---|---|---|---|---|---|
| 1 | 开始复习 | StudyLandingScreen · 复习块 | `study-landing-review` | `goSession('review')` → push `/study/session {mode:'review', wordListId?}` | 始终（`variant:'tonal'`, `fit`） | `L2023283` |
| 2 | 开始学习 | StudyLandingScreen · 学新词块 | `study-landing-learn` | `goSession('learn')` → push `/study/session {mode:'learn', wordListId?}` | `disabled = quotaReached` | `L2023378` |
| 3 | 浏览词书 | StudyLandingScreen · 底部链接 | `study-landing-browse` | `router.push('/word-lists/public')` | 始终（`accessibilityRole:'link'`） | `L2023432` |
| 4 | 当前词书切换行 | StudyLandingScreen | `CurrentWordbookRow`（组件内） | 切书 → `onSwitched` → `setTick(+1)` 重取 due/daily | 有当前词书 | landing 渲染区 |
| 5 | Dashboard 复习 CTA | Dashboard 今日卡 | `dashboard-review-pill`（块 `dashboard-review-block`） | `router.push('/study/session?mode=review')` | 始终 | `L1407137` 区、`L1407221` |
| 6 | Dashboard 学新词 CTA | Dashboard 今日卡 | 块 `dashboard-learn-block` | `router.push('/study/session?mode=learn')` | — | `L1407237` 区、`L1407351` |

### 7.2 会话顶栏与退出

| # | 按钮 | 所在界面 | testID / key | 动作 | 条件 | 行号 |
|---|---|---|---|---|---|---|
| 7 | 标为已掌握（挂起） | 会话顶栏右侧（`progressTrailing`） | **`learn-mark-known`**（icon `check_circle`，label `suspend.markKnown`） | `handleSuspend`/`handleSuspendReviewWord`（learn 先过 `MarkKnownConfirmDialog`）→ `PUT /api/study/suspended-words/{id}` → toast `suspend.done` + undo | 有 wordId 且未挂起；`disabled=suspending` | `L2028966`、`L2027287–2027420`、`L2027536` |
| 8 | 打开学习设置 | 会话顶栏 | `study-settings-button` → 面板 `study-settings-popover` / `study-settings-sheet` | 弹设置面板 | 始终 | `L1799373` |
| 9 | 退出弹窗 · 继续学习 | ExitConfirmModal | `exitModal.continue` | 关弹窗 | 弹窗可见 | `L2029112` 区（i18n `L701869`） |
| 10 | 退出弹窗 · 退出并结算 | ExitConfirmModal | `exitModal.exit` | 关弹窗 → `_closure2_slot134()`（推测 trackAbandoned）→ `router.back()` | 弹窗可见 | 同上 |
| 11 | 继续学习/退出（待重试提示） | ExitConfirmModal.subInfoText | `learn.pending.title` | 纯文本 | `pendingList.length > 0` | `L2029130` 区 |
| 12 | 开始学习（手动开始） | 会话加载完成卡 | `study-start-button`（icon `play_arrow`，`loading.startStudy`） | `handleStart`：写计时起点、`setStarted(true)`、`trackStudySessionStarted` | 数据已到未开始（`study-entry`） | `L2029269` |

### 7.3 答题区

| # | 按钮 | 所在界面 | testID / key | 动作 | 条件 | 行号 |
|---|---|---|---|---|---|---|
| 13 | 检查/提交（SINGLE_ATTEMPT） | QuestionCardV3 底栏 | `course-v3-check-inactive`（label `strings.submit`） | 组件 `onSubmit` | `type ∈ {matching, speech_repeat, tone_decision, writing_check}` 且未解决 | `L1937775` |
| 14 | 看答案 / 检查（choice 类） | ChoiceQuestion 主按钮 | `study-learn-reveal`（learn 未揭晓）→ 已选则 label `feedback.check` | `handleCheck` → `checkSelectionAnswer` → `onAttempt` | 未解决；未选时 `handleCheck` 只调 `onReveal` | `L1947545–1947560`、`L1947486` |
| 15 | 看答案 / 检查（assemble 类） | AssembleQuestion | `study-learn-reveal` | `handleSubmit` → `arraysEqual` → `onAttempt` | 未解决 | `L1946101`、`L1946037` |
| 16 | 这题先跳过 | 会话底部 `SessionFooterDock` | **`study-skip-link`**（`session.skipQuestion`） | `skipCurrent(reason)`；`reason = type==='meaning_to_writing' ? 'typing_skip' : 'generic'`；埋点 | 非 learn 答题态 | `L2030447`、`L2030460` |
| 17 | 连线：重置/继续 | MatchingQuestionV3 | `course-v3-match-progress`（进度） | 配对选择 | — | `L1948266` |
| 18 | 词边界：重试 | WordBoundaryQuestionV3 | `course-v3-boundary-retry` | `handleRetry` | 答错后 | `L1954539` |
| 19 | 口语：开始/停止录音 | SpeechRepeatQuestion | `course-v3-speech-recording-start` / `-recording-stop` / `-speech-record` / `-speech-skip` | 录音 → ASR → `onSpeechResult` | 录音权限已授权 | `L1952473`、`L1952645`、`L1953018`、`L1952783` |
| 20 | 反馈继续 | 反馈抽屉 | `feedback-continue-button` | `onComplete`（下一题/下一节点） | 反馈展开 | `L1940814`、`L1943330` |
| 21 | AI 解析重试 | AiExplainCard | `course-v3-ai-explain-retry` | 重请求解析 | 解析失败 | `L1944372` |

### 7.4 Learn 专属（学卡步底栏 / 学卡本体 / 完成页）

| # | 按钮 | 所在界面 | testID / key | 动作 | 条件 | 行号 |
|---|---|---|---|---|---|---|
| 22 | 下一词 | `learn-bottom-bar` 主按钮 | `feedback-continue-button`（`learn.next`） | `handleLearnStudyDone` → `advanceLearn(completeLearnStudy(learnFlow))` | learn 学卡（study）步；`busyRef` 门禁 | `L2030700` 区、`L2030795` |
| 23 | 词表 | `learn-bottom-bar` | `learn-session-words`（`learn.sessionWordsShort`） | 停洗脑 + 打开 `learn-session-words-sheet` | learn 学卡步 | `L2030558` |
| 24 | 洗脑 / 停止洗脑 | `learn-bottom-bar` | `learn-brainwash`（`learn.brainwash` / `learn.brainwashProgress` / `learn.brainwashStop`） | `brainwash.start()/stop()` | learn 学卡步；播放中切 `stop` 图标 | `L2030631` |
| 25 | 跟读（按住录音） | `learn-bottom-bar` | `LearnShadowHoldButton`（前缀 `learn-`）、结果 `learn-shadowing-record` | 按住录音→松手打分→可上传 | learn 学卡步 | `L2033699` 区、`L2035852–2037300` |
| 26 | 返回当前词 | 回看态底栏 | `learn-back-to-current`（`learn.backToCurrent`） | `setRevisitEntry(null)` | 正在回看本组词表 | `L2030849` |
| 27 | 播放发音 / 慢速 | 学卡音频条 | `learn-play-word` / `learn-play-word-slow` | `playAudio/playTts` | 学卡 | `L2034142`、`L2034193` |
| 28 | 收藏 / 取消收藏 | 学卡 | `learn-favorite`（`learn.favorite` / `learn.unfavorite`） | 生词本收藏 | 学卡 | `L2033226`、`L2033242` |
| 29 | 详情 sheet | 学卡 | `learn-detail-sheet` | 打开义项详情 | 学卡 | `L2034090` |
| 30 | 跟读 sheet | `learn-shadowing-sheet` | — | 打开跟读面板 | — | `L2035234` |
| 31 | 再学一组 | LearnCompleteView | **`study-learn-more`**（`learn.complete.learnMore`） | `restartSession('learn', true)` | 完成页 | `L2031663` |
| 32 | 去复习 | LearnCompleteView | **`study-learn-go-review`**（`learn.complete.goReview`） | `restartSession('review')` | 完成页 | `L2031690` |
| 33 | 返回首页 | LearnCompleteView | **`study-learn-back-home`**（`session.backToHome`） | `router.dismissTo('/(tabs)/(home)')` | 完成页 | `L2031702` |
| 34 | 重试储存 | LearnCompleteView 待重试区 | **`study-learn-retry-pending`**（`learn.pending.retry` / `learn.pending.retrying`） | `onRetryPending` → 重发未成功的 POST | `pendingCount > 0` | `L2031637` |

### 7.5 空态 / 阻断态 / 失败态

| # | 按钮 | 所在界面 | testID / key | 动作 | 条件 | 行号 |
|---|---|---|---|---|---|---|
| 35 | 浏览词书 | learn 空态（`no_subscription`） | `study-learn-empty-browse`（`landing.browseWordLists`） | `router.push('/word-lists/public')` | reason=`no_subscription` | `L2029520` |
| 36 | 去设置 | learn 空态（`scope_uwe_only`） | `study-learn-empty-settings`（`landing.learn.goSettings`） | `router.push('/settings/learning')` | reason=`scope_uwe_only` | `L2029499` |
| 37 | 切换词书 | learn 空态（`books_exhausted`） | `study-learn-empty-switch-wordbook`（`wordbook.switchAnother`） | `WordbookSwitcher.open` → `restartSession('learn')` | reason=`books_exhausted` | `L2029480` |
| 38 | 切换词书 | learn 阻断态 | `study-learn-blocked-switch-wordbook` | 同上 → `restartSession('learn')` | 有可切换词书 | `L2031105` 区 |
| 39 | 返回首页 | learn 阻断态 | `study-learn-blocked-back`（`session.backToHome`） | `router.back()` | 无可用切换 | `L2031100` 区 |
| 40 | 重试 | learn 加载失败 | `page-error-retry`（`common:retry`，icon `replay`） | `restartSession('learn', true)` | 加载失败 | `L2031027` 区（`L2031033`） |
| 41 | 去学新词 | review 空态 | **`study-review-go-learn`**（`review.goLearn`） | `restartSession('learn')` | 无到期且当前词书有已学词 | `L2029709` |
| 42 | 切换词书 | review 空态（`current_list_no_learned`） | **`study-review-empty-switch-wordbook`**（`wordbook.switchWordbook`） | `WordbookSwitcher.open` → `restartSession('review')` | 当前词书无已学词 | `L2029742` 区 |
| 43 | 换题型 | 专项空态 | `study-review-empty-change-question-type`（`dashboard:focusPractice.viewAll`） | `router.dismissTo('/study/focus-practice')` | `reviewEmptyReason==='question_type_unavailable'` | `L2029603` |
| 44 | 返回首页 | 通用空态 | `session-empty-back`（`session.backToHome`） | `router.back()` | 无题 | `L2029817` 区 |
| 45 | 重试（drill 加载失败） | drill | `study-drill-load-error-state-retry` | 重试续片 | `study-drill-load-error-state` | `L2030943`、`L2030957` |

### 7.6 结算页

| # | 按钮 | 所在界面 | testID / key | 动作 | 条件 | 行号 |
|---|---|---|---|---|---|---|
| 46 | 重练错题 / 继续练习（主按钮） | 结算页 | `course-complete-retry-primary-button`（icon `replay`） | 普通：`router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce:String(Date.now())})`（重拉 session）；重练轮：本地 `setQuestions(wrongList)` | 普通/重练轮；label `complete.tryAgain` / `roundComplete.retryWrong` | `L2032165` 区、`L2031204–2031310` |
| 47 | 结束学习 / 返回首页（次按钮） | 结算页 | `course-complete-continue-button` | 普通：`router.back()`；重练轮：`trackSessionCompleted()` → 结算 | label `session.backToHome` / `roundComplete.endStudy` | `L2032172` 区、`L2031218–L2031245` |

**按钮总数：47 条**（其中 3 条为 Dashboard 外部入口、1 条为组件内词书行；去重后的**会话+落地页按钮 = 44**）。

---

## 8. 代码获取可行性说明（能不能"把代码拿到并写出来"）

### 8.1 结论（一句话）

**原始 TSX 源码无法恢复**：包内只有 **Hermes v96 字节码**（`main.jsbundle`，未加密 cryptid=0），`hermes-dec 0.1.8` 反编译出的是**去语法糖的控制流 IR**（`decompiled.js` 84 MB / 2,123,259 行 / 75,676 函数），JSX 已被编译成 `_jsx/_jsxs` 调用、样式对象被内联、Hook 顺序被扁平化成 `_closure2_slotNN`、注释与类型标注全部丢失（`// Original name: xxx` 是唯一残留的标识线索）。
→ **不能"还原"成原工程**，但**可以 1:1 功能重写**：本规格书给出的是重写所需的全部功能契约（界面结构、testID、文案、按钮动作、状态机、判分规则、请求参数与响应字段），足以写出行为等价的实现。

### 8.2 已可用的两份重建代码（并行路产出，入口如下）

**A. 可运行 HTML 原型 `reconstructed/prototype/`（无构建、无网络，直接打开）**

| 文件 | 作用 |
|---|---|
| `index.html` | **入口**。`<div id="app">` + 依次加载 `core.js → mock-api.js → questions.js → app.js`（普通 `<script>`，无 ES module、无 fetch）→ 可直接 `file://` 或 `minis://` 打开 |
| `core.js` | 纯逻辑：learnFlow 状态机 / review 队列 / 判分（与 `R7_refimpl` 同源） |
| `mock-api.js` | mock 服务端：`session/v3`（含 query 回显）、`/api/study/session`、`due-count`、`daily-usage` |
| `questions.js` | 题型渲染（choice / typing / assemble / cloze / tone / matching / boundary / speech 等） |
| `app.js` | 屏状态机（home → session → complete/round-complete）+ 事件 + 网络日志面板 |
| `styles.css` | 视觉样式 |
| `test.js` | 无依赖 node 断言测试（`node prototype/test.js`） |

打开方式：`minis://workspace/StudyThai/reconstructed/prototype/index.html`。
> ⚠️ 原型内部 testID 目前与生产 ID **不完全一致**（原型用的是 `learn-next` / `learn-reveal` / `learn-submit` / `learn-known` / `learn-more` / `learn-complete` / `study-card` / `study-review-empty-state` / `session-round-complete`）。**验收以本规格 §7 的生产 testID 为准**（第 9 节 checklist 给了对照）。

**B. React Native TSX 重建 `reconstructed/rn/`（真实 App 骨架，需 `npx expo` / RN 工具链）**

| 文件（截至 2026-12-17 18:19 的实际树） | 作用 |
|---|---|
| `rn/src/study/types.ts` | 数据模型：`StudySessionResponse / Question / QuestionMeta / WordEntry / Meta` |
| `rn/src/study/api.ts` | `fetchSession`（query 拼装，对应本规格 §5.1）、`postAnswer`、`fetchDueCount`、`fetchDailyUsage` |
| `rn/src/study/strings.ts` | 文案表（对应本规格引用的 i18n key） |
| `rn/src/study/grading.ts` | 判分纯函数：`arraysMatchExact / checkSelectionAnswer / checkWriteAnswer / normalizeThaiText / expectedToneV3 / isSpeechTextMatch` |
| `rn/src/study/components/ChoiceQuestion.tsx` | 6 个 choice 类 + dialogue_reply 复用 |
| `rn/src/study/components/AssembleQuestion.tsx` | assemble_thai / assemble_audio / assemble_word |
| `rn/src/study/components/MatchingQuestionV3.tsx` | matching |
| `rn/src/study/components/MeaningToWritingQuestion.tsx` | meaning_to_writing |
| `rn/src/study/components/SentenceClozeQuestion.tsx` | sentence_cloze |
| `rn/src/study/components/ToneDecisionQuestion.tsx` | tone_decision |
| `rn/src/study/components/WordCard.tsx` | 学卡（`study-learn-detail` 系） |
| `rn/src/study/components/ProgressBar.tsx` / `FeedbackBar.tsx` / `PrimaryButton.tsx` / `questionProps.ts` | 顶栏进度、反馈、按钮、题型公共 props |
| `rn/src/learn/learnFlow.ts` | Learn 状态机（`createLearnFlow / completeLearnStudy / markLearnStudyKnown / completeLearnTest / learnFlowIntroducedCount`） |
| `rn/src/review/reviewQueue.ts` | drill 队列 + 本地重练轮（`createDrillQueue / drillAnswerWrong / drillNextChunk`，`DRILL_MAX_RETRIES=3`） |
| `rn/src/theme.ts` | 主题 token |

**待补齐（屏幕级 TSX，用本规格 §2/§3 直接落地）**：`StudyLandingScreen.tsx`、`StudyScreen(Session).tsx`（含 §3.1 生命周期与 §3.6 结算）、`LearnCompleteView.tsx`、`EmptyStates.tsx`（`study-learn-empty*` / `study-review-empty*` / `session-empty` / `study-learn-blocked` / `study-learn-load-failed`）、`SettingsPanel.tsx`（`study-settings-*`）。

### 8.3 不能从包里拿到的部分（必须外部提供）

| 缺口 | 说明 | 出处 |
|---|---|---|
| 服务端 SRS 参数 | `nextReview / interval / ease / 队列排序` 全在服务端；客户端 0 处时间运算 | 报告 §7 |
| `POST /api/study/session` 响应体 | 客户端不读，结构未知 | 报告 §6.3 |
| 原始 TSX / 样式数值 | 只能从反编译的 style 对象近似复原 | §8.1 |
| 原生签名模块 | `StudyThaiSignature.sign()` 内部算法只在 Mach-O（B 路已逆出 `lower_hex(HMAC-SHA256(11 段))`，实测 200） | 报告 §6.5 |

---

## 9. 验收 checklist（对照原型逐项勾选）

> 用法：`[ ]` → 跑 `prototype/index.html` 逐项核对；不一致处按本规格的生产 testID / 文案修正原型。

### 9.1 落地页
- [ ] 顶栏标题 `landing.title`='背单词'，容器 `study-landing-header`
- [ ] 复习块 `study-review-block`：label='复习'、value=到期数或 `—`、caption 三分支（`{count} 个词到期待复习` / `暂时没有到期的词` / `—`）
- [ ] 学新词块 `study-learn-block`：label='学新词'、value=今日已学或 `—`、caption='今日新词'、有 `fromWordList`（来自「词书」）与 `quotaNotice` 两个可选行
- [ ] CTA `study-landing-review`='开始复习' → `/study/session?mode=review`（带 wordListId 时一并带上）
- [ ] CTA `study-landing-learn`='开始学习' → `/study/session?mode=learn`；额度耗尽时置灰
- [ ] `study-landing-browse`='浏览词书' → `/word-lists/public`
- [ ] due count：无 `wordListId` 走 `/api/study/due-count` 读 **`count`**；有 `wordListId` 读 **`dueReviewCount`**
- [ ] daily-usage 在页面 focus 时刷新（切词书后 `setTick` 重取）

### 9.2 会话生命周期与参数
- [ ] `/study/session` 参数：`mode / questionType / wordListId / retryNonce`；remount key = 四者拼接
- [ ] `resolveStudySessionKind`：`questionType>learn>review>daily`，非法 mode 抛错
- [ ] 先等 uiStore hydrate 再发请求
- [ ] 请求 query 顺序与取值：`questionType? / wordListId? / mode / locale` + `learnOrder`（仅 learn）+ `reviewWriting=0`（仅关时、仅 review）+ `reviewSize` + `reviewMode`（仅 review）；缺 `wordListId` 自动注入 `currentWordListId`
- [ ] `suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`
- [ ] 加载态 `session.loadingQuestions`；数据到位但未开始 → `study-entry` + `study-start-button`
- [ ] 402/requiresPro（learn）→ 付费墙 `'study_learn_pro'`；429 独立分支；其它 → toast `errors.loadFailed` + back

### 9.3 顶栏 / 底栏 / 按钮
- [ ] 顶栏进度条 `progress-section-bar`；learn 计数 `第 {current}/{total} 项`，其它 `已答 {count} 题`
- [ ] `learn-mark-known`（check_circle，label `已掌握，跳过`）→ 挂起 API + toast `suspend.done` + undo
- [ ] `study-settings-button` → 面板含 reviewWriting / reviewMode(normal|drill) / reviewSize(10,15,20) / learnOrder(sequential|shuffle)，drill 非 Pro 时 disabled
- [ ] 退出弹窗：`exitModal.title`='确认退出？'、description=`session.exitConfirm`、`exitModal.continue`='继续学习'、`exitModal.exit`='退出并结算'；`pending>0` 时额外显示 `learn.pending.title`
- [ ] 底栏 `session-footer` / `-host` / `-submit`；`study-skip-link`='这题先跳过'（learn 不显示）
- [ ] SINGLE_ATTEMPT 四型显示 `course-v3-check-inactive` 提交按钮
- [ ] 题卡容器 `course-v3-question-<type>`；反馈区 `course-v3-feedback`；未注册 type 不渲染且不上报

### 9.4 Learn
- [ ] 学卡：`study-learn-detail` / `learn-main-card` / `learn-word-thai` / `learn-word-ipa` / `learn-senses` / `learn-examples` / `learn-parts` / `learn-audio-bar` / `learn-play-word(-slow)` / `learn-favorite` / `learn-detail-sheet` / `learn-shadowing-sheet` / `learn-session-words-sheet` / `learn-revisit-banner`
- [ ] learn 底栏 `learn-bottom-bar`：`learn-session-words` / `learn-brainwash`（洗脑↔停止 + 进度文案）/ 跟读（`learn-` 前缀）/ 主按钮 `feedback-continue-button`='下一词'
- [ ] 状态机常量：`{min:2,max:3}` / `{min:1,max:2}` / 错满 3 次放弃
- [ ] `advance` 六步决策顺序与规格一致（testQueue → 达标+awaitingTest → relearn → 新词 → awaitingTest → null）
- [ ] 「认识」= `markLearnStudyKnown`（不进测验、不推进 studiedSinceTest），带 undo（`unmarkLearnStudyKnown`）
- [ ] 测验只在 **答对** 时 POST；body 无 `isNewWord`；`isCorrect = (wrongCount ?? 0) === 0`；同一 cardKey 只报一次
- [ ] 403 三码行为：`DAILY_NEW_WORD_LIMIT_REACHED`（toast+立刻结算）/ `LEARN_SESSION_EXPIRED`（replace 到 `/study`）/ `SENSE_CARD_UNAVAILABLE`（移除重试队列）
- [ ] 完成页 `study-learn-complete`：`study-learn-complete-result`（'本组完成！'）/ `-stats`（本组学了 N 项 + 今日已学 N 项）/ `study-learn-pending` + `study-learn-retry-pending` / `study-learn-more` / `study-learn-go-review` / `study-learn-back-home`
- [ ] 空态 `study-learn-empty` + `-state` + `-message`，四种 `learnEmptyReason` 的 CTA 对应 `study-learn-empty-browse|settings|switch-wordbook` 与「无 CTA」
- [ ] 阻断态 `study-learn-blocked` + `-state` + `study-learn-blocked-switch-wordbook|back`
- [ ] 失败态 `study-learn-load-failed` + `-state` + `page-error-retry`

### 9.5 Review / 结算
- [ ] 空态四 testID：`study-review-empty-state`、`study-review-go-learn`（→`restartSession('learn')`）、`study-review-empty-current-list`、`study-review-empty-switch-wordbook`；专项另加 `study-review-empty-question-type*` / `study-review-empty-change-question-type`
- [ ] 作答上报：闸门 ①②③④ 顺序一致（无题 / 重练轮 / drill 重试 / 无 questionMeta 都不报）
- [ ] body 含 `isNewWord`；`isCorrect`=本次结果；fire-and-forget + 在飞 Promise 集合
- [ ] 组末：全对→结算；`retryRound===0`→`session-round-complete`；`<3`→本地重练轮；否则→结算
- [ ] 结算：`session-complete` / `session-round-complete`；`course-complete`、`course-complete-score`（正确率% + correct/total + `+xp`）、`course-complete-retry-primary-button`、`course-complete-continue-button`
- [ ] 标签切换：普通 `complete.tryAgain` + `session.backToHome`；重练轮 `roundComplete.retryWrong` + `roundComplete.endStudy`
- [ ] 重练错题（普通路径）= `router.replace` 带新 `retryNonce`（不传错题 id）
- [ ] drill：`study-drill-retrying` / `study-drill-load-error*`；`meta.hasDueReview` 驱动续片；重试上限 3；重试题不上报
- [ ] 通用空态 `session-empty` + `-state` + `session-empty-back`

### 9.6 题型（18 型逐一）
- [ ] 注册表 18 个 snake_case type 全部可渲染（含 `concept_choice` / `audio_to_tone` / `sentence_to_meaning` / `dialogue_reply`）
- [ ] 判分：choice/dialogue 用 `option.isCorrect`；write/cloze/speech 用归一化相等；assemble/word_boundary 用数组顺序相等；tone 用 `expectedToneV3`；writing_check 用 DTW 打分
- [ ] `SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}`
- [ ] `normalizeThaiText`：NFC + `\u0E4D\u0E32→ำ` + 去零宽 + 空白折叠 + trim
- [ ] 缺 meta / wordEntry 的 learn 题被过滤且 warn；未注册 type 走 contractViolation

### 9.7 数据与边界
- [ ] `ui-store`（version 2）默认值：`reviewWriting=true`、`reviewSize='10'`、`reviewMode='normal'`、`learnOrder='sequential'`
- [ ] 会话不写 AsyncStorage；刷新即丢失（原型应显式提示"不可恢复"）
- [ ] 客户端无任何 SRS 计算（grep 无 date/interval/due 计算）
- [ ] 请求签名（若连真实服务端）：11 段 canonical + `X-App-*` 头

---

## 10. 未确认项清单（写实现时可先用"推测"值，但必须标注）

| # | 项 | 现状 | 需要什么 |
|---|---|---|---|
| 1 | `isRoundMode`（`session-round-complete` 判定）的真实语义 | **实测代码 = `localRetryPrompt` state**（`_closure2_slot50`，`L2024930` 区初始化为 `false`；`L2027779–2027780` 置 `true`）。但 `roundComplete.title/wrongCount/allCorrect` 三个 key 在 JS 中**无消费点** → 弹窗文案实际未被渲染（推测由 `roundComplete.correct/wrong` 或数字区块代替） | 真机截图 / 抓包 |
| 2 | 退出弹窗 `onConfirm` 调的 `_closure2_slot134()` | 推测为 `trackAbandoned`，未读透 | 回读 `L2028491` 区 |
| 3 | `audio-to-chinese`（听音辨义）对应的 `question.type` | 注册表无 `audio_to_meaning`；推测服务端发 `audio_to_thai` | 抓 `GET /api/study/session/v3` |
| 4 | `learnOrder=sequential\|shuffle` 的服务端语义 | 客户端只透传 | 抓包 |
| 5 | `learnKind`（认识/不认识）是否上报 | **不在**任何 POST body（`L2026416`/`L2026704` 均无） | — |
| 6 | `filterWrongList` 的去重 Set 语义 | 推测 = 已计入 / 已挂起词 | 回读 `L2027256` |
| 7 | 连对奖励计数（`L2026361–2026374`） | 自增但消费点未追 | 回读 |
| 8 | `POST /api/study/session` 响应体结构 | 客户端不读 | 抓包 |
| 9 | `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 触发条件 | 仅见客户端处理 | 抓包 |
| 10 | `switchDrillToNormal` 的 Pro 判定函数 `isDrillProExpired` 内部字段 | 见 `L2024114–2024136`，未逐行核 | 回读 |
| 11 | 结算页 `xpEarned` 业务含义 | 本地 `Math.round((Date.now()-startTs)/1000)`，疑为"用时秒数"当 XP 占位 | 真机核对 |
| 12 | `study-review-source` 的文案 key | 见到 `review.sourceCourse`，完整分支未展开 | 回读 `L2030237` 区 |
| 13 | `study-progress-in-content` 的显示条件 | 见到 testID `L2030039`，条件未展开 | 回读 |
| 14 | 原型内部 testID 与生产 testID 的差异（`learn-next` vs `feedback-continue-button` 等） | 原型自命名 | 按 §7 对齐 |
| 15 | `rn/` 的屏幕级 TSX（Landing / Session / Complete / Empty / Settings） | **尚未生成**（截至本规格写就时只有 components + 逻辑） | 按 §2/§3 落地 |

---

*文档版本：2026-12-17 · 依据 `decomp/A/decompiled.js`（StudyThai.ai 1.0.16 / build 258 / Hermes v96）· 生成者：UI 重建 C 路（界面/按钮/参数/题型规格）*
