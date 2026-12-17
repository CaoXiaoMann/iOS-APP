# EVIDENCE_CLOSURE — 证据链闭合校验报告（第 6 轮 / A6 路）

生成时间：2026-12-17 15:48:23　|　生成脚本：`decomp/R6_closure/verify_citations.py`（本文件中的所有数字均由脚本现场计算，未从任何报告抄写）

## 0. 结论摘要

- 扫描 **36 份 md**（A/B/C + R2×3 + R3×2 + R4×2 + R5 + shared + 交付包 README），抓取到 **8123** 个 6–7 位数字（规格正则 `\b(1?\d{6,7})\b`，另补扫 `L369155` 风格 810 条）。
- 其中落在 decompiled.js 行域 `1..2123259` 内的 **8116** 条；被判为「行号引文」**3407** 条，被判为「非行号数字（体积/计数/版本/时间等）」**4709** 条。
- 引文回读结果：**OK-TOKEN 1308**（上下文代码 token 在被引行 ±3 命中）、**OK-NEAR 522**（±30 命中，区间/体引用）、**OK-NOANCHOR 332**（纯中文叙述、抽不出代码 token，只验证行存在且非空）、**NEUTRAL-ALIAS 526**（上下文 token 是伪代码别名，产物里根本不存在，无法自动判定）、**MISS-TOKEN 719** / **MISS-EMPTY 0**（需人工复核）。
- 关键锚点：**存在性 18/18 PASS**；行号断言 **PASS 22 / FAIL 3**（共 25 条宣称）。
- 结论：**证据链可闭合**（IPA→jsbundle→反编译产物→行号→结论 全链路校验值均可现场重算且一一对应）；存在 **3 处行号宣称偏差需修正**（详见 §2 / §4），以及 **406 个** 需人工复核的 MISS 行号（详见 §4.2）与服务端参数类**不可闭环缺口**（详见 §5）。

## 1. 证据链闭环清单（逐环节校验值，现场计算）

| # | 环节 | 对象 | 规模 | 校验值（本次现场计算） | 与报告一致性 |
|---|---|---|---|---|---|
| 1 | 原始 IPA（只读，未改动） | `shared-3CBE74CB_StudyThai.ai_1.0.16.ipa` | 27,678,533 B | sha256 `66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192` | ✅ 与 FINAL_REPORT §1.3 一致 |
| 2 | 解包（`unzip -d ipa/`，只读） | `ipa/Payload/StudyThai.app/` | 249 文件 / 70,987,522 B | 逐文件 sha256 见 `decrypted/.../metadata/inventory.csv` | ✅ 与 C/A 报告 249 文件 / 70,987,522 B 一致 |
| 3 | Hermes 字节码 | `main.jsbundle` | 22,088,219 B | md5 `3b60bd9e631f9be2cd1cc1e306481056`<br>sha256 `b2d8a4d78f0259f20c9ca5f02b042d27f8026f22ccc6ebc22589a2359c03ca3e` | ⚠ 报告只给了字节数（22,088,219）未记 md5/sha256 → 本报告补记 |
| 4 | Hermes 版本 | `main.jsbundle` 头部 | magic `c61fbc03c103191f`，version 字段 = **96** | 头部 hex `c61fbc03c103191f60000000c84a5f7e` | ✅ 与 A/B/C 报告「明文 Hermes v96」一致 |
| 5 | 反汇编 | `decomp/A/disasm.hasm` | 2,595,303 行 / 168,976,820 B | md5 `a4a21c6ab54725f522340100a274588e` | ✅ 与 A 报告 `a4a21c6ab54725f522340100a274588e` 一致 |
| 6 | hermes-dec 版本 | pip 安装（`pip_hermes.log`） | — | **0.1.8** | ✅ 与 FINAL_REPORT §2.2「hermes-dec 0.1.8」一致 |
| 7 | 反编译产物 | `decomp/A/decompiled.js` | **2,123,259 行** / 83,903,181 B | md5 `a1d76d8433daeadabe4090eb2214b82d` | ✅ 与 A 报告 `a1d76d84…` 一致 |
| 8 | 各报告行号 | 本报告 §2 / §3 全量校验 | 3407 条引文 / 25 条锚点宣称 | 见 §2、§3 | ⚠ 见 §2 FAIL 项 |
| 9 | 交付包（解密包）zip | `decrypted/StudyThai.ai_1.0.16_decrypted.zip` | 12,761,103 B / 474 条目 / `testzip=None` | sha256 `3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1` | ⚠ 第 3 代（本轮期间被并发重打包，代次见 §4.3）；FINAL_REPORT §1.3 仍写第 1 代旧值 |
| 10 | 包内 MANIFEST 自校验 | `decrypted/.../MANIFEST.sha256` | 473 行 | 与 zip 条目数对应 | ✅ |
| 11 | 仓库 commit | `https://github.com/CaoXiaoMann/iOS-APP.git` | HEAD `0f208eec7654debc29b33d02a1955ec81b732fa0` | 2026-12-17 15:33:36 +0800 decompile StudyThai 第5轮: 原生签名算法逆核实测(HMAC-SHA256+小写hex→200) + FINAL_REPORT | 工作区有未提交改动（本轮产物尚未入库） |

**链路串接说明**：`IPA sha256 66bebaa1…` → 解包得 `main.jsbundle`（md5 `3b60bd9e…`，头 `c61fbc03 c103191f` = Hermes **v96**）→ `hermes-dec 0.1.8` 的 `hbc-decompiler` 输出 `decompiled.js`（md5 `a1d76d84…`，2,123,259 行）→ 各轮报告的行号引文都指向这个文件 → 本脚本对其中每一条按行号回读原文校验 → 交付包 zip 的 sha256 由同一批产物打包而成。任一环节被替换（jsbundle 变了 / 反编译工具版本变了 / 行号被改）都会使 md5 或行号断言失败，因此该链是**单向可验证**的。

### 1.1 可复现命令

```bash
cd /var/minis/workspace/StudyThai
sha256sum /var/minis/attachments/uploads/shared-3CBE74CB_StudyThai.ai_1.0.16.ipa   # -> 66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192
md5sum    ipa/Payload/StudyThai.app/main.jsbundle                                 # -> 3b60bd9e631f9be2cd1cc1e306481056
md5sum    decomp/A/decompiled.js                                                  # -> a1d76d8433daeadabe4090eb2214b82d
wc -l     decomp/A/decompiled.js                                                  # -> 2123259
sha256sum decrypted/StudyThai.ai_1.0.16_decrypted.zip                             # -> 3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1
python3   decomp/R6_closure/verify_citations.py                                   # 本报告全部数字
```

## 2. 锚点断言结果表（存在性 + 行号一致性）

判定规则：① **存在性**＝符号在 `decompiled.js` 中出现 ≥1 次；② **行号一致性**＝|报告宣称行号 − 实际 canonical 行| ≤ 5 → `PASS`；若宣称行 ±5 内匹配内容 probe（该锚点特有代码特征）→ `PASS(内容)`；若宣称行落在锚点函数体跨度内 → `PASS(体)`；否则 `FAIL`。

| 锚点 | 符号 | 类型 | 出现次数 | 存在性 | 实际定位（定义 / 导出 / 值） | 报告宣称 | 出处 | 判定 | 说明 |
|---|---|---|---:|---|---|---|---|---|---|
| **A1** | `createLearnFlow` | func | 3 | PASS | `定义 2032580 / 导出 None / 体跨度 2032580–2032640` | `2032580` | R2_learn/SPEC_LEARN.md §E3.2、R2_learn/EVIDENCE.md E3.2、R4_logic/LEARN_REVIEW_LOGIC.md、shared/R4_logic.md | **PASS** | ±5 命中 canonical 2032580（偏差 +0） |
| **A2** | `LEARN_STUDY_BEFORE_TEST` | const | 1 | PASS | `名 2032556 / slot0 赋值 2032835 / 值 2032834` | `2032996` | R5_report/FINAL_REPORT.md §290、R4_logic/LEARN_REVIEW_LOGIC.md:185、R4_audit/AUDIT.md(2032995–2033000) | **PASS(内容)** | 第 2032996 行匹配 /'min': 2, 'max': 3/（偏差 +0） |
| **A3** | `LEARN_MAX_WRONG` | const | 1 | PASS | `名 2032578 / slot2 赋值 2033000 / 值 2032999` | `2032995` | R4_logic/LEARN_REVIEW_LOGIC.md、shared/R4_logic.md（2032995–2033000）、FINAL_REPORT | **PASS** | ±5 命中 canonical 2032998（偏差 -3） |
| **A4** | `handleLearnTestDone` | func | 1 | PASS | `定义 2027752 / 导出 None / 体跨度 2027752–2027812` | `2027752` | R4_audit/AUDIT.md #38（修正值）、FINAL_REPORT §341/§432、shared/R4_audit.md | **PASS** | ±5 命中 canonical 2027752（偏差 +0） |
|  |  |  |  |  |  | `2027643` | R2_learn/SPEC_LEARN.md:265、R2_learn/EVIDENCE.md E5.3、shared/R2_learn.md（匿名生成器体） | **PASS(内容)** | 第 2027647 行匹配 /handleLearnTestDone|StartGenerator/（偏差 -4） |
| **A5** | `createDrillQueue` | func | 3 | PASS | `定义 1462414 / 导出 1462430 / 体跨度 1462414–1462430` | `1462414` | R4_logic/LEARN_REVIEW_LOGIC.md:406、shared/R4_logic.md:23 | **PASS** | ±5 命中 canonical 1462414（偏差 +0） |
|  |  |  |  |  |  | `1462431` | 任务书随附宣称『1462431 附近』 | **PASS** | ±5 命中 canonical 1462430（偏差 +1） |
| **A6** | `DRILL_MAX_RETRIES` | const | 1 | PASS | `名 1462412 / slot6 赋值 1462555 / 值 1462554` | `1462554` | R4_audit/AUDIT.md #25、FINAL_REPORT:559/596、shared/R4_audit.md:66 | **PASS** | ±5 命中 canonical 1462554（偏差 +0） |
|  |  |  |  |  |  | `1462543` | R2_review/SPEC_REVIEW.md:294、R4_logic/PSEUDOCODE_REVIEW.md:262 | **FAIL** | 既非名行也非值行；最近 canonical = 1462553（偏差 -10） |
|  |  |  |  |  |  | `1462542` | R4_audit/AUDIT.md #25（三常量合并列）、R2_review/EVIDENCE.md E7.1 区间起点 | **FAIL** | 既非名行也非值行；最近 canonical = 1462553（偏差 -11） |
| **A7** | `drillAnswerWrong` | func | 4 | PASS | `定义 1462440 / 导出 1462488 / 体跨度 1462440–1462488` | `1462440` | R2_review/EVIDENCE.md E7.4、R4_logic/LEARN_REVIEW_LOGIC.md:406 | **PASS** | ±5 命中 canonical 1462440（偏差 +0） |
|  |  |  |  |  |  | `1462464` | 任务书随附宣称『1462464 附近』（函数体） | **PASS(体)** | 落在锚点体跨度 1462440–1462488 内 |
| **A8** | `drillNextChunk` | func | 3 | PASS | `定义 1462489 / 导出 1462541 / 体跨度 1462489–1462541` | `1462489` | R4_logic/LEARN_REVIEW_LOGIC.md:406、shared/R4_logic.md | **PASS** | ±5 命中 canonical 1462489（偏差 +0） |
|  |  |  |  |  |  | `1462521` | 任务书随附宣称『1462521 附近』（函数体） | **PASS(体)** | 落在锚点体跨度 1462489–1462541 内 |
| **A9** | `canonicalizeSignatureQuery` | func | 2 | PASS | `定义 798983 / 导出 799266 / 体跨度 798983–799266` | `798983` | R2_contract/EVIDENCE.md、R2_contract/SPEC_CONTRACT.md、R5_report/FINAL_REPORT.md | **PASS** | ±5 命中 canonical 798983（偏差 +0） |
| **A10** | `buildCanonicalSignaturePayload` | func | 3 | PASS | `定义 799267 / 导出 799313 / 体跨度 799267–799313` | `799267` | R2_contract/EVIDENCE.md、R2_contract/SPEC_CONTRACT.md | **PASS** | ±5 命中 canonical 799267（偏差 +0） |
| **A11** | `REQUEST_SIGNATURE_HEADERS` | const | 25 | PASS | `名 799166（常量对象字面量行；slot 变量未落在导出名后 450 行内）` | `799453` | R2_contract/EVIDENCE.md:13、R2_contract/SPEC_CONTRACT.md:194（头表字面量） | **PASS(内容)** | 第 799453 行匹配 /X-App-Signature/（偏差 +0） |
|  |  |  |  |  |  | `799166` | R4_audit/AUDIT.md / R2_contract：导出名 r10='REQUEST_SIGNATURE_HEADERS' | **FAIL** | 最近 canonical = 无（偏差 +799166），且 probe 未命中 |
| **A12** | `isMastered` | func | 1 | PASS | `定义 1984883 / 导出 None / 体跨度 1984883–1984943` | `1984883` | R2_learn/EVIDENCE.md E6.5、R5_report/FINAL_REPORT.md | **PASS** | ±5 命中 canonical 1984883（偏差 +0） |
| **A13** | `masteryLevelOf` | func | 3 | PASS | `定义 2077208 / 导出 2077243 / 体跨度 2077208–2077243` | `2077208` | R2_learn/EVIDENCE.md E6.5、R5_report/FINAL_REPORT.md | **PASS** | ±5 命中 canonical 2077208（偏差 +0） |
| **A14** | `gradeAnswer` | func | 3 | PASS | `定义 2050151 / 导出 None / 体跨度 2050151–2050211` | `2050151` | R2_learn/EVIDENCE.md:429、R2_review/EVIDENCE.md | **PASS** | ±5 命中 canonical 2050151（偏差 +0） |
| **S1** | `/api/study/session` | str | 2 | PASS | `字面量出现行 2026416,2026704` | `2026416` | R2_learn/EVIDENCE.md E5.3、R4_audit/AUDIT.md #36（POST 毕业上报） | **PASS** | ±5 命中 canonical 2026416（偏差 +0） |
| **S2** | `/api/study/session/v3?` | str | 1 | PASS | `字面量出现行 2024039` | `2024039` | R2_learn/SPEC_LEARN.md:75、R2_review/SPEC_REVIEW.md | **PASS** | ±5 命中 canonical 2024039（偏差 +0） |
| **S3** | `/api/study/session/v3` | str | 1 | PASS | `字面量出现行 2024213` | `2024213` | R2_review/SPEC_REVIEW.md:94（路径常量） | **PASS** | ±5 命中 canonical 2024213（偏差 +0） |
| **S4** | `/api/study/due-count` | str | 1 | PASS | `字面量出现行 2022908` | `2022908` | R2_contract/SPEC_CONTRACT.md、R4_audit/AUDIT.md #14、R2_learn/SPEC_LEARN.md | **PASS** | ±5 命中 canonical 2022908（偏差 +0） |

**合计：存在性 PASS 18/18；行号宣称 PASS 22 / FAIL 3（共 25）。**

### 2.1 附：`disasm.hasm` 侧锚点（`LEARN_STUDY_BEFORE_TEST`）

| 断言 | 校验方式 | 结果 |
|---|---|---|
| `disasm.hasm` 存在 Function #73523 | `rg '^=> \[Function #73523' disasm.hasm` | ✅ 命中（disasm.hasm:2493854，`of 325 bytes … @ offset 0x00e61eb8`） |
| 该函数 @0x11d 为 `NewObjectWithBufferLong … Object: {'min': 2, 'max': 3}` | 函数体内 `rg '0x0000011d'` | ✅ `<NewObjectWithBufferLong>: <Reg8: 2 …> # Object: {'min': 2, 'max': 3}`，与 R2_learn/SPEC_LEARN.md §141 逐字一致 |
| 同函数 @0x6d / @0x96 / @0xbf 分别为 `LEARN_STUDY_BEFORE_TEST` / `LEARN_TEST_BLOCK` / `LEARN_MAX_WRONG` | 同上 | ✅ 三个字符串常量齐备，@0x12f `{'min': 1, 'max': 2}` |

### 2.2 附：`/api/study/session` 的 HTTP 方法断言

| 断言 | 校验方式 | 结果 |
|---|---|---|
| `2026416` 是 `'/api/study/session'` 字面量 | 回读该行 | ✅ `r5 = '/api/study/session';` |
| 该调用是 **POST** | 回读 2026389–2026417 | ✅ `r8 = r5.apiClient; r7 = r8.post;` → `r7.bind(r8)(r5, r6)` |

## 3. 引用校验统计（全量）

| 指标 | 数值 |
|---|---:|
| 抓取的 6–7 位数字（含 out-of-range） | 8123 |
| ├ 落在 `1..2123259` 行域内 | 8116 |
| └ 域外（> 2123259，非行号：如 commitTime、字节数） | 7 |
| 判为「行号引文」 | 3407（去重后 **1376** 个不同行号） |
| 判为「非行号数字」已过滤 | 4709 |
| 其中 `L\d{6,7}` 风格（规格正则抓不到，补扫） | 810 |
| 引文回读：**OK-TOKEN**（上下文代码 token 命中 ±3 行） | 1308 |
| 引文回读：**OK-NEAR**（token 命中 ±30 行，区间起点/函数体引用） | 522 |
| 引文回读：**OK-NOANCHOR**（无代码 token，仅验证行存在且非空） | 332 |
| 引文回读：**NEUTRAL-ALIAS**（上下文 token 是伪代码别名，产物中不存在，无法自动判定） | 526 |
| 引文回读：**MISS-TOKEN**（token 在产物中存在但 ±30 行内未命中，需复核） | 719 |
| 引文回读：**MISS-EMPTY**（被引行为空 / 越界，硬错误） | 0 |
| 同一行被 ≥2 份不同报告引用（去重行号数） | 647 |

**判定语义**：`OK-TOKEN` 表示报告上下文里提到的代码标识符/字符串字面量确实出现在被引行 ±3 行内 —— 这是「行号真实支撑结论」的程序化代理；`OK-NEAR` 为 ±30 行内命中（报告习惯用「区间起点」或「函数体」指代，token 落在区间内即可）；`OK-NOANCHOR` 表示该行上下文只有中文叙述、抽不出代码 token，只能验证「行号存在且该行非空」，支撑性由锚点表（§2）兜底；`MISS-*` 单独列出待复核（§4.2）。

### 3.1 抽样 20 条（行号 → 实际代码行）

| # | 报告（行:列） | 引文上下文 | 行号 | decompiled.js 实际行 | token 命中 | 判定 |
|---:|---|---|---:|---|---|---|
| 1 | `A/REPORT.md`:182 | 艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 7 | `702378` | `    r9 = function(a0, a1, a2, a3, a4, a5, a6) { // Environment: r3` | — | OK-NOANCHOR |
| 2 | `R2_learn/EVIDENCE.md`:48 | 2024186-2024201:        qs = new URLSearchParams( slot26.toString() + slot29() ) | `2024186` | `        r5 = r2.URLSearchParams;` | toString | OK-TOKEN |
| 3 | `R2_learn/SPEC_LEARN.md`:21 | –2 个词考试，错了重学，错 3 次放弃」 \| **客户端纯函数状态机** module 8857（`createLearnFlow`/`advance`/` | `2033000` | `        var _closure1_slot2 = r0;` | completeLearnTest | OK-NEAR |
| 4 | `R2_review/SPEC_REVIEW.md`:24 | andingScreen`）的复习卡 \| `goSession('review')` → `router.push('/study/session', {mo | `2022752` | `            r0 = function() { // Original name: StudyLandingScreen, environment: r2` | wordListId | OK-NEAR |
| 5 | `A/REPORT.md`:182 | 艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 7 | `702382` | `        r0 = {'title': '免费学泰语', 'subtitle': 'AI 驱动的泰语学习工具', 'description': 'StudyThai 是专为中文用户设计的<str` | — | OK-NOANCHOR |
| 6 | `R2_learn/EVIDENCE.md`:52 | 2024221-2024233:            { suppressPaymentRequired: mode==='learn' \|\| (mode | `2024221` | `case 73:` | suppressPaymentRequire | OK-NEAR |
| 7 | `R2_learn/SPEC_LEARN.md`:55 | \| 路由参数 \| `mode`(learn\\|review\\|空=每日) · `questionType` · `wordListId` · `retr | `2024041` | `r1 = function(a0) { // Original name: restartSession, environment: r8` | uestionType, wordListId | OK-NEAR |
| 8 | `R2_review/SPEC_REVIEW.md`:24 | on('review')` → `router.push('/study/session', {mode:'review', wordListId?})` \| | `2023082` | `    r1 = function(a0) { // Original name: goSession, environment: r17` | goSession | OK-TOKEN |
| 9 | `A/REPORT.md`:182 | 艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 7 | `702388` | `        r0 = {'title': '核心功能，全方位学泰语', 'subtitle': 'StudyThai 为中文用户打造专业的泰语学习平台，融合<strong>AI人工智能</stro` | — | OK-NOANCHOR |
| 10 | `R2_learn/EVIDENCE.md`:87 | 2024399-2024412:                                            keep = questionMeta[ | `2024399` | `    if(!r0) { _fun73342_ip = 69; continue _fun73342 }` | questionMeta | OK-NEAR |
| 11 | `R2_learn/SPEC_LEARN.md`:56 | → `'focus'`；`mode==='learn'`→`'learn'`；`'review'`→`'review'`；`mode==null`→`'dail | `2032241` | `        r2 = function(a0) { // Original name: resolveStudySessionKind, environment: r0` | — | OK-NOANCHOR |
| 12 | `R2_review/SPEC_REVIEW.md`:24 | → `router.push('/study/session', {mode:'review', wordListId?})` \| `2022752` 函数头 | `2023253` | `    r20 = {'tonal': 'review', 'testID': 'study-review-block'};` | testID | OK-TOKEN |
| 13 | `A/REPORT.md`:182 | 艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 7 | `702404` | `        r3 = {'title': '科学记忆曲线', 'description': '基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）全方位巩固'};` | — | OK-NOANCHOR |
| 14 | `R2_learn/EVIDENCE.md`:91 | 2024418-2024422:                                    if (kept.length < questions. | `2024418` | `            r2 = r5.length;` | — | OK-NOANCHOR |
| 15 | `R2_learn/SPEC_LEARN.md`:56 | s'`；`mode==='learn'`→`'learn'`；`'review'`→`'review'`；`mode==null`→`'daily'`；否则抛  | `2032285` | `        r1['resolveStudySessionKind'] = r2;` | — | OK-NOANCHOR |
| 16 | `R2_review/SPEC_REVIEW.md`:24 | `2022752` 函数头；`goSession` 定义 `2023082`；复习块 `2023253`（`{'tonal':'review','testID' | `2023283` | `    r35 = {'variant': 'tonal', 'fit': true, 'testID': 'study-landing-review'};` | testID | OK-TOKEN |
| 17 | `A/REPORT.md`:182 | 艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 7 | `702502` | `        r3 = {'question': 'StudyThai 和其他泰语学习App有什么区别？', 'answer': 'StudyThai 专为泰语打造——不同于通用语言 App：8级1` | — | OK-NOANCHOR |
| 18 | `R2_learn/EVIDENCE.md`:92 | 2024428-2024436:                                    sessionId = data.session?.id | `2024428` | `            r11 = r4.session;` | sessionId | OK-NEAR |
| 19 | `R2_learn/SPEC_LEARN.md`:57 | \| 色调 \| `studySessionTone(kind)`：focus→'neutral'，learn/review→自身 \| 2032286–203 | `2032286` | `        r0 = function(a0) { // Original name: studySessionTone, environment: r0` | studySessionTone | OK-TOKEN |
| 20 | `R2_review/SPEC_REVIEW.md`:24 | ew','testID':'study-review-block'}`）；CTA `2023283`（`testID:'study-landing-review | `2023292` | `    r39 = 'landing.review.cta';` | landing.review.cta | OK-TOKEN |

### 3.2 同一行被多份报告共引 TOP 30（交叉一致性信号）

| 行号 | 报告数 | 引用它的报告 |
|---:|---:|---|
| `1984944` | 13 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R3_modules/MODULES.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R2_review.md, shared/R4_logic.md |
| `2024182` | 13 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/README.md, shared/R2_review.md, shared/R4_logic.md |
| `2024137` | 12 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R2_review.md, shared/R4_logic.md |
| `2027643` | 10 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_audit.md, shared/R4_logic.md, shared/R5_report.md |
| `2032241` | 10 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R4_logic.md |
| `2032580` | 10 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R3_split/README.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R3_split.md, shared/R4_logic.md |
| `950060` | 9 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_logic.md, shared/R5_report.md |
| `2024041` | 9 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/SPEC_REVIEW.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R4_logic.md |
| `2027659` | 9 | R2_learn/SPEC_LEARN.md, R4_audit/AUDIT.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_logic.md, shared/R5_report.md |
| `2032426` | 9 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_audit.md, shared/R4_logic.md |
| `792187` | 8 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_logic/API_SEQUENCE.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, shared/R2_review.md |
| `1407221` | 8 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R3_map.md |
| `1800865` | 8 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R4_logic.md |
| `2024114` | 8 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R4_logic.md |
| `2024213` | 8 | R2_review/EVIDENCE.md, R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R3_map.md, shared/R4_audit.md |
| `2026188` | 8 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R4_logic.md |
| `2026416` | 8 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R3_map.md |
| `2027164` | 8 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R5_report.md |
| `2032876` | 8 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R3_split/README.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R3_split.md |
| `792239` | 7 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_logic/API_SEQUENCE.md, R5_report/FINAL_REPORT.md, shared/R2_review.md |
| `934928` | 7 | R2_contract/EVIDENCE.md, R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_audit/AUDIT.md, R4_logic/API_SEQUENCE.md, R5_report/FINAL_REPORT.md, shared/R2_review.md |
| `1462414` | 7 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R4_logic.md |
| `1984988` | 7 | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R2_learn/SPEC_LEARN.md, R2_review/SPEC_REVIEW.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md |
| `2022908` | 7 | R2_review/EVIDENCE.md, R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R3_map.md |
| `2023751` | 7 | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R3_split/README.md, R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R2_review.md, shared/R4_audit.md |
| `2024217` | 7 | R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, shared/R4_logic.md, shared/R5_report.md |
| `2026288` | 7 | R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_REVIEW.md, R5_report/FINAL_REPORT.md, decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/README.md, shared/R4_logic.md, shared/R5_report.md |
| `2026573` | 7 | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUDOCODE_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_logic.md |
| `2026680` | 7 | R2_learn/SPEC_LEARN.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shared/R4_logic.md, shared/R5_report.md |
| `2026704` | 7 | R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R3_split/README.md, R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R3_map.md, shared/R3_split.md |

## 4. 未能闭合的缺口清单

### 4.1 行号/数值类 FAIL（需修正具体报告）

| # | 锚点 | 宣称行号 | 出处 | 实际 | 实测该行内容 | 处方 |
|---|---|---:|---|---|---|---|
| F1 | A6 `DRILL_MAX_RETRIES` | `1462543` | R2_review/SPEC_REVIEW.md:294、R4_logic/PSEUDOCODE_REVIEW.md:262 | 既非名行也非值行；最近 canonical = 1462553（偏差 -10） | `        var _closure1_slot0 = r0;` | 见下 |
| F2 | A6 `DRILL_MAX_RETRIES` | `1462542` | R4_audit/AUDIT.md #25（三常量合并列）、R2_review/EVIDENCE.md E7.1 区间起点 | 既非名行也非值行；最近 canonical = 1462553（偏差 -11） | `        r0 = ['10', '15', '20'];` | 见下 |
| F3 | A11 `REQUEST_SIGNATURE_HEADERS` | `799166` | R4_audit/AUDIT.md / R2_contract：导出名 r10='REQUEST_SIGNATURE_HEADERS' | 最近 canonical = 无（偏差 +799166），且 probe 未命中 | `        r10 = 'REQUEST_SIGNATURE_HEADERS';` | 见下 |

**处方（逐条）**：
- `A6`：**R2_review/SPEC_REVIEW.md:294** 的「`DRILL_MAX_RETRIES=3`（`1462543` 附近 `r0 = 3`）」应改为 **`1462554`**；同错的还有 **R4_logic/PSEUDOCODE_REVIEW.md:262** 的注释 `// 1462543 区`。实测 1462543 = `var _closure1_slot0 = r0;`（REVIEW_SIZE_OPTIONS 的 slot 赋值），`r0 = 3` 在 1462554，`var _closure1_slot6 = r0` 在 1462555。（R4_audit/AUDIT.md #25 已给出正确值 1462554，只是 R2/R4_logic 未回改。）
- `A6`：**1462542 属于同级常量 `REVIEW_SIZE_OPTIONS`**（实测 1462542 = `r0 = ['10', '15', '20'];`），不是 `DRILL_MAX_RETRIES` 的值。R4_audit/AUDIT.md #25 把它写成「`1462542/1462546/1462554`」三连值列，本行本身不算错，但读者/后续报告引单值时会误取 —— 建议在该行注明「1462542=REVIEW_SIZE_OPTIONS、1462546=REVIEW_MODE_OPTIONS、1462554=DRILL_MAX_RETRIES」。**R2_review/EVIDENCE.md E7.1** 的区间 `1462542–1462555` 若被当作 DRILL 单值引用，需注明区间起点是 REVIEW_SIZE_OPTIONS。
- `A11` `REQUEST_SIGNATURE_HEADERS` @`799166`：最近 canonical = 无（偏差 +799166），且 probe 未命中；出处 R4_audit/AUDIT.md / R2_contract：导出名 r10='REQUEST_SIGNATURE_HEADERS'。

### 4.2 MISS 行号（自动支撑性校验未通过，待人工复核）

共 **406** 个行号（去重）/ 719 次引用。下表的判定是「上下文代码 token 在被引行 ±3 行内找不到」，并不必然是错 —— 常见原因是引文把 token 写在了句子的另一处、或行号指向的是「区间中段/函数体」而 token 在区间外。TOP 40：

| 行号 | 次数 | 判定 | 报告 | 引文上下文 | 实际该行 |
|---:|---:|---|---|---|---|
| `2027643` | 14 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_audit/AUDIT.md, R4_lo | **`handleLearnTestDone`（[确证]）** 2027643–2027746（`_closure2_slot128`）： | `r1 = function* () { // Environment: r0` |
| `2024217` | 10 | MISS-TOKEN | R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSE | - **`suppressPaymentRequired = mode==='learn' \|\| (mode==='review' && | `r5 = _closure2_slot2;` |
| `1984944` | 9 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R2_review/SPEC_REVIEW.md, R3_modules/MODULES.m | \| `suspendWord(wordId)` \| `PUT /api/study/suspended-words/{wordId}`（ | `r0 = function(a0) { // Original name: suspendWord, environment: r2` |
| `2031204` | 9 | MISS-TOKEN | R2_review/SPEC_REVIEW.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FI | y` = `router.replace('/study/session', {questionType?, wordListId?, mo | `r0 = _closure1_slot4;` |
| `2027934` | 9 | MISS-TOKEN | R2_review/EVIDENCE.md, R2_review/SPEC_REVIEW.md, R4_logic/LEARN_REVIEW | `continueDrill(nextIndex, isRetrying?)`（`2027934` 生成器 / `2028237` 具名）* | `_fun73447: for(var _fun73447_ip = 0; ; ) switch(_fun73447_ip) {` |
| `2026288` | 7 | MISS-TOKEN | R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FI | ① if (!currentQuestion) return                                      // | `case 314:` |
| `2033163` | 6 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LO | Detail`(2033273) / `LearnWordHead`(2033163)，读 `wordEntry`：`thai`/`ipa` | `r0 = function(a0) { // Original name: LearnWordHead, environment: r2` |
| `2027115` | 6 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LO | **`advanceLearn(nextFlow)`（[确证]）** 2027115–2027213（`_closure2_slot116` | `r19 = function() { // Environment: r8` |
| `2029447` | 6 | MISS-TOKEN | R2_contract/SPEC_CONTRACT.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_repor | on` → 不同 CTA（切换词书 `wordbook.switchAnother` / 去设置 `landing.learn.goSett | `r49 = 'no_subscription';` |
| `2026704` | 6 | MISS-TOKEN | R3_map/APP_MAP.md, R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, share | - API：`GET /api/study/session/v3`(L2024039/L2024213) · `POST /api/stud | `r3 = '/api/study/session';` |
| `2032662` | 5 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R4_audit/AUDIT.md, R4_logic/LEARN_REVIEW_LOGIC | current.itemId`（去重）；`awaitingTest += current.itemId`（**无条件追加**，允许重复）；` | `r0 = function(a0) { // Original name: completeLearnStudy, environment:` |
| `1982069` | 5 | MISS-TOKEN | R2_contract/SPEC_CONTRACT.md, R2_learn/SPEC_LEARN.md, R5_report/FINAL_ | **「已学单词」列表（[确证]）** `GET /api/study/learned?filter=<all\|mastered>&page | `r15 = function(a0, a1, a2) { // Environment: r14` |
| `2024006` | 5 | MISS-TOKEN | R2_contract/SPEC_CONTRACT.md, R4_logic/API_SEQUENCE.md, R5_report/FINA | `, `wordEntries{wordId:{thai,audioUrl,…}}`, `vocabulary`, `audioIndex` | `r16 = global;` |
| `2026395` | 5 | MISS-TOKEN | R2_contract/EVIDENCE.md, R4_logic/API_SEQUENCE.md, R5_report/FINAL_REP | \| `POST /api/study/session` body 全字段（答案提交 #1） \| 2026395~2026416 \| | `r6['sessionId'] = r5;` |
| `2040868` | 5 | MISS-TOKEN | R3_map/APP_MAP.md, R3_map/EVIDENCE.md, R3_modules/MODULES.md | \| `subscription.tsx` \| 8864 \| L2040868 \| **`SubscriptionScreen`**  | `r7 = r10.bind(r2)(r9, r8, r7);` |
| `2027659` | 5 | MISS-TOKEN | R4_audit/AUDIT.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_LOG | 4. **`handleLearnTestDone` = 2027752**（2027643 是无名内层生成器，真正的 POST 在其中）； | `r7 = r1.correct;` |
| `2032426` | 5 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, shar | 5. 行号位移清单（语义不变，建议后续引用改正）：`currentWordListId` 935219→935224；`dueCaption | `var _closure1_slot5 = r0;` |
| `2024481` | 5 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R4_audit.md, shar | 935224；`dueCaption` 2023118→2023125；`advance` 2032426→2032427；`remount | `r2 = 'drill';` |
| `1761535` | 5 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R4_audit.md, shar | 2023125；`advance` 2032426→2032427；`remount key` 2031427→2031437；`isDri | `r9 = 'course-v3';` |
| `2028280` | 5 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R4_logic.md | re2_slot46 = 3` 2024910 + `_closure2_slot129` 2027774–2027827；skip 去重键 | `r42 = function(a0) { // Environment: r8` |
| `2031328` | 5 | MISS-TOKEN | R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_l | \| L7 \| 组末 → 「本组完成！」 \| `LearnCompleteView` \| `2031446`、`2031328–203 | `r4 = new Array(2);` |
| `2032377` | 4 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINA | 张卡，再抽 1–2 个词考试，错了重学，错 3 次放弃」 \| **客户端纯函数状态机** module 8857（`createLearn | `r0 = function(a0, a1) { // Original name: withTestBlock, environment: ` |
| `2026207` | 4 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LOGIC.md, R4_logic/PSEUD | if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); retur | `r6 = _closure2_slot23;` |
| `2026573` | 4 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R5_report/FINAL_REPORT.md, shared/R2_learn.md, | **`syncLearnGraduation(cardKey, result)`（[确证]）** 2026573–2026996（`_clo | `r10 = _closure1_slot2;` |
| `1405382` | 4 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LO | - `LearnQuotaLines({usage, notice})` @ 1405325–1405382：渲染 `<Text testI | `};` |
| `2027287` | 4 | MISS-TOKEN | R2_learn/EVIDENCE.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN_REVIEW_ | UI（2027287–2027400）：成功 toast `suspend.done` + undo 按钮（`UNDO_TOAST_DURA | `r19 = function() { // Environment: r8` |
| `1982097` | 4 | MISS-TOKEN | R2_review/SPEC_REVIEW.md, R3_map/APP_MAP.md, R5_report/FINAL_REPORT.md | ilter（`learnedWords.filterAll/filterMastered/filterLearning` → `GET /a | `r0 = '/api/study/learned?';` |
| `792187` | 4 | MISS-TOKEN | R2_contract/EVIDENCE.md, R2_contract/SPEC_CONTRACT.md, R4_logic/API_SE | uestion_type, is_correct, is_new_word, response_time_ms, mode, appeara | `r6 = function(a0) { // Original name: trackStudyAnswerSubmitted, envir` |
| `2024182` | 4 | MISS-TOKEN | R2_contract/SPEC_CONTRACT.md, R4_logic/API_SEQUENCE.md, R4_logic/LEARN | d:{thai,audioUrl,…}}`, `vocabulary`, `audioIndex`, `meta{learnEmptyRea | `r1 = function() { // Original name: fetchSession, environment: r8` |
| `1464610` | 4 | MISS-TOKEN | R3_map/APP_MAP.md, R3_map/EVIDENCE.md, shared/R3_map.md | 卡片弹层：mod7885 `CapWordCardSheet`（L1464610 起）、任务书提到的 `CapWordCardSheetSh | `r7 = r10.bind(r2)(r9, r8, r7);` |
| `1761526` | 4 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R3_modules.md, sh | 2023118→2023125；`advance` 2032426→2032427；`remount key` 2031427→203143 | `r3 = 2;` |
| `2026343` | 4 | MISS-TOKEN | R4_audit/AUDIT.md, R5_report/FINAL_REPORT.md, shared/R4_audit.md, shar | 32427；`remount key` 2031427→2031437；`isDrill` 2024464→2024481；`course- | `r5['sessionId'] = r8;` |
| `2033000` | 4 | MISS-TOKEN | R5_report/FINAL_REPORT.md, shared/R4_logic.md | \| 常量 `LEARN_*` \| `2032995–2033000`（`disasm.hasm` Function #73523） \| | `var _closure1_slot2 = r0;` |
| `2023283` | 4 | MISS-TOKEN | R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_r | -review` → `goSession('review')` → `router.push('/study/session', {mod | `r35 = {'variant': 'tonal', 'fit': true, 'testID': 'study-landing-revie` |
| `2022924` | 4 | MISS-TOKEN | R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINAL_REPORT.md, shared/R2_r | \| `GET /api/study/due-count`（自动注入 `currentWordListId`） \| **`response | `r1 = r0.count;` |
| `2024484` | 3 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/PSEUDOCODE_LEAR | setSession(data); setQuestions(data.questions)                     //  | `r5 = _closure2_slot32;` |
| `2024518` | 3 | MISS-TOKEN | R2_learn/EVIDENCE.md, R2_learn/SPEC_LEARN.md, R4_logic/PSEUDOCODE_LEAR | setLoading(false)                                                  //  | `r4 = _closure2_slot36;` |
| `2032876` | 3 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINA | ] ?? 0)+1`，若 `< LEARN_MAX_WRONG(3)` → `relearn += itemId`（回去重学），否则 → ` | `r0 = function(a0, a1) { // Original name: completeLearnTest, environme` |
| `2026509` | 3 | MISS-TOKEN | R2_learn/SPEC_LEARN.md, R4_logic/LEARN_REVIEW_LOGIC.md, R5_report/FINA | if (mode === 'learn') { handleLearnAnswer(isCorrect, timeSpent); retur | `case 820:` |
| `1984956` | 3 | MISS-TOKEN | R2_contract/SPEC_CONTRACT.md, R2_learn/SPEC_LEARN.md, R4_logic/API_SEQ | \| `unsuspendWord(wordId, {undo})` \| `DELETE /api/study/suspended-wor | `r0 = function(a0, a1) { // Original name: unsuspendWord, environment: ` |

其余见 `decomp/R6_closure/citations.tsv`（列 `verdict` 筛 `MISS-TOKEN` / `MISS-EMPTY` / `NEUTRAL-ALIAS`）。

### 4.3 交付包 zip 的代次漂移（数值不一致）

解密包在本项目里被重打包过 3 代，三个值都真实存在过，但报告文本只跟到了第 1 代：

| 代次 | 生成方 | 字节 | 条目 | sha256 | 报告里的记录 |
|---|---|---:|---:|---|---|
| 第 1 代 | C 路 `decrypted/build_zip.sh` | 6,700,155 | 283 | `775d6eb5fdf27928ba95f0deb65471350f4d3218bf1447cb0728f6d37ee9d306` | C/REPORT.md、shared/C_summary.md、**R5_report/FINAL_REPORT.md:81**、shared/R5_report.md:12 |
| 第 2 代 | R4_package `assemble.sh` | 12,487,741 | 447 | `9a28513ec9bafd03e270e54b0a02281dfa97b6109c57c22f198b2a278098ffd1` | R4_package/PACKAGING.md、shared/R4_package.md、FIXUPS.md、仓库 4 个 commit |
| **第 3 代（当前，校验时刻实测）** | R5_pkg `assemble_v3.sh`（本轮校验期间重打包，**仍在变动**） | **12,761,103** | **474** | **`3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1`** | **尚无任何报告记录** |

现场实测（本次校验 2026-12-17 15:48:23）：`StudyThai.ai_1.0.16_decrypted.zip` = 12,761,103 B / 474 条目 / `zipfile.testzip()=None` / sha256 `3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1`。

> ⚠️ **重要**：本轮校验期间该 zip 被并发重打包多次（实测到 12,487,741 B/447 → 12,751,159 B/472 → 473 条 → 474 条 的变化，sha256 每次都变）。因此「zip sha256」在本报告中是**带时间戳的瞬时值**；交付以最后一次打包运行输出的值为准，任何静态报告里的 zip 校验值都必须标注测量时刻。

**需修正**：① `R5_report/FINAL_REPORT.md:81` 与 `shared/R5_report.md:12` 必须换成当次交付的实际值（现为第 3 代）；② `FIXUPS.md` 里「终版应为 12,487,741 B / 447 条目 / 9a28513e…」这句也已被第 3 代取代，需一并更新；③ `C/REPORT.md`、`shared/C_summary.md` 记述的是 C 路当时产物（历史事实），建议加一句「已被后续代次取代」，不必改数。

### 4.4 校验值留白（报告未记录 → 已由本报告补记）

- `main.jsbundle` 的 md5 / sha256：A/B/C 三路报告只写了大小 22,088,219 B。本报告补记 md5 `3b60bd9e631f9be2cd1cc1e306481056`、sha256 `b2d8a4d78f0259f20c9ca5f02b042d27f8026f22ccc6ebc22589a2359c03ca3e`。
- `disasm.hasm` 的行数：本报告补记 2,595,303 行（A 报告写 2,595,303 行 —— 一致）。

## 5. 不可闭环缺口（客户端证据到此为止）

| 缺口 | 为什么闭环不了 | 需要什么才能闭 |
|---|---|---|
| 服务端 SRS 参数（间隔表 / ease / 乘数 / lapse / 上限） | `decompiled.js` 全量扫描无任何间隔计算、无 `interval/ease/retrievability/desiredRetention` 常量；客户端只消费 `dueReview`/`nextReview`/`mastered`/`masteredAt` 等派生字段 | 抓包 + 服务端实现可见性（客户端侧无法闭合） |
| `/api/study/session/v3` 响应里各 SRS 字段的真实取值范围 | 客户端只做透传/展示，不校验取值 | 一次真实回归抓包（带登录态）即可闭 |
| 签名密钥是否与服务端一致 | 客户端常量 `StudyThaiSignatureSecretIOSV1`（Info.plist 注入）已知，但无法验证服务端是否同一把、也无法在本地复算服务端校验结果 | `R5_sig/probe_results.json` 的在线探测结果或在网真机抓包 |
| 题型优先级的服务端权重（`questionType=focus` 的语义） | 客户端只拼 query 参数（2024213 附近） | 服务端或多次抓包对比 |
| 汇总页 `weakWords` 的真实排序 | 客户端全量重算（`gradeAnswer`/`masteryLevelOf` 均为本地纯函数），但字段是否被服务端覆写未验证 | 抓包对比 |
| R5 / R6 产物入库 | 本次校验结束时仓库 HEAD 仍是 R5 的 commit，R6_closure/ 未 commit | 下一轮 `sync_to_repo.sh` 提交 |

## 6. 判定规则与可复核性

- **行号抓取**：`\b(1?\d{6,7})\b`（规格），范围 `1..2123259`；另补扫 `L\d{6,7}` 风格（R3_map/APP_MAP.md 用 `L369155` 记法）。
- **非行号过滤**：命中体积/计数/时间/版本词（字节、MiB、条目、秒、ms、timestamp、version、build、%…）且同一行无 `行号|decompiled|disasm|line` 等引文标记 → 判 `NONCIT`，不计入引文统计（但仍在 `citations.tsv` 留痕）。
- **行号合法性**：被引行在 `decompiled.js` 中必须存在且非空（否则 `MISS-EMPTY`，本轮 0 例）。
- **支撑性**：从引文上下文抽「代码感 token」（camelCase / sn_case / ALLCAPS_ / 含 `/` 的路径 / 引号内带分隔符的字面量），看它是否出现在被引行 ±3（→ `OK-TOKEN`）或 ±30（→ `OK-NEAR`）行内；抽不出 token → `OK-NOANCHOR`；token 整个产物里都不存在（伪代码别名）→ `NEUTRAL-ALIAS`；token 存在但不在附近 → `MISS-TOKEN`（真可疑）。
- **锚点断言**：`|宣称 − 实际 canonical| ≤ 5` → PASS；否则看内容 probe、看函数体跨度。
- **只读性**：脚本只读 `decompiled.js`、`disasm.hasm`、`main.jsbundle`、原 IPA（只做 sha256）、各报告 md；只写 `decomp/R6_closure/`。

## 7. 产物

| 文件 | 内容 |
|---|---|
| `decomp/R6_closure/verify_citations.py` | 本报告生成脚本（可重跑） |
| `decomp/R6_closure/EVIDENCE_CLOSURE.md` | 本文件 |
| `decomp/R6_closure/verify_report.json` | 机器可读全量结果（链校验值 / 统计 / 锚点 / 抽样 / MISS） |
| `decomp/R6_closure/citations.tsv` | 逐条引文明细（文件、md 行、行号、判定、实际代码行、上下文） |

