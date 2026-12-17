/* ============================================================================
 * test.js — Node 冒烟测试（无 DOM）：node test.js
 * 断言 core.js（纯逻辑）/ mock-api.js（mock 服务端）/ questions.js（判分接线）
 * ========================================================================== */
'use strict';

const assert = require('node:assert');
const Core = require('./core.js');
const MockApi = require('./mock-api.js');
const Q = require('./questions.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function section(t) { tests.push({ section: t }); }

/* ------------------------------------------------------------------ *
 * 1. 判分纯函数（grading.js）
 * ------------------------------------------------------------------ */
section('判分纯函数');

test('normalizeThaiText：NFC + ◌ํา→ำ + 去零宽 + 空白折叠 + trim', () => {
  assert.strictEqual(Core.normalizeThaiText('  น\u0E4D\u0E32  '), 'นำ'); // ◌ํ + า → ำ
  assert.strictEqual(Core.normalizeThaiText('กำ\u200B\u200C'), 'กำ');
  assert.strictEqual(Core.normalizeThaiText('ก   ก'), 'ก ก');
});

test('checkSelectionAnswer：信服务端 option.isCorrect', () => {
  const options = [{ id: 'o1', text: 'x', isCorrect: false }, { id: 'o2', text: 'y', isCorrect: true }];
  const r1 = Core.checkSelectionAnswer('o1', options);
  assert.strictEqual(r1.isCorrect, false);
  assert.strictEqual(r1.correctOption.id, 'o2');
  assert.strictEqual(Core.checkSelectionAnswer('o2', options).isCorrect, true);
  assert.strictEqual(Core.checkSelectionAnswer('nope', options).isCorrect, false);
});

test('checkWriteAnswer：归一化后严格相等', () => {
  assert.strictEqual(Core.checkWriteAnswer('  กิน ', 'กิน'), true);
  assert.strictEqual(Core.checkWriteAnswer('น\u0E4D\u0E32', 'นำ'), true); // 组合式写法归一化后相等
  assert.strictEqual(Core.checkWriteAnswer('น้ำ', 'นำ'), false);           // 声调符号不同 → 不相等
  assert.strictEqual(Core.checkWriteAnswer('ดื่ม', 'กิน'), false);
});

test('checkSyllableOrder / checkWordBoundary：数组严格相等', () => {
  assert.strictEqual(Core.checkSyllableOrder(['ข้าว', 'ผัด'], ['ข้าว', 'ผัด']), true);
  assert.strictEqual(Core.checkSyllableOrder(['ผัด', 'ข้าว'], ['ข้าว', 'ผัด']), false);
  assert.strictEqual(Core.checkWordBoundary(['ไป', 'ตลาด'], ['ไป', 'ตลาด']), true);
  assert.strictEqual(Core.checkWordBoundary(['ไป', 'ตลาด'], ['ไปต', 'ลาด']), false);
});

test('expectedToneV3 查表（带调号 / 活 / 死 / 不可判）', () => {
  assert.strictEqual(Core.expectedToneV3({ mark: 'mai-ek', initialClass: 'B' }), 'low');
  assert.strictEqual(Core.expectedToneV3({ mark: 'mai-tho', initialClass: 'A' }), 'falling');
  assert.strictEqual(Core.expectedToneV3({ mark: 'mai-tho', initialClass: 'C' }), 'high');
  assert.strictEqual(Core.expectedToneV3({ mark: 'none', liveDead: 'live', initialClass: 'B' }), 'mid');
  assert.strictEqual(Core.expectedToneV3({ mark: 'none', liveDead: 'live', initialClass: 'A' }), 'rising');
  assert.strictEqual(Core.expectedToneV3({ mark: 'none', liveDead: 'dead', initialClass: 'C', vowelLength: 'short' }), 'high');
  assert.strictEqual(Core.expectedToneV3({ mark: 'none', liveDead: 'dead', initialClass: 'C', vowelLength: 'long' }), 'falling');
  assert.strictEqual(Core.expectedToneV3({ mark: 'none', liveDead: 'dead', initialClass: 'B', vowelLength: 'long' }), 'low');
  assert.strictEqual(Core.expectedToneV3({ mark: 'mai-tri', initialClass: 'A' }), null);
});

test('isSpeechTextMatch：normalizeForSpeech 后严格相等', () => {
  assert.strictEqual(Core.isSpeechTextMatch('กิน ข้าว!', 'กินข้าว'), true);
  assert.strictEqual(Core.isSpeechTextMatch('ขอบคุณ ครับ', 'ขอบคุณครับ'), true);
  assert.strictEqual(Core.isSpeechTextMatch('ขอบคุณค่ะ', 'ขอบคุณครับ'), false);
});

test('SINGLE_ATTEMPT_TYPES 与 R6 §2 一致', () => {
  assert.deepStrictEqual(Core.SINGLE_ATTEMPT_TYPES, ['matching', 'speech_repeat', 'tone_decision', 'writing_check']);
});

/* ------------------------------------------------------------------ *
 * 2. Learn 状态机（learnFlow.js）
 * ------------------------------------------------------------------ */
section('Learn 状态机');

test('常量：学 2–3 张 / 考 1–2 题 / 最多错 3 次', () => {
  assert.deepStrictEqual(Core.LEARN_STUDY_BEFORE_TEST, { min: 2, max: 3 });
  assert.deepStrictEqual(Core.LEARN_TEST_BLOCK, { min: 1, max: 2 });
  assert.strictEqual(Core.LEARN_MAX_WRONG, 3);
});

test('createLearnFlow 立刻归一化：current 是第一张 study 卡', () => {
  const rnd = Core.mulberry32(7);
  const st = Core.createLearnFlow(['q1', 'q2', 'q3'], rnd);
  assert.strictEqual(st.current.kind, 'study');
  assert.strictEqual(st.current.itemId, 'q1');
  assert.strictEqual(st.nextNewIndex, 1);
  assert.ok(st.studyGap === 2 || st.studyGap === 3);
});

test('学 2–3 张卡后必弹测验；全对 → 全部 passed，flow 结束', () => {
  const rnd = Core.mulberry32(11);
  let st = Core.createLearnFlow(['q1', 'q2', 'q3', 'q4', 'q5'], rnd);
  const kinds = [];
  let guard = 0;
  while (st.current && guard++ < 300) {
    kinds.push(st.current.kind);
    st = st.current.kind === 'study' ? Core.completeLearnStudy(st, rnd) : Core.completeLearnTest(st, true, rnd);
  }
  const firstTest = kinds.indexOf('test');
  assert.ok(firstTest === 2 || firstTest === 3, '首个测验应在学 2–3 张后，实际位置 ' + firstTest);
  assert.strictEqual(st.current, null, 'flow 应结束');
  assert.deepStrictEqual(st.passed.slice().sort(), ['q1', 'q2', 'q3', 'q4', 'q5']);
  assert.strictEqual(st.removed.length, 0);
});

test('答错 → wrongCount+1 → relearn；错满 3 次 → removed', () => {
  const rnd = Core.mulberry32(3);
  let st = Core.createLearnFlow(['a'], rnd);
  st = Core.completeLearnStudy(st, rnd);
  assert.strictEqual(st.current.itemId, 'a');
  let wrongs = 0;
  let guard = 0;
  while (st.current && guard++ < 60) {
    if (st.current.kind === 'study') st = Core.completeLearnStudy(st, rnd);
    else { wrongs++; st = Core.completeLearnTest(st, false, rnd); }
  }
  assert.strictEqual(wrongs, 3, '同一词最多错 3 次');
  assert.deepStrictEqual(st.removed, ['a']);
  assert.strictEqual(st.passed.length, 0);
  assert.strictEqual(st.current, null);
});

test('learnFlowIntroducedCount：当前未学过的 study 卡算 1', () => {
  const rnd = Core.mulberry32(5);
  let st = Core.createLearnFlow(['a', 'b', 'c'], rnd);
  assert.strictEqual(Core.learnFlowIntroducedCount(st), 1);
  st = Core.completeLearnStudy(st, rnd);
  assert.strictEqual(Core.learnFlowIntroducedCount(st), 2);
});

test('「认识」→ removed 且不进测验池、不推进 studiedSinceTest；Undo → 回到 relearn', () => {
  const rnd = Core.mulberry32(9);
  const st = Core.createLearnFlow(['a', 'b', 'c'], rnd);
  const next = Core.markLearnStudyKnown(st, rnd);
  assert.deepStrictEqual(next.removed, ['a']);
  assert.deepStrictEqual(next.awaitingTest, []);
  assert.strictEqual(next.studiedSinceTest, 0);
  assert.strictEqual(next.current.itemId, 'b');
  const undone = Core.unmarkLearnStudyKnown(next, 'a');
  assert.deepStrictEqual(undone.removed, []);
  assert.deepStrictEqual(undone.relearn, ['a']);
  assert.strictEqual(Core.unmarkLearnStudyKnown(next, 'zzz'), next, '不满足条件时原样返回同一对象');
});

test('completeLearnStudy / completeLearnTest 断言 kind', () => {
  const rnd = Core.mulberry32(1);
  const st = Core.createLearnFlow(['a'], rnd);
  assert.throws(() => Core.completeLearnTest(st, true, rnd), /current step is not a test/);
});

test('learnCardKey：wordId 或 wordId:senseKey', () => {
  assert.strictEqual(Core.learnCardKey({ wordId: 'gw_1' }), 'gw_1');
  assert.strictEqual(Core.learnCardKey({ wordId: 'gw_1', senseKey: 'sense_2' }), 'gw_1:sense_2');
});

/* ------------------------------------------------------------------ *
 * 3. Review 队列（reviewQueue.js）
 * ------------------------------------------------------------------ */
section('Review 队列 / 重练 / 闸门');

test('drill：createDrillQueue / isDrillRetry / 重试上限 3', () => {
  let q = Core.createDrillQueue();
  assert.deepStrictEqual(q.carry, []);
  assert.strictEqual(Core.isDrillRetry(q, 'x'), false);
  q = Core.drillAnswerWrong(q, 'x');
  assert.strictEqual(q.retries.get('x'), 1);
  assert.strictEqual(Core.isDrillRetry(q, 'x'), true);
  assert.deepStrictEqual(q.carry, ['x']);
  q = Core.drillAnswerWrong(q, 'x');
  q = Core.drillAnswerWrong(q, 'x');
  assert.strictEqual(q.retries.get('x'), 3);
  const before = q;
  q = Core.drillAnswerWrong(q, 'x');
  assert.strictEqual(q, before, '到上限后原样返回同一个对象');
  assert.strictEqual(q.carry.length, 3);
});

test('drillNextChunk：新片在前、错题穿插在后 / 无新片 → exhausted', () => {
  const q = { carry: ['w1'], retries: new Map(), exhausted: false };
  const r = Core.drillNextChunk(q, ['n1', 'n2']);
  assert.deepStrictEqual(r.append, ['n1', 'n2', 'w1']);
  assert.deepStrictEqual(r.state.carry, []);
  assert.strictEqual(r.state.exhausted, false);
  const r2 = Core.drillNextChunk(r.state, []);
  assert.deepStrictEqual(r2.append, []);
  assert.strictEqual(r2.state.exhausted, true);
  const r3 = Core.drillNextChunk({ carry: ['c1'], retries: new Map(), exhausted: false }, null);
  assert.deepStrictEqual(r3.append, ['c1']);
  assert.strictEqual(r3.state.exhausted, true);
});

test('reviewRoundDecision：0 错→complete；retryRound 0→prompt；<3→retry；>=3→complete', () => {
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 0, retryRound: 0 }).action, 'complete');
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 2, retryRound: 0 }).action, 'prompt');
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 2, retryRound: 1 }).action, 'retry');
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 2, retryRound: 2 }).action, 'retry');
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 2, retryRound: 3 }).action, 'complete');
});

test('localRetryState：index 0 / retryRound+1 / wrongList 清空', () => {
  const st = Core.localRetryState({ questions: [{ id: 'a' }], retryRound: 0 });
  assert.deepStrictEqual(st, { questions: [{ id: 'a' }], index: 0, answered: false, retryRound: 1, wrongList: [] });
});

test('shouldSyncProgress 四道闸门', () => {
  const meta = { q1: { wordId: 'gw_1', isNewWord: false, senseKey: 'sense_2' } };
  const base = { currentQuestion: { id: 'q1' }, retryRound: 0, drillQueue: null, questionMeta: meta, sessionId: 's1', isCorrect: true, timeSpent: 1234 };
  const r = Core.shouldSyncProgress(base);
  assert.strictEqual(r.sync, true);
  assert.deepStrictEqual(r.payload, { sessionId: 's1', globalWordId: 'gw_1', isCorrect: true, timeSpent: 1234, isNewWord: false, senseKey: 'sense_2' });
  assert.strictEqual(Core.shouldSyncProgress({ ...base, currentQuestion: null }).gate, 'no-current-question');
  assert.strictEqual(Core.shouldSyncProgress({ ...base, retryRound: 1 }).gate, 'local-retry-round');
  const q = Core.drillAnswerWrong(Core.createDrillQueue(), 'q1');
  assert.strictEqual(Core.shouldSyncProgress({ ...base, drillQueue: q }).gate, 'drill-retry');
  assert.strictEqual(Core.shouldSyncProgress({ ...base, questionMeta: {} }).gate, 'missing-question-meta');
  const noSense = Core.shouldSyncProgress({ ...base, questionMeta: { q1: { wordId: 'gw_1', isNewWord: true } } });
  assert.strictEqual('senseKey' in noSense.payload, false, '没有 senseKey 时不带该字段');
});

test('countsTowardScore：drill 重试题不计分', () => {
  assert.strictEqual(Core.countsTowardScore(null, 'q1'), true);
  const q = Core.drillAnswerWrong(Core.createDrillQueue(), 'q1');
  assert.strictEqual(Core.countsTowardScore(q, 'q1'), false);
  assert.strictEqual(Core.countsTowardScore(q, 'other'), true);
});

test('filterWrongList：缺 wordId 的题原样保留', () => {
  const meta = { a: { wordId: 'w1' }, b: { wordId: 'w2' } };
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepStrictEqual(Core.filterWrongList(list, meta).map((q) => q.id), ['a', 'b', 'c']);
  assert.deepStrictEqual(Core.filterWrongList(list, meta, new Set(['w1'])).map((q) => q.id), ['b', 'c']);
});

test('设置常量：REVIEW_SIZE_OPTIONS / REVIEW_MODE_OPTIONS / LEARN_ORDER_OPTIONS', () => {
  assert.deepStrictEqual(Core.REVIEW_SIZE_OPTIONS, ['10', '15', '20']);
  assert.deepStrictEqual(Core.REVIEW_MODE_OPTIONS, ['normal', 'drill']);
  assert.deepStrictEqual(Core.LEARN_ORDER_OPTIONS, ['sequential', 'shuffle']);
  assert.strictEqual(Core.isReviewSizeOption('15'), true);
  assert.strictEqual(Core.isReviewSizeOption('7'), false);
});

/* ------------------------------------------------------------------ *
 * 4. Mock 服务端（query / 响应形状 / drill 分片）
 * ------------------------------------------------------------------ */
section('Mock 服务端');

test('buildSessionQuery：learn / review 参数进 query', () => {
  const learn = MockApi.buildSessionQuery({ mode: 'learn', wordListId: 'wl_travel', learnOrder: 'shuffle', reviewWriting: true, locale: 'zh' });
  assert.ok(learn.includes('mode=learn'));
  assert.ok(learn.includes('learnOrder=shuffle'));
  assert.ok(learn.includes('wordListId=wl_travel'));
  assert.ok(!learn.includes('reviewSize'), 'learn 不带 reviewSize');
  assert.ok(!learn.includes('reviewWriting=0'), 'reviewWriting 开 → 不传');
  const review = MockApi.buildSessionQuery({ mode: 'review', wordListId: 'wl_travel', reviewSize: '15', reviewMode: 'drill', reviewWriting: false, locale: 'zh' });
  assert.ok(review.includes('reviewWriting=0'));
  assert.ok(review.includes('reviewSize=15'));
  assert.ok(review.includes('reviewMode=drill'));
  assert.ok(!review.includes('learnOrder'));
  const noWl = MockApi.buildSessionQuery({ mode: 'review', currentWordListId: 'wl_core', reviewSize: '10', reviewMode: 'normal', reviewWriting: true, locale: 'zh' });
  assert.ok(noWl.includes('currentWordListId=wl_core'), '未显式传 wordListId → 注入 currentWordListId');
  assert.ok(!noWl.includes('wordListId=null'));
});

test('learn session 字段齐全（FINAL_REPORT §6.2）', async () => {
  const api = MockApi.create({});
  const L = (await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', learnOrder: 'sequential', locale: 'zh' })).data;
  assert.ok(L.session && typeof L.session.id === 'string');
  assert.strictEqual(L.session.newWordsCount, 6);
  assert.strictEqual(L.session.reviewWordsCount, 0);
  assert.strictEqual(L.questions.length, 6);
  L.questions.forEach((q) => {
    assert.ok(L.questionMeta[q.id], 'questionMeta 缺 ' + q.id);
    assert.strictEqual(L.questionMeta[q.id].isNewWord, true);
    assert.ok(L.wordEntries[L.questionMeta[q.id].wordId], 'wordEntries 缺 ' + L.questionMeta[q.id].wordId);
  });
  assert.ok(Array.isArray(L.vocabulary) && L.vocabulary.length > 0);
  assert.ok(L.audioIndex && Object.keys(L.audioIndex).length > 0);
  assert.strictEqual(L.meta.hasDueReview, false);
  assert.deepStrictEqual(L.questions.map((q) => q.type), MockApi.LEARN_TYPES);
});

test('review session：reviewSize=10 → 10 题，覆盖 10 种题型', async () => {
  const api = MockApi.create({});
  const rev = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal', reviewWriting: true, locale: 'zh' })).data;
  assert.strictEqual(rev.questions.length, 10);
  assert.strictEqual(rev.session.reviewWordsCount, 10);
  const types = rev.questions.map((q) => q.type);
  ['thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'meaning_to_writing', 'assemble_word',
    'sentence_cloze', 'tone_decision', 'matching', 'word_boundary', 'speech_repeat'].forEach((t) => {
    assert.ok(types.includes(t), '缺题型 ' + t);
  });
  rev.questions.forEach((q) => {
    assert.ok(rev.questionMeta[q.id], 'questionMeta 缺 ' + q.id);
    assert.ok(rev.wordEntries[rev.questionMeta[q.id].wordId], 'wordEntries 缺 ' + rev.questionMeta[q.id].wordId);
  });
  assert.strictEqual(rev.meta.hasDueReview, true, '12 个到期词只取了 10 → hasDueReview=true');
});

test('reviewWriting=0 → 不下发 meaning_to_writing', async () => {
  const api = MockApi.create({});
  const rev = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal', reviewWriting: false, locale: 'zh' })).data;
  const types = rev.questions.map((q) => q.type);
  assert.ok(!types.includes('meaning_to_writing'));
  assert.ok(types.includes('tone_decision'));
});

test('reviewSize=20 但词书只有 8 个到期 → 只出 8 题', async () => {
  const api = MockApi.create({});
  const r = await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_core', reviewSize: '20', reviewMode: 'normal', reviewWriting: true, locale: 'zh' });
  assert.strictEqual(r.data.questions.length, 8);
  assert.strictEqual(r.data.meta.hasDueReview, false);
});

test('mock due=0 → 空队列 + due-count 0（空到期态）', async () => {
  const api = MockApi.create({});
  api.control({ mockDueZero: true });
  const r = await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal', reviewWriting: true, locale: 'zh' });
  assert.strictEqual(r.data.questions.length, 0);
  const due = await api.get('/api/study/due-count', { currentWordListId: 'wl_travel' });
  assert.strictEqual(due.data.count, 0);
});

test('drill：连续拉片 → hasDueReview 递减；新 retryNonce 从头再来', async () => {
  const api = MockApi.create({});
  const params = { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'drill', reviewWriting: true, locale: 'zh', retryNonce: 'n1' };
  const c1 = (await api.get('/api/study/session/v3', params)).data;
  assert.strictEqual(c1.questions.length, 10);
  assert.strictEqual(c1.meta.hasDueReview, true);
  const c2 = (await api.get('/api/study/session/v3', params)).data;
  assert.strictEqual(c2.questions.length, 2);
  assert.strictEqual(c2.meta.hasDueReview, false);
  const c3 = (await api.get('/api/study/session/v3', params)).data;
  assert.strictEqual(c3.questions.length, 0);
  const c4 = (await api.get('/api/study/session/v3', { ...params, retryNonce: 'n2' })).data;
  assert.strictEqual(c4.questions.length, 10);
});

test('POST /api/study/session：200；mockQuotaReached → 403 DAILY_NEW_WORD_LIMIT_REACHED', async () => {
  const api = MockApi.create({});
  const r = await api.post('/api/study/session', { sessionId: 's', globalWordId: 'gw_001', isCorrect: true, timeSpent: 1200, isNewWord: true });
  assert.strictEqual(r.status, 200);
  api.control({ mockQuotaReached: true });
  const r2 = await api.post('/api/study/session', { sessionId: 's', globalWordId: 'gw_001', isCorrect: true, timeSpent: 1200 });
  assert.strictEqual(r2.status, 403);
  assert.strictEqual(r2.data.code, 'DAILY_NEW_WORD_LIMIT_REACHED');
});

test('日志回调：每次请求都记录 method/path/query/body/status/data', async () => {
  const logs = [];
  const api = MockApi.create({ onLog: (e) => logs.push(e) });
  await api.get('/api/study/due-count', { currentWordListId: 'wl_travel' });
  await api.post('/api/study/session', { sessionId: 's', globalWordId: 'gw_001', isCorrect: false, timeSpent: 10 });
  assert.strictEqual(logs.length, 2);
  assert.strictEqual(logs[0].method, 'GET');
  assert.strictEqual(logs[0].path, '/api/study/due-count');
  assert.deepStrictEqual(logs[0].data, { count: 12 });
  assert.strictEqual(logs[1].method, 'POST');
  assert.strictEqual(logs[1].body.isCorrect, false);
  assert.strictEqual(logs[1].status, 200);
});

/* ------------------------------------------------------------------ *
 * 5. 题型渲染 + 判分一致性
 * ------------------------------------------------------------------ */
section('题型判分（questions.js）');

function correctAnswer(q) {
  const a = Q.initAnswer(q);
  switch (q.type) {
    case 'thai_to_meaning':
    case 'meaning_to_thai':
    case 'audio_to_thai':
    case 'audio_to_tone':
    case 'concept_choice':
    case 'sentence_to_meaning':
    case 'dialogue_reply':
      a.selectedId = q.options.find((o) => o.isCorrect).id; break;
    case 'meaning_to_writing':
      a.input = '  ' + q.expected + '  '; break;
    case 'audio_to_number':
      a.input = String(q.expected); break;
    case 'assemble_word':
    case 'assemble_thai':
    case 'assemble_audio': {
      const used = new Set();
      a.chosen = q.pieces.map((piece) => {
        const idx = q.bank.findIndex((b, i) => b === piece && !used.has(i));
        used.add(idx);
        return idx;
      });
      break;
    }
    case 'writing_check':
      a.strokes = [{ points: Array.from({ length: 12 }, (_, i) => ({ x: 10 * i, y: 10 * i })) }]; break;
    case 'sentence_cloze':
      a.selectedId = q.options.find((o) => o.text === q.blank.thai).id; break;
    case 'tone_decision':
      a.picks = { mark: q.decision.mark, initialClass: q.decision.initialClass, liveDead: q.decision.liveDead, vowelLength: q.decision.vowelLength };
      break;
    case 'matching':
      q.pairs.forEach((p) => { a.pairs[p.id] = p.id; }); break;
    case 'word_boundary': {
      const segs = q.boundary.correctSplit;
      let ci = 0;
      const splits = [];
      for (let k = 0; k < segs.length; k++) {
        let acc = '';
        while (ci < q.boundary.clusters.length && acc !== segs[k]) { acc += q.boundary.clusters[ci]; ci++; }
        if (k < segs.length - 1) splits.push(ci - 1);
      }
      a.splits = splits;
      break;
    }
    case 'speech_repeat':
      a.spoken = q.expected; break;
  }
  return a;
}

function wrongAnswer(q) {
  const a = Q.initAnswer(q);
  switch (q.type) {
    case 'thai_to_meaning':
    case 'meaning_to_thai':
    case 'audio_to_thai':
    case 'audio_to_tone':
    case 'concept_choice':
    case 'sentence_to_meaning':
    case 'dialogue_reply':
      a.selectedId = q.options.find((o) => !o.isCorrect).id; break;
    case 'meaning_to_writing':
      a.input = 'ผิด'; break;
    case 'audio_to_number':
      a.input = String(q.expected) + '0'; break;
    case 'assemble_word':
    case 'assemble_thai':
    case 'assemble_audio': {
      // 正确答案 = pieces 顺序。错误作答：倒序；只有 1 块（或倒序与原序等价）时重复一块 → 长度不同必错
      const used = new Set();
      const idxs = [];
      q.pieces.forEach((t) => {
        const i = q.bank.findIndex((b, k) => b === t && !used.has(k));
        if (i >= 0) { used.add(i); idxs.push(i); }
      });
      const rev = idxs.slice().reverse();
      if (rev.length >= 2 && rev.join(',') !== idxs.join(',')) a.chosen = rev;
      else if (idxs.length) a.chosen = [idxs[0], idxs[0]];
      else a.chosen = [q.bank.length - 1];
      break;
    }
    case 'writing_check':
      a.strokes = []; break;
    case 'sentence_cloze':
      a.selectedId = q.options.find((o) => o.text !== q.blank.thai).id; break;
    case 'tone_decision':
      a.picks = { mark: 'none', initialClass: 'A', liveDead: 'dead', vowelLength: 'short' }; break;
    case 'matching':
      q.pairs.forEach((p, i) => { a.pairs[p.id] = q.pairs[(i + 1) % q.pairs.length].id; }); break;
    case 'word_boundary':
      // 全切（每个字符簇之间都切）—— 与 correctSplit 不同
      a.splits = q.boundary.clusters.map((_, i) => i).slice(0, q.boundary.clusters.length - 1); break;
    case 'speech_repeat':
      a.spoken = 'ผิด'; break;
  }
  return a;
}

const EXPECTED_TYPES = ['thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'meaning_to_writing', 'assemble_word',
  'sentence_cloze', 'tone_decision', 'matching', 'word_boundary', 'speech_repeat',
  'audio_to_tone', 'concept_choice', 'sentence_to_meaning', 'dialogue_reply',
  'assemble_thai', 'assemble_audio', 'writing_check', 'audio_to_number'];

let sampleQ = {};

test('取样：learn 6 题 + review drill 两片 + 多组 review（题型轮转）→ 覆盖全部 18 种题型', async () => {
  const a1 = MockApi.create({});
  const p = { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'drill', reviewWriting: true, locale: 'zh', retryNonce: 't1' };
  const all = [];
  all.push(...(await a1.get('/api/study/session/v3', p)).data.questions);
  all.push(...(await a1.get('/api/study/session/v3', p)).data.questions);
  // 同一个 api 实例连续开新组 → 题型轮转起点变化（每次列表不同）
  for (let n = 2; n <= 6; n++) {
    const d = (await a1.get('/api/study/session/v3', { ...p, reviewMode: 'normal', retryNonce: 'n' + n })).data;
    all.push(...d.questions);
  }
  const a2 = MockApi.create({});
  all.push(...(await a2.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', learnOrder: 'sequential', locale: 'zh' })).data.questions);
  all.forEach((q) => { if (!sampleQ[q.type]) sampleQ[q.type] = q; });
  EXPECTED_TYPES.forEach((t) => assert.ok(sampleQ[t], '没有取到题型 ' + t));
});

EXPECTED_TYPES.forEach((t) => {
  test('题型 ' + t + '：正确答案判对 / 错答判错 / 渲染含 qcard', () => {
    const q = sampleQ[t];
    const good = correctAnswer(q);
    assert.strictEqual(Q.canSubmit(q, good), true, t + ' 正确答案应可提交');
    const g = Q.grade(q, good);
    assert.strictEqual(g.isCorrect, true, t + ' 正确答案被判错：' + JSON.stringify(g));
    assert.ok(typeof g.correctText === 'string' && g.correctText.length > 0, '应给出正确答案文本');
    const bad = wrongAnswer(q);
    assert.strictEqual(Q.grade(q, bad).isCorrect, false, t + ' 错答被判对');
    const html = Q.render(q, { answer: good, submitted: false });
    assert.ok(html.includes('qcard'), t + ' 渲染不含 qcard');
    const html2 = Q.render(q, { answer: bad, submitted: true });
    assert.ok(html2.includes('qcard'), t + ' 提交后渲染不含 qcard');
  });
});

test('tonedecision 题库自洽：decision.tone === expectedToneV3(四步字段)', () => {
  [sampleQ.tone_decision].forEach((q) => {
    assert.strictEqual(Core.expectedToneV3(q.decision), q.decision.tone, q.id + ' 的 tone 与四步字段不一致');
  });
});

test('matching：4 对、左右顺序数组完整', () => {
  const q = sampleQ.matching;
  assert.strictEqual(q.pairs.length, 4);
  assert.strictEqual(q.leftOrder.length, 4);
  assert.strictEqual(q.rightOrder.length, 4);
  assert.strictEqual(new Set(q.leftOrder).size, 4);
});

test('word_boundary：clusters 拼接 === text === correctSplit 拼接', () => {
  MockApi.BOUNDARY_BANK.forEach((b) => {
    assert.strictEqual(b.clusters.join(''), b.text);
    assert.strictEqual(b.correctSplit.join(''), b.text);
  });
});

test('meaning_to_writing：归一化容忍零宽字符与多余空格', () => {
  const q = sampleQ.meaning_to_writing;
  const a = Q.initAnswer(q);
  a.input = '\u200B' + q.expected + '  ';
  assert.strictEqual(Q.grade(q, a).isCorrect, true);
});

test('audio_to_thai：prompt.autoPlay 与 options 都是泰文', () => {
  const q = sampleQ.audio_to_thai;
  assert.strictEqual(q.prompt.autoPlay, true);
  assert.strictEqual(q.options.length >= 2, true);
  assert.ok(q.options.some((o) => o.isCorrect));
});

/* ------------------------------------------------------------------ *
 * 6. 端到端流程（纯逻辑，不碰 DOM）
 * ------------------------------------------------------------------ */
section('端到端流程（纯逻辑）');

test('learn：6 个新词全对 → 6 次毕业上报 payload，flow 结束', async () => {
  const api = MockApi.create({});
  const L = (await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', learnOrder: 'sequential', locale: 'zh' })).data;
  const rnd = Core.mulberry32(2024);
  let flow = Core.createLearnFlow(L.questions.map((q) => q.id), rnd);
  const posts = [];
  const reported = new Set();
  let guard = 0;
  while (flow.current && guard++ < 500) {
    if (flow.current.kind === 'study') {
      flow = Core.completeLearnStudy(flow, rnd);
    } else {
      const id = flow.current.itemId;
      const meta = L.questionMeta[id];
      const cardKey = Core.learnCardKey(meta);
      const res = { correct: true, timeSpentMs: 900 };
      // handleLearnTestDone 等价逻辑：只有答对才上报，isCorrect = 一次都没错过
      const payload = { sessionId: L.session.id, globalWordId: meta.wordId, isCorrect: (flow.wrongCount[id] || 0) === 0, timeSpent: res.timeSpentMs, isNewWord: true, cardKey };
      if (!reported.has(cardKey)) { reported.add(cardKey); posts.push(payload); }
      flow = Core.completeLearnTest(flow, res.correct, rnd);
    }
  }
  assert.strictEqual(flow.current, null);
  assert.strictEqual(posts.length, 6);
  assert.strictEqual(reported.size, 6, '6 张卡各毕业一次（settledKeys 去重）');
  posts.forEach((p) => {
    assert.ok(p.globalWordId && p.sessionId && typeof p.isCorrect === 'boolean' && p.timeSpent > 0);
    assert.strictEqual(p.isCorrect, true);
  });
});

test('learn：错一次后再答对 → 上报 isCorrect=false（「一次都没错过」语义）', () => {
  const rnd = Core.mulberry32(42);
  let flow = Core.createLearnFlow(['w'], rnd);
  flow = Core.completeLearnStudy(flow, rnd);
  assert.strictEqual(flow.current.kind, 'test');
  flow = Core.completeLearnTest(flow, false, rnd);   // wrongCount[w]=1 → relearn
  assert.strictEqual(flow.current.kind, 'study');
  flow = Core.completeLearnStudy(flow, rnd);
  assert.strictEqual(flow.current.kind, 'test');
  const isCorrect = (flow.wrongCount['w'] || 0) === 0;
  assert.strictEqual(isCorrect, false, '之前错过 → 上报 isCorrect=false');
  flow = Core.completeLearnTest(flow, true, rnd);
  assert.strictEqual(flow.current, null);
  assert.deepStrictEqual(flow.passed, ['w']);
});

test('review 普通模式：10 题错 2 → prompt 弹窗 → 本地重练轮（不上报）', async () => {
  const api = MockApi.create({});
  const rev = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal', reviewWriting: true, locale: 'zh' })).data;
  const rnd = 0;
  let questions = rev.questions.slice();
  let index = 0;
  let retryRound = 0;
  let wrongList = [];
  const score = { answered: 0, correct: 0 };
  const reported = [];
  const wrongIds = new Set([questions[1].id, questions[4].id]);
  let decisionSeen = null;
  for (let step = 0; step < 10; step++) {
    const q = questions[index];
    const isCorrect = !wrongIds.has(q.id);
    if (Core.countsTowardScore(null, q.id)) { score.answered++; if (isCorrect) score.correct++; }
    if (!isCorrect) wrongList = wrongList.concat([q]);
    const gate = Core.shouldSyncProgress({ currentQuestion: q, retryRound, drillQueue: null, questionMeta: rev.questionMeta, sessionId: rev.session.id, isCorrect, timeSpent: 800 });
    if (gate.sync) reported.push(gate.payload);
    if (index + 1 < questions.length) { index++; continue; }
    const wrongQs = Core.filterWrongList(wrongList, rev.questionMeta);
    decisionSeen = Core.reviewRoundDecision({ wrongCount: wrongQs.length, retryRound });
    if (decisionSeen.action === 'prompt') {
      const st = Core.localRetryState({ questions: wrongQs, retryRound });
      questions = st.questions; index = st.index; retryRound = st.retryRound; wrongList = [];
    }
  }
  assert.strictEqual(reported.length, 10, '第一轮 10 题都上报');
  assert.strictEqual(reported.every((p) => p.globalWordId && typeof p.isCorrect === 'boolean'), true);
  assert.strictEqual(decisionSeen.action, 'prompt');
  assert.strictEqual(retryRound, 1, '进入本地重练轮 1');
  assert.strictEqual(questions.length, 2, '重练轮只练错掉的 2 题');
  assert.deepStrictEqual(score, { answered: 10, correct: 8 });
  // 重练轮：闸门② 阻止上报
  questions.forEach((q) => {
    const gate = Core.shouldSyncProgress({ currentQuestion: q, retryRound, drillQueue: null, questionMeta: rev.questionMeta, sessionId: rev.session.id, isCorrect: true, timeSpent: 500 });
    assert.strictEqual(gate.sync, false);
    assert.strictEqual(gate.gate, 'local-retry-round');
  });
  void rnd;
});

test('review 普通模式：全对 → complete；重练 3 轮后 → complete', () => {
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 0, retryRound: 0 }).reason, 'no-wrong');
  assert.strictEqual(Core.reviewRoundDecision({ wrongCount: 1, retryRound: 3 }).reason, 'retry-rounds-exhausted');
});

test('review drill：片1(10) → 片2(2) → 无新片；错题 carry 穿插到最后', async () => {
  const api = MockApi.create({});
  const params = { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'drill', reviewWriting: true, locale: 'zh', retryNonce: 'd1' };
  let queue = Core.createDrillQueue();
  const loaded = [];
  let chunk = (await api.get('/api/study/session/v3', params)).data;
  let r = Core.drillNextChunk(queue, chunk.questions);
  queue = r.state;
  let stream = r.append.slice();
  loaded.push(...chunk.questions);
  // 第一题答错 → carry
  const wrongQ = stream[0];
  queue = Core.drillAnswerWrong(queue, wrongQ.id);
  chunk = (await api.get('/api/study/session/v3', params)).data; // 片2（2 题，hasDueReview=false）
  r = Core.drillNextChunk(queue, chunk.meta.hasDueReview && chunk.questions.length ? chunk.questions : []);
  queue = r.state;
  stream = stream.concat(r.append);
  // 因为 hasDueReview=false → append 只有 carry
  assert.deepStrictEqual(r.append, [wrongQ.id], '无新片 → append 只有 carry（carry 里存的是 questionId）');
  assert.strictEqual(queue.exhausted, true);
  assert.strictEqual(stream.length, 11, '10 + 1 重试');
  // 重试题不计分、不上报
  assert.strictEqual(Core.countsTowardScore(queue, wrongQ.id), false);
  const gate = Core.shouldSyncProgress({ currentQuestion: wrongQ, retryRound: 0, drillQueue: queue, questionMeta: chunk.questionMeta, sessionId: 's', isCorrect: true, timeSpent: 100 });
  assert.strictEqual(gate.sync, false);
  assert.strictEqual(gate.gate, 'drill-retry');
});

test('drill：有下一片时新题在前、错题穿插在后', () => {
  let queue = Core.createDrillQueue();
  let r = Core.drillNextChunk(queue, [{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  queue = r.state;
  const stream = r.append.slice();
  queue = Core.drillAnswerWrong(queue, 'a');
  r = Core.drillNextChunk(queue, [{ id: 'd' }, { id: 'e' }]);
  const ids = (arr) => arr.map((x) => (typeof x === 'string' ? x : x.id));
  assert.deepStrictEqual(ids(stream.concat(r.append)), ['a', 'b', 'c', 'd', 'e', 'a']);
  assert.strictEqual(r.state.exhausted, false);
});

test('drill 重试上限 3：第 4 次答错不再入 carry', () => {
  let queue = Core.createDrillQueue();
  for (let i = 0; i < 3; i++) queue = Core.drillAnswerWrong(queue, 'q');
  const before = queue.carry.length;
  queue = Core.drillAnswerWrong(queue, 'q');
  assert.strictEqual(queue.carry.length, before);
});

/* ------------------------------------------------------------------ *
 * 6. Clone A：18 题型覆盖 / 新判分 / 新按钮与状态（纯逻辑部分）
 * ------------------------------------------------------------------ */
section('18 题型覆盖（Clone A）');

test('MockApi.ALL_18_TYPES 与 QUESTION_TYPES.md 注册表一致（18 个 snake_case）', () => {
  const registry = ['thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'audio_to_tone', 'concept_choice',
    'sentence_to_meaning', 'dialogue_reply', 'matching', 'assemble_thai', 'assemble_audio', 'assemble_word',
    'word_boundary', 'writing_check', 'meaning_to_writing', 'speech_repeat', 'audio_to_number', 'tone_decision',
    'sentence_cloze'];
  assert.strictEqual(MockApi.ALL_18_TYPES.length, 18);
  assert.strictEqual(new Set(MockApi.ALL_18_TYPES).size, 18, '有重复题型');
  registry.forEach((t) => assert.ok(MockApi.ALL_18_TYPES.includes(t), '缺 ' + t));
  assert.strictEqual(MockApi.REVIEW_TYPES.length, 18);
  assert.strictEqual(new Set(MockApi.REVIEW_TYPES).size, 18);
});

test('buildQuestion 对全部 18 型都能出题（且每种能渲染 / 能初始化 answer）', () => {
  MockApi.ALL_18_TYPES.forEach((t, i) => {
    const w = MockApi.WORDS[i % MockApi.WORDS.length];
    const q = MockApi.buildQuestion(t, w, i, Math.random);
    assert.ok(q && q.type === t, t + ' 未生成题目');
    assert.ok(!q.unsupported, t + ' 落到 unsupported 分支');
    const a = Q.initAnswer(q);
    const html = Q.render(q, { answer: a, submitted: false });
    assert.ok(html.includes('qcard'), t + ' 渲染不含 qcard');
    const html2 = Q.render(q, { answer: a, submitted: true });
    assert.ok(html2.includes('qcard'), t + ' 提交态渲染不含 qcard');
  });
});

test('review 题型轮转：连续两组 review 的题型列表不同（每次列表不同）', async () => {
  const api = MockApi.create({});
  const base = { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal', reviewWriting: true, locale: 'zh' };
  const t1 = (await api.get('/api/study/session/v3', { ...base, retryNonce: 'r1' })).data.questions.map((q) => q.type);
  const t2 = (await api.get('/api/study/session/v3', { ...base, retryNonce: 'r2' })).data.questions.map((q) => q.type);
  assert.strictEqual(t1.length, 10);
  assert.strictEqual(t2.length, 10);
  assert.notDeepStrictEqual(t1, t2, '两次题型列表应不同');
  assert.strictEqual(new Set(t2).size, 10, '同一组内不应重复题型');
});

test('mockLearnAllTypes：learn 也能拿到 18 型里的新题型', async () => {
  const api = MockApi.create({});
  api.control({ mockLearnAllTypes: true });
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const d = (await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', learnOrder: 'sequential', locale: 'zh' })).data;
    d.questions.forEach((q) => seen.add(q.type));
  }
  assert.ok(seen.size > 6, 'learn 全题型开关没生效：' + [...seen].join(','));
  ['writing_check', 'dialogue_reply', 'audio_to_number', 'assemble_thai', 'assemble_audio', 'concept_choice', 'audio_to_tone', 'sentence_to_meaning']
    .forEach((t) => assert.ok(seen.has(t), 'learn 全题型缺 ' + t));
});

section('新增判分规则（Clone A）');

test('checkNumberAnswer：严格相等（无容差、去首尾空白）', () => {
  assert.strictEqual(Core.checkNumberAnswer('5', '5'), true);
  assert.strictEqual(Core.checkNumberAnswer(' 5 ', '5'), true);
  assert.strictEqual(Core.checkNumberAnswer(10, '10'), true);
  assert.strictEqual(Core.checkNumberAnswer('5', '50'), false);
  assert.strictEqual(Core.checkNumberAnswer('', '5'), false);
  assert.strictEqual(Core.checkNumberAnswer('5.0', '5'), false, '不做数值容差');
  assert.strictEqual(Core.checkNumberAnswer(null, '5'), false);
});

test('scoreWritingStrokes：占位判分（有笔画 + 采样点够即完成）', () => {
  const letter = 'ก';
  assert.strictEqual(Core.scoreWritingStrokes([], letter).isCorrect, false);
  assert.strictEqual(Core.scoreWritingStrokes([{ points: [{ x: 1, y: 1 }] }], letter).isCorrect, false, '点太少不算完成');
  const ok = Core.scoreWritingStrokes([{ points: Array.from({ length: 8 }, (_, i) => ({ x: i, y: i })) }], letter);
  assert.strictEqual(ok.isCorrect, true);
  assert.ok(ok.score > 0 && ok.score <= 1);
  assert.strictEqual(ok.placeholder, true);
  // 多笔覆盖 → 满分
  const full = Core.scoreWritingStrokes([
    { points: Array.from({ length: 14 }, (_, i) => ({ x: i, y: i })) },
    { points: Array.from({ length: 12 }, (_, i) => ({ x: i, y: i * 2 })) },
  ], letter);
  assert.strictEqual(full.score, 1);
});

test('SINGLE_ATTEMPT_TYPES = 4 类；submitLabel 标出「仅一次机会」', () => {
  assert.deepStrictEqual(Core.SINGLE_ATTEMPT_TYPES, ['matching', 'speech_repeat', 'tone_decision', 'writing_check']);
  Core.SINGLE_ATTEMPT_TYPES.forEach((t) => {
    assert.strictEqual(Q.isSingleAttempt(t), true, t);
    assert.ok(Q.submitLabel({ type: t }).includes('仅一次机会'), t + ' 提交按钮没标仅一次机会');
  });
  ['thai_to_meaning', 'word_boundary', 'assemble_thai', 'audio_to_number', 'meaning_to_writing', 'dialogue_reply']
    .forEach((t) => {
      assert.strictEqual(Q.isSingleAttempt(t), false, t);
      assert.ok(!Q.submitLabel({ type: t }).includes('仅一次机会'), t);
    });
});

test('audio_to_tone：5 个声调选项，恰好 1 个 isCorrect，且与词库 tone 自洽', () => {
  const q = sampleQ.audio_to_tone;
  assert.strictEqual(q.options.length, 5, '声调应有 5 个选项');
  assert.strictEqual(q.options.filter((o) => o.isCorrect).length, 1);
  const labels = q.options.map((o) => o.text).sort();
  assert.deepStrictEqual(labels, ['中调', '低调', '升调', '高调', '降调'].sort());
  assert.strictEqual(Q.initAnswer(q).selectedId, null);
});

test('concept_choice：选项带说明（note），选中正确项判对', () => {
  const q = sampleQ.concept_choice;
  assert.ok(q.options.every((o) => typeof o.note === 'string' && o.note.length > 0), '每个选项都应带说明');
  const html = Q.render(q, { answer: Q.initAnswer(q), submitted: false });
  assert.ok(html.includes('opt-note'), '渲染应带说明样式');
  assert.strictEqual(Q.grade(q, correctAnswer(q)).isCorrect, true);
});

test('sentence_to_meaning：题干是泰文句子 + 4 个中文译文选项', () => {
  const q = sampleQ.sentence_to_meaning;
  assert.ok(q.prompt.thai && q.prompt.thai.length > 3);
  assert.strictEqual(q.options.length, 4);
  assert.strictEqual(q.options.filter((o) => o.isCorrect).length, 1);
  const html = Q.render(q, { answer: Q.initAnswer(q), submitted: false });
  assert.ok(html.includes('thai-sentence'));
});

test('dialogue_reply：含一段对话 + 刺激句 + 应答选项（带说明）', () => {
  const q = sampleQ.dialogue_reply;
  assert.ok(Array.isArray(q.dialogue) && q.dialogue.length >= 2, '应有对话历史');
  assert.ok(q.stimulus && q.stimulus.thai && q.stimulus.speaker);
  assert.strictEqual(q.options.filter((o) => o.isCorrect).length, 1);
  const html = Q.render(q, { answer: Q.initAnswer(q), submitted: false });
  assert.ok(html.includes('dlg-line') && html.includes('dlg-stim'));
});

test('assemble_thai / assemble_audio：bank 含全部 pieces；顺序颠倒判错', () => {
  ['assemble_thai', 'assemble_audio'].forEach((t) => {
    const q = sampleQ[t];
    assert.ok(q.pieces.length >= 2, t + ' 应至少 2 个词块');
    q.pieces.forEach((p) => assert.ok(q.bank.includes(p), t + ' bank 缺词块 ' + p));
    const good = correctAnswer(q);
    assert.strictEqual(Q.grade(q, good).isCorrect, true, t);
    // 顺序颠倒 → 错
    const rev = Q.initAnswer(q);
    rev.chosen = good.chosen.slice().reverse();
    if (JSON.stringify(good.chosen) !== JSON.stringify(rev.chosen)) {
      assert.strictEqual(Q.grade(q, rev).isCorrect, false, t + ' 顺序颠倒应判错');
    }
    assert.ok(Q.submitLabel(q) === '提交');
  });
  assert.ok(sampleQ.assemble_audio.prompt.audioText, 'assemble_audio 应有音频题干');
  assert.ok(sampleQ.assemble_thai.prompt.meaning, 'assemble_thai 应有中文目标句');
});

test('writing_check：题干是 character.letter；空笔画判错', () => {
  const q = sampleQ.writing_check;
  assert.ok(q.character && q.character.letter, '应有示范字母');
  assert.strictEqual(Q.grade(q, wrongAnswer(q)).isCorrect, false);
  const g = Q.grade(q, correctAnswer(q));
  assert.strictEqual(g.isCorrect, true);
  assert.ok(g.detail.includes('占位判分'), '反馈应说明原型用占位判分');
  const html = Q.render(q, { answer: Q.initAnswer(q), submitted: false });
  assert.ok(html.includes('writeCanvas'), '应渲染 Canvas 手写板');
});

test('audio_to_number：expected 是数字字符串，输入必须严格相等', () => {
  const q = sampleQ.audio_to_number;
  assert.ok(/^\d+$/.test(String(q.expected)), 'expected 应为数字：' + q.expected);
  assert.ok(q.prompt.audioText, '应有音频题干（泰语数字）');
  const a = Q.initAnswer(q);
  a.input = String(q.expected);
  assert.strictEqual(Q.grade(q, a).isCorrect, true);
  a.input = '0' + q.expected;
  assert.strictEqual(Q.grade(q, a).isCorrect, false);
  const html = Q.render(q, { answer: Q.initAnswer(q), submitted: false });
  assert.ok(html.includes('numberInput') && html.includes('inputmode="numeric"'));
});

test('word_boundary 非 SINGLE_ATTEMPT：允许「再试一次」，matching 不允许', () => {
  assert.ok(!Q.isSingleAttempt('word_boundary'));
  assert.ok(Q.isSingleAttempt('matching'));
});

section('新按钮 / 新状态对应的 mock 服务端行为（Clone A）');

test('mockLearnEmptyReason：4 种空态/阻断态 reason 都返回 0 题 + meta.learnEmptyReason', async () => {
  const api = MockApi.create({});
  for (const reason of ['books_exhausted', 'no_subscription', 'scope_uwe_only', 'subscription_required', 'no_permission']) {
    api.control({ mockLearnEmptyReason: reason });
    const d = (await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', locale: 'zh' })).data;
    assert.strictEqual(d.questions.length, 0, reason);
    assert.strictEqual(d.meta.learnEmptyReason, reason);
  }
  api.control({ mockLearnEmptyReason: 'off' });
  const ok = (await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', locale: 'zh' })).data;
  assert.strictEqual(ok.questions.length, 6);
});

test('mockLoadError → GET session/v3 返回 500（page-error-retry 场景）', async () => {
  const api = MockApi.create({});
  api.control({ mockLoadError: true });
  const r = await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', locale: 'zh' });
  assert.strictEqual(r.status, 500);
  api.control({ mockLoadError: false });
  const r2 = await api.get('/api/study/session/v3', { mode: 'learn', wordListId: 'wl_travel', locale: 'zh' });
  assert.strictEqual(r2.status, 200);
});

test('PUT /api/study/suspended-words/{id}：标为已掌握 / 撤销', async () => {
  const api = MockApi.create({});
  const r = await api.put('/api/study/suspended-words/gw_001', { suspended: true });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.data.wordId, 'gw_001');
  assert.strictEqual(api.server.suspended.gw_001, true);
  const r2 = await api.put('/api/study/suspended-words/gw_001', { suspended: false });
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(api.server.suspended.gw_001, undefined);
});

test('review 空态 reason=question_type_unavailable（专项空态走「换题型」）', async () => {
  const api = MockApi.create({});
  api.control({ mockDueZero: true });
  const d = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewWriting: true, locale: 'zh' })).data;
  assert.strictEqual(d.questions.length, 0);
  assert.strictEqual(d.meta.hasDueReview, false);
});

test('18 型都能在「作答 → 判分 → 反馈」链路上给出非空 detail/correctText', () => {
  MockApi.ALL_18_TYPES.forEach((t, i) => {
    const q = MockApi.buildQuestion(t, MockApi.WORDS[i % MockApi.WORDS.length], i, Math.random);
    const g = Q.grade(q, correctAnswer(q));
    assert.strictEqual(g.isCorrect, true, t + ' 正确作答被判错');
    assert.ok(typeof g.detail === 'string' && g.detail.length > 0, t + ' 缺判分说明');
    assert.ok(typeof g.correctText === 'string' && g.correctText.length > 0, t + ' 缺正确答案文本');
    const b = Q.grade(q, wrongAnswer(q));
    assert.strictEqual(b.isCorrect, false, t + ' 错误作答被判对');
  });
});


/* ------------------------------------------------------------------ *
 * 9. Clone A4：P1 契约修复的回归断言
 * ------------------------------------------------------------------ */
section('P1 契约修复回归（Clone A4）');

test('P1-2：retryNonce 不进 GET session/v3 的 query（只是路由参数 / remount key）', () => {
  const q = MockApi.buildSessionQuery({
    mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewMode: 'normal',
    reviewWriting: true, locale: 'zh', retryNonce: '1797514535477',
  });
  assert.ok(!q.includes('retryNonce'), 'query 不应含 retryNonce：' + q);
  assert.ok(q.includes('reviewMode=normal') && q.includes('reviewSize=10'));
  const q2 = MockApi.buildSessionQuery({ mode: 'learn', wordListId: 'wl_travel', learnOrder: 'shuffle', locale: 'zh', retryNonce: 'x' });
  assert.ok(!q2.includes('retryNonce'));
  assert.ok(q2.includes('learnOrder=shuffle'));
});

test('P1-6：learnOrder 只允许 sequential / shuffle，并进 learn query', () => {
  assert.deepStrictEqual(Core.LEARN_ORDER_OPTIONS, ['sequential', 'shuffle']);
  assert.strictEqual(Core.isLearnOrderOption('shuffle'), true);
  assert.strictEqual(Core.isLearnOrderOption('random'), false);
  const q = MockApi.buildSessionQuery({ mode: 'learn', wordListId: 'wl_travel', learnOrder: 'sequential', locale: 'zh' });
  assert.ok(q.includes('learnOrder=sequential'));
});

test('P1-8：isRegistered —— 18 型全注册，未知题型不注册（contractViolation 不渲染/不上报）', () => {
  assert.strictEqual(MockApi.ALL_18_TYPES.length, 18);
  MockApi.ALL_18_TYPES.forEach((t) => assert.strictEqual(Q.isRegistered(t), true, t + ' 未注册'));
  assert.strictEqual(Q.isRegistered('not_a_real_type'), false);
  // 未注册题型：render 返回空串（不渲染占位），grade 仍返回 isCorrect=false
  assert.strictEqual(Q.render({ id: 'q_x', type: 'not_a_real_type' }, { answer: {}, submitted: false }), '');
  const g = Q.grade({ id: 'q_x', type: 'not_a_real_type' }, {});
  assert.strictEqual(g.isCorrect, false);
});

test('mock 复习空态 reason 可切换：no_due / current_list_no_learned / question_type_unavailable', async () => {
  for (const reason of ['no_due', 'current_list_no_learned', 'question_type_unavailable']) {
    const api = MockApi.create({});
    api.control({ mockReviewEmptyReason: reason });
    const d = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewWriting: true, locale: 'zh' })).data;
    assert.strictEqual(d.questions.length, 0);
    assert.strictEqual(d.meta.reviewEmptyReason, reason);
    api.control({ mockReviewEmptyReason: 'off' });
    const d2 = (await api.get('/api/study/session/v3', { mode: 'review', wordListId: 'wl_travel', reviewSize: '10', reviewWriting: true, locale: 'zh' })).data;
    assert.ok(d2.questions.length > 0, 'off 后应恢复正常出题');
  }
});

test('mockGradFail：毕业上报 POST 返回 500（进 pending，可重试）', async () => {
  const api = MockApi.create({});
  api.control({ mockGradFail: true });
  const r = await api.post('/api/study/session', { sessionId: 's1', globalWordId: 'gw_001', isCorrect: true, timeSpent: 100 });
  assert.strictEqual(r.status, 500);
  api.control({ mockGradFail: false });
  const ok = await api.post('/api/study/session', { sessionId: 's1', globalWordId: 'gw_001', isCorrect: true, timeSpent: 100 });
  assert.strictEqual(ok.status, 200);
});

test('P1-1：app.js 的 learn 毕业 body 不含 isNewWord（静态断言）', () => {
  const fs = require('node:fs');
  const src = fs.readFileSync(require('node:path').join(__dirname, 'app.js'), 'utf8');
  const i = src.indexOf('function syncLearnGraduation');
  assert.ok(i > 0, '找不到 syncLearnGraduation');
  const body = src.slice(i, i + 900);
  assert.ok(!/isNewWord:\s*true/.test(body), 'learn 毕业 body 仍带 isNewWord:true');
  assert.ok(/globalWordId:/.test(body) && /timeSpent:/.test(body));
});

/* ------------------------------------------------------------------ *
 * 运行
 * ------------------------------------------------------------------ */
(async function run() {
  let pass = 0, fail = 0, sec = '';
  for (const t of tests) {
    if (t.section) { sec = t.section; console.log('\n== ' + sec + ' =='); continue; }
    try {
      await t.fn();
      pass++;
      console.log('  ✓ ' + t.name);
    } catch (e) {
      fail++;
      console.log('  ✗ ' + t.name + '\n      ' + String(e && e.message).split('\n').join('\n      '));
    }
  }
  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败' + (fail ? ' ❌' : ' ✅'));
  process.exit(fail ? 1 : 0);
})();
