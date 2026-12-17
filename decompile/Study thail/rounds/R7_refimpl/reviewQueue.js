'use strict';
/**
 * reviewQueue.js — 复习（Review）侧的纯函数部分 **参考实现**
 *
 * 两块来源：
 *  A) 刷题模式（drill）队列 —— decompiled.js module 7883，L1462405–L1462561（含常量）。
 *  B) 普通模式的「本地重练轮 retryRound」与上报闸门 —— 原文写在 StudySessionScreenInner
 *     的闭包回调里（不是独立纯函数），本文件按 R4_logic/PSEUDOCODE_REVIEW.md §4/§5 逐条
 *     抽成纯函数，函数名带 `*Pure`/`review*` 的都是**抽取物**（原文无同名函数），
 *     行号一一对应，行为等价。
 *
 * 纯函数约定：不修改入参；drill queue 的 retries 是 Map，原文同样用 `new Map(q.retries)` 拷贝。
 */

/* ------------------------------------------------------------------ *
 * 常量 — module 7883，L1462542–L1462554
 * ------------------------------------------------------------------ */

const DRILL_MAX_RETRIES = 3;                    // L1462554（r0 = 3 → _closure1_slot6）
const REVIEW_SIZE_OPTIONS = ['10', '15', '20']; // L1462542 区（_closure1_slot0）
const REVIEW_MODE_OPTIONS = ['normal', 'drill']; // L1462549 区（_closure1_slot2）
const LEARN_ORDER_OPTIONS = ['sequential', 'shuffle']; // L1462551 区（_closure1_slot4）
const DEFAULT_REVIEW_SIZE = '10';               // L1462543 区（_closure1_slot1）
const DEFAULT_REVIEW_MODE = 'normal';           // L1462550 区（_closure1_slot3）
const DEFAULT_LEARN_ORDER = 'sequential';       // L1462552 区（_closure1_slot5）

/** 三个「选项合法性」判定 —— 原文就是 `OPTIONS.includes(x)`（L1462357 / L1462365 / L1462395）。 */
const isReviewSizeOption = (v) => REVIEW_SIZE_OPTIONS.includes(v);
const isReviewModeOption = (v) => REVIEW_MODE_OPTIONS.includes(v);
const isLearnOrderOption = (v) => LEARN_ORDER_OPTIONS.includes(v);

/** 本地重练轮上限 —— 原文是 study/session 里的常量 slot46 = 3（L2024910 区，注释 L2027790–L2027792）。 */
const REVIEW_MAX_RETRY_ROUNDS = 3;

/* ================================================================== *
 * A) drill（刷题）队列 —— 纯函数，逐行对译
 * ================================================================== */

/**
 * createDrillQueue — L1462414–L1462429
 * 形状：{ carry: string[], retries: Map<questionId, number>, exhausted: boolean }
 *   carry     = 答错待重出的题 id（跨「片/chunk」携带）
 *   retries   = 每题已重试次数（同时也用来判断「这是重试题」）
 *   exhausted = 服务端已经没有下一片可拉了
 */
function createDrillQueue() {
  return { carry: [], retries: new Map(), exhausted: false };
}

/**
 * isDrillRetry — L1462431–L1462437
 * 只看 retries 里有没有这个 id（= 这道题的本次出现是不是「重试」）。
 * 用途：重试题不计本地分数（L2026240–L2026253）、不上报（闸门③ L2026295）。
 */
function isDrillRetry(queue, questionId) {
  return queue.retries.has(questionId);
}

/**
 * drillAnswerWrong — L1462440–L1462488
 *   n = retries.get(id) ?? 0
 *   n >= DRILL_MAX_RETRIES(3) → 原样返回**同一个对象**（不再入 carry，等于放弃）
 *   否则 → { ...q, retries: new Map(q.retries).set(id, n + 1), carry: [...q.carry, id] }
 * 注意：carry 是无条件 push（同一个 id 在 carry 里可能已存在，原文没去重）。
 */
function drillAnswerWrong(queue, questionId) {
  const n = queue.retries.get(questionId) ?? 0; // L1462449–L1462468
  if (n >= DRILL_MAX_RETRIES) return queue;     // L1462470 区（case 153 直接 return q）
  return {
    ...queue,
    retries: new Map(queue.retries).set(questionId, n + 1),
    carry: [...queue.carry, questionId],
  };
}

/**
 * drillNextChunk — L1462489–L1462541
 * 组末继续刷题：拿服务端新拉的 `nextIds`（可能为 null/[]）与上一片遗留的 carry 合并。
 *   nextIds 非空 → { state: {...q, carry: []},                    append: [...nextIds, ...carry] }
 *   nextIds 空   → { state: {...q, carry: [], exhausted: true},    append: [...carry] }
 * → **新题在前，错题穿插在后**；carry 无论哪条分支都清空；exhausted 只在拉不到新片时置 true
 *   （有 nextIds 时不写 exhausted，保留原值）。
 * 调用侧（continueDrill，L2028101–L2028204）把 append 再过一遍 filterWrongList 后
 * setQuestions(prev => [...prev, ...newQs]) 并 setIndex(i => i + 1)。
 */
function drillNextChunk(queue, nextIds) {
  if (nextIds && nextIds.length) {
    return {
      state: { ...queue, carry: [] }, // L1462510 区（case 88）
      append: [...nextIds, ...queue.carry],
    };
  }
  return {
    state: { ...queue, carry: [], exhausted: true }, // L1462494 区（case 20）
    append: [...queue.carry],
  };
}

/* ================================================================== *
 * B) 普通模式：错题 → 组末决策 → 本地重练轮
 * （原文为 StudySessionScreenInner 内联代码，此处抽取为纯函数）
 * ================================================================== */

/**
 * filterWrongList — L2027256–L2027284（slot122）
 * 原文：
 *   list.filter(q => { const wordId = questionMeta?.[q.id]?.wordId;
 *                      return !wordId || !slot118.current.has(wordId); })
 * ⚠ ASSUMPTION：`slot118` 是一个 `useRef<Set>`，填入点未在反编译中被读到
 *   （LEARN_REVIEW_LOGIC.md §6.5 明确标为【推测】：语义 ≈「已计入/已出过的词集合」）。
 *   本实现把它显式化成 `seenWordIds: Set<string>` 参数，默认空集合（此时等价于只保留有
 *   wordId 的题）。`!wordId` 时为 true —— 即**缺 wordId 的题原样保留**。
 */
function filterWrongList(list, questionMeta, seenWordIds = new Set()) {
  return list.filter((q) => {
    const wordId = questionMeta?.[q.id]?.wordId; // L2027271–L2027282
    return !wordId || !seenWordIds.has(wordId);
  });
}

/**
 * reviewRoundDecision — 抽取自 handleRoundEnd，L2027774–L2027827（slot129）
 * 组末决策（普通模式；drill 走 continueDrill 不走这里）：
 *   wrongQs.length === 0          → 'complete'（trackSessionCompleted + setCompleted(true)，L2027778）
 *   retryRound === 0              → 'prompt'  （setLocalRetryPrompt(true)，弹「有 N 道题答错了…」，L2027785）
 *   0 < retryRound < 3            → 'retry'   （本地直接开新一轮：questions=wrongQs、index=0、
 *                                              retryRound+1、wrongList=[]，L2027790–L2027811）
 *   retryRound >= 3               → 'complete'（case 52：结算，L2027785 区）
 * 所以最多「初轮 + 3 个重练轮」= 4 次呈现；且 retryRound >= 1 的轮次**不上报**（见 shouldSyncProgress）。
 */
function reviewRoundDecision({ wrongCount, retryRound, maxRetryRounds = REVIEW_MAX_RETRY_ROUNDS }) {
  if (wrongCount === 0) return { action: 'complete', reason: 'no-wrong', nextRetryRound: retryRound };
  if (retryRound === 0) return { action: 'prompt', reason: 'ask-local-retry', nextRetryRound: retryRound };
  if (retryRound < maxRetryRounds) {
    return { action: 'retry', reason: 'local-retry-round', nextRetryRound: retryRound + 1 };
  }
  return { action: 'complete', reason: 'retry-rounds-exhausted', nextRetryRound: retryRound };
}

/**
 * localRetryState — 抽取自 confirmLocalRetry（L2027829–L2027863）与
 * handleRoundEnd 的自动重练分支（L2027795–L2027811）。
 * 两条分支的唯一差别：**传入的题集来源不同**（确认路径用原始 wrongList，
 * 自动路径用已过滤的 wrongQs），其余副作用完全一样：
 *   questions = 该题集；index = 0；answered = false；retryRound += 1；wrongList = []
 * （原文还写 answeredRef.current = false，属 UI 状态镜像，本纯函数以 answered:false 表达。）
 */
function localRetryState({ questions, retryRound }) {
  return {
    questions,
    index: 0,
    answered: false,
    retryRound: retryRound + 1,
    wrongList: [],
  };
  // 原文对应：setQuestions(x) / setIndex(0) / answeredRef.current=false / setAnswered(false) /
  //           setRetryRound(r => r + 1) / setWrongList([])  L2027795–L2027811 / L2027832–L2027852
}

/**
 * endStudy — 抽取自 L2027865–L2027877：关闭弹窗 + trackSessionCompleted + setCompleted(true)。
 */
function endStudy() {
  return { localRetryPrompt: false, completed: true, tracked: 'session_completed' };
}

/**
 * shouldSyncProgress — 抽取自 handleAnswer 的「四道闸门」，L2026288–L2026327。
 * 四道闸门**顺序执行、任一不满足即 return**（既不上报也不发 PostHog 埋点）：
 *   ① currentQuestion 存在                                   L2026288–L2026290
 *   ② retryRound === 0（本地重练轮不上报）                    L2026291–L2026294
 *   ③ !isDrillRetry(drillQueue, qId)（drill 重试题不上报）    L2026295–L2026296
 *   ④ session.questionMeta[qId] 存在（否则 warn）             L2026298–L2026327
 * 通过时返回 {sync:true, payload}；payload 完全按 L2026395–L2026414 的字段：
 *   { sessionId, globalWordId, isCorrect, timeSpent, isNewWord, ...(senseKey ? {senseKey} : {}) }
 */
function shouldSyncProgress({ currentQuestion, retryRound, drillQueue, questionMeta, sessionId, isCorrect, timeSpent }) {
  if (!currentQuestion) return { sync: false, gate: 'no-current-question' };                    // ①
  if (retryRound !== 0) return { sync: false, gate: 'local-retry-round' };                      // ②
  const qId = currentQuestion.id;
  if (drillQueue && isDrillRetry(drillQueue, qId)) return { sync: false, gate: 'drill-retry' }; // ③
  const meta = questionMeta?.[qId];
  if (!meta) return { sync: false, gate: 'missing-question-meta' };                             // ④
  return {
    sync: true,
    payload: {
      sessionId,
      globalWordId: meta.wordId,
      isCorrect,
      timeSpent,
      isNewWord: meta.isNewWord,
      ...(meta.senseKey ? { senseKey: meta.senseKey } : {}),
    },
  };
}

/**
 * countsTowardScore — 抽取自 L2026240–L2026253。
 * 本地计分：`if (!drill || !isRetryOfThisQ) { answered += 1; if (isCorrect) correct += 1; }`
 * → drill 重试题不进本地分数；普通模式每题都计。
 */
function countsTowardScore(drillQueue, questionId) {
  return !drillQueue || !isDrillRetry(drillQueue, questionId);
}

module.exports = {
  DRILL_MAX_RETRIES,
  REVIEW_SIZE_OPTIONS,
  REVIEW_MODE_OPTIONS,
  LEARN_ORDER_OPTIONS,
  DEFAULT_REVIEW_SIZE,
  DEFAULT_REVIEW_MODE,
  DEFAULT_LEARN_ORDER,
  isReviewSizeOption,
  isReviewModeOption,
  isLearnOrderOption,
  REVIEW_MAX_RETRY_ROUNDS,
  // A) drill
  createDrillQueue,
  isDrillRetry,
  drillAnswerWrong,
  drillNextChunk,
  // B) 普通模式（抽取物）
  filterWrongList,
  reviewRoundDecision,
  localRetryState,
  endStudy,
  shouldSyncProgress,
  countsTowardScore,
};
