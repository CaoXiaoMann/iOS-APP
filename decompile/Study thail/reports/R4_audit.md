# R4 B4 路共享摘要 — 证据链独立审计 + 补漏

产物目录：`/var/minis/workspace/StudyThai/decomp/R4_audit/`
- **`AUDIT.md`**（完整审计：59 条抽查表 + 修正清单 + 7 组补漏 + 未解清单）
- `checks.tsv` / `results.tsv`（82 条「行号+期望子串」机器批校输入/输出）
- `at.sh`（`at.sh <L> [n]` 打印行上下文，截 220 字符）、`near.sh`（FAIL 项 ±60 行找最近命中）

全部行号 = `decomp/A/decompiled.js`（2,123,259 行）。本路只写 `R4_audit/` 与 `shared/R4_audit.md`。

## 1. 审计统计（机器批校 + 人工回读）

| 判定 | 条数 | 说明 |
|---|---|---|
| ✅ 确认 | 57 | 行号+子串双命中，原文语义与结论一致 |
| ✅→⚠️ 确认但行号/表述需微调 | 21 | 位移 ±1–12 行（详见 AUDIT.md §2 第 5 条），或结论成立但引的是内层匿名闭包 |
| ❌ 实质错误 | **0** | 未发现任何被推翻的核心结论 |
| ⚠️ 表述不完整（结论需补） | 3 | `ios:v1` 字面量不存在 / `study-learn-blocked` testID 位置 / `learnEmptyReason` 漏 `quota_reached` |
| ⚠️ 计数偏差 | 1 | `86400|86400000` 实为 6 处（R2 记 5 处） |

结论：**R2/R3 关于「背单词/复习/整体 App」的核心断言全部成立**；R4_logic 的 C1–C5 修正经本路独立复核也全部成立。

## 2. 被修正/补充的条目

1. **`ios:v1` 在 bundle 中 0 命中** —— 是 `':'+'v1'` 与 platform 运行时拼接（`799964–799967`）。R2_contract 记为 799960 的字面量会误导检索。
2. **`study-learn-blocked` testID 在 `2031059`**（另有 `-state`/`-switch-wordbook`/`-back` 在 2031080–2031126）；R2 记的 `2023678–2023726` 是纯谓词 `isLearnWordListBlocked`。
3. **`meta.learnEmptyReason` 白名单是 4 值**：`['no_subscription','quota_reached','books_exhausted','scope_uwe_only']`（`2091972`，映射表 `2032006`）。R2_contract §2 只列 3 值。
4. **`handleLearnTestDone` = `2027752`**；`2027643–2027746` 是无名内层生成器（真正发 POST 的地方）。
5. 行号微调表：`currentWordListId` 935219→**935224**｜`dueCaption` 2023118→**2023125**｜`advance` 2032426→**2032427**｜remount key 2031427→**2031437**｜`isDrill` 2024464→**2024481**｜`course-v3` 1761526→**1761535**｜POST body 起始 2026403→**2026343**｜`partialize` 1461868→**1461853**｜设置键 1800362→**1800410**｜`fetchSession` URL 基串 `'/api/study/session/v3'`（`2024213`，`?` 由 `currentWordListPath` 拼；带 `?` 的是 `2024039`）。
6. **R2_review 共享摘要漏报一条业务链**：会话内「已掌握，不再复习」= 挂起。`handleSuspendReviewWord`（`2027536`）、`suspendWord` 调用（`2027316`）、撤销 `unsuspendWord(undo)`（`2027449`）、UI `learn-mark-known`（`2028980`）、文案 `suspend.markKnown/stopReviewing`（`697134`）。R2_review 规格正文有（SPEC_REVIEW:235），但摘要仅在「给其他路的接口」里出现。

## 3. 补漏发现（7 组，全部带回读证据）

### 3.1 客户端确实没有时间间隔计算（反证比 R2 更强）
- `srs`(word)、`intervalDays/easeFactor/repetitions/srsStage/boxLevel/nextReviewAt/dueDate/fsrs/sm2` = **0**
- 日期库 `date-fns`/`dayjs`/`differenceInDays`/`startOfDay`/`subDays`/`endOfDay`/`isToday`/`formatDistance`/`daysBetween`/`diffIn`/`.diff(` = **0**（连日期运算库都没打进包）
- `midnight` 6 处全是 CSS 色名 `midnightblue`；`timezone` 4 处全是 Sentry `$timezone`(739317/739374) 或 `collectMobileEnvironment` 的 `Intl…timeZone`(1776637)；`setDate` 6 处是捆绑日期库内部 `addDays`(867101/883751)；`toLocaleDateString` 1 处(878999) 同上
- `86400/86400000` 6 处全无关（592946/667831/716208/734049/1468816 音频 TTL/1818401 倒计时）；`repetition` 10 处全是 SEO 文案 + 库报错

### 3.2 通知/提醒：全 0
`expo-notifications`、`ExponentNotifications`、`scheduleNotificationAsync`、`addNotificationRequest`、`UNUserNotificationCenter`、`setNotificationHandler`、`calendarTrigger`、`dailyTrigger`、`ExpoPushToken`、`getExpoPushTokenAsync`、`setNotificationChannelAsync` **全部 0 命中**。
仅存的 `scheduleLocalNotification`(343269)/`presentLocalNotification`(343249)/`getInitialNotification`(343683)/`PushNotificationIOS` 是 **RN 自带旧 PushNotificationIOS 库**（343086–343500，iOS 推送字段），**无任何业务调用点**。`requestPermissionsAsync`(1487555) 属 expo 权限封装，非通知。

### 3.3 掌握度 = 服务端数字，客户端只分档
- `mastery` 全文件 34 行，业务消费仅 3 处：`isMastered`(1984892)、`MasteryGrid`(2074735)、字母训练(2077258)；**无任何写入/计算**。
- 分档仅 80/50/20（`masteryLevelOf` 2077216–2077225）；`isMastered = suspendedAt!=null || mastery>=80`（1984893–1984897）。
- **「熟练度 60」在客户端不存在**：`(>=|<=|>|<)\s*60` 正则 0 命中；`熟练度` 仅 8 行全是 i18n（696786「預設義項熟練後在學新詞裡逐個解鎖」无数字）。⇒ 60 是纯服务端规则，客户端只透传义项范围设置（`senseScopes*` 2010287 / 2017601–2018033）。
- 筛选只是查询参数：`GET /api/study/learned?filter=&page=&limit=`(1982097)；词书详情 `&masteryFilter=`(2105296)。`progressMap`(1969052/1970106/1971947) 属课程 v3，与词汇 SRS 无关。
- `streak` 40 处：dashboard 读 `r0.streak`(1405197/1405244) 只用于选横幅类型，**客户端不算 streak**；训练连击是局内本地计数。

### 3.4 每日配额 / 重置：客户端无重置逻辑
`/api/study/daily-usage`(949655) + 归一化默认（limit/remaining=30、canStudy=true、learnedToday=0，950079–950129）+ 成功后 `invalidateDailyWordCache()`(2026721) + 403 `DAILY_NEW_WORD_LIMIT_REACHED`(2026794)。
**`resetAt/resetsAt/nextReset/resetTime/dailyReset` 全部 0 命中** ⇒ 重置时刻/时区纯服务端概念。复习侧无独立配额常量。

### 3.5 挂起（suspend）语义
- 三条写入口：`PUT /api/study/suspended-words/{id}`(1984944)、`DELETE …?undo=1`(1984956)、批量 `POST {action,globalWordIds}`(1984988/1985002)。
- 语义（i18n 697134）：「已掌握，跳过」/「已掌握，不再复习」/「**这个词会跳过新词学习，也不再安排复习**」/「可在『我的 → 已学单词』取消」⇒ 永久退出新词+复习调度，可撤销（不是推迟）。
- 入口三处：已学单词页 `MarkKnownToggle`(1836761)/`toggleKnown`(2106472)；词书详情批量（2109854–2110066、`suspendWords` 2107350、`undoSuspendWords` 2107158）；**会话内**（`learn-mark-known` 2028980、`handleSuspendReviewWord` 2027536，成功 toast `suspend.done` + 加本地已挂起 Set 2027320–2027350）。

### 3.6 本地缓存队列 / 乐观更新：有内存队列，**不落盘**
- 乐观更新：Learn 毕业 POST 成功 → `_closure2_slot15({sessionId,wordId})`(2026713) + `invalidateDailyWordCache()`(2026721)；本地两个列表维护 `learnedList`（slot72 移除 2026751–2026757）/ `failedList`（slot74 追加 2026758–2026771）。
- 失败队列：POST 失败只 `studyLogger.warn('Learn graduation failed')`(2026858) 并压入待重试；完成页显示 `learnedCount/pendingCount/isRetryingPending/onRetryPending/quotaBlocked`(2031332–2031340)。**仅内存，组件卸载即失**。
- `StudySessionScreenInner`（2023751–2031372）**AsyncStorage 0 命中**；全 bundle 24 行 AsyncStorage 全属 RNC 本体(686429–687952)+zustand persist 包装(739556/739869)+课程缓存告警(1858118)。⇒ **会话/待重试队列/learnFlow 不可跨进程恢复**（R2_learn 未解#7 由「推测」升为「确证」）。

### 3.7 其它
- `POST/GET /api/study/session` 全文件仅 4 个调用点（2024039、2024213、2026416、2026704）⇒「唯一写回接口」成立。
- 本地重练轮上限 `_closure2_slot46 = 3`(2024910) 与 drill 的 `DRILL_MAX_RETRIES=3`(1462554) 是**两个独立常量**，别混用。
- 结算页 `xpEarned`/`totalCount` 为本地值(2031195–2031198)，非服务端。

## 4. 未解（收尾阶段已关闭 2 条，见 §5）

1. 服务端 SRS 参数（间隔曲线、阈值 60、每日重置时区）→ 抓包/黑盒。
2. ~~`onRetryPending` 函数体~~ **已解**：`_fun73403`（2027017–2027090）= `setIsRetryingPending(true)` → `Promise.all(pendingList.map(syncOneCard))` → finally 复位；单卡同步器 `_closure2_slot114`(2027013) 复用 `_fun73393`(2026573–2027027) ⇒ **逐张重发同一条 `POST /api/study/session`(2026704)**。
3. ~~pending 两列表类型~~ **已解**：均为 `useState([])` **数组**（2025060–2025090），Learn=已同步列表(slot71/72)、pending=待重试列表(slot73/74，成功 filter 掉、失败追加)；唯一 `new Set` 是会话内已挂起 id 集合 slot117(2027326)。重试顺序 FIFO、去重按 `cardKey`。
4. `learnEmptyReason.quota_reached` 与 403 `DAILY_NEW_WORD_LIMIT_REACHED` 的服务端优先级未知。
5. PostHog `study_answer_submitted` 是否含 SRS 维度 → 抓包。
6. R3_map 遗留：`/training/session`(2075642) 残留、`CapWordCardSheetShellTsx` 命名、`MasteryGrid`/`LearnShadowCard` 所属模块。
7. 会话内挂起后服务端是否立即把该词从已下发队列剔除（客户端只做本地隐藏）。

## 5. 追加复核：三特判分支精确行号

| 分支 | 判码 | 动作 | 行为 |
|---|---|---|---|
| `SENSE_CARD_UNAVAILABLE` | 2026838 | 2026911–2026931 | pending 列表 filter 掉该卡 + `toast.warning(error.userMessage)`，不重试 |
| `LEARN_SESSION_EXPIRED` | 2026816 | 2026934–2026952 | `slot79.current` 去重闸门 → toast → `router.replace('/study')`（**2026950**） |
| `DAILY_NEW_WORD_LIMIT_REACHED` | 2026794 | ≈2026955–2026975 | `setQuotaBlocked(true)` → toast `learn.quotaReachedToast` → 触发收尾 → 结束 Learn |
| 其它错误 | — | 2026858–2026870 | `studyLogger.warn('Learn graduation failed')` + 压入 pending（可重试） |

