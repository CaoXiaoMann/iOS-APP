/**
 * ProgressBar.tsx — 顶部进度条 + 进度文案
 *
 * 原 App 的会话头部进度：`countLabel = t('session.answeredCount', {count})`（2028924，
 * 仅非 learn 用），learn 侧用 `learnFlowIntroducedCount(state)` 显示「已学 N 张」。
 * 具体组件实现未在证据里出现 → 这里是重建件（testID 标「未确认」）。
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface ProgressBarProps {
  /** 已完成 / 总数，0..1；<=0 时不画填充 */
  value: number;
  /** 进度条右侧文案（如「已答 3 题」/「本组学了 5 项」） */
  label?: string;
  tone?: string;
  testID?: string;
}

export function ProgressBar({ value, label, tone = colors.primary, testID }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={styles.wrap} testID={testID}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: tone }]} />
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  track: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: { height: 6, borderRadius: radius.pill },
  label: { fontSize: fontSize.caption, color: colors.textSubtle, minWidth: 56, textAlign: 'right' },
});

export default ProgressBar;
