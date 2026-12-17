/**
 * SessionResultView.tsx — 结算页（原 `StudySessionResult`，L2032034–L2032183）
 *
 * 证据（UI_SPEC §3.6.2）：
 *   - 外层：普通 `session-complete`（L2031165）/ 本地重练轮 `session-round-complete`（L2031168）
 *   - 主体：`StatusScaffold{mark:'mai', title: t(evaluationKey), description: 'complete.congratulations{title}'\n motivationKey}`
 *     → testID `course-complete`（L2032107）
 *   - 成绩区 `NumberHero`（`course-complete-score`）：主值 **正确率%**、副值 `correct/total`（`complete.questionUnit`='题'）
 *     与 `+xpEarned · complete.baseReward`（L2032118–L2032160）
 *   - 主按钮 `course-complete-retry-primary-button`（icon replay，onPress=onRetry，L2032165 区）
 *   - 次按钮 `course-complete-continue-button`（onPress=onContinue，L2032172 区）
 *
 * 字段来源（L2031128–L2031310）：
 *   | prop         | 普通(isRoundMode=false)              | 本地重练轮(isRoundMode=true)        |
 *   | testID       | session-complete                    | session-round-complete              |
 *   | xpEarned     | Math.round((Date.now()-startTs)/1000) | 同                                  |
 *   | continueLabel| session.backToHome('返回首页')        | roundComplete.endStudy('结束学习')    |
 *   | retryLabel   | complete.tryAgain('继续练习')         | roundComplete.retryWrong('重练错题')  |
 *   | onContinue   | router.back()                       | 关提示 → trackSessionCompleted() → 结算 |
 *   | onRetry      | router.replace(…新 retryNonce)       | 本地 setQuestions(wrongList) 重练     |
 *
 * ★ `isRoundMode` 在字节码里就是 `localRetryPrompt` state（§3.6.2 注）：**「第一轮完成！有 N 道题答错了，
 *   是否重新练习？」这个确认提示就是 `session-round-complete` 结算页本身**（没有独立 Modal 组件）。
 *   `roundComplete.title / wrongCount / allCorrect` 三个 key 在 JS 里 0 处消费 → 这里把
 *   `roundComplete.wrongCount`（'有 {count} 道题答错了，是否重新练习？'）作为**推测文案**显示在
 *   round 模式描述行（`round-prompt`），以便满足「确认弹窗」的交互语义 —— **标注为推测**。
 */
import React from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

export interface SessionResultViewProps {
  /** 是否「本地重练轮」（= localRetryPrompt），决定 testID 与两个按钮文案 */
  isRoundMode: boolean;
  /** 会话标题（review.title / learn.title） */
  title?: string;
  correctCount: number;
  totalCount: number;
  xpEarned: number;
  /** 本轮答错题数（round 模式用于 roundComplete.wrongCount 推测文案） */
  wrongCount?: number;
  onContinue: () => void;
  continueLabel?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** 重练错题按钮是否显示（drill 模式耗尽时不需要「重练错题」） */
  showRetry?: boolean;
}

export function SessionResultView({
  isRoundMode,
  title,
  correctCount,
  totalCount,
  xpEarned,
  wrongCount,
  onContinue,
  continueLabel,
  onRetry,
  retryLabel,
  showRetry = true,
}: SessionResultViewProps) {
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const evaluationKey = accuracy >= 80 ? 'study:complete.title' : 'study:roundComplete.title';

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.wrap} testID={isRoundMode ? 'session-round-complete' : 'session-complete'}>
        {/* —— StatusScaffold（mark:'mai'）—— */}
        <View style={styles.scaffold} testID="course-complete">
          <Text style={styles.mark}>{'⭐'}</Text>
          <Text style={styles.title}>{title ? t(evaluationKey) : t(evaluationKey)}</Text>
          <Text style={styles.desc}>{t('study:session.exitConfirm')}</Text>
          {isRoundMode && wrongCount && wrongCount > 0 ? (
            // 推测文案（原 JS 不消费该 key，见文件头说明）
            <Text style={styles.prompt} testID="round-prompt">
              {t('study:roundComplete.wrongCount', { count: wrongCount })}
            </Text>
          ) : null}
        </View>

        {/* —— NumberHero：正确率% 为主值 —— */}
        <View style={styles.score} testID="course-complete-score">
          <Text style={styles.accuracy}>{`${accuracy}%`}</Text>
          <Text style={styles.sub}>
            {`${correctCount}/${totalCount} ${t('study:complete.questionUnit')}`}
          </Text>
          <Text style={styles.sub}>
            {`+${xpEarned} · ${t('study:complete.baseReward')}`}
          </Text>
        </View>

        <View style={styles.actions}>
          {showRetry && onRetry ? (
            <PrimaryButton
              testID="course-complete-retry-primary-button"
              label={retryLabel ?? t(isRoundMode ? 'study:roundComplete.retryWrong' : 'study:complete.tryAgain')}
              onPress={onRetry}
            />
          ) : null}
          <PrimaryButton
            testID="course-complete-continue-button"
            label={continueLabel ?? t(isRoundMode ? 'study:roundComplete.endStudy' : 'study:session.backToHome')}
            onPress={onContinue}
            tone="secondary"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  wrap: { flex: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xl },
  scaffold: { alignItems: 'center', gap: spacing.sm },
  mark: { fontSize: 44 },
  title: { fontSize: fontSize.title + 6, fontWeight: '700', color: colors.text, textAlign: 'center' },
  desc: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center' },
  prompt: { fontSize: fontSize.body, color: colors.primary, textAlign: 'center', fontWeight: '600' },
  score: { alignItems: 'center', gap: spacing.xs },
  accuracy: { fontSize: fontSize.hero + 8, fontWeight: '700', color: colors.text },
  sub: { fontSize: fontSize.body, color: colors.textSubtle },
  actions: { gap: spacing.sm, marginTop: 'auto', paddingBottom: spacing.xl },
});

export default SessionResultView;
