# R3 B3 路共享摘要 — 非学习类核心模块功能还原（离线遍历 9 模块）

产物目录：`/var/minis/workspace/StudyThai/decomp/R3_modules/`
- `MODULES.md`（分模块：做什么 / 入口组件+行号 / API 表 / 本地状态 / 证据要点）
- `EVIDENCE.md`（96 条证据块：行号 + 原文，`make_evidence.py` 生成）
- `snippets/`（43 个函数原文 + `_INDEX.tsv`）
- 工具：`ctx.py`（`--at <L> [-n N]` / `--fn <名>` / `--fnlist <子串>` / `--grep <正则>`，自动定位最近的 `// Original name:`）、`make_evidence.py`、`make_snippets.py`

全部行号 = `decomp/A/decompiled.js`。范围 = 除 Learn/Review（R2 已覆盖）外的功能模块。

## 1. 模块清单与一句话结论

| # | 模块 | 结论（一句话） | 强证据 |
|---|---|---|---|
| M1 | 词典查询 | 客户端只做「输入语言判别 + 状态机」，释义/联想/AI 分析/分块翻译全由 6 个端点提供；`outcome` 三态驱动 UI | `detectSearchMode` 905155（`/[\u0E00-\u0E7F]/`→thai，否则 chinese）；`lookupDictionaryWord` 908643 = `POST /api/dictionary/lookup-v2`（908647）；state 905737 |
| M2 | 词书/生词本 | 词书 CRUD + 订阅（POST `/api/word-lists/public` {listId}）+ 退订（DELETE `/api/subscriptions?wordListId=`）+ 当前词书（PUT `/api/study/current-word-list`）+ 导入 preview/submit | 写操作全在 1443018–1443300；`fetchWordLists` 935047 `/api/study/word-lists` 读 `currentId` |
| M3 | 课程 Course V3 | 服务端 JSON 驱动：bootstrap(progress+revision) → 单元 content(contentRevision) → 25 种卡片渲染器；口语评测 `/api/course/evaluate`、自由对话 `/api/course/v3/talk-time` | 1760105 / 1760401 / 1865397 / 1856557 / 1966827 |
| M4 | 听力 Listen | 服务端游标队列（`hasMore/nextAfterWordId/hasPrevious/prevBeforeWordId`）+ 本地 4 轨播控件 + 按秒上报换 `freeSecondsLeft` | 1443580 / 1443717；state 1994024；设置 1994555；`LISTEN_DAILY_LIMIT` |
| M5 | 训练（打字/音节/字母） | 打字 v3 会话 `?level=&limit=`（`limit=0` 兼作统计接口），`TYPING_V3_LEVELS=[1,3,4,5,6,7]`；音节逐题 `{wordId,isCorrect}` 上报；字母题库本地（`initials.ts`）+ 结果 `/api/letter-training/result` | 2092859 / 2093016 / 2094958+2094964 / 2085756 / 2078977 |
| M6 | Cap Snap 拍照识词 | 整图 base64 → `cap/snap`（额度 `CAP_SNAP_AI`）→ 词卡 → `cap/collect`（带 `mlLabels/matchMethod/aspect`）→ `cap/entries` 分页 → `cap/enrich`；另有泛指性 `lens/*` | 1457731 / 1453477 / 1451982 / 1456226 / 1495688 |
| M7 | AI 对话/Tutor | AI SDK `DefaultChatTransport` 指向 `/api/ai/conversation/chat`（流式，走 `aiFetch` 非 `apiClient`）；AI 同意书 `/api/user/ai-consent`；逐卡解释 `/api/ai/explain` | 1507972 / 1507990 / 904802–905114 / 1966919 |
| M8 | 统计/仪表盘/排行榜 | 首页 `/api/dashboard` 聚合 + 个人 `/api/statistics`（含 `correctRateChange/calendarData`）+ 排行榜仅为 dashboard 预览组件 | 1408030 / 1804727（字段 1804820+）/ 1445286 |
| M9 | 账户/订阅/消息 | better-auth `get-session`；Apple IAP 双端（RevenueCat 包装 + `/api/iap/apple/verify {purchaseToken=jwsRepresentation}`）；Stripe webview；消息游标分页 | 904412 / 936079 / 807508 / 1408863 / 2005045 |

## 2. 跨模块共性（对其它路有用）
1. **统一额度 feature 枚举**（`1482720`）：`DICTIONARY_LOOKUP / DICTIONARY_ANALYSIS / DICTIONARY_TRANSLATE / TEXT_TRANSLATE / TEXT_TRANSLATE_EXPLAIN / WORD_LIST_IMPORT(+AI) / AI_TUTOR / AI_CONVERSATION / AI_READING(+ASSIST/GENERATE/HISTORY?) / SPEECH_EVALUATE / TALK_TIME_TURN / DAILY_WORD_LIMIT / CAP_SNAP_AI / CAP_ENRICH / VOCAB_BOOK_ADD / TTS_SYNTH / LISTEN_SECONDS / STUDY_EXPLAIN / WORD_LIST_GENERATE / 各类 GAME_*`。限额表常量：`LISTEN_LIMITS`、`VOCAB_BOOK_LIMITS`、`WORD_LIST_GENERATE_LIMITS`（1482629 区）。
2. **两种 HTTP 包装**：业务用 `apiClient.{get,post,put,delete}`（错误统一 `ApiError{status, code, reason, requiredUnitId}`）；AI 用 `aiFetch`（906206、1507990）。`suppressPaymentRequired:true` 表示「付费墙由页面自己弹」（listen / word-list import / learn）。
3. **持久化很少**：① 课程单元内容 → 文件缓存 `expo-file-system` `Directory(Paths.document,'course-v3')`（1761526–1761537，键带 `contentRevision`）；② 设置类 zustand persist（uiStore / listen settings / dictionary preferences）；③ 当前词书 id（`useCurrentWordListStore` 935047）。其余全部无本地库。
4. **进度/额度一律服务端权威**：课程进度、听力秒数、词书订阅、AI 额度都由服务端字段回写，客户端只有 UI 乐观更新。
5. **i18n 命名佐证**（`701986` 中文 nav 表）：`dictionary/cap/statistics/leaderboard/wordLibrary/aiTutor/aiReading/initialTraining/vowelTraining/finalTraining/syllableTraining/typingTraining/letterTraining` —— 与 R3 模块划分一致。

## 3. 复核入口
- 想核某行：`python3 decomp/R3_modules/ctx.py --at 1457731 -n 20`
- 想列函数：`python3 decomp/R3_modules/ctx.py --fnlist Cap`
- 想找端点：`python3 decomp/R3_modules/ctx.py --grep "'/api/(cap|lens)"`
- 想重生成证据：`python3 decomp/R3_modules/make_evidence.py`、`python3 decomp/R3_modules/make_snippets.py`

## 4. 未解 / 待验证（交给后续路）
1. `/api/dictionary/translate-text-xs` **不存在于 RN bundle**（只有 `translate-text` / `translate-explain`）。
2. `/api/initials`、`/api/vowels`、`/api/finals`、`/api/training/basics` 未找到 RN 侧调用点；字母题库在本地 `initials.ts`（报错文案 2050549「`initials.ts 里没有 …`」）。
3. `CourseV3CardRenderer` 的布尔表（1865445）语义未定（推测：卡片是否参与进度/上报）。
4. 听力 `gap` 档位 ↔ `silence-600/800/1500/3000.mp3` 映射未证实；`LISTEN_PROGRESS_SAMPLE_RATE`（793611）仅常量导出、无调用点 → 采样上报在当前 RN 版本很可能未启用。
5. 词典搜索历史 chips 的持久化位置未定位。
6. 排行榜无独立路由（R3_map 80 条路由中无），推测仅 dashboard 预览。
7. `cap/snap` 前是否有本地压缩、Cap 词库是否本地缓存未证实。
8. RevenueCat `getOfferings`/产品 ID 细节未展开（仅见 866622 错误文案）。
9. AI 聊天消息是否落本地未证实（推测不落，仅服务端 `/api/conversation/list`）。
10. ~~词书详情页「已知」开关端点~~ → **已解**：`knownToggleFor` 2109706 用 `suspendedAt` 判「已知」，调用 `suspendWord/unsuspendWord/suspendWords/undoSuspendWords`（2106472 / 2106591 / 2106861 / 2107158 / 2107350）→ `/api/study/suspended-words`。
