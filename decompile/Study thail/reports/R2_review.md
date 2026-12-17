# R2 B2 路共享摘要 — 复习（Review）逻辑证据链

产物目录：`/var/minis/workspace/StudyThai/decomp/R2_review/`
- **`SPEC_REVIEW.md`**（流程规格，逐条带行号）
- **`EVIDENCE.md`**（证据清单 E1–E10，已回读校验）
- `snippets/` 11 个关键函数原文（含绝对行号头）
- `fnrange.py` + `fname_lines.json`（函数名→行号索引，50,356 条 `// Original name:`）

全部行号 = `decomp/A/decompiled.js`（2,123,259 行，hermes-dec 0.1.8，Hermes v96）。

## 1. 一句话
复习 = **纯服务端权威 SRS**。客户端只做「拉队列 → 本地判分 → 逐题上报 → 展示」，**没有任何间隔/下次复习时间计算**。唯一客户端算法是**刷题模式（drill）的错题队列**（`DRILL_MAX_RETRIES = 3`）。

## 2. 关键结论（带行号）
### 入口
- 落地页复习卡 `study-review-block` `2023253`，CTA `study-landing-review` `2023283` → `goSession('review')`（`2023082`）→ `router.push('/study/session', {mode:'review', wordListId?})`
- 仪表盘 `dashboard-review-block` `1407137` → `router.push('/study/session?mode=review')` `1407221`
- 路由组件 `StudySessionScreen` `2031375`：params `{questionType, retryNonce, wordListId, mode}`；`resolveStudySessionKind`（`2032241`）→ `focus|learn|review|daily`（**无 mode 默认 `daily`**，非法 mode 抛 `'未知的背单词会话 mode: '`）；remount key = `questionType|wordListId|mode|retryNonce`（`2031427`–`2031436`）

### 请求（复习）
`StudySessionScreenInner` `2023751`–`2031372`（7,622 行）
- 基础 params：`questionType`、`wordListId`、`mode`、`locale`（`2024014`–`2024036`）
- `settingsQuery`（`2024137`–`2024178`）：`reviewWriting` 关 → `&reviewWriting=0`（`2024148`）；`mode==='review'` → `&reviewSize=…&reviewMode=…`（`2024161`）；`mode==='learn'` → `&learnOrder=…`（`2024176`）
- `fetchSession`（`2024182`）：`GET /api/study/session/v3?…`（`2024213`），`{suppressPaymentRequired}`（`2024233`）；无 wordListId 时 `withCurrentWordList` 注入 `currentWordListId`（`2024242`；`currentWordListPath` `934928`，参数名 `currentWordListId` `935219`）

### 到期数
- 无 wordListId：`GET /api/study/due-count`（`2022908`）→ **`count`**（`2022924`）
- 有 wordListId：`fetchWordListDetail` → **`dueReviewCount`**（`2023026`）
- 展示：`dashboard:today.review.dueCaption` / `landing.review.none`（`2023118`）/ `today.valueUnavailable`（`2023136`）

### 判分与上报
- `handleAnswer` `2026188`：本地计数 ref `{answered, correct}`（`2024994`/`2026241`/`2026249`）
- **唯一写回接口**：`POST /api/study/session`（`2026416`）body `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}`（`2026403`–`2026414`），fire-and-forget（catch 只 warn；403 `SENSE_CARD_UNAVAILABLE` 特判）
- 埋点 PostHog：`792147`/`792187`/`792239`/`792281`/`792346`/`792406`（无 SRS 参数）

### 推进 / 结算
- `handleNext` `2027879`；队列末 → index++ 触发结算（`2027986`–`2028005`）
- 结算 `2031130`–`2031320`：`testID` `session-round-complete`(`2031168`) / `session-complete`(`2031165`)；`roundComplete.endStudy` `2031218`、`roundComplete.retryWrong` `2031298`
- **「重练错题」= 重发同一 session 请求** + `retryNonce:String(Date.now())`（`2031207`–`2031262`，`router.replace`，靠 remount key 重挂）→ 不传错题 id（服务端决定，**待抓包**）
- 空到期态：`study-review-empty-state` `2029674`、`review.emptyTitle`（"暂时没有到期的词"）`2029686`、`study-review-go-learn` `2029709`、`study-review-empty-switch-wordbook` `2029742`

### 刷题模式（drill，Pro）——客户端唯一算法
- 常量：`REVIEW_SIZE_OPTIONS=['10','15','20']` `1462542`、`DEFAULT_REVIEW_SIZE='10'`、`REVIEW_MODE_OPTIONS=['normal','drill']` `1462546`、`DEFAULT_REVIEW_MODE='normal'`、`DRILL_MAX_RETRIES=3` `1462554`
- 纯函数：`createDrillQueue` `1462414`、`isDrillRetry` `1462431`、`drillAnswerWrong` `1462440`、`drillNextChunk` `1462489`
- `isDrill = mode==='review' && uiStore.reviewMode==='drill'`（`2024464`–`2024478`）；`drillQueueRef = isDrill ? createDrillQueue() : null`（`2024512`）
- `continueDrill`（`2027934` 生成器 / `2028237`）：等所有在飞 POST → **再拉一次 `/api/study/session/v3`** → `meta.hasDueReview && questions.length>0`（`2028017`）→ `drillNextChunk`（调用 `2028102`）把新题 + carry 错题穿插追加
- Pro 过期 → `switchDrillToNormal`（`2024114`）：回退 normal + toast `settings.reviewMode.proExpired`

### 设置项
zustand `useUiStore` + persist(AsyncStorage)：默认 `reviewWriting:true` / `reviewSize:'10'` / `reviewMode:'normal'` / `learnOrder:'sequential'`（`1461892`–`1461905`）；`partialize` 白名单 `1461868`–`1461875`；修改器 `1462109`/`1462124`/`1462134`/`1462143`；校验 `1462357`/`1462365`；面板 `useReviewSessionSettings` `1800865`（含 `requirePro`）、键定义 `1800362`–`1800425`。**设置只进 query，不改本地算法**（文案：「修改从下一组题开始生效」`701834`/`701836`/`701838`）。

## 3. SRS 是否在客户端？—— 否（确凿反证）
| 检查 | 结果 |
|---|---|
| `intervalDays/intervalHours/easeFactor/repetitions/srsStage/boxLevel/nextReviewAt/fsrs/sm2/SM-2` | **0 命中** |
| `86400000/86400` 5 处 | 全是无关：ms/timeago 常量（`592946`/`667831`）、PostHog（`716208`/`734049`）、**音频缓存 TTL 24h**（`1468816`）、倒计时展示（`1818401`） |
| `nextReview` 4 处 | `1983114`/`1983392`/`2106604`/`2106871` 全部是 `r5.nextReview` 读服务端响应 + `=== null` 判空 → 只用于选文案 `learnedWords.unsuspendDoneReview/New`（`1983415`/`1983418`） |
| `hasDueReview` | 全文件唯一 `2028017`，仅刷题续片判断 |
| 本地通知 | `expo-notifications`/`scheduleNotificationAsync` **0 命中**；「SRS 会提醒你复习」= 保存生词本 toast 副标题（`1456976`） |
| `masteryLevelOf`/`isDueReview` | 属**字母/发音训练** `MasteryGrid`：阈值 80/50/20（`2077208`）、`isDue && !skipTraining && mastery<100`（`2077244`），与词汇复习无关 |
| 提前复习 | i18n `study.earlyReview.*`（`701877`，含 `startEarlyReview`/`nextReviewTime`/`timeMinutes|timeHours|timeDays`）**代码 0 引用 = 死文案**；无 `early` 请求参数 |

## 4. 给其他路的接口
- 服务端 SRS 契约唯一来源 = 抓包 `GET /api/study/session/v3?mode=review&reviewSize=10&reviewMode=normal&locale=zh`（响应含 `session/questions/questionMeta/wordEntries/vocabulary/audioIndex/meta.hasDueReview`）
- 逐题结果契约 = `POST /api/study/session` body `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}`
- 挂起/取消 = `PUT|DELETE /api/study/suspended-words/{id}`、`POST /api/study/suspended-words {action:'suspend'|'undo', globalWordIds}`（`1984944`–`1985032`）
