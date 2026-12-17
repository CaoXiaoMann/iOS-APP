/**
 * api.ts — Study 域的 HTTP 契约（URL / query / 头 / body）+ **不联网的 mock 实现**
 *
 * 证据来源：R5_report/FINAL_REPORT.md §6.1/§6.3、R4_logic/API_SEQUENCE.md §1/§2、
 *           R2_review/SPEC_REVIEW.md §3、R2_learn/SPEC_LEARN.md §S1、R2_contract/SPEC_CONTRACT.md。
 *
 * ⚠ 本文件**不做真实网络调用**：`USE_MOCK = true` 时 fetchSession 返回 mockSession(mode) 生成的假数据；
 *   `USE_MOCK = false` 时抛 `NotWiredError`，请把 `apiClient` 换成你 Expo 工程里的实现
 *   （或按 R2_contract 的 `ai-fetch` 头 + 签名方案接上）。见 README「如何接入」。
 */

import {
  ApiError,
  ApiProblem,
  DailyWordUsage,
  LearnGraduationBody,
  Question,
  QuestionMeta,
  QuestionType,
  ReviewAnswerBody,
  StudyMode,
  StudySessionResponse,
  StudyUiSettings,
  WordEntry,
} from './types';
import { DEFAULT_LEARN_ORDER, DEFAULT_REVIEW_MODE, DEFAULT_REVIEW_SIZE } from '../review/reviewQueue';

/** 服务端同域（R5 §1.1） */
export const API_BASE_URL = 'https://studythai.ai';

/** ★ 开关：true = 全部走 mock（不需登录、不需网络）；false = 走下面的「真调用」桩 */
export const USE_MOCK = true;

/** useMock 为 false 且未接 apiClient 时抛这个，避免「静默失败」 */
export class NotWiredError extends Error {
  constructor(what: string) {
    super(`[study/api] ${what} 未接线：把 USE_MOCK 设为 false 前请先接入你的 apiClient`);
    this.name = 'NotWiredError';
  }
}

/* ================================================================== *
 * 1) query / URL 构造（GET /api/study/session/v3）
 * ================================================================== */

export interface SessionQueryParams {
  /** 路由参数 */
  questionType?: string; // 仅 focus（专项练习）
  wordListId?: string; // 有则带
  mode?: StudyMode; // learn | review（不传 = daily）
  /** 界面语言（总是带） */
  locale: string;
  /** 未显式传 wordListId 时由 withCurrentWordList 注入（currentWordListPath，934928） */
  currentWordListId?: string;
  /** uiStore 设置（studySettingsQuery 的结果） */
  settings?: StudyUiSettings;
}

/** ui-store 默认值（1461892–1461905） */
export const DEFAULT_STUDY_UI_SETTINGS: StudyUiSettings = {
  reviewWriting: true,
  reviewSize: DEFAULT_REVIEW_SIZE,
  reviewMode: DEFAULT_REVIEW_MODE,
  learnOrder: DEFAULT_LEARN_ORDER,
};

/** 当前词书参数名（CURRENT_WORD_LIST_PARAM，935219 / 935224） */
export const CURRENT_WORD_LIST_PARAM = 'currentWordListId';

/**
 * 基础 query（2024006–2040）：URLSearchParams 的插入顺序 = questionType → wordListId → mode → locale
 * 注意：`mode` 缺省时不写；`locale` 总是写。
 */
export function buildBaseQuery(p: SessionQueryParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (p.questionType) sp.set('questionType', p.questionType); // 2024014–2024020
  if (p.wordListId) sp.set('wordListId', p.wordListId); // 2024022–2024026
  if (p.mode) sp.set('mode', p.mode); // 2024028–2032
  sp.set('locale', p.locale); // 2033–2036
  return sp;
}

/**
 * settingsQuery（2024137–2024180）—— 原文返回的是**带 & 前缀的字符串**，直接拼在基础 query 后面：
 *   reviewWriting 为假 → `&reviewWriting=0`（为真则不传）
 *   mode==='review'    → `&reviewSize=<10|15|20>&reviewMode=<normal|drill>`
 *   mode==='learn'     → `&learnOrder=<sequential|shuffle>`
 * 这里返回对象形式，由 buildSessionUrl 统一 URL 编码（等价行为）。
 */
export function settingsQueryParts(
  mode: StudyMode | undefined,
  settings: StudyUiSettings,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!settings.reviewWriting) out.reviewWriting = '0'; // 2024144–2024152
  if (mode === 'review') {
    out.reviewSize = settings.reviewSize; // 2024161
    out.reviewMode = settings.reviewMode; // 2024163
  }
  if (mode === 'learn') out.learnOrder = settings.learnOrder; // 2024174
  return out;
}

/**
 * 完整的 `GET /api/study/session/v3?...` URL。
 * `withCurrentWordList` / `currentWordListPath`（934928–934974）语义：
 *   - 显式传了 wordListId → 不再注入 currentWordListId
 *   - 没传 → 注入 `currentWordListId=<当前词书>`
 */
export function buildSessionUrl(p: SessionQueryParams): string {
  const sp = buildBaseQuery(p);
  const settings = p.settings ?? DEFAULT_STUDY_UI_SETTINGS;
  for (const [k, v] of Object.entries(settingsQueryParts(p.mode, settings))) sp.set(k, v);
  if (!p.wordListId && p.currentWordListId) sp.set(CURRENT_WORD_LIST_PARAM, p.currentWordListId);
  return `${API_BASE_URL}/api/study/session/v3?${sp.toString()}`; // 路径常量 2024213
}

/**
 * `suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`（2024217–2024233）
 * 为真时 402 不弹全局付费墙，交给页面自己处理（learn → 付费墙 'study_learn_pro'，2024573–2024590）。
 */
export function shouldSuppressPaymentRequired(mode: StudyMode | undefined, questionType?: string): boolean {
  return mode === 'learn' || (mode === 'review' && !!questionType);
}

/* ================================================================== *
 * 2) 请求头（R5 §6.5 / R2_contract §头）
 * ================================================================== */

/**
 * 原 App 的请求头集合（**只有名字与取值规则是确证的，签名值来自原生模块**）：
 *   Authorization: Bearer <better-auth token>        （同源自动加，798811–798837）
 *   X-Locale                                        getLocale()
 *   X-App-Version / X-App-Build / X-Build-Number     1.0.16 / 258 / 258
 *   X-App-Platform / X-Platform                      ios（硬编码，799535+）
 *   X-App-Request-Source                             ai-fetch
 *   Content-Type                                     application/json（有 body 时）
 *   X-App-Signature / X-App-Signature-Version: v1 / X-App-Timestamp / X-App-Nonce(24 hex)
 *   X-App-Key-Id: ios:v1 / X-App-Signer-State: signed
 * 签名 canonical string（11 段 \n 连接，799267–799313）：
 *   v1 \n METHOD \n pathname \n canonicalQuery \n timestampMs \n nonce \n sha256(body).hex
 *      \n platform \n appVersion \n build \n keyId
 * 本重建**不伪造签名**（密钥随包下发这件事是安全发现，不是我们应该复现的能力）。
 */
export function describeHeaders(opts: { locale: string; hasBody: boolean; token?: string }): Record<string, string> {
  const h: Record<string, string> = {
    'X-Locale': opts.locale,
    'X-App-Platform': 'ios',
    'X-Platform': 'ios',
    'X-App-Request-Source': 'ai-fetch',
    'X-App-Version': '1.0.16',
    'X-App-Build': '258',
    'X-Build-Number': '258',
  };
  if (opts.token) h.Authorization = `Bearer ${opts.token}`;
  if (opts.hasBody) h['Content-Type'] = 'application/json';
  // 签名头（X-App-Signature / -Version / -Timestamp / -Nonce / -Key-Id / -Signer-State）需原生模块
  // `StudyThaiSignature.sign()`，本重建不实现（见 README「与原 App 的差异」）。
  return h;
}

/* ================================================================== *
 * 3) 端点封装（mock / 桩）
 * ================================================================== */

export interface FetchSessionArgs {
  mode?: StudyMode;
  questionType?: string;
  wordListId?: string;
  currentWordListId?: string;
  locale: string;
  settings?: StudyUiSettings;
}

/**
 * fetchSession（2024182–2024250）
 *   - mock：返回 mockSession(mode)
 *   - 真调用：抛 NotWiredError
 * 失败语义（2024556–2024680）：402/requiresPro → 付费墙；429 → 单独分支；
 * 其它 → warn('Study session load failed') + toast errors.loadFailed + router.back()。
 */
export async function fetchSession(args: FetchSessionArgs): Promise<StudySessionResponse> {
  if (USE_MOCK) {
    // 模拟网络延迟，便于看加载骨架
    await new Promise((r) => setTimeout(r, 120));
    return mockSession(args.mode ?? 'review', { wordListId: args.wordListId });
  }
  void buildSessionUrl({
    mode: args.mode,
    questionType: args.questionType,
    wordListId: args.wordListId,
    currentWordListId: args.currentWordListId,
    locale: args.locale,
    settings: args.settings,
  });
  throw new NotWiredError('fetchSession (GET /api/study/session/v3)');
}

/**
 * postAnswer —— `POST /api/study/session`（Review/focus/daily 用，2026395–2016416）
 * **fire-and-forget**：原 App 不 await、不读响应体；403 `SENSE_CARD_UNAVAILABLE` 只做 toast。
 */
export async function postAnswer(body: ReviewAnswerBody | LearnGraduationBody): Promise<void> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 60));
    return;
  }
  void body;
  throw new NotWiredError('postAnswer (POST /api/study/session)');
}

/** 403 错误码分支（R5 §4.8） */
export function isDailyLimitReached(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403 && e.problem?.code === 'DAILY_NEW_WORD_LIMIT_REACHED';
}
export function isLearnSessionExpired(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403 && e.problem?.code === 'LEARN_SESSION_EXPIRED';
}
export function isSenseCardUnavailable(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403 && e.problem?.code === 'SENSE_CARD_UNAVAILABLE';
}

/** `GET /api/study/due-count`（路径 2022908）→ 消费字段是 **`count`**（2022924，不是 dueCount） */
export async function fetchDueCount(args: { currentWordListId?: string }): Promise<number> {
  if (USE_MOCK) return 12;
  void args;
  throw new NotWiredError('fetchDueCount (GET /api/study/due-count)');
}

/**
 * `GET /api/study/daily-usage`（949655）→ 归一化（950060–950130）：
 *   { used ?? 0, limit ?? 30, remaining ?? 30, canStudy ?? true, isPro ?? false, learnedToday ?? 0 }
 */
export async function fetchDailyWordUsage(): Promise<DailyWordUsage> {
  if (USE_MOCK) return { used: 4, limit: 30, remaining: 26, canStudy: true, isPro: false, learnedToday: 4 };
  throw new NotWiredError('fetchDailyWordUsage (GET /api/study/daily-usage)');
}

/** `PUT /api/study/suspended-words/{encodeURIComponent(id)}`（1984944–1984954 / 1985113–1985124） */
export async function suspendWord(globalWordId: string): Promise<void> {
  if (USE_MOCK) {
    void globalWordId;
    return;
  }
  throw new NotWiredError('suspendWord (PUT /api/study/suspended-words/{id})');
}

/** `DELETE /api/study/suspended-words/{id}?undo=1`（1984956–1984986） */
export async function unsuspendWord(globalWordId: string, opts?: { undo?: boolean }): Promise<void> {
  if (USE_MOCK) {
    void globalWordId;
    void opts;
    return;
  }
  throw new NotWiredError('unsuspendWord (DELETE /api/study/suspended-words/{id}?undo=1)');
}

/**
 * `GET /api/study/word-lists`（L935063 / L935076）→ `{currentId, wordLists[]}`
 * （落地页的「当前词书行」与空态/阻断态的 `WordbookSwitcher` 用它）
 */
export async function fetchWordLists(): Promise<{
  currentId: string | null;
  wordLists: Array<{ id: string; name: string }>;
}> {
  if (USE_MOCK) {
    return {
      currentId: 'wl_mock',
      wordLists: [
        { id: 'wl_mock', name: '模拟词书（mock）' },
        { id: 'wl_mock_2', name: '模拟词书 2（mock）' },
      ],
    };
  }
  throw new NotWiredError('fetchWordLists (GET /api/study/word-lists)');
}

/**
 * `fetchWordListDetail(wordListId)`（L2023026）→ 落地页有 wordListId 时读 **`dueReviewCount`**
 * （§2.3：两个 due 来源勿混）
 */
export async function fetchWordListDetail(wordListId: string): Promise<{
  id: string;
  name: string;
  dueReviewCount?: number;
  learnedCount?: number;
}> {
  if (USE_MOCK) {
    return { id: wordListId, name: '模拟词书（mock）', dueReviewCount: 12, learnedCount: 40 };
  }
  throw new NotWiredError('fetchWordListDetail (GET /api/study/word-lists/{id})');
}

/** `PUT /api/study/current-word-list` `{wordListId}`（L1443141） */
export async function putCurrentWordList(wordListId: string): Promise<void> {
  if (USE_MOCK) {
    void wordListId;
    return;
  }
  throw new NotWiredError('putCurrentWordList (PUT /api/study/current-word-list)');
}

/* ================================================================== *
 * 4) mock 数据生成器
 * ================================================================== */

interface MockWord {
  id: string;
  thai: string;
  ipa: string;
  zh: string;
}

const MOCK_WORDS: MockWord[] = [
  { id: 'w_g1', thai: 'กิน', ipa: 'kin', zh: '吃' },
  { id: 'w_g2', thai: 'น้ำ', ipa: 'náam', zh: '水' },
  { id: 'w_g3', thai: 'ไป', ipa: 'pai', zh: '去' },
  { id: 'w_g4', thai: 'สวัสดี', ipa: 'sà-wàt-dii', zh: '你好' },
  { id: 'w_g5', thai: 'ขอบคุณ', ipa: 'khɔ̀ɔp-khun', zh: '谢谢' },
  { id: 'w_g6', thai: 'หนังสือ', ipa: 'nǎŋ-sʉ̌ʉ', zh: '书' },
  { id: 'w_g7', thai: 'แมว', ipa: 'mɛɛw', zh: '猫' },
  { id: 'w_g8', thai: 'เรียน', ipa: 'rian', zh: '学习' },
];

function wordEntry(w: MockWord): WordEntry {
  return {
    id: w.id,
    thai: w.thai,
    ipa: w.ipa,
    // 义项字段名未确认（见 types.ts Sense）；mock 用 meaning 占位
    senses: [{ senseKey: 'default', meaning: w.zh }],
    audioUrl: `https://media.studythai.ai/mock/${w.id}.mp3`,
  };
}

/** 选择题选项：正确答案 + 3 个干扰项（用其它词的释义/词形） */
function choiceOptions(w: MockWord, kind: 'meaning' | 'thai'): NonNullable<Question['options']> {
  const others = MOCK_WORDS.filter((x) => x.id !== w.id).slice(0, 3);
  const mk = (x: MockWord, i: number, correct: boolean) => ({
    id: `${x.id}_${kind}_${i}`,
    text: kind === 'meaning' ? x.zh : x.thai,
    thai: x.thai,
    isCorrect: correct,
  });
  const opts = [mk(w, 0, true), ...others.map((x, i) => mk(x, i + 1, false))];
  // 简单洗牌（不依赖 rng，固定规则即可）
  return kind === 'thai' ? [opts[2], opts[0], opts[3], opts[1]] : [opts[1], opts[3], opts[0], opts[2]];
}

/**
 * mockSession(mode) —— 生成一份结构合法的 `session/v3` 响应，供不联网跑通 UI。
 * 题型按 mode 分布：
 *   learn  → thai_to_meaning / meaning_to_thai / audio_to_thai / meaning_to_writing / assemble_word
 *   review → 上面几种 + matching / word_boundary / tone_decision / sentence_cloze / speech_repeat / audio_to_number
 */
export function mockSession(mode: StudyMode, opts?: { wordListId?: string }): StudySessionResponse {
  void opts;
  const questions: Question[] = [];
  const questionMeta: Record<string, QuestionMeta> = {};
  const wordEntries: Record<string, WordEntry> = {};

  const push = (q: Question, w: MockWord, isNewWord: boolean, appearanceCount = 1) => {
    questions.push(q);
    questionMeta[q.id] = {
      wordId: w.id,
      senseKey: 'default',
      isNewWord,
      appearanceCount,
      learnKind: null,
      type: q.type,
    };
    if (!wordEntries[w.id]) wordEntries[w.id] = wordEntry(w);
  };

  if (mode === 'learn') {
    const plan: Array<[MockWord, QuestionType]> = [
      [MOCK_WORDS[0], 'thai_to_meaning'],
      [MOCK_WORDS[1], 'meaning_to_thai'],
      [MOCK_WORDS[2], 'audio_to_thai'],
      [MOCK_WORDS[3], 'meaning_to_writing'],
      [MOCK_WORDS[4], 'assemble_word'],
      [MOCK_WORDS[5], 'thai_to_meaning'],
    ];
    plan.forEach(([w, type], i) => {
      const id = `q_learn_${i + 1}`;
      if (type === 'thai_to_meaning') {
        push({ id, type, options: choiceOptions(w, 'meaning') }, w, true);
      } else if (type === 'meaning_to_thai') {
        push({ id, type, options: choiceOptions(w, 'thai') }, w, true);
      } else if (type === 'audio_to_thai') {
        push({ id, type, options: choiceOptions(w, 'thai'), audioUrl: wordEntry(w).audioUrl }, w, true);
      } else if (type === 'meaning_to_writing') {
        push({ id, type, expected: w.thai, thai: w.thai }, w, true);
      } else if (type === 'assemble_word') {
        // 音节拼装：把词切成 2 片（mock 规则：按长度对半切，泰文这里只做可视化演示）
        const chars = Array.from(w.thai);
        const half = Math.max(1, Math.floor(chars.length / 2));
        const pieces = [chars.slice(0, half).join(''), chars.slice(half).join('')].filter(Boolean);
        push({ id, type, pieces }, w, true);
      }
    });
  } else {
    const plan: Array<[MockWord, QuestionType]> = [
      [MOCK_WORDS[0], 'thai_to_meaning'],
      [MOCK_WORDS[1], 'audio_to_thai'],
      [MOCK_WORDS[2], 'meaning_to_thai'],
      [MOCK_WORDS[3], 'sentence_cloze'],
      [MOCK_WORDS[4], 'speech_repeat'],
      [MOCK_WORDS[5], 'word_boundary'],
      [MOCK_WORDS[6], 'tone_decision'],
      [MOCK_WORDS[7], 'audio_to_number'],
      [MOCK_WORDS[0], 'matching'],
      [MOCK_WORDS[2], 'meaning_to_writing'],
      [MOCK_WORDS[1], 'audio_to_tone'],
      [MOCK_WORDS[3], 'concept_choice'],
      [MOCK_WORDS[4], 'sentence_to_meaning'],
      [MOCK_WORDS[5], 'dialogue_reply'],
      [MOCK_WORDS[6], 'assemble_thai'],
      [MOCK_WORDS[7], 'assemble_audio'],
      [MOCK_WORDS[0], 'assemble_word'],
      [MOCK_WORDS[1], 'writing_check'],
    ];
    plan.forEach(([w, type], i) => {
      const id = `q_review_${i + 1}`;
      const isNewWord = i === plan.length - 1; // 复习里偶尔混入「新词」标记（服务端决定，这里演示用）
      switch (type) {
        case 'thai_to_meaning':
          push({ id, type, options: choiceOptions(w, 'meaning') }, w, isNewWord);
          break;
        case 'audio_to_thai':
          push({ id, type, options: choiceOptions(w, 'thai'), audioUrl: wordEntry(w).audioUrl }, w, isNewWord);
          break;
        case 'meaning_to_thai':
          push({ id, type, options: choiceOptions(w, 'thai') }, w, isNewWord);
          break;
        case 'sentence_cloze':
          push(
            {
              id,
              type,
              clozeSentence: { thai: 'ฉัน ___ ข้าว', translation: '我吃饭' },
              blank: { thai: 'กิน', translation: '吃' },
              options: [
                { id: 'c1', thai: 'กิน', isCorrect: true },
                { id: 'c2', thai: 'ไป', isCorrect: false },
                { id: 'c3', thai: 'น้ำ', isCorrect: false },
              ],
            },
            MOCK_WORDS[0],
            isNewWord,
          );
          break;
        case 'speech_repeat':
          push({ id, type, thai: w.thai, expected: w.thai }, w, isNewWord);
          break;
        case 'word_boundary':
          push(
            { id, type, thai: 'ภาษาไทย', boundary: { correctSplit: ['ภาษา', 'ไทย'] } },
            w,
            isNewWord,
          );
          break;
        case 'tone_decision':
          push(
            {
              id,
              type,
              thai: 'กิน',
              decision: { tone: 'mid', mark: null, liveDead: 'live', initialClass: 'B', vowelLength: 'long' },
            },
            w,
            isNewWord,
          );
          break;
        case 'audio_to_number':
          push({ id, type, expected: '2', audioUrl: wordEntry(w).audioUrl }, w, isNewWord);
          break;
        case 'matching':
          push(
            {
              id,
              type,
              pairs: [
                { id: 'm1', left: 'กิน', right: '吃' },
                { id: 'm2', left: 'น้ำ', right: '水' },
                { id: 'm3', left: 'ไป', right: '去' },
              ],
            },
            w,
            isNewWord,
          );
          break;
        case 'meaning_to_writing':
          push({ id, type, expected: w.thai, thai: w.thai }, w, isNewWord);
          break;
        case 'audio_to_tone':
          push(
            {
              id,
              type,
              audioUrl: wordEntry(w).audioUrl,
              options: [
                { id: 't1', text: '中调', isCorrect: true },
                { id: 't2', text: '升调', isCorrect: false },
                { id: 't3', text: '降调', isCorrect: false },
                { id: 't4', text: '低/平调', isCorrect: false },
              ],
            },
            w,
            isNewWord,
          );
          break;
        case 'concept_choice':
          push(
            {
              id,
              type,
              text: '下列哪个是泰语的「中辅音」？',
              options: [
                { id: 'cc1', text: 'ก', isCorrect: true },
                { id: 'cc2', text: 'ข', isCorrect: false },
                { id: 'cc3', text: 'ค', isCorrect: false },
              ],
            },
            w,
            isNewWord,
          );
          break;
        case 'sentence_to_meaning':
          push(
            { id, type, thai: 'ฉันกินข้าว', options: choiceOptions(w, 'meaning') },
            w,
            isNewWord,
          );
          break;
        case 'dialogue_reply':
          push(
            {
              id,
              type,
              thai: 'สบายดีไหม',
              audioUrl: wordEntry(w).audioUrl,
              options: choiceOptions(w, 'thai'),
            },
            w,
            isNewWord,
          );
          break;
        case 'assemble_thai':
        case 'assemble_audio':
          push(
            {
              id,
              type,
              ...(type === 'assemble_audio' ? { audioUrl: wordEntry(w).audioUrl } : {}),
              pieces: ['ฉัน', 'กิน', 'ข้าว'],
            },
            w,
            isNewWord,
          );
          break;
        case 'assemble_word':
          push({ id, type, pieces: ['ภาษา', 'ไทย'] }, w, isNewWord);
          break;
        case 'writing_check':
          push({ id, type, character: { letter: 'ก' } }, w, isNewWord);
          break;
        default:
          push({ id, type, options: choiceOptions(w, 'meaning') }, w, isNewWord);
      }
    });
  }

  const newWordsCount = questions.filter((q) => questionMeta[q.id].isNewWord).length;
  return {
    session: {
      id: `mock_session_${mode}_${Date.now()}`,
      newWordsCount,
      reviewWordsCount: questions.length - newWordsCount,
    },
    questions,
    questionMeta,
    wordEntries,
    vocabulary: { name: '模拟词书（mock）' },
    audioIndex: {},
    meta: { hasDueReview: mode === 'review', learnEmptyReason: undefined },
  };
}

/** 让调用方能从「未知错误对象」里提取 problem（mock/真调用统一形状） */
export function toApiProblem(e: unknown): { status?: number; problem?: ApiProblem; message?: string } {
  if (e instanceof ApiError) return { status: e.status, problem: e.problem, message: e.message };
  if (e && typeof e === 'object') {
    const anyE = e as { status?: number; problem?: ApiProblem; message?: string };
    return { status: anyE.status, problem: anyE.problem, message: anyE.message };
  }
  return { message: String(e) };
}
