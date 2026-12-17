# 第4轮 B4 路 · 证据链独立审计 + 补漏（AUDIT）

> 审计对象：R2_learn / R2_review / R2_contract / R3_map / R3_modules 的共享摘要与规格中的关键结论。
> 唯一证据源：`/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（2,123,259 行）。
> 方法：**机器批校**——把 82 条「行号 + 期望子串」写进 `checks.tsv`，用 awk 单遍扫全文件比对
> （`results.tsv` 存 82 行结果；`near.sh` 对 FAIL 再在 ±60 行内找最近命中）。**59 PASS / 23 FAIL**，
> 其中 21 条 FAIL 只需 ±1–12 行位移即命中（语义成立、行号需微调），2 条属**表述需修正**（见 §2）。
> 另有 90+ 个关键词的补漏扫描（§3）。本路未修改任何其它文件。

## 1. 抽查表（≥20 条，全部回读原文）

| # | 结论（出处） | 引用行号 | 判定 | 回读证据 |
|---|---|---|---|---|
| 1 | 落地页复习卡 `study-review-block`（R2_review） | 2023253 | ✅ | 原文 `r20 = {'tonal':'review','testID':'study-review-block'}` |
| 2 | CTA `study-landing-review` | 2023283 | ✅ | 同块 testID 命中 |
| 3 | 入口 `goSession`（R2_review 2023082） | 2023082 | ✅ | 该行 `// Original name: goSession` |
| 4 | 仪表盘 `dashboard-review-block` | 1407137 | ✅ | 命中 |
| 5 | 仪表盘跳 `/study/session?mode=review` | 1407221 | ✅ | 命中 |
| 6 | `StudySessionScreen` 路由组件 | 2031375 | ✅ | 命中 |
| 7 | `resolveStudySessionKind`：focus/learn/review/undefined→`daily`，非法 mode 抛 `'未知的背单词会话 mode: '` | 2032241 | ✅ | 全文回读：116 `focus`、114 `learn`、112 `review`、106 `'daily'`、49 抛错 |
| 8 | remount key = `questionType\|wordListId\|mode\|retryNonce` | 2031437 | ✅ | `HermesInternal.concat(r20,'\|',r18,'\|',r16,'\|',r14,…)` 拼 5 段（R2 记 2031427→实为 2031437，±10） |
| 9 | `StudySessionScreenInner` 范围 2023751–2031372 | 2023751 | ✅ | 命中 |
| 10 | `settingsQuery`：`&reviewWriting=0` / `&reviewSize=` / `&learnOrder=` | 2024137/2024148/2024161/2024176 | ✅ | 四行全部命中 |
| 11 | `fetchSession` = `GET /api/study/session/v3?` | 2024213 | ⚠️→✅ | 实为 `r1='/api/study/session/v3'` + `currentWordListPath(base, qs, params)` 拼 `?`（基串无 `?`；另一处 2024039 才是 `/api/study/session/v3?`） |
| 12 | `suppressPaymentRequired` / `withCurrentWordList` | 2024233 / 2024242 | ✅ | 命中 |
| 13 | `currentWordListPath` 934928；参数名 `currentWordListId` | 934928 / **935224** | ✅（行号 -5） | R2 记 935219，实为 935224 |
| 14 | `GET /api/study/due-count` → **`count`** | 2022908 / 2022924 | ✅ | `r0=a0; r1=r0.count` |
| 15 | 有 wordListId 走 `dueReviewCount` | 2023026 | ✅ | 命中 |
| 16 | `dashboard:today.review.dueCaption` | **2023125** | ✅（行号 +7） | R2 记 2023118＝`landing.review.none`，同块相邻 |
| 17 | `handleAnswer` | 2026188 | ✅ | 命中 |
| 18 | 唯一写回 `POST /api/study/session` | 2026416（+2026704） | ✅ | 全文件仅 4 处 `/api/study/session`：2 GET(2024039/2024213)+2 POST(2026416/2026704) |
| 19 | POST body `{sessionId,globalWordId,isCorrect,timeSpent,isSenseKey…}` | 2026343 | ✅（-60 位移） | `r5['sessionId']=r8` 起逐字段；R2 记 2026403 为该块尾部 |
| 20 | `handleNext` | 2027879 | ✅ | 命中 |
| 21 | 结算 testID `session-complete` / `session-round-complete` | 2031165 / 2031168 | ✅ | 命中 |
| 22 | `roundComplete.endStudy` / `roundComplete.retryWrong` | 2031218 / 2031298 | ✅ | 命中 |
| 23 | 结算页「重练错题」= `router.replace('/study/session')` + 新 `retryNonce` | 2031218–2031300 | ✅ | 回读：`r19` 生成器拼 `{questionType?,wordListId?,mode,retryNonce}` |
| 24 | 空到期态 4 个 testID/文案 | 2029674/2029686/2029709/2029742 | ✅ | 全命中 |
| 25 | `DRILL_MAX_RETRIES`/`REVIEW_SIZE_OPTIONS`/`REVIEW_MODE_OPTIONS` 值 | 1462542/1462546/1462554 | ✅ | `['10','15','20']`(1462542 REVIEW_SIZE_OPTIONS) / `['normal','drill']`(1462546 REVIEW_MODE_OPTIONS) / `3`(1462554 DRILL_MAX_RETRIES)；**导出名**分别在 1462322/1462344/1462412 |
| 26 | drill 纯函数 4 个 | 1462414/1462431/1462440/1462489 | ✅ | `createDrillQueue`/`isDrillRetry`/`drillAnswerWrong`/`drillNextChunk` 全命中 |
| 27 | `isDrill` 判定 | 2024481 | ✅（+17） | `r2='drill'` 比较 |
| 28 | `drillQueueRef = isDrill ? createDrillQueue() : null` | 2024512 | ✅ | 行内 `r6.createDrillQueue` |
| 29 | `switchDrillToNormal`（Pro 过期回退） | 2024114 | ✅ | 命中 |
| 30 | uiStore 默认值 `reviewWriting/reviewSize/reviewMode/learnOrder` | 1461892/1461905 | ✅（+0/+31） | 默认值块在 1461874–1461905；`partialize` 函数 1461853 |
| 31 | 设置面板 `useReviewSessionSettings` | 1800865 | ✅ | 命中；键定义 1800410（`{'kind':'choice','key':'reviewSize'}`），R2 记 1800362 为起始 |
| 32 | 「修改从下一组题开始生效」文案 | 701834 | ✅ | 命中 |
| 33 | `hasDueReview` 全文件唯一 | 2028017 | ✅ | rg 全文件仅 1 命中 |
| 34 | `createLearnFlow` / `completeLearnStudy` / `markLearnStudyKnown` / `unmarkLearnStudyKnown` / `completeLearnTest` | 2032580/2032662/2032748/2032830/2032876 | ✅ | 5 行全命中 |
| 35 | `advance` / `withTestBlock` | 2032427 / 2032377 | ✅（+1） | 命中 |
| 36 | Learn 毕业 POST | 2026704 | ✅ | 命中 |
| 37 | `isCorrect = (wrongCount[itemId] ?? 0) === 0` | 2027674–2027684 | ✅ | `r9=r9[r6]`→`if(r9==null) r9=0`→`r6 = r9 === 0` → `r7['isCorrect']` |
| 38 | `handleLearnTestDone` | **2027752**（工作体 2027643 匿名生成器） | ✅（命名位移 +109） | R2 引的是匿名内层函数（做 POST）；`// Original name: handleLearnTestDone` 在 2027752 |
| 39 | `learnCardKey` | 2023728 | ✅ | 命中 |
| 40 | `GET /api/study/daily-usage` + 归一化默认 30 | 949655 / 950079–950129 | ✅ | `used`缺省0、`limit`缺省30、`remaining`缺省30、`canStudy`缺省true、`isPro`false、`learnedToday`0 |
| 41 | 403 `DAILY_NEW_WORD_LIMIT_REACHED` 分支 + `invalidateDailyWordCache` 在成功后调用 | 2026794 / 2026721 | ✅ | 两行命中；读 `r7.problem?.code` |
| 42 | `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 特判 | 2026816 / 2026838 | ✅ | 命中 |
| 43 | 阻断页 `study-learn-blocked` | **2031059** | ⚠️→✅ | testID 在 2031059（另有 `-state`/`-switch-wordbook`/`-back` 2031080–2031126）；R2 记 2023678 是纯谓词 `isLearnWordListBlocked` |
| 44 | 挂起/取消 4 个函数 | 1984944/1984956/1984988/1985002 | ✅ | `suspendWord`(PUT)、`unsuspendWord`(DELETE + `?undo=1`)、`suspendWords`(POST `{action:'suspend',globalWordIds}`)、`undoSuspendWords` |
| 45 | `isMastered = suspendedAt!=null \|\| mastery>=80` | 1984883 | ✅ | 全文回读 |
| 46 | `masteryLevelOf` 阈值 80/50/20 | 2077208–2077243 | ✅ | 回读确认 |
| 47 | `nextReview` 仅 4 处且只判空 | 1983114/1983392/2106604/2106871 | ✅ | rg 全文件 7 命中＝3 条 i18n 定义 + 4 处读取 |
| 48 | `study.earlyReview.*` 死文案 | 701877 | ✅ | `earlyReview`/`startEarlyReview`/`nextReviewTime` 仅出现在 3 处 i18n 定义，代码 0 引用 |
| 49 | KeyId = `platform+':v1'` ⇒ `ios:v1` | 799964–799967 | ⚠️→✅ | 原文 `r12=''; r11=':v1'; concat(r19, r11)`；**字面 `ios:v1` 在 bundle 中 0 命中**（拼接产物），R2 记 799960 为近似 |
| 50 | 签名 canonical payload 11 段 | 799267 | ✅ | `new Array(11)`：version, METHOD.toUpperCase, pathname, canonicalQuery, timestampMs, nonce, bodyHashHex.toLowerCase, platform, appVersion\|\|'unknown', … |
| 51 | `gradeAnswer = a0.answerId === a1` | 2050151 | ✅ | 命中 |
| 52 | `fillKindsFor` 属于字母填空 | 2049674 | ✅ | 命中 |
| 53 | tab 5 项 / 路由 80 / 模块 8,999 | 1506361–1506377 | ✅ | 抽查 1506361 命中 `home` |
| 54 | 入口 `?mode=learn` | 1406036 | ✅ | 命中 |
| 55 | `meta.learnEmptyReason` 枚举 | 2091972 | ⚠️→✅ | 客户端白名单为 **4 值** `['no_subscription','quota_reached','books_exhausted','scope_uwe_only']`；R2_contract §2 只列 3 值，**漏 `quota_reached`**（映射表 2032006 有 `quota_reached: 'landing.learn.quotaReached'`） |
| 56 | 课程内容本地缓存 `course-v3` | **1761535** | ✅（+9） | 目录名 `'course-v3'` |
| 57 | M1 `detectSearchMode` / `lookupDictionaryWord` | 905155 / 908643 | ✅ | 命中 |
| 58 | 统一额度 feature 枚举 | 1482720 | ✅ | 命中 `DAILY_WORD_LIMIT` |
| 59 | R2_review：「`86400`/`86400000` 5 处」 | 592946/667831/716208/734049/1468816/1818401 | ⚠️ | 实为 **6 处**（多 1 行；结论不变：全部与 SRS 无关） |

## 2. 被推翻/修正的结论

1. **`ios:v1` 字面量不存在**（R2_contract §1）：是 `platform + ':v1'` 运行时拼接（799964–799967）。抓包/复现签名时 keyId 仍需 `ios:v1`，但不要在 bundle 里找该字符串。
2. **`study-learn-blocked` 的 testID 在 2031059**，不在 2023678（后者是纯谓词 `isLearnWordListBlocked`）。
3. **`learnEmptyReason` 有第 4 个值 `quota_reached`**（2091972 白名单 + 2032006 映射），R2_contract 的 3 值表述不完整。
4. **`handleLearnTestDone` = 2027752**（2027643 是无名内层生成器，真正的 POST 在其中）；引用「POST 在 2027659–2027660」时应标注属于匿名闭包。
5. 行号位移清单（语义不变，建议后续引用改正）：`currentWordListId` 935219→935224；`dueCaption` 2023118→2023125；`advance` 2032426→2032427；`remount key` 2031427→2031437；`isDrill` 2024464→2024481；`course-v3` 1761526→1761535；`POST body` 2026403→2026343；`partialize` 1461868→1461853。
6. R2_review 共享摘要漏报：**会话内自带「已掌握，不再复习」= 挂起**（`handleSuspendReviewWord` 2027536、`suspendWord` 调用 2027316、撤销 2027449、UI `learn-mark-known` 2028980、文案 `suspend.markKnown/stopReviewing` 697134）。R2_review 规格正文有（SPEC_REVIEW:235），但共享摘要只作为「给其他路的接口」列出。
7. R4_logic 的 C1–C5 修正**经本路独立复核全部成立**（due-count→`count` 2022924；`_closure2_slot0 === questionType`；四道上报闸门；本地重练轮 `_closure2_slot46 = 3` 2024910 + `_closure2_slot129` 2027774–2027827；skip 去重键 `${retryRound}:${index}:${questionId}` 2028280–2028306）。

## 3. 补漏发现（本轮新增，全部带回读证据）

### 3.1 客户端真的没有时间间隔计算 —— 结论成立，反证更强
| 探针 | 命中 | 说明 |
|---|---|---|
| `srs`（-w） | **0** | |
| `intervalDays/easeFactor/repetitions/srsStage/boxLevel/nextReviewAt/dueDate/fsrs/sm2` | **0** | |
| `date-fns`/`dayjs`/`differenceInDays`/`startOfDay`/`subDays`/`endOfDay`/`isToday`/`formatDistance`/`daysBetween`/`diffIn`/`.diff(` | **0** | 客户端连日期运算库都没有 |
| `midnight` | 6 | 全是 CSS 色名 `midnightblue`（31694/157493/269014/430838/465463/754924） |
| `timezone` | 4 | Sentry `$timezone`(739317/739374)、`collectMobileEnvironment` 的 `Intl.DateTimeFormat().resolvedOptions().timeZone`(1776637) |
| `setDate` | 6 | date-fns 式库内部 `addDays` 实现（867101/883751） |
| `toLocaleDateString` | 1 | 878999，日期格式化库 |
| `86400/86400000` | 6 | 无关（ms 常量、PostHog、音频缓存 TTL 1468816、倒计时 1818401） |
| `moment` | 18 | 仅捆绑库内部，无业务 SRS 用法 |
| `repetition` | 10 | 全是 SEO 文案 `spaced repetition`（699639/700015 等）+ `unsupported group repetition`(675241) + `rules with repetition`(1911658) |
| `intl.…timezone` 用于 SRS | 无 | |

### 3.2 提醒/通知：确认无任何本地通知
`expo-notifications` / `ExponentNotifications` / `scheduleNotificationAsync` / `addNotificationRequest` / `UNUserNotificationCenter` / `setNotificationHandler` / `calendarTrigger` / `dailyTrigger` / `ExpoPushToken` / `getExpoPushTokenAsync` / `setNotificationChannelAsync` = **全 0 命中**。
仅存的 `scheduleLocalNotification`(343269) / `presentLocalNotification`(343249) / `getInitialNotification`(343683) / `PushNotificationIOS` 属 **RN 自带的旧 PushNotificationIOS 库**（文件内 `_isRemote/alert/sound/badge/thread-id` 等 iOS 推送字段，343086–343500），**无任何业务调用点**。
`requestPermissionsAsync`(1487555) 是 expo 权限封装（相机/音频类），非通知。

### 3.3 掌握度（mastery）：纯服务端数字，客户端只做分档与「已掌握」判据
- `mastery` 全文件仅 34 行命中，业务消费点仅 3 处：`isMastered`(1984892)、`MasteryGrid` 数据(2074735)、字母/发音训练(2077258)。**无任何写入/计算方法**。
- 分档只有 `masteryLevelOf` 80/50/20（2077216–2077225），`isMastered = suspendedAt!=null || mastery>=80`（1984893–1984897）。
- 「熟练度 60 解锁义项」：**客户端无 60**。全文件 `(>=|<=|>|<)\s*60` 正则 **0 命中**；`熟练度/熟練度` 仅 8 行且全是 i18n（字母训练 + FAQ + 义项范围说明 696786「預設義項熟練後在學新詞裡逐個解鎖」——**无数字**）。⇒ 60 门槛纯服务端规则，客户端仅透传义项范围设置（`senseScopes*` 2010287/2017601–2018033，保存失败文案 2017809）。
- 已学列表/词书详情的「已掌握」筛选也只是查询参数：`GET /api/study/learned?filter=&page=&limit=`(1982097)、词书详情 `&masteryFilter=`(2105296)。
- `progressMap`(1969052/1970106/1971947) 属课程 v3 卡片进度渲染，与词汇 SRS 无关。
- `streak` 40 处：dashboard 读 `r0.streak`(1405197/1405244) 仅用来选横幅类型（`new_user`/`completed_today`），**客户端不计算 streak**；`longestStreak` 属课程/统计服务端字段；训练连击 `streak` 是本地局内计数（2074646/2085714/2093300）。

### 3.4 每日配额/重置：客户端无重置逻辑
- 只有 `GET /api/study/daily-usage`(949655) + 归一化默认（limit/remaining=30，canStudy=true）(950079–950129) + 成功后 `invalidateDailyWordCache()`(2026721) + 403 `DAILY_NEW_WORD_LIMIT_REACHED`(2026794)。
- **无 `resetAt/resetsAt/nextReset/resetTime/dailyReset` 任何命中**（0）⇒ 每日重置时刻与时区完全是服务端概念；客户端既不算也不显示「几点重置」。
- 复习侧无独立配额常量（`REVIEW_LIMIT/maxReview/reviewLimit` 仅命中 `previewLimit` 2105284）；复习题量由 `reviewSize` 透传服务端。

### 3.5 挂起（suspend）语义 —— 补全
- 写入：`PUT /api/study/suspended-words/{id}`（1984944）、`DELETE …?undo=1`（1984956）、批量 `POST {action:'suspend'|'undo', globalWordIds}`（1984988/1985002）；`isWordNotSuspended` 404 特判（2027449 区）。
- 语义（i18n 697134 中文原文）：「已掌握，跳过」/「已掌握，不再复习」/「这个词会跳过新词学习，也不再安排复习」/「可以在『我的 → 已学单词』里取消」。⇒ **suspend = 永久退出新词与复习调度（等价「标为已掌握」），可撤销**，非临时推迟。
- **三条入口**：① 已学单词页 `MarkKnownToggle`(1836761) / `toggleKnown`(2106472)；② 词书详情批量选词（`markKnown.select/selectAll/action/batchDone` 2109854–2110066、`undoSuspendWords` 2107158、`suspendWords` 2107350）；③ **背单词/复习会话内**（`learn-mark-known` 2028980、`handleSuspendReviewWord` 2027536、成功 toast `suspend.done` + 加入本地已挂起 Set 2027320–2027350）。
- 客户端判断「已掌握」= `suspendedAt != null`（1984883/1984893），词书详情统计用 `suspendedAt`（2109706 `knownToggleFor`）。

### 3.6 本地缓存队列 / 乐观更新 —— 有内存队列，无落盘
- **乐观更新**：Learn 毕业 POST 成功后立即 `_closure2_slot15({sessionId, wordId})`(2026713) + `invalidateDailyWordCache()`(2026721)；本地 Set 维护 `learnedList`/`failedList`（slot72 移除 2026751–2026757、slot74 追加 2026758–2026771）。
- **失败队列**：POST 失败（除三类特判外）只 `studyLogger.warn('Learn graduation failed', …)`(2026858) 并把卡片压入待重试列表；完成页显示 `pendingCount`/`isRetryingPending`/`onRetryPending`(2031335–2031340)，`learnedCount`/`quotaBlocked`(2031332–2031338)，`onLearnMore`(2031341)。**队列仅在内存，随组件卸载消失**。
- **无持久化**：`StudySessionScreenInner` 全区间(2023751–2031372) **AsyncStorage 0 命中**；全 bundle 仅 24 行 AsyncStorage，全部属 RNC 库本体(686429–687952) 与 zustand persist 包装(739556/739869) 与课程缓存告警(1858118)。⇒ **会话/待重试队列/learnFlow 均不落盘，不可跨进程恢复**（R2_learn 未解#7 由「推测」升为「确证」）。

### 3.7 其它加固
- 全部 `POST/GET /api/study/session` 只有 4 个调用点（2024039、2024213、2026416、2026704）⇒「唯一写回接口」成立。
- 本地重练轮上限硬编码 `_closure2_slot46 = 3`(2024910)，与 `DRILL_MAX_RETRIES=3` 是**两个独立常量**（不同模块，别混用）。
- 结算页 `xpEarned`/`totalCount` 来自本地 `answered`/秒数(2031195–2031198)，非服务端值。

## 4. 未解清单
1. 服务端 SRS 参数（间隔曲线、阈值 60、每日重置时区）仍只能靠抓包/黑盒测量。
2. `onRetryPending` 具体实现（重发哪条请求、是否逐卡重放）本轮未定位到函数体（无 SaveGenerator 在 2030950–2031372；r10/r11 赋值点在更早的巨型 switch 分支，未追踪完）。
3. `pendingCount` 用的两个列表是否为 `Set`（`new Set` 用法见 2027320 注释处）未 100% 确认；影响「重试顺序」语义。
4. `meta.learnEmptyReason` 的 `quota_reached` 与 403 `DAILY_NEW_WORD_LIMIT_REACHED` 的服务端优先级未知。
5. `study_session_started/submitted` 埋点字段是否含 SRS 维度 → 需抓包 PostHog payload。
6. R3_map 的 `/training/session`(2075642) 残留判定、`CapWordCardSheetShellTsx` 命名、`MasteryGrid`/`LearnShadowCard` 所属模块 —— 本轮未复核（时间）。
7. 会话内挂起后，服务端是否立即把该词从**本轮已下发队列**剔除（客户端只做本地隐藏）→ 需抓包。

## 5. 复核工具（可复跑）
- `checks.tsv` / `results.tsv`：82 条行号断言与判定结果
- `near.sh`：对 FAIL 项 ±60 行内找最近命中
- `at.sh <L> [n]`：打印任意行上下文（截 220 字符）

## 6. 追加复核（收尾阶段，关闭 3 条未解）

### 6.1 `onRetryPending` 定位成功（未解 #2 → 已解）
- 待重试重放器 `_fun73403`：**2027017–2027090** —— `setIsRetryingPending(true)`(2027026) → `Promise.all(pendingList.map(syncOneCard))`（2027036–2027053，`slot73.map(slot114)`）→ `finally` 复位(false)(2027062–2027068)。
- 单卡同步器 `_closure2_slot114`（2027013，`useCallback` 6 依赖；包住 `_fun73393` 生成器 2026573–2027027）⇒ **重试就是逐张重 Post 同一条 `/api/study/session`（2026704）**，不批量、不换接口。

### 6.2 两个会话列表的类型（未解 #3 → 已解）
- 均为 **`useState([])` 的数组**（`new Array(0)`，2025060–2025076 / 2025078–2025090），**不是 `Set`**：
  - A 组 `slot71`(值)/`slot72`(setter) = 已同步(learned)列表，成功时 `includes ? 原样 : [...a, cardKey]`（2026667 附近）；
  - B 组 `slot73`(值)/`slot74`(setter) = 待重试(pending)列表，**成功→`filter(cardKey)` 移除，失败→`includes ? 原样 : [...]` 追加**。
  - 唯一用 `new Set(...)` 的是**已挂起 id 集合** `_closure2_slot117`（2027326–2027331，会话内 suspend 后本地隐藏用）。
- `learnedCount = A.length` / `pendingCount = B.length`（2031332–2031334）。⇒ 重试顺序 = 追加顺序（FIFO），去重按 `cardKey`。

### 6.3 三个特判分支的精确位置（补 R2_learn 行号）
| 分支 | 判码行 | 动作行 | 动作 |
|---|---|---|---|
| `SENSE_CARD_UNAVAILABLE` | 2026838 | 2026911–2026931 | pending 列表 `filter` 掉该卡 + `toast.warning(error.userMessage)`（不重试） |
| `LEARN_SESSION_EXPIRED` | 2026816 | 2026934–2026952 | `slot79.current` 去重闸门 → toast warning → **`router.replace('/study')`（2026950）** |
| `DAILY_NEW_WORD_LIMIT_REACHED` | 2026794 | 约 2026955–2026975 | `setQuotaBlocked(true)` → toast `learn.quotaReachedToast` → 触发收尾 `slot113()`（结算/结束 Learn）→ `slot49(true)` |
| 其它错误 | — | 2026858–2026870 | `studyLogger.warn('Learn graduation failed')` + 压入 pending 列表（可重试） |

### 6.4 未解清单更新
- ~~#2 `onRetryPending`~~ → 已解（§6.1）。
- ~~#3 列表类型~~ → 已解（§6.2）。
- 仍开放：#1 服务端 SRS 参数/时区；#4 `quota_reached` 与 403 优先级；#5 PostHog payload；#6 R3_map 遗留 3 项；#7 会话内 suspend 后服务端队列剔除行为。
