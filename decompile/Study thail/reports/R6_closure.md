# R6_closure — 第 6 轮 A6 路：证据链闭合校验（程序化）

脚本：`decomp/R6_closure/verify_citations.py`（可重跑，14 s）　产物：`EVIDENCE_CLOSURE.md` / `verify_report.json` / `citations.tsv`

## 结论：**证据链闭合 = PASS（有条件）**

| 项 | 结果 |
|---|---|
| 链路校验值（IPA → jsbundle → 反编译 → zip → repo）| **6/6 环节可现场重算并全部对齐**（2 项报告留白由本轮补记） |
| 锚点存在性 | **18/18 PASS**（14 符号锚点 + 4 API 路径锚点，全部在 decompiled.js 命中） |
| 锚点行号断言 | **23 PASS / 2 FAIL**（共 25 条报告宣称） |
| 引文回读 | 抓 8,123 个 6–7 位数字 → 行域内 8,116 → 判为行号引文 **3,407** 条 / 去重 1,376 行 → **MISS-EMPTY 0**（无一行越界或空行，硬错误为零） |
| 支撑性分布 | OK-TOKEN 1,308 / OK-NEAR 522 / OK-NOANCHOR 332 / NEUTRAL-ALIAS 526 / MISS-TOKEN 719 |

## 1. 现场重算的校验值

| 环节 | 值 |
|---|---|
| 原始 IPA | 27,678,533 B，sha256 `66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192` ✅ 与 FINAL_REPORT §1.3 一致（IPA 未改动） |
| 解包 | 249 文件 / 70,987,522 B ✅ |
| main.jsbundle | 22,088,219 B，md5 `3b60bd9e631f9be2cd1cc1e306481056`，sha256 `b2d8a4d78f0259f20c9ca5f02b042d27f8026f22ccc6ebc22589a2359c03ca3e`，头 `c61fbc03c103191f` → **Hermes v96** ✅（md5/sha256 报告未记，本轮补） |
| disasm.hasm | 2,595,303 行 / 168,976,820 B，md5 `a4a21c6ab54725f522340100a274588e` ✅ |
| hermes-dec | **0.1.8** ✅ |
| decompiled.js | **2,123,259 行** / 83,903,181 B，md5 `a1d76d8433daeadabe4090eb2214b82d` ✅ |
| 解密包 zip | ⚠ **本轮期间被并发重打包 4 次**（447→472→473→474 条），校验时刻值：12,761,103 B / 474 条目 / sha256 `3cd6cb97…c319de1` → 见 §3 F3 |
| 仓库 | `CaoXiaoMann/iOS-APP` HEAD `0f208eec…`（第5轮签名逆核 commit），R6 产物未入库 |

## 2. 需修正项（有 FAIL）

- **F1 `DRILL_MAX_RETRIES=3` 的行号**：`R2_review/SPEC_REVIEW.md:294` 写 `1462543`、`R4_logic/PSEUDOCODE_REVIEW.md:262` 注释 `// 1462543 区` → **应为 `1462554`**（实测 1462554=`r0 = 3`，1462555=`var _closure1_slot6 = r0`；1462543 是 `var _closure1_slot0 = r0;`）。`R4_audit/AUDIT.md #25` 已给正确值，R2/R4_logic 未回改。
- **F2 `1462542` 误挂到 DRILL**：1462542 = `r0 = ['10','15','20'];` = **REVIEW_SIZE_OPTIONS**。`R4_audit #25` 的「1462542/1462546/1462554」三连值应加注各自归属（→ REVIEW_SIZE / REVIEW_MODE / DRILL_MAX_RETRIES）；`R2_review/EVIDENCE.md E7.1` 的区间 `1462542–1462555` 同理。
- **F3 zip 代次漂移**：`R5_report/FINAL_REPORT.md:81`、`shared/R5_report.md:12` 仍是**第 1 代**（6,700,155 B / 283 / `775d6eb5…`）；第 2 代 12,487,741 B / 447 / `9a28513e…`（R4_package）；第 3 代起由 R5_pkg 重打包且仍在变（择优取最后一次打包输出）。`FIXUPS.md` 的「终版应为 12,487,741…」也已被取代。**zip 校验值必须带测量时间戳。**
- **F4 留白**：`main.jsbundle` 的 md5/sha256 三路报告都没记（本轮补记）。

## 3. 锚点表（要点）

PASS（±5 或内容命中）：`createLearnFlow 2032580`、`LEARN_STUDY_BEFORE_TEST 2032996`（含 disasm Function #73523 @0x11d `{'min':2,'max':3}` 逐字核对 ✅）、`LEARN_MAX_WRONG 2032995`、`handleLearnTestDone 2027752`（R2 的 `2027643` 判 **PASS(体)** = 无名内层生成器，R4_audit 的修正成立）、`createDrillQueue 1462414`（1462430/31 导出 ✅）、`drillAnswerWrong 1462440`、`drillNextChunk 1462489`、`canonicalizeSignatureQuery 798983`、`buildCanonicalSignaturePayload 799267`、`REQUEST_SIGNATURE_HEADERS 799453`（头表含 `X-App-Signature` ✅）+ `799166`（导出名）、`isMastered 1984883`、`masteryLevelOf 2077208`、`gradeAnswer 2050151`、`/api/study/session 2026416`（且 2026415 前 `r7 = r8.post` → **POST 成立**）、`/api/study/session/v3? 2024039`、`/api/study/session/v3 2024213`、`/api/study/due-count 2022908`。
FAIL：仅 §2 的 F1/F2（同为 `DRILL_MAX_RETRIES` 一处）。

## 4. 仍不可闭环（客户端证据边界）

服务端 SRS 参数（间隔表/ease/乘数/lapse）· v3 响应字段真实取值范围 · 签名密钥与服务端一致性（R5_sig 探测为准）· `questionType=focus` 权重 · `weakWords` 服务端覆写 · R6 产物入库。

## 5. 复核方法

`python3 decomp/R6_closure/verify_citations.py`（读 decompiled.js + 36 份 md，只写 R6_closure/）。逐条明细见 `citations.tsv`（列 `verdict` 筛 `MISS-TOKEN`/`NEUTRAL-ALIAS`）。
注：`MISS-TOKEN`（719 次 / 406 个行号）主要是「一行多号码 → token 串号」与「区间起点/伪代码别名」两类，人工抽查 TOP 40 未见硬错；本轮唯一硬错是 F1。
