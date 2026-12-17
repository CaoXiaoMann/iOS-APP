/**
 * QuestionCardV3.tsx — 题卡：按 `question.type` 查注册表渲染题型组件 + 一次性作答守卫
 *
 * 证据（R6_types §1 / §7.1；mod 8729，1936827–1938099；UI_SPEC §3.4 / §4.3）：
 *   props: card{kind,question}, unit, vocabIndex, locale, levelTheme, trainerArtifacts,
 *          onComplete, onAnswer, skipCorrectFeedback, onSkipCorrect, onSuspendWord,
 *          suspending, revealAnswer, scoring(=默认 'completion'), learnKind
 *   - `const Card = COURSE_V3_QUESTION_REGISTRY[question.type]`（L1937231–L1937235）
 *   - 未注册 → `contractViolation('mobile question.type 未注册题型组件', {questionType, questionId})`
 *     （L1937237–L1937244）→ **不渲染、不上报**
 *   - 渲染：`<View testID={'course-v3-question-' + question.type}>`（L1937714–L1937729）
 *   - 一次性守卫（_fun71398，≈L1937090–L1937160）：
 *       if (!hasAttempted.current) {
 *         hasAttempted.current = true;
 *         setFirstCorrect(isCorrect);
 *         props.onAnswer(isCorrect);                       // ★ 通向 study/session.handleAnswer
 *         if (props.skipCorrectFeedback && isCorrect) props.onComplete();
 *       }
 *     → 所以**每道题只会向 study/session 上报一次**
 *   - `learnKind`（认识/不认识）在这里被读入后**不再使用**（L1936903），两处 POST body 都没有它
 *   - 反馈区 `course-v3-feedback`（`solved === true` 时渲染，L1937790）
 *   - 「检查/提交」按钮 `course-v3-check-inactive`（`strings.submit`）：**仅 4 个 SINGLE_ATTEMPT 题型**
 *     且未解决时渲染（L1937775 / L1937765–L1937790）
 *   - 「这题先跳过」`study-skip-link`：非 learn 的答题态（learn 走自己的底栏），L2030447
 *
 * 本重建只保留用得到的 props，其余（unit / vocabIndex / levelTheme / trainerArtifacts / scoring）
 * 明确标注为「未使用 / 未确认」。
 */
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Question } from '../types';
import { RevealAnswerProp } from './questionProps';
import { SINGLE_ATTEMPT_TYPES, contractViolation, lookupQuestionComponent } from '../questionRegistry';
import { deriveExpectedAnswerText } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface QuestionCardProps {
  /** 原 App：`card = {kind:'question', question}` */
  card: { kind: 'question'; question: Question };
  locale: string;
  /** 题卡 → 会话：判分回调（study/session 的 handleAnswer） */
  onAnswer: (isCorrect: boolean) => void;
  /** 答对且 skipCorrectFeedback 为真时立刻触发 */
  onComplete?: () => void;
  skipCorrectFeedback?: boolean;
  /** 「看答案」：{label, onReveal}（learn 模式用） */
  revealAnswer?: RevealAnswerProp;
  /** learn 模式（影响按钮文案/testID 与「跳过」是否显示） */
  learnMode?: boolean;
  /** 挂起（已掌握）——会话顶栏也有；本重建由会话顶栏承担 */
  onSuspendWord?: () => void;
  suspending?: boolean;
  /** 跳过（`study-skip-link`，L2030444）——learn 不显示 */
  onSkip?: () => void;
  skipLabel?: string;
  /** 原 App 的所有字段都透传进来，这里只声明未使用的占位（标记未使用） */
  unit?: unknown;
  vocabIndex?: unknown;
  levelTheme?: unknown;
  trainerArtifacts?: unknown;
  scoring?: string;
  learnKind?: string | null;
}

export function QuestionCardV3(props: QuestionCardProps) {
  const { card, locale, onAnswer, onComplete, skipCorrectFeedback, revealAnswer, learnMode } = props;
  const question = card.question;

  const Card = useMemo(() => lookupQuestionComponent(question.type), [question.type]);
  const hasAttempted = useRef(false);
  const submitRef = useRef<(() => void) | null>(null);
  const [solved, setSolved] = useState(false);
  const [revealShown, setRevealShown] = useState(false);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);

  if (!Card) {
    // L1937237–L1937244：未注册 → contractViolation，不渲染、不上报
    contractViolation('mobile question.type 未注册题型组件', {
      questionType: question.type,
      questionId: question.id,
    });
    return null;
  }

  /** SINGLE_ATTEMPT_TYPES（L1938086–L1938090）：只有一次作答机会 */
  const singleAttempt = SINGLE_ATTEMPT_TYPES.has(question.type);

  function handleAttempt(isCorrect: boolean) {
    if (hasAttempted.current) return; // 一次性守卫（_closure2_slot10）
    hasAttempted.current = true;
    setSolved(true);
    setLastCorrect(isCorrect);
    onAnswer(isCorrect); // 通向 study/session.handleAnswer
    if (skipCorrectFeedback && isCorrect) onComplete?.();
  }

  const expectedText = deriveExpectedAnswerText(question, locale);

  return (
    <View style={styles.root} testID={`course-v3-question-${question.type}`}>
      <Card
        question={question}
        locale={locale}
        solved={solved}
        learnMode={learnMode}
        singleAttempt={singleAttempt}
        retryAllowed={!singleAttempt}
        registerSubmit={(fn) => {
          submitRef.current = fn;
        }}
        // learn 模式下未揭晓时给「看答案」；揭晓后撤掉，按钮回到「检查」
        revealAnswer={
          revealAnswer && !revealShown
            ? {
                label: revealAnswer.label,
                onReveal: () => {
                  setRevealShown(true);
                  revealAnswer.onReveal();
                },
              }
            : undefined
        }
        onAttempt={handleAttempt}
        trainerArtifacts={props.trainerArtifacts}
      />

      {/* —— 反馈区（course-v3-feedback，L1937790） —— */}
      {solved ? (
        <View style={styles.feedback} testID="course-v3-feedback">
          <Text style={[styles.feedbackTitle, { color: lastCorrect ? colors.success : colors.danger }]}>
            {lastCorrect ? t('study:feedback.correct') : t('study:feedback.incorrect')}
          </Text>
          {!lastCorrect && expectedText ? (
            <Text style={styles.feedbackLine}>
              <Text style={styles.feedbackLabel}>{t('study:feedback.correctAnswer')}</Text>
              {expectedText}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* —— 底部：SINGLE_ATTEMPT 题型的「提交」按钮（course-v3-check-inactive，L1937775） —— */}
      {singleAttempt && !solved ? (
        <View style={styles.footerRow}>
          <TouchableOpacity
            onPress={() => submitRef.current?.()}
            testID="course-v3-check-inactive"
            accessibilityRole="button"
            accessibilityLabel={t('common:submit')}
            style={styles.submitBtn}
          >
            <Text style={styles.submitLabel}>{t('common:submit')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* —— 「这题先跳过」study-skip-link（非 learn 答题态；L2030447） —— */}
      {props.onSkip && !learnMode ? (
        <View style={styles.footerRow}>
          <TouchableOpacity onPress={props.onSkip} testID="study-skip-link" hitSlop={8}>
            <Text style={styles.skipLabel}>{props.skipLabel ?? t('study:session.skipQuestion')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  feedback: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  feedbackTitle: { fontSize: fontSize.body, fontWeight: '700' },
  feedbackLine: { fontSize: fontSize.body, color: colors.text },
  feedbackLabel: { color: colors.textSubtle },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  submitBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  submitLabel: { color: colors.primaryText, fontWeight: '600', fontSize: fontSize.bodyLg },
  skipLabel: { color: colors.textSubtle, fontSize: fontSize.body },
});

export default QuestionCardV3;
