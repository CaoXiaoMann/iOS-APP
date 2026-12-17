/**
 * WritingCheckQuestion.tsx — 手写画布判分
 *
 * 证据（R6_types §4 / §7.10）：
 *   - 注册表：`writing_check` → 本组件（mod 8751，1955959–1957705），属于 `SINGLE_ATTEMPT_TYPES`
 *   - 手势：`onPanResponderGrant/Move`（1955959+）→ `finishStroke`
 *   - 判分链（**本重建未实现**）：
 *       mod 8752 `validateWritingStroke` / `isWritingCharacterComplete` / `sampleWritingCharacter`（1957706–1957818）
 *       mod 8753 `sampleStrokes` / `strokeMatch`（1957819–1958947）
 *       mod 8754 `resample` / `dtwDistance` / `angleProfileSimilarity` /
 *                `curvatureProfileSimilarity` / `coverage` / `scoreStroke`（1958948–1959977）
 *     → 笔迹重采样 + DTW + 角度/曲率剖面 + 覆盖率打分，是唯一「非离散答案比较」的本地判分
 *   - 预期答案：`question.character.letter`（§3.2 case 742）
 *
 * ⚠ 本文件是**骨架**：保留手势采集、SINGLE_ATTEMPT 语义与上报链路，但不实现 DTW 打分。
 *   `USE_MOCK = true` 时按「至少画了一笔」判过（仅为了跑通 UI）。真实工程请移植上面 4 个模块。
 */
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { USE_MOCK } from '../api';
import { colors, fontSize, radius, spacing } from '../../theme';

export interface StrokePoint {
  x: number;
  y: number;
}

/** 一条笔画 = 一串采样点 */
export type Stroke = StrokePoint[];

export function WritingCheckQuestion(props: QuestionComponentProps) {
  const { question, solved, onAttempt } = props;
  const letter = question.character?.letter ?? '';
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const currentStroke = useRef<Stroke>([]);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  type GestureEvt = { nativeEvent: { locationX: number; locationY: number } };
  type LayoutEvt = { nativeEvent: { layout: { width: number; height: number } } };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !solved,
        onMoveShouldSetPanResponder: () => !solved,
        onPanResponderGrant: (evt: GestureEvt) => {
          currentStroke.current = [{ x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY }];
        },
        onPanResponderMove: (evt: GestureEvt) => {
          currentStroke.current = [
            ...currentStroke.current,
            { x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY },
          ];
        },
        onPanResponderRelease: () => {
          const stroke = currentStroke.current;
          currentStroke.current = [];
          if (stroke.length > 1) setStrokes((prev) => [...prev, stroke]);
        },
        onPanResponderTerminate: () => {
          currentStroke.current = [];
        },
      }),
    [solved],
  );

  /**
   * `finishStroke` 之后的判分（原文走 mod 8752–8754 的 DTW 打分）。
   * TODO：移植 `scoreStroke` / `dtwDistance` / `angleProfileSimilarity` / `curvatureProfileSimilarity`
   *       与模板笔画采样（`sampleWritingCharacter`），阈值判断见 `isWritingCharacterComplete`。
   */
  function scoreStrokes(list: Stroke[]): boolean {
    if (list.length === 0) return false;
    if (USE_MOCK) return true; // mock：只要求至少一笔
    return false; // 未实现真实打分 → 恒判错（避免误导）
  }

  // ★ SINGLE_ATTEMPT：底栏「提交」按钮（course-v3-check-inactive）触发同一提交动作
  props.registerSubmit?.(() => handleSubmit());

  function handleSubmit() {
    if (solved) return;
    const ok = scoreStrokes(strokes);
    onAttempt(ok, letter || undefined, { text: letter });
  }

  function handleClear() {
    if (solved) return;
    setStrokes([]);
  }

  return (
    <View style={styles.root}>
      <Text style={styles.hint}>{'照着写出这个字母'}</Text>
      <Text style={styles.letter} testID="course-v3-writing-letter">
        {letter || '—'}
      </Text>

      <View
        style={styles.canvas}
        onLayout={(e: LayoutEvt) => setCanvasSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        {...panResponder.panHandlers}
        testID="course-v3-writing-canvas"
      >
        <Text style={styles.canvasHint}>
          {strokes.length === 0 ? '在框内手写' : `已记录 ${strokes.length} 笔`}
        </Text>
        {/* 未引入 react-native-svg：这里只显示笔画数（画布绘制留给真实工程） */}
        <Text style={styles.canvasMeta}>{`${Math.round(canvasSize.w)}×${Math.round(canvasSize.h)}`}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <View style={styles.footerItem}>
            <Text
              onPress={handleClear}
              style={[styles.clearLabel, solved && styles.disabled]}
              testID="study-writing-clear"
            >
              {'清空'}
            </Text>
          </View>
          <View style={styles.footerItem}>
            <Text
              onPress={handleSubmit}
              style={[styles.submitLabel, solved && styles.disabled]}
              testID="study-writing-submit"
            >
              {'提交'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  hint: { fontSize: fontSize.body, color: colors.textSubtle, textAlign: 'center', paddingTop: spacing.md },
  letter: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text, textAlign: 'center' },
  canvas: {
    flex: 1,
    marginTop: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasHint: { color: colors.textSubtle, fontSize: fontSize.body },
  canvasMeta: { position: 'absolute', right: 8, bottom: 8, color: colors.muted, fontSize: 10 },
  footer: { paddingTop: spacing.md },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
  footerItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  clearLabel: { color: colors.textSubtle, fontSize: fontSize.bodyLg },
  submitLabel: { color: colors.primary, fontSize: fontSize.bodyLg, fontWeight: '700' },
  disabled: { opacity: 0.4 },
});

export default WritingCheckQuestion;
