# StudyThai 反编译轮次记录

> 目标：20 轮内拿到「背单词 + 复习」完整证据链，每轮同步产物到本仓库；20 轮后派发新会话继续。

## Round 01 — 2026-12-17 12:25 (+08:00)

**三路子代理并行启动（30min + 延长 30min）**
- A 路（Hermes 反编译）：hermes-dec 0.1.8 反汇编 `main.jsbundle`（HBC v96）→ `disasm.hasm` 161MB；反编译 → `decompiled.js` 96MB（SSA 伪 JS，953,855 行）；提取函数名表 `fnames.txt`、API 端点 115 条、关键词定位表。
- B 路（原生/元数据）：**已完成**。产物 `native/`；核心发现见 `reports/B_summary.md`。
- C 路（资源/解密包）：基本完成，`decrypted/`；无离线词库、无加密数据；zip 6.4MB。
- 环境：JDK21 安装完成；原 IPA 未修改（sha256 `66bebaa18f2ceeb90f25666614e3b2c6…`）。

**本轮同步内容**
- reports/: B_REPORT.md, B_summary.md, C_REPORT.md, C_summary.md
- artifacts/: disasm.hasm.gz, decompiled.js.gz, fnames.txt, api_endpoints.txt, keyword_map.json, locate_keywords.txt, strings.tsv.gz, scripts/
- native/: B 路全部产物
- decrypted/: zip + meta + build_zip.sh

**证据链进度**
- [x] 包未加密 / Hermes v96 确认
- [x] 反汇编全文落盘
- [x] 反编译伪 JS 落盘
- [x] 原生模块 / API / 存储 盘点
- [ ] 背单词流程 JS 逻辑定位（进行中 A 路）
- [ ] 复习调度 JS 逻辑定位（进行中 A 路）
- [ ] 完整逻辑文档 + 终版解密包打包

## Round 02 — 2026-12-17 13:45 (+08:00)

**三路子代理完成（A2 learn / B2 review / C2 契约），产物在 `rounds/R2_learn` `rounds/R2_review` `rounds/R2_contract`**
- **A2 背单词(Learn)** `SPEC_LEARN.md` + `EVIDENCE.md` + 18 个函数原文：客户端「认识卡 + 自建测验循环（学 2–3 张卡后弹 1–2 题测验，答错满 3 次放弃）」`createLearnFlow` 状态机；唯一写操作 `POST /api/study/session {sessionId,globalWordId,isCorrect,timeSpent,senseKey?}`（仅测验答对时上报）；每日配额 `/api/study/daily-usage`（默认 30，403 `DAILY_NEW_WORD_LIMIT_REACHED`）；挂起 API；`isMastered = suspendedAt!=null || mastery>=80`。
- **B2 复习(Review)** `SPEC_REVIEW.md` + `EVIDENCE.md` + 9 个函数原文：`GET /api/study/session/v3?mode=review&reviewWriting&reviewSize&reviewMode`；到期数 `/api/study/due-count` → `count`（无 wordListId 时）或 `wordListDetail.dueReviewCount`；普通模式组末结算「重练错题」= 重新拉 session（retryNonce 重挂载）；刷题模式(Pro) 客户端 `createDrillQueue/drillAnswerWrong/drillNextChunk` 分片循环 + 错题重试上限 3；`earlyReview` 为死文案（无提前复习入口）；**客户端无 SM-2/FSRS/间隔计算，nextReview 仅读服务端**。
- **C2 契约/存储/签名** `SPEC_CONTRACT.md` + `EVIDENCE.md` + probes/：`/api/study/session/v3` 请求/消费字段；签名 v1 canonical 11 段（`v1\nMETHOD\npathname\ncanonicalQuery\ntimestampMs\nnonce\nsha256(body)\nios\nver\nbuild\nios:v1`）+ 签名头；AsyncStorage zustand persist key 列表；线上探测：study/词书/词典接口全部 403 `MISSING_SIGNATURE_HEADERS`（强签名+鉴权），公开可读 `/api/app/config`（最新 1.0.17/build 277）、`/api/auth/get-session`(null)。
- 共享摘要：`reports/R2_learn.md` `R2_review.md` `R2_contract.md`。

**证据链进度**
- [x] 包未加密 / Hermes v96 / 反汇编 / 反编译 / 原生盘点
- [x] 背单词(Learn) 客户端逻辑 + 行号证据
- [x] 复习(Review) 客户端逻辑 + 行号证据
- [x] API 契约 / 签名 / 本地存储
- [ ] 全 App 模块地图与其余模块（R3 进行中）
- [ ] 逻辑可读化重写 + 证据审计 + 终版解密包（R4 排队中）
- [ ] 服务端 SRS 参数（需抓包，客户端不含）

## Round 03 — 2026-12-17 14:36 (+08:00)

**三路子代理完成，产物在 `rounds/R3_map` `rounds/R3_modules` `rounds/R3_split`**
- **A3 全 App 路由/模块地图**：`APP_MAP.md`（36.9KB）+ `EVIDENCE.md`；expo-router 路由表 = `require.context('./app')` 80 个路由文件（5 tab：home/course/dictionary/explore/profile）、8,999 个 Metro 模块全部还原组件原名；各模块入口/API/行号；澄清 `/v1/*` 是 Vercel AI Gateway 内部端点、`/course/[id]/learn/...` 是 Web→原生路由翻译表。
- **B3 非学习模块**：`MODULES.md`（536 行 M1–M9：词典、词书/生词本、课程 v3、听力、训练、Cap Snap、AI 对话/Tutor、统计/排行、账户/订阅/消息）+ `EVIDENCE.md` + 42 函数 snippets；统一额度枚举 `DICTIONARY_LOOKUP/DICTIONARY_ANALYSIS/.../DAILY_WORD_LIMIT/CAP_SNAP_AI/LISTEN_SECONDS`。
- **C3 切片索引**：`INDEX.tsv`（7.3MB，全函数原名→行号范围→所属分类）、`modules/`（按模块切片的函数原文 173MB，不入库）、`STATS.json`、`split_decompiled.py`、`README.md`。
- 共享摘要：`reports/R3_map.md` `R3_modules.md` `R3_split.md`。
- 同步 commit：`5423970`（增量）→ `f3e1b55`（完整）。

**证据链进度**
- [x] 全 App 模块地图 / 路由 / 其余模块
- [x] 全 App 函数切片索引
- [ ] R4：逻辑可读化重写 / 证据审计 / 终版解密包（进行中）
- [ ] R5：最终报告 / 原生签名逆向 / 解密包 v3（排队）
- [ ] R6：证据链闭合校验 / 题型判分闭环 / 仓库最终发布（排队）

## Round 04 — 2026-12-17 15:10 (+08:00)

**三路完成，产物在 `rounds/R4_logic` `rounds/R4_audit` `rounds/R4_package`**
- **A4 逻辑可读化重写**：`LEARN_REVIEW_LOGIC.md`(51.8KB, Mermaid 流程/状态机/客户端-服务端边界表) + `PSEUDOCODE_LEARN.md` + `PSEUDOCODE_REVIEW.md` + `API_SEQUENCE.md`。新增发现：Review「纯本地重练轮」通道（retryRound<3，不上报）；skip 处理器；四道上报闸门（`retryRound===0 && !isDrillRetry && questionMeta`）；`xpEarned` 为本地秒数；对 R2 的 5 条修正。
- **B4 证据审计**：`AUDIT.md`（82 条行号断言：59 PASS / 23 FAIL，其中 21 条仅行号位移 ±1–12、2 条表述修正 → 修正：`ios:v1` 为拼接非字面量、`study-learn-blocked` 测试点 2031059、`learnEmptyReason` 有第 4 值 `quota_reached`、`handleLearnTestDone` 在 2027752）。补漏确证：**客户端无任何日期/间隔/SRS 计算库（date-fns/dayjs 0 命中）、无本地通知、无每日重置逻辑、mastery 只读服务端（80/50/20 分档、isMastered= suspendedAt!=null||mastery>=80；客户端无「60」）、suspend=已掌握不再复习（3 入口）、会话/待重试队列不落盘**。
- **C4 终版解密包 v1**：`StudyThai.ai_1.0.16_decrypted.zip` **12,487,741 B / 447 条目 / sha256 9a28513e…**，`decompiled/` 实装 166 文件（报告/逻辑文档/索引/元数据/资源），MANIFEST 校验通过。
- 同步 commits：`59432d9` `e3aad3f` `75ffb7a`。
- **R5/R6 已排队**：R5 最终报告 / 签名逆核实测 / 解密包 v3；R6 证据链闭合校验 / 题型判分闭环 / 仓库最终发布。
