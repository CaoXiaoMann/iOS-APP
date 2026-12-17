'use strict';
/**
 * learnFlow.js — StudyThai.ai「学新词（Learn）」状态机 **参考实现**
 *
 * 来源：decomp/A/decompiled.js module 8857（L2032270 区 – L2033000）。所有行号均为
 * decompiled.js 的 1-based 行号；括号里同时给出 R4_logic/LEARN_REVIEW_LOGIC.md §4.3 的结论锚点。
 *
 * 与原字节码的一处**结构性**差异（唯一，且不影响行为）：
 *   原码是 Hermes 编译器产出的「寄存器式」字节码；`advance` 是模块私有函数（`_closure1_slot6`），
 *   以参数形式传进 `createLearnFlow / completeLearnStudy / ...`。本实现把它作为普通函数传出，
 *   便于测试；调用顺序、字段赋值、返回值形状与原文逐一对应。
 *
 * 随机性：原文每个函数末尾都有一个可选的 `rand` 形参（默认 `Math.random`），
 *   本实现原样保留 —— `rand()` 无参调用，返回 [0,1)。因此注入同一个 rng 时，随机调用
 *   序列（= 消耗次数）也与原文一致，可用于确定性测试。
 *
 * 状态形状（createLearnFlow，L2032580–L2032626）：
 *   {
 *     items, nextNewIndex, current, studied, awaitingTest, relearn,
 *     testQueue, passed, removed, wrongCount, studiedSinceTest, studyGap
 *   }
 *   current = { kind:'study'|'test', itemId } | null
 *
 * 纯函数约定：任何迁移都不修改入参 state（原文用 copyDataProperties 浅拷贝 + 生成新数组）。
 */

/* ------------------------------------------------------------------ *
 * 常量（导出为 getter，赋值点 L2032995–L2033000）
 * ------------------------------------------------------------------ */

const LEARN_STUDY_BEFORE_TEST = { min: 2, max: 3 }; // L2032996 → _closure1_slot0
const LEARN_TEST_BLOCK = { min: 1, max: 2 };        // L2032998 → _closure1_slot1
const LEARN_MAX_WRONG = 3;                          // L2032995 (r0 = 3) → _closure1_slot2

/* ------------------------------------------------------------------ *
 * 内部工具
 * ------------------------------------------------------------------ */

/**
 * randomInt({min,max}) — L2032320–L2032334（_closure1_slot3）
 * 原文：min + Math.floor(rand() * (max - min + 1))  → 闭区间 [min, max]
 * 恰好消耗 1 次 rand()。
 */
function randomInt(range, rand = Math.random) {
  return range.min + Math.floor(rand() * (range.max - range.min + 1));
}

/**
 * sample(arr, k) — L2032335–L2032375（_closure1_slot4）
 * 原文：`pool = [...arr]`（闭包 slot），循环 `out.length < k && pool.length > 0`
 *       → push(pool.splice(floor(rand() * pool.length), 1)[0])
 * 每抽 1 个消耗 1 次 rand()；k > pool.length 时只返回 pool.length 个（不补、不报错）。
 */
function sample(arr, k, rand = Math.random) {
  const pool = [...arr];
  const out = [];
  while (out.length < k && pool.length > 0) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * withTestBlock — L2032377–L2032425（_closure1_slot5）
 * ------------------------------------------------------------------ */
/**
 * 从 awaitingTest 池里随机挖 1–2 题组成一个「测验块」：
 *   block        = sample(awaitingTest, randomInt(LEARN_TEST_BLOCK))
 *   current      = { kind:'test', itemId: block[0] }      // 立刻成为当前题
 *   testQueue    = block.slice(1)                         // 块内剩余题排进 testQueue
 *   awaitingTest = awaitingTest.filter(x => !block.includes(x))
 *   studiedSinceTest = 0；studyGap = randomInt(LEARN_STUDY_BEFORE_TEST)
 *
 * 注意：原文对 `block[0]` 不做空值判断（调用前由 advance 保证 awaitingTest 非空）。
 * 随机调用顺序（重要，决定同种子下的行为）：先 1 次 randomInt(LEARN_TEST_BLOCK)，
 * 再按 draw 次数调用 rand()，最后 1 次 randomInt(LEARN_STUDY_BEFORE_TEST)。
 */
function withTestBlock(state, rand = Math.random) {
  const block = sample(state.awaitingTest, randomInt(LEARN_TEST_BLOCK, rand), rand);
  return {
    ...state,
    current: { kind: 'test', itemId: block[0] },                          // L2032392–L2032397
    testQueue: block.slice(1),                                            // L2032400–L2032404
    awaitingTest: state.awaitingTest.filter((x) => !block.includes(x)),   // L2032405–L2032417
    studiedSinceTest: 0,                                                  // L2032418–L2032419
    studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand),                   // L2032420–L2032423
  };
}

/* ------------------------------------------------------------------ *
 * advance — L2032426–L2032537（_closure1_slot6，原文模块私有）
 * ------------------------------------------------------------------ */
/**
 * 归一化 / 取下一「步」。判定顺序严格照抄原文（顺序本身就是语义）：
 *   1) testQueue 非空            → 继续出块内剩余测验题（L2032432 → case 323 / L2032517）
 *   2) studiedSinceTest >= studyGap 且 awaitingTest 非空 → withTestBlock（L2032437/2032441）
 *   3) relearn 非空              → 取出重学卡（L2032445 → case 230 / L2032491）
 *   4) nextNewIndex < items.len  → 取下一张新卡（L2032448 → case 155 / L2032471）
 *   5) awaitingTest 非空         → withTestBlock（新卡已耗尽，把池考完，L2032453）
 *   6) 否则                      → current = null（flow 结束，L2032457）
 */
function advance(state, rand = Math.random) {
  // 1) 块内剩余测验题优先（原文最先判断）
  if (state.testQueue.length > 0) {
    return {
      ...state,
      current: { kind: 'test', itemId: state.testQueue[0] }, // L2032517–L2032524
      testQueue: state.testQueue.slice(1),                   // L2032525–L2032535
    };
  }

  // 2) 学够了（studiedSinceTest >= studyGap）→ 有池子就弹测验
  if (state.studiedSinceTest >= state.studyGap) {
    if (state.awaitingTest.length > 0) return withTestBlock(state, rand); // L2032466–L2032470
  }

  // 3) 答错待重学的词优先于新词
  if (state.relearn.length > 0) {
    return {
      ...state,
      current: { kind: 'study', itemId: state.relearn[0] }, // L2032491–L2032504
      relearn: state.relearn.slice(1),                      // L2032505–L2032510
    };
  }

  // 4) 下一张新卡
  if (state.nextNewIndex < state.items.length) {
    return {
      ...state,
      current: { kind: 'study', itemId: state.items[state.nextNewIndex] }, // L2032471–L2032483
      nextNewIndex: state.nextNewIndex + 1,                                // L2032484–L2032490
    };
  }

  // 5) 新卡耗尽，但测验池里还有没考过的词 → 继续弹测验块
  if (state.awaitingTest.length > 0) return withTestBlock(state, rand); // L2032511–L2032515

  // 6) flow 结束
  return { ...state, current: null }; // L2032457–L2032465
}

/* ------------------------------------------------------------------ *
 * createLearnFlow — L2032580–L2032626
 * ------------------------------------------------------------------ */
/**
 * 建 flow 并立刻 advance 归一化（所以返回值里 current 就已经是第一张 study 卡，
 * 或 items 为空时 current === null）。
 * studyGap = randomInt(LEARN_STUDY_BEFORE_TEST) → 每轮随机 2 或 3（L2032623 区）。
 * items 来自 applyLoaded：`data.questions.map(q => q.id)` —— 即**服务端题序**（L2024492–L2024505）。
 */
function createLearnFlow(items, rand = Math.random) {
  const state = {
    items,                                            // L2032580 区
    nextNewIndex: 0,                                  // L2032581 区
    current: null,                                    // L2032582 区
    studied: [],                                      // L2032583 区
    awaitingTest: [],                                 // L2032584 区
    relearn: [],                                      // L2032585 区
    testQueue: [],                                    // L2032586 区
    passed: [],                                       // L2032587 区
    removed: [],                                      // L2032588 区
    wrongCount: {},                                   // L2032589 区
    studiedSinceTest: 0,                              // L2032590 区
    studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand), // L2032591 区
  };
  return advance(state, rand); // L2032623
}

/* ------------------------------------------------------------------ *
 * learnFlowIntroducedCount — L2032628–L2032660
 * ------------------------------------------------------------------ */
/**
 * 进度展示用：「已学过几张 + 当前这张还没学过的 study 卡算不算 1」。
 * extra = (current?.kind === 'study' && !studied.includes(current.itemId)) ? 1 : 0
 */
function learnFlowIntroducedCount(state) {
  const extra =
    state.current?.kind === 'study' && !state.studied.includes(state.current.itemId) ? 1 : 0;
  return state.studied.length + extra;
}

/* ------------------------------------------------------------------ *
 * completeLearnStudy — L2032662–L2032746
 * ------------------------------------------------------------------ */
/**
 * study 步「看答案 / 下一词」。
 * 断言 current.kind === 'study'（否则 throw，文案见 L2032740，逐字一致）。
 *   studied      : 去重追加（已有则原样）
 *   awaitingTest : **无条件**追加（可重复出现同一个 id —— 原文确实没有去重）
 *   studiedSinceTest + 1
 * → advance(state, rand)
 */
function completeLearnStudy(state, rand = Math.random) {
  if (state.current?.kind !== 'study') {
    throw new Error('completeLearnStudy: current step is not a study card'); // L2032740
  }
  const id = state.current.itemId;
  return advance(
    {
      ...state,
      studied: state.studied.includes(id) ? state.studied : [...state.studied, id], // L2032698–L2032718
      awaitingTest: [...state.awaitingTest, id],                                    // L2032719–L2032728
      studiedSinceTest: state.studiedSinceTest + 1,                                 // L2032729–L2032732
    },
    rand
  );
}

/* ------------------------------------------------------------------ *
 * markLearnStudyKnown — L2032748–L2032829
 * ------------------------------------------------------------------ */
/**
 * study 步「认识」。
 *   studied : 去重追加
 *   removed : 追加（= 不进入测验池，也永远不再回 flow）
 *   不动 studiedSinceTest —— 所以「认识」不会推进「该弹测验了」的计数
 * → advance(state, rand)
 */
function markLearnStudyKnown(state, rand = Math.random) {
  if (state.current?.kind !== 'study') {
    throw new Error('markLearnStudyKnown: current step is not a study card'); // L2032822
  }
  const id = state.current.itemId;
  return advance(
    {
      ...state,
      studied: state.studied.includes(id) ? state.studied : [...state.studied, id], // L2032784–L2032804
      removed: [...state.removed, id],                                              // L2032805–L2032814
    },
    rand
  );
}

/* ------------------------------------------------------------------ *
 * unmarkLearnStudyKnown — L2032830–L2032874
 * ------------------------------------------------------------------ */
/**
 * 「认识」后的 toast Undo。
 * 仅当 `current !== null && removed.includes(itemId)` 才生效：
 *   removed = removed.filter(x => x !== itemId)；relearn = [...relearn, itemId]
 * 否则**原样返回同一个 state 对象**（L2032871–L2032872）。没有 rand 参数（不调用 advance）。
 */
function unmarkLearnStudyKnown(state, itemId) {
  if (state.current !== null && state.removed.includes(itemId)) {
    return {
      ...state,
      removed: state.removed.filter((x) => x !== itemId), // L2032852–L2032870 区
      relearn: [...state.relearn, itemId],                // L2032860 区
    };
  }
  return state; // L2032871–L2032872
}

/* ------------------------------------------------------------------ *
 * completeLearnTest — L2032876–L2032993
 * ------------------------------------------------------------------ */
/**
 * test 步判分后推进。断言 current.kind === 'test'（否则 throw，文案 L2032987）。
 *   correct === true → passed.push(id)                        （L2032964–L2032981 / case 286）
 *   correct === false→ n = (wrongCount[id] ?? 0) + 1
 *                      wrongCount = {...wrongCount, [id]: n}
 *                      n >= LEARN_MAX_WRONG(3) → removed.push(id)   （case 216 / L2032945）
 *                      否则                   → relearn.push(id)   （case 146 / L2032926）
 * → advance(state, rand)
 *
 * 注意：答对时 **不清零** wrongCount[id]，也不从 awaitingTest 里再删（该词在 withTestBlock
 * 时就已经出池了）；`isCorrect = wrongCount[id] === 0` 的「是否一次通过」判定发生在
 * handleLearnTestDone 的上报体里（decompiled.js L2027682–2027684），不在本纯函数内。
 */
function completeLearnTest(state, correct, rand = Math.random) {
  if (state.current?.kind !== 'test') {
    throw new Error('completeLearnTest: current step is not a test'); // L2032987
  }
  const id = state.current.itemId;

  if (correct) {
    return advance({ ...state, passed: [...state.passed, id] }, rand); // L2032964–L2032981
  }

  const n = (state.wrongCount[id] ?? 0) + 1;          // L2032910–L2032923
  const wrongCount = { ...state.wrongCount, [id]: n }; // L2032910–L2032923

  if (n >= LEARN_MAX_WRONG) {
    return advance(
      { ...state, wrongCount, removed: [...state.removed, id] }, // L2032945–L2032963
      rand
    );
  }
  return advance({ ...state, wrongCount, relearn: [...state.relearn, id] }, rand); // L2032926–L2032944
}

module.exports = {
  LEARN_STUDY_BEFORE_TEST,
  LEARN_TEST_BLOCK,
  LEARN_MAX_WRONG,
  randomInt,
  sample,
  withTestBlock,
  advance,
  createLearnFlow,
  learnFlowIntroducedCount,
  completeLearnStudy,
  markLearnStudyKnown,
  unmarkLearnStudyKnown,
  completeLearnTest,
};
