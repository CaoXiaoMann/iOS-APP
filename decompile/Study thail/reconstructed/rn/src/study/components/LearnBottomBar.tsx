/**
 * LearnBottomBar.tsx — Learn 学卡步的专属底栏 `learn-bottom-bar`（UI_SPEC §3.4 / §7.4）
 *
 * 证据（L2030513 区起；**仅 `kind==='learn'` 且处于 study 步**时渲染）：
 *   `learn-session-words`  icon format_list_bulleted + `learn.sessionWordsShort`（'词表'）
 *                          accessibilityLabel `learn.sessionWords`（'本轮词表'）
 *                          → 停止洗脑 + 打开词表 sheet `learn-session-words-sheet`（L2030558 / L2035373）
 *   `learn-brainwash`      未播：icon replay + `learn.brainwash`（'洗脑'）
 *                          播放中：icon stop + `learn.brainwashProgress`（'洗脑 {current}/{total}'）
 *   LearnShadowHoldButton  testID 前缀 `learn-`（跟读，按住录音 → 松手打分；L2033699 区 / L2035852–2037300）
 *   主按钮 `feedback-continue-button`（tone primary）+ `learn.next`（'下一词'）
 *                          → handleLearnStudyDone（L2030700 区 / L2030795）
 *   回看态 `learn-back-to-current`（`learn.backToCurrent`='返回当前词'）→ setRevisitEntry(null)（L2030849）
 *
 * ⚠ 未实现（见 README）：真实 TTS 循环播放（洗脑）、按住录音 + ASR 打分（跟读）、
 *   生词本收藏（`learn-favorite`）。这里的按钮都保留 testID 与可点击行为，但只切换本地状态。
 */
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface LearnWordListItem {
  itemId: string;
  thai: string;
  /** 是否已学过（未学词显示遮罩 `learn-session-word-masked`，`learn.tapToRevealSenses`） */
  studied: boolean;
}

export interface LearnBottomBarProps {
  /** 本轮词表（items 顺序） */
  items: LearnWordListItem[];
  /** 洗脑播放进度 current（不播时为 null） */
  brainwashIndex: number | null;
  /** 是否处于回看态（显示 `learn-back-to-current`） */
  revisiting: boolean;
  /** 底部主按钮（`feedback-continue-button` 下一词） */
  onNext: () => void;
  onBackToCurrent: () => void;
  /** 洗脑：start / stop（原 App 是本地 TTS 循环，本重建只切状态） */
  onToggleBrainwash: () => void;
  /** 跟读（按住录音）——本重建为点击占位 */
  onShadowing: () => void;
}

export function LearnBottomBar({
  items,
  brainwashIndex,
  revisiting,
  onNext,
  onBackToCurrent,
  onToggleBrainwash,
  onShadowing,
}: LearnBottomBarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const playing = brainwashIndex !== null;

  return (
    <View style={styles.root} testID="learn-bottom-bar">
      <View style={styles.row}>
        <Pressable
          testID="learn-session-words"
          accessibilityRole="button"
          accessibilityLabel={t('study:learn.sessionWords')}
          hitSlop={6}
          style={styles.iconBtn}
          onPress={() => {
            if (playing) onToggleBrainwash(); // 打开词表前先停洗脑（L2030558）
            setSheetOpen(true);
          }}
        >
          <Text style={styles.iconBtnLabel}>{t('study:learn.sessionWordsShort')}</Text>
        </Pressable>

        <Pressable
          testID="learn-brainwash"
          accessibilityRole="button"
          accessibilityLabel={t('study:learn.brainwash')}
          hitSlop={6}
          style={styles.iconBtn}
          onPress={onToggleBrainwash}
        >
          <Text style={[styles.iconBtnLabel, playing && styles.iconBtnActive]}>
            {playing
              ? t('study:learn.brainwashProgress', {
                  current: (brainwashIndex ?? 0) + 1,
                  total: Math.max(1, items.length),
                })
              : t('study:learn.brainwash')}
          </Text>
        </Pressable>

        <Pressable
          testID="learn-shadowing-hold"
          accessibilityRole="button"
          accessibilityLabel={t('study:learn.shadowing')}
          hitSlop={6}
          style={styles.iconBtn}
          onPress={onShadowing}
        >
          <Text style={styles.iconBtnLabel}>{t('study:learn.shadowing')}</Text>
        </Pressable>
      </View>

      {revisiting ? (
        <PrimaryButton
          testID="learn-back-to-current"
          label={t('study:learn.backToCurrent')}
          onPress={onBackToCurrent}
          tone="secondary"
        />
      ) : (
        <PrimaryButton testID="feedback-continue-button" label={t('study:learn.next')} onPress={onNext} />
      )}

      {/* —— 本轮词表 sheet（learn-session-words-sheet） —— */}
      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <View style={styles.mask}>
          <View style={styles.sheet} testID="learn-session-words-sheet">
            <View testID="learn-session-words-sheet-content" style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{t('study:learn.sessionWords')}</Text>
              <Pressable onPress={() => setSheetOpen(false)} hitSlop={10}>
                <Text style={styles.close}>{'关闭'}</Text>
              </Pressable>
            </View>
            <Text style={styles.sheetDesc}>{t('study:learn.sessionWordsDescription')}</Text>
            <ScrollView testID="learn-session-words-sheet-list" contentContainerStyle={styles.sheetBody}>
              {items.map((it) => (
                <View key={it.itemId} style={styles.wordRow} testID={`learn-session-word-${it.itemId}`}>
                  {it.studied ? (
                    <Text style={styles.wordThai}>{it.thai}</Text>
                  ) : (
                    <Text
                      style={[styles.wordThai, styles.wordMasked]}
                      testID="learn-session-word-masked"
                    >
                      {'••••'}
                    </Text>
                  )}
                  <Text style={styles.wordState}>
                    {it.studied ? '已学' : t('study:learn.tapToRevealSenses')}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  iconBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  iconBtnLabel: { fontSize: fontSize.body, color: colors.text },
  iconBtnActive: { color: colors.primary, fontWeight: '600' },
  mask: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '75%' },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sheetTitle: { fontSize: fontSize.bodyLg, fontWeight: '700', color: colors.text },
  close: { color: colors.primary, fontSize: fontSize.body },
  sheetDesc: { paddingHorizontal: spacing.lg, color: colors.textSubtle, fontSize: fontSize.caption },
  sheetBody: { padding: spacing.lg, gap: spacing.sm },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  wordThai: { fontSize: fontSize.bodyLg, fontWeight: '600', color: colors.text },
  wordMasked: { color: colors.muted },
  wordState: { fontSize: fontSize.caption, color: colors.textSubtle },
});

export default LearnBottomBar;
