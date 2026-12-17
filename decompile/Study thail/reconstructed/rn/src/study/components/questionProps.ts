/**
 * questionProps.ts — 题型组件的公共 props
 *
 * 原 App（R6_types §1）：`QuestionCardV3` 把题型组件渲染成
 *   <Card question unit vocabIndex locale levelTheme trainerArtifacts
 *         onAttempt={…} onSpeechResult={…} solved={…} scoring={…}
 *         revealAnswer={reveal ? {label, onReveal} : undefined} />    （L1937714–1937729）
 * 即：**组件侧用 `onAttempt(isCorrect, …)` 回报**，不是 `onAnswer`（`onAnswer` 是 study/session
 * 传给 QuestionCardV3 的 prop）。这里只保留本重建用到的字段，其余标「未确认」。
 */
import { Question } from '../types';

export interface RevealAnswerProp {
  label: string;
  onReveal: () => void;
}

export interface QuestionComponentProps {
  question: Question;
  locale: string;
  /** 是否已作答（原 App 的 solved；`handleSelect` 里 `if (solved) return;`，L1946796） */
  solved: boolean;
  /**
   * learn 模式：未揭晓且未作答时，主按钮文案取 `revealAnswer.label`（= `learn.reveal`），
   * testID = `study-learn-reveal`（L1947545–1947552）——「learn 模式先看答案再提交」。
   */
  learnMode?: boolean;
  revealAnswer?: RevealAnswerProp;
  /**
   * `SINGLE_ATTEMPT_TYPES.has(question.type)`（L1938086–L1938090）。
   * 为 true 时：**只能作答一次**，不显示 footer 的重试入口；为 false 时允许组件内部「重试」
   * （例：`word_boundary` 的 `course-v3-boundary-retry`，L1954539）。
   */
  singleAttempt?: boolean;
  /** 允许重试（= !singleAttempt） */
  retryAllowed?: boolean;
  /**
   * 把组件自己的「提交」动作注册给 QuestionCardV3 的底栏按钮
   * （`course-v3-check-inactive`，仅在 SINGLE_ATTEMPT 题型下渲染，L1937775）。
   */
  registerSubmit?: (fn: () => void) => void;
  onAttempt: (isCorrect: boolean, feedback?: string, payload?: unknown) => void;
  /** 用例：`revealAnswer.onReveal()`，对应原组件里的 `onReveal?.()`（L1947486 等） */
  onRequireReveal?: () => void;
  /** 语音题回调（原 App 的 onSpeechResult）；本重建用 onAttempt 直接给结果 */
  onSpeechResult?: (payload: {
    passed: boolean;
    text?: string;
    scoreBasis?: string;
  }) => void;
  /** training artifacts（原 App 的 trainerArtifacts，含 speech_repeat 素材）——本重建未使用 */
  trainerArtifacts?: unknown;
  /** 语音题的 ASR 结果（本重建在 mock 下由会话注入；原 App 来自 useRecorder） */
  spokenText?: string;
  scoreBasis?: string;
}

/** 统一的「本地判分 → onAttempt」调用形状：feedback 为展示文本，payload 为参会者信息 */
export type AttemptFn = (
  isCorrect: boolean,
  feedback?: string,
  payload?: { selectedId?: string; selectedTexts?: string[]; text?: string },
) => void;
