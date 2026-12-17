/**
 * ExitConfirmModal.tsx — 退出确认弹窗（`ExitConfirmModal`）
 *
 * 证据（UI_SPEC §3.3 / §3.6.5；props 组装 L2029095–L2029125）：
 *   title          = `exitModal.title`        = '确认退出？'
 *   description    = `session.exitConfirm`    = '已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。'
 *                    ★ 注意：代码传的是 `session.exitConfirm`，不是 `exitModal.description`
 *   continueLabel  = `exitModal.continue`     = '继续学习'      → onCancel（只关弹窗）
 *   exitLabel      = `exitModal.exit`         = '退出并结算'    → onConfirm（关弹窗 → 埋点 → router.back()）
 *   subInfoText    = `learn.pending.title`（'还有 {count} 项没储存成功'）—— 仅当待重试数 > 0
 *   onConfirm      = 关弹窗 → `_closure2_slot134()`（推测 trackAbandoned，**未确认**）→ router.back()
 *
 * 原组件本体版式未在证据里给出（`ExitConfirmModal` 只是调用点）；本文件是重建件。
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface ExitConfirmModalProps {
  visible: boolean;
  /** `learn.pending.title` 的 count；> 0 时显示 subInfoText */
  pendingCount?: number;
  onContinue: () => void;
  onExit: () => void;
}

export function ExitConfirmModal({ visible, pendingCount = 0, onContinue, onExit }: ExitConfirmModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onContinue}>
      <View style={styles.mask}>
        <View style={styles.card} testID="exit-confirm-modal">
          <Text style={styles.title}>{t('study:exitModal.title')}</Text>
          {/* ★ 代码实际传 session.exitConfirm（不是 exitModal.description），L2029110 区 */}
          <Text style={styles.desc}>{t('study:session.exitConfirm')}</Text>
          {pendingCount > 0 ? (
            <Text style={styles.sub} testID="exit-confirm-pending">
              {t('study:learn.pending.title', { count: pendingCount })}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <PrimaryButton
              testID="exit-modal-continue"
              label={t('study:exitModal.continue')}
              onPress={onContinue}
            />
            <Pressable onPress={onExit} testID="exit-modal-exit" hitSlop={8} style={styles.exitLink}>
              <Text style={styles.exitLabel}>{t('study:exitModal.exit')}</Text>
            </Pressable>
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
  desc: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  sub: { fontSize: fontSize.caption, color: colors.danger, textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.md },
  exitLink: { alignItems: 'center', paddingVertical: spacing.md },
  exitLabel: { color: colors.danger, fontSize: fontSize.bodyLg, fontWeight: '600' },
});

export default ExitConfirmModal;
