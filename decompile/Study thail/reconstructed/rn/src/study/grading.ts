/**
 * grading.ts — 判分纯函数 + 泰文归一化 + 预期答案派生（客户端本地判分）
 *
 * 来源：
 *   mod 8731（L1939027–L1939148）判分纯函数
 *   mod 8732（L1939152–L1939185）normalizeThaiText
 *   mod 8733（L1939190–L1939330）expectedToneV3（声调判定查表）
 *   mod 8730（L1938199–L1938551）deriveExpectedAnswer（**只实现文档已确证的分支**，见文件末尾）
 *
 * 客户端判分全貌（R6_types/QUESTION_TYPES.md §3）：
 *   (a) 选择题 / 对话应答：**信服务端 `option.isCorrect`**，不在端上比文本
 *   (b) 书写 / 填空 / 口语：泰文归一化后**严格相等**
 *   (c) 拼词 / 音节拼装 / 词边界：数组**严格顺序相等**
 *   (d) 手写笔迹：DTW/角度/曲率打分（mod 8752–8754，**本文件不覆盖**，见 WritingCheckQuestion.tsx）
 */

import { ChoiceOption, Question, QuestionType } from './types';

/* ------------------------------------------------------------------ *
 * 归一化
 * ------------------------------------------------------------------ */

/**
 * normalizeThaiText — L1939160–L1939185（mod 8732）
 *   s.normalize('NFC')
 *    .replace(/\u0E4D\u0E32/g, 'ำ')            // ◌ํ + า → SARA AM
 *    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '') // 去零宽
 *    .replace(/\s+/g, ' ')                       // 空白折叠
 *    .trim()
 * 正则字面量与执行顺序均照抄原文（L1939162 / L1939180）。
 */
export function normalizeThaiText(s: string): string {
  return String(s)
    .normalize('NFC')
    .replace(/\u0E4D\u0E32/g, '\u0E33') // 'ำ'
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * normalizeForSpeech — L1938156（mod 8730）
 * ⚠ **未确认**：函数体未被逐行读到（QUESTION_TYPES.md §6.5 明确标「疑为委托，待读」）。
 *   这里退化为 normalizeThaiText，行为等价的前提是「口语归一化 = 泰文归一化」。
 */
export function normalizeForSpeech(s: string): string {
  return normalizeThaiText(s);
}

/* ------------------------------------------------------------------ *
 * 判分纯函数（mod 8731）
 * ------------------------------------------------------------------ */

/**
 * arraysMatchExact — L1939030–L1939063
 * a.length !== b.length → false；否则逐项 `===`（不做归一化）
 */
export function arraysMatchExact(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

export interface SelectionAnswerResult {
  isCorrect: boolean;
  /** 找不到时为 undefined（原文如此，不是 null） */
  correctOption: ChoiceOption | undefined;
}

/**
 * checkSelectionAnswer — L1939065–L1939102
 * isCorrect = options.find(o => o.id === selectedId)?.isCorrect ?? false
 * 原文用宽松判空：选项不存在、或选项没有 isCorrect 字段时归为 false（不是 undefined）。
 */
export function checkSelectionAnswer(
  selectedId: string | null | undefined,
  options: ChoiceOption[],
): SelectionAnswerResult {
  const selected = options.find((o) => o.id === selectedId);
  const correctOption = options.find((o) => o.isCorrect);
  const isCorrect = selected?.isCorrect ?? false;
  return { isCorrect, correctOption };
}

/** checkWriteAnswer — L1939105–L1939117：normalizeThaiText(input) === normalizeThaiText(expected) */
export function checkWriteAnswer(input: string, expected: string): boolean {
  return normalizeThaiText(input) === normalizeThaiText(expected);
}

/**
 * checkSyllableOrder — L1939119–L1939126：原文就是 arraysMatchExact 的薄包装。
 * AssembleQuestion（音节拼装 / 拼句）用它比较 chip 的**文本数组**与 `question.pieces`。
 */
export function checkSyllableOrder(selected: readonly string[], expected: readonly string[]): boolean {
  return arraysMatchExact(selected, expected);
}

/**
 * checkWordBoundary — L1939128–L1939135：同样是 arraysMatchExact。
 * 用户点出的切分结果（词片数组）vs `question.boundary.correctSplit`。
 */
export function checkWordBoundary(userSplits: readonly string[], correctSplit: readonly string[]): boolean {
  return arraysMatchExact(userSplits, correctSplit);
}

/* ------------------------------------------------------------------ *
 * 口语判分（mod 8730，L1938914–L1938963）
 * ------------------------------------------------------------------ */

/**
 * isSpeechTextMatch(spoken, expected) — L1938914–L1938924
 * 原文：`checkWriteAnswer(normalizeForSpeech(a), normalizeForSpeech(b))`
 * → ASR 文本归一化后与 expected 泰文严格相等（客户端**没有**相似度阈值）。
 */
export function isSpeechTextMatch(spoken: string, expected: string): boolean {
  return checkWriteAnswer(normalizeForSpeech(spoken), normalizeForSpeech(expected));
}

export type SpeechScoreBasis = 'accuracy' | 'fluency' | string;

/**
 * speechFeedbackText 的三分判定 — L1938927–L1938963
 *   passed                                   → 'passed'
 *   textMatched && scoreBasis !== 'accuracy'  → 'textRightScoreLow'
 *   scoreBasis === 'accuracy'                 → 'textRightAccuracyLow'
 * 说明：**「文本对但发音分数低」也算对（只是提示）**。
 */
export function speechFeedbackKind(input: {
  passed: boolean;
  textMatched: boolean;
  scoreBasis?: SpeechScoreBasis;
}): 'passed' | 'textRightScoreLow' | 'textRightAccuracyLow' | 'failed' {
  if (input.passed) return 'passed';
  if (input.textMatched && input.scoreBasis !== 'accuracy') return 'textRightScoreLow';
  if (input.scoreBasis === 'accuracy') return 'textRightAccuracyLow';
  return 'failed';
}

/* ------------------------------------------------------------------ *
 * 声调判定（mod 8733，L1939190–L1939330）
 * ------------------------------------------------------------------ */

export type ThaiTone = 'mid' | 'low' | 'falling' | 'high' | 'rising';
/** 辅音类：原文用 A/B/C 三组标记（R6 §3.3 表） */
export type ConsonantClass = 'A' | 'B' | 'C';
export type ToneMark = 'mai-ek' | 'mai-tho' | 'mai-tri' | 'mai-chattawa' | null;

/**
 * expectedToneV3({mark, liveDead, initialClass, vowelLength}) — L1939190–L1939330
 * 带调号 → 查表
 *   B: mai-ek→low, mai-tho→falling, mai-tri→high, mai-chattawa→rising
 *   A: mai-ek→low, mai-tho→falling
 *   C: mai-ek→falling, mai-tho→high
 * 无调号 → live: B→mid, A→rising, C→mid
 *          dead: C 且短元音→high / 长元音→falling；其它→low
 * 不可判 → null
 */
export function expectedToneV3(input: {
  mark: ToneMark;
  liveDead: 'live' | 'dead';
  initialClass: ConsonantClass;
  vowelLength: 'short' | 'long';
}): ThaiTone | null {
  const { mark, liveDead, initialClass, vowelLength } = input;

  if (mark) {
    const table: Record<ConsonantClass, Partial<Record<'mai-ek' | 'mai-tho' | 'mai-tri' | 'mai-chattawa', ThaiTone>>> = {
      B: { 'mai-ek': 'low', 'mai-tho': 'falling', 'mai-tri': 'high', 'mai-chattawa': 'rising' },
      A: { 'mai-ek': 'low', 'mai-tho': 'falling' },
      C: { 'mai-ek': 'falling', 'mai-tho': 'high' },
    };
    return table[initialClass]?.[mark] ?? null;
  }

  if (liveDead === 'live') {
    if (initialClass === 'B') return 'mid';
    if (initialClass === 'A') return 'rising';
    if (initialClass === 'C') return 'mid';
    return null;
  }

  // dead
  if (initialClass === 'C') return vowelLength === 'short' ? 'high' : 'falling';
  return 'low';
}

/* ------------------------------------------------------------------ *
 * 预期答案派生（mod 8730，L1938199–L1938551）—— **部分实现**
 * ------------------------------------------------------------------ */

/** 取选项文本：`option.text[locale]` 或 `option.thai`（R6 §3.2 case 993） */
export function optionText(option: ChoiceOption | undefined, locale: string): string | null {
  if (!option) return null;
  const t = option.text;
  if (typeof t === 'string') return t;
  if (t && typeof t === 'object' && typeof t[locale] === 'string') return t[locale];
  if (typeof option.thai === 'string') return option.thai;
  return null;
}

/**
 * deriveExpectedAnswer 的**文本部分**（用于反馈展示 / 朗读 / 口语比对基准）。
 * 只覆盖 R6_types §3.2 表里被逐字读到的分支；其它返回 null（标「未确认」）：
 *   - 7 个 choice 家族 + dialogue_reply：正确选项文本
 *   - matching：原文返回文案 key（不是答案文本）→ null
 *   - assemble_thai / assemble_audio：需要句子池 → null
 *   - assemble_word：pieces.join('')
 *   - sentence_cloze：blank.thai
 *   - word_boundary：boundary.correctSplit.join(' / ')
 *   - writing_check：character.letter
 *   - speech_repeat：需要 trainerParagraph / 词汇池 / 短语池 / 句子池；此处仅在 question.expected 存在时返回（未确认）
 *   - audio_to_number / meaning_to_writing：question.expected
 *   - tone_decision：`thai → 调名`（需要 vocab.thai，此处读 question.thai，未确认）
 */
export function deriveExpectedAnswerText(
  question: Question,
  locale: string,
  options?: { toneLabelOf?: (tone: string) => string },
): string | null {
  const type: QuestionType = question.type;

  switch (type) {
    case 'thai_to_meaning':
    case 'meaning_to_thai':
    case 'audio_to_thai':
    case 'audio_to_tone':
    case 'concept_choice':
    case 'sentence_to_meaning':
    case 'dialogue_reply': {
      const correct = (question.options ?? []).find((o) => o.isCorrect);
      return optionText(correct, locale);
    }
    case 'matching':
      return null;
    case 'assemble_word':
      return (question.pieces ?? []).join('');
    case 'assemble_thai':
    case 'assemble_audio':
      return null;
    case 'sentence_cloze':
      return question.blank?.thai ?? null;
    case 'word_boundary':
      return question.boundary ? question.boundary.correctSplit.join(' / ') : null;
    case 'writing_check':
      return question.character?.letter ?? null;
    case 'audio_to_number':
    case 'meaning_to_writing':
      return question.expected ?? null;
    case 'speech_repeat':
      return question.expected ?? null;
    case 'tone_decision': {
      const thai = typeof question.thai === 'string' ? question.thai : null;
      const tone = question.decision?.tone;
      if (!thai || !tone) return null;
      const label = options?.toneLabelOf ? options.toneLabelOf(tone) : tone;
      return `${thai} → ${label}`;
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ *
 * 义项文本的防御式取值（义项字段名未确认，见 types.ts Sense）
 * ------------------------------------------------------------------ */

/** 从 senses[] 里挑第一个能用的释义文本；只用于学卡展示，不参与判分 */
export function pickSenseText(sense: unknown, locale: string): string | null {
  if (!sense || typeof sense !== 'object') return null;
  const s = sense as Record<string, unknown>;
  const candidates = [s[locale], s.meaning, s.translation, s.definition, s.text, s.zh, s.en];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) return c;
    if (c && typeof c === 'object') {
      const obj = c as Record<string, unknown>;
      const v = obj[locale] ?? obj.en ?? obj.zh;
      if (typeof v === 'string' && v.trim().length > 0) return v;
    }
  }
  return null;
}
