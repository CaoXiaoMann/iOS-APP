# R7 / C7 — 学习·复习核心逻辑「可运行参考实现」+ 单元测试（StudyThai.ai，反编译第7轮）

全文：`decomp/R7_refimpl/README.md`；代码：`decomp/R7_refimpl/{learnFlow.js,reviewQueue.js,grading.js}`；
测试：`decomp/R7_refimpl/test.js`（**90 条断言全绿**，输出存 `test_output.txt`）。

> 一句话：把前三轮读出来的**寄存器级伪代码**重写成能 `node test.js` 跑起来的干净纯函数实现，
> 逐函数标注 `decompiled.js` 行号；**没有一处为了通过测试而改逻辑**（首轮 4 条失败全是测试期望写错，改的是测试）。

---

## 1. 交付物

| 文件 | 导出 | 覆盖 |
|---|---|---|
| `learnFlow.js` | 13 | Learn 抽认卡状态机（module **8857**）：`createLearnFlow / advance / withTestBlock / completeLearnStudy / markLearnStudyKnown / unmarkLearnStudyKnown / completeLearnTest / learnFlowIntroducedCount` + 常量 + `randomInt / sample` |
| `reviewQueue.js` | 21 | ① drill 队列（module **7883**）：`createDrillQueue / isDrillRetry / drillAnswerWrong / drillNextChunk` + `DRILL_MAX_RETRIES` + 选项常量/判定；② review 普通模式本地重练轮与上报闸门（**从 study/session 内联代码抽取**）：`reviewRoundDecision / localRetryState / endStudy / shouldSyncProgress / countsTowardScore / filterWrongList` |
| `grading.js` | 6 | 判分（mod 8731 / 8732）：`arraysMatchExact / checkSelectionAnswer / checkWriteAnswer / normalizeThaiText / checkSyllableOrder / checkWordBoundary` |
| `test.js` | — | node 断言测试，纯内置模块（`node:assert/strict`），无 npm 依赖 |
| `test_output.txt` | — | `node test.js` 原始输出（README §7 全文贴出） |
| `README.md` | — | 函数↔行号对照、差异说明（D1–D9）、ASSUMPTION、rng 调用序列、复核命令 |

运行：`cd decomp/R7_refimpl && node test.js` （或 `node --test test.js`）→ 退出码 0。
环境：node v22.23.5 / iSH Alpine aarch64。

---

## 2. 行号对照（已回读 `decompiled.js` 复核）

**Learn（module 8857）**
常量 `LEARN_STUDY_BEFORE_TEST={'min':2,'max':3}` **L2032996**、`LEARN_TEST_BLOCK={'min':1,'max':2}` **L2032998**、
`LEARN_MAX_WRONG=3` **L2032995**；`randomInt` 2032315、`sample` 2032335、`withTestBlock` 2032377、`advance` 2032427（模块私有）、
`createLearnFlow` 2032580（末尾 advance 归一化 2032623）、`learnFlowIntroducedCount` 2032628、`completeLearnStudy` 2032662
（throw 2032740）、`markLearnStudyKnown` 2032748（throw 2032822）、`unmarkLearnStudyKnown` 2032830、`completeLearnTest` 2032876（throw 2032987）。
原文只导出 9 个名字（3 常量 + 6 函数）；参考实现额外导出 `randomInt/sample/withTestBlock/advance` 4 个内部函数。

**Review**
drill：`createDrillQueue` 1462414、`isDrillRetry` 1462431、`drillAnswerWrong` 1462440、`drillNextChunk` 1462489、
`DRILL_MAX_RETRIES=3` **1462554**、`isReviewSizeOption/isReviewModeOption/isLearnOrderOption` 1462357/1462365/1462395；
普通模式（内联，抽取）：四道闸门 **2026288–2026327**、本地计分 **2026240–2026253**、`filterWrongList` **2027256–2027284**（slot122）、
组末决策 `handleRoundEnd` **2027774–2027827**、`confirmLocalRetry` **2027829–2027863**、`endStudy` **2027865–2027877**、`handleNext` 2027879、
重练轮上限 slot46=3（2024910 区）。

**判分**：`arraysMatchExact` **1939030**、`checkSelectionAnswer` **1939065**、`checkWriteAnswer` **1939105**、
`checkSyllableOrder` **1939119**、`checkWordBoundary` **1939128**（后两个就是 arraysMatchExact 的薄包装）、`normalizeThaiText` **1939160**。

---

## 3. 跑出来的行为（参考实现验证过的结论）

**Learn**：学 2–3 张（`studyGap` 每轮重抽 2|3）→ 从 `awaitingTest` 抽 1–2 题成块测验；
`advance` 优先级严格为 ①`testQueue` 剩余题（连续出题）②`studiedSinceTest>=studyGap` 且有池→withTestBlock
③`relearn` ④新卡 ⑤新卡耗尽后再 withTestBlock ⑥`current=null` 结算。
答对→`passed`；答错→`wrongCount[id]++`，<3→`relearn`，≥3→`removed`（弃词）。
`studied` **去重**，而 `awaitingTest / relearn / removed / passed` **都不去重**；
`markLearnStudyKnown`（认识）**不推进** `studiedSinceTest`（所以只点「认识」永不弹测验），
`unmarkLearnStudyKnown`（Undo）只在 `current!==null && removed.includes(id)` 时生效，且**不 advance**（relearn 下一次才发出）；
`completeLearnTest(true)` **不清零** `wrongCount`（用于「是否一次通过」= `wrongCount[id]===0`，判定在 L2027682）；
`learnFlowIntroducedCount = studied.length + (当前 study 卡未进 studied ? 1 : 0)`。

**Review 本地重练轮**：组末 `wrongCount===0`→结算；`retryRound===0`→弹确认（文案 `roundComplete.wrongCount`）；
`retryRound<3`→本地开新轮（`questions=错题集, index=0, answered=false, retryRound+1, wrongList=[]`）；`>=3`→结算
⇒ 最多 **1 次提示 + 2 次自动重练、共 4 轮呈现**。`retryRound≥1` 的轮次**不上报也不埋点**（闸门②）；
所以第二轮结果只影响本地呈现，要服务端重排只能走结算页 `onRetry` + `retryNonce` 重新 GET。
「跳过」也会把当前题压进 `wrongList`（无 drill 队时），走同一套决策。

**Review drill**：`drillAnswerWrong` 每次 `retries[id]+1` 并 `carry.push(id)`（不去重），`n>=3` 时**原样返回同一对象**（弃题）；
`drillNextChunk(q,nextIds)`：有新片 → `append=[...nextIds, ...carry]`（**新题在前、错题穿插在后**），carry 清空、`exhausted` 保持；
无新片 → `append=[...carry]` + `exhausted=true`；`retries` 跨片保留（上限 3 是全局的）。
重试题 `isDrillRetry=true` → 不计本地分数、不上报。

**判分**：选择题**只信服务端 `option.isCorrect`**（`selectedId` 不存在/无该字段 → `isCorrect:false`，`correctOption` 找不到为 `undefined`）；
书写/口语 ASR = `normalizeThaiText` 后**严格相等**（NFC → `\u0E4D\u0E32`→`ำ` → 去零宽 `[\u200B-\u200F\u2060\uFEFF]` → 空白折叠 → trim；
**不**去声调、不模糊匹配）；音节拼装/词边界 = 数组**严格顺序相等**且**不做归一化**（与书写题的区别已用测试锁定）。

---

## 4. 与伪代码的差异（结构性，行为等价）

* **D1 随机函数注入**：每个含随机的函数本来就带可选 `rand` 实参（`createLearnFlow(items,rand)` 等，原文用 `arguments[1] ?? Math.random`）。
  参考实现原样保留，**消耗次数与顺序也一致**（`withTestBlock` = 1+抽样数+1 次；`unmarkLearnStudyKnown` 无 rand），故同 rng 可逐位复现。
* **D2** 额外导出 4 个原文私有的内部函数（仅为可读/可测）。
* **D3** `{...state}` 对应 `copyDataProperties`；所有数组均为新建，无就地修改（测试有「入参不被改」断言）。
* **D4** `advance` 的 `switch(ip)` 跳转表改写成 6 个显式 `if`（跳转目标一一对应）。
* **D5** `checkSelectionAnswer` 的两次 `== null` 用 `?? false` 表达（等价）。
* **D6** `normalizeThaiText` 先 `String(s)` 兜底（防御性，调用方本来就是字符串）。
* **D7/D8** review 侧 6 个函数是**抽取物**（原文写在组件闭包里靠 `setState` 推进）：只搬「该做什么」的决策，
  副作用（trackSessionCompleted、setQuestions/setIndex、toast、埋点）仍由调用方执行；`localRetryState` 把两条重练分支合并
  （唯一差别是题集来源：原始 `wrongList` vs 过滤后的 `wrongQs`）。
* **D9** 常量用普通 `const` 导出（原文是 getter 读闭包 slot），值相同。

**ASSUMPTION（对应报告【推测】）**：只有 `filterWrongList` 的 `slot118` 语义（报告 `LEARN_REVIEW_LOGIC.md §6.5` 标为【推测】），
已显式化成 `seenWordIds: Set` 参数（默认空集），调用点不受语义选择影响。
`LEARN_REVIEW_LOGIC.md §6.3/§6.10`（`_closure2_slot15` 匿名回调、learnFlow 无持久化）不影响纯逻辑，均在 README §9 注明未覆盖。

---

## 5. 覆盖与未覆盖

**测试 90 条**覆盖：常量字面量 / `randomInt` 闭区间与调用次数 / `sample` 不重复与 k>len / state 形状 /
studyGap∈{2,3} / advance 六分支各自优先级 / withTestBlock 块大小 1、2 与池不足 / 学 2 张与 3 张才测验 /
studied 去重 / awaitingTest 不去重 / 三个 throw 文案逐字 / 认识不推进计数 / Undo 生效与两种无效 /
答错 1→2→3 次与 removed / wrongCount 按词独立 / introducedCount 四种情形 / 整轮模拟（全对 & 含弃词）/
入参不变性 / drill 全流程（含上限 3 返回同一引用、nextChunk 两种分支、跨片 carry）/ 重练轮四分支与「1 提示+2 重练+结算」trace /
四道闸门逐个短路 + payload 字段（含 senseKey 有无）/ 计分豁免 / filterWrongList / 判分 6 函数全部边界
（长度、顺序、严格相等、缺字段、缺选项、NFC、SARA AM、零宽、空白、不做归一化）。

**未覆盖（刻意）**：`handleAnswer/handleLearnAnswer/handleLearnTestDone/advanceLearn` 等 React 闭包副作用；
`syncLearnGraduation` 的 403 分支与 markSynced/markFailed 待重试集合；`deriveExpectedAnswer`/`expectedToneV3`/
`MatchingQuestionV3`/手写 `scoreStroke`(DTW)/`normalizeForSpeech`；`resolveStudySessionKind`/`restartSession`/
`settingsQuery`/`applyLoaded` 过滤（请求与路由层）；服务端 SRS/到期/题型分配/新词额度（客户端**没有**）。

---

## 6. 边界备忘（原文如此，实现照抄）

`withTestBlock` 不判 `block[0]` 空值（依赖 advance 保证池非空）；`advance` 分支②在 `awaitingTest` 空时**不重置** `studiedSinceTest`；
`drillAnswerWrong` 到上限、`unmarkLearnStudyKnown` 无效时都返回**同一对象引用**；`completeLearnTest(true)` 不清 `wrongCount`；
flow 无持久化（无 AsyncStorage）→ 参考实现保持「纯 state 对象」，可序列化、可时间旅行调试。
