/**
 * reviewQueue.ts — 复习（Review）侧的全部「客户端算法」
 *
 * 两块来源：
 *  A) 刷题模式（drill）错题队列 —— Metro 模块 **7883**，decompiled.js L1462405–L1462561（纯函数，逐行对译）
 *  B) 普通模式的本地重练轮 `retryRound` + 四道上报闸门 —— 原文写在 StudySessionScreenInner 的
 *     闭包回调里（不是独立纯函数），这里按 R4_logic/PSEUDOCODE_REVIEW.md §4/§5 抽成纯函数；
 *     函数名带 `review*` / `*Pure` 的是**抽取物**（原文无同名函数），行号一一对应，行为等价。
 *
 * ⚠ 两个互不相关的「3」：`DRILL_MAX_RETRIES = 3`（模块 7883，L1462554）与本地重练轮上限
 *   `REVIEW_MAX_RETRY_ROUNDS = 3`（study/session 的 `slot46`，L2024910）。不同队列、不同语义，别混用。
 */

import {
  DrillQueue,
  LearnOrderOption,
  Question,
  QuestionMeta,
  ReviewModeOption,
  ReviewSizeOption,
} from '../study/types';

/* ------------------------------------------------------------------ *
 * 常量 —— 模块 7883，L1462542–L1462554
 * ------------------------------------------------------------------ */

export const REVIEW_SIZE_OPTIONS: ReviewSizeOption[] = ['10', '15', '20']; // L1462542 区
export const REVIEW_MODE_OPTIONS: ReviewModeOption[] = ['normal', 'drill']; // L1462546 区
export const LEARN_ORDER_OPTIONS: LearnOrderOption[] = ['sequential', 'shuffle']; // L1462550 区
export const DEFAULT_REVIEW_SIZE: ReviewSizeOption = '10'; // L1462544
export const DEFAULT_REVIEW_MODE: ReviewModeOption = 'normal'; // L1462548
export const DEFAULT_LEARN_ORDER: LearnOrderOption = 'sequential'; // L1462552
/** ★ drill 单题最多重试 3 次（L1462554，r0 = 3 → _closure1_slot6） */
export const DRILL_MAX_RETRIES = 3;

/** 本地重练轮上限（study/session 常量 slot46 = 3，L2024910；注释 L2027790–L2027792） */
export const REVIEW_MAX_RETRY_ROUNDS = 3;

/** 选项合法性判定（原文就是 OPTIONS.includes(x)，L1462357 / L1462365 / L1462395） */
export const isReviewSizeOption = (v: unknown): v is ReviewSizeOption =>
  typeof v === 'string' && (REVIEW_SIZE_OPTIONS as string[]).includes(v);
export const isReviewModeOption = (v: unknown): v is ReviewModeOption =>
  typeof v === 'string' && (REVIEW_MODE_OPTIONS as string[]).includes(v);
export const isLearnOrderOption = (v: unknown): v is LearnOrderOption =>
  typeof v === 'string' && (LEARN_ORDER_OPTIONS as string[]).includes(v);

/* ================================================================== *
 * A) drill（刷题）队列 —— 纯函数，逐行对译（L1462414–L1462541）
 * ================================================================== */

/**
 * createDrillQueue — L1462414–L1462429
 * 形状 { carry: string[], retries: Map<questionId, number>, exhausted: boolean }
 */
export function createDrillQueue(): DrillQueue {
  return { carry: [], retries: new Map(), exhausted: false };
}

/**
 * isDrillRetry — L1462431–L1462437
 * 只看 retries 里有没有这个 id（= 这道题的本次出现是不是「重试」）。
 * 用途：重试题不计本地分数（L2026240–L2026253）、不上报（闸门③ L2026295）。
 */
export function isDrillRetry(queue: DrillQueue, questionId: string): boolean {
  return queue.retries.has(questionId);
}

/**
 * drillAnswerWrong — L1462440–L1462488
 *   n = retries.get(id) ?? 0
 *   n >= 3 → 原样返回**同一个对象**（不再入 carry，等于放弃）
 *   否则   → { ...q, retries: new Map(q.retries).set(id, n+1), carry: [...q.carry, id] }
 * 注意：carry 是无条件 push（同一 id 可能重复出现，原文没去重）。
 */
export function drillAnswerWrong(queue: DrillQueue, questionId: string): DrillQueue {
  const n = queue.retries.get(questionId) ?? 0; // L1462449–L1462468
  if (n >= DRILL_MAX_RETRIES) return queue; // L1462470 区
  return {
    ...queue,
    retries: new Map(queue.retries).set(questionId, n + 1),
    carry: [...queue.carry, questionId],
  };
}

/**
 * drillNextChunk — L1462489–L1462541
 * 组末继续刷题：拿服务端新拉的 `nextIds`（可能为 null / []）与上一片遗留的 carry 合并。
 *   nextIds 非空 → state{...q, carry:[]} + append=[...nextIds, ...carry]   （新题在前、错题穿插在后）
 *   nextIds 空   → state{...q, carry:[], exhausted:true} + append=[...carry]
 * exhausted 只在拉不到新片时置 true（有 nextIds 时不写，保留原值）。
 */
export function drillNextChunk(
  queue: DrillQueue,
  nextIds: string[] | null | undefined,
): { state: DrillQueue; append: string[] } {
  if (nextIds && nextIds.length) {
    return {
      state: { ...queue, carry: [] }, // L1462510 区
      append: [...nextIds, ...queue.carry],
    };
  }
  return {
    state: { ...queue, carry: [], exhausted: true }, // L1462494 区
    append: [...queue.carry],
  };
}

/* ================================================================== *
 * B) 普通模式：错题 → 组末决策 → 本地重练轮（抽取物）
 * ================================================================== */

/**
 * filterWrongList — L2027256–L2027284（slot122）
 * 原文：`list.filter(q => { const wordId = questionMeta?.[q.id]?.wordId;
 *                          return !wordId || !slot118.current.has(wordId); })`
 * ⚠ `slot118` 是一个 `useRef<Set>`，**填入点未在反编译中被读到**，语义标【推测：已计入/已出过的词集合】。
 *   这里把它显式化成 `seenWordIds` 参数，默认空集合（此时等价于「缺 wordId 的题原样保留」）。
 */
export function filterWrongList(
  list: Question[],
  questionMeta: Record<string, QuestionMeta> | undefined,
  seenWordIds: Set<string> = new Set(),
): Question[] {
  return list.filter((q) => {
    const wordId = questionMeta?.[q.id]?.wordId; // L2027271–L2027282
    return !wordId || !seenWordIds.has(wordId);
  });
}

export type ReviewRoundAction = 'complete' | 'prompt' | 'retry';

/** 组末决策结果（reviewRoundDecision） */
export interface ReviewRoundDecision {
  action: ReviewRoundAction;
  /** 可观测的判定原因，方便打日志 */
  reason: 'no-wrong' | 'ask-local-retry' | 'local-retry-round' | 'retry-rounds-exhausted';
  nextRetryRound: number;
}

/**
 * reviewRoundDecision — 抽取自 handleRoundEnd，L2027774–L2027827（slot129）
 *   wrongCount === 0        → 'complete'（trackSessionCompleted + setCompleted(true)，L2027778）
 *   retryRound === 0        → 'prompt'  （弹「有 N 道题答错了，是否重新练习？」，L2027785）
 *   0 < retryRound < 3      → 'retry'   （本地直接开新一轮，L2027795–L2027811）
 *   retryRound >= 3         → 'complete'（结算）
 * → 最多「初轮 + 3 个重练轮」= 4 次呈现；且 retryRound >= 1 的轮次**不上报**（见 shouldSyncProgress）
 */
export function reviewRoundDecision(input: {
  wrongCount: number;
  retryRound: number;
  maxRetryRounds?: number;
}): ReviewRoundDecision {
  const { wrongCount, retryRound, maxRetryRounds = REVIEW_MAX_RETRY_ROUNDS } = input;
  if (wrongCount === 0) {
    return { action: 'complete', reason: 'no-wrong', nextRetryRound: retryRound };
  }
  if (retryRound === 0) {
    return { action: 'prompt', reason: 'ask-local-retry', nextRetryRound: retryRound };
  }
  if (retryRound < maxRetryRounds) {
    return { action: 'retry', reason: 'local-retry-round', nextRetryRound: retryRound + 1 };
  }
  return { action: 'complete', reason: 'retry-rounds-exhausted', nextRetryRound: retryRound };
}

/**
 * localRetryState — 抽取自 confirmLocalRetry（L2027829–L2027863）与 handleRoundEnd 的自动重练分支
 * （L2027795–L2027811）。两条分支唯一差别是题集来源（确认路径用原始 wrongList，自动路径用过滤后的
 * wrongQs），其余副作用完全一样：
 *   questions = 该题集；index = 0；answered = false；retryRound += 1；wrongList = []
 */
export function localRetryState(input: { questions: Question[]; retryRound: number }): {
  questions: Question[];
  index: number;
  answered: boolean;
  retryRound: number;
  wrongList: Question[];
} {
  return {
    questions: input.questions,
    index: 0,
    answered: false,
    retryRound: input.retryRound + 1,
    wrongList: [],
  };
}

/** endStudy — 抽取自 L2027865–L2027877：关闭弹窗 + trackSessionCompleted + setCompleted(true) */
export function endStudy(): { localRetryPrompt: false; completed: true; tracked: 'session_completed' } {
  return { localRetryPrompt: false, completed: true, tracked: 'session_completed' };
}

/** 上报闸门的判定结果 */
export type SyncGateResult =
  | { sync: false; gate: 'no-current-question' | 'local-retry-round' | 'drill-retry' | 'missing-question-meta' }
  | { sync: true; payload: import('../study/types').ReviewAnswerBody };

/**
 * shouldSyncProgress — 抽取自 handleAnswer 的「四道闸门」，L2026288–L2026327。
 * 四道闸门**顺序执行、任一不满足即 return**（既不上报也不发 PostHog 埋点）：
 *   ① currentQuestion 存在                                L2026288–L2026290
 *   ② retryRound === 0（本地重练轮不上报）                 L2026291–L2026294
 *   ③ !isDrillRetry(drillQueue, qId)（drill 重试题不上报） L2026295–L2026296
 *   ④ questionMeta[qId] 存在（否则 warn）                  L2026298–L2026327
 * 通过时 payload 按 L2026395–L2026414：
 *   { sessionId, globalWordId, isCorrect, timeSpent, isNewWord, ...(senseKey ? {senseKey} : {}) }
 */
export function shouldSyncProgress(input: {
  currentQuestion: Question | null | undefined;
  retryRound: number;
  drillQueue: DrillQueue | null;
  questionMeta: Record<string, QuestionMeta> | undefined;
  sessionId: string | undefined;
  isCorrect: boolean;
  timeSpent: number;
}): SyncGateResult {
  const { currentQuestion, retryRound, drillQueue, questionMeta, sessionId, isCorrect, timeSpent } =
    input;

  if (!currentQuestion) return { sync: false, gate: 'no-current-question' }; // ①
  if (retryRound !== 0) return { sync: false, gate: 'local-retry-round' }; // ②
  const qId = currentQuestion.id;
  if (drillQueue && isDrillRetry(drillQueue, qId)) return { sync: false, gate: 'drill-retry' }; // ③
  const meta = questionMeta?.[qId];
  if (!meta) return { sync: false, gate: 'missing-question-meta' }; // ④

  return {
    sync: true,
    payload: {
      sessionId: sessionId ?? '', // 原 App 直接 `session.session.id`；缺失时由调用方保证不进来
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
export function countsTowardScore(drillQueue: DrillQueue | null, questionId: string): boolean {
  return !drillQueue || !isDrillRetry(drillQueue, questionId);
}
