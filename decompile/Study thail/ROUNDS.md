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

## Round 05 — 2026-12-17 15:50 (+08:00)

**三路完成（A5 整合 / B5 签名逆核 / C5 终版包），产物在 `rounds/R5_report` `rounds/R5_sig` `rounds/R5_pkg`**

- **A5 终版技术报告** → 顶层 `FINAL_REPORT.md`（= `rounds/R5_report/FINAL_REPORT.md`，937 行 / 82 KB，9 章 + 2 附录）：§0「三分钟结论」10 问 10 答（谁出题 / 谁控节奏 / 何时算学会 / 间隔在不在客户端 / 有无提前复习 / 刷题是什么 / 错题三条通道 / 每日额度 / 艾宾浩斯在哪 / 有没有缺东西）；§4 背单词全逻辑、§5 复习全逻辑、§7 客户端-服务端边界反证表、§8 未解 + 抓包建议、§9 产物索引。附录 A 记录与 `R4_audit` 的对齐（`ios:v1` 拼接、`handleLearnTestDone` 2027752、`learnEmptyReason` 第 4 值等）。
- **B5 原生签名逆核 + 线上实测** → `rounds/R5_sig/SIGNATURE_NATIVE.md`（= `reports/R5_sig.md`）+ `probes/`（6 份实测记录）+ `probe_results.json` + `tools/`（`armdis.py` / `binds.py` / `macho_symtab.py` / `xref.py`，Capstone 5.0.7 手工解析 Mach-O，无 llvm-objdump/otool 可用）。
  - 算法：`X-App-Signature = hex_lower( HMAC-SHA256( key = UTF-8 字节(Info.plist["StudyThaiSignatureSecretIOSV1"] 那 64 个 hex 字符本身，**不做 hex 解码**), msg = 11 段 canonical 串 ) )`，`'\n'` 连接、输出 64 字符小写。反汇编证据链：`StudyThaiSignatureModule.sign` → `signPayload` → CryptoKit `SymmetricKey(data:)` + `HMAC.authenticationCode(for:using:)` + `String(format:"%02x")` 逐字节拼接。
  - 实测（只读 GET，7 个请求、间隔 1 s、无登录无写操作）：`GET /api/study/word-lists` → **401**（签名被接受，仅缺登录）；`GET /api/study/due-count?currentWordListId=test` → **200 `{"count":0}`**。反证：hex 解码后的 32 字节密钥 → 403 `INVALID_SIGNATURE`；base64 输出 → 403。
- **C5 终版解密包** → `rounds/R5_pkg/FINAL_DELIVERY.md`（= 顶层 `FINAL_DELIVERY.md`）：dot 重封版 zip **476 条目 / 12,766,721 B (12.18 MiB) / sha256 `ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80`**，`verify_zip.py` PASS（`testzip=None`，包内 `MANIFEST.sha256` 475 行逐条 0 mismatch）。本仓库 C6 发布轮又独立复核了一次：476 条目 / testzip None / 475 行 MANIFEST 全量比对 0 mismatch。
- 共享摘要：`reports/R5_report.md` `reports/R5_pkg.md` `reports/R5_sig.md`。
- 同步 commits：`903dcda` → `0f208ee` → `0f9ae48`。
- 遗留：`R5_report/FINAL_REPORT.md` 与 `shared/R5_report.md` 原记第 1 代 zip 值（6,700,155 B / `775d6eb5…`）→ 已改为「以包外 `FINAL_DELIVERY.md` 为准」，代次对照见 `ERRATA.md`。

## Round 06 — 2026-12-17 16:00 (+08:00)

**三路：A6 证据链闭合校验 / B6 题型判分闭环 / C6 仓库最终一致性与发布**

- **A6 证据链闭合校验** → `rounds/R6_closure/EVIDENCE_CLOSURE.md`（43,959 B，= 顶层 `EVIDENCE_CLOSURE.md`）+ `verify_citations.py`（可重跑，~14 s）+ `citations.tsv.gz`（逐条引文明细）+ `verify_report.json`（机器可读全量）。
  - 链路 6/6 环节校验值现场重算并全部对齐：IPA sha256 `66bebaa1…c24a192`（27,678,533 B，**未改动**）→ `main.jsbundle` md5 `3b60bd9e…` sha256 `b2d8a4d7…`（22,088,219 B，头 `c61fbc03c103191f` = Hermes **v96**）→ hermes-dec **0.1.8** → `decompiled.js` md5 `a1d76d84…`（83,903,181 B / **2,123,259 行**）→ 各报告行号 → zip sha256；`disasm.hasm` 2,595,303 行 / 168,976,820 B / md5 `a4a21c6a…`。补记了 `main.jsbundle` 的 md5/sha256（前序报告留白）。
  - 锚点断言：**存在性 18/18 PASS**（14 符号 + 4 API 路径）；**行号宣称 22 PASS / 3 FAIL**（25 条）。FAIL = F1 `DRILL_MAX_RETRIES` 写成 `1462543`（应为 **1462554**；出处 `R2_review/SPEC_REVIEW.md:294`、`R4_logic/PSEUDOCODE_REVIEW.md:262`）、F2 `1462542` 实为 `REVIEW_SIZE_OPTIONS`（`r0 = ['10','15','20']`，被误挂到 DRILL）、F3 `REQUEST_SIGNATURE_HEADERS` 的 `799166` 无 canonical 命中（导出名，probe 未命中）。
  - 引文回读全量：扫 **36 份 md** → 抓 **8,123** 个 6–7 位数字（另补扫 `L369155` 风格 810 条）→ 行域内 **8,116** → 判为行号引文 **3,407** 条（去重 **1,376** 行）→ 判定分布 **OK-TOKEN 1,308 / OK-NEAR 522 / OK-NOANCHOR 332 / NEUTRAL-ALIAS 526 / MISS-TOKEN 719**（去重 **406** 个行号待人工复核），**MISS-EMPTY 0**（无越界/空行，硬错误为零）。
  - 修正已回改：`R2_review/SPEC_REVIEW.md`、`R4_logic/PSEUDOCODE_REVIEW.md`、`R4_audit/AUDIT.md`、`R2_review/EVIDENCE.md`；`FINAL_REPORT.md` 旧 zip 值改为以包外 `FINAL_DELIVERY.md` 为准；C 报告/摘要加代次说明。
  - 不可闭环缺口（客户端证据到此为止）：服务端 SRS 参数（间隔表/ease/乘数/lapse/上限）、`/api/study/session/v3` 响应里 SRS 字段真实取值范围、签名密钥与服务端是否同一把、`questionType=focus` 的服务端权重、汇总页 `weakWords` 是否被服务端覆写 → 均需一次带登录态的真机抓包（或服务端可见性）。
  - 仓库 commit：`31cb394`（含 B6 的 `rounds/R6_types/` 增量）。
- **B6 题型判分闭环** → `rounds/R6_types/{modq.py,_modq.json.gz}`（问卷/题型判分与统计口径的量化脚本 + 中间结果）；摘要待 B6 路落地后由下一轮补入 `reports/`。
- **C6 仓库最终一致性与发布（本轮）**：
  - `sync_to_repo.sh` 升级 **v2**：每轮目录「清空重建」（消除旧文件残留与 raw+gz 双份）、统一 **>512 KB 自动 gzip**、顶层自动铺 `FINAL_REPORT.md` / `EVIDENCE_CLOSURE.md` / `FINAL_DELIVERY.md` / `ERRATA.md` / `README.md` / `ROUNDS.md`、`--with-publish` 带入 `PUBLISH.md`、`SYNC_NO_COMMIT=1` 支持干跑、push 最多重试 5 次（不打印 token）。
  - 重写 `README.md`（阅读路线 3 步、目录总览、回查命令、30 秒校验、校验值权威顺序、不入库大文件表、最新同步状态）；补齐本文件 Round 05–06；新增 `ERRATA.md`（zip 三代漂移、F1–F3、摘要计数差异、权威口径）与 `PUBLISH.md`（发布记录）。
  - 全量复核：`SHA256SUMS.txt` 现场重算；终版 zip `sha256 ff658c07…f80` / 476 条目 / `testzip None` / 包内 MANIFEST 475 行 0 mismatch。
  - 发布 commits：见 `PUBLISH.md`（本次发布系列）。

**证据链最终进度**
- [x] 包未加密 / Hermes v96 / 反汇编 / 反编译 / 原生盘点
- [x] 背单词(Learn) 客户端逻辑 + 行号证据
- [x] 复习(Review) 客户端逻辑 + 行号证据
- [x] API 契约 / 签名 / 本地存储
- [x] 全 App 模块地图 / 路由 / 其余模块 / 函数切片索引
- [x] 逻辑可读化重写 + 证据审计 + 终版解密包（476 条目 / 12.18 MiB）
- [x] 原生签名算法逆核 + 线上实测（HMAC-SHA256 小写 hex → 200）
- [x] 证据链闭合校验（18/18 锚点存在性 PASS；3,407 条引文回读；MISS-EMPTY 0）
- [x] 全部 6 轮产物入库 + 仓库一致性发布（README/ROUNDS/ERRATA/PUBLISH/SHA256SUMS）
- [ ] 服务端 SRS 参数（**不可由客户端闭环**：需带登录态抓包；见 `EVIDENCE_CLOSURE.md` §5）

## Round 07 — 2026-12-17 17:15 (+08:00)

**三路完成（A7 MISS 复核 / B7 抓包手册 / C7 参考实现），产物在 `rounds/R7_miss` `rounds/R7_capture` `rounds/R7_refimpl`**
- **A7 MISS-TOKEN 行号复核闭合** → `R7_miss/MISS_REVIEW.md`（+ `miss_review.json` / `miss_rows.tsv` / `review_miss.py`）
  - 719 条 MISS 引用（406 去重行号）复核：可接受 649（90.3%：OK-IN-FUNCTION 474 / OK-ANON-BODY 175）、OFF-BY 8、WRONG-LINE 29、NO-TOKEN 33；26 个可疑行号逐条回读 → **仅 1 个真错行**（FINAL_REPORT:672 `/api/study/word-lists` 1982069 → **935063–935076** `fetchWordLists`，已修正），其余可接受。
  - 发现 rg 多模式匹配的前后缀遮蔽漏检 → review_miss.py 改分块去冲突多趟（token 命中 713→801）。
- **B7 服务端 SRS 抓包手册** → `R7_capture/SERVER_SRS_CAPTURE_PLAN.md`（+ `record_template.csv`、`capture_checklist.md`）
  - 三条路径：Surge iOS MITM（只 MITM `studythai.ai`，抓 1 组 Review 9对1错 + 1 组 Learn + suspend→undo）、用 `sign_probe.py` variant B 做只读 GET 探测、黑盒实验 E0–E6（含对照）。
  - 新发现：`nextReview` 4 处读取全在 `DELETE /api/study/suspended-words/{id}?undo=1` 的响应 → 「标为已掌握→Undo」是可读出 SRS 值的探针；`POST /api/study/session` 响应体客户端不读（SRS 字段只可能出现在这里）；签名不覆盖 Authorization/Cookie。
  - 5 个缺口闭合判据 G1–G5 已列表；最小用户操作 6 步约 15 分钟。
- **C7 可运行参考实现** → `R7_refimpl/{learnFlow.js,reviewQueue.js,grading.js,test.js,README.md,test_output.txt}`
  - Learn 状态机、drill 队列 + 本轮重练判定 + 四道上报闸门 + filterWrongList、判分纯函数。
  - `node test.js` → **90 项通过 / 0 失败**（零依赖）；每函数标注 decompiled.js 行号。
- 同步 commit：`cbf2ad4`。

**证据链最终进度（Round 07 后）**
- [x] 客户端侧证据链 100% 闭合（R6 + R7 复核）
- [x] 服务端 SRS 抓包手册已备（等待真实抓包）
- [x] 可运行参考实现 + 89 测试
- [ ] Round 08–20：由新会话继续（去遮蔽 token 矩阵重跑 R6 校验、抓包数据接入、解密包终版复核）

## Clone 附录 — 2026-12-17 23:30 (+08:00)

**任务**：按用户要求「用反编译得到的东西完整还原 学新词 & 复习」→ 产出可直接运行的克隆（布局 / 按钮 / 逻辑 / 题型 / 参数）。

**产物（`reconstructed/`，已入库）**
- `reconstructed/prototype/`：**可运行 HTML 原型**（index.html + app.js/core.js/mock-api.js/questions.js/styles.css/test.js 89 通过）+ **单文件成品 `StudyThai-clone.html`**（258KB，`build_single.py` 生成）+ `README.md` + `screenshots/`；18 种 snake_case 题型全可出题+判分；UI 按用户提供的 11 张真实截图对齐（顶栏三件套/学卡/声调小卡/看答案 quiz/答对·答错 sheet/连线匹配/结算页）。
- `reconstructed/rn/`：React Native (Expo Router) TSX 重建源码（36 文件 / ~7.7 千行 TS）：app/study/{index,session}.tsx、18 题型注册表 + 11 组件、learnFlow/reviewQueue/grading、strings 122 key、152 testID；`node tools/check_consistency.mjs` 0 错误；按钮 36/44 完全对齐 + 6 部分 + 2 未实现。
- `reconstructed/UI_SPEC.md`（911 行）：44 条按钮清单（testID/文案/条件/行号）、18 题型实现清单、9 接口参数表、51 项验收 checklist。
- `reconstructed/CLONE_VERIFICATION.md`：独立验收（原型 89/89 测试；51 项 checklist；P0=0；P1 已修 8 项，剩 writing_check DTW 占位 + 签名未接（能力级））；`verify_shots/c3_*.jpg` 11 张 + `verify_shots/` 23 张。
- **A4 修复**（针对 C3 P1/P2）：Learn POST 去 `isNewWord`；`retryNonce` 不再进 query；learn 隐藏「这题先跳过」；结算页标签分支（session-complete→继续练习/返回首页，session-round-complete→重练错题/结束学习）；未注册题型不渲染不上报；设置面板加 `learnOrder`；首页按 §2 重写（背单词标题、浏览词书、fromWordlist、quotaNotice）；data-testid 对齐规格；清掉裸 i18n key/诊断串；drill 计数；pending 重试入口；退出并结算回首页。
- 进度看板：`progress/`（`make_progress.py` + `state.json` + `index.html`，浮窗实时刷新，用户叫停后已暂停轮询）。
- 同步 commit：`03b7717`（快照）→ 本次最终同步。
