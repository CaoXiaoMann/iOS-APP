/**
 * NumberInputQuestion.tsx — 听音填数字
 *
 * 证据（R6_types §4 / §7.6）：
 *   - 注册表：`audio_to_number` → 本组件（mod 8743，1950098–1950512）
 *   - `handleSubmit`（1950212）：`r2 = (typed === question.expected)` → **严格相等**
 *     （字符串/数字，无容差逻辑）→ `onAttempt(bool, …)`
 *   - 预期答案：`question.expected`（§3.2 case 420）
 */
import React, { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export function NumberInputQuestion(props: QuestionComponentProps) {
  const { question, solved, onAttempt } = props;
  const [value, setValue] = useState('');
  const expected = question.expected ?? '';

  function handleSubmit() {
    if (solved) return; // 1950212
    if (!value.trim()) return;
    const isCorrect = value.trim() === String(expected); // 严格相等
    Keyboard.dismiss();
    onAttempt(isCorrect, value.trim(), { text: value.trim() });
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.hint}>{'听发音，写下你听到的数字'}</Text>
        <Text style={styles.audioIcon}>{'🔊'}</Text>

        <TextInput
          testID="course-v3-number-input"
          value={value}
          onChangeText={setValue}
          editable={!solved}
          keyboardType="number-pad"
          placeholder={'数字'}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          testID="course-v3-number-check"
          label={t('common:check')}
          onPress={handleSubmit}
          disabled={solved}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg, alignItems: 'stretch' },
  hint: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  audioIcon: { fontSize: 44, textAlign: 'center' },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.title,
    textAlign: 'center',
    color: colors.text,
    backgroundColor: colors.surface,
  },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
});

export default NumberInputQuestion;
