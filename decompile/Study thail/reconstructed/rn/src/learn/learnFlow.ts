/**
 * learnFlow.ts — 「学新词（Learn）」本地学习节奏状态机（纯函数）
 *
 * 直接对应 decompiled.js 的 Metro 模块 **8857**（正文 2032270 区 – 2033000；常量 2032995–2033000）。
 * 本文件是 decomp/R7_refimpl/learnFlow.js 的 TypeScript 移植（逻辑与随机调用顺序逐行一致），
 * 只做了类型化与导出整理。注释里的 `Lxxxxxxx` 均为 decompiled.js 的 1-based 行号。
 *
 * 一句话语义：学 2–3 张卡 → 抽 1–2 题测验 → 答对毕业 / 答错回炉（最多 3 次，第 3 次放弃）
 * → 新卡耗尽后把待考池考完 → current === null 结束。**不涉及任何间隔重复算法**。
 *
 * 纯函数约定：任何迁移都不修改入参 state（原文用 copyDataProperties 浅拷贝 + 生成新数组）。
 */

import { LearnFlowState, LearnStep } from '../study/types';

/* ------------------------------------------------------------------ *
 * 常量（L2032995–L2033000；disasm.hasm Function #73523）
 * ------------------------------------------------------------------ */

/** 每学 2–3 张卡弹一个测验块（L2032996 → _closure1_slot0） */
export const LEARN_STUDY_BEFORE_TEST = { min: 2, max: 3 } as const;
/** 每个测验块 1–2 题（L2032998 → _closure1_slot1） */
export const LEARN_TEST_BLOCK = { min: 1, max: 2 } as const;
/** 同一个词测验答错累计 3 次 → 放弃（removed）（L2032995） */
export const LEARN_MAX_WRONG = 3 as const;

export type Rng = () => number;
export interface IntRange {
  min: number;
  max: number;
}

/* ------------------------------------------------------------------ *
 * 内部工具
 * ------------------------------------------------------------------ */

/**
 * randomInt({min,max}) — L2032320–L2032334（_closure1_slot3）
 * 原文：min + Math.floor(rand() * (max - min + 1)) → 闭区间 [min, max]；恰好消耗 1 次 rand()
 */
export function randomInt(range: IntRange, rand: Rng = Math.random): number {
  return range.min + Math.floor(rand() * (range.max - range.min + 1));
}

/**
 * sample(arr, k) — L2032335–L2032375（_closure1_slot4）
 * 从副本里随机抽 min(k, len) 个不重复元素；每抽 1 个消耗 1 次 rand()
 */
export function sample<T>(arr: readonly T[], k: number, rand: Rng = Math.random): T[] {
  const pool = [...arr];
  const out: T[] = [];
  while (out.length < k && pool.length > 0) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * withTestBlock — L2032377–L2032425（_closure1_slot5）
 * ------------------------------------------------------------------ */

/**
 * 从 awaitingTest 池里随机挖 1–2 题组成一个「测验块」。
 * 随机调用顺序（决定同种子下的行为）：先 1 次 randomInt(LEARN_TEST_BLOCK)，
 * 再按抽取次数调 rand()，最后 1 次 randomInt(LEARN_STUDY_BEFORE_TEST)。
 *
 * 注意：原文对 block[0] 不做空值判断（调用前由 advance 保证 awaitingTest 非空）。
 */
export function withTestBlock(state: LearnFlowState, rand: Rng = Math.random): LearnFlowState {
  const block = sample(state.awaitingTest, randomInt(LEARN_TEST_BLOCK, rand), rand);
  return {
    ...state,
    current: { kind: 'test', itemId: block[0] }, // L2032392–L2032397
    testQueue: block.slice(1), // L2032400–L2032404
    awaitingTest: state.awaitingTest.filter((x) => !block.includes(x)), // L2032405–L2032417
    studiedSinceTest: 0, // L2032418–L2032419
    studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand), // L2032420–L2032423
  };
}

/* ------------------------------------------------------------------ *
 * advance — L2032426–L2032537（_closure1_slot6，原文模块私有，不导出）
 * ------------------------------------------------------------------ */

/**
 * 归一化 / 取下一「步」。判定顺序严格照抄原文（顺序本身就是语义）：
 *   1) testQueue 非空            → 继续出块内剩余测验题（L2032517）
 *   2) studiedSinceTest >= studyGap 且 awaitingTest 非空 → withTestBlock（L2032466）
 *   3) relearn 非空              → 取出重学卡（L2032491）
 *   4) nextNewIndex < items.len  → 取下一张新卡（L2032471）
 *   5) awaitingTest 非空         → withTestBlock（新卡已耗尽，把池考完，L2032511）
 *   6) 否则                      → current = null（flow 结束，L2032457）
 */
export function advance(state: LearnFlowState, rand: Rng = Math.random): LearnFlowState {
  // 1) 块内剩余测验题优先
  if (state.testQueue.length > 0) {
    return {
      ...state,
      current: { kind: 'test', itemId: state.testQueue[0] }, // L2032517–L2032524
      testQueue: state.testQueue.slice(1), // L2032525–L2032535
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
      relearn: state.relearn.slice(1), // L2032505–L2032510
    };
  }

  // 4) 下一张新卡
  if (state.nextNewIndex < state.items.length) {
    return {
      ...state,
      current: { kind: 'study', itemId: state.items[state.nextNewIndex] }, // L2032471–L2032483
      nextNewIndex: state.nextNewIndex + 1, // L2032484–L2032490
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
 * 建 flow 并立刻 advance 归一化（返回值的 current 已是第一张 study 卡，或 items 为空时 null）。
 * items 来自 applyLoaded：`data.questions.map(q => q.id)` —— 即**服务端题序**（L2024492–L2024505）。
 */
export function createLearnFlow(items: string[], rand: Rng = Math.random): LearnFlowState {
  const state: LearnFlowState = {
    items,
    nextNewIndex: 0,
    current: null,
    studied: [],
    awaitingTest: [],
    relearn: [],
    testQueue: [],
    passed: [],
    removed: [],
    wrongCount: {},
    studiedSinceTest: 0,
    studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand), // L2032591 区
  };
  return advance(state, rand); // L2032623
}

/* ------------------------------------------------------------------ *
 * learnFlowIntroducedCount — L2032628–L2032660
 * ------------------------------------------------------------------ */

/**
 * 进度展示用：「已学过几张 + 当前这张还没学过的 study 卡算不算 1」。
 *   extra = current?.kind === 'study' && !studied.includes(current.itemId) ? 1 : 0
 */
export function learnFlowIntroducedCount(state: LearnFlowState): number {
  const extra =
    state.current?.kind === 'study' && !state.studied.includes(state.current.itemId) ? 1 : 0;
  return state.studied.length + extra;
}

/* ------------------------------------------------------------------ *
 * completeLearnStudy — L2032662–L2032746
 * ------------------------------------------------------------------ */

/**
 * study 步「看答案 / 下一词」。
 *   studied      : 去重追加
 *   awaitingTest : **无条件**追加（可重复出现同一个 id —— 原文没有去重）
 *   studiedSinceTest + 1
 * → advance
 * 断言失败文案与原文字面一致（L2032740）。
 */
export function completeLearnStudy(state: LearnFlowState, rand: Rng = Math.random): LearnFlowState {
  if (state.current?.kind !== 'study') {
    throw new Error('completeLearnStudy: current step is not a study card'); // L2032740
  }
  const id = state.current.itemId;
  return advance(
    {
      ...state,
      studied: state.studied.includes(id) ? state.studied : [...state.studied, id], // L2032698–L2032718
      awaitingTest: [...state.awaitingTest, id], // L2032719–L2032728
      studiedSinceTest: state.studiedSinceTest + 1, // L2032729–L2032732
    },
    rand,
  );
}

/* ------------------------------------------------------------------ *
 * markLearnStudyKnown — L2032748–L2032829
 * ------------------------------------------------------------------ */

/**
 * study 步「认识」。
 *   studied : 去重追加
 *   removed : 追加（= 不进测验池，也永远不再回 flow）
 *   不动 studiedSinceTest —— 所以「认识」不会推进「该弹测验了」的计数
 */
export function markLearnStudyKnown(state: LearnFlowState, rand: Rng = Math.random): LearnFlowState {
  if (state.current?.kind !== 'study') {
    throw new Error('markLearnStudyKnown: current step is not a study card'); // L2032822
  }
  const id = state.current.itemId;
  return advance(
    {
      ...state,
      studied: state.studied.includes(id) ? state.studied : [...state.studied, id], // L2032784–L2032804
      removed: [...state.removed, id], // L2032805–L2032814
    },
    rand,
  );
}

/* ------------------------------------------------------------------ *
 * unmarkLearnStudyKnown — L2032830–L2032874
 * ------------------------------------------------------------------ */

/**
 * 「认识」后的 toast Undo。
 * 仅当 `current !== null && removed.includes(itemId)` 才生效：从 removed 移除并压入 relearn；
 * 否则**原样返回同一个 state 对象**（L2032871–L2032872）。没有 rand 参数（不调用 advance）。
 */
export function unmarkLearnStudyKnown(state: LearnFlowState, itemId: string): LearnFlowState {
  if (state.current !== null && state.removed.includes(itemId)) {
    return {
      ...state,
      removed: state.removed.filter((x) => x !== itemId), // L2032852–L2032870 区
      relearn: [...state.relearn, itemId], // L2032860 区
    };
  }
  return state; // L2032871–L2032872
}

/* ------------------------------------------------------------------ *
 * completeLearnTest — L2032876–L2032993
 * ------------------------------------------------------------------ */

/**
 * test 步判分后推进。
 *   correct === true → passed.push(id)
 *   correct === false→ n = (wrongCount[id] ?? 0) + 1；n >= 3 → removed.push(id)，否则 relearn.push(id)
 * 注意：答对时**不清零** wrongCount[id]；「是否一次通过」的判定在上报体里
 * （`isCorrect = (wrongCount[id] ?? 0) === 0`，L2027674–L2027684），不在本纯函数内。
 */
export function completeLearnTest(
  state: LearnFlowState,
  correct: boolean,
  rand: Rng = Math.random,
): LearnFlowState {
  if (state.current?.kind !== 'test') {
    throw new Error('completeLearnTest: current step is not a test'); // L2032987
  }
  const id = state.current.itemId;

  if (correct) {
    return advance({ ...state, passed: [...state.passed, id] }, rand); // L2032964–L2032981
  }

  const n = (state.wrongCount[id] ?? 0) + 1; // L2032910–L2032923
  const wrongCount = { ...state.wrongCount, [id]: n }; // L2032910–L2032923

  if (n >= LEARN_MAX_WRONG) {
    return advance({ ...state, wrongCount, removed: [...state.removed, id] }, rand); // L2032945–L2032963
  }
  return advance({ ...state, wrongCount, relearn: [...state.relearn, id] }, rand); // L2032926–L2032944
}

/* ------------------------------------------------------------------ *
 * 小工具（不属于原模块，供 UI 使用）
 * ------------------------------------------------------------------ */

/** 当前步是不是 test；是则返回该步（供 session.tsx 找题目） */
export function currentLearnStep(state: LearnFlowState): LearnStep | null {
  return state.current;
}
