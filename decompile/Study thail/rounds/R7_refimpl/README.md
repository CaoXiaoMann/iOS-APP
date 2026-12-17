# R7_refimpl — 学习 / 复习核心逻辑「可运行参考实现」+ 单元测试

> StudyThai.ai iOS App 反编译第 7 轮 · C7 路交付
> 目的：把 `decomp/A/decompiled.js`（Hermes 字节码反编译产物）里**寄存器级**的学习/复习状态机
> 与判分函数，重写成**干净、可运行、可测试**的 JavaScript 参考实现，让「逻辑到底是什么样子」
> 一眼可读，并且能被 `node` 真的跑起来验证。
>
> 所有行为均来自已核对过的证据文档（行号即 `decompiled.js` 的 1-based 行号）：
> `R4_logic/PSEUDOCODE_LEARN.md`、`R4_logic/PSEUDOCODE_REVIEW.md`、`R4_logic/LEARN_REVIEW_LOGIC.md`、
> `R2_learn/SPEC_LEARN.md`、`R2_review/SPEC_REVIEW.md`、`R6_types/QUESTION_TYPES.md`。
> 本轮另回读了 `decompiled.js` 原文（`rg`/`sed`）逐条复核关键行。

---

## 1. 文件清单

| 文件 | 内容 | 行数级 |
|---|---|---|
| `learnFlow.js` | Learn（学新词）状态机：`createLearnFlow / advance / withTestBlock / completeLearnStudy / markLearnStudyKnown / unmarkLearnStudyKnown / completeLearnTest / learnFlowIntroducedCount` + 常量 + `randomInt / sample` | 13 个导出 |
| `reviewQueue.js` | ① drill（刷题）队列纯函数 `createDrillQueue / isDrillRetry / drillAnswerWrong / drillNextChunk` + 常量/选项判定；② review 普通模式的本地重练轮 `reviewRoundDecision / localRetryState / endStudy`、上报四道闸门 `shouldSyncProgress`、计分 `countsTowardScore`、`filterWrongList` | 21 个导出 |
| `grading.js` | 判分纯函数 `arraysMatchExact / checkSelectionAnswer / checkWriteAnswer / normalizeThaiText / checkSyllableOrder / checkWordBoundary` | 6 个导出 |
| `test.js` | node 断言测试（90 条断言用例，零 npm 依赖） | 90 tests |
| `test_output.txt` | `node test.js` 的原始输出（下面 §7 全文贴出） | — |
| `README.md` | 本文件 | — |

**依赖**：仅 node 内置模块（`node:assert/strict`）。无需 npm install，无第三方包。
**测试环境**：node v22.23.5（iPhone · iSH/Alpine aarch64）。

---

## 2. 如何运行

```sh
cd decomp/R7_refimpl

# 方式 A（推荐）：直接跑断言脚本
node test.js          # 退出码 0 = 全绿；任何失败会打印 stack 并 exit 1

# 方式 B：用 node 内置 test runner 包装（同样通过；只是把整个脚本当 1 个 test）
node --test test.js
```

预期结尾：

```
────────────────────────────────────────
通过 90 项，失败 0 项
全部通过 ✔
```

在别的脚本里引用：

```js
const LF = require('./decomp/R7_refimpl/learnFlow.js');
const RQ = require('./decomp/R7_refimpl/reviewQueue.js');
const GR = require('./decomp/R7_refimpl/grading.js');
```

---

## 3. 函数 ←→ 反编译来源对照表

### 3.1 `learnFlow.js`（module 8857；`decompiled.js` L2032270 区 – L2033000）

| 导出名 | 原文名 | 行号 | 备注 |
|---|---|---|---|
| `LEARN_STUDY_BEFORE_TEST` | 同名导出 | **L2032996**（`{'min':2,'max':3}` → slot0） | 学几张卡后弹测验 |
| `LEARN_TEST_BLOCK` | 同名导出 | **L2032998**（`{'min':1,'max':2}` → slot1） | 每次测验挖几题 |
| `LEARN_MAX_WRONG` | 同名导出 | **L2032995**（`r0 = 3` → slot2） | 单题最多错 3 次，第 3 次放弃 |
| `randomInt` | `randomInt` | L2032315–L2032334（定义 L2032315） | 原文模块私有；闭区间 `[min,max]` |
| `sample` | `sample` | L2032335–L2032375（定义 L2032335） | 原文模块私有；splice 抽不重复 |
| `withTestBlock` | `withTestBlock` | L2032377–L2032425（定义 L2032377） | 原文模块私有 |
| `advance` | `advance` | L2032426–L2032537（定义 L2032427） | 原文模块私有（`_closure1_slot6`） |
| `createLearnFlow` | `createLearnFlow` | L2032580–L2032626（定义 L2032580） | 末尾 `advance` 归一化 @L2032623 |
| `learnFlowIntroducedCount` | 同名 | L2032628–L2032660 | 进度展示 |
| `completeLearnStudy` | 同名 | L2032662–L2032746 | 断言 throw @**L2032740** |
| `markLearnStudyKnown` | 同名 | L2032748–L2032829 | 断言 throw @**L2032822** |
| `unmarkLearnStudyKnown` | 同名 | L2032830–L2032874 | 无 `rand` 参数、**不调用 advance** |
| `completeLearnTest` | 同名 | L2032876–L2032993 | 断言 throw @**L2032987** |

原文模块**只导出** 9 个名字（3 常量 + 6 函数：`createLearnFlow / learnFlowIntroducedCount /
completeLearnStudy / markLearnStudyKnown / unmarkLearnStudyKnown / completeLearnTest`）。
本实现额外导出 4 个原文私有的内部函数（`randomInt / sample / withTestBlock / advance`）便于测试与阅读，
行为未改（见 §4 差异 D1）。

### 3.2 `reviewQueue.js`

**(A) drill 刷题队列 —— module 7883，L1462405–L1462561（逐行对译）**

| 导出名 | 原文名 | 行号 |
|---|---|---|
| `DRILL_MAX_RETRIES` | 同名导出 | **L1462554**（`r0 = 3` → slot6） |
| `REVIEW_SIZE_OPTIONS` | 同名导出 | L1462542 区（`['10','15','20']`） |
| `REVIEW_MODE_OPTIONS` | 同名导出 | L1462549 区（`['normal','drill']`） |
| `LEARN_ORDER_OPTIONS` | 同名导出 | L1462551 区（`['sequential','shuffle']`） |
| `DEFAULT_REVIEW_SIZE/MODE`、`DEFAULT_LEARN_ORDER` | 同名导出 | `'10'` / `'normal'` / `'sequential'`（L1462543 / L1462550 / L1462552 区） |
| `isReviewSizeOption` / `isReviewModeOption` / `isLearnOrderOption` | 同名 | L1462357 / L1462365 / L1462395（就是 `OPTIONS.includes(x)`） |
| `createDrillQueue` | `createDrillQueue` | L1462414–L1462429 |
| `isDrillRetry` | `isDrillRetry` | L1462431–L1462437 |
| `drillAnswerWrong` | `drillAnswerWrong` | L1462440–L1462488 |
| `drillNextChunk` | `drillNextChunk` | L1462489–L1462541 |

**(B) 普通模式本地重练轮 / 上报闸门 —— 原文是 `StudySessionScreenInner` 内的内联代码，
本文件按 PSEUDOCODE_REVIEW §4/§5 **抽成纯函数**（原文无同名函数，属「等价抽取」）**

| 导出名 | 对应原文位置 | 抽取理由 / 语义 |
|---|---|---|
| `reviewRoundDecision` | `handleRoundEnd`（slot129）**L2027774–L2027827**；常量 slot46=3 @L2024910 | 组末四分支：无错题→结算；`retryRound===0`→弹确认；`retryRound<3`→本地开新轮；`>=3`→结算 |
| `localRetryState` | `handleRoundEnd` 的 `retryRound<3` 分支 **L2027795–L2027811** 与 `confirmLocalRetry` **L2027829–L2027863** | `questions=x, index=0, answered=false, retryRound+1, wrongList=[]` |
| `endStudy` | **L2027865–L2027877** | 关弹窗 + trackSessionCompleted + setCompleted(true) |
| `shouldSyncProgress` | `handleAnswer` 的四道闸门 **L2026288–L2026327**；POST body **L2026395–L2026414** | ①②③④ 顺序短路；通过时给出 payload |
| `countsTowardScore` | **L2026240–L2026253** | drill 重试题不计本地分数 |
| `filterWrongList` | **L2027256–L2027284**（slot122） | 按 `questionMeta[q.id].wordId` + `slot118` 集合过滤（**ASSUMPTION**，见 §5） |
| `REVIEW_MAX_RETRY_ROUNDS` | slot46 = 3（L2024910 区） | 常量 |

### 3.3 `grading.js`（module 8731 / 8732）

| 导出名 | 原文名 | 行号 |
|---|---|---|
| `arraysMatchExact` | 同名 | 定义 **L1939030**，函数体至 L1939063 |
| `checkSelectionAnswer` | 同名 | 定义 **L1939065**（`== null` 宽松判空 @L1939080/L1939091 区） |
| `checkWriteAnswer` | 同名 | 定义 **L1939105** |
| `checkSyllableOrder` | 同名（= `arraysMatchExact` 薄包装） | 定义 **L1939119** |
| `checkWordBoundary` | 同名（= `arraysMatchExact` 薄包装） | 定义 **L1939128** |
| `normalizeThaiText` | 同名（module 8732） | 定义 **L1939160**（NFC → `\u0E4D\u0E32`→`ำ` → 去零宽 → 折叠空白 → trim） |

---

## 4. 与反编译逻辑的差异说明（全部为「结构性 / 可测性」差异，行为等价）

| # | 差异 | 说明 |
|---|---|---|
| **D1** | **把 `Math.random` 提成可注入的 `rand` 形参** | 这**不是**我发明的：原文每个含随机的函数本来就带可选的第二/第三实参（`createLearnFlow(items, rand)` L2032580 区的 `arguments[1] ?? Math.random`；`withTestBlock(state, rand)`、`advance(state, rand)`、`completeLearnStudy(state, rand)`、`markLearnStudyKnown(state, rand)`、`completeLearnTest(state, correct, rand)` 完全同型）。参考实现原样保留该形参，**调用次数与顺序也一致**（见 §8「rng 调用序列」），因此同一 rng 下与 App 行为逐位一致，且测试可确定性复现。`unmarkLearnStudyKnown(state, itemId)` 原文就没有 `rand` —— 它也照抄（因此它**不 advance**）。 |
| **D2** | 额外导出 4 个原文模块私有的内部函数 | `randomInt / sample / withTestBlock / advance`。原文只通过 `_closure1_slot3/4/5/6` 在模块内互调。导出只为可读与可测；函数体逐行对译。 |
| **D3** | 状态拷贝用对象展开 `{...state}` | 原文是 `copyDataProperties(target, state)`（Hermes 对 `{...state}` 的编译产物）。浅拷贝语义相同；所有数组都是**新建**（`[...a, x]` / `slice(1)` / `filter`），不存在就地修改。 |
| **D4** | `advance` 的判定顺序显式写成 6 个 `if` | 原文是 `switch(ip)` 跳转表（case 0/26/42/60/78/98/113/138/155/230/306/323）。跳转目标一一对应：323=testQueue 优先、42/306=withTestBlock、230=relearn、155=新卡、138=新卡耗尽后再 withTestBlock、113=`current=null`。 |
| **D5** | `checkSelectionAnswer` 用 `?? false` 代替 `== null` 判空 | 原文 L1939085–L1939095 做两次 `== null`（宽松）：选项不存在 / `isCorrect` 为 `undefined` or `null` → 结果为 `false`。`?? false` 语义完全相同（不会把 `0`/`''` 误判，因为 `isCorrect` 只会是布尔或缺失）。`correctOption` 找不到时仍返回 `undefined`（原样）。 |
| **D6** | `normalizeThaiText` 用 `String(s)` 兜底 | 原文直接 `s.normalize('NFC')`，非字符串会抛 TypeError。参考实现先转字符串，属**防御性加固**；调用方（书写/口语输入）本来就是字符串，行为不变。 |
| **D7** | review 侧的 6 个「纯函数抽取物」 | `reviewRoundDecision / localRetryState / endStudy / shouldSyncProgress / countsTowardScore / filterWrongList`。原文这些逻辑写在组件闭包里、靠 `setState` 副作用推进；抽取后返回「下一步该做什么」的描述对象。**副作用没有一起搬过来**（trackSessionCompleted / setQuestions / setIndex / answeredRef / toast / PostHog 埋点仍需调用方执行），对应关系写在每个函数的注释里。 |
| **D8** | `localRetryState` 的入参比原文少 | 原文 `confirmLocalRetry` 与 `handleRoundEnd` 自动重练分支只有「题集来源」不同（前者用原始 `wrongList`，后者用已过滤的 `wrongQs`），其余五个副作用完全相同 → 抽成一个函数，题集由调用方传。 |
| **D9** | 常量以普通 `const` 导出（不是 getter） | 原文用 `Object.defineProperty(exports, 'X', {get})` 暴露闭包 slot。值相同；本实现不做 `Object.freeze`，因此调用方**理论上**能改 —— 请勿修改。 |

**没有任何一处为了通过测试而修改逻辑**（这一点可由 §7 的用例描述反查：所有断言都是先按报告结论写，
再跑实现；首轮 4 条失败全部是**测试期望写错**（把 `withTestBlock` 已经消费掉的状态当成消费前、
把重练轮次数量数错、把「删零宽」误当成「插空格」），改的是测试，不是实现）。

---

## 5. ASSUMPTION（对应报告里的【推测】）

| 位置 | 标记 | 内容 |
|---|---|---|
| `reviewQueue.js` → `filterWrongList` | **ASSUMPTION** | 报告 `LEARN_REVIEW_LOGIC.md §6.5` 把 `slot118`（一个 `useRef<Set>`）的语义标为**【推测】**（≈「已计入/已出过的词集合」），填入点未在反编译中读到。参考实现把它显式化成 `seenWordIds: Set<string>` 参数（默认空集 → 等价于「只保留有 questionMeta 的题」），并保留 `!wordId || !seen.has(wordId)` 的短路顺序。**换用其它语义只需换这个 Set 的填充方式，不影响调用点。** |
| `reviewQueue.js` → `reviewRoundDecision` 的 `'prompt'` 分支 | 非推测 | 依据文案键 `roundComplete.wrongCount = '有 {count} 道题答错了，是否重新练习？'`（i18n L701875）与 `setLocalRetryPrompt(true)` @L2027785。 |
| `reviewQueue.js` → `endStudy` 的 `tracked` 字段 | 非推测 | 依据 L2027865–L2027877 顺带调 `trackSessionCompleted`；返回对象里的字符串只是**标签**，不是 App 里存在的值。 |
| `learnFlow.js` | 无 | 本文件所有行为均为 **[确证]**（逐行回读 `decompiled.js` 复核，见 §3.1 行号）。 |
| `grading.js` | 无 | 同上，**[确证]**。 |

---

## 6. 行为要点（参考实现跑出来的「逻辑长什么样」）

### 6.1 Learn 循环

```
items = [q1..q5]，studyGap = randomInt({2,3})   // 每轮重抽
createLearnFlow → current = {study, q1}
loop:
  study 步：completeLearnStudy()/markLearnStudyKnown() → advance()
    - studied 去重追加；awaitingTest 无条件追加（可重复）；studiedSinceTest+1（「认识」不加）
    - 「认识」→ removed 追加（永不进测验），可用 unmarkLearnStudyKnown 撤销 → 进 relearn
  advance() 的优先级（严格顺序）：
    1) testQueue 非空            → 出块内剩余的测验题（连续出题）
    2) studiedSinceTest>=studyGap 且 awaitingTest 非空 → withTestBlock（抽 1–2 题）
    3) relearn 非空              → 重学（study 步）
    4) nextNewIndex < items.len  → 下一张新卡
    5) awaitingTest 非空         → withTestBlock（新卡耗尽后把池考完）
    6) 否则                      → current = null（flow 结束 → 结算）
  test 步：completeLearnTest(correct)
    对 → passed.push(id)
    错 → wrongCount[id]++；< 3 → relearn.push(id)；>= 3 → removed.push(id)
withTestBlock：current=block[0]、testQueue=block.slice(1)、awaitingTest 去掉 block、
               studiedSinceTest=0、studyGap 重抽
```

要点（容易看错的地方，代码里都保留原样）：
* `studied` **会去重**，`awaitingTest` / `removed` / `relearn` / `passed` **都不去重**。
* `markLearnStudyKnown` **不推进** `studiedSinceTest` → 一直点「认识」永远不会弹测验（且池里没题，也就永远不弹）。
* `completeLearnTest(true)` **不清零** `wrongCount[id]` → 上报体的 `isCorrect = (wrongCount[id] ?? 0) === 0`
  表示「是否**一次通过**」（判定发生在 `handleLearnTestDone` L2027682–L2027684，不在本纯函数里）。
* `unmarkLearnStudyKnown` 不改 `current`、不 advance；撤销进去的 `relearn` 在**下一次** advance 才被发出来。
* `learnFlowIntroducedCount` = `studied.length + (current 是还没进 studied 的 study 卡 ? 1 : 0)`。
* flow 没有持久化（`LEARN_REVIEW_LOGIC.md §6.10`：无 AsyncStorage 落盘）→ 这也正是参考实现保持「纯 state 对象」的原因。

### 6.2 Review 普通模式的本地重练轮

```
组末 handleNext → wrongQs = filterWrongList(wrongList) → reviewRoundDecision(...)
  wrongCount===0        → complete
  retryRound===0        → prompt（弹「有 N 道题答错了，是否重新练习？」）
  retryRound<3          → retry（本地开新轮，retryRound+1）
  retryRound>=3         → complete
```
* 所以最多 **1 次提示 + 2 次自动重练**，`retryRound` 走到 3 时该轮结束即结算；总呈现轮数 = 初轮 + 3 个重练轮 = **4 轮**。
* `retryRound >= 1` 的轮次**一律不上报**（闸门②），也不发 PostHog 埋点；要服务端侧重排错题只能靠结算页的
  `onRetry` 走 `retryNonce` 重新 GET `/api/study/session/v3`。
* 「跳过」也把当前题压进 `wrongList`（L2028359–L2028370，无 drill 队时），走同一套轮次决策。

### 6.3 drill（刷题）队列

```
createDrillQueue → {carry:[], retries:Map, exhausted:false}
答错 → drillAnswerWrong：n<3 → retries[id]=n+1 且 carry.push(id)（不去重）；n>=3 → 原样返回同一对象
组末 → drillNextChunk(queue, nextIds):
        有 nextIds → append = [...nextIds, ...carry]（新题在前、错题穿插在后），carry 清空
        无 nextIds → append = [...carry]，carry 清空 + exhausted=true
重试题：isDrillRetry=true → 不计本地分数（L2026240）、不上报（闸门③）
```

### 6.4 判分

| 题型类别 | 客户端判分 | 参考实现 |
|---|---|---|
| 选择 / 对话题（6 型共用） | 直接取服务端 `option.isCorrect`（**不比文本**） | `checkSelectionAnswer` |
| 书写（`meaning_to_writing`）/ 口语 ASR（`isSpeechTextMatch` 也走这个） | 归一化后**严格字符串相等** | `checkWriteAnswer`（+ `normalizeThaiText`） |
| 音节拼装/拼句（`assemble_word`） | chip **文本数组**严格顺序相等（不是 id） | `checkSyllableOrder` |
| 词边界（`word_boundary`） | 切分点数组严格顺序相等 | `checkWordBoundary` |

`normalizeThaiText` 只做四件事，**不做**：去声调、去标点、大小写转换、模糊匹配。
`checkSyllableOrder/checkWordBoundary` **不做归一化**（与 `checkWriteAnswer` 的区别，已由测试锁定）。

---

## 7. 测试输出（`node test.js` 全文，退出码 0）

```
通过 90 项，失败 0 项
全部通过 ✔
```

完整逐条输出见下面折叠块（与同目录 `test_output.txt` 完全一致）：

```text

learnFlow — 常量（decompiled.js L2032995–L2033000）
  ok   LEARN_STUDY_BEFORE_TEST = {min:2,max:3}
  ok   LEARN_TEST_BLOCK = {min:1,max:2}
  ok   LEARN_MAX_WRONG = 3

learnFlow — randomInt / sample（L2032320 / L2032335）
  ok   randomInt 覆盖闭区间上下界（rand=0 → min，rand≈1 → max）
  ok   randomInt 恰好消耗 1 次 rand()
  ok   sample 抽出不重复元素，且不改动入参数组
  ok   sample 的 k 大于数组长度时只返回全部元素（不补不报错）

learnFlow — createLearnFlow（L2032580）
  ok   初始 state 形状与空数组字段完全一致
  ok   createLearnFlow 已归一化：current 立刻是第一张 study 卡，nextNewIndex=1
  ok   studyGap 由 randomInt(LEARN_STUDY_BEFORE_TEST) 决定：rand=0 → 2，rand≈1 → 3
  ok   items 为空时 createLearnFlow 返回 current === null（flow 立刻结束）
  ok   createLearnFlow 只消耗 1 次 rand()（studyGap 那次）

learnFlow — advance 分支优先级（L2032426–L2032537）
  ok   分支1：testQueue 非空时先出 testQueue 里的题（压过 relearn / 新卡）
  ok   分支2：studiedSinceTest >= studyGap 且有 awaitingTest → withTestBlock
  ok   分支2 条件不足（studiedSinceTest < studyGap）时不弹测验，继续走 relearn/新卡
  ok   分支3：relearn 优先于新卡
  ok   分支4：无 relearn 时取下一张新卡
  ok   分支5：新卡耗尽但 awaitingTest 未空 → 继续弹测验块
  ok   分支6：一切都空 → current = null（flow 结束）

learnFlow — withTestBlock（L2032377–L2032425）
  ok   块大小 1：current=block[0]，testQueue 空，awaitingTest 去掉该题，计数与 gap 重置
  ok   块大小 2：block[0] 立即出题，block[1] 进 testQueue，两题都出池
  ok   池里只剩 1 题而块大小=2 时：只出 1 题，testQueue 为空
  ok   withTestBlock 的 rand 调用次数：1(块大小) + 抽样数 + 1(下一个 gap)

learnFlow — completeLearnStudy（L2032662）
  ok   学 2 张卡后（studyGap=2）立刻进入测验：池内 2 题被抽 1 题
  ok   学 3 张卡后（studyGap=3）才进入测验
  ok   studied 去重（重复学同一词不重复计入）
  ok   awaitingTest 是「无条件追加」——同一个 id 可以重复进池（原文不去重）
  ok   current 不是 study 卡时抛错（文案与 L2032740 逐字一致）

learnFlow — markLearnStudyKnown / unmarkLearnStudyKnown（L2032748 / L2032830）
  ok   「认识」= studied 去重追加 + removed 追加 + **不动 studiedSinceTest**
  ok   「认识」不会被弹成测验题（即使 awaitingTest 为空也会跳过测验）
  ok   「认识」断言：current 非 study 时抛错（L2032822）
  ok   Undo：current 非空且 removed 含该 id → 从 removed 移除并压入 relearn（不 advance）
  ok   Undo 之后 relearn 会在下一次 advance 被当成 study 卡发出来
  ok   Undo 无效条件①：flow 已结束（current === null）时原样返回同一对象
  ok   Undo 无效条件②：removed 里没有该 id 时原样返回同一对象

learnFlow — completeLearnTest（L2032876）
  ok   答对 → passed 追加，wrongCount 保持（不清零）
  ok   答错（第 1 次）→ wrongCount=1，进 relearn，不入 passed/removed
  ok   答错第 2 次 → wrongCount=2，仍进 relearn（不 removed）
  ok   答错第 3 次 → removed 追加（放弃该词，不再进 relearn）
  ok   wrongCount 是按 itemId 独立计数
  ok   current 非 test 时抛错（文案 L2032987）

learnFlow — learnFlowIntroducedCount（L2032628）
  ok   当前 study 卡还没被 studied 时 +1
  ok   当前卡已 studied / 当前是 test 卡 / current 为 null 时不加
  ok   学完 2 张、current 指向第 3 张未学卡时计数为 3

learnFlow — 整轮模拟 & 纯函数性
  ok   全部答对：每个 items 都进 passed，最终 current = null
  ok   答错 3 次的词最终进 removed 而不是 passed（一次通过的进入 passed）
  ok   每个迁移函数都不修改入参 state（浅冻结校验）

reviewQueue — drill 队列（module 7883，L1462414–L1462541）
  ok   DRILL_MAX_RETRIES = 3，REVIEW_* 选项字面量（L1462542–L1462554）
  ok   默认值 + 选项合法性判定（L1462357 / L1462365 / L1462395）
  ok   createDrillQueue → {carry:[], retries:Map, exhausted:false}
  ok   isDrillRetry 只在 retries 命中时为 true
  ok   drillAnswerWrong：retries 计数 +1、carry 追加，且不改动原对象
  ok   重试上限 3：第 4 次答错时不入 carry，并原样返回同一个对象
  ok   不同题各自独立计数（B 从 0 开始）
  ok   drillNextChunk（拉不到新片）：exhausted=true，只补 carry，carry 清空
  ok   drillNextChunk（有新片）：新题在前、错题穿插在后；exhausted 保持 false
  ok   drillNextChunk 不改动入参队列；连续两片时 carry 逐片清空

reviewQueue — 本地重练轮 retryRound<3（L2027774–L2027877）
  ok   无错题 → 直接结算
  ok   retryRound=0 且有错题 → 弹「重练错题」确认框（不直接开新轮）
  ok   retryRound=1/2 且有错题 → 本地开新一轮，retryRound+1
  ok   retryRound=3（到上限）→ 结算，不再开新轮
  ok   从 retryRound=0 起连续「有错题」：1 次提示 + 2 次自动重练，retryRound=3 时结算（共 4 轮呈现）
  ok   localRetryState：questions=错题集、index=0、answered=false、retryRound+1、wrongList 清空
  ok   endStudy：关闭弹窗 + 结算

reviewQueue — 上报四道闸门（L2026288–L2026327）
  ok   ① 当前题不存在 → 不上报
  ok   ② 本地重练轮（retryRound !== 0）→ 不上报
  ok   ③ drill 重试题 → 不上报
  ok   ④ questionMeta 缺失 → 不上报（原文此处 warn "questionMeta not found for progress sync"）
  ok   四道闸门全过 → payload 字段与 L2026395–L2026414 一致
  ok   meta 带 senseKey 时 payload 追加 senseKey
  ok   本地计分：drill 重试题不计分，普通题计分（L2026240）
  ok   filterWrongList：按 questionMeta.wordId + seen 集合过滤（slot118 语义 ASSUMPTION）

grading — arraysMatchExact（L1939030）
  ok   长度不同 → false
  ok   顺序不同 → false
  ok   严格相等（"1" !== 1），相同则 true

grading — checkSelectionAnswer（L1939065）
  ok   选中正确项 → isCorrect true，并返回 correctOption
  ok   选中错误项 → isCorrect false，仍返回 correctOption
  ok   selectedId 不在选项里 → isCorrect false（不是 undefined），correctOption 仍可用
  ok   选项存在但没有 isCorrect 字段 → 归为 false；无正确选项时 correctOption 为 undefined
  ok   完全信服务端 isCorrect（文本相同也不影响判定）

grading — normalizeThaiText（L1939160）
  ok   NFC 归一：NFD 形态与 NFC 形态归一到同一结果
  ok   SARA AM 归一：◌ํ + า（U+0E4D U+0E32）→ ำ（U+0E33）
  ok   去零宽字符（U+200B–U+200F、U+2060、U+FEFF）
  ok   空白折叠 + trim
  ok   不改变内容本身（不删声调符号、不改大小写）

grading — checkWriteAnswer（L1939105）
  ok   归一化后相等 → true（含 SARA AM / 零宽 / 多余空格差异）
  ok   内容不同 → false；严格相等不做模糊匹配

grading — checkSyllableOrder / checkWordBoundary（L1939119 / L1939128）
  ok   checkSyllableOrder：chip 文本数组与 pieces 严格顺序相等
  ok   checkSyllableOrder 不做归一化（与 checkWriteAnswer 的区别）
  ok   checkWordBoundary：切分点数组严格顺序相等

────────────────────────────────────────
通过 90 项，失败 0 项
全部通过 ✔
```

---

## 8. rng 调用序列（为什么同种子可以逐位复现）

注入的 `rand` 是**无参**函数，返回 `[0,1)`。参考实现的调用次数与顺序与原文一致：

| 调用 | 消耗 `rand()` 次数 | 用途 |
|---|---|---|
| `randomInt({min,max}, rand)` | 1 | `min + floor(rand()*(max-min+1))` |
| `sample(arr, k, rand)` | 实际抽出的元素个数（`= min(k, arr.length)`） | 每次 `splice(floor(rand()*pool.length), 1)` |
| `createLearnFlow(items, rand)` | 1（`studyGap`；若立刻弹测验还会继续消耗，见下） | |
| `withTestBlock(state, rand)` | 1（块大小）+ 抽样数 + 1（下一个 `studyGap`） | 例：块大小 2、池 ≥2 → 4 次 |
| `advance(state, rand)` | 只有走到 withTestBlock 分支才消耗 | 其余分支 0 次 |
| `completeLearnStudy / markLearnStudyKnown / completeLearnTest` | 取决于 `advance` 走了哪个分支 | |
| `unmarkLearnStudyKnown` | 0 | 无 `rand` 形参 |

测试里的三种 rng 工具（`test.js` 顶部）：
* `constRng(v)` → 恒返回 `v`（`0` 稳定取 min，`0.9999` 稳定取 max）
* `seqRng([...])` → 按序列循环返回（构造特定块大小/抽样路径）
* `countingRng(v)` → 顺带统计调用次数（用于「调用次数」类断言）

---

## 9. 未覆盖 / 刻意不做的事

| 范围 | 为什么不在本实现里 |
|---|---|
| `handleAnswer` / `handleLearnAnswer` / `handleLearnTestDone` / `advanceLearn` 等**组件闭包** | 它们重度依赖 React state/ref、tts、埋点、`apiClient`、`router`。本路只交付**纯逻辑**；副作用与调用时序见 `R4_logic/LEARN_REVIEW_LOGIC.md` §4–§5 与 `API_SEQUENCE.md`。`shouldSyncProgress` 已经把其中的**决策条件**抽出来了。 |
| `syncLearnGraduation` 的 403 分支（`DAILY_NEW_WORD_LIMIT_REACHED` / `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE`）、`markSynced/markFailed/unmarkFailed` | 属「网络 + 待重试集合」层，不是状态机逻辑。报告结论：Learn 唯一写操作是 `POST /api/study/session`（L2026704），且**只有答对才上报**。 |
| `deriveExpectedAnswer` / `expectedToneV3` / `MatchingQuestionV3` / 手写 `scoreStroke`（DTW）/ `isSpeechTextMatch` 的 `normalizeForSpeech` | 不在本路要求的 6 个判分函数清单内（`isSpeechTextMatch` 只是 `checkWriteAnswer(normalizeForSpeech(a), normalizeForSpeech(b))`，见 `QUESTION_TYPES.md §7.8`）。 |
| `resolveStudySessionKind`、`restartSession`、`settingsQuery`、`applyLoaded` 的过滤 | 属请求/路由层（决定「发什么请求、拿回什么 data」），不是纯状态机；`items` 只是 `data.questions.map(q => q.id)` 被喂进 `createLearnFlow`。 |
| 服务端 SRS / 到期计算 / 题型分配 / 新词额度 | 客户端**没有**这些逻辑（无 `intervalDays/easeFactor/fsrs/sm2` 命中；`nextReview` 只判 null）。 |

**边界行为备忘（原文如此，参考实现保留）：**
* `withTestBlock` 对 `block[0]` 不判空 —— 依赖 `advance` 保证 `awaitingTest` 非空；直接以空池调用它会让
  `current.itemId === undefined`（原文同样如此）。
* `completeLearnTest(true)` 在 `wrongCount` 里留下的旧计数不会被清除（用于「是否一次通过」）。
* `advance` 分支 2 的 `studiedSinceTest >= studyGap` 在 `awaitingTest` 为空时**不重置**计数（一直挂在那儿，
  直到池里有题或 flow 结束）。
* `drillAnswerWrong` 在 `n >= 3` 时返回**同一个对象引用**（不是新对象）；`unmarkLearnStudyKnown` 无效时同理。
* `drillNextChunk` 有空/无 `nextIds` 时**只**置 `exhausted`，从不清 `retries`（重试计数跨片保留 → 上限 3 是全局的）。

---

## 10. 复核命令（可重复验证「参考实现 = 反编译证据」）

```sh
cd decomp/A

# 常量字面量
rg -n "r2 = \{'min': 2, 'max': 3\}|r2 = \{'min': 1, 'max': 2\}|^        r0 = 3;" decompiled.js | sed -n '1,6p'
sed -n '2032994,2033001p' decompiled.js

# 函数定义行（逐一对应 §3 的表）
rg -n "Original name: (randomInt|sample|withTestBlock|advance|createLearnFlow|learnFlowIntroducedCount|completeLearnStudy|markLearnStudyKnown|unmarkLearnStudyKnown|completeLearnTest)" decompiled.js

# 断言/抛错文案（逐字）
rg -n "current step is not a (study card|test)" decompiled.js
#   → 2032740 / 2032822 / 2032987

# drill 纯函数 + 常量
rg -n "Original name: (createDrillQueue|isDrillRetry|drillAnswerWrong|drillNextChunk|isReviewSizeOption|isReviewModeOption|isLearnOrderOption)" decompiled.js
sed -n '1462540,1462558p' decompiled.js

# 判分纯函数 + normalizeThaiText
rg -n "Original name: (arraysMatchExact|checkSelectionAnswer|checkWriteAnswer|checkSyllableOrder|checkWordBoundary|normalizeThaiText)" decompiled.js
#   → 1939030 / 1939065 / 1939105 / 1939119 / 1939128 / 1939160
sed -n '1939160,1939182p' decompiled.js

# 本地重练轮 / 四道闸门（内联代码，非独立函数）
sed -n '2026288,2026296p' decompiled.js   # 闸门 ①②③
sed -n '2027774,2027877p' decompiled.js   # handleRoundEnd / confirmLocalRetry / endStudy
```

---

## 11. 一句话结论

Learn 是一个**纯内存、无持久化**的「学 2–3 张 → 抽 1–2 题考」抽认卡状态机（答错 3 次弃词、认识可撤销）；
Review 普通模式是「错题本地重练最多 3 轮、重练轮不上报」+「四道闸门把关上报」；
Review drill 是「一片一片拉、答错 3 次为限、重试题计分与上报都被跳过」；
所有判分要么**信服务端 `isCorrect`**（选择题），要么**严格相等**（归一化后的书写 / 顺序数组）。
SRS 排程、到期计算、题型分配、新词额度**全部在服务端**，客户端只有展示与本地轮次。
