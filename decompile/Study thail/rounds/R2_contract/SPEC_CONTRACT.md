# StudyThai.ai iOS 1.0.16 — 数据模型 / API 契约 / 本地存储 / 请求签名
### R2 · C2 路产出（研读 `decomp/A/decompiled.js` + 线上只读探测）

- 证据行号全部指向 `/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（1-based，2,123,259 行）。
- 逐条行号见 `EVIDENCE.md`；线上原始响应见 `probes/`；脚本见 `tools/`。
- 线上探测只做 **无凭据只读 GET**（16 个请求，间隔 1 s），未发送任何写操作、未登录。

---

## 0. 全局约定

| 项 | 值 | 行号 |
|---|---|---|
| base URL | `https://studythai.ai`（`getApiBase()`）；`https://studythai.local` 仅作 `new URL()` 解析占位 | 799735, 799876 |
| HTTP 客户端 | 自建 `apiClient.{get,post,put,delete}` → 底层 `ai-fetch`（统一加签） | 931380~931620 |
| 加签范围 | 仅同源（`origin === getApiBase().origin`）且 `pathname === '/api'` 或 `/api/` 前缀 | 799726~799760 |
| 鉴权 | better-auth 会话；同源请求自动 `Authorization: Bearer <token>`（`withAuthHeaders`） | 798811~798837, 931385~931399 |
| 当前词书 | 除显式 `wordListId` 外，学习类请求统一注入 query `currentWordListId=<id>`（`currentWordListPath` / `withCurrentWordList`） | 934818~934974 |
| 错误模型 | `ApiError`（`status` / `problem.code` / `userMessage`）；服务端错误体 `{error, code}` | 705108, 934787~934815 |
| locale | study 端点带 `locale` query | 2024031 |

### 0.1 每次同源请求都带的头（ai-fetch）
`X-App-Version`(APP_VERSION) · `X-App-Build`(BUILD_NUMBER) · `X-Build-Number`(legacy) · `X-App-Platform: ios` · `X-Platform: ios`(legacy) · `X-App-Request-Source: ai-fetch` · `X-Locale`(getLocale()) · `Content-Type: application/json`（有 body 而未设时）
— 行号 931401~931463 ／ 签名 7 头见 §4。

---

## 1. 数据模型

### 1.1 StudySession 响应（`GET /api/study/session/v3`）
客户端把整个 JSON 存为 `data`（组件内 r88），只读以下字段：

| 字段 | 类型 | 含义 | 行号证据 |
|---|---|---|---|
| `session.id` | string | 本轮会话 id（提交作答时回传） | 2024435, 2026341, 2030193 |
| `session.newWordsCount` | number | 本轮新词数（缺省 0） | 2029151~2029155 |
| `session.reviewWordsCount` | number | 本轮复习词数（缺省 0） | 2029166~2029170 |
| `questions[]` | array | 题目列表；元素 `{ id: string, type: string(questionType) }` | 2024387, 2024395, 2029852~2029858, 2030204 |
| `questionMeta` | `Record<questionId, QuestionMeta>` | 题目元信息，按题目 id 索引 | 2024393, 2025473, 2026304 |
| `questionMeta[id].wordId` | string | 对应全局词 id（查 `wordEntries` 的键） | 2025476, 2029858, 2030201 |
| `questionMeta[id].isNewWord` | boolean | 是否新词卡 | 2026350 |
| `questionMeta[id].appearanceCount` | number | 本词在本轮出现次数（重试轮计数） | 2026355 |
| `questionMeta[id].learnKind` | string | 学新词「认识/不认识」标记（值域未在 JS 中枚举） | 2030221 |
| `questionMeta[id].senseKey` | string? | 义项卡（高频/冷僻义项）键 | 2026402~2026410, 2030299~2030300 |
| `questionMeta[id].type` | string | 题型（部分路径从 meta 读） | 2026346~2026348 |
| `wordEntries` | `Record<wordId, WordEntry>` | 词条字典（按 wordId） | 2024402, 2025467, 2030334 |
| `vocabulary` | object | 当前词书/词汇域信息（`vocabulary.name` 被读） | 2025691, 2025698 |
| `audioIndex` | number \| object | 音频索引（取音用） | 2025705 |
| `meta` | object | 会话元信息 | 2029385 |
| `meta.learnEmptyReason` | string | 「学新词」空队列原因枚举：`no_subscription` / `scope_uwe_only` / `books_exhausted`（+ 其它→默认态）；另有 `question_type_unavailable` 用于专项题型空态 | 2029447, 2029450, 2029453, 2029559 |
| `message` | string | 可选提示文案 | 2029400 附近 |

**WordEntry**（`wordEntries[wordId]`）被读字段：`thai`、`audioUrl`（无 audioUrl 时走 TTS 兜底，TTS 用 `thai` 作入参）；§6 存疑未见的字段（`ipa/pos/translations`）在此结构里未直接出现，可能由 WordEntry 内部展开或在词典端点返回。
行号：2025517 (`audioUrl`)、2025522 (`thai`)、2025537。

**QuestionType 枚举**（i18n `study:questionTypes.*`，B 路交叉）：`audioToChinese` 听音辨意 · `thaiToChinese` 看词选义 · `chineseToThai` 看义选词 · `chineseToWrite` 书写/拼写 · `oralPractice` 口语 · `syllableAssembly` 音节拼装；另有 `study/session?questionType=` 路由参数（focus 专项）。

### 1.2 AnswerSubmission（`POST /api/study/session` body）
两处调用点字段略有差异（都是同一端点）：

| 字段 | 类型 | 含义 | 行号 |
|---|---|---|---|
| `sessionId` | string | 会话 id | 2026395, 2026685 |
| `globalWordId` | string | 全局词 id | 2026397, 2026687 |
| `isCorrect` | boolean | 判分（客户端 `gradeAnswer(a0,a1) = a0.answerId === a1`，仅精确匹配） | 2026398, 2026688；2050151 |
| `timeSpent` | number(ms) | 作答耗时（另一处源字段 `timeSpentMs`） | 2026399, 2026678+2026689 |
| `isNewWord` | boolean | 是否新词卡（仅第一处带） | 2026401 |
| `senseKey` | string? | 义项卡时才带（空对象展开） | 2026402~2026415, 2026676+2026698 |

错误特判：`403 SENSE_CARD_UNAVAILABLE`（义项卡不可用，静默忽略）— 2026428~2026442。
提交成功后调 `invalidateDailyWordCache()`（2026721）。

### 1.3 SuspendedWord（收藏/暂停词）
| 端点 | 语义 | body / query |
|---|---|---|
| `PUT /api/study/suspended-words/{globalWordId}` | 单条 suspend | 无 body（id `encodeURIComponent`） |
| `DELETE /api/study/suspended-words/{globalWordId}?undo=1` | 单条撤消 | `undo=1` 来自 `{undo:true}` |
| `POST /api/study/suspended-words` | 批量 | `{ action: 'suspend' \| 'undo', globalWordIds: string[] }` |
错误特判：`404 WORD_NOT_SUSPENDED` → 视为已撤消（1985039）。

### 1.4 LearnedWord 列表（`GET /api/study/learned`）
响应体：`{ entries: Entry[], stats: Stats, pagination: { hasMore: boolean } }`（1982140~1982158）。
`entries` 每条用于列表渲染（含 `wordId` 等，字段名未在 JS 中静态出现，见 §6 未解）。

### 1.5 词书（WordList）
- **词书 store**（客户端 Zustand/内存）：`{ currentId, generation, request }` + `fetchWordLists()`（`GET /api/study/word-lists`，响应里的 `currentId` 被消费）(935047~935100)。
- **设置当前词书**：`PUT /api/study/current-word-list`，body `{ wordListId }`；成功后本地 `setCurrentId(wordListId)`（1443137~1443155）。
- **注入参数**：query `currentWordListId`（常量 `CURRENT_WORD_LIST_PARAM='currentWordListId'`，935224）；未订阅错误码 `CURRENT_WORD_LIST_NOT_SUBSCRIBED`（403，935222）。
- 公开词书：`/api/word-lists/public?tab=official&limit=100`、`/api/word-lists/search?search=`（B 路），实测需签名。

### 1.6 词典义项 Sense（`/api/dictionary/lookup-v2`，交叉对照）
响应 `{ lookupResult: { thai, senses: [{ pos, translations, … }], metadata: {…} }, userPersonalNote }`（906100~906260）。
→ 义项模型：`sense = { pos, translations[], senseKey? }`；`senseKey` 即学习会话里用来定位「义项卡」的键。

### 1.7 服务端权威的派生字段（掌握度/到期）
- JS 侧**没有** `easeFactor / interval / intervalDays / srsStage / boxLevel / nextReviewAt / fsrs / SM-2`（B 路 + 本轮复核）。
- `masteryLevel` / `isMastered` 在 `decompiled.js` 中**几乎无命中**（各 1~3 次，且不在 study 代码路径）——说明掌握度不是客户端字段，服务端只下发**派生结果**（队列、`session.newWordsCount/reviewWordsCount`、`dueCount/newCount`、`learned.stats`、`meta.learnEmptyReason`）。
- 客户端唯一「掌握」概念：`questionMeta[id].learnKind`（学新词认识/不认识）与 `learned` 列表的 `stats`。

### 1.8 埋点里暴露的会话/作答维度（可用于反推契约，非 API）
- `study_session_started`: `session_id, mode, focus_question_type, word_list_id, total_questions, new_words_count, review_words_count`（792150~792177）→ 与 `session.newWordsCount/reviewWordsCount`、`mode`、`questionType`、`wordListId` 对应。
- `study_answer_submitted`（采样率机制）: `session_id, word_id, question_type, is_correct, is_new_word, response_time_ms, mode, appearance_count, is_retry_round, sample_rate`（792187~792230）。
- `study_session_completed`（792239~792260）。

---

## 2. Study API 契约表（最终）

| # | 端点 | method | query / body | 响应被消费字段 | 行号 |
|---|---|---|---|---|---|
| 1 | `/api/study/session/v3` | **GET** | query: `mode`(`learn`\|`review`) · `wordListId`? · `questionType`?(focus) · `locale` · `currentWordListId`(自动注入) | `session{id,newWordsCount,reviewWordsCount}`, `questions[{id,type}]`, `questionMeta{id:{wordId,isNewWord,appearanceCount,learnKind,senseKey,type}}`, `wordEntries{wordId:{thai,audioUrl,…}}`, `vocabulary`, `audioIndex`, `meta{learnEmptyReason}`, `message` | 2024006~2024040（拼装）· 2024182~2024250（调用）· 2024385~2024457 / 2025467~2025540 / 2025691~2025707 / 2029151~2029170 / 2029385~2029459（消费） |
| 2 | `/api/study/session` | **POST** | body: `sessionId, globalWordId, isCorrect, timeSpent(ms), isNewWord?, senseKey?` | 无（仅 await）；错误 `403 SENSE_CARD_UNAVAILABLE` 特判 | 2026380~2026442, 2026675~2026720 |
| 3 | `/api/study/due-count` | **GET** | `currentWordListId`(自动) | `dueCount`, `newCount`（+ `totalWords`） | 2022896~2022915；2074155, 2074170, 2092234, 2092239, 2093782 |
| 4 | `/api/study/daily-usage` | **GET** | —— | 每日新词/新句用量（hook `useDailyWordUsage`；`invalidateDailyWordCache()` 失效缓存） | 949651~949692 |
| 5 | `/api/study/learned` | **GET** | `filter`, `page`, `limit`（全 `String()`） | `entries[]`, `stats{}`, `pagination.hasMore` | 1982069~1982101；1982140~1982158 |
| 6 | `/api/study/word-lists` | **GET** | —— | `currentId`（+ 词书数组） | 935047~935100 |
| 7 | `/api/study/current-word-list` | **PUT** | body `{ wordListId }` | —— （成功后本地 `setCurrentId`） | 1443137~1443155 |
| 8 | `/api/study/suspended-words/{id}` | **PUT** | 无 body | —— | 1984944~1984954, 1985113~1985123 |
| 9 | `/api/study/suspended-words/{id}?undo=1` | **DELETE** | `undo=1` | ——（`404 WORD_NOT_SUSPENDED` 特判） | 1984956~1984986 |
| 10 | `/api/study/suspended-words` | **POST** | `{action:'suspend'\|'undo', globalWordIds:string[]}` | —— | 1984988~1985014 |
| 11 | `/api/study/current-word-list-detail` | GET(推定) | （B 路字符串表命中；本轮 JS 未定位到 `'/api/study/current-word-list-detail'` 字面量 → 可能由变量拼接） | —— | 待补 |

**调用模式要点**
- `fetchSession`：`apiClient.get(currentWordListPath('/api/study/session/v3', params), { suppressPaymentRequired: mode==='learn' || (mode==='review' && !!questionType) })`（2024216~2024234）——即 learn/带题型 review 的 402 不弹付费墙。
- `restartSession(mode, questionType?)` 走 expo-router 参数：`{mode, questionType?(仅 review), wordListId?, retryNonce: Date.now()}`（2024041~2024113）。
- 「学新词」空态：`meta.learnEmptyReason` → 不同 CTA（切换词书 `wordbook.switchAnother` / 去设置 `landing.learn.goSettings` / 浏览词书 `landing.browseWordLists`）（2029447~2029535）。

---

## 3. 本地存储

### 3.1 zustand `persist` 名 = AsyncStorage key（`createJSONStorage(() => AsyncStorage)`，691066~691119）
| key | 用途 | 版本 | 行号 |
|---|---|---|---|
| `locale-store` | 语言 | — | 688282 |
| `cn-privacy-consent` | 国内隐私同意 | — | 693842 |
| `ai-consent-store` | AI 使用同意（`hasConsent`/`requestConsent`） | — | 904777；906157 附近有消费 |
| `auth-store` | 登录态 | 1 | 904303 |
| `theme-store` | 主题 | — | 930276 |
| `ui-store` | UI 偏好（含 `focusShowIpa`、`focusPracticeType` 等） | 2 | 1461750~1461751 |
| `thai-font-store` | 泰文字体 | — | 1441578 |
| `dictionary-ui-store` | 词典 UI | — | 1465693 |
| `edition-banner-dismissed-v1` | 公告横幅已读 | — | 1362879 |
| `announcement-store` | 公告 | — | 1505484 |
| `conversation-settings` | `playbackRate`(0.8) · `style`('free') · `autoPlay`(true) · `studyThaiMemoryEnabled`(false) · `hasSeenStudyThaiMemoryBadge`(false) | — | 1739557~1739590 |
| `custom-theme-favorites` | 自定义主题收藏 | — | 1739831 |
| `dev-store` | 开发者面板 | — | 1976417 |
| `listen-settings-store` | 听力设置 | 1 | 1994403 |

### 3.2 非 zustand key
| key | 内容 | 行号 |
|---|---|---|
| `course-v3:trainer-artifacts:<id>` | 课程 v3 训练器作答产物（`trainerArtifactsStorageKey`）；损坏日志 `corrupt trainer artifacts in AsyncStorage`；事件 `course-v3-trainer-artifacts-persist/-restore/-cleanup` | 1853794~1853805, 1858031, 1858118, 1858221, 1858256, 1858397 |
| 通用封装 | `buildOptimisiticAsyncStorage`（乐观写）+ `OptionalAsyncStorage` | 707975, 739070, 739556, 739879 |
| 原生类 | `RNCAsyncStorage` | 687643, 687662 |

### 3.3 SecureStore（Keychain）
- `expo-secure-store`（原生 `ExpoSecureStore`，684965）；JS 适配层把 `getItem/setItem/deleteItem` 映射到 `getItemAsync/setItemAsync/deleteItemAsync`（789067~789091），给 better-auth 的存储用（`auth-store` 的 storage 走这里）。
- key 规则：非空、只允许 `alnum . - _`（684656）。
- 具体 token key 名未在 JS 字面量里出现（由 better-auth 内部生成）→ 见 §6。

### 3.4 「存了什么」
本地只缓存**偏好/UI 状态 + 训练器产物**；学习进度、熟练度、到期队列**全在服务端**，本地无 SQL、无离线词库（C 路已证）。

---

## 4. 请求签名（StudyThaiSignature v1）— 完整 How-to

### 4.1 组成
- 原生模块 `StudyThaiSignature`：`requireNativeModule('StudyThaiSignature')`，回退 `NativeModules.StudyThaiSignature`（799535~799569）；JS 判定 `isNativeSignatureModule` 需 `sign()`+`sha256Hex()` 均为函数（799692~799718）。
- 平台硬编码 `getPlatform() === 'ios'`（799721）。密钥由原生从 `Info.plist` 的 **`StudyThaiSignatureSecretIOSV1`** 读取（B 路：`452e039d…4e1b`，64 hex，随包下发）。
- 常量：`REQUEST_SIGNATURE_VERSION='v1'`(799451) · `EMPTY_BODY_SHA256_HEX=e3b0c442…b855`(799455) · `SIGNATURE_TIMESTAMP_WINDOW_MS=300000`(799457) · `SIGNATURE_NONCE_TTL_SEC=600`(799459) · `WEB_PROOF_KEY_TTL_MS=900000`(799461) · `SIGNATURE_BUILD_FALLBACK='unknown'`(799463) · `RETRYABLE_SIGNATURE_FAILURE_CODES=['TIMESTAMP_EXPIRED','INVALID_SIGNATURE','MISSING_SIGNATURE_HEADERS']`(799465)。

### 4.2 canonical string（11 段，`\n` 连接）— 799267~799313
```
v1
<METHOD 大写>
<pathname>
<canonicalQuery>            ← canonicalizeSignatureQuery
<timestampMs>               ← signingNow() = Date.now() + clockOffset
<nonce>                     ← 24 hex
<bodyHashHex 小写>           ← sha256Hex(bodyString)，空 body 用 EMPTY_BODY_SHA256_HEX
<platform>                  ← ios
<appVersion || 'unknown'>
<buildNumber || 'unknown'>  ← normalizeSignatureBuild
<keyId>                     ← '' + platform + ':v1' = "ios:v1"
```
- **canonicalizeSignatureQuery**（798983~799106）：入参 string(`?`可省)/URLSearchParams/数组 → `URLSearchParams`；`Array.from(entries).sort((a,b)=> a[0]<b[0] ? -1 : a[0]>b[0] ? 1 : (a[1]<b[1]?-1:a[1]>b[1]?1:0))`（key 升序、key 同则 value 升序，纯 `<` 比较）；再 `new URLSearchParams(sorted).toString()`。
- **nonce**（799376~799438）：`crypto.getRandomValues(Uint8Array(16))` → hex → `slice(0,24)`（= 12 字节 hex）。非 CSPRNG 时 dev 回退 `Math.random().toString(36).slice(2,18)`，生产抛 `generateSignatureNonce: CSPRNG unavailable …`。
- **timestamp**：`signingNow() = Date.now() + clockOffset`（799682~799690）；`clockOffset` 初始 0，由 403 重试路径 `updateClockOffset(problem)` 校正（931691~931700）。
- **body hash**：仅当 body 为 string 时 `sha256Hex(bodyString)`；非 string body（FormData/Blob 等）跳过签名并标 `X-App-Signer-State: nonstring-body`（931487~931514）。
- **keyId**：`ios:v1`（799960~799965）。

### 4.3 头（`REQUEST_SIGNATURE_HEADERS`，799453；赋值 799989~800041）
| 头 | 值 |
|---|---|
| `X-App-Signature` | `native.sign(canonicalPayload)` |
| `X-App-Signature-Version` | `v1` |
| `X-App-Timestamp` | `String(signingNow())` |
| `X-App-Nonce` | 24-hex |
| `X-App-Platform` / `X-Platform` | `ios` / `ios` |
| `X-App-Version` / `X-App-Build` / `X-Build-Number` | 1.0.16 / 258 / 258 |
| `X-App-Key-Id` | `ios:v1` |
| `X-App-Request-Source` | `ai-fetch` |
| `X-App-Signer-State` | `signed` \| `excluded` \| `unsupported-platform` \| `signer-unavailable` \| `sign-failed` \| `secret-missing` \| `external-origin` \| `nonstring-body` |
| （web）`X-App-Web-Session-Id` / `X-App-Shell*` | 仅 web 壳 |

### 4.4 免签路由（799472 Set + 799340~799373 的 `/api/admin*`、`/api/auth*`）
```
/api/auth/[...all] · /api/stripe/webhook · /api/revenuecat/webhook · /api/alipay/webhook · /api/wechat/webhook
/api/iap/apple/notifications · /api/signature/bootstrap · /api/health · /api/app/version · /api/app/config
/api/feature-promos · /api/updates/manifest · /api/captcha/aliyun/h5 · /api/stripe/{create-checkout,status,mobile-callback}
/api/tts/invalidations · /api/test/{last-otp,sign-in-as-phone-only} · /api/feedback/{upload,export,triage}
/api/conversation/{upload,file}   （+ /api/admin, /api/admin/*, /api/auth, /api/auth/*）
```
必须签名清单 `['/api/thai/transcribe','/api/tts','/api/leaderboard']`（799467，`isRequestSignatureProtectedPath`）。

### 4.5 失败重试
403 + body `code ∈ RETRYABLE_SIGNATURE_FAILURE_CODES` → 重签重放一次；`TIMESTAMP_EXPIRED` 额外 `updateClockOffset`（931601~931800）。埋点：`signature_sign_failed`(800058) · `signature_secret_missing`(800062) · `signature_signer_unavailable`(799907/799923) · `signature_sign_skipped_nonstring_body`(931513) · `signature_retry_body_read_failed`(931648) · `signature_retry_attempted`(931802) · `signature_upload_403`(2011883)。

### 4.6 复现签名的最小步骤（离线可行）
1. `ts = Date.now()`（毫秒字符串）；`nonce` = 12 随机字节 hex（24 字符）。
2. `q = URLSearchParams(query)`，entries 按 (key, value) 升序排序后 `toString()`。
3. `payload = ['v1', METHOD, pathname, q, String(ts), nonce, sha256hex(body).lower(), 'ios', '1.0.16', '258', 'ios:v1'].join('\n')`。
4. `sig = HMAC-SHA256(secret=StudyThaiSignatureSecretIOSV1, payload)` 的编码形式（**原生实现的具体编码/是否 hex 未在 JS 侧可见**——JS 只把 canonical 串交给原生 `sign()`）；同时带 7 个头。
5. 若 403 `TIMESTAMP_EXPIRED`：按返回体校正时钟偏移后重试。

---

## 5. 线上探测（只读 GET，16 请求，间隔 1 s；原始文件在 `probes/`）

| # | 请求 | HTTP | 响应 |
|---|---|---|---|
| 01b | `GET /api/health` | **200** | `{"status":"ok","timestamp":1797484875861,"version":"1.0.0"}`（首次 TLS 握手失败 curl 35，重试成功） |
| 02 | `GET /api/app/config` | **200** | `{"ios":{minimumVersion:"0.0.0",latestVersion:"1.0.17",latestBuildNumber:277,updateUrl:{appstore,testflight},storeUrl,changelog:{en[],zh[]}}, "android":{…}}` — 免签可读 |
| 03 | `GET /api/app/version?channel=production` | 400 | `{"success":false,"error":"请求参数无效","title":"请求参数无效","code":"BAD_REQUEST"}` |
| 03b | `GET /api/app/version?platform=ios&version=1.0.16&buildNumber=258` | 400 | 同上（参数名不对，未穷举） |
| 04 | `GET /api/study/due-count` | **403** | `{"error":"MISSING_SIGNATURE_HEADERS","code":"MISSING_SIGNATURE_HEADERS"}` |
| 05 | `GET /api/study/session/v3?mode=learn&locale=zh` | 403 | 同上 |
| 06 | `GET /api/study/word-lists` | 403 | 同上 |
| 07 | `GET /api/study/daily-usage` | 403 | 同上 |
| 08 | `GET /api/study/learned?filter=all&page=1&limit=5` | 403 | 同上 |
| 09 | `GET /api/study/suspended-words` | **405** | 空 body（无 GET；只 POST/PUT/DELETE） |
| 10 | `GET /api/word-lists/public?tab=official&limit=3` | 403 | MISSING_SIGNATURE_HEADERS |
| 11 | `GET /api/dictionary/lookup-v2?word=สวัสดี` | **405** | 空 body（无 GET） |
| 12 | `GET /api/signature/bootstrap` | **405** | 空 body（无 GET，应为 POST） |
| 13 | `GET /api/auth/get-session` | **200** | `null`（better-auth 未登录） |
| 14 | `GET /api/study/session/v3?mode=learn&locale=zh&currentWordListId=test` | 403 | 同上（确认 `currentWordListId` 存在） |

**判定**
- 服务端用 **Cloudflare + Next.js（App Router）**（响应头 `vary: rsc, next-router-state-tree…`、`cf-ray`）。
- 学习/词书/词典接口**全部强制请求签名 + 会话**，无签名一律 `403 MISSING_SIGNATURE_HEADERS`（错误码与客户端常量逐字一致 → 签名方案理解正确）。
- **免签可读**：`/api/health`（版本 1.0.0 + 服务器时间戳）、`/api/app/config`（**泄露 iOS/Android 最新版本 1.0.17 / build 277、TestFlight 与 App Store 链接、更新日志**）、`/api/auth/get-session`（空）。
- `/api/app/version` 仍需正确参数；`/api/signature/bootstrap` 与 `/api/dictionary/lookup-v2` 为 POST-only。
- 405（而非 401/403）说明 Next.js 路由层先做方法校验，**方法不匹配时不会泄露任何 schema**。

---

## 6. 未解问题 / 后续
1. **`wordEntries[wordId]` 的完整字段**：只静态确认 `thai`、`audioUrl`；`ipa`/`pos`/`translations`/`senses` 未在 study 代码路径出现（可能由 `vocabulary` 或词典端点补全）→ 需真机抓包或开启签名后实测。
2. **`learned.entries[]` / `stats{}` 字段名**：JS 只按整体 setState + 列表渲染，字段名由渲染组件决定（本轮未逐字段确认）。
3. **`masteryLevel` / `isMastered` / `nextReviewAt`**：全 bundle 几乎无命中 ⇒ 服务端只下发派生值，**掌握度算法参数（间隔/难度/阈值）仍只在服务端**；已知业务文案阈值 `熟练度到 60 后解锁高频/冷僻义项`（B 路 i18n）。
4. **原生 `sign()` 的输出格式**（hex / base64、HMAC 还是 Ed25519/HMAC-SHA256）与 `sha256Hex` 的实现—需 B 路 Mach-O 侧 Swift 反汇编确认；JS 侧只传 canonical 串。
5. `/api/study/current-word-list-detail` 的 JS 调用点（字面量未命中，疑为拼接）与响应结构。
6. better-auth 的 SecureStore token key 名。
7. `/api/app/version` 的正确 query 参数名。
