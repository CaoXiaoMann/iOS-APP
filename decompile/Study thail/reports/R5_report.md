# R5 共享摘要 — A5 路：面向用户的最终技术报告（整合）

**交付物**：`/var/minis/workspace/StudyThai/decomp/R5_report/FINAL_REPORT.md`（937 行 / 82 KB，中文，带目录；含 9 章 + 2 附录）
**本摘要**：`/var/minis/workspace/StudyThai/decomp/shared/R5_report.md`（同步到仓库 `decompile/Study thail/reports/R5_report.md`）
**报告主题**：StudyThai.ai `ai.studythai.mobile` 1.0.16 (build 258) — 反编译全过程 + 「背单词（学新词）」与「复习」的完整逻辑 + 客户端/服务端边界。

## 一、最终报告结构（章节速览）

| 章 | 内容 | 关键数字 |
|---|---|---|
| 0 | 三分钟结论（10 问 10 答表） | — |
| 1 | App 概览：版本/build/技术栈/未加密结论/包大小/sha256 | IPA 27,678,533 B，sha256 `66bebaa1…24a192`；App 70,987,522 B / 249 文件；zip 终版 sha256 见包外 FINAL_DELIVERY.md（初版 6,700,155 B 的 775d6eb5… 已被取代）；`main.jsbundle` 22,088,219 B；cryptid 全 0；RN 0.83.10 + Expo SDK 55 + expo-router 55 + Hermes v96 |
| 2 | 反编译过程与工具链 | hermes-dec **0.1.8**；`hbc-decompiler` 5m25s EXIT=0、`hbc-disassembler` 2m21s；**75,676 函数 100% 覆盖**（命名 50,356 + 匿名 25,319 + 顶层 `_fun0`）；`decompiled.js` 2,123,259 行 / 80.0 MB；`disasm.hasm` 2,595,303 行 / 161.2 MB；字符串 97,844 条；R3_split 切片 75,675/75,675 成功（129 文件 144.3 MB）；4 个复现坑（UTF-16LE 中文、factory 在注册行之前、不能用括号配平、`// Original name:` ≠ 定义行） |
| 3 | 架构与模块地图 | 80 个 expo-router 路由文件 / 5 tab；`study/session` = StudySessionScreenInner(2023751)；模块→API 表；本地存储只有 AsyncStorage/SecureStore/FileSystem，无 SQL、无离线词库 |
| 4 | ★ 背单词（Learn） | 见下「二」 |
| 5 | ★ 复习（Review） | 见下「三」 |
| 6 | 数据模型 / API 契约 / 签名 / 存储 | 9 个 study 端点表；session v3 字段模型；两种 POST body；6 个 PostHog 事件；v1 canonical 签名 11 段；14 个 zustand persist key |
| 7 | ★ 客户端 vs 服务端边界 | 见下「四」 |
| 8 | 未解问题 U1–U14 + 可执行抓包方案 | 4 个必抓请求 + 黑盒测算法 4 步 + MITM 会破签的提示 |
| 9 | 产物索引（本地 + GitHub） | 仓库 `CaoXiaoMann/iOS-APP` 分支 `main`，目录 `decompile/Study thail/` |
| 附录 A | 与 R4_audit 的对齐记录 + 本文自校验 | 审计 `AUDIT.md`（174 行，82 条机器批校：59 PASS / 23 FAIL，21 条仅行号位移）**已产出并对齐**；本文采纳其 12 条修正/补漏（A1–A12） |
| 附录 B | 证据强度标记说明 | [确证] / [待验证] / [推测] |

## 二、背单词（Learn）核心结论（报告 §4）

- **是什么**：「认识卡 + 客户端自建测验循环 + 逐题毕业上报」。服务端给 `questions[].type / questionMeta / wordEntries`，客户端只控组内节奏。
- **三常量**（`decompiled.js:2032995–2033000`，`disasm.hasm` Function #73523）：`LEARN_STUDY_BEFORE_TEST={min:2,max:3}`（学 2–3 卡弹测验）、`LEARN_TEST_BLOCK={min:1,max:2}`（每块 1–2 题）、`LEARN_MAX_WRONG=3`（错满 3 次放弃）。
- **状态机**：Metro 模块 8857 纯函数；`createLearnFlow`(2032580) + `learnFlowIntroducedCount` + `completeLearnStudy`(2032662) + `markLearnStudyKnown`(2032748) + `unmarkLearnStudyKnown`(2032830) + `completeLearnTest`(2032876)；`advance`(2032426)/`withTestBlock`(2032377) 私有。state = `items/nextNewIndex/current/studied/awaitingTest/relearn/testQueue/passed/removed/wrongCount/studiedSinceTest/studyGap`。
- **唯一写操作**：`POST /api/study/session`，**只有测验答对才发**（2027659–2027660）；body `{sessionId,globalWordId,isCorrect,timeSpent,senseKey?}`（2026680–2026705，**无 isNewWord**）；`isCorrect = (wrongCount[itemId] ?? 0) === 0`（2027674–2027684，语义＝「一次没错过」）；`cardKey=wordId|wordId:senseKey`(2023728) + `settledKeys` 去重；成功后 `invalidateDailyWordCache()`(2026721)。
- **请求参数**：`mode/questionType?/wordListId?/locale` + `learnOrder=sequential|shuffle`（仅 learn，2024174）；`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`（2024217–2024233）。
- **每日配额**：`GET /api/study/daily-usage`（缺省 `limit/remaining=30`，950060–950130）；耗尽 = `403 DAILY_NEW_WORD_LIMIT_REACHED`(2026794) → toast + 立刻结算；`LEARN_SESSION_EXPIRED`(2026816)→`router.replace('/study')`；`SENSE_CARD_UNAVAILABLE`(2026838)→移出重试队列。
- **空态/阻断/付费**：`meta.learnEmptyReason ∈ {no_subscription, scope_uwe_only, books_exhausted, question_type_unavailable}`(2029447–2029559)；阻断页 `study-learn-blocked`(2031059)；Learn 专属付费墙 `study_learn_pro`(2024573)。
- **结算**：`LearnCompleteView`(2031446)，`learnedCount=syncedList.length` / `pendingCount=failedList.length` / `quotaBlocked`(2031328–2031370)；结束条件 `flow.current===null` 且 inflight 全部落地（2027164–2027187）。
- **澄清**：`gradeAnswer`(2050151) / `fillKindsFor`(2049674) **与背单词无关**（只属字母填空）。

## 三、复习（Review）核心结论（报告 §5）

- **是什么**：纯服务端权威 SRS 的「播放器」：拉队列 → 本地判分 → 逐题上报 → 展示结算。客户端不计算任何间隔/下次到期时间。
- **入口**：落地页 `study-review-block`(2023253)/CTA `study-landing-review`(2023283)/`goSession('review')`(2023082)；Dashboard `dashboard-review-block`(1407137)→`/study/session?mode=review`(1407221)；remount key = `questionType|wordListId|mode|retryNonce`(2031426)。
- **due-count**：无 wordListId → `GET /api/study/due-count` 读 **`count`**(2022924)；有 → `wordListDetail.dueReviewCount`(2023026)。（`dueCount/newCount` 属字母训练 progressStats。）
- **session 参数**：`reviewWriting` 关→`&reviewWriting=0`(2024148)；`mode==='review'`→`&reviewSize=<10|15|20>&reviewMode=<normal|drill>`(2024161/2024163)；`mode==='learn'`→`&learnOrder=`(2024174)。设置**只进 query**，文案「修改从下一组题开始生效」(701834)。
- **作答上报四道闸门**（2026288–2026296）：① 当前题存在 ② `retryRound===0` ③ `!isDrillRetry` ④ `questionMeta[qId]` 存在；否则不 POST 也不埋点。body 多 `isNewWord`（2026395–2026414），fire-and-forget。
- **普通模式 vs 刷题模式**：普通＝`handleNext`(2027879)→组末 `handleRoundEnd`(2027771–2027827)：无错→结算；`retryRound===0`→弹确认；`<3`→**纯本地**重练新一轮（不重发 GET、不上报）；`≥3`→结算。刷题（Pro）＝纯函数 `createDrillQueue`(1462414)/`isDrillRetry`(1462431)/`drillAnswerWrong`(1462440)/`drillNextChunk`(1462489)，`DRILL_MAX_RETRIES=3`(1462554)，新题在前错题穿插在后；`continueDrill`(2028237，体 2027934–2028250) = await 在飞上报 → **同参数再拉 session/v3** → 仅当 `meta.hasDueReview && questions.length>0`（2028017，全文件唯一）才续片，否则 `exhausted` 并结算；Pro 过期→`switchDrillToNormal`(2024114)。
- **重练错题的另一个通道**：`router.replace + retryNonce:String(Date.now())`（2031204–2031262），不传错题 id → 由服务端决定重练哪些题 **[待验证]**。
- **skip**：slot132(2028280–2028418)，去重键 `` `${retryRound}:${index}:${questionId}` ``。
- **结算**：`StudySessionResult`，`session-round-complete`(2031168) / `session-complete`(2031165)；`xpEarned = Math.round((Date.now()-startTs)/1000)` **本地值**(2031139–2031150)。
- **无提前复习**：`study:earlyReview.*` 只在 i18n(697101/699489/701878)，代码 0 引用。**nextReview 只读**：4 处命中(1983114/1983392/2106604/2106871)全是读服务端属性+判 null 选文案。**本地通知 0 命中**。

## 四、客户端 / 服务端边界（报告 §7，本文最核心回答）

- **不在客户端**（负向检索，`decompiled.js` 2,123,259 行）：`easeFactor` 0、`intervalDays/intervalHours` 0、`repetitions` 0、`srsStage/boxLevel/nextReviewAt` 0、`fsrs/SM-2/sm2` 0；`spacedRepetition` 6 命中全是 i18n 文案；`艾宾浩斯` 4 命中全在同一函数（约 702378）的营销文案；`86400000/86400` 5 处全无关（含音频缓存 TTL 24h）；`expo-notifications` 0。
- **在服务端**：今天学哪些词/几个/顺序、义项下发与 60 熟练度解锁、题型分配、到期队列与间隔、`nextReview`、`mastery`、每日新词配额、重练错题保留。
- **在客户端**：Learn 学习节奏状态机、drill carry 队列、本地重练轮(retryRound≤3)、本地计分与 xp、展示型掌握度分档（20/50/80/100——客户端**没有** 60 阈值）。
- **要拿到 SRS 算法**：只能抓包或服务端。报告 §8.2 给出可执行方案：用 `Info.plist → StudyThaiSignatureSecretIOSV1` + v1 canonical 串离线复现签名（需先定 `sign()` 编码/算法，U3），再抓 4 个必抓请求（`session/v3?mode=review`、`session/v3?mode=learn`、`due-count`+`daily-usage`、`POST /api/study/session`），并给出 4 步黑盒测算法（间隔阶梯、熟练度曲线、配额边界、书写题开关）。⚠️ MITM 改 body 会破签，建议离线签名重放。

## 五、与审计（R4_audit）的对齐

- **审计已产出**：`decomp/R4_audit/AUDIT.md`（174 行）。该路机器批校 82 条「行号 + 期望子串」断言 → **59 PASS / 23 FAIL**，其中 21 条只需 ±1–12 行位移（语义成立），2 条属表述需修正。本报告已**逐条采纳**其 12 条修正/补漏（报告附录 A 的 A1–A12）：
  - A1 `ios:v1` 字面量 0 命中（运行时拼接，`799964–799967`）；
  - A2 `study-learn-blocked` testID 在 `2031059`，`2023678` 只是谓词 `isLearnWordListBlocked`；
  - A3 `learnEmptyReason` 客户端白名单 **4 值**含 **`quota_reached`**（`2091972` 白名单 + `2032006` 映射），`question_type_unavailable` 是另一分支（`2029559`）；另复习空态白名单 5 值（`2091974`）；
  - A4 `handleLearnTestDone` 命名行 `2027752`，`2027643` 是匿名内层生成器；
  - A5 行号位移：`currentWordListId` 935224、`dueCaption` 2023125、`advance` 2032427、remount key 2031437、`isDrill` 2024481、`course-v3` 1761535、POST body 2026343、`partialize` 1461853；
  - A6 会话内也有「已掌握，不再复习」（suspend）入口（`learn-mark-known` 2028980、`handleSuspendReviewWord` 2027536）；语义＝永久退出新词与复习调度，可撤销（i18n 697134）；
  - A7 R4 的 C1–C5 五条修正经审计独立复核全部成立；
  - A8 `86400/86400000` 实为 6 处（结论不变）；
  - A9 反证更强：`srs` 0、**日期运算库（date-fns/dayjs/differenceInDays/subDays/…）0**、`resetAt` 族 0、代码中无 `>=60` 比较；
  - A10 会话/待重试队列/learnFlow **不落盘**（会话区间 AsyncStorage 0 命中）；两个会话列表是数组（FIFO），Set 只用于已挂起 id；
  - A11 本地重练轮 `slot46=3` 与 `DRILL_MAX_RETRIES=3` 是两个独立常量；
  - A12 `onRetryPending`（`_fun73403` 2027017–2027090）= 逐张重发同一条 POST。
- **冲突处理原则**：若后续轮次与本报告不一致，以最新审计（机器批校）+ `decompiled.js` 原文为准；本报告每条结论均可用「附录 B 证据标记 + 行号」两步复核。

## 六、报告长度说明

任务目标约 300–600 行，实际 **937 行**（含 197 空行）。原因是任务同时要求「Learn / Review 各自的**证据行号表**」+ API 契约表 + 签名方案 + 产物索引表，这 4 类表格本身约 300 行；正文叙述已尽量压缩为表格化短句。如需精简版，可只保留 §0、§4、§5、§7 四章（约 330 行）即为「核心问答版」。

## 七、可复用工具

- 回查任意行号：`python3 decomp/R3_modules/ctx.py --at <L> -n 20`
- 按函数名取原文：`python3 decomp/A/show_named.py <name> -n 400`
- 函数名→行号：`rg -N '\t<name>\t' decomp/R3_split/INDEX.tsv`
- 同步到 GitHub：`bash /var/minis/workspace/StudyThai/sync_to_repo.sh "msg"`（自动带入 `reports/` 与 `rounds/R5_report/`）
