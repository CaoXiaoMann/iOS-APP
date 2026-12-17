# EVIDENCE.md — Review/复习 证据清单（第 2 轮 B2）

源文件：`/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行，hermes-dec 0.1.8 输出，Hermes bytecode v96）。
所有行号均已用 `sed -n '<N>p'` 回读校验；`✅` = 已回读确认，`⚠️` = 区间边界为推断（内容正确但首尾可能差 1–3 行）。
配套原文：`snippets/*.txt`（11 个，含绝对行号头）。

---

## E1. 端点 / URL 常量

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E1.1 | 会话主接口（v3） | `2024213` | ✅ | `r1 = '/api/study/session/v3';`（`currentWordListPath` 包装，`apiClient.get`） |
| E1.2 | 会话基础串前缀 | `2024042` | ✅ | `r0 = '/api/study/session/v3?';` |
| E1.3 | 到期数接口 | `2022908` | ✅ | `r3 = '/api/study/due-count';` |
| E1.4 | 逐题进度上报（旧版 v1 路径） | `2026416` | ✅ | `r5 = '/api/study/session';`（`apiClient.post`） |
| E1.5 | 挂起/取消挂起（标已掌握） | `1984997` / `1985011` / `1985121` | ✅ | `r0 = '/api/study/suspended-words';`（POST `action:'suspend'|'undo'`）、`'/api/study/suspended-words/'` + `encodeURIComponent(id)` |
| E1.6 | 已学词表 | `1982097` | ✅ | `r0 = '/api/study/learned?';`（`filter`,`page`,`limit`） |
| E1.7 | 每日用量 | `949655` | ✅ | `r0 = '/api/study/daily-usage';` |
| E1.8 | 路由：登录落地页 → 会话 | `2023106` 附近 `2023082`–`2023110` | ⚠️ | `pathname:'/study/session'`，`params:{mode}`（`goSession`） |
| E1.9 | 路由：仪表盘 → 复习 | `1407221` | ✅ | `r0 = '/study/session?mode=review';` |
| E1.10 | 路由：学习页 → 学习 | `1406036` | ✅ | `r0 = '/study/session?mode=learn';` |
| E1.11 | `currentWordListId` 参数名 | `935219` | ✅ | `r2 = 'currentWordListId';` → `_closure1_slot0`（导出为 `CURRENT_WORD_LIST_PARAM`） |

## E2. 会话请求构造（复习）

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E2.1 | 基础 params（questionType/wordListId/mode/locale） | `2024014`–`2024036` | ✅ | `sp.set('questionType', …)`（2024014-2024020）、`sp.set('wordListId', …)`（2024022-2024026）、`sp.set('mode', …)`（2024028-2024032）、`sp.set('locale', …)`（2024033-2024036） |
| E2.2 | 设置串 `settingsQuery` 定义 | `2024137`–`2024178` | ✅ | 见 `snippets/01` |
| E2.3 | 书写题开关 → `reviewWriting=0` | `2024148` | ✅ | `r3 = '&reviewWriting=0';` `if(!r0) goto 60`（`r0 = uiStore.reviewWriting`）；case 56 `r3 = ''` |
| E2.4 | 复习模式/题数 → `reviewSize`+`reviewMode`（仅 mode=review） | `2024161`-`2024165` | ✅ | `r5 = '&reviewSize='; r1 = '&reviewMode='; r1 = concat(r8, r1, r7)`（`r8=reviewSize, r7=reviewMode`） |
| E2.5 | 新词顺序（仅 mode=learn） | `2024176` | ✅ | `r1 = '&learnOrder=';` |
| E2.6 | 合成请求 & 调用 | `2024182`–`2024250` | ✅ | 见 `snippets/01` |
| E2.7 | `suppressPaymentRequired` 计算 | `2024233` | ✅ | `r0['suppressPaymentRequired'] = r4;`（`r4 = mode==='learn' || (mode==='review' && !!X)`） |
| E2.8 | 无 wordListId → `withCurrentWordList` 兜底当前词书 | `2024242`–`2024250` | ✅ | `r0 = withCurrentWordList; r0 = r0(get)` / else `get(null)` |
| E2.9 | `currentWordListPath` 实现 | `934928`–`934959` | ✅ | `URLSearchParams(a1)`；`if(!r4) goto 64` → `set(CURRENT_WORD_LIST_PARAM, r4)`；`path + '?' + qs` |
| E2.10 | `withCurrentWordList` / 未订阅重试 | `934964` / `934818`–`934906` / `934787` | ✅ | `ensureLoaded()` → `fn(state)`；catch→`isCurrentWordListNotSubscribed`→`reset()`+重试一次 |

## E3. 到期数（due）

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E3.1 | `/api/study/due-count` → `count` | `2022908` / `2022924` | ✅ | `r1 = r0.count;` → `_closure2_slot3(count)` |
| E3.2 | 仅当无 `wordListId` 才请求 due-count | `2022892`–`2022894` | ✅ | `case 0: r1 = _closure2_slot0; if(r1) { _fun73297_ip = 88; }`（有 wordListId 直接 return undefined） |
| E3.3 | 有 `wordListId` → 词书详情 `dueReviewCount` | `2023026` | ✅ | `r1 = r1.dueReviewCount;` → `_closure2_slot6` |
| E3.4 | 失败日志 | `2022960`/`2023062` 区间 | ⚠️ | `'Due count load failed'`、`'Word list detail load failed'`（`studyLogger.warn`） |
| E3.5 | 空/未知态文案键 | `2023118` / `2023136` | ✅ | `'landing.review.none'`、`'dashboard:today.valueUnavailable'` |
| E3.6 | 非词汇复习的 dueCount（勿混） | `2074155` | ✅ | `r4 = r4.dueCount;`（`useIpaTraining().progressStats`，字母训练） |

## E4. 页面链 / sessionKind

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E4.1 | `StudySessionScreen` 读 params | `2031375`–`2031395` | ✅ | `r0.questionType / r0.retryNonce / r0.wordListId / r0.mode` |
| E4.2 | `resolveStudySessionKind` 全逻辑 | `2032241`–`2032283` | ✅ | `questionType→'focus'`；`mode==='learn'→'learn'`；`'review'→'review'`；`undefined→'daily'`；否则 `throw Error('未知的背单词会话 mode: '+mode)`（`2032261` 起） |
| E4.3 | remount key = `questionType|wordListId|mode|retryNonce` | `2031427`–`2031436` | ✅ | `concat(r20,r19,r18,r17,r16,r15,r14,…)`，分隔符 `'|'` |
| E4.4 | 组件体（7,622 行） | `2023751`–`2031372` | ✅ | `Original name: StudySessionScreenInner` |
| E4.5 | 落地页组件 | `2022752`–`2023483` | ✅ | `Original name: StudyLandingScreen` |
| E4.6 | 结果页组件 | `2032034`–`2032183` | ✅ | `Original name: StudySessionResult`（消费 `xpEarned` `2032041`/`2032061`） |

## E5. 答题判分与上报（`handleAnswer`）

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E5.1 | 入口 | `2026188`–`2026189` | ✅ | `Original name: handleAnswer` / `_fun73385` |
| E5.2 | 响应耗时 | `2026190`–`2026197` | ⚠️ | `Date.now() - _closure2_slot86.current` → `responseTimeMs` |
| E5.3 | 本组计数 ref | `2024994` / `2026241` / `2026249` | ✅ | `var _closure2_slot61 = r0;`（`{answered, correct}`）、`answered + 1`、`correct + 1` |
| E5.4 | 错答 + 无 drill 队（普通模式）时的本地分支 | `2026229`（`isDrillRetry` 调用）/ `2026254`–`2026271` | ✅ | `if(isCorrect) skip; if(!slot91) skip; if(drillQueue.current) goto 272; else slot43(prev => [...prev, currentQuestion])` —— `_closure2_slot42/slot43` = **第二个 `useState([])` 数组（本地追加题队列）**，声明在 `2024879`–`2024881` 区间（`useState([])`）；**不属于 SRS**。语义待进一步确认（推测：普通模式下把答错的题在本轮内再追加一次，即「错题重练」的本地实现）⚠️ |
| E5.5 | drill 错题：再次 → `drillAnswerWrong` | `2026282` | ✅ | `r9 = r6.drillAnswerWrong; …` |
| E5.6 | 埋点 payload（含 `isRetryRound`/`appearanceCount`） | `2026213`–`2026235` | ⚠️ | `r5['isRetryRound'] = r8;`（`r8 = _closure2_slot44 > 0`） |
| E5.7 | **进度上报 endpoint** | `2026416` | ✅ | `r5 = '/api/study/session'; r7 = r7.bind(r8)(r5, r6);`（`apiClient.post`） |
| E5.8 | 上报 body 字段 | `2026403`–`2026414` | ✅ | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` |
| E5.9 | 上报失败仅 warn（乐观） | `2026420` 起 `catch` | ⚠️ | `.catch(fn)`；403 + `'SENSE_CARD_UNAVAILABLE'` 特判（`2026490` 附近） |
| E5.10 | questionMeta 缺失保护 | `2026290`–`2026298` | ⚠️ | warn `'questionMeta not found for progress sync'` |

## E6. 推进 / 组末结算

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E6.1 | `handleNext` | `2027879`–`2027880` | ✅ | `Original name: handleNext` / `_fun73443` |
| E6.2 | 队列末 → index++ 触发结算 | `2027986`–`2028005` | ⚠️ | `if(!(next < questions.length)) → _closure2_slot40(prev=>prev+1); slot48.current=false` |
| E6.3 | 结算 UI | `2031130`–`2031320` | ✅ | `snippets/08` |
| E6.4 | `testID` 区分整组/整轮 | `2031165` / `2031168` | ✅ | `'session-complete'` / `'session-round-complete'` |
| E6.5 | 结算按钮文案 | `2031218` / `2031298` | ✅ | `'roundComplete.endStudy'` / `'roundComplete.retryWrong'`（非轮模式：`'session.backToHome'` / `'complete.tryAgain'`） |
| E6.6 | 重练错题 = 重发同一 session 请求 | `2031207`–`2031262` | ✅ | `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce:String(Date.now())})` |
| E6.7 | `xpEarned` prop | `2031200` | ✅ | `r15['xpEarned'] = r22;`（本地计时合成） |
| E6.8 | 空到期态 | `2029651` / `2029674` / `2029686` / `2029709` / `2029742` | ✅ | `study-review-empty-current-list` / `study-review-empty-state` / `review.emptyTitle` / `study-review-go-learn` / `study-review-empty-switch-wordbook` |

## E7. 刷题模式（drill）算法（客户端唯一「类算法」代码）

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E7.1 | 选项常量 & 重试上限（区间起点 1462542=REVIEW_SIZE_OPTIONS；DRILL_MAX_RETRIES=1462554） | `1462542`–`1462555` | ✅ | `['10','15','20']`、`'10'`、`['normal','drill']`、`'normal'`、`['sequential','shuffle']`、`'sequential'`、`3`（导出名见 `1462322`–`1462393`：`REVIEW_SIZE_OPTIONS`/`DEFAULT_REVIEW_SIZE`/`REVIEW_MODE_OPTIONS`/`DEFAULT_REVIEW_MODE`/`DEFAULT_LEARN_ORDER`/`DRILL_MAX_RETRIES`） |
| E7.2 | `createDrillQueue` | `1462414`–`1462429` | ✅ | `{carry:[], retries:new Map(), exhausted:false}` |
| E7.3 | `isDrillRetry` | `1462431`–`1462437` | ✅ | `q.retries.has(id)` |
| E7.4 | `drillAnswerWrong` | `1462440`–`1462488` | ✅ | `n = retries.get(id) ?? 0; if (n >= DRILL_MAX_RETRIES) return q;` 否则 `retries.set(id, n+1)` + `carry: [...q.carry, id]` |
| E7.5 | `drillNextChunk` | `1462489`–`1462541` | ✅ | 有新题：`{state:{...q,carry:[]}, append:[...next,...q.carry]}`；无新题：`{state:{...q,carry:[],exhausted:true}, append:[...q.carry]}` |
| E7.6 | `isDrill` 判定（只有 review+drill 才建队） | `2024464`–`2024478` | ✅ | `mode==='review' && useUiStore.getState().reviewMode==='drill'`（`'drill'` 常量 `2024481`） |
| E7.7 | `drillQueueRef.current = isDrill ? createDrillQueue() : null` | `2024502`–`2024523` | ✅ | `createDrillQueue` 调用点 `2024512` |
| E7.8 | `continueDrill` 生成器 | `2027934`–`2028236`；具名 `2028237` | ✅ | `snippets/04` |
| E7.9 | 刷新分片：再拉一次 `/api/study/session/v3` | `2028065` 附近（`_closure2_slot30()` = fetchSession） | ⚠️ | `await Promise.all(_closure2_slot64.current)` → `await fetchSession()` |
| E7.10 | 续片条件 `meta.hasDueReview && questions.length>0` | `2028017` | ✅ | `r14 = r11.hasDueReview;` `r14 = r15 > 0`（questions.length） |
| E7.11 | 追加题目 & 合并 questionMeta/vocabulary/session | `2028102` / `2028124` / `2028160`–`2028200` | ⚠️ | `drillNextChunk` 调用点 `2028102` |
| E7.12 | Pro 过期回退 | `2024114`–`2024136` | ✅ | `setReviewMode('normal')` + toast `'settings.reviewMode.proExpired'` + `restartSession('review', true)` |

## E8. 设置项存储（zustand persist）

| # | 事实 | 行号 | 校验 | 原文摘录 |
|---|---|---|---|---|
| E8.1 | 默认值 | `1461892`–`1461905` | ✅ | `{'reviewWriting': true, 'reviewSize': DEFAULT_REVIEW_SIZE, 'reviewMode': DEFAULT_REVIEW_MODE, 'learnOrder': DEFAULT_LEARN_ORDER, …}` |
| E8.2 | 持久化字段白名单 `partialize` | `1461858`–`1461888` | ✅ | 含 `reviewWriting/reviewSize/reviewMode/learnOrder`（`1461868`–`1461875`） |
| E8.3 | 修改器 | `1462109` / `1462124` / `1462134` / `1462143` | ✅ | `toggleReviewWriting` / `setReviewSize` / `setReviewMode` / `setLearnOrder` |
| E8.4 | 取值合法性校验 | `1462357` / `1462365` | ✅ | `isReviewSizeOption`（`['10','15','20']`）/ `isReviewModeOption`（`['normal','drill']`） |
| E8.5 | 设置面板 hook（含 Pro 门禁） | `1800865`–`1800913` | ✅ | `useReviewSessionSettings`：`useSubscription().requirePro` + `useUiStore` 读写 |
| E8.6 | 设置项定义（键名/testID） | `1800362`–`1800425` | ✅ | `{'kind':'toggle','key':'reviewWriting'}`（`1800362`）、`{'kind':'choice','key':'reviewMode'}`（`1800376`，drill 选项 `1800391`）、`{'kind':'choice','key':'reviewSize'}`（`1800410`，options 来自 `REVIEW_SIZE_OPTIONS` `1800420`） |

## E9. 反证 / 阴性结论（SRS 不在客户端）

| # | 检查 | 命令 / 行号 | 校验 | 结果 |
|---|---|---|---|---|
| E9.1 | `intervalDays|intervalHours|easeFactor|repetitions|srsStage|boxLevel|nextReviewAt|fsrs|sm2|SM-2` | `rg` 全文件 | ✅ | **0 命中** |
| E9.2 | `86400000/86400` 全部命中 | `592946`(ms 常量表)、`667831`(timeago/ms 常量)、`716208`(PostHog refill 上限)、`734049`(PostHog `_sessionMaxLengthSeconds`)、`1468816`(音频缓存 TTL 24h)、`1818401`(倒计时 days/hours) | ✅ | 与 SRS 无关（音频缓存/PostHog/展示倒计时） |
| E9.3 | `nextReview` 全部命中 | `1983114`、`1983392`、`2106604`、`2106871` | ✅ | 全是读服务端响应字段 `r5.nextReview` / `r6.nextReview`，紧跟 `=== null` 兜底，无算术 |
| E9.4 | `hasDueReview` | `2028017` | ✅ | 全文件唯一 1 处，仅刷题续片判断 |
| E9.5 | 本地通知/提醒调度 | `expo-notifications`、`scheduleNotificationAsync`、`cancelScheduledNotification` | ✅ | **0 命中**（「SRS 会提醒你复习」只是 toast 副标题，见 E9.6） |
| E9.6 | `toast.srsReminder` 唯一用途 | `1456976` | ✅ | `r0['savedSubtitle'] = t('toast.srsReminder')`（Cap Snap 保存到生词本成功提示） |
| E9.7 | `masteryLevelOf` / `isDueReview` 属于字母训练 | `2077208`–`2077241` / `2077244`–`2077263`；消费 `2076601`（`mastery-grid-due-*`） | ✅ | 阈值 80/50/20 分档 + `isDue && !skipTraining && mastery<100`，作用于 `useIpaTraining` 的字母/发音数据 |
| E9.8 | 词汇「掌握」只由服务端 + 手工标记决定 | `1982097`（`/api/study/learned?filter=`）、`1984944`–`1985032`（suspend/unsuspend） | ✅ | 客户端只做 filter 展示与手动标掌握 |
| E9.9 | `earlyReview.*` 死文案 | i18n 定义 `701875`–`701878`（zh `701877`/`701878`）；`rg 'earlyReview|startEarlyReview|nextReviewTime'` 仅命中 i18n 字典行 | ✅ | 代码 0 引用 → 本版本无「提前复习」入口 |
| E9.10 | 无 `early` 请求参数 | `rg "early|Early"` 仅命中 React/RN 报错串与 RevenueCat 字典 | ✅ | 服务端无提前复习参数暴露 |
| E9.11 | 埋点字段无 SRS 参数 | `792147`/`792187`/`792239`/`792281`/`792346`/`792406` | ✅ | 只有 `session_id/mode/question_type/is_correct/response_time_ms/appearance_count/is_retry_round` 等 |

## E10. i18n 原文（zh，节选；均回读确认）

| 键 | 原文 | 行号 |
|---|---|---|
| `study.settings.reviewWriting` | `{label:'复习包含书写题', description:'复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。修改从下一组题开始生效。'}` | `701834` ✅ |
| `study.settings.reviewMode` | `{label:'复习模式', description:'普通模式：每组做完先练错题、看结算，再手动进下一组。刷题模式（Pro）：把到期的词一口气连续复习完，中途不停，错题穿插在后面再出。修改从下一组题开始生效。', normal:'普通模式', drill:'刷题模式 · Pro', proExpired:'刷题模式需要 Pro，已切回普通模式'}` | `701836` ✅ |
| `study.settings.reviewSize` | `{label:'每组题数', description:'每组复习出多少题，两种模式都按这个数。修改从下一组题开始生效。'}` | `701838` ✅ |
| `study.exitModal` | `{title:'确认退出？', description:'退出后将结束本次学习并显示结算', progressSaved:'当前学习进度将被保存为本次成绩', continue:'继续学习', exit:'退出并结算'}` | `701869` ✅ |
| `study.roundComplete` | `{title:'第一轮完成！', correct:'正确', wrong:'错误', wrongCount:'有 {count} 道题答错了，是否重新练习？', allCorrect:'全部答对，继续保持！', endStudy:'结束学习', retryWrong:'重练错题'}` | `701875` ✅ |
| `study.earlyReview` | `{title:'太棒了！暂无到期复习', nextReviewTime:'最近复习时间：{time}', backToWordList:'返回词书', backToHome:'返回首页', startEarlyReview:'提前复习 {count} 个词', timeNow:'现在', timeLater:'稍后', timeMinutes:'{minutes} 分钟后', timeHours:'{hours} 小时后', timeDays:'{days} 天后'}` | `701877` ✅ |
| `study.session` | `{exitTitle:'退出复习', exitConfirm:'已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。', …, dailyReview:'每日复习', loadingQuestions:'加载题目中...', skipQuestion:'这题先跳过', answeredCount:'已答 {count} 题'}` | `701881` ✅ |
| `study.review` | `{title:'复习', sourceCourse:'课程 · L{level} U{unit}', emptyTitle:'暂时没有到期的词', goLearn:'去学新词'}` | `701907` ✅ |
| `dashboard.today.review` | `{dueCaption_one:'个词到期待复习', dueCaption_other:'个词到期待复习', empty:'今天没有要复习的', cta:'去复习'}` | `701971` ✅ |
| `learnedWords.unsuspendDoneReview` / `…New` | `'已取消，会重新进入复习'` / `'已取消，这个词回到新词'` | `701446` ✅ |
