'use strict';
/**
 * test.js — node 断言测试（纯 node 内置模块，无 npm 依赖）
 * 运行： node test.js        （或 node --test test.js，两者都可）
 */

const assert = require('node:assert/strict');
const LF = require('./learnFlow.js');
const RQ = require('./reviewQueue.js');
const GR = require('./grading.js');

/* ---------------- 迷你测试框架 ---------------- */
let pass = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    pass++;
    console.log('  ok   ' + name);
  } catch (e) {
    failures.push({ name, e });
    console.log('  FAIL ' + name + '\n       ' + (e && e.message ? e.message.split('\n').join('\n       ') : e));
  }
}
function section(title) {
  console.log('\n' + title);
}

/* ---------------- 测试用小工具 ---------------- */
/** 恒定 rng：永远返回同一个值 → 稳定拿到 min（0）或 max（≈1） */
const constRng = (v) => () => v;
/** 递增/循环 rng：按给定序列依次返回，用完后循环 */
function seqRng(values) {
  let i = 0;
  const calls = [];
  const fn = () => {
    const v = values[i % values.length];
    calls.push(v);
    i++;
    return v;
  };
  fn.calls = calls;
  return fn;
}
/** 计数 rng */
function countingRng(v = 0) {
  let n = 0;
  const fn = () => { n++; return v; };
  fn.count = () => n;
  return fn;
}

/* ================================================================ *
 * 1. learnFlow：常量与工具函数
 * ================================================================ */
section('learnFlow — 常量（decompiled.js L2032995–L2033000）');
test('LEARN_STUDY_BEFORE_TEST = {min:2,max:3}', () => {
  assert.deepEqual(LF.LEARN_STUDY_BEFORE_TEST, { min: 2, max: 3 });
});
test('LEARN_TEST_BLOCK = {min:1,max:2}', () => {
  assert.deepEqual(LF.LEARN_TEST_BLOCK, { min: 1, max: 2 });
});
test('LEARN_MAX_WRONG = 3', () => {
  assert.equal(LF.LEARN_MAX_WRONG, 3);
});

section('learnFlow — randomInt / sample（L2032320 / L2032335）');
test('randomInt 覆盖闭区间上下界（rand=0 → min，rand≈1 → max）', () => {
  assert.equal(LF.randomInt({ min: 2, max: 3 }, constRng(0)), 2);
  assert.equal(LF.randomInt({ min: 2, max: 3 }, constRng(0.9999)), 3);
  assert.equal(LF.randomInt({ min: 1, max: 2 }, constRng(0)), 1);
  assert.equal(LF.randomInt({ min: 1, max: 2 }, constRng(0.9999)), 2);
});
test('randomInt 恰好消耗 1 次 rand()', () => {
  const r = countingRng(0.5);
  LF.randomInt({ min: 2, max: 3 }, r);
  assert.equal(r.count(), 1);
});
test('sample 抽出不重复元素，且不改动入参数组', () => {
  const arr = ['a', 'b', 'c'];
  const out = LF.sample(arr, 3, seqRng([0, 0, 0]));
  assert.deepEqual(out, ['a', 'b', 'c']);          // 每次取 pool[0]
  assert.deepEqual(arr, ['a', 'b', 'c']);          // 原数组未被修改
  assert.deepEqual(LF.sample(arr, 2, constRng(0.9999)), ['c', 'b']); // 取 pool 末尾两个
});
test('sample 的 k 大于数组长度时只返回全部元素（不补不报错）', () => {
  assert.deepEqual(LF.sample(['x'], 2, constRng(0)), ['x']);
  assert.deepEqual(LF.sample([], 2, constRng(0)), []);
});

/* ================================================================ *
 * 2. createLearnFlow / advance 归一化
 * ================================================================ */
section('learnFlow — createLearnFlow（L2032580）');
test('初始 state 形状与空数组字段完全一致', () => {
  const s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  assert.deepEqual(s.items, ['q1', 'q2']);
  assert.deepEqual(s.studied, []);
  assert.deepEqual(s.awaitingTest, []);
  assert.deepEqual(s.relearn, []);
  assert.deepEqual(s.testQueue, []);
  assert.deepEqual(s.passed, []);
  assert.deepEqual(s.removed, []);
  assert.deepEqual(s.wrongCount, {});
  assert.equal(s.studiedSinceTest, 0);
});
test('createLearnFlow 已归一化：current 立刻是第一张 study 卡，nextNewIndex=1', () => {
  const s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q1' });
  assert.equal(s.nextNewIndex, 1);
});
test('studyGap 由 randomInt(LEARN_STUDY_BEFORE_TEST) 决定：rand=0 → 2，rand≈1 → 3', () => {
  assert.equal(LF.createLearnFlow(['q1'], constRng(0)).studyGap, 2);
  assert.equal(LF.createLearnFlow(['q1'], constRng(0.9999)).studyGap, 3);
});
test('items 为空时 createLearnFlow 返回 current === null（flow 立刻结束）', () => {
  const s = LF.createLearnFlow([], constRng(0));
  assert.equal(s.current, null);
  assert.equal(s.nextNewIndex, 0);
});
test('createLearnFlow 只消耗 1 次 rand()（studyGap 那次）', () => {
  const r = countingRng(0);
  LF.createLearnFlow(['q1', 'q2'], r);
  assert.equal(r.count(), 1);
});

/* ================================================================ *
 * 3. advance 分支顺序
 * ================================================================ */
section('learnFlow — advance 分支优先级（L2032426–L2032537）');
test('分支1：testQueue 非空时先出 testQueue 里的题（压过 relearn / 新卡）', () => {
  const s = {
    items: ['q1', 'q2', 'q3'], nextNewIndex: 1, current: null,
    studied: ['q1'], awaitingTest: ['q4'], relearn: ['q9'], testQueue: ['q7', 'q8'],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 99, studyGap: 1,
  };
  const n = LF.advance(s, constRng(0));
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q7' });
  assert.deepEqual(n.testQueue, ['q8']);
  assert.deepEqual(n.relearn, ['q9']);       // 未被消费
  assert.equal(n.nextNewIndex, 1);           // 未被消费
  assert.deepEqual(n.awaitingTest, ['q4']);  // 未被消费
});
test('分支2：studiedSinceTest >= studyGap 且有 awaitingTest → withTestBlock', () => {
  const s = {
    items: ['q1', 'q2'], nextNewIndex: 2, current: null,
    studied: ['q1', 'q2'], awaitingTest: ['q1', 'q2'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 2, studyGap: 2,
  };
  const n = LF.advance(s, constRng(0));  // 块大小 1，抽 pool[0]
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q1' });
  assert.deepEqual(n.testQueue, []);
  assert.deepEqual(n.awaitingTest, ['q2']);
  assert.equal(n.studiedSinceTest, 0);
  assert.equal(n.studyGap, 2);
});
test('分支2 条件不足（studiedSinceTest < studyGap）时不弹测验，继续走 relearn/新卡', () => {
  const s = {
    items: ['q1', 'q2', 'q3'], nextNewIndex: 2, current: null,
    studied: ['q1'], awaitingTest: ['q1'], relearn: ['q2'], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 1, studyGap: 3,
  };
  const n = LF.advance(s, constRng(0));
  assert.deepEqual(n.current, { kind: 'study', itemId: 'q2' }); // relearn 优先于新卡
  assert.deepEqual(n.relearn, []);
});
test('分支3：relearn 优先于新卡', () => {
  const s = {
    items: ['q1', 'q2'], nextNewIndex: 1, current: null,
    studied: ['q1'], awaitingTest: ['q1'], relearn: ['q1'], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 0, studyGap: 3,
  };
  const n = LF.advance(s, constRng(0));
  assert.deepEqual(n.current, { kind: 'study', itemId: 'q1' });
  assert.equal(n.nextNewIndex, 1);  // 新卡计数不动
});
test('分支4：无 relearn 时取下一张新卡', () => {
  const s = {
    items: ['q1', 'q2', 'q3'], nextNewIndex: 1, current: null,
    studied: ['q1'], awaitingTest: ['q1'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 1, studyGap: 3,
  };
  const n = LF.advance(s, constRng(0));
  assert.deepEqual(n.current, { kind: 'study', itemId: 'q2' });
  assert.equal(n.nextNewIndex, 2);
});
test('分支5：新卡耗尽但 awaitingTest 未空 → 继续弹测验块', () => {
  const s = {
    items: ['q1'], nextNewIndex: 1, current: null,
    studied: ['q1'], awaitingTest: ['q1'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 0, studyGap: 3,
  };
  const n = LF.advance(s, constRng(0));
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q1' });
  assert.deepEqual(n.awaitingTest, []);
  assert.equal(n.studiedSinceTest, 0);
});
test('分支6：一切都空 → current = null（flow 结束）', () => {
  const s = {
    items: ['q1'], nextNewIndex: 1, current: { kind: 'study', itemId: 'q1' },
    studied: ['q1'], awaitingTest: [], relearn: [], testQueue: [],
    passed: ['q1'], removed: [], wrongCount: {}, studiedSinceTest: 3, studyGap: 3,
  };
  const n = LF.advance(s, constRng(0));
  assert.equal(n.current, null);
});

/* ================================================================ *
 * 4. withTestBlock
 * ================================================================ */
section('learnFlow — withTestBlock（L2032377–L2032425）');
test('块大小 1：current=block[0]，testQueue 空，awaitingTest 去掉该题，计数与 gap 重置', () => {
  const s = {
    items: [], nextNewIndex: 0, current: null,
    studied: ['q1', 'q2'], awaitingTest: ['q1', 'q2'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 3, studyGap: 2,
  };
  const n = LF.withTestBlock(s, constRng(0)); // randomInt(1..2)=1；sample 取 pool[0]
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q1' });
  assert.deepEqual(n.testQueue, []);
  assert.deepEqual(n.awaitingTest, ['q2']);
  assert.equal(n.studiedSinceTest, 0);
  assert.equal(n.studyGap, 2);
});
test('块大小 2：block[0] 立即出题，block[1] 进 testQueue，两题都出池', () => {
  const s = {
    items: [], nextNewIndex: 0, current: null,
    studied: ['q1', 'q2', 'q3'], awaitingTest: ['q1', 'q2', 'q3'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 3, studyGap: 3,
  };
  const n = LF.withTestBlock(s, seqRng([0.9999, 0, 0, 0.9999])); // k=2 → 取 q1、q2；末尾 randomInt(gap)=3
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q1' });
  assert.deepEqual(n.testQueue, ['q2']);
  assert.deepEqual(n.awaitingTest, ['q3']);
  assert.equal(n.studyGap, 3);
});
test('池里只剩 1 题而块大小=2 时：只出 1 题，testQueue 为空', () => {
  const s = {
    items: [], nextNewIndex: 0, current: null,
    studied: ['q1'], awaitingTest: ['q1'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 3, studyGap: 3,
  };
  const n = LF.withTestBlock(s, constRng(0.9999));
  assert.deepEqual(n.current, { kind: 'test', itemId: 'q1' });
  assert.deepEqual(n.testQueue, []);
  assert.deepEqual(n.awaitingTest, []);
});
test('withTestBlock 的 rand 调用次数：1(块大小) + 抽样数 + 1(下一个 gap)', () => {
  const s = {
    items: [], nextNewIndex: 0, current: null,
    studied: ['q1', 'q2', 'q3'], awaitingTest: ['q1', 'q2', 'q3'], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: {}, studiedSinceTest: 3, studyGap: 3,
  };
  const r = countingRng(0.9999); // k=2 → 抽 2 次 → 合计 4 次
  LF.withTestBlock(s, r);
  assert.equal(r.count(), 4);
});

/* ================================================================ *
 * 5. completeLearnStudy / markLearnStudyKnown / unmark / completeLearnTest
 * ================================================================ */
section('learnFlow — completeLearnStudy（L2032662）');
test('学 2 张卡后（studyGap=2）立刻进入测验：池内 2 题被抽 1 题', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0)); // studyGap=2
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q1' });
  s = LF.completeLearnStudy(s, constRng(0));
  assert.deepEqual(s.studied, ['q1']);
  assert.deepEqual(s.awaitingTest, ['q1']);
  assert.equal(s.studiedSinceTest, 1);
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q2' }); // 1 < 2，继续学
  s = LF.completeLearnStudy(s, constRng(0));
  assert.deepEqual(s.studied, ['q1', 'q2']);
  assert.deepEqual(s.awaitingTest, ['q2']);                     // q1 已被 withTestBlock 抽出池
  assert.equal(s.studiedSinceTest, 0);                          // 被 withTestBlock 重置
  assert.deepEqual(s.current, { kind: 'test', itemId: 'q1' });
  assert.equal(s.nextNewIndex, 2);
});
test('学 3 张卡后（studyGap=3）才进入测验', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3', 'q4'], constRng(0.9999)); // studyGap=3
  s = LF.completeLearnStudy(s, constRng(0.9999));
  assert.equal(s.current.kind, 'study');
  assert.equal(s.current.itemId, 'q2');
  s = LF.completeLearnStudy(s, constRng(0.9999));
  assert.equal(s.current.kind, 'study');
  assert.equal(s.current.itemId, 'q3');
  assert.equal(s.studiedSinceTest, 2);
  s = LF.completeLearnStudy(s, constRng(0.9999));
  assert.equal(s.current.kind, 'test'); // 第 3 张学完 → 弹测验
  assert.equal(s.studiedSinceTest, 0);
});
test('studied 去重（重复学同一词不重复计入）', () => {
  let s = LF.createLearnFlow(['q1', 'q2'], constRng(0)); // gap=2
  s = LF.completeLearnStudy(s, constRng(0));
  // 人为把 current 指回 q1（等价于被 relearn 重新发到 study 步）
  s = { ...s, current: { kind: 'study', itemId: 'q1' } };
  s = LF.completeLearnStudy(s, constRng(0));
  assert.deepEqual(s.studied, ['q1']);
});
test('awaitingTest 是「无条件追加」——同一个 id 可以重复进池（原文不去重）', () => {
  let s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  s = { ...s, awaitingTest: ['q1'], current: { kind: 'study', itemId: 'q1' } };
  s = LF.completeLearnStudy(s, constRng(0));
  assert.deepEqual(s.awaitingTest.slice(0, 1), ['q1']);
  assert.ok(s.awaitingTest.filter((x) => x === 'q1').length >= 2, 'awaitingTest 应允许重复 id');
});
test('current 不是 study 卡时抛错（文案与 L2032740 逐字一致）', () => {
  const s = { ...LF.createLearnFlow(['q1'], constRng(0)), current: null };
  assert.throws(() => LF.completeLearnStudy(s, constRng(0)), {
    name: 'Error',
    message: 'completeLearnStudy: current step is not a study card',
  });
  const t = { ...s, current: { kind: 'test', itemId: 'q1' } };
  assert.throws(() => LF.completeLearnStudy(t, constRng(0)), /not a study card/);
});

section('learnFlow — markLearnStudyKnown / unmarkLearnStudyKnown（L2032748 / L2032830）');
test('「认识」= studied 去重追加 + removed 追加 + **不动 studiedSinceTest**', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  s = LF.markLearnStudyKnown(s, constRng(0));
  assert.deepEqual(s.studied, ['q1']);
  assert.deepEqual(s.removed, ['q1']);
  assert.deepEqual(s.awaitingTest, []);      // 不进测验池
  assert.equal(s.studiedSinceTest, 0);       // 不推进「该弹测验」计数
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q2' });
});
test('「认识」不会被弹成测验题（即使 awaitingTest 为空也会跳过测验）', () => {
  let s = { ...LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0)), studiedSinceTest: 5, studyGap: 1 };
  s = LF.markLearnStudyKnown(s, constRng(0));
  assert.equal(s.current.kind, 'study');     // 无 awaitingTest → 走新卡
  assert.equal(s.current.itemId, 'q2');
});
test('「认识」断言：current 非 study 时抛错（L2032822）', () => {
  const s = { ...LF.createLearnFlow(['q1'], constRng(0)), current: { kind: 'test', itemId: 'q1' } };
  assert.throws(() => LF.markLearnStudyKnown(s, constRng(0)), {
    message: 'markLearnStudyKnown: current step is not a study card',
  });
});
test('Undo：current 非空且 removed 含该 id → 从 removed 移除并压入 relearn（不 advance）', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  s = LF.markLearnStudyKnown(s, constRng(0));
  assert.deepEqual(s.removed, ['q1']);
  const u = LF.unmarkLearnStudyKnown(s, 'q1');
  assert.deepEqual(u.removed, []);
  assert.deepEqual(u.relearn, ['q1']);
  assert.deepEqual(u.current, s.current);  // unmark 自己不调用 advance
  assert.notEqual(u, s);                   // 返回新对象
});
test('Undo 之后 relearn 会在下一次 advance 被当成 study 卡发出来', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  s = LF.markLearnStudyKnown(s, constRng(0));      // current → q2
  s = LF.unmarkLearnStudyKnown(s, 'q1');           // relearn=[q1]
  s = LF.advance(s, constRng(0));
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q1' });
  assert.deepEqual(s.relearn, []);
});
test('Undo 无效条件①：flow 已结束（current === null）时原样返回同一对象', () => {
  const s = {
    items: [], nextNewIndex: 0, current: null, studied: ['q1'], awaitingTest: [],
    relearn: [], testQueue: [], passed: [], removed: ['q1'], wrongCount: {},
    studiedSinceTest: 0, studyGap: 2,
  };
  assert.equal(LF.unmarkLearnStudyKnown(s, 'q1'), s); // === 同一引用
});
test('Undo 无效条件②：removed 里没有该 id 时原样返回同一对象', () => {
  const s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  assert.equal(LF.unmarkLearnStudyKnown(s, 'q9'), s);
});

section('learnFlow — completeLearnTest（L2032876）');
test('答对 → passed 追加，wrongCount 保持（不清零）', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  s = LF.completeLearnStudy(s, constRng(0)); // study q1
  s = LF.completeLearnStudy(s, constRng(0)); // study q2 → test q1
  assert.deepEqual(s.current, { kind: 'test', itemId: 'q1' });
  s = LF.completeLearnTest(s, true, constRng(0));
  assert.deepEqual(s.passed, ['q1']);
  assert.deepEqual(s.wrongCount, {});
  assert.equal(s.current.kind, 'study');           // 回到新卡
  assert.equal(s.current.itemId, 'q3');
});
test('答错（第 1 次）→ wrongCount=1，进 relearn，不入 passed/removed', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  s = LF.completeLearnStudy(s, constRng(0));
  s = LF.completeLearnStudy(s, constRng(0));
  s = LF.completeLearnTest(s, false, constRng(0));
  assert.deepEqual(s.wrongCount, { q1: 1 });
  assert.deepEqual(s.relearn, []);
  assert.deepEqual(s.passed, []);
  assert.deepEqual(s.removed, []);
  // advance 立刻把 relearn 里的词当 study 卡发出（所以 relearn 已被消费）
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q1' });
});
test('答错第 2 次 → wrongCount=2，仍进 relearn（不 removed）', () => {
  let s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  s = LF.completeLearnStudy(s, constRng(0)); // study q1
  s = LF.completeLearnStudy(s, constRng(0)); // study q2 → test q1
  s = LF.completeLearnTest(s, false, constRng(0)); // wrong 1 → relearn q1 → current study q1
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q1' });
  s = LF.completeLearnStudy(s, constRng(0)); // 重学 q1 → awaitingTest=[q2,q1]（studiedSinceTest=1 < gap）
  s = { ...s, studiedSinceTest: 9 };         // 强制下一次 advance 弹测验
  s = LF.advance(s, constRng(0));
  assert.equal(s.current.kind, 'test');
  s = LF.completeLearnTest(s, false, constRng(0)); // wrong 2
  assert.deepEqual(s.wrongCount, { q1: 2 });
  assert.deepEqual(s.removed, []);
});
test('答错第 3 次 → removed 追加（放弃该词，不再进 relearn）', () => {
  let s = {
    items: [], nextNewIndex: 0, current: { kind: 'test', itemId: 'q1' },
    studied: ['q1'], awaitingTest: [], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: { q1: 2 }, studiedSinceTest: 0, studyGap: 2,
  };
  s = LF.completeLearnTest(s, false, constRng(0));
  assert.deepEqual(s.wrongCount, { q1: 3 });
  assert.deepEqual(s.removed, ['q1']);
  assert.deepEqual(s.relearn, []);   // 不再重学
  assert.equal(s.current, null);     // 池空 + 无新卡 → flow 结束
});
test('wrongCount 是按 itemId 独立计数', () => {
  let s = {
    items: [], nextNewIndex: 0, current: { kind: 'test', itemId: 'q2' },
    studied: ['q1', 'q2'], awaitingTest: [], relearn: [], testQueue: [],
    passed: [], removed: [], wrongCount: { q1: 2 }, studiedSinceTest: 0, studyGap: 2,
  };
  s = LF.completeLearnTest(s, false, constRng(0));
  assert.deepEqual(s.wrongCount, { q1: 2, q2: 1 });
  assert.deepEqual(s.removed, []);
});
test('current 非 test 时抛错（文案 L2032987）', () => {
  const s = LF.createLearnFlow(['q1'], constRng(0)); // current = study
  assert.throws(() => LF.completeLearnTest(s, true, constRng(0)), {
    message: 'completeLearnTest: current step is not a test',
  });
});

/* ================================================================ *
 * 6. learnFlowIntroducedCount + 整轮跑通 + 不可变性
 * ================================================================ */
section('learnFlow — learnFlowIntroducedCount（L2032628）');
test('当前 study 卡还没被 studied 时 +1', () => {
  const s = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  assert.equal(s.studied.length, 0);
  assert.equal(LF.learnFlowIntroducedCount(s), 1);
});
test('当前卡已 studied / 当前是 test 卡 / current 为 null 时不加', () => {
  const base = LF.createLearnFlow(['q1', 'q2'], constRng(0));
  assert.equal(LF.learnFlowIntroducedCount({ ...base, studied: ['q1'] }), 1);
  assert.equal(LF.learnFlowIntroducedCount({ ...base, studied: ['q1', 'q2'] }), 2);
  assert.equal(LF.learnFlowIntroducedCount({ ...base, current: { kind: 'test', itemId: 'q1' }, studied: ['q1'] }), 1);
  assert.equal(LF.learnFlowIntroducedCount({ ...base, current: null, studied: ['q1'] }), 1);
});
test('学完 2 张、current 指向第 3 张未学卡时计数为 3', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3', 'q4'], constRng(0.9999)); // gap=3
  s = LF.completeLearnStudy(s, constRng(0.9999));
  s = LF.completeLearnStudy(s, constRng(0.9999));
  assert.deepEqual(s.current, { kind: 'study', itemId: 'q3' });
  assert.equal(LF.learnFlowIntroducedCount(s), 3);
});

section('learnFlow — 整轮模拟 & 纯函数性');
test('全部答对：每个 items 都进 passed，最终 current = null', () => {
  let s = LF.createLearnFlow(['q1', 'q2', 'q3', 'q4', 'q5'], seqRng([0.4, 0.1, 0.9, 0.35, 0.7]));
  for (let guard = 0; guard < 200; guard++) {
    if (s.current === null) break;
    s = s.current.kind === 'study'
      ? LF.completeLearnStudy(s, seqRng([0.4, 0.1, 0.9, 0.35, 0.7]))
      : LF.completeLearnTest(s, true, seqRng([0.4, 0.1, 9, 0.35, 0.7]));
  }
  assert.equal(s.current, null);
  assert.deepEqual([...s.passed].sort(), ['q1', 'q2', 'q3', 'q4', 'q5']);
  assert.deepEqual(s.removed, []);
  assert.deepEqual(s.awaitingTest, []);
  assert.deepEqual(s.testQueue, []);
});
test('答错 3 次的词最终进 removed 而不是 passed（一次通过的进入 passed）', () => {
  const items = ['q1', 'q2'];
  let s = LF.createLearnFlow(items, constRng(0)); // gap=2 → 学 2 张后测验
  let firstWrongItem = null;
  let n = 0;
  for (let guard = 0; guard < 300; guard++) {
    if (s.current === null) break;
    if (s.current.kind === 'study') {
      s = LF.completeLearnStudy(s, constRng(0));
    } else {
      if (firstWrongItem === null) firstWrongItem = s.current.itemId;
      const isFirst = s.current.itemId === firstWrongItem;
      s = LF.completeLearnTest(s, !isFirst, constRng(0)); // firstWrongItem 永远答错，另一个答对
      n++;
    }
  }
  assert.equal(s.current, null);
  assert.deepEqual(s.passed, ['q2']);
  assert.deepEqual(s.removed, [firstWrongItem]);
  assert.equal(s.wrongCount[firstWrongItem], 3);
});
test('每个迁移函数都不修改入参 state（浅冻结校验）', () => {
  const base = LF.createLearnFlow(['q1', 'q2', 'q3'], constRng(0));
  const snapshot = JSON.stringify(base);
  const rng = constRng(0);
  LF.advance(base, rng);
  LF.completeLearnStudy(base, rng);
  LF.markLearnStudyKnown(base, rng);
  LF.unmarkLearnStudyKnown(base, 'q1');
  assert.equal(JSON.stringify(base), snapshot);
  const testState = { ...base, current: { kind: 'test', itemId: 'q1' } };
  const snap2 = JSON.stringify(testState);
  LF.completeLearnTest(testState, false, rng);
  LF.completeLearnTest(testState, true, rng);
  assert.equal(JSON.stringify(testState), snap2);
});

/* ================================================================ *
 * 7. drill 队列（reviewQueue.js A 部分）
 * ================================================================ */
section('reviewQueue — drill 队列（module 7883，L1462414–L1462541）');
test('DRILL_MAX_RETRIES = 3，REVIEW_* 选项字面量（L1462542–L1462554）', () => {
  assert.equal(RQ.DRILL_MAX_RETRIES, 3);
  assert.deepEqual(RQ.REVIEW_SIZE_OPTIONS, ['10', '15', '20']);
  assert.deepEqual(RQ.REVIEW_MODE_OPTIONS, ['normal', 'drill']);
  assert.deepEqual(RQ.LEARN_ORDER_OPTIONS, ['sequential', 'shuffle']);
});
test('默认值 + 选项合法性判定（L1462357 / L1462365 / L1462395）', () => {
  assert.equal(RQ.DEFAULT_REVIEW_SIZE, '10');
  assert.equal(RQ.DEFAULT_REVIEW_MODE, 'normal');
  assert.equal(RQ.DEFAULT_LEARN_ORDER, 'sequential');
  assert.equal(RQ.isReviewSizeOption('15'), true);
  assert.equal(RQ.isReviewSizeOption('25'), false);
  assert.equal(RQ.isReviewModeOption('drill'), true);
  assert.equal(RQ.isReviewModeOption('normal'), true);
  assert.equal(RQ.isReviewModeOption('DRILL'), false);
  assert.equal(RQ.isLearnOrderOption('shuffle'), true);
  assert.equal(RQ.isLearnOrderOption('random'), false);
});
test('createDrillQueue → {carry:[], retries:Map, exhausted:false}', () => {
  const q = RQ.createDrillQueue();
  assert.deepEqual(q.carry, []);
  assert.ok(q.retries instanceof Map);
  assert.equal(q.retries.size, 0);
  assert.equal(q.exhausted, false);
});
test('isDrillRetry 只在 retries 命中时为 true', () => {
  const q = RQ.createDrillQueue();
  assert.equal(RQ.isDrillRetry(q, 'A'), false);
  assert.equal(RQ.isDrillRetry(RQ.drillAnswerWrong(q, 'A'), 'A'), true);
  assert.equal(RQ.isDrillRetry(RQ.drillAnswerWrong(q, 'A'), 'B'), false);
});
test('drillAnswerWrong：retries 计数 +1、carry 追加，且不改动原对象', () => {
  const q0 = RQ.createDrillQueue();
  const q1 = RQ.drillAnswerWrong(q0, 'A');
  assert.equal(q1.retries.get('A'), 1);
  assert.deepEqual(q1.carry, ['A']);
  assert.equal(q0.retries.size, 0);     // 原队列未被改
  assert.deepEqual(q0.carry, []);
  const q2 = RQ.drillAnswerWrong(q1, 'A');
  assert.equal(q2.retries.get('A'), 2);
  assert.deepEqual(q2.carry, ['A', 'A']); // 原文不去重
  assert.equal(q1.retries.get('A'), 1);   // q1 仍为 1
});
test('重试上限 3：第 4 次答错时不入 carry，并原样返回同一个对象', () => {
  let q = RQ.createDrillQueue();
  q = RQ.drillAnswerWrong(q, 'A'); // 1
  q = RQ.drillAnswerWrong(q, 'A'); // 2
  q = RQ.drillAnswerWrong(q, 'A'); // 3
  assert.equal(q.retries.get('A'), 3);
  assert.equal(q.carry.length, 3);
  const q4 = RQ.drillAnswerWrong(q, 'A'); // n=3 >= 3 → 放弃
  assert.equal(q4, q);                    // 同一个引用
  assert.equal(q4.retries.get('A'), 3);
  assert.equal(q4.carry.length, 3);
});
test('不同题各自独立计数（B 从 0 开始）', () => {
  let q = RQ.createDrillQueue();
  q = RQ.drillAnswerWrong(q, 'A');
  q = RQ.drillAnswerWrong(q, 'B');
  assert.equal(q.retries.get('A'), 1);
  assert.equal(q.retries.get('B'), 1);
  assert.deepEqual(q.carry, ['A', 'B']);
});
test('drillNextChunk（拉不到新片）：exhausted=true，只补 carry，carry 清空', () => {
  let q = RQ.createDrillQueue();
  q = RQ.drillAnswerWrong(q, 'A');
  q = RQ.drillAnswerWrong(q, 'B');
  const { state, append } = RQ.drillNextChunk(q, null);
  assert.deepEqual(append, ['A', 'B']);
  assert.deepEqual(state.carry, []);
  assert.equal(state.exhausted, true);
  assert.equal(state.retries.get('A'), 1); // retries 保留
  const r2 = RQ.drillNextChunk(q, []);
  assert.deepEqual(r2.append, ['A', 'B']);
  assert.equal(r2.state.exhausted, true);
});
test('drillNextChunk（有新片）：新题在前、错题穿插在后；exhausted 保持 false', () => {
  let q = RQ.createDrillQueue();
  q = RQ.drillAnswerWrong(q, 'A');
  const { state, append } = RQ.drillNextChunk(q, ['N1', 'N2']);
  assert.deepEqual(append, ['N1', 'N2', 'A']); // 新题在前
  assert.deepEqual(state.carry, []);
  assert.equal(state.exhausted, false);
  assert.equal(state.retries.get('A'), 1);
});
test('drillNextChunk 不改动入参队列；连续两片时 carry 逐片清空', () => {
  let q = RQ.createDrillQueue();
  q = RQ.drillAnswerWrong(q, 'A');
  const c1 = RQ.drillNextChunk(q, ['N1']);
  assert.deepEqual(q.carry, ['A']);                 // 入参未变
  let s1 = c1.state;
  s1 = RQ.drillAnswerWrong(s1, 'N1');               // 新片里的题答错
  const c2 = RQ.drillNextChunk(s1, ['N2']);
  assert.deepEqual(c2.append, ['N2', 'N1']);        // 上一片的 carry 只带一片
  assert.deepEqual(c2.state.carry, []);
});

/* ================================================================ *
 * 8. 普通模式：重练轮 / 闸门（reviewQueue.js B 部分）
 * ================================================================ */
section('reviewQueue — 本地重练轮 retryRound<3（L2027774–L2027877）');
test('无错题 → 直接结算', () => {
  assert.deepEqual(RQ.reviewRoundDecision({ wrongCount: 0, retryRound: 0 }), {
    action: 'complete', reason: 'no-wrong', nextRetryRound: 0,
  });
});
test('retryRound=0 且有错题 → 弹「重练错题」确认框（不直接开新轮）', () => {
  assert.deepEqual(RQ.reviewRoundDecision({ wrongCount: 2, retryRound: 0 }), {
    action: 'prompt', reason: 'ask-local-retry', nextRetryRound: 0,
  });
});
test('retryRound=1/2 且有错题 → 本地开新一轮，retryRound+1', () => {
  assert.deepEqual(RQ.reviewRoundDecision({ wrongCount: 1, retryRound: 1 }), {
    action: 'retry', reason: 'local-retry-round', nextRetryRound: 2,
  });
  assert.deepEqual(RQ.reviewRoundDecision({ wrongCount: 1, retryRound: 2 }), {
    action: 'retry', reason: 'local-retry-round', nextRetryRound: 3,
  });
});
test('retryRound=3（到上限）→ 结算，不再开新轮', () => {
  assert.deepEqual(RQ.reviewRoundDecision({ wrongCount: 1, retryRound: 3 }), {
    action: 'complete', reason: 'retry-rounds-exhausted', nextRetryRound: 3,
  });
});
test('从 retryRound=0 起连续「有错题」：1 次提示 + 2 次自动重练，retryRound=3 时结算（共 4 轮呈现）', () => {
  let retryRound = 0;
  const trace = [];
  for (let i = 0; i < 6; i++) {
    const d = RQ.reviewRoundDecision({ wrongCount: 1, retryRound });
    trace.push(d.action);
    if (d.action === 'complete') break;
    if (d.action === 'retry') retryRound = d.nextRetryRound;
    else retryRound = retryRound + 1; // confirmLocalRetry 也是 retryRound+1
  }
  // 总呈现轮数 = 初轮(retryRound=0) + 3 个重练轮；retryRound 到 3 后第 4 轮结束即结算
  assert.deepEqual(trace, ['prompt', 'retry', 'retry', 'complete']);
});
test('localRetryState：questions=错题集、index=0、answered=false、retryRound+1、wrongList 清空', () => {
  const qs = [{ id: 'q1' }, { id: 'q2' }];
  assert.deepEqual(RQ.localRetryState({ questions: qs, retryRound: 0 }), {
    questions: qs, index: 0, answered: false, retryRound: 1, wrongList: [],
  });
  assert.deepEqual(RQ.localRetryState({ questions: [], retryRound: 2 }), {
    questions: [], index: 0, answered: false, retryRound: 3, wrongList: [],
  });
});
test('endStudy：关闭弹窗 + 结算', () => {
  assert.deepEqual(RQ.endStudy(), { localRetryPrompt: false, completed: true, tracked: 'session_completed' });
});

section('reviewQueue — 上报四道闸门（L2026288–L2026327）');
const QM = { q1: { wordId: 'w1', isNewWord: false }, q2: { wordId: 'w2', isNewWord: true, senseKey: 's2' } };
test('① 当前题不存在 → 不上报', () => {
  assert.deepEqual(
    RQ.shouldSyncProgress({ currentQuestion: null, retryRound: 0, drillQueue: null, questionMeta: QM, sessionId: 'S', isCorrect: true, timeSpent: 5 }),
    { sync: false, gate: 'no-current-question' }
  );
});
test('② 本地重练轮（retryRound !== 0）→ 不上报', () => {
  assert.deepEqual(
    RQ.shouldSyncProgress({ currentQuestion: { id: 'q1' }, retryRound: 1, drillQueue: null, questionMeta: QM, sessionId: 'S', isCorrect: true, timeSpent: 5 }),
    { sync: false, gate: 'local-retry-round' }
  );
});
test('③ drill 重试题 → 不上报', () => {
  let dq = RQ.createDrillQueue();
  dq = RQ.drillAnswerWrong(dq, 'q1');
  assert.deepEqual(
    RQ.shouldSyncProgress({ currentQuestion: { id: 'q1' }, retryRound: 0, drillQueue: dq, questionMeta: QM, sessionId: 'S', isCorrect: true, timeSpent: 5 }),
    { sync: false, gate: 'drill-retry' }
  );
});
test('④ questionMeta 缺失 → 不上报（原文此处 warn "questionMeta not found for progress sync"）', () => {
  assert.deepEqual(
    RQ.shouldSyncProgress({ currentQuestion: { id: 'qX' }, retryRound: 0, drillQueue: null, questionMeta: QM, sessionId: 'S', isCorrect: true, timeSpent: 5 }),
    { sync: false, gate: 'missing-question-meta' }
  );
});
test('四道闸门全过 → payload 字段与 L2026395–L2026414 一致', () => {
  const r = RQ.shouldSyncProgress({
    currentQuestion: { id: 'q1' }, retryRound: 0, drillQueue: RQ.createDrillQueue(),
    questionMeta: QM, sessionId: 'S', isCorrect: false, timeSpent: 1234,
  });
  assert.equal(r.sync, true);
  assert.deepEqual(r.payload, {
    sessionId: 'S', globalWordId: 'w1', isCorrect: false, timeSpent: 1234, isNewWord: false,
  });
  assert.equal('senseKey' in r.payload, false); // 无 senseKey 时不带该字段
});
test('meta 带 senseKey 时 payload 追加 senseKey', () => {
  const r = RQ.shouldSyncProgress({
    currentQuestion: { id: 'q2' }, retryRound: 0, drillQueue: null,
    questionMeta: QM, sessionId: 'S', isCorrect: true, timeSpent: 10,
  });
  assert.deepEqual(r.payload, {
    sessionId: 'S', globalWordId: 'w2', isCorrect: true, timeSpent: 10, isNewWord: true, senseKey: 's2',
  });
});
test('本地计分：drill 重试题不计分，普通题计分（L2026240）', () => {
  let dq = RQ.createDrillQueue();
  assert.equal(RQ.countsTowardScore(dq, 'q1'), true);
  dq = RQ.drillAnswerWrong(dq, 'q1');
  assert.equal(RQ.countsTowardScore(dq, 'q1'), false);
  assert.equal(RQ.countsTowardScore(dq, 'q2'), true);
  assert.equal(RQ.countsTowardScore(null, 'q1'), true); // 普通模式
});
test('filterWrongList：按 questionMeta.wordId + seen 集合过滤（slot118 语义 ASSUMPTION）', () => {
  const list = [{ id: 'q1' }, { id: 'q2' }, { id: 'qX' }];
  assert.deepEqual(RQ.filterWrongList(list, QM), [{ id: 'q1' }, { id: 'q2' }, { id: 'qX' }]);
  assert.deepEqual(RQ.filterWrongList(list, QM, new Set(['w1'])), [{ id: 'q2' }, { id: 'qX' }]);
  assert.deepEqual(RQ.filterWrongList(list, undefined), list.map((q) => q)); // 无 meta → !wordId 全留
});

/* ================================================================ *
 * 9. 判分纯函数（grading.js）
 * ================================================================ */
section('grading — arraysMatchExact（L1939030）');
test('长度不同 → false', () => {
  assert.equal(GR.arraysMatchExact(['a'], ['a', 'b']), false);
});
test('顺序不同 → false', () => {
  assert.equal(GR.arraysMatchExact(['a', 'b'], ['b', 'a']), false);
});
test('严格相等（"1" !== 1），相同则 true', () => {
  assert.equal(GR.arraysMatchExact([1], ['1']), false);
  assert.equal(GR.arraysMatchExact(['a', 'b'], ['a', 'b']), true);
  assert.equal(GR.arraysMatchExact([], []), true);
});

section('grading — checkSelectionAnswer（L1939065）');
const OPTIONS = [
  { id: 'o1', isCorrect: false, text: { zh: '错' } },
  { id: 'o2', isCorrect: true, text: { zh: '对' } },
  { id: 'o3', isCorrect: false, text: { zh: '错2' } },
];
test('选中正确项 → isCorrect true，并返回 correctOption', () => {
  const r = GR.checkSelectionAnswer('o2', OPTIONS);
  assert.equal(r.isCorrect, true);
  assert.equal(r.correctOption.id, 'o2');
});
test('选中错误项 → isCorrect false，仍返回 correctOption', () => {
  const r = GR.checkSelectionAnswer('o1', OPTIONS);
  assert.equal(r.isCorrect, false);
  assert.equal(r.correctOption.id, 'o2');
});
test('selectedId 不在选项里 → isCorrect false（不是 undefined），correctOption 仍可用', () => {
  const r = GR.checkSelectionAnswer('nope', OPTIONS);
  assert.equal(r.isCorrect, false);
  assert.equal(r.correctOption.id, 'o2');
});
test('选项存在但没有 isCorrect 字段 → 归为 false；无正确选项时 correctOption 为 undefined', () => {
  const r = GR.checkSelectionAnswer('x', [{ id: 'x' }]);
  assert.equal(r.isCorrect, false);
  assert.equal(r.correctOption, undefined);
});
test('完全信服务端 isCorrect（文本相同也不影响判定）', () => {
  const opts = [
    { id: 'a', isCorrect: true, text: 'สวัสดี' },
    { id: 'b', isCorrect: false, text: 'สวัสดี' },
  ];
  assert.equal(GR.checkSelectionAnswer('b', opts).isCorrect, false);
});

section('grading — normalizeThaiText（L1939160）');
test('NFC 归一：NFD 形态与 NFC 形态归一到同一结果', () => {
  const nfc = 'น้ำ'.normalize('NFC');
  const nfd = 'น้ำ'.normalize('NFD');
  assert.equal(GR.normalizeThaiText(nfd), GR.normalizeThaiText(nfc));
});
test('SARA AM 归一：◌ํ + า（U+0E4D U+0E32）→ ำ（U+0E33）', () => {
  assert.equal(GR.normalizeThaiText('ก\u0E4D\u0E32'), 'กำ');
  assert.equal(GR.normalizeThaiText('น\u0E4D\u0E32'), 'นำ');
});
test('去零宽字符（U+200B–U+200F、U+2060、U+FEFF）', () => {
  assert.equal(GR.normalizeThaiText('\u200Bสวัสดี\uFEFF'), 'สวัสดี');
  assert.equal(GR.normalizeThaiText('ก\u2060ข'), 'กข');
  assert.equal(GR.normalizeThaiText('\u200E\u200Fสวัสดี'), 'สวัสดี');
});
test('空白折叠 + trim', () => {
  assert.equal(GR.normalizeThaiText('  สวัสดี   ครับ\t\n'), 'สวัสดี ครับ');
  assert.equal(GR.normalizeThaiText('\u00A0'), ''); // NBSP 属于 \s
});
test('不改变内容本身（不删声调符号、不改大小写）', () => {
  assert.equal(GR.normalizeThaiText('ที่'), 'ที่');
  assert.equal(GR.normalizeThaiText('ABC'), 'ABC');
});

section('grading — checkWriteAnswer（L1939105）');
test('归一化后相等 → true（含 SARA AM / 零宽 / 多余空格差异）', () => {
  assert.equal(GR.checkWriteAnswer('กำ', 'ก\u0E4D\u0E32'), true);
  assert.equal(GR.checkWriteAnswer('  สวัสดี  ', 'สวัสดี'), true);
  assert.equal(GR.checkWriteAnswer('สวัสดี\u200Bครับ', 'สวัสดีครับ'), true); // 零宽被删，不产生空格
});
test('内容不同 → false；严格相等不做模糊匹配', () => {
  assert.equal(GR.checkWriteAnswer('สวัสดี', 'สวัสดีครับ'), false);
  assert.equal(GR.checkWriteAnswer('abc', 'ABC'), false);
  assert.equal(GR.checkWriteAnswer('', 'ก'), false);
});

section('grading — checkSyllableOrder / checkWordBoundary（L1939119 / L1939128）');
test('checkSyllableOrder：chip 文本数组与 pieces 严格顺序相等', () => {
  const pieces = ['สวัส', 'ดี', 'ครับ'];
  assert.equal(GR.checkSyllableOrder(['สวัส', 'ดี', 'ครับ'], pieces), true);
  assert.equal(GR.checkSyllableOrder(['ดี', 'สวัส', 'ครับ'], pieces), false); // 顺序错
  assert.equal(GR.checkSyllableOrder(['สวัส', 'ดี'], pieces), false);         // 少一块
  assert.equal(GR.checkSyllableOrder([], []), true);
});
test('checkSyllableOrder 不做归一化（与 checkWriteAnswer 的区别）', () => {
  assert.equal(GR.checkSyllableOrder(['กำ'], ['ก\u0E4D\u0E32']), false);
});
test('checkWordBoundary：切分点数组严格顺序相等', () => {
  const correctSplit = ['สวัส', 'ดี', 'ครับ'];
  assert.equal(GR.checkWordBoundary(['สวัส', 'ดี', 'ครับ'], correctSplit), true);
  assert.equal(GR.checkWordBoundary(['สวัสดี', 'ครับ'], correctSplit), false);
  assert.equal(GR.checkWordBoundary([], correctSplit), false);
});

/* ================================================================ *
 * 汇总
 * ================================================================ */
console.log('\n────────────────────────────────────────');
console.log(`通过 ${pass} 项，失败 ${failures.length} 项`);
if (failures.length) {
  for (const f of failures) {
    console.log('\nFAILED: ' + f.name);
    console.log(f.e && f.e.stack ? f.e.stack : String(f.e));
  }
  process.exit(1);
}
console.log('全部通过 ✔');
