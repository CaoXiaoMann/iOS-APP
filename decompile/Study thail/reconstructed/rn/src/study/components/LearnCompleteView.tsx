/**
 * LearnCompleteView.tsx — Learn 完成页（L2031446）
 *
 * 证据（R5 §4.11 / R2_learn §S7，2031328–2031370）：
 *   learnedCount   = syncedList.length        （成功上报的 cardKey 列表）
 *   pendingCount   = failedList.length        （失败待重试，文案 study:learn.pending.*，697124）
 *   isRetryingPending / onRetryPending
 *   quotaBlocked   = quotaReached
 *   onLearnMore    = () => restartSession('learn', true)     （2031341–2031348）
 *   onGoReview     = () => restartSession('review')          （2031350–2031357）
 *   onBackHome     = () => router.dismissTo('/(tabs)/(home)')（2031358–2031366）
 * 文案（697121 / 701898 / 699509）：title='本组完成！'、learnedItemCount='本组学了 {count} 项'、
 *   todayProgress='今日已学 {learned} 项'、learnMore='再学一组'、goReview='去复习'
 */
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface LearnCompleteViewProps {
  learnedCount: number;
  pendingCount: number;
  quotaBlocked: boolean;
  /** 今日已学（服务端 daily-usage 的 learnedToday；没有就传 learnedCount） */
  todayLearned?: number;
  isRetryingPending?: boolean;
  onRetryPending?: () => void;
  onLearnMore: () => void;
  onGoReview: () => void;
  onBackHome: () => void;
}

export function LearnCompleteView({
  learnedCount,
  pendingCount,
  quotaBlocked,
  todayLearned,
  isRetryingPending,
  onRetryPending,
  onLearnMore,
  onGoReview,
  onBackHome,
}: LearnCompleteViewProps) {
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.wrap} testID="study-learn-complete">
        {/* 标题行 study-learn-complete-result（L2031520 / L2031531） */}
        <View testID="study-learn-complete-result">
          <Text style={styles.title}>{t('study:learn.complete.title')}</Text>
          <Text style={styles.subtitle}>
            {t('study:learn.complete.learnedItemCount', { count: learnedCount })}
          </Text>
        </View>

        {/* 统计区 study-learn-complete-stats：本组学了 N 项 + 今日已学 N 项（L2031531） */}
        <View style={styles.statsRow} testID="study-learn-complete-stats">
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{String(learnedCount)}</Text>
            <Text style={styles.statLabel}>{t('study:learn.complete.learnedStat')}</Text>
            <Text style={styles.statUnit}>{t('study:learn.complete.itemUnit')}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{String(todayLearned ?? learnedCount)}</Text>
            <Text style={styles.statLabel}>{t('study:learn.complete.todayStat')}</Text>
            <Text style={styles.statUnit}>{t('study:learn.complete.itemUnit')}</Text>
          </View>
        </View>
        <Text style={styles.todayLine}>
          {t('study:learn.complete.todayProgress', { learned: todayLearned ?? learnedCount })}
        </Text>

        {quotaBlocked ? (
          <View style={styles.warnBox} testID="study-learn-complete-quota">
            <Text style={styles.warnText}>{t('study:landing.learn.quotaReached')}</Text>
          </View>
        ) : null}

        {/* pending：待重试（study:learn.pending.*，697124） */}
        {pendingCount > 0 ? (
          <View style={styles.pendingBox} testID="study-learn-pending">
            <Text style={styles.pendingTitle}>
              {t('study:learn.pending.title', { count: pendingCount })}
            </Text>
            <Text style={styles.pendingDesc}>{t('study:learn.pending.description')}</Text>
            {onRetryPending ? (
              <PrimaryButton
                testID="study-learn-retry-pending"
                label={isRetryingPending ? t('study:learn.pending.retrying') : t('study:learn.pending.retry')}
                onPress={onRetryPending}
                tone="secondary"
                loading={!!isRetryingPending}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton testID="study-learn-more" label={t('study:learn.complete.learnMore')} onPress={onLearnMore} />
          <PrimaryButton
            testID="study-learn-go-review"
            label={t('study:learn.complete.goReview')}
            onPress={onGoReview}
            tone="secondary"
          />
          <PrimaryButton
            testID="study-learn-back-home"
            label={t('study:session.backToHome')}
            onPress={onBackHome}
            tone="ghost"
            compact
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  wrap: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1 },
  title: { fontSize: fontSize.title + 6, fontWeight: '700', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: fontSize.bodyLg, color: colors.textSubtle, textAlign: 'center' },
  statBox: {
    alignSelf: 'center',
    minWidth: 140,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  statValue: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: fontSize.caption, color: colors.textSubtle },
  statsRow: { flexDirection: 'row', gap: spacing.md, justifyContent: 'center' },
  statUnit: { fontSize: fontSize.caption, color: colors.muted },
  todayLine: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  warnBox: { backgroundColor: '#FFFAEB', borderRadius: radius.md, padding: spacing.md },
  warnText: { color: '#B54708', fontSize: fontSize.body, textAlign: 'center' },
  pendingBox: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  pendingTitle: { fontSize: fontSize.bodyLg, fontWeight: '600', color: colors.text },
  pendingDesc: { fontSize: fontSize.body, color: colors.textSubtle },
  actions: { gap: spacing.sm, marginTop: 'auto' },
});

export default LearnCompleteView;
