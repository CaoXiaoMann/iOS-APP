/**
 * MeaningToWritingQuestion.tsx — 看义打字（= study 的 ChineseToWrite 类题型）
 *
 * 证据（R6_types §4 / §7.12）：
 *   - 注册表：`meaning_to_writing` → 本组件（mod 8755，1959978–1960654）
 *   - `handleSubmit`（1960281）：输入框值 vs `question.expected` → `checkWriteAnswer`
 *     （NFC + 去零宽 + `\u0E4D\u0E32`→`ำ` + 空白折叠 + trim 后**严格相等**）
 *   - 输入法原本由 `ThaiTypingInput`（mod 8756，虚拟键盘 `ToolPill` / `pressSpace` / `onKey` /
 *     `onBackspace`）+ `KeyboardFitProbe`（1959978）提供 → **本重建用系统键盘 TextInput 替代**
 *   - study/session 的跳过链接：`reason = question.type === 'meaning_to_writing' ? 'typing_skip' : 'generic'`
 *     （2030459 区，`study-skip-link`）——见 session.tsx 的 handleSkip
 */
import React, { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { checkWriteAnswer } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

/** 读题干（释义）：候选字段依次尝试（字段名未确证） */
function readMeaning(question: QuestionComponentProps['question']): string {
  const q = question as unknown as Record<string, unknown>;
  const candidates = [q.meaning, q.prompt, q.translation, q.zh, q.text];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c;
    if (c && typeof c === 'object') {
      const obj = c as Record<string, unknown>;
      const v = obj.zh ?? obj.zhHans ?? obj.en;
      if (typeof v === 'string' && v.trim()) return v;
    }
  }
  return '';
}

export function MeaningToWritingQuestion(props: QuestionComponentProps) {
  const { question, solved, learnMode, revealAnswer, onAttempt } = props;
  const [value, setValue] = useState('');
  const expected = question.expected ?? '';
  const meaning = readMeaning(question);

  function handleSubmit() {
    if (solved) return;
    if (!value.trim()) {
      revealAnswer?.onReveal?.();
      return;
    }
    const isCorrect = checkWriteAnswer(value, expected); // 1960281
    Keyboard.dismiss();
    onAttempt(isCorrect, value, { text: value });
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.promptBox}>
          <Text style={styles.promptSub}>{'用泰文写出下面这个意思'}</Text>
          <Text style={styles.promptMain}>{meaning || '—'}</Text>
        </View>

        <TextInput
          testID="course-v3-meaning-writing-input"
          value={value}
          onChangeText={setValue}
          editable={!solved}
          placeholder={'在此输入泰文'}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          multiline={false}
          // 原 App 用 ThaiTypingInput 虚拟键盘；这里用系统键盘（泰语键盘由系统提供）
        />
      </ScrollView>

      <View style={styles.footer}>
        {learnMode && revealAnswer && !value ? (
          <PrimaryButton
            testID="study-learn-reveal"
            label={revealAnswer.label ?? t('study:learn.reveal')}
            onPress={() => revealAnswer.onReveal?.()}
          />
        ) : (
          <PrimaryButton
            testID="course-v3-meaning-writing-check"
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
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.xl },
  promptBox: { gap: spacing.xs, alignItems: 'center', paddingTop: spacing.lg },
  promptSub: { fontSize: fontSize.body, color: colors.textSubtle },
  promptMain: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.bodyLg,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
});

export default MeaningToWritingQuestion;
