'use strict';
/**
 * grading.js — 判分纯函数 **参考实现**
 *
 * 来源：decompiled.js module 8731（L1939027–L1939148，判分）与 module 8732（L1939152–L1939185，
 * normalizeThaiText）。逐行对译，行为与原文一致。
 * 各函数 definition 行：arraysMatchExact L1939030 / checkSelectionAnswer L1939065 /
 * checkWriteAnswer L1939105 / checkSyllableOrder L1939119 / checkWordBoundary L1939128 /
 * normalizeThaiText L1939160。
 *
 * 原文结构说明：mod 8731 依赖 mod 8732（`_closure1_slot0 = 8732 的 normalizeThaiText`，
 * 见 L1939145–L1939152 的 `r1 = a6[0]; _closure1_slot0 = r1.bind(...)(r3)`）。
 * `checkSyllableOrder` / `checkWordBoundary` 在原文里就是指向 `_closure1_slot1`
 * （= arraysMatchExact，L1939042 赋值）的**薄包装**，没有独立逻辑。
 *
 * 客户端判分全貌（R6_types/QUESTION_TYPES.md §3）：
 *   - 选择题：**信服务端 `option.isCorrect`**，不在端上比文本（checkSelectionAnswer）
 *   - 书写/口语：归一化后**严格相等**（checkWriteAnswer）
 *   - 拼词/音节拼装/词边界：数组**严格顺序相等**（checkSyllableOrder / checkWordBoundary）
 *   - 手写笔迹（DTW/scoreStroke）、声调判定（expectedToneV3）、配对（MatchingQuestionV3）
 *     属另外的模块，本文件不覆盖（见 README「未覆盖」）。
 */

/**
 * normalizeThaiText — L1939160–L1939185（mod 8732）
 *   s.normalize('NFC')
 *    .replace(/\u0E4D\u0E32/g, 'ำ')            // ◌ํ + า → SARA AM
 *    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '') // 去零宽
 *    .replace(/\s+/g, ' ')                       // 空白折叠
 *    .trim()
 * 正则字面量与执行顺序均照抄原文（L1939162 / L1939180）。
 */
function normalizeThaiText(s) {
  return String(s)
    .normalize('NFC')
    .replace(/\u0E4D\u0E32/g, '\u0E33') // 'ำ'
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * arraysMatchExact — L1939030–L1939063（mod 8731）
 *   a.length !== b.length → false
 *   否则 a.every((v, i) => v === b[i])   // 逐项严格相等（===，不做归一化）
 */
function arraysMatchExact(a, b) {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

/**
 * checkSelectionAnswer — L1939065–L1939102（mod 8731）
 *   {
 *     isCorrect:     options.find(o => o.id === selectedId)?.isCorrect ?? false,
 *     correctOption: options.find(o => o.isCorrect),
 *   }
 * 原文用的是 `== null` 宽松判空（L1939080/L1939091 区）：选项不存在、或选项里没有 isCorrect
 * 字段（undefined/null）时 isCorrect 归为 `false`（不是 undefined）。
 * `correctOption` 找不到时是 `undefined`（不是 null）。
 */
function checkSelectionAnswer(selectedId, options) {
  const selected = options.find((o) => o.id === selectedId);   // L1939068 区
  const correctOption = options.find((o) => o.isCorrect);      // L1939078 区
  const isCorrect = selected?.isCorrect ?? false;              // L1939085–L1939095
  return { isCorrect, correctOption };
}

/**
 * checkWriteAnswer — L1939105–L1939117（mod 8731）
 *   normalizeThaiText(input) === normalizeThaiText(expected)
 * 口语题（isSpeechTextMatch，L1938914）也是走这个函数（入参先过 normalizeForSpeech）。
 */
function checkWriteAnswer(input, expected) {
  return normalizeThaiText(input) === normalizeThaiText(expected);
}

/**
 * checkSyllableOrder — L1939119–L1939126（mod 8731）
 * 原文就是 arraysMatchExact（`_closure1_slot1.bind(undefined, a, b)`，无额外逻辑）。
 * AssembleQuestion（音节拼装 / 拼句）用它比较 chip 的**文本数组**与 `question.pieces`
 * （组件自带一份等价的 arraysEqual，L1944796–L1944820；见 QUESTION_TYPES.md §7.3）。
 */
function checkSyllableOrder(selected, expected) {
  return arraysMatchExact(selected, expected);
}

/**
 * checkWordBoundary — L1939128–L1939135（mod 8731）
 * 同上是 arraysMatchExact：用户点出的切分点数组 vs `question.boundary.correctSplit`。
 */
function checkWordBoundary(userSplits, correctSplit) {
  return arraysMatchExact(userSplits, correctSplit);
}

module.exports = {
  normalizeThaiText,
  arraysMatchExact,
  checkSelectionAnswer,
  checkWriteAnswer,
  checkSyllableOrder,
  checkWordBoundary,
};
