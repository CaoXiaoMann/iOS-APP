/**
 * StudySettingsPanel.tsx — 会话内「学习设置」面板（`useNativeStudySettingsItem` 弹出的弹层）
 *
 * 证据（UI_SPEC §6.2；L1799373 / L1799538 / L1799914 / L1800385–L1800546）：
 *   testID `study-settings-popover`（平板/宽屏）/ `study-settings-sheet`（手机，本重建只用 sheet）
 *   - 复习模式：标题 `study-settings-review-mode`（label '复习模式'，desc 见下）
 *       → `study-settings-review-mode-normal`  '普通模式'
 *       → `study-settings-review-mode-drill`   '刷题模式 · Pro'，**非 Pro 时 disabled**
 *   - 每组题数：`study-settings-review-size`（label '每组题数'）
 *       → `study-settings-review-size-10 | -15 | -20`
 *   - 新词顺序：`study-settings-learn-order`（label '新词顺序'）
 *       → `-sequential` '顺序' / `-shuffle` '乱序'
 *   - 复习含书写：toggle（key `reviewWriting`，label '复习包含书写题'）
 *   - 全部「修改从下一组题开始生效」（desc 原文）
 *
 * ⚠ 键名/取值来自 uiStore（UI_SPEC §6.1）：reviewWriting=true / reviewSize='10' /
 *   reviewMode='normal' / learnOrder='sequential'；落盘 key `ui-store` version 2。
 */
import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StudyUiSettings } from '../types';
import { LEARN_ORDER_OPTIONS, REVIEW_MODE_OPTIONS, REVIEW_SIZE_OPTIONS } from '../../review/reviewQueue';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface StudySettingsPanelProps {
  visible: boolean;
  settings: StudyUiSettings;
  /** Pro 用户才能开 drill（`useReviewSessionSettings` 的 requirePro，L1800865） */
  isPro: boolean;
  onChange: (patch: Partial<StudyUiSettings>) => void;
  onClose: () => void;
}

function Row({
  label,
  desc,
  testID,
  children,
}: {
  label: string;
  desc?: string;
  testID?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.row} testID={testID}>
      <Text style={styles.rowLabel}>{label}</Text>
      {desc ? <Text style={styles.rowDesc}>{desc}</Text> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function Chip({
  label,
  active,
  disabled,
  testID,
  onPress,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  testID?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive, disabled && styles.chipDisabled]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

export function StudySettingsPanel({
  visible,
  settings,
  isPro,
  onChange,
  onClose,
}: StudySettingsPanelProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.mask}>
        <View style={styles.sheet} testID="study-settings-sheet">
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{'学习设置'}</Text>
            <Pressable onPress={onClose} hitSlop={10} testID="study-settings-close">
              <Text style={styles.close}>{'关闭'}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody}>
            <Row
              testID="study-settings-review-mode"
              label={'复习模式'}
              desc={
                '普通模式：每组做完先练错题、看结算，再手动进下一组。刷题模式（Pro）：把到期的词一口气连续复习完，中途不停，错题穿插在后面再出。修改从下一组题开始生效。'
              }
            >
              {REVIEW_MODE_OPTIONS.map((m) => (
                <Chip
                  key={m}
                  testID={`study-settings-review-mode-${m}`}
                  label={m === 'normal' ? '普通模式' : '刷题模式 · Pro'}
                  active={settings.reviewMode === m}
                  disabled={m === 'drill' && !isPro}
                  onPress={() => onChange({ reviewMode: m })}
                />
              ))}
            </Row>

            <Row
              testID="study-settings-review-size"
              label={'每组题数'}
              desc={'每组复习出多少题，两种模式都按这个数。修改从下一组题开始生效。'}
            >
              {REVIEW_SIZE_OPTIONS.map((n) => (
                <Chip
                  key={n}
                  testID={`study-settings-review-size-${n}`}
                  label={n}
                  active={settings.reviewSize === n}
                  onPress={() => onChange({ reviewSize: n })}
                />
              ))}
            </Row>

            <Row testID="study-settings-learn-order" label={'新词顺序'}>
              {LEARN_ORDER_OPTIONS.map((o) => (
                <Chip
                  key={o}
                  testID={`study-settings-learn-order-${o}`}
                  label={o === 'sequential' ? '顺序' : '乱序'}
                  active={settings.learnOrder === o}
                  onPress={() => onChange({ learnOrder: o })}
                />
              ))}
            </Row>

            {/* toggle：key `reviewWriting`（i18n 701834 区） */}
            <Row
              testID="study-settings-review-writing"
              label={'复习包含书写题'}
              desc={'复习时会出看释义、用键盘打泰文的题。关闭后书写只在专项练习里练。修改从下一组题开始生效。'}
            >
              <Chip
                testID="study-settings-review-writing-on"
                label={'开'}
                active={settings.reviewWriting}
                onPress={() => onChange({ reviewWriting: true })}
              />
              <Chip
                testID="study-settings-review-writing-off"
                label={'关'}
                active={!settings.reviewWriting}
                onPress={() => onChange({ reviewWriting: false })}
              />
            </Row>

            <Text style={styles.footnote}>{'设置改动从下一组题开始生效。'}</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mask: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '85%',
    paddingBottom: spacing.xl,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  sheetTitle: { fontSize: fontSize.bodyLg, fontWeight: '700', color: colors.text },
  close: { color: colors.primary, fontSize: fontSize.body },
  sheetBody: { padding: spacing.lg, gap: spacing.lg },
  row: { gap: spacing.xs },
  rowLabel: { fontSize: fontSize.bodyLg, fontWeight: '600', color: colors.text },
  rowDesc: { fontSize: fontSize.caption, color: colors.textSubtle, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: '#EFF8FF', borderColor: colors.primary },
  chipDisabled: { opacity: 0.4 },
  chipLabel: { fontSize: fontSize.body, color: colors.text },
  chipLabelActive: { color: colors.primary, fontWeight: '600' },
  footnote: { fontSize: fontSize.caption, color: colors.muted, textAlign: 'center' },
});

export default StudySettingsPanel;
