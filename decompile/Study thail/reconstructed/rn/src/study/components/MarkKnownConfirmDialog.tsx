/**
 * MarkKnownConfirmDialog.tsx — Learn 学卡「认识」的首次确认弹窗
 *
 * 证据（R2_learn §S3 / R5 §4.12；模块 8789 / 调用点 L1985138）：
 *   `useMarkKnownConfirm()` → `MarkKnownConfirmDialog`，props `{visible, thai, onConfirm, onCancel}`
 *   首次弹（uiStore `hasSeenMarkKnownConfirm` 默认 false，UI_SPEC §6.1），确认后
 *   `markLearnStudyKnown(state)` + `advanceLearn`，toast 里的 undo → `unmarkLearnStudyKnown`。
 *
 * ⚠ 弹窗正文文案的 i18n key 未在证据里读到 → 这里的 zh 文案标「推测」。
 */
import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface MarkKnownConfirmDialogProps {
  visible: boolean;
  /** 学卡的泰文词（原 App 传 `thai`） */
  thai: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function MarkKnownConfirmDialog({ visible, thai, onConfirm, onCancel }: MarkKnownConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.mask}>
        <View style={styles.card} testID="mark-known-confirm-dialog">
          <Text style={styles.title}>{'认识这个词？'}</Text>
          <Text style={styles.thai}>{thai}</Text>
          {/* 推测文案：避免把「认识」误解为「会读但不计入学习」 */}
          <Text style={styles.desc}>
            {'「认识」= 这个词你已经会了，直接记为学过，不再出测验题。'}
          </Text>
          <View style={styles.actions}>
            <PrimaryButton testID="mark-known-confirm" label={'认识，跳过测验'} onPress={onConfirm} />
            <PrimaryButton
              testID="mark-known-cancel"
              label={'还是要学'}
              onPress={onCancel}
              tone="secondary"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mask: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm, alignSelf: 'stretch' },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  thai: { fontSize: fontSize.hero, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  desc: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.md },
});

export default MarkKnownConfirmDialog;
