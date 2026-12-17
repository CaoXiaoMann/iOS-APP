# MISS_REVIEW — 第 7 轮 / A7 路：MISS-TOKEN 行号复核闭合

生成时间：2026-12-17 17:00:53　|　复核脚本：`decomp/R7_miss/review_miss.py`　|　报告生成：`decomp/R7_miss/make_report.py`
　|　机读产物：`miss_review.json`、`miss_rows.tsv`

## 0. 结论摘要

- 复核对象：R6 `citations.tsv` 中 verdict=`MISS-TOKEN` 的 **719 条引用 / 406 个去重行号**（与 `EVIDENCE_CLOSURE.md` §4.2 的 406 一致）。
- 机器分类（逐条）：**OK-IN-FUNCTION 474**、**OK-ANON-BODY 175**（两者合计 **可接受 649 条 = 90.3%**）、**OFF-BY 8**、**WRONG-LINE 29**、**NO-TOKEN 33**。
- 按去重行号（406 个，取多数票）：可接受 **375**、OFF-BY **3**、WRONG-LINE **14**、NO-TOKEN **14**。
- 对 OFF-BY / WRONG-LINE 共 **37 条引用 / 26 个行号**逐个回读 `decompiled.js` 后：**1 个真错行 → 已修正**，**25 个可接受 → 不改**（见 §3；每个结论都带 decompiled.js 原文）。
- NO-TOKEN **33 条 / 23 个行号**（按去重行号多数票口径为 14 个）为「引文抽不出代码 token 或 token 是伪代码别名」，逐个回读被引行原文后人工判为可接受（§4）。
- 本轮**只改了 1 处行号**：`R5_report/FINAL_REPORT.md:672` 的 `/api/study/word-lists` 行号 `1982069` 区 → `935063`–`935076`（`fetchWordLists`）。其余报告 md 与 `R6_closure/` 下历史文件**未改动**。

## 1. 判定口径（review_miss.py 实现）

1) 从**原始报告 md 行**+ TSV `context` 用 R6 同一套 `strong_tokens()` 抽「像代码」的 token；
2) 只保留「在 `decompiled.js` 真实存在 + 非通用词（POST/GET/…）+ 产物内出现次数 ≤40」的稀有 token 当锚点；
3) 用单趟扫描建**函数帧栈**（`X = function(...) { // Original name: Y` 起，花括号平衡 + 字符串剥离后定界，共 75,675 帧），取被引行的**最内层帧**与**祖先帧链**；
4) 依次判：±200 行命中 → 最内层/祖先/同体帧命中 → 模块注册（`__d` bind）行的同模块工厂体命中 → 引文字面量（含中文）命中 → md 行自带区间覆盖 → 否则按最近 token 出现距离分 `OFF-BY`(≤3000 行) / `WRONG-LINE`(>3000 行)。

| 类别 | 判据 | 语义 |
|---|---|---|
| OK-IN-FUNCTION | 稀有锚点 token 在被引行 ±200 行内 / 在被引行所属或祖先具名函数体内 / 引文字面量就在被引行 ±3 / 行号是 `__d` 模块注册行而 token 在同模块工厂体内 | ✅ 可接受（只是不在 R6 的 ±30 窗口） |
| OK-ANON-BODY | 被引行在匿名闭包/生成器体内（无 `Original name`），token 在该体内 | ✅ 可接受（R6 口径无法定位函数名） |
| OFF-BY | ±200 与所属/祖先函数体内均无命中，token 落在附近某函数（≤3000 行） | ⚠ 人工复核 |
| WRONG-LINE | token 只出现在 >3000 行外 | ⚠ 人工复核 |
| NO-TOKEN | 抽不出锚点 token（纯中文叙述 / 伪代码别名 / 通用词） | — 机器判不了，人工兜底 |

## 2. 分类统计

### 2.1 逐条（719 条引用）

| 类别 | 条数 | 占比 |
|---|---:|---:|
| OK-IN-FUNCTION | 474 | 65.9% |
| OK-ANON-BODY | 175 | 24.3% |
| OFF-BY | 8 | 1.1% |
| WRONG-LINE | 29 | 4.0% |
| NO-TOKEN | 33 | 4.6% |

### 2.2 按去重行号（406 个）

| 类别 | 行号数 | 占比 |
|---|---:|---:|
| OK-IN-FUNCTION | 274 | 67.5% |
| OK-ANON-BODY | 101 | 24.9% |
| OFF-BY | 3 | 0.7% |
| WRONG-LINE | 14 | 3.4% |
| NO-TOKEN | 14 | 3.4% |

### 2.3 按报告分布

| 报告 md | MISS 条数 | 可接受(IN+ANON) | OFF-BY | WRONG-LINE | NO-TOKEN |
|---|---:|---:|---:|---:|---:|
| R3_map/APP_MAP.md | 142 | 132 | 0 | 5 | 5 |
| R5_report/FINAL_REPORT.md | 128 | 114 | 2 | 6 | 6 |
| R4_logic/LEARN_REVIEW_LOGIC.md | 77 | 71 | 0 | 1 | 5 |
| R2_review/SPEC_REVIEW.md | 34 | 34 | 0 | 0 | 0 |
| R2_learn/SPEC_LEARN.md | 33 | 30 | 0 | 2 | 1 |
| shared/R4_logic.md | 31 | 30 | 0 | 0 | 1 |
| R3_modules/MODULES.md | 25 | 21 | 1 | 2 | 1 |
| R4_audit/AUDIT.md | 24 | 21 | 2 | 0 | 1 |
| R4_logic/PSEUDOCODE_REVIEW.md | 22 | 19 | 0 | 1 | 2 |
| R4_logic/API_SEQUENCE.md | 21 | 20 | 0 | 1 | 0 |
| R2_learn/EVIDENCE.md | 20 | 17 | 0 | 2 | 1 |
| R4_logic/PSEUDOCODE_LEARN.md | 20 | 15 | 0 | 4 | 1 |
| shared/R2_review.md | 18 | 18 | 0 | 0 | 0 |
| R2_contract/SPEC_CONTRACT.md | 17 | 16 | 0 | 1 | 0 |
| R2_contract/EVIDENCE.md | 16 | 15 | 0 | 0 | 1 |
| R3_map/EVIDENCE.md | 16 | 13 | 1 | 2 | 0 |
| R2_review/EVIDENCE.md | 14 | 14 | 0 | 0 | 0 |
| shared/R4_audit.md | 14 | 12 | 1 | 1 | 0 |
| shared/R5_report.md | 14 | 14 | 0 | 0 | 0 |
| shared/R3_map.md | 13 | 6 | 0 | 0 | 7 |
| shared/R2_learn.md | 11 | 10 | 0 | 0 | 1 |
| shared/R3_modules.md | 4 | 2 | 1 | 1 | 0 |
| shared/R2_contract.md | 2 | 2 | 0 | 0 | 0 |
| shared/R3_split.md | 2 | 2 | 0 | 0 | 0 |
| R3_split/README.md | 1 | 1 | 0 | 0 | 0 |

## 3. OFF-BY / WRONG-LINE 逐行人工复核（37 条引用 / 26 个行号）

| # | 机判 | 行号 | 报告:md行 | 人工结论 | 手法/类别 | 证据（decompiled.js 行号: 原文） |
|---:|---|---:|---|---|---|---|
| 1 | OFF-BY | `369496` | R3_map/EVIDENCE.md:160 | 可接受 | 模块注册(__d bind)行 | `369494 / 369496`：r8 = 1081; + r7 = r10.bind(r2)(r9, r8, r7); → `(auth)/_layout.tsx` 确为 mod1081 |
| 2 | WRONG-LINE | `696786` | R5_report/FINAL_REPORT.md:632 | 可接受 | i18n 文案（繁体） | `696786`：r2 = {'label': '高頻義項', 'description': '其他常用義項，預設義項熟練後在學新詞裡逐個解鎖'}; → 正是指南文案、且确实没有数字 |
| 3 | WRONG-LINE | `697122` | R4_logic/PSEUDOCODE_LEARN.md:518 | 可接受 | i18n 条目块起点（值在 +2 行） | `697124`：r3 = '暫時沒有新詞可學'; → 即 `learn.empty.title` 的繁体值 |
| 4 | WRONG-LINE | `807510` | R3_modules/MODULES.md:497 | 可接受 | 引文字面量命中 | `807510`：r0 = 'Web platform detected. Using RevenueCat in Browser Mode.'; → 与「Web 回退 Browser Mode」一致 |
| 5 | WRONG-LINE | `931380` | R2_contract/SPEC_CONTRACT.md:15 | 可接受 | 区间落在 ai-fetch 底层体内 | `931328 / 931339`：Original name: aiFetchRaw @931328、_aiFetchRaw @931339；931380–931620 在其体内 |
| 6 | WRONG-LINE | `948817` | R3_map/APP_MAP.md:326 | 可接受 | 语义锚点（token 是描述词，不是该行标识符） | `948817`：r0 = '/v1/products/'; → 正是 `/v1/products?id=` 那条请求 |
| 7 | WRONG-LINE | `948867` | R3_map/APP_MAP.md:326 | 可接受 | 语义锚点 | `948867`：r23 = '/v1/products/'; |
| 8 | WRONG-LINE | `1048111` | R3_map/APP_MAP.md:149 | 可接受 | 位移记号（旧值→新值） | `1408111`：r1 = '/api/messages/unread-count'; → md 写 `useUnreadMessagesCount`(L1048111→L1408111)，新值正确；1048111 本身是 `MoveTopIcon` reify 行 |
| 9 | WRONG-LINE | `1407137` | R5_report/FINAL_REPORT.md:638 | 可接受 | 语义锚点（Dashboard 卡） | `1407137`：r7 = {'tonal': 'review', 'testID': 'dashboard-review-block'}; |
| 10 | WRONG-LINE | `1407221` | R5_report/FINAL_REPORT.md:638 | 可接受 | 语义锚点（Dashboard 卡跳转） | `1407221`：r0 = '/study/session?mode=review'; |
| 11 | WRONG-LINE | `1445286` | shared/R3_modules.md:22 | 可接受 | 语义锚点 | `1445286`：r0 = '/api/leaderboard?type=weekly&limit='; → 对应「排行榜」 |
| 12 | OFF-BY | `1461868` | R4_audit/AUDIT.md:80; R5_report/FINAL_REPORT.md:913; shared/R4_audit.md:28 | 可接受 | 位移记号（旧值→新值） | `1461853`：Original name: partialize @1461853；md 明写 partialize 1461868→1461853 |
| 13 | WRONG-LINE | `1462440` | R5_report/FINAL_REPORT.md:38 | 可接受 | 语义锚点（drill 通道） | `1462440`：r0 = function(a0, a1) { // Original name: drillAnswerWrong, … |
| 14 | WRONG-LINE | `1739936` | R3_map/APP_MAP.md:141 | 可接受 | 语义锚点 | `1739936`：r3 = '/api/conversation/'; → 对应 `/api/conversation/{id}` |
| 15 | OFF-BY | `1761526` | R4_audit/AUDIT.md:80; R5_report/FINAL_REPORT.md:913; shared/R3_modules.md:28; shared/R4_audit.md:28 | 可接受 | 位移记号（旧值→新值） | `1761535`：r9 = 'course-v3'; → md 明写 course-v3 1761526→1761535 |
| 16 | OFF-BY | `1761535` | R5_report/FINAL_REPORT.md:741 | 可接受 | 引文字面量命中 | `1761535`：r9 = 'course-v3'; → 与「键带 contentRevision 的 course-v3」一致 |
| 17 | OFF-BY | `1793160` | R3_modules/MODULES.md:144 | 可接受 | 引文字面量命中 | `1793160`：r4 = r0.URLSearchParams; → 与「{URLSearchParams(tab,limit,search)}」一致 |
| 18 | WRONG-LINE | `1846737` | R3_map/APP_MAP.md:190 | 可接受 | 引文字面量命中 | `1846737`：r7 = 'v3'; → 对应 `course/v3` |
| 19 | WRONG-LINE | `1846789` | R3_map/EVIDENCE.md:197 | 可接受 | 模块注册(__d bind)行 | `1846787 / 1846789`：r8 = 8476; + r7 = r10.bind(r2)(r9, r8, r7); → `course/_layout.tsx` 确为 mod8476 |
| 20 | WRONG-LINE | `1982069` | R5_report/FINAL_REPORT.md:672 | **需修正（已改）** | 真错行 | `935063 / 935076`：1982069–1982101 是 `/api/study/learned`（1982097 = r0 = '/api/study/learned?';）；`/api/study/word-lists` 只出现 1 次：935063 = r1 = '/api/study/word-lists';（fetchWordLists），currentId @935076 = r1 = r0.currentId; |
| 21 | WRONG-LINE | `1984930` | R3_map/EVIDENCE.md:282 | 可接受 | 模块注册(__d bind)行 | `1984926 / 1984930`：r8 = 8787; + bind 行 → `learned-words.tsx` 确为 mod8787 |
| 22 | WRONG-LINE | `2024484` | R2_learn/SPEC_LEARN.md:124; R2_learn/EVIDENCE.md:95; R4_logic/PSEUDOCODE_LEARN.md:166 | 可接受 | React setter 伪代码别名 | `2024484`：r5 = _closure2_slot32; → md 自注 slot32，即 setSession |
| 23 | WRONG-LINE | `2024518` | R2_learn/SPEC_LEARN.md:128; R2_learn/EVIDENCE.md:100; R4_logic/PSEUDOCODE_LEARN.md:174 | 可接受 | React setter 伪代码别名 | `2024518`：r4 = _closure2_slot36; → md 自注 slot36，即 setLoading |
| 24 | WRONG-LINE | `2024522` | R4_logic/API_SEQUENCE.md:98; R4_logic/LEARN_REVIEW_LOGIC.md:176; R4_logic/PSEUDOCODE_LEARN.md:162 | 可接受 | 分支标号（伪代码区间起点） | `2024522`：case 417: → 空/阻断分支入口 |
| 25 | WRONG-LINE | `2028145` | R4_logic/PSEUDOCODE_REVIEW.md:294 | 可接受 | React setter 伪代码别名 | `2028145`：_closure5_slot1 = r5; → setSession(prev => …) 的 slot 赋值 |
| 26 | WRONG-LINE | `2094935` | R3_modules/MODULES.md:295 | 可接受 | 模块注册(__d bind)行 | `2094931 / 2094935`：r8 = 8944; + bind 行；同工厂体内含 onSubmit/onLayout/onContentSizeChange（typing 输入屏） |

**判据小结**：26 个行号里，
- **1 个真错行**（`1982069`，见 §5）；
- 3 个「React setter 伪代码别名」（`setSession`/`setLoading` → 产物是 `_closureN_slotM` 间接调用）；
- 3 个「位移记号」`旧行→新行`（报告自己已把新值写在同一行，旧值不是错行）；
- 4 个「模块注册 `__d` bind 行」（模块 id 在绑定行前 2 行 `r8 = NNNN` 可现场核对）；
- 其余为 semantic 锚点 / i18n 繁体文案 / 分支标号（引文 token 是描述词，行号本身指向的位置与结论一致）。

## 4. NO-TOKEN 残余（33 条 / 23 个行号；多数票口径 14 个）

这些行号**没有可用代码 token 可校验**（引文是中文叙述、伪代码别名或通用词），机器判定为「判不了」；逐个回读被引行原文如下，**人工判为可接受，不改**：

| 行号 | 报告:md行 | decompiled.js 该行原文 | 一致性 |
|---:|---|---|---|
| `1982097` | shared/R3_map.md:38 | `r0 = '/api/study/learned?';` | 行存在且与引文语义一致 |
| `1984944` | R3_modules/MODULES.md:146; R4_logic/LEARN_REVIEW_LOGIC.md:33 | `r0 = function(a0) { // Original name: suspendWord, environment: r2` | 行存在且与引文语义一致 |
| `1984997` | shared/R3_map.md:38 | `r0 = '/api/study/suspended-words';` | 行存在且与引文语义一致 |
| `1985011` | shared/R3_map.md:38 | `r0 = '/api/study/suspended-words';` | 行存在且与引文语义一致 |
| `2024039` | R3_map/APP_MAP.md:207; shared/R3_map.md:38 | `r0 = '/api/study/session/v3?';` | 行存在且与引文语义一致 |
| `2024213` | R3_map/APP_MAP.md:207; shared/R3_map.md:38 | `r1 = '/api/study/session/v3';` | 行存在且与引文语义一致 |
| `2026291` | R4_logic/PSEUDOCODE_REVIEW.md:143 | `case 324:` | 行存在且与引文语义一致 |
| `2026395` | R2_contract/EVIDENCE.md:147 | `r6['sessionId'] = r5;` | 行存在且与引文语义一致 |
| `2026416` | R3_map/APP_MAP.md:207; shared/R3_map.md:38 | `r5 = '/api/study/session';` | 行存在且与引文语义一致 |
| `2026573` | R5_report/FINAL_REPORT.md:435; shared/R2_learn.md:44; shared/R4_logic.md:51 | `r10 = _closure1_slot2;` | 行存在且与引文语义一致 |
| `2026640` | R4_logic/LEARN_REVIEW_LOGIC.md:30 | `r9 = r13.bind(r15)(r9, r12);` | 行存在且与引文语义一致 |
| `2026680` | R2_learn/SPEC_LEARN.md:22 | `r9 = _closure1_slot8;` | 行存在且与引文语义一致 |
| `2026704` | R3_map/APP_MAP.md:207; R4_audit/AUDIT.md:49; R5_report/FINAL_REPORT.md:435; shared/R3_map.md:38 | `r3 = '/api/study/session';` | 行存在且与引文语义一致 |
| `2026794` | R5_report/FINAL_REPORT.md:435 | `r7 = 'DAILY_NEW_WORD_LIMIT_REACHED';` | 行存在且与引文语义一致 |
| `2026816` | R5_report/FINAL_REPORT.md:435 | `r7 = 'LEARN_SESSION_EXPIRED';` | 行存在且与引文语义一致 |
| `2026838` | R5_report/FINAL_REPORT.md:435 | `r7 = 'SENSE_CARD_UNAVAILABLE';` | 行存在且与引文语义一致 |
| `2027150` | R2_learn/EVIDENCE.md:231 | `r1 = _closure2_slot48;` | 行存在且与引文语义一致 |
| `2027177` | R4_logic/PSEUDOCODE_LEARN.md:322 | `case 188:` | 行存在且与引文语义一致 |
| `2027643` | R4_logic/LEARN_REVIEW_LOGIC.md:28 | `r1 = function* () { // Environment: r0` | 行存在且与引文语义一致 |
| `2027659` | R5_report/FINAL_REPORT.md:338; R4_logic/LEARN_REVIEW_LOGIC.md:28 | `r7 = r1.correct;` | 行存在且与引文语义一致 |
| `2028224` | R4_logic/LEARN_REVIEW_LOGIC.md:441 | `return r1;` | 行存在且与引文语义一致 |
| `2028301` | R4_logic/PSEUDOCODE_REVIEW.md:239 | `r0 = _closure2_slot87;` | 行存在且与引文语义一致 |
| `2085756` | R3_map/APP_MAP.md:252 | `r2 = '/api/training/syllable/session';` | 行存在且与引文语义一致 |

## 5. 修正清单（共 1 处）

| # | 文件:md行 | before | after | 证据 |
|---:|---|---|---|---|
| 1 | `decomp/R5_report/FINAL_REPORT.md:672` | `` `/api/study/word-lists` … `1982069` 区 `` | `` `935063`–`935076`（`fetchWordLists`；路径 @`935063`、`currentId` @`935076`） `` | `935063: r1 = '/api/study/word-lists';`（全产物仅此 1 处，在 `fetchWordLists` 体内）；`935076: r1 = r0.currentId;`；原引 `1982069`–`1982101` 实为 `/api/study/learned`（`1982097: r0 = '/api/study/learned?';`），与该 md 上一行重复。另 `R3_map/APP_MAP.md:207` 本来写的就是 `L935063`，可交叉印证 |

其余报告 md 未作任何改动；`decomp/R6_closure/` 下历史文件未触碰。

## 6. 可接受样本（带 decompiled.js 原文，抽样 8 条）

| 行号 | 判定 | 报告:md行 | 锚点 token 落点 | 证据 |
|---:|---|---|---|---|
| `2027643` | OK-ANON-BODY | R2_learn/SPEC_LEARN.md:265; R2_learn/EVIDENCE.md:273 | ±200 行内命中 token=`handleLearnTestDone`@2027752(Δ+109)；所属=匿名闭包/生成器 | `2027752: r0 = function() { // Original name: handleLearnTestDone, environment: r0` |
| `2024217` | OK-IN-FUNCTION | R5_report/FINAL_REPORT.md:267; R5_report/FINAL_REPORT.md:482 | ±200 行内命中 token=`suppressPaymentRequired`@2024233(Δ+16)；所属=get | `2024233: r0['suppressPaymentRequired'] = r4;` |
| `1984944` | OK-ANON-BODY | R2_learn/SPEC_LEARN.md:326; R2_review/SPEC_REVIEW.md:234 | ±200 行内命中 token=`suspendWord`@1984944(Δ+0)；所属=匿名闭包/生成器 | `1984944: r0 = function(a0) { // Original name: suspendWord, environment: r2` |
| `2031204` | OK-ANON-BODY | R2_review/SPEC_REVIEW.md:179; R5_report/FINAL_REPORT.md:38 | ±200 行内命中 token=`/study/session`@2031231(Δ+27)；所属=匿名闭包/生成器 | `2031231: r3 = '/study/session';` |
| `2027934` | OK-IN-FUNCTION | R2_review/SPEC_REVIEW.md:207; R2_review/EVIDENCE.md:101 | 祖先函数体内命中 token=`continueDrill`@2028237(Δ+303)；所属外层函数=(匿名)@2027928 | `2028237: r0 = function(a0) { // Original name: continueDrill, environment: r0` |
| `2033163` | OK-ANON-BODY | R2_learn/SPEC_LEARN.md:217; R2_learn/SPEC_LEARN.md:223 | ±200 行内命中 token=`LearnWordHead`@2033163(Δ+0)；所属=匿名闭包/生成器 | `2033163: r0 = function(a0) { // Original name: LearnWordHead, environment: r2` |
| `2027115` | OK-IN-FUNCTION | R2_learn/SPEC_LEARN.md:232; R2_learn/EVIDENCE.md:224 | ±200 行内命中 token=`advanceLearn`@2027200(Δ+85)；所属=StudySessionScreenInner | `2027200: r0 = function(a0) { // Original name: advanceLearn, environment: r0` |
| `2032662` | OK-ANON-BODY | R2_learn/SPEC_LEARN.md:200; R4_audit/AUDIT.md:47 | ±200 行内命中 token=`completeLearnStudy`@2032662(Δ+0)；所属=匿名闭包/生成器 | `2032662: r0 = function(a0) { // Original name: completeLearnStudy, environment: r1` |

## 7. 残余问题与限制

1. **rg 多模式定位的「遮蔽」坑（已修）**：`rg -F -f <token 表>` 用 Aho-Corasick，若 token A 是 B 的**前缀**（同起点取短者）或**后缀**（左端先命中 B 后跳过 A），B/A 会静默漏报 —— 实测 1209 个 token 一趟只命中 **713** 个。`review_miss.py` 现按 200 个一批、每批跑 3 趟（全量 / 去掉「是别人真前缀」的短 token / 去掉「含别人做前缀或后缀」的长 token）取并集，命中升到 **801** 个（`StudySessionScreenInner` 这类被 `StudySessionScreen` 遮蔽的 token 现已能定位）。R6 的 `verify_citations.py` 仍是一趟跑法，其 token 命中矩阵有同样漏检（这会让部分本可 `OK-TOKEN` 的引用掉进 `MISS-TOKEN`）。
2. **NO-TOKEN 的 33 条无法程序化闭环**（§4），只能人工判。
3. 机器判定的阈值（±200 行 / ≤3000 行 / 稀有度 ≤40 次）是经验值：`OFF-BY` 与 `WRONG-LINE` 只是「值得人工看一眼」的排队器，不代表错行；真正的结论在 §3。
4. 建议 R8：用「去遮蔽 token 矩阵」重跑 R6 的 `verify_citations.py`，可把现在 719 条 MISS-TOKEN 里的相当一部分直接判成 `OK-TOKEN/OK-NEAR`。

