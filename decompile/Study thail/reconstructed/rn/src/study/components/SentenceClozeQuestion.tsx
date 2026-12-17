/**
 * SentenceClozeQuestion.tsx — 句子填空
 *
 * 证据（R6_types §7.4）：
 *   - 注册表：`sentence_cloze` → 本组件（mod 8744，1950513–1951050）
 *   - `handleCheck`（1950943）：
 *       if (solved) return; if (selected == null) return;
 *       isCorrect = (selectedText === blank.thai)         // 严格字符串比较
 *       onAttempt(isCorrect, thaiDisplayForm(selectedText), selectedText)
 *   - 预期答案派生：`resolveSentenceClozeBlank(question, unit)` → `thai（translation）`（1938105）
 *   - ⚠ **未确认**：`blank` 的外层结构（句子对象/空位对象的字段名）与选项池字段名。
 *     本重建的读取顺序：`question.blank.thai` → `question.clozeSentence.thai` → `question.thai`；
 *     选项池：`question.options`（元素含 `thai`）。
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

interface ClozeOption {
  id: string;
  thai: string;
}

function readCloze(question: QuestionComponentProps['question']): {
  sentenceThai: string;
  blankThai: string;
  options: ClozeOption[];
} {
  const q = question as unknown as Record<string, unknown>;
  const blankThai = question.blank?.thai ?? '';
  const sentenceObj = question.clozeSentence as Record<string, unknown> | undefined;
  const sentenceThai =
    (typeof sentenceObj?.thai === 'string' ? (sentenceObj!.thai as string) : '') ||
    (typeof q.thai === 'string' ? (q.thai as string) : '');

  const rawOptions = Array.isArray(question.options) ? question.options : [];
  const options: ClozeOption[] = rawOptions.map((o, i) => ({
    id: o.id ?? `opt_${i}`,
    thai: o.thai ?? (typeof o.text === 'string' ? o.text : '') ?? '',
  }));

  return { sentenceThai, blankThai, options };
}

export function SentenceClozeQuestion(props: QuestionComponentProps) {
  const { question, solved, learnMode, revealAnswer, onAttempt } = props;
  const { sentenceThai, blankThai, options } = useMemo(() => readCloze(question), [question]);
  const [selected, setSelected] = useState<ClozeOption | null>(null);

  /** 句子按「___」/「____」占位切开（未确认占位符写法，两种都试） */
  const parts = useMemo(
    () => sentenceThai.split(/_{2,}/),
    [sentenceThai],
  );

  function handleCheck() {
    if (solved) return; // 1950943
    if (!selected) return;
    const isCorrect = selected.thai === blankThai; // 严格字符串比较
    onAttempt(isCorrect, selected.thai, { selectedId: selected.id, text: selected.thai });
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* —— 带空的句子 —— */}
        <View style={styles.sentenceWrap}>
          <Text style={styles.sentenceText}>
            {parts.length > 1 ? (
              <>
                {parts[0]}
                <Text style={styles.blank}>
                  {selected ? selected.thai : '＿＿＿'}
                </Text>
                {parts.slice(1).join('')}
              </>
            ) : (
              <>
                {sentenceThai || '—'}
                <Text style={styles.blank}>{selected ? selected.thai : '＿＿＿'}</Text>
              </>
            )}
          </Text>
        </View>

        {/* —— 选项 —— */}
        <View style={styles.options}>
          {options.map((o) => {
            const isSelected = selected?.id === o.id;
            return (
              <Pressable
                key={o.id}
                testID={`course-v3-cloze-tile-${o.id}`}
                disabled={solved}
                onPress={() => setSelected(o)}
                style={[styles.option, isSelected && styles.optionSelected]}
              >
                <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{o.thai}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {learnMode && revealAnswer && !selected ? (
          <PrimaryButton
            testID="study-learn-reveal"
            label={revealAnswer.label ?? t('study:learn.reveal')}
            onPress={() => revealAnswer.onReveal?.()}
          />
        ) : (
          <PrimaryButton
            testID="course-v3-cloze-check"
            label={t('common:check')}
            onPress={handleCheck}
            disabled={solved}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  sentenceWrap: { paddingTop: spacing.lg },
  sentenceText: { fontSize: fontSize.title, lineHeight: 32, color: colors.text },
  blank: { color: colors.primary, fontWeight: '700' },
  options: { gap: spacing.sm },
  option: {
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: '#EFF8FF' },
  optionText: { fontSize: fontSize.bodyLg, color: colors.text },
  optionTextSelected: { color: colors.primary, fontWeight: '600' },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
});

export default SentenceClozeQuestion;
