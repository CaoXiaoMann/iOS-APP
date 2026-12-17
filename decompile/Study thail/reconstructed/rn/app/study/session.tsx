/**
 * app/study/session.tsx — StudySessionScreen / StudySessionScreenInner（学新词 + 复习 的核心会话）
 *
 * 对应原 App：路由 `study/session` → `StudySessionScreen`（L2031375）→ `StudySessionScreenInner`
 *   （decompiled.js **L2023751–L2031372**）。所有 `Lxxxx` 注释均为 decompiled.js 行号，
 *   `§x.y` 指 `reconstructed/UI_SPEC.md` 的章节。
 *
 * 本文件按 UI_SPEC §1.5 的**渲染分支顺序**实现：
 *   1 加载 `session.loadingQuestions` → 2 learn 空态 `study-learn-empty` → 3 专项空态
 *   `study-review-empty-question-type` → 4 复习空态 `study-review-empty*` → 5 通用空态 `session-empty`
 *   → 6 drill 重试/失败 `study-drill-retrying` / `study-drill-load-error` → 7 learn 加载失败
 *   `study-learn-load-failed` → 8 词书阻断 `study-learn-blocked` → 9 结算 `session-complete` /
 *   `session-round-complete` → 10 学习完成 `study-learn-complete` → 11 手动开始卡 `study-entry`
 *   → 12 正常答题（学卡 `study-learn-detail` / 题卡 `course-v3-question-<type>`）
 *
 * ⚠ 与原 App 的差异（详见 README「已对齐 / 未实现」）：
 *   - 不接网络（api.ts `USE_MOCK`）、不接音频（playAudio/playTts）、不接录音 ASR、
 *     不做 PostHog 埋点、无全局 toast 组件（这里用带 Undo 的 banner 代替）
 *   - uiStore（zustand persist，`ui-store` v2）用本组件内的 `settings` state 代替
 *   - `WordbookSwitcher`（词书切换器）未实现：按钮保留 testID + `restartSession()` 行为
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  LearnGraduationPayload,
  LearnTestResult,
  Question,
  StudyMode,
  StudySessionKind,
  StudySessionResponse,
  StudyUiSettings,
} from '../../src/study/types';
import {
  createLearnFlow,
  completeLearnStudy,
  completeLearnTest,
  learnFlowIntroducedCount,
  markLearnStudyKnown,
  unmarkLearnStudyKnown,
} from '../../src/learn/learnFlow';
import {
  countsTowardScore,
  createDrillQueue,
  drillAnswerWrong,
  drillNextChunk,
  filterWrongList,
  isDrillRetry,
  localRetryState,
  reviewRoundDecision,
  shouldSyncProgress,
} from '../../src/review/reviewQueue';
import {
  DEFAULT_STUDY_UI_SETTINGS,
  fetchDailyWordUsage,
  fetchSession,
  isDailyLimitReached,
  isLearnSessionExpired,
  isSenseCardUnavailable,
  postAnswer,
  suspendWord,
  unsuspendWord,
} from '../../src/study/api';
import { deriveExpectedAnswerText } from '../../src/study/grading';
import { t } from '../../src/study/strings';
import { toneAccent, colors, fontSize, radius, spacing } from '../../src/theme';
import { PrimaryButton } from '../../src/study/components/PrimaryButton';
import { ProgressBar } from '../../src/study/components/ProgressBar';
import { WordCard } from '../../src/study/components/WordCard';
import { QuestionCardV3 } from '../../src/study/components/QuestionCardV3';
import { SessionResultView } from '../../src/study/components/SessionResultView';
import { LearnCompleteView } from '../../src/study/components/LearnCompleteView';
import { LearnBottomBar } from '../../src/study/components/LearnBottomBar';
import { StatusScaffold } from '../../src/study/components/StatusScaffold';
import { ExitConfirmModal } from '../../src/study/components/ExitConfirmModal';
import { MarkKnownConfirmDialog } from '../../src/study/components/MarkKnownConfirmDialog';
import { StudySettingsPanel } from '../../src/study/components/StudySettingsPanel';

const LOCALE = 'zh-Hans';
/** 当前词书（原 App 来自 useCurrentWordListStore；本重建为 mock 常量） */
const CURRENT_WORD_LIST_ID = 'wl_mock';
/** 可切换的词书列表（mock；原 App 来自 GET /api/study/word-lists，L935063） */
const MOCK_WORD_LISTS = [
  { id: 'wl_mock', name: '模拟词书（mock）' },
  { id: 'wl_mock_2', name: '模拟词书 2（mock）' },
];

/* ================================================================== *
 * 0) 纯函数：会话类型 / 色调 / 卡片键 / 阻断判定
 * ================================================================== */

/**
 * resolveStudySessionKind — L2032241–L2032285（§1.3）
 *   questionType 有值 → 'focus'；mode==='learn' → 'learn'；mode==='review' → 'review'；
 *   mode === undefined → 'daily'；其它 → throw Error('未知的背单词会话 mode: ' + mode)（L2032261–2272）
 */
export function resolveStudySessionKind(input: {
  mode?: string;
  questionType?: string;
}): StudySessionKind {
  if (input.questionType) return 'focus';
  if (input.mode === 'learn') return 'learn';
  if (input.mode === 'review') return 'review';
  if (input.mode === undefined) return 'daily';
  throw new Error(`未知的背单词会话 mode: ${input.mode}`);
}

/** studySessionTone — L2032286–L2032310（learn→learn / review→review / focus→neutral） */
export function studySessionTone(kind: StudySessionKind): 'learn' | 'review' | 'neutral' {
  if (kind === 'learn') return 'learn';
  if (kind === 'review' || kind === 'daily') return 'review';
  return 'neutral';
}

/** learnCardKey — L2023728：有 senseKey 用 `wordId:senseKey`，否则 wordId */
export function learnCardKey(meta: { wordId: string; senseKey?: string | null }): string {
  return meta.senseKey ? `${meta.wordId}:${meta.senseKey}` : meta.wordId;
}

/** Learn 阻断原因（原 App `isLearnWordListBlocked`，L2023640–L2023726） */
export type LearnBlockedReason =
  | 'WORD_LIST_REQUIRED'
  | 'WORD_LIST_PRO_REQUIRED'
  | 'ACCESS_DENIED'
  | 'NOT_SUBSCRIBED';

/**
 * isLearnWordListBlocked —— L2023640–L2023726 的判定集合：
 *   `WORD_LIST_REQUIRED | WORD_LIST_PRO_REQUIRED | ACCESS_DENIED | isCurrentWordListNotSubscribed`
 * ⚠ 反编译证据只给出这四个「原因码」，没给它们挂在响应的哪个字段上 →
 *   这里**防御式**读 `meta.learnBlockedReason` / `meta.blockedReason` / `meta.learnBlocked`
 *   （字段名**未确认**，见 README「未确认项」）。
 */
export function isLearnWordListBlocked(meta: Record<string, unknown> | undefined): LearnBlockedReason | null {
  if (!meta) return null;
  const raw = (meta.learnBlockedReason ?? meta.blockedReason ?? meta.wordListBlockedReason) as unknown;
  const codes: LearnBlockedReason[] = [
    'WORD_LIST_REQUIRED',
    'WORD_LIST_PRO_REQUIRED',
    'ACCESS_DENIED',
    'NOT_SUBSCRIBED',
  ];
  if (typeof raw === 'string' && (codes as string[]).includes(raw)) return raw as LearnBlockedReason;
  if (meta.learnBlocked === true) return 'ACCESS_DENIED';
  return null;
}

/** 阻断态 title 的文案 key（原 App 由 reason 决定文案，具体 key **未确认**） */
function learnBlockedTitleKey(reason: LearnBlockedReason): string {
  switch (reason) {
    case 'WORD_LIST_REQUIRED':
      return 'study:learn.blocked.wordListRequired';
    case 'WORD_LIST_PRO_REQUIRED':
      return 'study:learn.blocked.proRequired';
    case 'NOT_SUBSCRIBED':
      return 'study:learn.blocked.notSubscribed';
    default:
      return 'study:learn.blocked.accessDenied';
  }
}

/* ================================================================== *
 * 1) 路由壳
 * ================================================================== */

/**
 * StudySessionScreen（L2031375）：
 *   参数 `{questionType, retryNonce, wordListId, mode}`（L2031381–L2031384）
 *   → resolveStudySessionKind → 渲染 Inner，remount key = `questionType|wordListId|mode|retryNonce`
 *     （L2031427–L2031436）
 *   ★ retryNonce 变化 = 强制 remount → 重新拉 session（「重练错题」靠 router.replace 生效的机制）
 */
export default function StudySessionScreen() {
  const params = useLocalSearchParams<{
    questionType?: string;
    wordListId?: string;
    mode?: string;
    retryNonce?: string;
  }>();
  const kind = resolveStudySessionKind({ mode: params.mode, questionType: params.questionType });
  const remountKey = `${params.questionType ?? ''}|${params.wordListId ?? ''}|${params.mode ?? ''}|${
    params.retryNonce ?? ''
  }`;

  return (
    <StudySessionScreenInner
      key={remountKey}
      mode={params.mode === 'learn' || params.mode === 'review' ? (params.mode as StudyMode) : undefined}
      questionType={params.questionType}
      wordListId={params.wordListId}
      retryNonce={params.retryNonce}
      sessionKind={kind}
    />
  );
}

/* ================================================================== *
 * 2) 会话主体
 * ================================================================== */

interface InnerProps {
  mode?: StudyMode;
  questionType?: string;
  wordListId?: string;
  retryNonce?: string;
  sessionKind: StudySessionKind;
}

type DrillStatus = 'idle' | 'retrying' | 'error';

interface BannerState {
  msg: string;
  /** 原 App 是全局 toast 的 Undo 按钮（`suspend.done` / 认识的 undo，L2027536 区） */
  undoLabel?: string;
  undo?: () => void;
}

function StudySessionScreenInner({ mode, questionType, wordListId, sessionKind }: InnerProps) {
  const router = useRouter();
  const tone = studySessionTone(sessionKind);
  const isLearn = mode === 'learn';

  /* ---------------- state ---------------- */
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [session, setSession] = useState<StudySessionResponse | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [retryRound, setRetryRound] = useState(0); // slot44
  const [wrongList, setWrongList] = useState<Question[]>([]); // slot42
  const [completed, setCompleted] = useState(false); // slot49
  const [localRetryPrompt, setLocalRetryPrompt] = useState(false); // slot51（= isRoundMode）
  const [quotaReached, setQuotaReached] = useState(false); // slot76
  const [isDrill, setIsDrill] = useState(false);
  const [drillStatus, setDrillStatus] = useState<DrillStatus>('idle'); // slot63
  const [learnFlow, setLearnFlow] = useState<ReturnType<typeof createLearnFlow> | null>(null);
  const [, setTick] = useState(0); // slot68：强制重渲染
  const [revealShown, setRevealShown] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [exitModal, setExitModal] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<StudyUiSettings>(DEFAULT_STUDY_UI_SETTINGS);
  const [isPro] = useState(true); // 原 App 来自 auth/daily-usage 的 isPro；mock 下按 Pro 处理
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [syncedList, setSyncedList] = useState<string[]>([]); // slot72
  const [failedList, setFailedList] = useState<string[]>([]); // slot74
  const [isRetryingPending, setIsRetryingPending] = useState(false);
  const [todayLearned, setTodayLearned] = useState(0);
  /** 手动开始卡（`study-entry`，L2029248）：数据到位但用户未点「开始学习」 */
  const [started, setStarted] = useState(false);
  /** 学卡「认识」的首次确认弹窗（MarkKnownConfirmDialog，L1985138） */
  const [markKnownDialog, setMarkKnownDialog] = useState<{ visible: boolean; thai: string }>({
    visible: false,
    thai: '',
  });
  const [hasSeenMarkKnown, setHasSeenMarkKnown] = useState(false); // uiStore.hasSeenMarkKnownConfirm
  /** 洗脑（本地 TTS 循环）——本重建只切状态与进度文案，不播音频 */
  const [brainwashIndex, setBrainwashIndex] = useState<number | null>(null);
  /** 回看态（只读 · 不计入学习） */
  const [revisiting, setRevisiting] = useState(false);

  /* ---------------- refs ---------------- */
  const questionStartRef = useRef<number>(Date.now()); // slot86
  const answeredRef = useRef(false); // slot48
  const testResultRef = useRef<LearnTestResult | null>(null);
  const settledKeysRef = useRef<Set<string>>(new Set()); // slot77
  const inflightRef = useRef<Set<Promise<unknown>>>(new Set()); // slot64 / slot78
  const drillQueueRef = useRef<ReturnType<typeof createDrillQueue> | null>(null); // slot58
  const drillIndexGuardRef = useRef<number | null>(null); // slot62
  const busyRef = useRef(false); // slot121
  const skipGuardRef = useRef<string | null>(null); // slot87
  const scoreRef = useRef({ answered: 0, correct: 0 }); // slot61
  const finishedRef = useRef(false);
  const startTsRef = useRef<number>(Date.now());
  const flowRef = useRef<ReturnType<typeof createLearnFlow> | null>(null);
  const seenWordIdsRef = useRef<Set<string>>(new Set()); // slot118（本地已挂起词集合，语义【推测】）
  /** 待重试上报的结果缓存（cardKey → payload），用于 `study-learn-retry-pending` */
  const resultMapRef = useRef<Map<string, LearnGraduationPayload>>(new Map());
  /** 用户是否已经手动开始（与原 App 的 `started` state 对应，L2029192 区） */
  const startedRef = useRef(false);

  /** 原 App 用全局 toast（带 Undo）；这里用顶部 banner 代替 */
  const toast = useCallback((msg: string, undo?: () => void, undoLabel?: string) => {
    setBanner({ msg, undo, undoLabel });
    setTimeout(() => setBanner((cur) => (cur && cur.msg === msg ? null : cur)), undo ? 5000 : 2600);
  }, []);

  const settingsRef = useRef<StudyUiSettings>(settings);
  settingsRef.current = settings;

  /* ================================================================ *
   * 3) applyLoaded（L2024377–L2024531，§3.2）
   * ================================================================ */
  const applyLoaded = useCallback(
    (data: StudySessionResponse) => {
      let payload = data;

      // learn：过滤掉缺 questionMeta / wordEntry 的题（L2024389–L2024469）
      if (isLearn) {
        const kept = data.questions.filter(
          (q) =>
            data.questionMeta[q.id] !== undefined &&
            data.wordEntries[data.questionMeta[q.id].wordId] !== undefined,
        );
        if (kept.length < data.questions.length) {
          console.warn('[study] Learn items missing questionMeta / wordEntry, skipped', {
            sessionId: data.session?.id,
            questionIds: data.questions.filter((q) => !kept.includes(q)).map((q) => q.id),
          }); // L2024457–2024458
        }
        if (kept.length !== 0) payload = { ...data, questions: kept };
      }

      // isDrill = mode==='review' && uiStore.reviewMode==='drill'（L2024470–L2024483）
      const drill = mode === 'review' && settingsRef.current.reviewMode === 'drill';
      setIsDrill(drill);

      setSession(payload);
      setQuestions(payload.questions);

      if (isLearn) {
        // ★ L2024492–L2024505：items = 服务端题序的 question id
        const flow = createLearnFlow(payload.questions.map((q) => q.id));
        flowRef.current = flow;
        setLearnFlow(flow);
      }
      drillQueueRef.current = drill ? createDrillQueue() : null; // L2024506–L2024515

      startTsRef.current = Date.now();
      questionStartRef.current = Date.now();
      setLoading(false);
    },
    [isLearn, mode],
  );

  /* ================================================================ *
   * 4) loadSession（L2024845 附近）+ 错误分支（L2024556–L2024680，§3.1）
   * ================================================================ */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchSession({
          mode,
          questionType,
          wordListId,
          currentWordListId: CURRENT_WORD_LIST_ID,
          locale: LOCALE,
          settings: settingsRef.current,
        });
        if (cancelled) return;
        applyLoaded(data);
      } catch (e: unknown) {
        if (cancelled) return;
        const err = e as { status?: number; requiresPro?: boolean; userMessage?: string };
        setLoadFailed(true);
        setLoading(false);
        if (err?.status === 429) {
          // L2024565–L2024600：429 独立分支（节流）
          console.warn('[study] Study session load failed (429)', e);
        } else if (isLearn && err?.requiresPro) {
          // L2024573–L2024590：Learn 自己处理 402/requiresPro → 弹付费墙 'study_learn_pro'
          console.warn('[study] learn requiresPro → paywall study_learn_pro');
        } else {
          // 其它：warn('Study session load failed') + toast errors.loadFailed + router.back()（L2024654–L2024670）
          console.warn('[study] Study session load failed', e);
          toast(t('study:errors.loadFailed'));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // 只跑一次（remount key 变化会换新实例，与原 App 的 key 机制一致）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ================================================================ *
   * 5) Android 硬件返回 / 手势返回 → 退出确认弹窗（L2024970 区 `addHardwareBackPressListener`）
   * ================================================================ */
  useEffect(() => {
    const onBack = () => {
      setExitModal(true);
      return true; // 消费返回事件
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub?.remove?.();
  }, []);

  /* ================================================================ *
   * 6) 当前步（learn：learnFlow.current；review：questions[index]）
   * ================================================================ */
  const learnStep = isLearn ? learnFlow?.current ?? null : null;

  const currentItemId = isLearn ? learnStep?.itemId ?? null : questions[index]?.id ?? null;
  const currentQuestion = useMemo(
    () => (currentItemId ? questions.find((q) => q.id === currentItemId) ?? null : null),
    [currentItemId, questions],
  );
  const currentMeta = currentQuestion ? session?.questionMeta[currentQuestion.id] : undefined;
  const currentEntry = currentMeta ? session?.wordEntries[currentMeta.wordId] : undefined;
  const isLearnTestStep = isLearn && learnStep?.kind === 'test';

  /* ================================================================ *
   * 7) Learn 分支
   * ================================================================ */

  /** handleLearnAnswer（L2027082–L2027113）：只在 test 步记录结果 */
  const handleLearnAnswer = useCallback((correct: boolean, timeSpentMs: number) => {
    if (flowRef.current?.current?.kind === 'test') {
      testResultRef.current = { correct, timeSpentMs };
    }
  }, []);

  /** syncLearnGraduation（L2026573–L2026996）：body **无 isNewWord**；403 三码（§5.2） */
  const syncLearnGraduation = useCallback(
    async (cardKey: string, result: LearnGraduationPayload) => {
      const sessionId = session?.session?.id; // L2026611–2026627
      if (!sessionId) return;
      try {
        await postAnswer({
          sessionId,
          globalWordId: result.wordId, // L2026687
          isCorrect: result.isCorrect, // L2026688
          timeSpent: result.timeSpentMs, // L2026689
          ...(result.senseKey ? { senseKey: result.senseKey } : {}), // L2026698
        });
        setSyncedList((prev) => (prev.includes(cardKey) ? prev : [...prev, cardKey]));
        setFailedList((prev) => prev.filter((k) => k !== cardKey));
        resultMapRef.current.delete(cardKey);
        // 额度缓存失效 → 重新取一次（原 App：invalidateDailyWordCache，L2026720）
        void fetchDailyWordUsage()
          .then((u) => setTodayLearned(u.learnedToday))
          .catch(() => undefined);
      } catch (e: unknown) {
        if (isDailyLimitReached(e)) {
          // 403 DAILY_NEW_WORD_LIMIT_REACHED（L2026794）→ toast + 立刻结算（L2026959–L2026973）
          setQuotaReached(true);
          toast(t('study:learn.quotaReachedToast'));
          resultMapRef.current.delete(cardKey);
          setCompleted(true);
        } else if (isLearnSessionExpired(e)) {
          // 403 LEARN_SESSION_EXPIRED（L2026816）→ replace 到 /study（L2026934–L2026952）
          finishedRef.current = true;
          toast((e as { userMessage?: string }).userMessage ?? t('study:errors.loadFailed'));
          router.replace('/study');
        } else if (isSenseCardUnavailable(e)) {
          // 403 SENSE_CARD_UNAVAILABLE（L2026838）→ 从待重试队列里移除（L2026906–L2026931）
          setFailedList((prev) => prev.filter((k) => k !== cardKey));
          resultMapRef.current.delete(cardKey);
          toast((e as { userMessage?: string }).userMessage ?? t('study:suspend.failed'));
        } else {
          // 其它失败 → 进 failedList 待重试（L2026869）
          console.warn('[study] Learn graduation failed', e);
          resultMapRef.current.set(cardKey, result);
          setFailedList((prev) => (prev.includes(cardKey) ? prev : [...prev, cardKey]));
        }
      }
    },
    [router, session?.session?.id, toast],
  );

  /** onRetryPending（L2031637 区）：重发 failedList 里的 cardKey（结果取自 resultMapRef） */
  const handleRetryPending = useCallback(async () => {
    if (isRetryingPending) return;
    const keys = [...failedList];
    if (keys.length === 0) return;
    setIsRetryingPending(true);
    try {
      for (const key of keys) {
        const payload = resultMapRef.current.get(key);
        if (!payload) {
          setFailedList((prev) => prev.filter((k) => k !== key));
          continue;
        }
        await syncLearnGraduation(key, payload);
      }
    } finally {
      setIsRetryingPending(false);
    }
  }, [failedList, isRetryingPending, syncLearnGraduation]);

  /** advanceLearn（L2027115–L2027213） */
  const advanceLearn = useCallback(async (nextFlow: ReturnType<typeof createLearnFlow>) => {
    if (nextFlow.current !== null) {
      flowRef.current = nextFlow;
      setLearnFlow(nextFlow);
      setTick((x) => x + 1); // L2027142–L2027149
      answeredRef.current = false;
      setAnswered(false);
      testResultRef.current = null; // L2027155
      questionStartRef.current = Date.now(); // L2027157
      setRevealShown(false);
      setBrainwashIndex(null);
    } else {
      // ★ flow 结束：先等所有上报 Promise 落地（L2027164–L2027171）
      await Promise.all([...inflightRef.current]);
      if (!finishedRef.current) setCompleted(true); // L2027177–L2027187
    }
  }, []);

  /** handleLearnTestDone（L2027643–L2027746）：只有答对才上报；同一 cardKey 只报一次 */
  const handleLearnTestDone = useCallback(async () => {
    const st = flowRef.current;
    const step = st?.current;
    const res = testResultRef.current;
    if (!st || !step || step.kind !== 'test') return;

    if (res?.correct) {
      const meta = session?.questionMeta[step.itemId];
      if (meta) {
        const cardKey = learnCardKey(meta); // L2027666
        const payload: LearnGraduationPayload = {
          wordId: meta.wordId,
          senseKey: meta.senseKey,
          // ★ L2027674–L2027684：上报的不是本题对错，而是「这个词此前一次都没错过」
          isCorrect: (st.wrongCount[step.itemId] ?? 0) === 0,
          timeSpentMs: res.timeSpentMs,
        };
        if (!settledKeysRef.current.has(cardKey)) {
          settledKeysRef.current.add(cardKey); // L2027700–L2027704
          const p = syncLearnGraduation(cardKey, payload);
          inflightRef.current.add(p);
          p.finally(() => inflightRef.current.delete(p)); // L2027713–L2027726
        }
      }
    }
    await advanceLearn(completeLearnTest(st, res?.correct ?? false)); // L2027727–L2027733
  }, [advanceLearn, session?.questionMeta, syncLearnGraduation]);

  /** handleLearnStudyDone（L2030795–L2030813）：「下一词」/「不认识」都走这里（completeLearnStudy） */
  const handleLearnStudyDone = useCallback(() => {
    if (busyRef.current) return;
    const st = flowRef.current;
    if (!st) return;
    void advanceLearn(completeLearnStudy(st));
  }, [advanceLearn]);

  /** 真正执行「认识」：markLearnStudyKnown（L2032748–L2032829）+ toast Undo（unmarkLearnStudyKnown，L2032830） */
  const doLearnKnown = useCallback(() => {
    if (busyRef.current) return;
    const st = flowRef.current;
    if (!st) return;
    const itemId = st.current?.itemId;
    void advanceLearn(markLearnStudyKnown(st));
    if (itemId) {
      toast(
        t('study:learn.know'),
        () => {
          const cur = flowRef.current;
          if (!cur) return;
          const next = unmarkLearnStudyKnown(cur, itemId);
          if (next !== cur) void advanceLearn(next);
        },
        t('study:suspend.undo'),
      );
    }
  }, [advanceLearn, toast]);

  /**
   * handleLearnKnown（L2027548–L2027638）：先过 `useMarkKnownConfirm()` ——
   * 首次（uiStore.hasSeenMarkKnownConfirm=false）弹 `MarkKnownConfirmDialog`，确认后执行。
   */
  const handleLearnKnown = useCallback(() => {
    if (busyRef.current) return;
    const st = flowRef.current;
    if (!st) return;
    const meta = st.current ? session?.questionMeta[st.current.itemId] : undefined;
    const thai = meta ? session?.wordEntries[meta.wordId]?.thai ?? '' : '';
    if (!hasSeenMarkKnown) {
      setMarkKnownDialog({ visible: true, thai });
      return;
    }
    doLearnKnown();
  }, [doLearnKnown, hasSeenMarkKnown, session?.questionMeta, session?.wordEntries]);

  /**
   * 「不认识」——**注意**：原 App 的学卡只有「看答案 → 下一词 / 认识」两个正向动作
   * （R2_learn §S3 表里没有「不认识」按钮；`learnKind` 也不在任何 POST body 里，§10 #5）。
   * 本实现按任务书要求提供「不认识」，语义 = `completeLearnStudy`（记学过并进入待考池），
   * 与「下一词」同一函数，只是文案区分。testID 为重建名 `learn-study-unknown`（未确认）。
   */
  const handleLearnUnknown = useCallback(() => {
    handleLearnStudyDone();
  }, [handleLearnStudyDone]);

  /* —— 洗脑（本地 TTS 循环；本重建只切状态/进度文案）—— */
  const handleToggleBrainwash = useCallback(() => {
    setBrainwashIndex((cur) => {
      if (cur !== null) return null; // 停止
      return 0; // 从第一项开始（原 App：brainwash.start()）
    });
  }, []);

  /** 播放发音（原 App playAudio L2025986 / playTts L2026035）——未实现，仅日志 */
  const handlePlayAudio = useCallback(
    (slow?: boolean) => {
      console.warn('[study] playAudio/playTts 未实现（无音频引擎）', { slow: !!slow });
    },
    [],
  );

  /* ================================================================ *
   * 8) 通用作答入口 handleAnswer（L2026188）
   * ================================================================ */
  const handleAnswer = useCallback(
    (isCorrect: boolean) => {
      const timeSpent = Date.now() - questionStartRef.current; // L2026190–L2026197
      answeredRef.current = true;
      setAnswered(true); // L2026198–L2026206

      if (isLearn) {
        handleLearnAnswer(isCorrect, timeSpent); // L2026207 → L2027082
        return;
      }

      // —— review / focus / daily ——
      const drill = drillQueueRef.current; // slot58
      const qId = currentQuestion?.id ?? '';

      // ① 本地计分（drill 重试题不记，L2026240–L2026253）
      if (countsTowardScore(drill, qId)) {
        scoreRef.current.answered += 1;
        if (isCorrect) scoreRef.current.correct += 1;
      }

      // ② 错题收集（L2026255–L2026287）
      if (!isCorrect && currentQuestion) {
        if (drill) drillQueueRef.current = drillAnswerWrong(drill, qId); // L2026279–L2026287
        else setWrongList((prev) => [...prev, currentQuestion]); // L2026259–L2026278
      }

      // —— 四道闸门（L2026288–L2026327，§9.5）——
      const gate = shouldSyncProgress({
        currentQuestion,
        retryRound,
        drillQueue: drill,
        questionMeta: session?.questionMeta,
        sessionId: session?.session?.id,
        isCorrect,
        timeSpent,
      });
      if (!gate.sync) {
        if (gate.gate === 'missing-question-meta') {
          console.warn('[study] questionMeta not found for progress sync', {
            questionId: qId,
            currentIndex: index,
          }); // L2026298–L2026327
        }
        return;
      }

      // ③ 唯一写回：逐题 fire-and-forget（L2026395–L2026416），不 await、不读响应体
      const p = postAnswer(gate.payload)
        .catch((e: unknown) => {
          if (isSenseCardUnavailable(e)) {
            toast((e as { userMessage?: string }).userMessage ?? t('study:suspend.failed')); // L2026428–L2026442
            return;
          }
          console.warn('[study] Per-question progress sync failed', e); // L2026465–L2026488
        })
        .finally(() => {
          inflightRef.current.delete(p); // L2026489–L2026508
        });
      inflightRef.current.add(p);
    },
    [
      currentQuestion,
      handleLearnAnswer,
      index,
      isLearn,
      retryRound,
      session?.questionMeta,
      session?.session?.id,
      toast,
    ],
  );

  /* ================================================================ *
   * 9) 推进 / 组末（review）
   * ================================================================ */

  /** handleRoundEnd（slot129，L2027771–L2027827，§3.6.3 三分支） */
  const handleRoundEnd = useCallback(
    (wrongQs: Question[]) => {
      const d = reviewRoundDecision({ wrongCount: wrongQs.length, retryRound });
      if (d.action === 'complete') {
        // 全对 或 已达上限 3 → trackSessionCompleted + setCompleted(true)
        setCompleted(true); // L2027775–L2027777 / L2027783–L2027795
        return;
      }
      if (d.action === 'prompt') {
        // retryRound === 0 → setLocalRetryPrompt(true) → `session-round-complete`
        setLocalRetryPrompt(true); // L2027779–L2027780
        return;
      }
      // <3 → 本地重练轮（L2027785–L2027818）
      const st = localRetryState({ questions: wrongQs, retryRound });
      setQuestions(st.questions);
      setIndex(st.index);
      answeredRef.current = false;
      setAnswered(false);
      setRetryRound(st.retryRound);
      setWrongList(st.wrongList);
      questionStartRef.current = Date.now();
    },
    [retryRound],
  );

  /** continueDrill（slot131，主体 L2027934–L2028250，§3.6.4） */
  const continueDrill = useCallback(
    async (nextIndex: number) => {
      if (drillIndexGuardRef.current === nextIndex) return; // L2028040–L2028050 幂等
      drillIndexGuardRef.current = nextIndex;
      setDrillStatus('retrying'); // L2028058–L2028075 → `study-drill-retrying`

      const q = drillQueueRef.current;
      if (!q) {
        setDrillStatus('idle');
        return;
      }

      let next: StudySessionResponse | null = null;
      let fetchFailed = false;
      if (!q.exhausted && isDrill) {
        await Promise.all([...inflightRef.current]); // L2028066：等在飞上报落地
        try {
          const data = await fetchSession({
            mode,
            questionType,
            wordListId,
            currentWordListId: CURRENT_WORD_LIST_ID,
            locale: LOCALE,
            settings: settingsRef.current,
          }); // L2028080：同参数再拉一片
          if (data?.meta?.hasDueReview && data.questions?.length > 0) next = data; // ★ L2028017
        } catch (e) {
          console.warn('[study] continueDrill fetch failed', e);
          fetchFailed = true;
        }
      }

      if (fetchFailed && !next) {
        // `study-drill-load-error`（L2030918）：保留重试入口
        setDrillStatus('error');
        drillIndexGuardRef.current = null;
        return;
      }

      const { state, append } = drillNextChunk(q, next?.questions?.map((x) => x.id) ?? null); // L2028101
      drillQueueRef.current = state;

      const byId = new Map<string, Question>();
      [...questions, ...(next?.questions ?? [])].forEach((x) => byId.set(x.id, x));
      const appendedQs = append.map((id) => byId.get(id)).filter((x): x is Question => !!x);
      const mergedMeta = { ...(session?.questionMeta ?? {}), ...(next?.questionMeta ?? {}) };
      const newQs = filterWrongList(appendedQs, mergedMeta, seenWordIdsRef.current); // L2028134–L2028137

      if (newQs.length !== 0) {
        if (next) {
          const nxt = next;
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  questionMeta: { ...prev.questionMeta, ...nxt.questionMeta },
                  audioIndex: { ...(prev.audioIndex ?? {}), ...(nxt.audioIndex ?? {}) },
                  // vocabulary 原 App 按数组拼接（L2028173–L2028183）；这里保守取后者
                  vocabulary: nxt.vocabulary ?? prev.vocabulary,
                  session: nxt.session,
                }
              : prev,
          ); // L2028145–L2028190
        }
        setQuestions((prev) => [...prev, ...newQs]); // L2028191–L2028204
        setIndex((i) => i + 1); // L2028205–L2028212
        answeredRef.current = false;
        setAnswered(false);
        questionStartRef.current = Date.now();
      } else {
        setCompleted(true); // L2028218–L2028224（无新题 → 结算）
      }
      setDrillStatus('idle');
    },
    [isDrill, mode, questionType, questions, session?.questionMeta, wordListId],
  );

  /** handleNext（slot130，L2027879–L2027926） */
  const handleNext = useCallback(() => {
    const next = index + 1;
    if (next < questions.length) {
      if (drillQueueRef.current) {
        void continueDrill(index); // L2027896–L2027900
        return;
      }
      setIndex((i) => i + 1);
      answeredRef.current = false;
      setAnswered(false);
      questionStartRef.current = Date.now();
      return;
    }
    if (drillQueueRef.current) {
      void continueDrill(index);
      return;
    }
    const wrongQs = filterWrongList(wrongList, session?.questionMeta); // slot122，L2027256
    setWrongList(wrongQs);
    handleRoundEnd(wrongQs); // slot129
  }, [continueDrill, handleRoundEnd, index, questions.length, session?.questionMeta, wrongList]);

  /** handleSkip（slot132，L2028280–L2028418）：`study-skip-link` */
  const handleSkip = useCallback(
    (skipSource: 'typing_skip' | 'generic') => {
      if (!currentQuestion) return; // L2028283–L2028287
      const dedupeKey = `${retryRound}:${index}:${currentQuestion.id}`; // L2028289–L2028300
      if (skipGuardRef.current === dedupeKey) return;
      skipGuardRef.current = dedupeKey;
      // 埋点 trackStudyQuestionSkipped（L2028307–L2028351）—— 本重建只打日志
      console.log('[study] study_question_skipped', {
        questionType: currentQuestion.type,
        skipSource,
        sessionId: session?.session?.id,
        isNewWord: session?.questionMeta?.[currentQuestion.id]?.isNewWord,
        mode,
      });
      Keyboard.dismiss(); // L2028352–L2028355
      if (!drillQueueRef.current) setWrongList((prev) => [...prev, currentQuestion]); // L2028359–L2028370
      handleNext(); // L2028371–L2028416（同一套轮次决策）
    },
    [currentQuestion, handleNext, index, mode, retryRound, session?.questionMeta, session?.session?.id],
  );

  /* ================================================================ *
   * 10) 挂起（标为已掌握 / 认识）—— `learn-mark-known`
   *     handleSuspend / handleSuspendReviewWord（L2027287–L2027420 / L2027536）
   * ================================================================ */
  const handleSuspend = useCallback(async () => {
    if (busyRef.current) return;
    const wordId = currentMeta?.wordId;
    if (!wordId) return;
    busyRef.current = true;
    setSuspending(true);
    try {
      await suspendWord(wordId);
      seenWordIdsRef.current.add(wordId); // 本地已挂起 Set（slot117，L2027326–L2027331）
      // toast `suspend.done` + Undo（DELETE /api/study/suspended-words/{id}?undo=1）
      toast(
        t('study:suspend.done'),
        () => {
          void (async () => {
            try {
              await unsuspendWord(wordId, { undo: true });
              seenWordIdsRef.current.delete(wordId);
              toast(t('study:suspend.done'));
            } catch (e) {
              console.warn('[study] Undo suspend failed', e);
              toast(t('study:suspend.failed'));
            }
          })();
        },
        t('study:suspend.undo'),
      );
    } catch (e) {
      console.warn('[study] Suspend word failed', e);
      toast(t('study:suspend.failed'));
    } finally {
      busyRef.current = false;
      setSuspending(false);
    }
  }, [currentMeta?.wordId, toast]);

  /* ================================================================ *
   * 11) 路由辅助 / 结算页动作（§1.4 / §3.6.2）
   * ================================================================ */

  /** restartSession（L2024041–L2024113）：router.replace + 新 retryNonce 强制 remount */
  const restartSession = useCallback(
    (nextMode: StudyMode, keepQuestionType?: boolean) => {
      router.replace({
        pathname: '/study/session',
        params: {
          mode: nextMode,
          ...(keepQuestionType && questionType ? { questionType } : {}),
          ...(wordListId ? { wordListId } : {}),
          retryNonce: String(Date.now()), // L2024100–L2024108
        },
      });
    },
    [questionType, router, wordListId],
  );

  /**
   * 普通模式结算页的「重练错题 / 继续练习」（`course-complete-retry-primary-button`）：
   *   `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce:String(Date.now())})`
   *   （L2031204–L2031262）—— **不传错题 id**，重拉一份 session。
   */
  const retryServerSession = useCallback(() => {
    restartSession(mode ?? 'review', true);
  }, [mode, restartSession]);

  /** 普通模式结算页的「返回首页」（`course-complete-continue-button`）→ router.back()（L2031218–L2031245） */
  const backToHome = useCallback(() => {
    router.back();
  }, [router]);

  /** 重练轮结算页的「结束学习」：关提示 → trackSessionCompleted() → 结算（L2031218–L2031245） */
  const endStudyHandler = useCallback(() => {
    setLocalRetryPrompt(false); // L2027865–L2027877
    setCompleted(true);
    console.log('[study] study_session_completed', { sessionId: session?.session?.id });
  }, [session?.session?.id]);

  /** 重练轮结算页的「重练错题」：本地 setQuestions(wrongList) / index=0 / retryRound+1 / wrongList=[] */
  const confirmLocalRetry = useCallback(() => {
    setLocalRetryPrompt(false); // L2027833–L2027860
    const st = localRetryState({ questions: wrongList, retryRound });
    setQuestions(st.questions);
    setIndex(st.index);
    answeredRef.current = false;
    setAnswered(false);
    setRetryRound(st.retryRound);
    setWrongList(st.wrongList);
    questionStartRef.current = Date.now();
  }, [retryRound, wrongList]);

  /** 退出弹窗 onConfirm（L2029095–L2029125）：关弹窗 → 埋点（推测 trackAbandoned）→ router.back() */
  const handleExitConfirm = useCallback(() => {
    setExitModal(false);
    console.log('[study] study_session_abandoned', {
      sessionId: session?.session?.id,
      answered: scoreRef.current.answered,
    }); // `_closure2_slot134()`（推测 = trackAbandoned，§10 #2）
    router.back();
  }, [router, session?.session?.id]);

  /** 手动开始（`study-start-button`，L2029192 区）：写计时起点 + setStarted(true) + 埋点 */
  const handleStart = useCallback(() => {
    startedRef.current = true;
    startTsRef.current = Date.now();
    questionStartRef.current = Date.now();
    setStarted(true);
    console.log('[study] study_session_started', {
      session_id: session?.session?.id,
      mode: mode ?? 'daily',
      focus_question_type: questionType ?? null,
      word_list_id: wordListId ?? CURRENT_WORD_LIST_ID,
      total_questions: questions.length,
      new_words_count: session?.session?.newWordsCount ?? 0,
      review_words_count: session?.session?.reviewWordsCount ?? 0,
    }); // L792147–L792177
  }, [mode, questionType, questions.length, session?.session, wordListId]);

  /** 学习设置面板改动（uiStore 修改器；改动「从下一组题开始生效」，§6.2） */
  const handleSettingsChange = useCallback((patch: Partial<StudyUiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  /** 词书切换（`study-learn-blocked-switch-wordbook` / review 空态）→ restartSession 重拉 */
  const handleSwitchWordbook = useCallback(() => {
    // 原 App：WordbookSwitcher.open → PUT /api/study/current-word-list → restartSession
    console.warn('[study] wordbook switcher 未实现（mock：直接重启会话）', {
      candidates: MOCK_WORD_LISTS.map((w) => w.id),
    });
    restartSession(isLearn ? 'learn' : 'review');
  }, [isLearn, restartSession]);

  /* ================================================================ *
   * 12) 渲染（严格按 §1.5 的分支顺序）
   * ================================================================ */

  const accent = toneAccent(tone);
  const meta = session?.meta as Record<string, unknown> | undefined;
  const blockedReason = isLearn ? isLearnWordListBlocked(meta) : null;
  const learnEmptyReason = isLearn ? (session?.meta?.learnEmptyReason as string | undefined) : undefined;
  const reviewEmptyReason = !isLearn ? (meta?.reviewEmptyReason as string | undefined) : undefined;

  /* —— 分支 1：加载（session.loadingQuestions，L2030935 区） —— */
  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center} testID="session.loadingQuestions">
          <ActivityIndicator />
          <Text style={styles.loadingText}>{t('study:session.loadingQuestions')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 2：Learn 空态（study-learn-empty，L2029401；§2.4 B） —— */
  if (isLearn && questions.length === 0 && learnEmptyReason) {
    const descKey =
      learnEmptyReason === 'no_subscription'
        ? 'study:landing.learn.noSubscription'
        : learnEmptyReason === 'scope_uwe_only'
          ? 'study:landing.learn.scopeUweOnly'
          : learnEmptyReason === 'books_exhausted'
            ? 'study:landing.learn.booksExhausted'
            : learnEmptyReason === 'quota_reached'
              ? 'study:landing.learn.quotaReached'
              : 'study:landing.learn.quotaReached';
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="study-learn-empty">
          <StatusScaffold
            icon="school"
            testID="study-learn-empty-state"
            title={t('study:learn.empty.title')}
            description={t(descKey)}
          >
            <View testID="study-learn-empty-message" />
            {/* CTA 按 reason 分支（L2029447–L2029559） */}
            {learnEmptyReason === 'no_subscription' ? (
              <PrimaryButton
                testID="study-learn-empty-browse"
                label={t('study:landing.browseWordLists')}
                onPress={() => router.push('/word-lists/public')}
              />
            ) : learnEmptyReason === 'scope_uwe_only' ? (
              <PrimaryButton
                testID="study-learn-empty-settings"
                label={t('study:landing.learn.goSettings')}
                onPress={() => router.push('/settings/learning')}
              />
            ) : learnEmptyReason === 'books_exhausted' ? (
              <PrimaryButton
                testID="study-learn-empty-switch-wordbook"
                label={t('study:wordbook.switchAnother')}
                onPress={handleSwitchWordbook}
              />
            ) : (
              /* quota_reached / 其它 → primaryAction = undefined（无 CTA） */
              <View />
            )}
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 3：专项空态（study-review-empty-question-type，L2029567 区） —— */
  if (reviewEmptyReason === 'question_type_unavailable') {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="study-review-empty-question-type">
          <StatusScaffold
            icon="track_changes"
            testID="study-review-empty-question-type-state"
            title={session?.message ?? t('study:empty.noQuestions')}
          >
            <PrimaryButton
              testID="study-review-empty-change-question-type"
              label={t('dashboard:focusPractice.viewAll')}
              onPress={() => router.replace('/study/focus-practice')}
            />
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 4：复习空态（L2029567 / L2029651；§3.6.1） —— */
  if (reviewEmptyReason) {
    const isCurrentList = reviewEmptyReason === 'current_list_no_learned';
    return (
      <SafeAreaView style={styles.root}>
        <View
          style={styles.flex}
          testID={isCurrentList ? 'study-review-empty-current-list' : 'study-review-empty'}
        >
          <StatusScaffold
            icon={isCurrentList ? 'book' : 'calendar_today'}
            testID="study-review-empty-state"
            title={isCurrentList ? t('wordbook.noLearnedInCurrent') : t('study:review.emptyTitle')}
            description={isCurrentList ? t('wordbook.noLearnedInCurrentHint') : undefined}
          >
            {isCurrentList ? (
              <PrimaryButton
                testID="study-review-empty-switch-wordbook"
                label={t('study:wordbook.switchWordbook')}
                onPress={handleSwitchWordbook}
              />
            ) : (
              <PrimaryButton
                testID="study-review-go-learn"
                label={t('study:review.goLearn')}
                onPress={() => restartSession('learn')}
              />
            )}
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 7（提前）：Learn 加载失败（study-learn-load-failed，L2030998；§2.4 D） —— */
  if (loadFailed || !session) {
    if (isLearn) {
      return (
        <SafeAreaView style={styles.root}>
          <View style={styles.flex} testID="study-learn-load-failed">
            <StatusScaffold
              icon="cloud_off"
              role="alert"
              testID="study-learn-load-failed-state"
              title={t('study:errors.loadFailed')}
            >
              <PrimaryButton
                testID="page-error-retry"
                label={t('common:retry')}
                onPress={() => restartSession('learn', true)}
              />
            </StatusScaffold>
          </View>
        </SafeAreaView>
      );
    }
    // 非 learn 的加载失败/无数据 → 通用空态（session-empty，L2029771）
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="session-empty">
          <StatusScaffold
            icon="cloud_off"
            role="alert"
            testID="session-empty-state"
            title={t('study:errors.loadFailed')}
          >
            <PrimaryButton
              testID="session-empty-back"
              label={t('study:session.backToHome')}
              onPress={backToHome}
            />
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 8：词书阻断（study-learn-blocked，L2031059；§2.4 C） —— */
  if (blockedReason) {
    const canSwitch = MOCK_WORD_LISTS.length > 1;
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="study-learn-blocked">
          <StatusScaffold
            icon="lock"
            role="alert"
            testID="study-learn-blocked-state"
            title={t(learnBlockedTitleKey(blockedReason))}
          >
            {canSwitch ? (
              <PrimaryButton
                testID="study-learn-blocked-switch-wordbook"
                label={t('study:wordbook.switchAnother')}
                onPress={handleSwitchWordbook}
              />
            ) : (
              <PrimaryButton
                testID="study-learn-blocked-back"
                label={t('study:session.backToHome')}
                onPress={backToHome}
              />
            )}
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 6：drill 重试 / 失败（L2030914 / L2030918） —— */
  if (isDrill && drillStatus === 'retrying') {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center} testID="study-drill-retrying">
          <ActivityIndicator />
          <Text style={styles.loadingText}>{t('study:drill.retrying')}</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (isDrill && drillStatus === 'error') {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="study-drill-load-error">
          <StatusScaffold
            icon="cloud_off"
            role="alert"
            testID="study-drill-load-error-state"
            title={t('study:drill.loadError')}
          >
            <PrimaryButton
              testID="study-drill-load-error-state-retry"
              label={t('common:retry')}
              onPress={() => {
                setDrillStatus('idle');
                drillIndexGuardRef.current = null;
                void continueDrill(index);
              }}
            />
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 9/10：结算（session-complete / session-round-complete / study-learn-complete） —— */
  if (completed || localRetryPrompt) {
    if (isLearn) {
      return (
        <LearnCompleteView
          learnedCount={syncedList.length}
          pendingCount={failedList.length}
          quotaBlocked={quotaReached}
          todayLearned={todayLearned || syncedList.length}
          isRetryingPending={isRetryingPending}
          onRetryPending={() => void handleRetryPending()}
          onLearnMore={() => restartSession('learn', true)} // L2031341–L2031348
          onGoReview={() => restartSession('review')} // L2031350–L2031357
          onBackHome={() => router.replace('/(tabs)/(home)')} // router.dismissTo('/(tabs)/(home)')，L2031358
        />
      );
    }
    const xpEarned = Math.round((Date.now() - startTsRef.current) / 1000); // L2031139–L2031150
    if (localRetryPrompt && !completed) {
      // ★ 本地重练轮确认（= `session-round-complete`，§3.6.2 注）
      return (
        <SessionResultView
          isRoundMode
          correctCount={scoreRef.current.correct}
          totalCount={scoreRef.current.answered}
          xpEarned={xpEarned}
          wrongCount={wrongList.length}
          onRetry={confirmLocalRetry}
          onContinue={endStudyHandler}
          retryLabel={t('study:roundComplete.retryWrong')}
          continueLabel={t('study:roundComplete.endStudy')}
        />
      );
    }
    return (
      <SessionResultView
        isRoundMode={false}
        correctCount={scoreRef.current.correct}
        totalCount={scoreRef.current.answered}
        xpEarned={xpEarned}
        onRetry={retryServerSession} // router.replace + 新 retryNonce（L2031204–L2031262）
        onContinue={backToHome} // router.back()（L2031218–L2031245）
        retryLabel={t('study:complete.tryAgain')}
        continueLabel={t('study:session.backToHome')}
      />
    );
  }

  /* —— 分支 11：手动开始卡（study-entry，L2029248） —— */
  if (!started) {
    const sessionTitle = isLearn ? t('study:landing.learn.title') : t('study:landing.review.title');
    const summaryParts: string[] = [];
    const newCount = session?.session?.newWordsCount ?? (isLearn ? questions.length : 0);
    const reviewCount = session?.session?.reviewWordsCount ?? (isLearn ? 0 : questions.length);
    if (newCount > 0) summaryParts.push(t('study:loading.newWords', { count: newCount }));
    if (reviewCount > 0) summaryParts.push(t('study:loading.reviewWords', { count: reviewCount }));
    const description = `${summaryParts.join('\n')}\n${t('study:loading.autoPlayHint')}`;
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.flex} testID="study-entry">
          <StatusScaffold icon="school" title={sessionTitle} description={description}>
            <PrimaryButton
              testID="study-start-button"
              label={t('study:session.startStudy')}
              onPress={handleStart}
            />
          </StatusScaffold>
        </View>
      </SafeAreaView>
    );
  }

  /* —— 分支 12：正常答题 —— */
  const introduced = learnFlow ? learnFlowIntroducedCount(learnFlow) : 0;
  const total = questions.length;
  const progressValue = isLearn
    ? total > 0
      ? introduced / total
      : 0
    : total > 0
      ? index / total
      : 0;
  // learn：`learn.itemProgress`='第 {current} / {total} 项'（L2029035–L2029105）
  // 其它：`session.answeredCount`='已答 {count} 题'（L2029057）
  const countLabel = isLearn
    ? t('study:session.itemProgress', { current: introduced, total })
    : t('study:session.answeredCount', { count: scoreRef.current.answered });

  const showWordCard = isLearn && learnStep?.kind === 'study';
  const canSuspend = !!currentMeta?.wordId;

  return (
    <SafeAreaView style={styles.root}>
      {/* —— 顶栏：进度 / 退出 / 设置 / 标为已掌握（§3.3） —— */}
      <View style={styles.topBar} testID="progress-section-header-row">
        <Pressable
          onPress={() => setExitModal(true)}
          hitSlop={8}
          testID="study-exit-button"
          accessibilityRole="button"
          accessibilityLabel={t('study:session.exit')}
        >
          <Text style={styles.exitLabel}>{t('study:session.exit')}</Text>
        </Pressable>

        <Text style={styles.countLabel} testID="progress-count-label">
          {countLabel}
        </Text>

        <View style={styles.topBarTrailing}>
          {canSuspend ? (
            <Pressable
              testID="learn-mark-known"
              accessibilityRole="button"
              accessibilityLabel={t('study:suspend.markKnown')}
              disabled={suspending}
              onPress={() => void handleSuspend()}
              hitSlop={8}
              style={styles.iconHit}
            >
              <Text style={styles.checkIcon}>{'✓'}</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="study-settings-button"
            accessibilityRole="button"
            accessibilityLabel={t('study:settings.openButtonLabel')}
            onPress={() => setSettingsOpen(true)}
            hitSlop={8}
            style={styles.iconHit}
          >
            <Text style={styles.gearIcon}>{'⚙'}</Text>
          </Pressable>
        </View>
      </View>

      <View testID="progress-section-bar">
        <ProgressBar value={progressValue} tone={accent} />
      </View>

      {/* —— 顶部 banner（代替全局 toast，含 Undo） —— */}
      {banner ? (
        <View style={styles.banner} testID="study-toast">
          <Text style={styles.bannerText}>{banner.msg}</Text>
          {banner.undo ? (
            <Pressable onPress={banner.undo} hitSlop={8} testID="study-toast-undo">
              <Text style={styles.bannerUndo}>{banner.undoLabel ?? t('study:suspend.undo')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* 内容内进度（study-progress-in-content，L2030039） */}
      <View testID="study-progress-in-content" />

      {/* 复习来源标注（study-review-source，L2030237；仅 kind==='review'） */}
      {sessionKind === 'review' ? (
        <View style={styles.sourceRow} testID="study-review-source">
          <Text style={styles.sourceText}>
            {t('study:review.sourceCourse', { course: t('study:landing.review.title') })}
          </Text>
        </View>
      ) : null}

      {/* —— 主体 —— */}
      <View style={styles.body}>
        {showWordCard ? (
          <>
            <WordCard
              entry={currentEntry}
              locale={LOCALE}
              revealed={revealShown}
              onReveal={() => setRevealShown(true)}
              onPlayAudio={handlePlayAudio}
              revisiting={revisiting}
            />
            {revealShown ? (
              <View style={styles.knowRow}>
                <View style={styles.knowItem}>
                  {/* 「认识」→ MarkKnownConfirmDialog → markLearnStudyKnown（L2027548） */}
                  <PrimaryButton
                    testID="learn-study-known"
                    label={t('study:learn.know')}
                    onPress={handleLearnKnown}
                    tone="secondary"
                    compact
                  />
                </View>
                <View style={styles.knowItem}>
                  {/* 「不认识」= completeLearnStudy（见 handleLearnUnknown 注释） */}
                  <PrimaryButton
                    testID="learn-study-unknown"
                    label={t('study:learn.unknown')}
                    onPress={handleLearnUnknown}
                    tone="ghost"
                    compact
                  />
                </View>
              </View>
            ) : null}
          </>
        ) : currentQuestion ? (
          <QuestionCardV3
            card={{ kind: 'question', question: currentQuestion }}
            locale={LOCALE}
            learnMode={isLearn}
            skipCorrectFeedback={false}
            revealAnswer={
              isLearn
                ? { label: t('study:learn.reveal'), onReveal: () => setRevealShown(true) }
                : undefined
            }
            onAnswer={handleAnswer}
            onComplete={() => {
              if (isLearn && isLearnTestStep) void handleLearnTestDone();
              else handleNext();
            }}
            onSuspendWord={handleSuspend}
            suspending={suspending}
            // 「这题先跳过」（study-skip-link，L2030447）——仅非 learn 答题态
            onSkip={
              isLearn
                ? undefined
                : () =>
                    handleSkip(currentQuestion.type === 'meaning_to_writing' ? 'typing_skip' : 'generic')
            }
            skipLabel={t('study:session.skipQuestion')}
          />
        ) : (
          <View style={styles.center}>
            <Text style={styles.subtitle}>{t('study:empty.noQuestions')}</Text>
          </View>
        )}
      </View>

      {/* —— 底部 host（session-footer / -host / -submit） —— */}
      <View testID="session-footer-host">
        <View testID="session-footer">
          {answered && !showWordCard ? (
            <View style={styles.feedbackWrap} testID="session-footer-submit">
              {/* 反馈继续（feedback-continue-button，§7.3 #20） */}
              <PrimaryButton
                testID="feedback-continue-button"
                label={t('common:continue')}
                onPress={() => {
                  if (isLearn && isLearnTestStep) void handleLearnTestDone();
                  else if (isLearn) handleLearnStudyDone();
                  else handleNext();
                }}
                loading={drillStatus === 'retrying'}
              />
            </View>
          ) : null}

          {/* learn 学卡步专属底栏（learn-bottom-bar，L2030513） */}
          {showWordCard ? (
            <LearnBottomBar
              items={questions.map((q) => {
                const m = session?.questionMeta[q.id];
                const entry = m ? session?.wordEntries[m.wordId] : undefined;
                const st = learnFlow;
                const studied =
                  !!st &&
                  (st.studied.includes(q.id) || st.passed.includes(q.id) || st.removed.includes(q.id));
                return { itemId: q.id, thai: entry?.thai ?? q.id, studied };
              })}
              brainwashIndex={brainwashIndex}
              revisiting={revisiting}
              onNext={handleLearnStudyDone}
              onBackToCurrent={() => setRevisiting(false)}
              onToggleBrainwash={handleToggleBrainwash}
              onShadowing={() =>
                console.warn('[study] 跟读（LearnShadowHoldButton）未实现：无录音/ASR')
              }
            />
          ) : null}
        </View>
      </View>

      {/* —— 退出确认弹窗（ExitConfirmModal，§3.3 / §3.6.5） —— */}
      <ExitConfirmModal
        visible={exitModal}
        pendingCount={failedList.length}
        onContinue={() => setExitModal(false)}
        onExit={handleExitConfirm}
      />

      {/* —— 学习设置面板（study-settings-sheet，§6.2） —— */}
      <StudySettingsPanel
        visible={settingsOpen}
        settings={settings}
        isPro={isPro}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      {/* —— 「认识」首次确认弹窗（MarkKnownConfirmDialog，L1985138） —— */}
      <MarkKnownConfirmDialog
        visible={markKnownDialog.visible}
        thai={markKnownDialog.thai}
        onConfirm={() => {
          setMarkKnownDialog({ visible: false, thai: '' });
          setHasSeenMarkKnown(true);
          doLearnKnown();
        }}
        onCancel={() => setMarkKnownDialog({ visible: false, thai: '' })}
      />
    </SafeAreaView>
  );
}

/* ================================================================== *
 * 样式（重建件；色值见 theme.ts）
 * ================================================================== */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  loadingText: { color: colors.textSubtle, fontSize: fontSize.body },
  subtitle: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  exitLabel: { color: colors.textSubtle, fontSize: fontSize.body },
  countLabel: { flex: 1, textAlign: 'center', fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  topBarTrailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconHit: { padding: spacing.xs },
  checkIcon: { fontSize: 20, color: colors.success, fontWeight: '700' },
  gearIcon: { fontSize: 18, color: colors.textSubtle },
  banner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: '#FFFAEB',
    borderRadius: radius.md,
    padding: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  bannerText: { color: '#B54708', fontSize: fontSize.body, flex: 1 },
  bannerUndo: { color: colors.primary, fontWeight: '700', fontSize: fontSize.body },
  sourceRow: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  sourceText: { fontSize: fontSize.caption, color: colors.textSubtle },
  body: { flex: 1, paddingTop: spacing.xs },
  knowRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  knowItem: { flex: 1 },
  feedbackWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
});
