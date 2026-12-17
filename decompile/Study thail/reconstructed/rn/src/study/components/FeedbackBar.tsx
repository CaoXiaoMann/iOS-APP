/**
 * FeedbackBar.tsx — 答题反馈条（正确/错误 + 正确答案 + 解析入口）
 *
 * 原 App：题型组件判分后调 `onAttempt(isCorrect, feedback, payload)`，反馈展示走
 * `deriveFeedbackDisplay`（mod 8730，L1938732）+ `FeedbackDrawerBody`（mod 8734，L1938xxx 区）
 * + `AiExplainCard`（mod 8736，L1943768）；`skipCorrectFeedback` prop 决定答对时是否直接进下一题
 * （study/session 传入，L2030205 附近）。
 * 这里的版式是重建件；文案 key 未在证据里出现 → 用中性文字并标「未确认」。
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface FeedbackBarProps {
  /** null = 未作答 */
  result: 'correct' | 'wrong' | null;
  /** 正确答案文本（deriveExpectedAnswerText 的结果） */
  correctText?: string | null;
  /** 用户答案（可选） */
  userText?: string | null;
  /** 查看解析（原 App 的 revealAnswer / AiExplainCard） */
  onExplain?: () => void;
  explainLabel?: string;
  testID?: string;
}

export function FeedbackBar({
  result,
  correctText,
  userText,
  onExplain,
  explainLabel = '查看解析', // 未确认：原 App 用 i18n key
  testID,
}: FeedbackBarProps) {
  if (!result) return null;
  const ok = result === 'correct';
  return (
    <View testID={testID} style={[styles.wrap, ok ? styles.okWrap : styles.badWrap]}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: ok ? colors.success : colors.danger }]}>
          {ok ? '答对了' : '答错了'}
        </Text>
        {onExplain ? (
          <Pressable onPress={onExplain} hitSlop={8}>
            <Text style={styles.link}>{explainLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      {!ok && userText ? <Text style={styles.line}>你的答案：{userText}</Text> : null}
      {correctText ? (
        <Text style={styles.line}>
          <Text style={styles.lineLabel}>正确答案：</Text>
          {correctText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
  },
  okWrap: { backgroundColor: '#ECFDF3', borderColor: '#ABEFC6' },
  badWrap: { backgroundColor: '#FEF3F2', borderColor: '#FECDCA' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: fontSize.body, fontWeight: '700' },
  link: { color: colors.primary, fontSize: fontSize.body },
  line: { fontSize: fontSize.body, color: colors.text },
  lineLabel: { color: colors.textSubtle },
});

export default FeedbackBar;
