# R6 / B6 — 题型 → 渲染 → 判分 → 上报 闭环（StudyThai.ai，反编译第6轮）

全文：`decomp/R6_types/QUESTION_TYPES.md`；原文摘录：`decomp/R6_types/snippets/`（17 个文件）；
工具：`decomp/R6_types/modq.py`（修正后的 line→module 解析）、`extract.py`。

## 0. 方法学修正（会影响所有前序轮次的行号引用）
本 bundle 的 Metro 模块布局是 **先 body 后注册**（`r9 = function(a0..a6){BODY}; r8 = ID; r7=[deps]; r7 = r10.bind(r2)(r9,r8,r7); __d(...)`），
所以「mod N 的正文」在它自己 `r8 = N;` **之前**。前几轮的 mod 标注普遍偏了一个模块。
→ **study/session = mod 8854（正文 2023626–2032020）**；`QuestionCardV3`+题型注册表 = **mod 8729（1936827–1938099）**；
判分纯函数 = **mod 8731（1939027–1939148）**；预期答案/反馈派生 = **mod 8730（1938100–1939026）**；
归一化 = **mod 8732**；声调 = **mod 8733**。

## 1. 渲染分派（真实入口）
`StudySessionScreenInner`(mod8854, L2023751) → `<QuestionCardV3 card={{kind:'question',question}} unit vocabIndex locale onAnswer={handleAnswer} onComplete learnKind skipCorrectFeedback onSkipCorrect onSuspendWord suspending revealAnswer trainerArtifacts onTrainerArtifact />`（L2030100–2030230）
→ QuestionCardV3（mod 8729，L1936868）：
```js
const Card = COURSE_V3_QUESTION_REGISTRY[question.type];          // L1937231-1937235
if (!Card) contractViolation('mobile question.type 未注册题型组件', {questionType, questionId}); // L1937237-1944
<View testID={'course-v3-question-' + question.type}><Card … onAttempt onSpeechResult solved scoring revealAnswer /></View>
```
注册表（mod 8729，L1938056–1938085）：

| question.type | 组件 | 模块/行号 |
|---|---|---|
| thai_to_meaning / meaning_to_thai / audio_to_thai / audio_to_tone / concept_choice / sentence_to_meaning | `ChoiceQuestion` | 8740 / 1946290–1947653 |
| dialogue_reply | `DialogueReplyQuestion` | 8741 / 1947654–1948245 |
| matching | `MatchingQuestionV3` | 8742 / 1948246–1950097 |
| assemble_thai / assemble_audio / assemble_word | `AssembleQuestion` | 8738 / 1944743–1946204 |
| word_boundary | `WordBoundaryQuestionV3` | 8746 / 1953397–1954695 |
| writing_check | `WritingCheckQuestion` | 8751 / 1955959–1957705 |
| meaning_to_writing | `MeaningToWritingQuestion` | 8755 / 1959978–1960654 |
| speech_repeat | `SpeechRepeatQuestion` | 8745 / 1951051–1953396 |
| audio_to_number | `NumberInputQuestion` | 8743 / 1950098–1950512 |
| tone_decision | `ToneDecisionQuestion` | 8750 / 1955154–1955958 |
| sentence_cloze | `SentenceClozeQuestion` | 8744 / 1950513–1951050 |
| 其它/未知 | —（`contractViolation`，不渲染不上报） | — |

`SINGLE_ATTEMPT_TYPES = Set(['matching','speech_repeat','tone_decision','writing_check'])`（L1938086–1938090）。
`ChoiceQuestion` 内部还有按 type 的 4 类题干渲染（+2264 / +1827 / +1436 音频 / +1154 / +887），其它值
`contractViolation('mobile ChoiceQuestion 未覆盖的 choice type')`（L1946845–1946852）。

## 2. 关键修正：6 个 `study:questionTypes.*` 不是 `question.type`
-study 6 名（audioToChinese 等）只出现在 i18n 字典（L697088/L699476/L701865）、focus 题型列表（L1414197/L1414201）、
focus 显示开关（mod 8351 L1801175/L1801217）、以及 mod 8854 的常量表 `_closure1_slot66`（L2032008），
**唯一用途是 focus 模式标题**：`mode==='focus' && questionType param` → `t('header.specialPractice',{type:t(labelKey)})`（L2023969/2023971）。
- 反证：study/session L2030459 区直接 `question.type === 'meaning_to_writing' ? 'typing_skip' : 'generic'`（study-skip-link）。
→ **`questions[].type` 走 Course-V3 的 snake_case**。推测映射（需抓包）：thai-to-chinese→`thai_to_meaning`；
chinese-to-thai→`meaning_to_thai`；chinese-to-write→`meaning_to_writing`；oral-practice→`speech_repeat`；
syllable-assembly→`assemble_word`；**audio-to-chinese（听音辨义）在注册表中无 `audio_to_meaning` key**（最接近 `audio_to_thai`）——
若服务端真的下发 `audio_to_chinese`，会走 contractViolation（不渲染、不上报）。**未找到实现，标为未解**。
- `registerQuestionScreen`/`useSessionQuestionScreen`（mod 8480，L1847465+）是 **SessionFooter 底部按钮注册**，与题型无关（前序轮次的误判）。

## 3. 判分（全部本地完成，4 类判法）
纯函数（mod 8731）：
- `arraysMatchExact(a,b)` = 长度相等 + 逐项 `===`
- `checkSelectionAnswer(selectedId, options)` → `{isCorrect: find(o=>o.id===selectedId)?.isCorrect ?? false, correctOption}`
- `checkWriteAnswer(input, expected)` = `normalizeThaiText(input) === normalizeThaiText(expected)`
- `checkSyllableOrder` / `checkWordBoundary` = `arraysMatchExact`
`normalizeThaiText`（mod 8732）= `NFC` → `\u0E4D\u0E32`→`ำ` → 去零宽 `[\u200B-\u200F\u2060\uFEFF]` → 空白折叠 → trim。

| 组件 | 一句话判分 |
|---|---|
| ChoiceQuestion（6 型） | 选选项 id → **取服务端 `option.isCorrect`**（不比对文本）→ `onAttempt`；未揭晓时按钮=`learn.reveal`(testID `study-learn-reveal`) |
| DialogueReplyQuestion | 同 choice：`option.isCorrect` |
| MatchingQuestionV3 | 配对 Map 状态机；全部配对命中才算对（`chromeV3().allMatchedCorrectly`）；单次机会 |
| AssembleQuestion（音节拼装/拼词/拼句） | chip **文本数组顺序严格相等**（模块自带 `arraysEqual` L1944796）→ `onAttempt(true)` / `onAttempt(false, texts.join(' '), texts)` |
| WordBoundaryQuestionV3 | 用户切分点数组 vs `boundary.correctSplit`（`arraysMatchExact`）；可 retry |
| WritingCheckQuestion | 手写笔画重采样 + DTW + 角度/曲率剖面 + 覆盖率打分（mod 8752–8754）；单次机会 |
| MeaningToWritingQuestion | 键盘输入 vs `question.expected`，`checkWriteAnswer` 归一化严格相等 |
| SpeechRepeatQuestion | ASR 文本 `normalizeForSpeech` 后与 expected 泰文**严格相等**（`isSpeechTextMatch` L1938914）；「文本对但发音分低」仍算对，只给提示文案；单次机会 |
| NumberInputQuestion | 输入 vs `question.expected` 严格相等 |
| ToneDecisionQuestion | 4 步（调号→辅音类→死活→元音长短）vs `expectedToneV3` 查表；单次机会 |
| SentenceClozeQuestion | 所选文本 === 空位 `blank.thai` |

预期答案展示（mod 8730 `deriveExpectedAnswer` L1938199–L1938551）：choice→正确项 `text[locale]`/`thai（译文）`（或 slug→词汇池）；
matching→`allMatchedCorrectly`；assemble_thai/audio→句子池 `sentence.thai`；assemble_word→`pieces.join('')`；
sentence_cloze→`resolveSentenceClozeBlank`；word_boundary→`correctSplit.join(' / ')`；writing_check→`character.letter`；
speech_repeat→trainerParagraph / targetSlug / phraseId / sentenceId；audio_to_number 与 meaning_to_writing→`question.expected`；
tone_decision→`thai → toneLabels[decision.tone]`；未知 type → `throw Error('deriveExpectedAnswer: unsupported question type ')`。

## 4. 判分 → 上报
`组件 onAttempt(isCorrect, …)` → QuestionCardV3 一次性守卫（`_closure2_slot10.current`，L1937090–1937160）→ `onAnswer(isCorrect)`（L1936880）
→ `handleAnswer(isCorrect)`（L2026188）：
- 计时 `responseTime = Date.now() - startAt`；统计 answered/correct。
- `if (_closure2_slot23 /* = mode==='learn'，L2023953 */)` → `case 820 → _closure2_slot115(isCorrect, elapsed)` = **`handleLearnAnswer`(L2027082)**：
  `if (learnState.kind === 'test') learnResult.current = {correct, timeSpentMs}`（L2027095–2027108）。
- 否则 → 组本地 payload（L2026330–2026360）：
  `{sessionId, wordId, questionType: question.type, isCorrect, isNewWord, responseTimeMs, mode, appearanceCount, isRetryRound}`
  → `_closure2_slot10(payload)`。
线上 `POST /api/study/session` 仅 2 处（rg 确认）：**L2026416** 与 **L2026704**（learn 生成器 `_fun73393` case 205–323），
body 均为 `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}`；失败 → `studyLogger.warn('Per-question progress sync failed')`；
403 `SENSE_CARD_UNAVAILABLE` → `toast.show(userMessage,'warning')`；成功后 `_closure2_slot15({sessionId,wordId})` + `invalidateDailyWordCache()`。
⚠️ **`questionType / responseTimeMs / mode / appearanceCount / isRetryRound` 未出现在 wire body 对象里**（只在本地 payload）→ 待抓包确认。

## 5. learn（认识/不认识）
`handleLearnAnswer`(2027082) / `advanceLearn`(2027200) / `withoutSuspended`(2027252) / `markWordKnown`(2027417) /
`undoMarkWordKnown`(2027522) / `handleLearnKnown`(2027625) / `handleLearnTestDone`(2027752) / `handleNext`(2027879) /
`handleLearnStudyDone`(2030795)。`learnKind` 从 session 状态取（L2028732）→ 作为 prop 传 `QuestionCardV3`（L2030221-0222）→
`QuestionCardV3` L1936903 读入后未使用。**`learnKind` 不上报**（两处 POST body 均无此字段）→
服务端只能通过词表接口 `PUT /api/study/current-word-list`(L1443141) 的已知状态间接得知。

## 6. 未解
1. `audio_to_chinese` 无注册 key（需抓 `GET /api/study/session/v3` 看真实 `questions[].type`）。
2. wire body 是否真的不含 `questionType/appearanceCount/isRetryRound`（需抓包）。
3. `matching` / `writing_check` / `tone_decision` 的最终 `onAttempt(true/false)` 行号未逐 case 读完（`handleSelect`/`pick` 已读，判定收敛在状态机尾部）。
4. `speech_repeat` 的 `scoreBasis`/`passed` 由服务端 ASR 打分返回（客户端只做文本相等），ASR 端点未在本轮定位。
5. 服务端 SRS / 题型分配 / 是否下发书写题为服务端权威，客户端无逻辑。
