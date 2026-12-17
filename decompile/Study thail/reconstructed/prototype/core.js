/* ============================================================================
 * core.js — StudyThai.ai 学习/复习重建原型 · 纯逻辑层（零依赖，浏览器 + Node 通用）
 *
 * 本文件是 decomp/R7_refimpl/{grading.js, learnFlow.js, reviewQueue.js} 三份
 * 参考实现的浏览器版拷贝（逻辑/常量/判定顺序逐一照抄，去掉 module.exports，
 * 挂到 globalThis.STCore）。它们在 Node 下同样可 require（见文件末尾）。
 *
 * 来源锚点（decompiled.js 1-based 行号）写在每个函数上方。
 * ========================================================================== */
(function (global) {
  'use strict';

  /* ==========================================================================
   * A. 判分纯函数 —— R7_refimpl/grading.js（mod 8731 / mod 8732）
   * ======================================================================== */

  /** normalizeThaiText — L1939160–L1939185（mod 8732） */
  function normalizeThaiText(s) {
    return String(s)
      .normalize('NFC')
      .replace(/\u0E4D\u0E32/g, '\u0E33') // ◌ํ + า → SARA AM（ำ）
      .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '') // 去零宽
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** arraysMatchExact — L1939030–L1939063（mod 8731） */
  function arraysMatchExact(a, b) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => v === b[i]);
  }

  /**
   * checkSelectionAnswer — L1939065–L1939102
   * ★ 选择题一律信服务端 option.isCorrect，不在端上比文本。
   */
  function checkSelectionAnswer(selectedId, options) {
    const selected = options.find((o) => o.id === selectedId);
    const correctOption = options.find((o) => o.isCorrect);
    const isCorrect = selected && selected.isCorrect != null ? selected.isCorrect : false;
    return { isCorrect, correctOption };
  }

  /** checkWriteAnswer — L1939105–L1939117 */
  function checkWriteAnswer(input, expected) {
    return normalizeThaiText(input) === normalizeThaiText(expected);
  }

  /** checkSyllableOrder — L1939119–L1939126（= arraysMatchExact，比较 chip 文本数组） */
  function checkSyllableOrder(selected, expected) {
    return arraysMatchExact(selected, expected);
  }

  /** checkWordBoundary — L1939128–L1939135（= arraysMatchExact） */
  function checkWordBoundary(userSplits, correctSplit) {
    return arraysMatchExact(userSplits, correctSplit);
  }

  /**
   * checkNumberAnswer — mod 8743 NumberInputQuestion.handleSubmit（L1950212）
   * 原文：`r2 = (typed === question.expected)` —— 数字输入严格相等，无容差。
   * 这里把两侧都转字符串并 trim（输入框给的是文本，expected 可能是数字）。
   */
  function checkNumberAnswer(typed, expected) {
    if (typed == null) return false;
    const a = String(typed).trim();
    const b = String(expected == null ? '' : expected).trim();
    if (b === '') return false;
    return a === b;
  }

  /**
   * scoreWritingStrokes — mod 8752–8754 的【原型占位版】
   * 真实 App：笔迹重采样 + DTW + 角度/曲率剖面 + 覆盖率（scoreStroke L1958948–1959977）
   *         → isWritingCharacterComplete / scoreStroke 超阈值判对。
   * 原型：只看「有没有笔画 + 采样点数够不够」，返回同样的 {isCorrect, score, ...} 形状。
   */
  const WRITING_PLACEHOLDER = { minStrokes: 1, minPoints: 8, fullPoints: 24 };

  function scoreWritingStrokes(strokes, letter) {
    const list = Array.isArray(strokes) ? strokes : [];
    const strokeCount = list.length;
    let pointCount = 0;
    list.forEach(function (s) {
      const pts = s && s.points ? s.points : [];
      pointCount += pts.length;
    });
    const score = Math.min(
      1,
      Math.min(1, strokeCount / WRITING_PLACEHOLDER.minStrokes) * 0.4 +
        Math.min(1, pointCount / WRITING_PLACEHOLDER.fullPoints) * 0.6
    );
    return {
      isCorrect: strokeCount >= WRITING_PLACEHOLDER.minStrokes && pointCount >= WRITING_PLACEHOLDER.minPoints,
      score: Math.round(score * 100) / 100,
      strokeCount: strokeCount,
      pointCount: pointCount,
      letter: letter || '',
      placeholder: true,
    };
  }

  /* -------------------------------------------------------------------------
   * 口语 / 声调辅助
   * ----------------------------------------------------------------------- */

  /**
   * normalizeForSpeech — L1938156（mod 8730，原文未逐行读到）
   * isSpeechTextMatch = checkWriteAnswer(normalizeForSpeech(a), normalizeForSpeech(b))
   * 【重建假设】去掉空白与常见标点后再走 normalizeThaiText。
   */
  function normalizeForSpeech(s) {
    return normalizeThaiText(
      String(s).replace(/[\s\u00A0]+/g, '').replace(/[.,!?;:'"“”‘’()\-–—…]/g, '')
    );
  }

  /** isSpeechTextMatch — L1938914（mod 8730） */
  function isSpeechTextMatch(spoken, expected) {
    return checkWriteAnswer(normalizeForSpeech(spoken), normalizeForSpeech(expected));
  }

  /**
   * expectedToneV3 — mod 8733（L1939190–L1939330），R6_types §3.3
   * {mark, liveDead, initialClass, vowelLength}
   *   initialClass: 'A'=高辅音类 / 'B'=中辅音类 / 'C'=低辅音类
   *   liveDead:     'live'|'dead'      vowelLength: 'short'|'long'
   * 带调号 → 查表；无调号 → live: B:'mid', A:'rising', C:'mid'；
   *           dead: C + short→'high'、long→'falling'，其它 → 'low'；不可判 → null
   */
  function expectedToneV3(d) {
    const mark = d.mark || 'none';
    const cls = d.initialClass;
    if (mark !== 'none') {
      if (cls === 'B') return { 'mai-ek': 'low', 'mai-tho': 'falling', 'mai-tri': 'high', 'mai-chattawa': 'rising' }[mark] || null;
      if (cls === 'A') return { 'mai-ek': 'low', 'mai-tho': 'falling' }[mark] || null;
      if (cls === 'C') return { 'mai-ek': 'falling', 'mai-tho': 'high' }[mark] || null;
      return null;
    }
    if (d.liveDead === 'live') {
      if (cls === 'B') return 'mid';
      if (cls === 'A') return 'rising';
      if (cls === 'C') return 'mid';
      return null;
    }
    // dead
    if (cls === 'C') return d.vowelLength === 'short' ? 'high' : d.vowelLength === 'long' ? 'falling' : null;
    return 'low';
  }

  const TONE_LABELS = {
    mid: '中调',
    low: '低调',
    falling: '降调',
    high: '高调',
    rising: '升调',
  };

  const TONE_MARK_LABELS = {
    none: '无调号',
    'mai-ek': 'ไม้เอก (่)',
    'mai-tho': 'ไม้โท (้)',
    'mai-tri': 'ไม้ตรี (๊)',
    'mai-chattawa': 'ไม้จัตวา (๋)',
  };

  const CONSONANT_CLASS_LABELS = {
    A: '高辅音类 (A)',
    B: '中辅音类 (B)',
    C: '低辅音类 (C)',
  };

  /** mod 8729 L1938086–1938090：这 4 类题只有一次作答机会 */
  const SINGLE_ATTEMPT_TYPES = ['matching', 'speech_repeat', 'tone_decision', 'writing_check'];

  /* ==========================================================================
   * B. Learn 状态机 —— R7_refimpl/learnFlow.js（mod 8857，L2032270–L2033000）
   * ======================================================================== */

  const LEARN_STUDY_BEFORE_TEST = { min: 2, max: 3 }; // L2032996
  const LEARN_TEST_BLOCK = { min: 1, max: 2 }; // L2032998
  const LEARN_MAX_WRONG = 3; // L2032995

  /** randomInt({min,max}) — L2032320–L2032334，闭区间，恰好消耗 1 次 rand() */
  function randomInt(range, rand) {
    rand = rand || Math.random;
    return range.min + Math.floor(rand() * (range.max - range.min + 1));
  }

  /** sample(arr, k) — L2032335–L2032375，每次抽取消耗 1 次 rand() */
  function sample(arr, k, rand) {
    rand = rand || Math.random;
    const pool = [...arr];
    const out = [];
    while (out.length < k && pool.length > 0) {
      out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    }
    return out;
  }

  /** withTestBlock — L2032377–L2032425 */
  function withTestBlock(state, rand) {
    rand = rand || Math.random;
    const block = sample(state.awaitingTest, randomInt(LEARN_TEST_BLOCK, rand), rand);
    return Object.assign({}, state, {
      current: { kind: 'test', itemId: block[0] },
      testQueue: block.slice(1),
      awaitingTest: state.awaitingTest.filter((x) => block.indexOf(x) === -1),
      studiedSinceTest: 0,
      studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand),
    });
  }

  /**
   * advance — L2032426–L2032537。判定顺序本身就是语义：
   *   1) testQueue 非空 → 继续出块内剩余测验题
   *   2) studiedSinceTest >= studyGap 且 awaitingTest 非空 → withTestBlock
   *   3) relearn 非空 → 重学卡
   *   4) nextNewIndex < items.length → 下一张新卡
   *   5) awaitingTest 非空 → 把池考完
   *   6) 否则 current = null（flow 结束）
   */
  function advance(state, rand) {
    rand = rand || Math.random;
    if (state.testQueue.length > 0) {
      return Object.assign({}, state, {
        current: { kind: 'test', itemId: state.testQueue[0] },
        testQueue: state.testQueue.slice(1),
      });
    }
    if (state.studiedSinceTest >= state.studyGap) {
      if (state.awaitingTest.length > 0) return withTestBlock(state, rand);
    }
    if (state.relearn.length > 0) {
      return Object.assign({}, state, {
        current: { kind: 'study', itemId: state.relearn[0] },
        relearn: state.relearn.slice(1),
      });
    }
    if (state.nextNewIndex < state.items.length) {
      return Object.assign({}, state, {
        current: { kind: 'study', itemId: state.items[state.nextNewIndex] },
        nextNewIndex: state.nextNewIndex + 1,
      });
    }
    if (state.awaitingTest.length > 0) return withTestBlock(state, rand);
    return Object.assign({}, state, { current: null });
  }

  /** createLearnFlow — L2032580–L2032626（建 flow 并立刻 advance 归一化） */
  function createLearnFlow(items, rand) {
    rand = rand || Math.random;
    const state = {
      items: items,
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
      studyGap: randomInt(LEARN_STUDY_BEFORE_TEST, rand),
    };
    return advance(state, rand);
  }

  /** learnFlowIntroducedCount — L2032628–L2032660（进度展示用） */
  function learnFlowIntroducedCount(state) {
    const extra =
      state.current && state.current.kind === 'study' && state.studied.indexOf(state.current.itemId) === -1 ? 1 : 0;
    return state.studied.length + extra;
  }

  /** completeLearnStudy — L2032662–L2032746（学卡「下一个 / 看答案后继续」） */
  function completeLearnStudy(state, rand) {
    rand = rand || Math.random;
    if (!state.current || state.current.kind !== 'study') {
      throw new Error('completeLearnStudy: current step is not a study card');
    }
    const id = state.current.itemId;
    return advance(
      Object.assign({}, state, {
        studied: state.studied.indexOf(id) !== -1 ? state.studied : state.studied.concat([id]),
        awaitingTest: state.awaitingTest.concat([id]), // 原文确实没有去重
        studiedSinceTest: state.studiedSinceTest + 1,
      }),
      rand
    );
  }

  /** markLearnStudyKnown — L2032748–L2032829（「认识」→ 不进测验、不推进 studiedSinceTest） */
  function markLearnStudyKnown(state, rand) {
    rand = rand || Math.random;
    if (!state.current || state.current.kind !== 'study') {
      throw new Error('markLearnStudyKnown: current step is not a study card');
    }
    const id = state.current.itemId;
    return advance(
      Object.assign({}, state, {
        studied: state.studied.indexOf(id) !== -1 ? state.studied : state.studied.concat([id]),
        removed: state.removed.concat([id]),
      }),
      rand
    );
  }

  /** unmarkLearnStudyKnown — L2032830–L2032874（「认识」toast 的 Undo） */
  function unmarkLearnStudyKnown(state, itemId) {
    if (state.current !== null && state.removed.indexOf(itemId) !== -1) {
      return Object.assign({}, state, {
        removed: state.removed.filter((x) => x !== itemId),
        relearn: state.relearn.concat([itemId]),
      });
    }
    return state;
  }

  /**
   * completeLearnTest — L2032876–L2032993
   * 对 → passed；错 → wrongCount+1，<3 → relearn，>=3 → removed
   */
  function completeLearnTest(state, correct, rand) {
    rand = rand || Math.random;
    if (!state.current || state.current.kind !== 'test') {
      throw new Error('completeLearnTest: current step is not a test');
    }
    const id = state.current.itemId;
    if (correct) {
      return advance(Object.assign({}, state, { passed: state.passed.concat([id]) }), rand);
    }
    const n = (state.wrongCount[id] || 0) + 1;
    const wrongCount = Object.assign({}, state.wrongCount);
    wrongCount[id] = n;
    if (n >= LEARN_MAX_WRONG) {
      return advance(Object.assign({}, state, { wrongCount: wrongCount, removed: state.removed.concat([id]) }), rand);
    }
    return advance(Object.assign({}, state, { wrongCount: wrongCount, relearn: state.relearn.concat([id]) }), rand);
  }

  /** learnCardKey — L2023728：wordId 或 wordId + ':' + senseKey */
  function learnCardKey(meta) {
    if (!meta) return '';
    return meta.senseKey ? meta.wordId + ':' + meta.senseKey : meta.wordId;
  }

  /* ==========================================================================
   * C. Review 队列 —— R7_refimpl/reviewQueue.js（mod 7883 + StudySessionScreenInner）
   * ======================================================================== */

  const DRILL_MAX_RETRIES = 3; // L1462554
  const REVIEW_SIZE_OPTIONS = ['10', '15', '20']; // L1462542
  const REVIEW_MODE_OPTIONS = ['normal', 'drill']; // L1462549
  const LEARN_ORDER_OPTIONS = ['sequential', 'shuffle']; // L1462551
  const DEFAULT_REVIEW_SIZE = '10';
  const DEFAULT_REVIEW_MODE = 'normal';
  const DEFAULT_LEARN_ORDER = 'sequential';
  const REVIEW_MAX_RETRY_ROUNDS = 3; // slot46 = 3（L2024910）

  const isReviewSizeOption = (v) => REVIEW_SIZE_OPTIONS.indexOf(v) !== -1;
  const isReviewModeOption = (v) => REVIEW_MODE_OPTIONS.indexOf(v) !== -1;
  const isLearnOrderOption = (v) => LEARN_ORDER_OPTIONS.indexOf(v) !== -1;

  /** createDrillQueue — L1462414–L1462429 */
  function createDrillQueue() {
    return { carry: [], retries: new Map(), exhausted: false };
  }

  /** isDrillRetry — L1462431–L1462437 */
  function isDrillRetry(queue, questionId) {
    return queue.retries.has(questionId);
  }

  /** drillAnswerWrong — L1462440–L1462488（n >= 3 时原样返回同一个对象） */
  function drillAnswerWrong(queue, questionId) {
    const n = queue.retries.get(questionId) || 0;
    if (n >= DRILL_MAX_RETRIES) return queue;
    return Object.assign({}, queue, {
      retries: new Map(queue.retries).set(questionId, n + 1),
      carry: queue.carry.concat([questionId]),
    });
  }

  /** drillNextChunk — L1462489–L1462541（新题在前，错题穿插在后） */
  function drillNextChunk(queue, nextIds) {
    if (nextIds && nextIds.length) {
      return {
        state: Object.assign({}, queue, { carry: [] }),
        append: nextIds.concat(queue.carry),
      };
    }
    return {
      state: Object.assign({}, queue, { carry: [], exhausted: true }),
      append: queue.carry.slice(),
    };
  }

  /** filterWrongList — L2027256–L2027284（缺 wordId 的题原样保留） */
  function filterWrongList(list, questionMeta, seenWordIds) {
    seenWordIds = seenWordIds || new Set();
    return list.filter(function (q) {
      const meta = questionMeta && questionMeta[q.id];
      const wordId = meta && meta.wordId;
      return !wordId || !seenWordIds.has(wordId);
    });
  }

  /** reviewRoundDecision — L2027774–L2027827（组末决策，普通模式） */
  function reviewRoundDecision(opts) {
    const wrongCount = opts.wrongCount;
    const retryRound = opts.retryRound;
    const maxRetryRounds = opts.maxRetryRounds == null ? REVIEW_MAX_RETRY_ROUNDS : opts.maxRetryRounds;
    if (wrongCount === 0) return { action: 'complete', reason: 'no-wrong', nextRetryRound: retryRound };
    if (retryRound === 0) return { action: 'prompt', reason: 'ask-local-retry', nextRetryRound: retryRound };
    if (retryRound < maxRetryRounds) return { action: 'retry', reason: 'local-retry-round', nextRetryRound: retryRound + 1 };
    return { action: 'complete', reason: 'retry-rounds-exhausted', nextRetryRound: retryRound };
  }

  /** localRetryState — L2027829–L2027863 */
  function localRetryState(opts) {
    return {
      questions: opts.questions,
      index: 0,
      answered: false,
      retryRound: opts.retryRound + 1,
      wrongList: [],
    };
  }

  /** endStudy — L2027865–L2027877 */
  function endStudy() {
    return { localRetryPrompt: false, completed: true, tracked: 'session_completed' };
  }

  /**
   * shouldSyncProgress — 四道闸门（L2026288–L2026327），顺序执行，任一不满足即不上报：
   *   ① currentQuestion 存在
   *   ② retryRound === 0（本地重练轮不上报）
   *   ③ !isDrillRetry(drillQueue, qId)（drill 重试题不上报）
   *   ④ session.questionMeta[qId] 存在
   * 通过 → payload = {sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}
   */
  function shouldSyncProgress(o) {
    if (!o.currentQuestion) return { sync: false, gate: 'no-current-question' };
    if (o.retryRound !== 0) return { sync: false, gate: 'local-retry-round' };
    const qId = o.currentQuestion.id;
    if (o.drillQueue && isDrillRetry(o.drillQueue, qId)) return { sync: false, gate: 'drill-retry' };
    const meta = o.questionMeta && o.questionMeta[qId];
    if (!meta) return { sync: false, gate: 'missing-question-meta' };
    const payload = {
      sessionId: o.sessionId,
      globalWordId: meta.wordId,
      isCorrect: o.isCorrect,
      timeSpent: o.timeSpent,
      isNewWord: meta.isNewWord,
    };
    if (meta.senseKey) payload.senseKey = meta.senseKey;
    return { sync: true, payload: payload };
  }

  /** countsTowardScore — L2026240–L2026253（drill 重试题不进本地分数） */
  function countsTowardScore(drillQueue, questionId) {
    return !drillQueue || !isDrillRetry(drillQueue, questionId);
  }

  /** restartSession → 每次「重练错题」换一个 retryNonce（remount key 的一部分，L2031437） */
  function retryNonceNow() {
    return String(Date.now());
  }

  /** 确定性 rng（仅供 Node 冒烟测试；浏览器里用 Math.random） */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const STCore = {
    // grading
    normalizeThaiText: normalizeThaiText,
    arraysMatchExact: arraysMatchExact,
    checkSelectionAnswer: checkSelectionAnswer,
    checkWriteAnswer: checkWriteAnswer,
    checkSyllableOrder: checkSyllableOrder,
    checkWordBoundary: checkWordBoundary,
    checkNumberAnswer: checkNumberAnswer,
    scoreWritingStrokes: scoreWritingStrokes,
    WRITING_PLACEHOLDER: WRITING_PLACEHOLDER,
    normalizeForSpeech: normalizeForSpeech,
    isSpeechTextMatch: isSpeechTextMatch,
    expectedToneV3: expectedToneV3,
    TONE_LABELS: TONE_LABELS,
    TONE_MARK_LABELS: TONE_MARK_LABELS,
    CONSONANT_CLASS_LABELS: CONSONANT_CLASS_LABELS,
    SINGLE_ATTEMPT_TYPES: SINGLE_ATTEMPT_TYPES,
    // learn
    LEARN_STUDY_BEFORE_TEST: LEARN_STUDY_BEFORE_TEST,
    LEARN_TEST_BLOCK: LEARN_TEST_BLOCK,
    LEARN_MAX_WRONG: LEARN_MAX_WRONG,
    randomInt: randomInt,
    sample: sample,
    withTestBlock: withTestBlock,
    advance: advance,
    createLearnFlow: createLearnFlow,
    learnFlowIntroducedCount: learnFlowIntroducedCount,
    completeLearnStudy: completeLearnStudy,
    markLearnStudyKnown: markLearnStudyKnown,
    unmarkLearnStudyKnown: unmarkLearnStudyKnown,
    completeLearnTest: completeLearnTest,
    learnCardKey: learnCardKey,
    // review
    DRILL_MAX_RETRIES: DRILL_MAX_RETRIES,
    REVIEW_SIZE_OPTIONS: REVIEW_SIZE_OPTIONS,
    REVIEW_MODE_OPTIONS: REVIEW_MODE_OPTIONS,
    LEARN_ORDER_OPTIONS: LEARN_ORDER_OPTIONS,
    DEFAULT_REVIEW_SIZE: DEFAULT_REVIEW_SIZE,
    DEFAULT_REVIEW_MODE: DEFAULT_REVIEW_MODE,
    DEFAULT_LEARN_ORDER: DEFAULT_LEARN_ORDER,
    REVIEW_MAX_RETRY_ROUNDS: REVIEW_MAX_RETRY_ROUNDS,
    isReviewSizeOption: isReviewSizeOption,
    isReviewModeOption: isReviewModeOption,
    isLearnOrderOption: isLearnOrderOption,
    createDrillQueue: createDrillQueue,
    isDrillRetry: isDrillRetry,
    drillAnswerWrong: drillAnswerWrong,
    drillNextChunk: drillNextChunk,
    filterWrongList: filterWrongList,
    reviewRoundDecision: reviewRoundDecision,
    localRetryState: localRetryState,
    endStudy: endStudy,
    shouldSyncProgress: shouldSyncProgress,
    countsTowardScore: countsTowardScore,
    retryNonceNow: retryNonceNow,
    mulberry32: mulberry32,
  };

  global.STCore = STCore;
  if (typeof module !== 'undefined' && module.exports) module.exports = STCore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
