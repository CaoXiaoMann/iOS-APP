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
