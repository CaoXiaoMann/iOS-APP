/**
 * ToneDecisionQuestion.tsx — 声调判定（4 步引导 → 目标调）
 *
 * 证据（R6_types §3.3 / §4 / §7.9）：
 *   - 注册表：`tone_decision` → 本组件（mod 8750，1955154–1955958），属于 `SINGLE_ATTEMPT_TYPES`
 *   - `pick(...)`（1955540）：4 步（`buildSteps` 构造：①调号 ②辅音类 ③死活音节 ④元音长短）
 *     → 结果与 `expectedToneV3(...)`（mod 8733）比对
 *   - 题干：`vocab.thai + ' → ' + toneLabels[question.decision.tone]`（§3.2 case 275）
 *   - 引导文案来自 `toneDecisionStrings(locale)`（zh / zh-Hant / en / ko / ja）
 *     ⚠ 具体措辞**未确认** → 这里用中文占位标签
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { ConsonantClass, ThaiTone, ToneMark, expectedToneV3 } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export const TONE_LABELS_ZH: Record<string, string> = {
  mid: '中调',
  low: '低调',
  falling: '降调',
  high: '高调',
  rising: '升调',
};

interface StepOption {
  value: string;
  label: string;
}
interface Step {
  key: 'mark' | 'initialClass' | 'liveDead' | 'vowelLength';
  title: string;
  options: StepOption[];
}

/** `buildSteps`（1955540 区）的 4 步；标签文案未确认，用中文占位 */
const STEPS: Step[] = [
  {
    key: 'mark',
    title: '① 有没有调号？',
    options: [
      { value: 'none', label: '没有调号' },
      { value: 'mai-ek', label: '่ ไม้เอก' },
      { value: 'mai-tho', label: '้ ไม้โท' },
      { value: 'mai-tri', label: '๊ ไม้ตรี' },
      { value: 'mai-chattawa', label: '๋ ไม้จัตวา' },
    ],
  },
  {
    key: 'initialClass',
    title: '② 辅音属于哪一类？',
    options: [
      { value: 'A', label: 'A 类' }, // 原文用 A/B/C 三组；具体中文名未确认
      { value: 'B', label: 'B 类' },
      { value: 'C', label: 'C 类' },
    ],
  },
  {
    key: 'liveDead',
    title: '③ 是活音节还是死音节？',
    options: [
      { value: 'live', label: '活音节' },
      { value: 'dead', label: '死音节' },
    ],
  },
  {
    key: 'vowelLength',
    title: '④ 元音长还是短？',
    options: [
      { value: 'short', label: '短元音' },
      { value: 'long', label: '长元音' },
    ],
  },
];

type Picks = Partial<Record<Step['key'], string>>;

export function ToneDecisionQuestion(props: QuestionComponentProps) {
  const { question, solved, onAttempt } = props;
  const [picks, setPicks] = useState<Picks>({});

  const thai = typeof question.thai === 'string' ? question.thai : '—';
  const decision = question.decision ?? { tone: '' };
  const targetTone = decision.tone as ThaiTone | '';
  const targetLabel = TONE_LABELS_ZH[String(targetTone)] ?? String(targetTone);

  const complete = useMemo(() => STEPS.every((s) => typeof picks[s.key] === 'string'), [picks]);

  // ★ SINGLE_ATTEMPT：底栏「提交」按钮（course-v3-check-inactive）触发同一提交动作
  props.registerSubmit?.(() => handleSubmit());

  function handleSubmit() {
    if (solved || !complete) return;
    const markRaw = picks.mark === 'none' ? null : (picks.mark as ToneMark);
    const judged = expectedToneV3({
      mark: markRaw,
      liveDead: (picks.liveDead as 'live' | 'dead') ?? 'live',
      initialClass: (picks.initialClass as ConsonantClass) ?? 'B',
      vowelLength: (picks.vowelLength as 'short' | 'long') ?? 'long',
    });
    const isCorrect = judged !== null && judged === targetTone;
    onAttempt(isCorrect, judged ? TONE_LABELS_ZH[judged] ?? judged : undefined, { text: judged ?? '' });
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.promptBox}>
          <Text style={styles.thai}>{thai}</Text>
          <Text style={styles.target}>{`目标：${targetLabel}`}</Text>
        </View>

        {STEPS.map((step) => (
          <View key={step.key} style={styles.step}>
            <Text style={styles.stepTitle}>{step.title}</Text>
            <View style={styles.stepOptions}>
              {step.options.map((o) => {
                const active = picks[step.key] === o.value;
                return (
                  <Pressable
                    key={o.value}
                    testID={`study-tone-${step.key}-${o.value}`}
                    disabled={solved}
                    onPress={() => setPicks((prev) => ({ ...prev, [step.key]: o.value }))}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          testID="study-tone-submit"
          label={t('common:check')}
          onPress={handleSubmit}
          disabled={solved || !complete}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  promptBox: { alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md },
  thai: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text },
  target: { fontSize: fontSize.bodyLg, color: colors.textSubtle },
  step: { gap: spacing.sm },
  stepTitle: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  stepOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionActive: { borderColor: colors.primary, backgroundColor: '#EFF8FF' },
  optionText: { fontSize: fontSize.body, color: colors.text },
  optionTextActive: { color: colors.primary, fontWeight: '600' },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
});

export default ToneDecisionQuestion;
