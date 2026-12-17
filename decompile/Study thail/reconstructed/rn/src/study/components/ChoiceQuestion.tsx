/**
 * ChoiceQuestion.tsx — 6 种 choice 家族题型的共用组件（+ DialogueReplyQuestion）
 *
 * 证据（R6_types/QUESTION_TYPES.md §2/§7.2）：
 *   - 注册表里 `thai_to_meaning / meaning_to_thai / audio_to_thai / audio_to_tone /
 *     concept_choice / sentence_to_meaning` 都指向本组件（mod 8740，1946290–1947653）
 *   - 组件内部再按 `question.type` 分派题干渲染（1946845–1946852）：
 *       thai_to_meaning → 泰文 HeroThai 作题干
 *       meaning_to_thai → 释义作题干
 *       audio_to_thai / audio_to_tone → 共用音频题干
 *       concept_choice → 概念题干
 *       sentence_to_meaning → HeroThai(size:'sentence') + HeroIpa
 *       其它 → contractViolation('mobile ChoiceQuestion 未覆盖的 choice type')
 *   - `handleSelect(optionId)`（1946796）：`if (solved) return;` 只记录选中
 *   - `handleCheck`（1947486）：`if (solved) return; if (selectedId == null) { onReveal?.(); return; }`
 *       → opt = options.find(o => o.id === selectedId) → isCorrect = opt.isCorrect（**服务端下发**）
 *   - 按钮文案：learn 模式先「看答案」再提交，testID `study-learn-reveal`（1947545–1947552）
 *   - `dialogue_reply` 走 `DialogueReplyQuestion`（mod 8741，1947654–1948245），`handleCheck`
 *     （1948129）同样直接读 `option.isCorrect` → 这里复用同一实现，仅题干不同
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuestionComponentProps } from './questionProps';
import { checkSelectionAnswer, optionText } from '../grading';
import { t } from '../strings';
import { colors, fontSize, radius, spacing } from '../../theme';
import { PrimaryButton } from './PrimaryButton';

/** 题干文本的防御式读取（题干字段名未确证，按候选字段依次尝试） */
function readPrompt(question: QuestionComponentProps['question']): string {
  const q = question as unknown as Record<string, unknown>;
  const candidates = [q.thai, q.text, q.prompt, q.sentence, q.phrase, q.expression];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c;
  }
  if (typeof q.meaning === 'string') return q.meaning;
  return '';
}

export function ChoiceQuestion(props: QuestionComponentProps) {
  const { question, locale, solved, learnMode, revealAnswer, onAttempt } = props;
  const options = question.options ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const type = question.type;
  const prompt = useMemo(() => readPrompt(question), [question]);
  const isAudioPrompt = type === 'audio_to_thai' || type === 'audio_to_tone';
  const isMeaningPrompt = type === 'meaning_to_thai';
  const isSentence = type === 'sentence_to_meaning';

  function handleSelect(optionId: string) {
    if (solved) return; // 1946796
    setSelectedId(optionId);
  }

  function handleCheck() {
    if (solved) return; // 1947486
    if (selectedId == null) {
      revealAnswer?.onReveal?.(); // onReveal?.()
      return;
    }
    const { isCorrect, correctOption } = checkSelectionAnswer(selectedId, options);
    const selected = options.find((o) => o.id === selectedId);
    const feedback = selected ? optionText(selected, locale) ?? undefined : undefined;
    // ★ 只信服务端 isCorrect（1947486 区）
    onAttempt(isCorrect, feedback ?? optionText(correctOption, locale) ?? undefined, { selectedId });
  }

  // learn 模式且尚未揭晓 → 主按钮 = 「看答案」(learn.reveal)，testID=study-learn-reveal（1947545–1952）
  const showRevealButton = !!learnMode && !!revealAnswer && selectedId == null;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* —— 题干（按 type 分派，1946845–1946852） —— */}
        {isAudioPrompt ? (
          <View style={styles.audioPrompt}>
            <Text style={styles.audioHint}>{'听发音，选出正确的词'}</Text>
            {/* 原 App 由 playAudio/playTts（2025986/2026035）播放；本重建不接音频 */}
            <Text style={styles.audioIcon}>{'🔊'}</Text>
          </View>
        ) : isMeaningPrompt ? (
          <View style={styles.promptBox}>
            <Text style={styles.promptSub}>{'选出对应的泰语'}</Text>
            <Text style={styles.promptMain}>{prompt || '—'}</Text>
          </View>
        ) : (
          <View style={styles.promptBox}>
            <Text style={[styles.promptMain, isSentence && styles.promptSentence]}>
              {prompt || '—'}
            </Text>
          </View>
        )}

        {/* —— 选项 —— */}
        <View style={styles.options}>
          {options.map((o) => {
            const selected = o.id === selectedId;
            const text = optionText(o, locale) ?? o.id;
            return (
              <Pressable
                key={o.id}
                testID={`question-option-${o.id}`}
                onPress={() => handleSelect(o.id)}
                disabled={solved}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionSelected,
                  solved && o.isCorrect && styles.optionCorrect,
                  pressed && !solved && styles.optionPressed,
                ]}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{text}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {showRevealButton ? (
          <PrimaryButton
            testID="study-learn-reveal"
            label={revealAnswer?.label ?? t('study:learn.reveal')}
            onPress={() => revealAnswer?.onReveal?.()}
          />
        ) : (
          <PrimaryButton
            testID="study-learn-check"
            label={learnMode ? t('study:feedback.check') : t('common:check')}
            onPress={handleCheck}
            disabled={solved}
          />
        )}
      </View>
    </View>
  );
}

/**
 * DialogueReplyQuestion（mod 8741）—— 对话应答：选一条 reply 选项。
 * 判分与 ChoiceQuestion 同源（`option.isCorrect`，1948129）。这里复用同一份实现，
 * 只是题干按「对方说 → 你该怎么回」呈现。
 */
export function DialogueReplyQuestion(props: QuestionComponentProps) {
  const prompt = readPrompt(props.question);
  return (
    <View style={styles.root}>
      <View style={styles.dialogueHead}>
        <Text style={styles.dialogueLabel}>{'对方说'}</Text>
        <Text style={styles.dialogueText}>{prompt || '—'}</Text>
      </View>
      <ChoiceQuestion {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  promptBox: { gap: spacing.xs, alignItems: 'center', paddingTop: spacing.lg },
  promptSub: { fontSize: fontSize.body, color: colors.textSubtle },
  promptMain: { fontSize: fontSize.hero, fontWeight: '700', color: colors.text, textAlign: 'center' },
  promptSentence: { fontSize: fontSize.title, fontWeight: '600' },
  audioPrompt: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg },
  audioHint: { fontSize: fontSize.body, color: colors.textSubtle },
  audioIcon: { fontSize: 44 },
  options: { gap: spacing.sm },
  option: {
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: '#EFF8FF' },
  optionCorrect: { borderColor: colors.success, backgroundColor: '#ECFDF3' },
  optionPressed: { opacity: 0.85 },
  optionText: { fontSize: fontSize.bodyLg, color: colors.text },
  optionTextSelected: { color: colors.primary, fontWeight: '600' },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  dialogueHead: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.xs,
  },
  dialogueLabel: { fontSize: fontSize.caption, color: colors.textSubtle },
  dialogueText: { fontSize: fontSize.title, fontWeight: '600', color: colors.text },
});

export default ChoiceQuestion;
