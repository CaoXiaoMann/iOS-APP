/**
 * types.ts — StudyThai.ai「学新词（Learn）/ 复习（Review）」会话域类型
 *
 * 证据口径：所有字段都来自 decomp/R5_report/FINAL_REPORT.md §6.2「session/v3 响应字段模型」、
 * R4_logic/API_SEQUENCE.md「响应结构（客户端消费视角）」与 R6_types/QUESTION_TYPES.md §2/§3。
 * 凡是「字段名在文档里没被确证」的地方，一律用 `[key:string]: unknown` 兜底并在注释里标「未确认」，
 * 不做臆测字段命名。行号 = decomp/A/decompiled.js 的 1-based 行号。
 */

/* ------------------------------------------------------------------ *
 * 1) 路由层：会话类型 / 模式
 * ------------------------------------------------------------------ */

/** 路由 /study/session 的 `mode` 参数（只允许这两个；不传时 = 'daily'） */
export type StudyMode = 'learn' | 'review';

/**
 * 会话类型 —— `resolveStudySessionKind`（decompiled.js:2032241–2032285）
 *   questionType 有值 → 'focus'；mode==='learn' → 'learn'；'review' → 'review'；
 *   mode === undefined → 'daily'；其它 → throw
 */
export type StudySessionKind = 'focus' | 'learn' | 'review' | 'daily';

/** studySessionTone（2032286–2032310）：learn→learn / review→review / focus→neutral（文档口径） */
export type StudySessionTone = 'learn' | 'review' | 'neutral';

/* ------------------------------------------------------------------ *
 * 2) 题型：18 种 snake_case（COURSE_V3_QUESTION_REGISTRY，mod 8729，1938056–1938085）
 * ------------------------------------------------------------------ */

export type QuestionType =
  | 'thai_to_meaning' // ChoiceQuestion
  | 'meaning_to_thai' // ChoiceQuestion
  | 'audio_to_thai' // ChoiceQuestion
  | 'audio_to_tone' // ChoiceQuestion
  | 'concept_choice' // ChoiceQuestion
  | 'sentence_to_meaning' // ChoiceQuestion
  | 'dialogue_reply' // DialogueReplyQuestion
  | 'matching' // MatchingQuestionV3  ★ SINGLE_ATTEMPT
  | 'assemble_thai' // AssembleQuestion
  | 'assemble_audio' // AssembleQuestion
  | 'assemble_word' // AssembleQuestion（= 音节拼装 syllableAssembly）
  | 'word_boundary' // WordBoundaryQuestionV3
  | 'writing_check' // WritingCheckQuestion ★ SINGLE_ATTEMPT
  | 'meaning_to_writing' // MeaningToWritingQuestion（= chineseToWrite）
  | 'speech_repeat' // SpeechRepeatQuestion ★ SINGLE_ATTEMPT
  | 'audio_to_number' // NumberInputQuestion
  | 'tone_decision' // ToneDecisionQuestion ★ SINGLE_ATTEMPT
  | 'sentence_cloze'; // SentenceClozeQuestion

/** 六类「choice 家族」题型（ChoiceQuestion 内部按 type 分派题干，1946845–1946852） */
export const CHOICE_QUESTION_TYPES: QuestionType[] = [
  'thai_to_meaning',
  'meaning_to_thai',
  'audio_to_thai',
  'audio_to_tone',
  'concept_choice',
  'sentence_to_meaning',
];

/* ------------------------------------------------------------------ *
 * 3) 题目 / 题面
 * ------------------------------------------------------------------ */

/** 选择题选项（`checkSelectionAnswer` 只读 `id` / `isCorrect`，1939064–1939102） */
export interface ChoiceOption {
  id: string;
  /** 选项文本：`option.text[locale]` 或 `option.thai`（R6 §3.2 派生逻辑里出现） */
  text?: string | Record<string, string>;
  thai?: string;
  /** 只有 slug 时答案文本要回词汇池取（R6 §3.2） */
  slug?: string;
  /** ★ 判分直接信服务端这个布尔，不在端上比文本 */
  isCorrect?: boolean;
  /** 未确认：选项可能带的其它字段 */
  [key: string]: unknown;
}

/**
 * 题目对象。客户端真正读到的字段（R5 §6.2 / R4 API_SEQUENCE）：
 *   `{id, type}` 一定有；其余按题型出现。
 * 下面每个可选字段后面的括注标了「确证 / 未确认」。
 */
export interface Question {
  id: string;
  type: QuestionType;

  /* —— choice 家族 / dialogue_reply —— */
  options?: ChoiceOption[]; // 确证（checkSelectionAnswer / deriveExpectedAnswer）
  audioUrl?: string; // 未确认：音频题干字段名（音频也可能来自 audioIndex）

  /* —— assemble_* —— */
  pieces?: string[]; // 确证（1946037 handleSubmit 与 question.pieces 比）
  sentenceId?: string; // 确证（assemble_thai/assemble_audio 的句子池 key）

  /* —— word_boundary —— */
  boundary?: { correctSplit: string[]; [key: string]: unknown }; // 确证 correctSplit

  /* —— writing_check —— */
  character?: { letter: string; [key: string]: unknown }; // 确证 character.letter

  /* —— tone_decision —— */
  decision?: { tone: string; [key: string]: unknown }; // 确证 decision.tone

  /* —— audio_to_number / meaning_to_writing —— */
  expected?: string; // 确证（两型都用 question.expected 比对）

  /* —— sentence_cloze —— */
  // 确证只有 `blank.thai` 被比较（1950943 handleCheck）；外层结构未确认
  blank?: { thai: string; translation?: string; [key: string]: unknown };
  clozeSentence?: { thai?: string; translation?: string; [key: string]: unknown }; // 未确认
  thai?: string; // 未确认（题干泰文可能直接挂在 question 上）

  /* —— matching —— */
  items?: Array<{ id: string; correct?: string; [key: string]: unknown }>; // 未确认结构（R6 §4 提到 item.correct）
  pairs?: Array<{ id: string; left?: string; right?: string; [key: string]: unknown }>; // 未确认

  /* —— speech_repeat —— */
  trainerParagraph?: unknown; // 确证存在（需 resolveTrainerParagraph(parts) 解析）
  targetSlug?: string; // 确证
  phraseId?: string; // 确证

  /* —— 兜底：任何未确证字段 —— */
  [key: string]: unknown;
}

/**
 * `questionMeta[qid]`（R5 §6.2，2024393 / 2026343–2026360 / 2027670–2027672）
 */
export interface QuestionMeta {
  wordId: string;
  senseKey?: string | null; // 义项卡键；缺省 = 无义项卡
  isNewWord: boolean;
  appearanceCount: number;
  /** 学习卡类型（认识/不认识）；客户端只透传给 QuestionCardV3，不上报（R6 §10） */
  learnKind?: string | null;
  /** 与 question.type 同值（服务端冗余下发，未在客户端被用于判分） */
  type?: QuestionType;
}

/* ------------------------------------------------------------------ *
 * 4) 词条 / 义项
 * ------------------------------------------------------------------ */

/**
 * 义项对象的字段名**未确认**（文档只写到 `senses[]`，未给元素结构）。
 * 这里给一个索引签名 + 常见候选字段，读文本时走 `pickSenseText()` 的防御式取值。
 */
export interface Sense {
  senseKey?: string;
  meaning?: string;
  translation?: string;
  definition?: string;
  [key: string]: unknown;
}

/** `wordEntries[wordId]`（2024402 / 2025517 / 2025522 / 2033163+） */
export interface WordEntry {
  /** 全局词 id（`globalWordId`，Learn 上报用它） */
  id?: string;
  thai: string;
  ipa?: string;
  senses?: Sense[];
  audioUrl?: string;
  [key: string]: unknown;
}

/* ------------------------------------------------------------------ *
 * 5) session/v3 响应
 * ------------------------------------------------------------------ */

export interface StudySessionInfo {
  id: string;
  /** 加载态统计（缺省 0，2029151–2029170） */
  newWordsCount?: number;
  reviewWordsCount?: number;
  [key: string]: unknown;
}

/** Learn 空态原因（R5 §4.10，2029447–2029559） */
export type LearnEmptyReason =
  | 'no_subscription'
  | 'scope_uwe_only'
  | 'books_exhausted'
  | 'question_type_unavailable';

export interface SessionMeta {
  /** ★ 全文件唯一消费点 2028017：仅 drill 续片判断「还有没有下一片」 */
  hasDueReview?: boolean;
  learnEmptyReason?: LearnEmptyReason;
  [key: string]: unknown;
}

/**
 * `GET /api/study/session/v3` 响应（客户端消费视角，R5 §6.2）
 *   vocabulary：drill 续片时客户端按**数组**拼接（2028173–2028183）→ 原 App 代码里对它做 spread，
 *               但落地页读的是 `vocabulary.name`（2025691）→ 两种形态都可能，这里是 `unknown`。
 *   audioIndex：drill 续片时按**对象**合并（2028163–2028168）。
 */
export interface StudySessionResponse {
  session: StudySessionInfo;
  questions: Question[];
  questionMeta: Record<string, QuestionMeta>;
  wordEntries: Record<string, WordEntry>;
  vocabulary?: unknown;
  audioIndex?: Record<string, unknown>;
  meta?: SessionMeta;
  message?: string;
}

/* ------------------------------------------------------------------ *
 * 6) 上报体 / 错误
 * ------------------------------------------------------------------ */

/** Review / focus / daily 的 `POST /api/study/session` body（2026395–2026410） */
export interface ReviewAnswerBody {
  sessionId: string;
  globalWordId: string;
  isCorrect: boolean;
  timeSpent: number; // ms
  isNewWord: boolean;
  senseKey?: string;
}

/** Learn 毕业的 body（2026680–2026705）：**没有** isNewWord */
export interface LearnGraduationBody {
  sessionId: string;
  globalWordId: string;
  isCorrect: boolean;
  timeSpent: number; // ms
  senseKey?: string;
}

/** 统一 API 错误（apiClient 的 ApiError{status, code, reason, requiredUnitId}，R5 §3.1） */
export interface ApiProblem {
  code?: string;
  reason?: string;
  requiredUnitId?: string;
  [key: string]: unknown;
}

export class ApiError extends Error {
  status: number;
  problem?: ApiProblem;
  userMessage?: string;
  /** 402/403 付费门禁（402 时 apiClient 会把它标出来） */
  requiresPro?: boolean;

  constructor(status: number, problem?: ApiProblem, userMessage?: string) {
    super(userMessage ?? problem?.code ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
    this.userMessage = userMessage;
  }
}

/* ------------------------------------------------------------------ *
 * 7) 每日额度（R5 §4.9 / R2_learn §S6）
 * ------------------------------------------------------------------ */

export interface DailyWordUsage {
  used: number;
  limit: number; // 缺省 30
  remaining: number; // 缺省 30
  canStudy: boolean; // 缺省 true
  isPro: boolean; // 缺省 false
  learnedToday: number;
}

/* ------------------------------------------------------------------ *
 * 8) 学习状态机（mod 8857）
 * ------------------------------------------------------------------ */

/** 当前步：学卡（study）或测验题（test） */
export interface LearnStep {
  kind: 'study' | 'test';
  /** = 题目 id（questions[].id）；items = questions.map(q => q.id) */
  itemId: string;
}

export interface LearnFlowState {
  items: string[];
  nextNewIndex: number;
  current: LearnStep | null;
  studied: string[];
  awaitingTest: string[];
  relearn: string[];
  testQueue: string[];
  passed: string[];
  removed: string[];
  wrongCount: Record<string, number>;
  studiedSinceTest: number;
  studyGap: number;
}

/** Learn 测验一步的作答结果（testResultRef，2027095–2027108） */
export interface LearnTestResult {
  correct: boolean;
  timeSpentMs: number;
}

/** Learn 毕业上报的本地 payload（2027669–2027686） */
export interface LearnGraduationPayload {
  wordId: string;
  senseKey?: string | null;
  /** ★ = 「这个题此前一次都没错过」= (wrongCount[itemId] ?? 0) === 0 */
  isCorrect: boolean;
  timeSpentMs: number;
}

/* ------------------------------------------------------------------ *
 * 9) 复习侧：drill 队列
 * ------------------------------------------------------------------ */

export interface DrillQueue {
  /** 答错待重出的题目 id（跨片携带；原文不去重） */
  carry: string[];
  /** 每题已重试次数；`has(id)` 同时也是「这次是重试题」的判据 */
  retries: Map<string, number>;
  /** 服务端已经没有下一片了 */
  exhausted: boolean;
}

/* ------------------------------------------------------------------ *
 * 10) UI 设置（uiStore，1461892–1461905）
 * ------------------------------------------------------------------ */

export type ReviewSizeOption = '10' | '15' | '20';
export type ReviewModeOption = 'normal' | 'drill';
export type LearnOrderOption = 'sequential' | 'shuffle';

export interface StudyUiSettings {
  reviewWriting: boolean; // 默认 true
  reviewSize: ReviewSizeOption; // 默认 '10'
  reviewMode: ReviewModeOption; // 默认 'normal'
  learnOrder: LearnOrderOption; // 默认 'sequential'
}
