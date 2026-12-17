/**
 * AssembleQuestion.tsx — 拼句 / 听音拼句 / 拼词（音节拼装）
 *
 * 证据（R6_types §7.3）：
 *   - 注册表：`assemble_thai` / `assemble_audio` / `assemble_word`（mod 8738，1944743–1946204）
 *     `assemble_word` = study 侧的 `syllableAssembly`（音节拼装）
 *   - 组件自带 `arraysEqual`（1944796–1944820）：`a.length === b.length && a.every((v,i)=>v===b[i])`
 *     —— 与 mod 8731 的 arraysMatchExact 等价（没复用 8731）
 *   - `handleSubmit`（1946037）：
 *       if (solved) return;
 *       if (selectedChips.length === 0) { onReveal?.(); return; }
 *       texts = selectedChips.map(c => c.text);
 *       if (arraysEqual(texts, question.pieces)) { onAttempt(true, undefined, texts) }
 *       else { onAttempt(false, texts.join(' '), texts) }
 *     → **按 chip 文本数组严格顺序相等判分**（不是 id 比较）
 *   - 预期答案：`assemble_word` → `pieces.join('')`；`assemble_thai/assemble_audio` → 句子池的 sentence.thai
 *
 * ⚠ 未确认：chip 池（bank）是否由服务端另发（例如 `question.bank` / 干扰片）。
 *   本重建用 `question.pieces` 打乱后的副本当 bank（`bank` 字段若存在则优先用它）。
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { checkSyllableOrder } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

interface Chip {
  /** 稳定 key（同一片可能出现多次 → 加序号） */
  key: string;
  text: string;
}

export function AssembleQuestion(props: QuestionComponentProps) {
  const { question, solved, learnMode, revealAnswer, onAttempt } = props;
  const pieces = useMemo(() => question.pieces ?? [], [question]);
  const bankTexts = useMemo(() => {
    const raw = (question as unknown as Record<string, unknown>).bank;
    const list = Array.isArray(raw) && raw.every((x) => typeof x === 'string') ? (raw as string[]) : pieces;
    // 简单确定性打乱：避免每次 render 顺序跳动（不用 Math.random，保证可复现）
    return list
      .map((text, i) => ({ text, i }))
      .sort((a, b) => (a.text.length === b.text.length ? b.i - a.i : a.text.length - b.text.length))
      .map((x) => x.text);
  }, [pieces, question]);

  const [selected, setSelected] = useState<Chip[]>([]);

  const bank: Chip[] = useMemo(() => {
    const used = new Map<string, number>();
    return bankTexts.map((text, idx) => {
      const n = used.get(text) ?? 0;
      used.set(text, n + 1);
      return { key: `${idx}:${text}:${n}`, text };
    });
  }, [bankTexts]);

  function handleAddChip(chip: Chip) {
    if (solved) return;
    setSelected((prev) => [...prev, chip]);
  }

  function handleRemoveChip(key: string) {
    if (solved) return;
    setSelected((prev) => prev.filter((c) => c.key !== key));
  }

  function handleSubmit() {
    if (solved) return; // 1946037
    if (selected.length === 0) {
      revealAnswer?.onReveal?.();
      return;
    }
    const texts = selected.map((c) => c.text);
    const isCorrect = checkSyllableOrder(texts, pieces);
    onAttempt(isCorrect, isCorrect ? undefined : texts.join(' '), { selectedTexts: texts });
  }

  // 已被选走的 chip 仍在 bank 里显示，只做置灰
  const selectedKeys = new Set(selected.map((c) => c.key));

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.promptSub}>
          {question.type === 'assemble_word' ? '把音节拼成正确的词' : '把词片排成正确的句子'}
        </Text>

        {/* —— 已选区 —— */}
        <View style={styles.slotRow} testID="course-v3-assemble-answer-box">
          {selected.length === 0 ? (
            <Text style={styles.slotPlaceholder}>{'点下面的词片开始拼'}</Text>
          ) : (
            selected.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => handleRemoveChip(c.key)}
                style={[styles.chip, styles.chipSelected]}
              >
                <Text style={styles.chipText}>{c.text}</Text>
              </Pressable>
            ))
          )}
        </View>

        {/* —— chip 池 —— */}
        <View style={styles.bankRow} testID="course-v3-assemble-bank">
          {bank.map((c) => (
            <Pressable
              key={c.key}
              disabled={solved || selectedKeys.has(c.key)}
              onPress={() => handleAddChip(c)}
              style={[styles.chip, (solved || selectedKeys.has(c.key)) && styles.chipUsed]}
            >
              <Text style={styles.chipText}>{c.text}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {learnMode && revealAnswer && selected.length === 0 ? (
          <PrimaryButton
            testID="study-learn-reveal"
            label={revealAnswer.label ?? t('study:learn.reveal')}
            onPress={() => revealAnswer.onReveal?.()}
          />
        ) : (
          <PrimaryButton
            testID="course-v3-assemble-check"
            label={t('common:check')}
            onPress={handleSubmit}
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
  promptSub: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  slotRow: {
    minHeight: 64,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  slotPlaceholder: { color: colors.muted, fontSize: fontSize.body },
  bankRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: '#fff',
  },
  chipSelected: { backgroundColor: '#EFF8FF', borderColor: colors.primary },
  chipUsed: { opacity: 0.35 },
  chipText: { fontSize: fontSize.bodyLg, color: colors.text },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
});

export default AssembleQuestion;
