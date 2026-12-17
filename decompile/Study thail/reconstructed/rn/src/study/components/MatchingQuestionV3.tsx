/**
 * MatchingQuestionV3.tsx — 连线匹配（左右两列两两配对）
 *
 * 证据（R6_types §4 / §7.7）：
 *   - 注册表：`matching` → 本组件（mod 8742，1948246–1950097），属于 `SINGLE_ATTEMPT_TYPES`
 *   - `handleSelect(side, itemId)`（1949034）：维护配对 Map（`_closure2_slot21`，`get(itemId)`）；
 *     已解 / 已锁定 / 已在集合中则早退；配对完成后统一判定
 *   - 正确性：由 deriveExpectedAnswer 的 case 965（`chromeV3(locale).allMatchedCorrectly`）表达
 *     → **所有配对都命中才算对**
 *   - ⚠ **未确认**：左右列的字段名。原文提到 `item.correct`；本重建的读取顺序：
 *       `question.pairs` → [{id, left, right}]            （每条 pair 自带正确答案）
 *       `question.items` → [{id, correct, thai?/text?}]   （correct = 右侧正确项的 id 或文本）
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { colors, fontSize, radius, spacing } from '../../theme';

interface PairItem {
  id: string;
  left: string;
  right: string;
}

function readPairs(question: QuestionComponentProps['question']): PairItem[] {
  const q = question as unknown as Record<string, unknown>;

  if (Array.isArray(question.pairs) && question.pairs.length) {
    return question.pairs.map((p, i) => {
      const raw = p as Record<string, unknown>;
      return {
        id: typeof raw.id === 'string' ? raw.id : `pair_${i}`,
        left: String(raw.left ?? raw.thai ?? raw.text ?? ''),
        right: String(raw.right ?? raw.translation ?? raw.meaning ?? ''),
      };
    });
  }

  if (Array.isArray(question.items) && question.items.length) {
    return question.items.map((it, i) => {
      const raw = it as Record<string, unknown>;
      const id = typeof raw.id === 'string' ? raw.id : `item_${i}`;
      // `correct` 可能是正确右侧的 id 或文本
      const right = typeof raw.right === 'string' ? raw.right : String(raw.translation ?? raw.meaning ?? '');
      return { id, left: String(raw.thai ?? raw.text ?? raw.left ?? id), right };
    });
  }

  void q;
  return [];
}

export function MatchingQuestionV3(props: QuestionComponentProps) {
  const { question, solved, onAttempt } = props;
  const pairs = useMemo(() => readPairs(question), [question]);

  /** 配对表：leftId → rightId（原文是一个 Map） */
  const [matched, setMatched] = useState<Record<string, string>>({});
  const [activeLeft, setActiveLeft] = useState<string | null>(null);

  // 右列用「同一份 pairs 打乱后的顺序」呈现，避免与左列一一对应
  const rightColumn = useMemo(() => {
    const arr = [...pairs].sort((a, b) => (a.right.length === b.right.length ? 0 : a.right.length - b.right.length));
    return arr;
  }, [pairs]);

  const allMatched = pairs.length > 0 && pairs.every((p) => matched[p.id] != null);
  const usedRightIds = new Set(Object.values(matched));

  // ★ SINGLE_ATTEMPT：把「提交」注册给 QuestionCardV3 的 course-v3-check-inactive 按钮
  //   （原 App 的 matching 是**全配完自动判**；footer 的 Submit 按钮是同一动作的另一个入口，
  //     L1937775 / L1938084 区）
  props.registerSubmit?.(() => {
    if (solved) return;
    if (!allMatched) return;
    judge(matched);
  });

  function judge(next: Record<string, string>) {
    const allCorrect = pairs.every((p) => next[p.id] === p.id); // 每条左项都必须配到「自己的」右项
    onAttempt(allCorrect, undefined, { selectedTexts: pairs.map((p) => next[p.id] ?? '') });
  }

  function handleSelectLeft(leftId: string) {
    if (solved) return; // 1949034 早退
    setActiveLeft((prev) => (prev === leftId ? null : leftId));
  }

  function handleSelectRight(rightId: string) {
    if (solved) return;
    if (!activeLeft) return;
    const next = { ...matched };
    // 同一个右项已被别的左项占用 → 先解除占用
    for (const [l, r] of Object.entries(next)) {
      if (r === rightId) delete next[l];
    }
    next[activeLeft] = rightId;
    setMatched(next);
    setActiveLeft(null);
    if (pairs.every((p) => next[p.id] != null)) judge(next);
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>{'把左右两边配对（全部配完即判定）'}</Text>
        <View style={styles.columns}>
          {/* 左列 */}
          <View style={styles.col}>
            {pairs.map((p) => {
              const isActive = activeLeft === p.id;
              const paired = matched[p.id] != null;
              return (
                <Pressable
                  key={`l_${p.id}`}
                  testID={`course-v3-match-thai-${p.id}`}
                  onPress={() => handleSelectLeft(p.id)}
                  disabled={solved}
                  style={[styles.cell, isActive && styles.cellActive, paired && styles.cellPaired]}
                >
                  <Text style={styles.cellText}>{p.left}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* 右列 */}
          <View style={styles.col}>
            {rightColumn.map((p) => {
              const used = usedRightIds.has(p.id);
              return (
                <Pressable
                  key={`r_${p.id}`}
                  testID={`course-v3-match-meaning-${p.id}`}
                  onPress={() => handleSelectRight(p.id)}
                  disabled={solved || !activeLeft}
                  style={[styles.cell, used && styles.cellPaired, !activeLeft && styles.cellDim]}
                >
                  <Text style={styles.cellText}>{p.right}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.progress}>{`已配 ${Object.keys(matched).length}/${pairs.length}`}</Text>
        {allMatched && !solved ? <Text style={styles.doneHint}>{'已全部配对，正在判定…'}</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  hint: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  columns: { flexDirection: 'row', gap: spacing.sm },
  col: { flex: 1, gap: spacing.sm },
  cell: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cellActive: { borderColor: colors.primary, backgroundColor: '#EFF8FF' },
  cellPaired: { borderColor: colors.success, backgroundColor: '#ECFDF3' },
  cellDim: { opacity: 0.6 },
  cellText: { fontSize: fontSize.bodyLg, color: colors.text },
  progress: { textAlign: 'center', color: colors.textSubtle, fontSize: fontSize.caption },
  doneHint: { textAlign: 'center', color: colors.primary, fontSize: fontSize.body },
});

export default MatchingQuestionV3;
