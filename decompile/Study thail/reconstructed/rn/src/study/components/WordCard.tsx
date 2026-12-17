/**
 * WordCard.tsx — learn 学卡本体（`StudyLearnDetail`，testID `study-learn-detail`，L2033997 区）
 *
 * 证据（UI_SPEC §3.4「learn 学卡本体」表，L2034010–L2035451）：
 *   `learn-revisit-banner`   回看横幅，文案 `learn.revisitHint`='只读 · 不计入学习'
 *   `learn-main-card`        主卡
 *   `learn-audio-bar`        音频条
 *   `learn-play-word` / `learn-play-word-slow`   `learn.playWord`='播放发音' / `learn.slow`='慢速'
 *   `learn-word-thai` / `learn-word-ipa`        泰文词 / 音标
 *   `learn-senses` / `learn-sense`              义项区（徽标 `sense-ordinal-badge` / `new-sense-hint`）
 *   `learn-examples` / `learn-sense-example` / `learn-example-tokens`  `learn.examples`='例句'
 *   `learn-parts` / `learn-part`                组成/拆解（`learn.parts`='组成'、`learn.lookupPart`='查看 {thai}'）
 *   `learn-favorite`（icon `learn-favorite-icon`）`learn.favorite` / `learn.unfavorite`
 *   `learn-detail-sheet`                       义项详情（`learn.allSenses` / `feedback.flipHint`）
 *   `learn-senses-masked`                      已学词遮罩（`learn.tapToRevealSenses`='点击查看释义'）
 *
 * 步骤按钮（原 App 在 `learn-bottom-bar`，本重建由 LearnBottomBar 承担）：
 *   主按钮 `feedback-continue-button`（`learn.next`='下一词'）→ `handleLearnStudyDone`（L2030700 区 / L2030795）
 *   「认识」→ `MarkKnownConfirmDialog` → `markLearnStudyKnown`（L2027548–L2027638）
 *
 * ⚠ 未实现（README 已列）：真实音频播放 / 例句 TTS、按住录音跟读、生词本收藏落库、
 *   「组成/拆解」的 parts 数据（服务端字段名未确认，这里防御式读 `entry.parts`）。
 */
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WordEntry } from '../types';
import { pickSenseText } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface WordCardProps {
  entry: WordEntry | undefined;
  locale: string;
  /** 是否已揭晓释义（页面持有 `revealed` 状态） */
  revealed: boolean;
  onReveal: () => void;
  /** 播放发音 / 慢速（原 App playAudio L2025986 / playTts L2026035）——本重建为桩 */
  onPlayAudio?: (slow?: boolean) => void;
  /** 回看态（只读，不计入学习） */
  revisiting?: boolean;
}

/** 防御式读取「组成/拆解」：字段名未确认（`parts` / `pieces` / `components`） */
function readParts(entry: WordEntry | undefined): Array<{ thai: string; note?: string }> {
  if (!entry) return [];
  const raw = entry as unknown as Record<string, unknown>;
  const cand = raw.parts ?? raw.pieces ?? raw.components;
  if (!Array.isArray(cand)) return [];
  return cand
    .map((p) => {
      if (typeof p === 'string') return { thai: p };
      if (p && typeof p === 'object') {
        const o = p as Record<string, unknown>;
        const thai = [o.thai, o.text, o.token, o.value].find((x) => typeof x === 'string') as
          | string
          | undefined;
        const note = [o.meaning, o.note, o.gloss].find((x) => typeof x === 'string') as
          | string
          | undefined;
        return thai ? { thai, note } : null;
      }
      return null;
    })
    .filter((x): x is { thai: string; note?: string } => !!x);
}

/** 防御式读取例句：字段名未确认（`senses[].examples` / `entry.examples`） */
function readExamples(entry: WordEntry | undefined): string[] {
  if (!entry) return [];
  const out: string[] = [];
  const pushList = (v: unknown) => {
    if (!Array.isArray(v)) return;
    for (const e of v) {
      if (typeof e === 'string') out.push(e);
      else if (e && typeof e === 'object') {
        const o = e as Record<string, unknown>;
        const s = [o.thai, o.text, o.sentence].find((x) => typeof x === 'string') as string | undefined;
        if (s) out.push(s);
      }
    }
  };
  pushList((entry as unknown as Record<string, unknown>).examples);
  for (const s of entry.senses ?? []) {
    pushList((s as unknown as Record<string, unknown>).examples);
  }
  return out.slice(0, 3);
}

export function WordCard({ entry, locale, revealed, onReveal, onPlayAudio, revisiting }: WordCardProps) {
  const [sheet, setSheet] = useState(false);
  const [favorited, setFavorited] = useState(false);

  const senses = entry?.senses ?? [];
  const examples = revealed ? readExamples(entry) : [];
  const parts = revealed ? readParts(entry) : [];

  return (
    <View style={styles.root} testID="study-learn-detail">
      {revisiting ? (
        <View style={styles.revisitBanner} testID="learn-revisit-banner">
          <Text style={styles.revisitText}>{t('study:learn.revisitHint')}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* —— learn-main-card —— */}
        <View style={styles.card} testID="learn-main-card">
          {/* 音频条 */}
          <View style={styles.audioBar} testID="learn-audio-bar">
            <Pressable
              testID="learn-play-word"
              onPress={() => onPlayAudio?.(false)}
              hitSlop={8}
              style={styles.audioBtn}
            >
              <Text style={styles.audioLabel}>{t('study:learn.playWord')}</Text>
            </Pressable>
            <Pressable
              testID="learn-play-word-slow"
              onPress={() => onPlayAudio?.(true)}
              hitSlop={8}
              style={styles.audioBtn}
            >
              <Text style={styles.audioLabel}>{t('study:learn.slow')}</Text>
            </Pressable>
          </View>

          <Text style={styles.thai} testID="learn-word-thai">
            {entry?.thai ?? '—'}
          </Text>
          {entry?.ipa ? (
            <Text style={styles.ipa} testID="learn-word-ipa">
              {entry.ipa}
            </Text>
          ) : null}

          <Pressable
            testID="learn-favorite"
            onPress={() => setFavorited((v) => !v)}
            hitSlop={8}
            style={styles.favBtn}
          >
            <Text testID="learn-favorite-icon" style={[styles.favLabel, favorited && styles.favActive]}>
              {favorited ? t('study:learn.unfavorite') : t('study:learn.favorite')}
            </Text>
          </Pressable>
        </View>

        {/* —— 义项区：未揭晓时遮罩（learn-senses-masked） —— */}
        {!revealed ? (
          <Pressable onPress={onReveal} testID="learn-senses-masked" style={styles.masked}>
            <Text style={styles.maskedText}>{t('study:learn.tapToRevealSenses')}</Text>
          </Pressable>
        ) : (
          <View style={styles.senses} testID="learn-senses">
            {senses.length === 0 ? (
              <Text style={styles.emptySense}>{'（该词条没有义项）'}</Text>
            ) : (
              senses.map((s, i) => (
                <View key={i} style={styles.senseRow} testID="learn-sense">
                  <Text style={styles.senseIndex} testID="sense-ordinal-badge">
                    {i + 1}
                  </Text>
                  <Text style={styles.senseText}>{pickSenseText(s, locale) ?? '—'}</Text>
                </View>
              ))
            )}
            {senses.length > 1 ? (
              <Pressable onPress={() => setSheet(true)} testID="learn-detail-sheet-open" hitSlop={6}>
                <Text style={styles.link}>
                  {t('study:learn.allSenses')}（{senses.length}）
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* —— 例句 —— */}
        {examples.length > 0 ? (
          <View style={styles.block} testID="learn-examples">
            <Text style={styles.blockTitle}>{'例句'}</Text>
            {examples.map((ex, i) => (
              <Text key={i} style={styles.example} testID="learn-sense-example">
                <Text testID="learn-example-tokens">{ex}</Text>
              </Text>
            ))}
          </View>
        ) : null}

        {/* —— 组成/拆解 —— */}
        {parts.length > 0 ? (
          <View style={styles.block} testID="learn-parts">
            <Text style={styles.blockTitle}>{'组成'}</Text>
            <View style={styles.partsRow}>
              {parts.map((p, i) => (
                <View key={i} style={styles.partChip} testID="learn-part">
                  <Text style={styles.partThai}>{p.thai}</Text>
                  {p.note ? <Text style={styles.partNote}>{p.note}</Text> : null}
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* —— 学卡主按钮：未揭晓 → 「看答案」（learn.reveal） —— */}
      {!revealed ? (
        <View style={styles.footer}>
          <PrimaryButton
            testID="study-learn-reveal"
            label={t('study:learn.reveal')}
            onPress={onReveal}
            tone="primary"
          />
        </View>
      ) : null}

      {/* —— 义项详情 sheet（learn-detail-sheet） —— */}
      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <View style={styles.mask}>
          <View style={styles.sheet} testID="learn-detail-sheet">
            <Text style={styles.sheetTitle}>{t('study:learn.allSenses')}</Text>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              {senses.map((s, i) => (
                <View key={i} style={styles.senseRow}>
                  <Text style={styles.senseIndex}>{i + 1}</Text>
                  <Text style={styles.senseText}>{pickSenseText(s, locale) ?? '—'}</Text>
                </View>
              ))}
            </ScrollView>
            <PrimaryButton label={t('common:close')} onPress={() => setSheet(false)} tone="secondary" />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  revisitBanner: { backgroundColor: '#FFFAEB', paddingVertical: spacing.xs, alignItems: 'center' },
  revisitText: { color: '#B54708', fontSize: fontSize.caption },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  card: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg },
  audioBar: { flexDirection: 'row', gap: spacing.sm },
  audioBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  audioLabel: { color: colors.primary, fontWeight: '600', fontSize: fontSize.body },
  thai: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text, textAlign: 'center' },
  ipa: { fontSize: fontSize.bodyLg, color: colors.textSubtle },
  favBtn: { paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  favLabel: { color: colors.textSubtle, fontSize: fontSize.body },
  favActive: { color: colors.primary },
  masked: {
    paddingVertical: spacing.xxl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  maskedText: { color: colors.textSubtle, fontSize: fontSize.body },
  senses: { gap: spacing.sm },
  senseRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  senseIndex: { color: colors.textSubtle, fontWeight: '700', width: 18 },
  senseText: { flex: 1, fontSize: fontSize.bodyLg, color: colors.text },
  emptySense: { color: colors.textSubtle, textAlign: 'center' },
  link: { color: colors.primary, fontSize: fontSize.body, textAlign: 'center' },
  block: { gap: spacing.xs },
  blockTitle: { fontSize: fontSize.caption, color: colors.textSubtle, fontWeight: '600' },
  example: { fontSize: fontSize.bodyLg, color: colors.text },
  partsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  partChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
  },
  partThai: { fontSize: fontSize.bodyLg, color: colors.text, fontWeight: '600' },
  partNote: { fontSize: fontSize.caption, color: colors.textSubtle },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  mask: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    maxHeight: '70%',
  },
  sheetTitle: { fontSize: fontSize.bodyLg, fontWeight: '700', color: colors.text },
  sheetBody: { gap: spacing.sm, paddingVertical: spacing.sm },
});

export default WordCard;
