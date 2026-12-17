# EVIDENCE.md — 行号证据（R2 C2 路）

全部行号指向 `/var/minis/workspace/StudyThai/decomp/A/decompiled.js`（1-based）。
工具：`R2_contract/tools/{dump.py,api_hits.py,find_persist.py,probe.sh}`。

---

## A. 请求签名模块

| 结论 | 行号 |
|---|---|
| `REQUEST_SIGNATURE_VERSION = 'v1'` | 799451 → 导出 799155 |
| `REQUEST_SIGNATURE_HEADERS` 全表（`X-App-Signature` … `X-App-Shell-Build`） | **799453** |
| `EMPTY_BODY_SHA256_HEX = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 799455 |
| `SIGNATURE_TIMESTAMP_WINDOW_MS = 300000` | 799457 |
| `SIGNATURE_NONCE_TTL_SEC = 600` | 799459 |
| `WEB_PROOF_KEY_TTL_MS = 900000` | 799461 |
| `SIGNATURE_BUILD_FALLBACK = 'unknown'` | 799463 |
| `RETRYABLE_SIGNATURE_FAILURE_CODES = ['TIMESTAMP_EXPIRED','INVALID_SIGNATURE','MISSING_SIGNATURE_HEADERS']` | 799465 |
| 必须签名的路径列表 `['/api/thai/transcribe','/api/tts','/api/leaderboard']` | 799467 |
| `EXCLUDED_SIGNATURE_ROUTES`（24 条免签路径 Set） | **799472** |
| `normalizeSignatureBuild`（null/undefined/'' → fallback，否则 String） | 798968~798998（定义）、导出 799265 |
| `normalizeSignaturePlatform`（web/ios/android 原样，否则 null） | 799245~799264 |
| `canonicalizeSignatureQuery`：URLSearchParams 归一 + entries 排序（key 升序，key 相同 value 升序）+ toString | 798983~799106，导出 799266 |
| `buildCanonicalSignaturePayload`：11 段 `\n` 拼接 | **799267~799313** |
| `isRequestSignatureProtectedPath` | 799314~799327 |
| `isExcludedSignatureRoute`（+ `/api/admin`, `/api/admin/`, `/api/auth`, `/api/auth/`） | 799340~799373 |
| `createRequestSignatureNonce`（bytes→hex→`slice(0,24)`） | 799109~799136 |
| `generateSignatureNonce`（getRandomValues(16) / dev 回退 Math.random().toString(36).slice(2,18) / 生产抛错） | 799376~799438 |
| `serializeSignatureBody`（Response.arrayBuffer；非 string 且非 URLSearchParams 时 `{bytes,contentType,mustReplaceBody:true}`） | 798860~798926 |
| `tryResolveModule`（`requireNativeModule('StudyThaiSignature')` → 回退 `NativeModules.StudyThaiSignature`） | 799535~799569 |
| `isNativeSignatureModule`（需 `sign` + `sha256Hex` 都是函数） | 799692~799718 |
| `getPlatform()` 硬编码 `'ios'` | 799721~799724 |
| `signingNow() = Date.now() + clockOffset` | 799682~799690 |
| `ensureSignerReady`（带超时重试的 signer 解析） | 799572~799680 |
| `reportSignerIssue` → PostHog `trackCustomEvent` | 799489~799532 |
| `isSameOriginApiEndpoint`（origin 相同 + pathname `/api` 或 `/api/` 前缀） | 799726~799760 |
| signer 主流程：keyId = `''.concat(platform, ':v1')` = `ios:v1` | 799960~799965 |
| 组头：`X-App-Signature` / `-Signature-Version` / `-Timestamp` / `-Nonce` / `-Platform` / `-Version` / `-Build` / `-Key-Id`；`signerState:'signed'` | 799989~800043 |
| 失败分支：`SIGNATURE_SECRET_MISSING` → `signerState:'secret-missing'`，否则 `'sign-failed'` | 800048~800096 |
| `signerState` 其它取值：`excluded`(800099)、`unsupported-platform`(799912)、`signer-unavailable`(799928)、`external-origin`(799866) | 同上 |

## B. ai-fetch 请求封装（签名头如何落到 fetch）

| 结论 | 行号 |
|---|---|
| 基础头：`X-App-Version`(931426)、`X-App-Build`(931432)、`X-Build-Number`(931438)、`X-App-Platform=ios`(931444)、`X-Platform=ios`(931449)、`X-App-Request-Source=ai-fetch`(931453)、`X-Locale=getLocale()`(931458) | 931421~931463 |
| 同源时 `withAuthHeaders(headers, tokenBridge.get())` → `Authorization: Bearer …` | 931385~931399；实现 798811~798837 |
| 无 Content-Type 且有 body → `application/json` | 931401~931420 |
| 非 string body → `X-App-Signer-State: nonstring-body` + 事件 `signature_sign_skipped_nonstring_body` | 931499~931514 |
| `createMobileRequestSignatureResult({endpoint, method, bodyString, appVersion, buildNumber})` → 合并 `headers` | 931520~931558 |
| 403 + retryable code → 重签重放；`TIMESTAMP_EXPIRED` → `updateClockOffset` | 931601~931800 |
| 事件名：`signature_retry_body_read_failed`(931648)、`signature_retry_attempted`(931802)、`signature_upload_403`(2011883) | — |

## C. Study API 调用点

| 结论 | 行号 |
|---|---|
| `GET /api/study/word-lists`（`apiClient.get`） | 935047~935084 |
| `GET /api/study/daily-usage`（hook `useDailyWordUsage` + `invalidateDailyWordCache`） | 949651~949692 |
| `PUT /api/study/current-word-list`（`apiClient.put`） | 1443133~1443145 |
| `GET /api/study/learned?filter&page&limit`（全部 `String()`） | 1982069~1982101 |
| ↑ 响应 `{entries, stats, pagination:{hasMore}}` | 1982140~1982158 |
| `PUT /api/study/suspended-words/{encodedId}`（`suspendWord`） | 1984944~1984954, 1985113~1985123 |
| `DELETE /api/study/suspended-words/{id}?undo=1`（`unsuspendWord`） | 1984956~1984986 |
| `POST /api/study/suspended-words {action:'suspend', globalWordIds}` | 1984988~2001 |
| `POST /api/study/suspended-words {action:'undo', globalWordIds}` | 1985002~1985015 |
| 错误特判 `404 WORD_NOT_SUSPENDED` | 1985016~1985045 |
| `GET /api/study/due-count`（`withCurrentWordList` 包装） | 2022896~2022915 |
| 消费 `dueCount` / `newCount` / `totalWords` | 2074155, 2074170；2092234, 2092239；2093782 |
| session v3 query 拼装：`questionType`（focus 专项时）、`wordListId`、`mode`、`locale` | **2024006~2024040** |
| session v3 URL = `'/api/study/session/v3?' + params.toString()` | 2024036~2024040 |
| `fetchSession` → `apiClient.get(currentWordListPath('/api/study/session/v3', params, …), {suppressPaymentRequired: mode==='learn' || (mode==='review' && hasQuestionType)})` | 2024182~2024250 |
| `restartSession(mode, questionType?)` → router params `{mode, questionType?, wordListId?, retryNonce: Date.now()}` | 2024041~2024113 |
| 响应消费：`data.questions.filter(q => data.questionMeta[q.id] !== undefined)` | 2024385~2024399 |
| `questions[]` / `questionMeta` 其它消费点 | 2025473, 2025621~2025655, 2026304, 2027569, 2027663 |
| `POST /api/study/session` body：`sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?` | **2026380~2026416** |
| 403 `SENSE_CARD_UNAVAILABLE` 特判 | 2026419~2026442 |
| 另一处 `POST /api/study/session`：`sessionId, globalWordId, isCorrect, timeSpent, senseKey?`（`timeSpentMs`→`timeSpent`） | **2026675~2026705** |
| 提交后 `invalidateDailyWordCache()` | 2026720~2026722 |
| `suspendWord`/`unsuspendWord` 相关 UI 文案 key `study:suspend.failed` | 1985088 |

## D. 当前词书注入

| 结论 | 行号 |
|---|---|
| `CURRENT_WORD_LIST_PARAM = 'currentWordListId'` | 935224（导出 935211） |
| `CURRENT_WORD_LIST_NOT_SUBSCRIBED`（错误码常量） | 935222（导出 935212） |
| `currentWordListPath(path, params, options)`：`sp.set('currentWordListId', id)` → `path + '?' + sp.toString()` | 934928~934960 |
| `withCurrentWordList()`：确保 store 已加载 → 注入 → 捕获 `CURRENT_WORD_LIST_NOT_SUBSCRIBED` | 934818~934926 |
| `isCurrentWordListNotSubscribed(e)`：`ApiError.status===403 && problem.code===CURRENT_WORD_LIST_NOT_SUBSCRIBED` | 934787~934815 |
| 词书 store：`fetchWordLists()` → `GET /api/study/word-lists`，state `{currentId, generation}`，`setCurrentId` / `clearIfCurrent` | 935006~935100 |

## E. 存储

| 结论 | 行号 |
|---|---|
| `createJSONStorage(() => AsyncStorage)` 工厂 | 691066~691119 |
| zustand persist 名：`locale-store` 688282 / `cn-privacy-consent` 693842 / `ai-consent-store` 904777 / `auth-store`(v1) 904303 / `theme-store` 930276 / `ui-store`(v2) 1461751 / `thai-font-store` 1441578 / `dictionary-ui-store` 1465693 / `edition-banner-dismissed-v1` 1362879 / `announcement-store` 1505484 / `conversation-settings` 1739557 / `custom-theme-favorites` 1739831 / `dev-store` 1976417 / `listen-settings-store`(v1) 1994403 | 见左 |
| `trainerArtifactsStorageKey(id) = 'course-v3:trainer-artifacts:' + id` | 1853794~1853805 |
| 损坏日志 `corrupt trainer artifacts in AsyncStorage`；事件 `course-v3-trainer-artifacts-restore/-cleanup/-persist` | 1858118, 1858221, 1858256, 1858397 |
| `buildOptimisiticAsyncStorage` / `OptionalAsyncStorage` | 707975, 739070, 739556, 739879 |
| SecureStore 兼容适配层 `getItem/setItem/deleteItem` → `*ItemAsync`/`deleteItemAsync` | 789067~789091 |
| SecureStore key 约束报错文案 | 684656；`ExpoSecureStore` 684965 |
| AsyncStorage 原生模块名 `RNCAsyncStorage` | 687643, 687662 |

## F. 线上探测（原始响应在 `probes/`）

| # | 请求 | HTTP | body 摘要 | 文件 |
|---|---|---|---|---|
| 01 | `/api/health` | TLS error (curl 35, 首次握手) | — | probes/01_health.txt |
| 01b | `/api/health`（重试） | **200** | `{"status":"ok","timestamp":1797484875861,"version":"1.0.0"}` | probes/01b_health.txt |
| 02 | `/api/app/config` | 200 | ios/android 版本与 changelog（latest 1.0.17 / build 277） | probes/02_app_config.txt |
| 03 | `/api/app/version?channel=production` | 400 | `{"success":false,"error":"请求参数无效","code":"BAD_REQUEST"}` | probes/03_app_version.txt |
| 03b | `/api/app/version?platform=ios&version=1.0.16&buildNumber=258` | 400 | 同上（参数名未穷举） | probes/03b_app_version.txt |
| 04 | `/api/study/due-count` | 403 | `{"error":"MISSING_SIGNATURE_HEADERS","code":"MISSING_SIGNATURE_HEADERS"}` | probes/04_due_count.txt |
| 05 | `/api/study/session/v3?mode=learn&locale=zh` | 403 | 同上 | probes/05_session_v3_learn.txt |
| 06 | `/api/study/word-lists` | 403 | 同上 | probes/06_word_lists_study.txt |
| 07 | `/api/study/daily-usage` | 403 | 同上 | probes/07_daily_usage.txt |
| 08 | `/api/study/learned?filter=all&page=1&limit=5` | 403 | 同上 | probes/08_learned.txt |
| 09 | `/api/study/suspended-words` | 405 | 空 body（无 GET） | probes/09_suspended.txt |
| 10 | `/api/word-lists/public?tab=official&limit=3` | 403 | MISSING_SIGNATURE_HEADERS | probes/10_word_lists_public.txt |
| 11 | `/api/dictionary/lookup-v2?word=สวัสดี` | 405 | 空 body（无 GET） | probes/11_dictionary_lookup.txt |
| 12 | `/api/signature/bootstrap` | 405 | 空 body（无 GET） | probes/12_signature_boot.txt |
| 13 | `/api/auth/get-session` | 200 | `null` | probes/13_auth_get_session.txt |
| 14 | `/api/study/session/v3?…&currentWordListId=test` | 403 | MISSING_SIGNATURE_HEADERS | probes/14_session_v3_signed_headers_only.txt |


---

## G. StudySession / 作答 / 词书数据模型证据（第二轮补全）

| 结论 | 行号 |
|---|---|
| `data.questions.filter(q => data.questionMeta[q.id] !== undefined && (data.wordEntries == null || data.wordEntries[meta.wordId] !== undefined))` | 2024385~2024416 |
| Learn 队列缺 meta/wordEntry 告警 `Learn items missing questionMeta / wordEntry, skipped`；告警载荷 `{sessionId: data.session?.id, questionIds: [...]}` | 2024428~2024458 |
| `data.session.id` | 2024435, 2026341, 2030193 |
| `data.questionMeta`（按 `question.id` 取） | 2025473~2025476, 2026304~2030311, 2029847~2029858, 2030217~2020221 |
| `data.wordEntries[questionMeta[qid].wordId]` → 当前词条 | 2024402, 2025467~2025477, 2030334~2030340 |
| WordEntry `.audioUrl` / `.thai`（缺 audioUrl 时用 thai 兜底 TTS） | 2025517, 2025522, 2025537~2025540 |
| `data.vocabulary` / `data.vocabulary.name` / `data.audioIndex` | 2025691, 2025698, 2025705 |
| `data.session.newWordsCount`（缺省 0） / `data.session.reviewWordsCount`（缺省 0） | 2029146~2029170 |
| `data.meta.learnEmptyReason` 枚举：`no_subscription`(2029447) / `scope_uwe_only`(2029450) / `books_exhausted`(2029453)；另有 `question_type_unavailable`(2029559) | — |
| 空态 CTA i18n：`learn.empty.title`(2029429)、`wordbook.switchAnother`(2029484)、`landing.learn.goSettings`(2029509)、`landing.browseWordLists`(2029530) | — |
| `questionMeta[id].wordId` / `.type` / `.isNewWord` / `.appearanceCount` / `.learnKind` / `.senseKey` | 2026346~2030221 |
| `question.type`（题型） | 2030204 |
| `POST /api/study/session` body 全字段（答案提交 #1） | 2026395~2026416 |
| `POST /api/study/session` body（答案提交 #2，无 isNewWord，源字段 `timeSpentMs`） | 2026675~2026705 |
| `403 SENSE_CARD_UNAVAILABLE` 特判 | 2026428~2026442 |
| 提交后 `invalidateDailyWordCache()` | 2026721 |
| `PUT /api/study/current-word-list` body `{wordListId}` → 成功后 `useCurrentWordListStore.getState().setCurrentId(wordListId)` | 1443133~1443155 |
| `GET /api/study/word-lists` 调用与 store | 935047~935100 |
| 词书 store 结构 `{currentId, generation, request}` / `setCurrentId` / `clearIfCurrent` / `ensureLoaded` / `reset` | 935006~935180 |
| 埋点 `study_session_started` 载荷字段 | 792150~792177 |
| 埋点 `study_answer_submitted` 载荷字段（含 sample_rate 采样） | 792187~792230 |
| 埋点 `study_session_completed` | 792239~792260 |
| 词典义项结构 `lookupResult.thai` / `lookupResult.senses[{pos,translations}]` / `lookupResult.metadata` / `userPersonalNote` | 906100~906260 |
| `gradeAnswer(a0,a1)` 仅 `a0.answerId === a1`（严格相等判分） | 2050151 |
