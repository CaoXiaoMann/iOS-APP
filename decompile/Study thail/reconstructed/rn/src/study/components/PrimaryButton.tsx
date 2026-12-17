/**
 * PrimaryButton.tsx — 主按钮
 *
 * 原 App 里是设计系统组件（`PrimaryButton`，证据里出现过的最典型用法：
 *   `<PrimaryButton testID="study-review-go-learn" onPress={...}>{t('review.goLearn')}</PrimaryButton>`，2029709；
 *   `<PrimaryButton testID="study-review-empty-switch-wordbook" onPress={open}/>`，2029742）。
 * 色值/字号未确证 → 用 theme 里的占位值。
 */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../theme';

export type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  /** 原 App 的 testID（如 `study-landing-learn`、`study-review-go-learn`） */
  testID?: string;
  tone?: ButtonTone;
  disabled?: boolean;
  loading?: boolean;
  /** 撑满一行（默认 true） */
  block?: boolean;
  /** 小号（结算页次级按钮等） */
  compact?: boolean;
}

export function PrimaryButton({
  label,
  onPress,
  testID,
  tone = 'primary',
  disabled,
  loading,
  block = true,
  compact,
}: PrimaryButtonProps) {
  const isDisabled = !!disabled || !!loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        block && styles.block,
        compact && styles.compact,
        tone === 'primary' && styles.primary,
        tone === 'secondary' && styles.secondary,
        tone === 'ghost' && styles.ghost,
        tone === 'danger' && styles.danger,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={tone === 'secondary' || tone === 'ghost' ? colors.primary : '#fff'} /> : null}
        <Text
          style={[
            styles.label,
            (tone === 'secondary' || tone === 'ghost') && styles.labelSecondary,
            isDisabled && styles.labelDisabled,
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: { alignSelf: 'stretch' },
  compact: { paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { color: colors.primaryText, fontSize: fontSize.bodyLg, fontWeight: '600' },
  labelSecondary: { color: colors.text },
  labelDisabled: { color: colors.muted },
});

export default PrimaryButton;
