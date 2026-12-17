/**
 * WordBoundaryQuestionV3.tsx — 词边界切分
 *
 * 证据（R6_types §4 / §7.11）：
 *   - 注册表：`word_boundary` → 本组件（mod 8746，1953397–1954695）
 *   - `toggleSlice`（1953863）：在泰文字符簇之间点出分割点
 *   - `handleSubmit`（1954424）：与 `question.boundary.correctSplit` 比对
 *     → `checkWordBoundary(userSplits, correctSplit)` = `arraysMatchExact`（L1939128）
 *   - `handleRetry`（1954539）：允许重试
 *   - 预期答案：`boundary.correctSplit.join(' / ')`（§3.2 case 756）
 *
 * ⚠ 未确认：
 *   1) 题干文本字段名（这里依次尝试 `question.thai` / `boundary.text` / `question.text`）
 *   2) 字符簇切分算法（原 App 应来自泰文分词/簇工具模块）→ 这里用「基字符 + 组合记号」启发式
 *   3) 答错是否立即 onAttempt（原 App 由 handleSubmit 决定；本实现立即回报，重试按钮只清本地状态）
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { checkWordBoundary } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

/**
 * 泰文字符簇切分（启发式）：把一个基字符与它后面的组合记号（元音/声调/尾符）合成一簇。
 * 组合记号区间：U+0E31 / U+0E33–U+0E3A / U+0E47–U+0E4E。
 */
export function splitThaiClusters(text: string): string[] {
  const chars = Array.from(text.normalize('NFC'));
  const out: string[] = [];
  const isMark = (ch: string) => {
    const cp = ch.codePointAt(0) ?? 0;
    return (
      cp === 0x0e31 ||
      (cp >= 0x0e33 && cp <= 0x0e3a) ||
      (cp >= 0x0e47 && cp <= 0x0e4e)
    );
  };
  for (const ch of chars) {
    if (out.length === 0 || !isMark(ch)) out.push(ch);
    else out[out.length - 1] += ch;
  }
  return out;
}

export function WordBoundaryQuestionV3(props: QuestionComponentProps) {
  const { question, solved, onAttempt } = props;
  const boundary = question.boundary ?? { correctSplit: [] as string[] };
  const text = useMemo(() => {
    const q = question as unknown as Record<string, unknown>;
    const t1 = typeof q.thai === 'string' ? (q.thai as string) : '';
    const t2 = typeof (boundary as Record<string, unknown>).text === 'string'
      ? ((boundary as Record<string, unknown>).text as string)
      : '';
    const t3 = typeof q.text === 'string' ? (q.text as string) : '';
    return t1 || t2 || t3 || '';
  }, [question, boundary]);

  const clusters = useMemo(() => splitThaiClusters(text), [text]);
  /** 在 clusters[i] 与 clusters[i+1] 之间是否有分割点；key = i（1..clusters.length-1） */
  const [cuts, setCuts] = useState<Set<number>>(new Set());

  function toggleSlice(i: number) {
    if (solved) return;
    setCuts((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  /** 按分割点把簇拼成词片数组 */
  const slices = useMemo(() => {
    if (clusters.length === 0) return [] as string[];
    const out: string[] = [];
    let cur = clusters[0];
    for (let i = 1; i < clusters.length; i++) {
      if (cuts.has(i)) {
        out.push(cur);
        cur = clusters[i];
      } else {
        cur += clusters[i];
      }
    }
    out.push(cur);
    return out;
  }, [clusters, cuts]);

  function handleRetry() {
    setCuts(new Set()); // handleRetry（1954539）
  }

  function handleSubmit() {
    if (solved) return; // 1954424
    const isCorrect = checkWordBoundary(slices, boundary.correctSplit ?? []);
    onAttempt(isCorrect, slices.join(' / '), { selectedTexts: slices });
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>{'点字符之间可以切开，把它切成正确的词'}</Text>

        <View style={styles.clusterRow}>
          {clusters.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 ? (
                <Pressable
                  testID={`course-v3-boundary-cut-${i}`}
                  onPress={() => toggleSlice(i)}
                  disabled={solved}
                  hitSlop={6}
                  style={styles.cutTarget}
                >
                  {cuts.has(i) ? <View style={styles.cutMark} /> : <View style={styles.cutEmpty} />}
                </Pressable>
              ) : null}
              <Text style={styles.cluster}>{c}</Text>
            </React.Fragment>
          ))}
        </View>

        <View style={styles.previewBox}>
          <Text style={styles.previewLabel}>{'当前切分'}</Text>
          <Text style={styles.previewText}>{slices.join(' / ') || '—'}</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          testID="course-v3-boundary-check"
          label={t('common:check')}
          onPress={handleSubmit}
          disabled={solved}
        />
        {solved && props.retryAllowed ? (
          <PrimaryButton
            testID="course-v3-boundary-retry"
            label={t('common:retry')}
            onPress={handleRetry}
            tone="ghost"
            compact
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  hint: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  clusterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  cluster: { fontSize: fontSize.hero, fontWeight: '600', color: colors.text },
  cutTarget: { width: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  cutMark: { width: 2, height: '70%', backgroundColor: colors.primary, borderRadius: 1 },
  cutEmpty: { width: 2, height: '70%', backgroundColor: 'transparent' },
  previewBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  previewLabel: { fontSize: fontSize.caption, color: colors.textSubtle },
  previewText: { fontSize: fontSize.bodyLg, color: colors.text },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
});

export default WordBoundaryQuestionV3;
