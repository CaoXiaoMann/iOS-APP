# R2 C2 路共享摘要 — 数据模型 / API 契约 / 本地存储 / 请求签名

**产物**（均在 `/var/minis/workspace/StudyThai/decomp/R2_contract/`）
- `SPEC_CONTRACT.md` — 完整契约表 + 数据模型 + 存储键 + 签名 How-to + 探测结果
- `EVIDENCE.md` — 逐条行号证据（A~G 节）
- `probes/` — 16 个线上只读 GET 的原始响应（含响应头）
- `tools/{dump.py,api_hits.py,find_persist.py,probe.sh}` — 可复现脚本

---

## 1. 请求签名（本轮最确定的成果）

- **原生模块** `StudyThaiSignature`（`requireNativeModule('StudyThaiSignature')` → 回退 `NativeModules.StudyThaiSignature`），需有 `sign()` + `sha256Hex()`；iOS 平台硬编码 `'ios'`（decompiled.js:799535~799718）。
- **密钥**：`Info.plist` 的 `StudyThaiSignatureSecretIOSV1`（B 路已取：`452e039d…4e1b`，64 hex）。
- **canonical string**（11 段 `\n` 连接，**799267~799313**）：
  `v1 ⏎ METHOD(大写) ⏎ pathname ⏎ canonicalQuery ⏎ timestampMs ⏎ nonce ⏎ sha256(body).hex().lower() ⏎ platform ⏎ appVersion||'unknown' ⏎ build||'unknown' ⏎ keyId`
  - `keyId = platform + ':v1'` ⇒ **`ios:v1`**（799960）
  - `canonicalQuery`：`URLSearchParams` 的 `entries()` 按 (key, value) 字典升序排序后 `toString()`（798983~799106）
  - `nonce` = 12 随机字节 hex（`getRandomValues(16)` → hex → `slice(0,24)`）（799376~799438）
  - `timestampMs` = `Date.now() + clockOffset`（clockOffset 由 403 `TIMESTAMP_EXPIRED` 修正，799682 / 931691）
  - 空 body 用常量 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- **头**（799453 全表）：`X-App-Signature`(签名) · `X-App-Signature-Version: v1` · `X-App-Timestamp` · `X-App-Nonce` · `X-App-Platform: ios` · `X-Platform: ios` · `X-App-Version` · `X-App-Build` · `X-Build-Number` · `X-App-Key-Id: ios:v1` · `X-App-Request-Source: ai-fetch` · `X-App-Signer-State`(signed/…)；另有 `X-Locale`、`Authorization: Bearer`。
- **常量**：时间窗 300000 ms；nonce TTL 600 s；web proof key TTL 900000 ms；retryable codes = `TIMESTAMP_EXPIRED / INVALID_SIGNATURE / MISSING_SIGNATURE_HEADERS`。
- **免签路由 24 条**（799472）：`/api/auth/[...all]`、各 webhook、`/api/signature/bootstrap`、`/api/health`、`/api/app/{version,config}`、`/api/updates/manifest`、`/api/feature-promos`、`/api/captcha/aliyun/h5`、`/api/stripe/*`、`/api/test/*`、`/api/feedback/{upload,export,triage}`、`/api/conversation/{upload,file}` + `/api/admin*`、`/api/auth*`。必须签名的另有 `['/api/thai/transcribe','/api/tts','/api/leaderboard']`。
- ai-fetch 在 403+retryable 时**重签重放一次**（931601~931800）；非 string body 跳过签名并标 `nonstring-body`。
- ⚠️ 唯一缺口：原生 `sign()` 的**输出编码/算法**（hex? base64? HMAC-SHA256?）JS 侧不可见 → 交 B 路 Mach-O 复核。

## 2. Study API 契约表（核心）

| 端点 | method | 入参 | 响应消费字段 |
|---|---|---|---|
| `/api/study/session/v3` | GET | `mode`(learn\|review)、`wordListId`?、`questionType`?(focus)、`locale`、`currentWordListId`(自动注入) | `session{id,newWordsCount,reviewWordsCount}` · `questions[{id,type}]` · `questionMeta[id]{wordId,isNewWord,appearanceCount,learnKind,senseKey,type}` · `wordEntries[wordId]{thai,audioUrl,…}` · `vocabulary` · `audioIndex` · `meta{learnEmptyReason}` · `message` |
| `/api/study/session` | POST | `{sessionId,globalWordId,isCorrect,timeSpent(ms),isNewWord?,senseKey?}`（**提交作答**） | 无；403 `SENSE_CARD_UNAVAILABLE` 特判 |
| `/api/study/due-count` | GET | 自动 `currentWordListId` | `dueCount`、`newCount` |
| `/api/study/daily-usage` | GET | — | 每日用量（`useDailyWordUsage` + `invalidateDailyWordCache`） |
| `/api/study/learned` | GET | `filter`、`page`、`limit` | `entries[]`、`stats{}`、`pagination.hasMore` |
| `/api/study/word-lists` | GET | — | `currentId` + 词书数组 |
| `/api/study/current-word-list` | PUT | `{wordListId}` | —（本地 `setCurrentId`） |
| `/api/study/suspended-words/{id}` | PUT | — | — |
| `/api/study/suspended-words/{id}?undo=1` | DELETE | `undo=1` | —（404 `WORD_NOT_SUSPENDED` 特判） |
| `/api/study/suspended-words` | POST | `{action:'suspend'\|'undo', globalWordIds[]}` | — |

要点：`learn`/带题型的 `review` 请求带 `{suppressPaymentRequired:true}`；`restartSession` 用 router 参数 `{mode, questionType?, wordListId?, retryNonce}`；「学新词」空态由 `meta.learnEmptyReason ∈ {no_subscription, scope_uwe_only, books_exhausted}` 驱动。

## 3. 数据模型要点
- **卡片/题目**：`question = {id, type}`；题目与词的关联完全靠 `questionMeta[qid].wordId` → `wordEntries[wordId]`（两表交叉索引）。
- **义项 sense**：`{pos, translations[], senseKey}`；`senseKey` 是把「义项卡」与题目绑定的键（高频/冷僻义项在熟练度 60 后解锁 —— B 路 i18n）。
- **掌握度/到期**：客户端**无** `easeFactor/interval/srsStage/nextReviewAt/fsrs`，`masteryLevel`/`isMastered` 在 80MB JS 里几乎 0 命中 ⇒ **算法参数纯服务端**，客户端只消费派生值（队列、计数、`stats`）。客户端唯一「掌握」概念 = `questionMeta.learnKind`（认识/不认识）。
- **埋点维度**（可反推契约）：`study_session_started{session_id,mode,focus_question_type,word_list_id,total_questions,new_words_count,review_words_count}`、`study_answer_submitted{session_id,word_id,question_type,is_correct,is_new_word,response_time_ms,mode,appearance_count,is_retry_round}`。
- **判分**：`gradeAnswer(a0,a1) = a0.answerId === a1`（严格相等，2050151）。

## 4. 本地存储
- **zustand persist（key 即 AsyncStorage key，`createJSONStorage(() => AsyncStorage)`）**：`locale-store`、`cn-privacy-consent`、`ai-consent-store`、`auth-store`(v1)、`theme-store`、`ui-store`(v2, 含 `focusShowIpa`/`focusPracticeType`)、`thai-font-store`、`dictionary-ui-store`、`edition-banner-dismissed-v1`、`announcement-store`、`conversation-settings`(playbackRate/style/autoPlay/studyThaiMemoryEnabled/hasSeenStudyThaiMemoryBadge)、`custom-theme-favorites`、`dev-store`、`listen-settings-store`(v1)。
- **其它 key**：`course-v3:trainer-artifacts:<id>`（课程 v3 训练器产物；损坏告警 `corrupt trainer artifacts in AsyncStorage`）；通用封装 `buildOptimisiticAsyncStorage`/`OptionalAsyncStorage`。
- **SecureStore**：`expo-secure-store`，JS 适配层 `getItem/setItem/deleteItem → *ItemAsync/deleteItemAsync`，供 better-auth 存 token；key 只允许 `alnum . - _`。具体 token key 名由 better-auth 内部生成（未字面出现）。
- 无 SQL、无离线词库（C 路已证）；学习进度/熟练度**全在服务端**。

## 5. 线上探测（16 个只读 GET，无凭据）
- `/api/study/*`、`/api/word-lists/public`、`/api/dictionary/lookup-v2` 等：**要么 403 `{"error":"MISSING_SIGNATURE_HEADERS","code":"MISSING_SIGNATURE_HEADERS"}`（签名强制），要么 405（方法不匹配）** ⇒ 与客户端常量逐字一致，签名方案理解正确。
- **免签可读**：`GET /api/health` → `{"status":"ok","timestamp":1797484875861,"version":"1.0.0"}`；`GET /api/app/config` → 泄露 iOS/Android `latestVersion:"1.0.17"`、`latestBuildNumber:277`、App Store/TestFlight/sideload 链接、中英更新日志（包内为 1.0.16/258）；`GET /api/auth/get-session` → `null`。
- `GET /api/app/version` 需正确参数（`channel=production`、`platform=ios&version=…&buildNumber=…` 均 400 `BAD_REQUEST`，未穷举）。
- 服务端栈：Cloudflare + Next.js App Router（响应头 `vary: rsc, next-router-state-tree…`）。405 分支不泄露 schema。

## 6. 未解 / 建议下一轮
1. 原生 `sign()` 输出格式（hex/base64、HMAC-SHA256）+ `sha256Hex` 实现 → B 路 Swift 反汇编。
2. `wordEntries[wordId]`、`learned.entries[]`、`learned.stats{}` 完整字段 → 真机抓包（可用已知密钥离线复现签名后 GET）。
3. `/api/study/current-word-list-detail` 的 JS 调用点（字面量未命中）与响应。
4. better-auth SecureStore token key 名；`/api/app/version` 参数名。
5. SRS 参数（间隔/难度/阈值 60）仍需服务端侧证据（抓包或行为黑盒测量）。
