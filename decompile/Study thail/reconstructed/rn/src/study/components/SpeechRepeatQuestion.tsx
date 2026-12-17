/**
 * SpeechRepeatQuestion.tsx — 跟读（= study 的 oralPractice 类题型）
 *
 * 证据（R6_types §4 / §7.8）：
 *   - 注册表：`speech_repeat` → 本组件（mod 8745，1951051–1953396），属于 `SINGLE_ATTEMPT_TYPES`
 *   - 录音 UI：`RecordingMai` / `PulseText`；hook `useRecorder`（mod 8223，1747549）/
 *     `useHoldToRecord`（mod 8714，1927789）
 *   - 判分：录完把 ASR 文本交给 `onSpeechResult`，`isSpeechTextMatch`（L1938914）决定 isCorrect
 *     = `checkWriteAnswer(normalizeForSpeech(spoken), normalizeForSpeech(expected))`
 *   - 预期答案：`question.trainerParagraph` → `resolveTrainerParagraph`；否则
 *     `targetSlug` / `phraseId` / `sentenceId` 命中词汇池 / 短语池 / 句子池
 *     （四处缺失时 `contractViolation('speech_repeat xxx 未命中…池')`）
 *   - learn 侧另有独立的跟读 UI：`LearnShadowCard`（mod 8858，`learn-shadowing-record` 2036957）
 *
 * ⚠ 本重建**不接麦克风 / 不做 ASR**：
 *   - `USE_MOCK = true` 时，按「说完了」按钮用 expected 文本模拟 ASR 结果（必过）
 *   - 真实工程里请把 `onSpeechResult` 接到你的 ASR（或原生 `NativeRecorder`），
 *     并把 `spokenText` 通过 prop 传进来
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { deriveExpectedAnswerText, isSpeechTextMatch, speechFeedbackKind } from '../grading';
import { USE_MOCK } from '../api';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface SpeechRepeatExtraProps {
  /** 外部 ASR 结果（真实工程里由录音回调写入）；mock 下可留空 */
  spokenText?: string;
  /** 传给 ASR 的分数基准（原 App 的 scoreBasis ∈ {'accuracy', …}） */
  scoreBasis?: string;
}

export function SpeechRepeatQuestion(props: QuestionComponentProps & SpeechRepeatExtraProps) {
  const { question, locale, solved, onAttempt, onSpeechResult, spokenText, scoreBasis } = props;
  const [recording, setRecording] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);

  const expected = useMemo(
    () => deriveExpectedAnswerText(question, locale) ?? question.expected ?? question.thai ?? '',
    [question, locale],
  );

  function finishRecording(text: string) {
    setRecording(false);
    setHeard(text);

    const passed = isSpeechTextMatch(text, expected);
    const kind = speechFeedbackKind({
      passed,
      textMatched: passed,
      scoreBasis: scoreBasis ?? 'accuracy',
    });

    // 原 App：组件把 ASR 结果交给 onSpeechResult；QuestionCardV3 再回 onAnswer
    onSpeechResult?.({ passed, text, scoreBasis: scoreBasis ?? 'accuracy' });
    void kind; // 反馈分支（passed / textRightScoreLow / textRightAccuracyLow）由父层展示
    onAttempt(passed, text, { text });
  }

  // ★ SINGLE_ATTEMPT：底栏「提交」按钮（course-v3-check-inactive）触发同一提交动作
  props.registerSubmit?.(() => handlePressDone());

  function handlePressDone() {
    if (solved) return;
    if (USE_MOCK) {
      // mock：假设 ASR 完全听对
      finishRecording(expected);
      return;
    }
    // 真实工程：这里应当停止录音并等 ASR 回调，再由外部写入 spokenText
    if (spokenText != null) finishRecording(spokenText);
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>{'跟读下面这句话'}</Text>
        <Text style={styles.target} testID="course-v3-speech-paragraph-thai">
          {expected || '—'}
        </Text>

        <Pressable
          testID="course-v3-speech-record"
          onPressIn={() => {
            if (!solved) setRecording(true);
          }}
          onPressOut={() => setRecording(false)}
          disabled={solved}
          style={[styles.recordBtn, recording && styles.recordBtnActive]}
        >
          <Text style={[styles.recordLabel, recording && styles.recordLabelActive]}>
            {recording ? '正在录音…' : '按住说话'}
          </Text>
        </Pressable>

        {heard != null ? (
          <View style={styles.heardBox}>
            <Text style={styles.heardLabel}>{'识别结果'}</Text>
            <Text style={styles.heardText}>{heard}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          testID="course-v3-speech-recording-stop"
          onPress={handlePressDone}
          disabled={solved}
          style={[styles.doneBtn, solved && styles.doneBtnDisabled]}
        >
          <Text style={styles.doneLabel}>{'说完了'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  hint: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  target: { fontSize: fontSize.title, fontWeight: '600', color: colors.text, textAlign: 'center', lineHeight: 30 },
  recordBtn: {
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  recordBtnActive: { backgroundColor: '#FEF3F2', borderColor: colors.danger },
  recordLabel: { fontSize: fontSize.bodyLg, color: colors.text, fontWeight: '600' },
  recordLabelActive: { color: colors.danger },
  heardBox: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  heardLabel: { fontSize: fontSize.caption, color: colors.textSubtle },
  heardText: { fontSize: fontSize.bodyLg, color: colors.text },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  doneBtn: {
    borderRadius: radius.md,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  doneBtnDisabled: { opacity: 0.45 },
  doneLabel: { color: colors.primaryText, fontSize: fontSize.bodyLg, fontWeight: '600' },
});

export default SpeechRepeatQuestion;
