/**
 * questionRegistry.ts — COURSE_V3_QUESTION_REGISTRY（18 种 snake_case 题型 → 组件）
 *
 * 证据：R6_types/QUESTION_TYPES.md §2（注册表构建 mod 8729，decompiled.js L1938056–L1938085；
 *       SINGLE_ATTEMPT_TYPES 集合 L1938086–L1938090）。
 *
 * 原注册表的用法（QuestionCardV3，L1937231–1944）：
 *   const Card = COURSE_V3_QUESTION_REGISTRY[question.type];
 *   if (!Card) contractViolation('mobile question.type 未注册题型组件', {questionType, questionId});
 * 未注册的 type **不渲染、不上报**。
 *
 * ⚠ 已知缺口（R6 §2.1 / §6.1）：注册表里**没有** `audio_to_meaning` / `audio_to_chinese`，
 *   若服务端给 study 下发该值会走 contractViolation。study 的 6 个题型名（`study:questionTypes.*`）
 *   只是 focus 路由参数与标题文案，**不是** question.type 取值。
 */
import type { ComponentType } from 'react';
import { QuestionType } from './types';
import { QuestionComponentProps } from './components/questionProps';

import ChoiceQuestion, { DialogueReplyQuestion } from './components/ChoiceQuestion';
import MatchingQuestionV3 from './components/MatchingQuestionV3';
import AssembleQuestion from './components/AssembleQuestion';
import WordBoundaryQuestionV3 from './components/WordBoundaryQuestionV3';
import WritingCheckQuestion from './components/WritingCheckQuestion';
import MeaningToWritingQuestion from './components/MeaningToWritingQuestion';
import SpeechRepeatQuestion from './components/SpeechRepeatQuestion';
import NumberInputQuestion from './components/NumberInputQuestion';
import ToneDecisionQuestion from './components/ToneDecisionQuestion';
import SentenceClozeQuestion from './components/SentenceClozeQuestion';

export type QuestionComponent = ComponentType<QuestionComponentProps>;

/** 18 个 snake_case type → 11 个组件（mod 8729，L1938056–1938085） */
export const COURSE_V3_QUESTION_REGISTRY: Record<QuestionType, QuestionComponent> = {
  thai_to_meaning: ChoiceQuestion,
  meaning_to_thai: ChoiceQuestion,
  audio_to_thai: ChoiceQuestion,
  audio_to_tone: ChoiceQuestion,
  concept_choice: ChoiceQuestion,
  sentence_to_meaning: ChoiceQuestion,
  dialogue_reply: DialogueReplyQuestion,
  matching: MatchingQuestionV3,
  assemble_thai: AssembleQuestion,
  assemble_audio: AssembleQuestion,
  assemble_word: AssembleQuestion,
  word_boundary: WordBoundaryQuestionV3,
  writing_check: WritingCheckQuestion,
  meaning_to_writing: MeaningToWritingQuestion,
  speech_repeat: SpeechRepeatQuestion,
  audio_to_number: NumberInputQuestion,
  tone_decision: ToneDecisionQuestion,
  sentence_cloze: SentenceClozeQuestion,
};

/**
 * SINGLE_ATTEMPT_TYPES（L1938086–L1938090）：
 * `new Set(['matching','speech_repeat','tone_decision','writing_check'])`
 * → 这 4 类题只有一次作答机会（`_closure1_slot24.has(question.type)` 控制是否显示 footer 的 Submit
 *   按钮 / 是否允许多次尝试，L1937685 附近）。
 */
export const SINGLE_ATTEMPT_TYPES: ReadonlySet<QuestionType> = new Set<QuestionType>([
  'matching',
  'speech_repeat',
  'tone_decision',
  'writing_check',
]);

/** 查表（未注册返回 undefined） */
export function lookupQuestionComponent(type: string): QuestionComponent | undefined {
  return (COURSE_V3_QUESTION_REGISTRY as Record<string, QuestionComponent | undefined>)[type];
}

/**
 * contractViolation —— 原 App 的契约违约上报（同时打 warn 日志）。
 * 原文签名：`contractViolation(message, context)`，例如
 *   'mobile question.type 未注册题型组件'
 *   'mobile ChoiceQuestion 未覆盖的 choice type'
 *   'choice 题无正确选项' / 'assemble 题 sentenceId 未命中句子池' 等
 * 这里只做 console.warn（原 App 还接了 Sentry / PostHog，见 R5 §6.4）。
 */
export function contractViolation(message: string, context?: Record<string, unknown>): void {
  // eslint-disable-next-line no-console
  console.warn(`[contractViolation] ${message}`, context ?? {});
}
