# Round 6 / B6 — 学习/复习「题型 → 渲染 → 判分 → 上报」分支闭环

范围：`decomp/A/decompiled.js`（只读）。
产出目录：`decomp/R6_types/`（本文件 + `snippets/` + `modq.py` + `_modq.json`）。

> **重要方法学修正**：本 bundle 的 Module 布局是 *先 body 后注册*：
> ```
> r9 = function(a0..a6) { ...MODULE BODY... };
> r8 = <moduleId>;
> r7 = [depIds...];
> r7 = r10.bind(r2)(r9, r8, r7);   // __d(factory, id, deps)
> ```
> 因此「mod N 的正文」位于它自己那行 `r8 = N;` **之前**、上一条注册行之后。
> 之前 A/R2/R3 轮的 `mod=xxx` 标注普遍**多算了一个模块**（把正文归给了下一个 id）。
> 用 `decomp/R6_types/modq.py`（按修正规则重建索引）可复核：
> `python3 modq.py mod <行号>` / `python3 modq.py names <模块id>` / `python3 modq.py deps <模块id>`。
>
> 结论：**study/session 是 mod 8854（正文 2023626–2032020）**；`QuestionCardV3` + 题型注册表是 **mod 8729（1936827–1938099）**；
> 判分纯函数是 **mod 8731（1939027–1939148）**；预期答案/反馈派生是 **mod 8730（1938100–1939026）**。

---

## 1. 总体调用链（一行版）

```
StudySessionScreenInner (mod8854, L2023751)
  └─ handleAnswer(isCorrect)                       L2026188   ← 会话内唯一的判分回调入口
        ├─ 记录 responseTime = Date.now() - startAt(_closure2_slot86)
        ├─ 统计 answered / correct 计数(_closure2_slot61)
        ├─ if (_closure2_slot23 /* 非 drill 的直接路径? */) → L2026188+820 → _closure2_slot115(isCorrect, ms)  // = handleLearnAnswer 分支
        └─ 否则 → 取 questionMeta[currentQuestion.id] → 组 payload
                   {sessionId, wordId, questionType: question.type, isCorrect,
                    isNewWord, responseTimeMs, mode, appearanceCount, isRetryRound}
                   → _closure2_slot10(...) → apiClient.post('/api/study/session', ...)   L2026416
                     失败 → studyLogger.warn('Per-question progress sync failed', {...})
  └─ <QuestionCardV3 card={{kind:'question', question}} unit vocabIndex locale
         onAnswer={handleAnswer} onComplete=… learnKind={…} skipCorrectFeedback
         onSkipCorrect onSuspendWord suspending revealAnswer trainerArtifacts
         onTrainerArtifact />                      L2030100–L2030230
```

`QuestionCardV3`（mod 8729，L1936868）：
```
props: card{kind,question}, unit, vocabIndex, locale, levelTheme, trainerArtifacts,
       onComplete, onAnswer, skipCorrectFeedback, onSkipCorrect, onSuspendWord,
       suspending, revealAnswer, scoring(=默认 'completion'), learnKind
          ↓
const Card = COURSE_V3_QUESTION_REGISTRY[question.type]        L1937231-1937235
if (!Card) contractViolation('mobile question.type 未注册题型组件',
                            {questionType: question.type, questionId: question.id})   L1937237-1937244
          ↓
<View testID={'course-v3-question-' + question.type}>
  <Card question unit vocabIndex locale levelTheme trainerArtifacts
        onAttempt={…} onSpeechResult={…} solved={…} scoring={…}
        revealAnswer={reveal ? {label, onReveal} : undefined} />      L1937714-1937729
</View>
```
（组件侧用 **`onAttempt(isCorrect, …)`** 回报，不是 `onAnswer`；`onAnswer` 是 study/session 传给 QuestionCardV3 的 prop。）

---

## 2. 分支表：question.type → 组件（COURSE_V3_QUESTION_REGISTRY，mod 8729，L1938056–1938085）

| `question.type` | 组件 | 组件模块 / 正文行号 | 说明 |
|---|---|---|---|
| `thai_to_meaning` | `ChoiceQuestion` | mod 8740 / 1946290–1947653 | 看泰文选义 |
| `meaning_to_thai` | `ChoiceQuestion` | 同上 | 看义选泰 |
| `audio_to_thai` | `ChoiceQuestion` | 同上 | 听音选词 |
| `audio_to_tone` | `ChoiceQuestion` | 同上 | 听音辨调 |
| `concept_choice` | `ChoiceQuestion` | 同上 | 概念选择 |
| `sentence_to_meaning` | `ChoiceQuestion` | 同上 | 看句选义 |
| `dialogue_reply` | `DialogueReplyQuestion` | mod 8741 / 1947654–1948245 | 对话应答 |
| `matching` | `MatchingQuestionV3` | mod 8742 / 1948246–1950097 | 连线匹配 |
| `assemble_thai` | `AssembleQuestion` | mod 8738 / 1944743–1946204 | 拼句（泰） |
| `assemble_audio` | `AssembleQuestion` | 同上 | 听音拼句 |
| `assemble_word` | `AssembleQuestion` | 同上 | **拼词=音节拼装**（对应 syllableAssembly） |
| `word_boundary` | `WordBoundaryQuestionV3` | mod 8746 / 1953397–1954695 | 词边界切分 |
| `writing_check` | `WritingCheckQuestion` | mod 8751 / 1955959–1957705 | 手写画布判分 |
| `meaning_to_writing` | `MeaningToWritingQuestion` | mod 8755 / 1959978–1960654 | 看义打字（**= chineseToWrite 类**） |
| `speech_repeat` | `SpeechRepeatQuestion` | mod 8745 / 1951051–1953396 | 跟读（**= oralPractice**） |
| `audio_to_number` | `NumberInputQuestion` | mod 8743 / 1950098–1950512 | 听音填数字 |
| `tone_decision` | `ToneDecisionQuestion` | mod 8750 / 1955154–1955958 | 声调决策 |
| `sentence_cloze` | `SentenceClozeQuestion` | mod 8744 / 1950513–1951050 | 句子填空 |
| **其它任意值** | — | — | `contractViolation('mobile question.type 未注册题型组件')`，不渲染、不上报 |

注册表还带一个 **`SINGLE_ATTEMPT_TYPES` 集合**（mod 8729，L1938086–1938090）：
`new Set(['matching','speech_repeat','tone_decision','writing_check'])`
→ 这 4 类题只有一次作答机会（`_closure1_slot24.has(question.type)` 控制是否显示 footer 的 Submit 按钮 / 是否允许多次尝试，L1937685 附近）。

### 2.1 「6 个 study 题型名」的真实归属（★关键修正）

`study:questionTypes.*` 的 6 个名字在本 bundle 里**只出现在 i18n 字典与路由参数/标题**中，**不是** `question.type` 的取值：

- i18n 字典：`L697088`(zh-Hans) / `L699476`(en) / `L701865`(zh-Hans 另一份) —— 纯文案。
- `FocusPracticeScreen` 的题型列表：`L1414197` `{'type':'thai-to-chinese','icon':'translate','labelKey':'study:questionTypes.thaiToChinese'}`；`L1414201` `{'type':'syllable-assembly',...}`。
- focus 显示开关：`mod 8351` `L1801175 focusDisplayTogglesFor` / `L1801217 defaultFocusDisplayFor`（值 `'thai-to-chinese'`）。
- study/session 内唯一一处（mod 8854，模块常量 `_closure1_slot66`，L2032008）：
  ```js
  {'thai-to-chinese':'questionTypes.thaiToChinese', 'audio-to-chinese':'questionTypes.audioToChinese',
   'syllable-assembly':'questionTypes.syllableAssembly', 'chinese-to-thai':'questionTypes.chineseToThai',
   'chinese-to-write':'questionTypes.chineseToWrite', 'oral-practice':'questionTypes.oralPractice'}
  ```
  使用点只有 `L2023969` / `L2023997`：当 `mode === 'focus'` 且路由参数 `questionType` 命中该表时，
  标题取 `t('header.specialPractice', {type: t(labelKey)})`。**仅用于标题文案**。

**evidence（证 `question.type` 是 snake_case）**：mod 8854 L2030459 附近
```js
r3 = _closure2_slot91;      // 当前 question
r3 = r3.type;
r1 = 'generic';
r0 = 'meaning_to_writing';
if (r3 === r0) { r1 = 'typing_skip'; }      // study-skip-link 的 skip 原因
```
→ study/session 直接拿 `question.type` 与 snake_case `meaning_to_writing` 比较；
且 `QuestionCardV3` 的注册表只认 snake_case。**结论**：`/api/study/session/v3` 返回的 `questions[].type` 走 Course-V3 的 snake_case 枚举；
6 个 `questionTypes.*` 只是「专项训练（focus）入口」的营销分类。

由此推得 study 6 类的对应关系（**推断，需抓包确认**）：

| study 题型（路由 param） | 推测 question.type | 组件 |
|---|---|---|
| `thai-to-chinese` 看词选义 | `thai_to_meaning` | ChoiceQuestion |
| `audio-to-chinese` 听音辨意 | `audio_to_to_meaning`? **注册表中无 `audio_to_meaning`** → 最接近 `audio_to_thai` | ChoiceQuestion（**待确认**） |
| `chinese-to-thai` | `meaning_to_thai` | ChoiceQuestion |
| `chinese-to-write` 拼写/书写 | `meaning_to_writing` | MeaningToWritingQuestion |
| `oral-practice` 口语 | `speech_repeat` | SpeechRepeatQuestion |
| `syllable-assembly` 音节拼装 | `assemble_word` | AssembleQuestion |

⚠️ **未找到实现**：注册表里**没有** `audio_to_meaning` / `audio_to_chinese` 这类 key；
若服务端给 study 下发 `audio_to_chinese`，`QuestionCardV3` 会走 `contractViolation` 分支（不渲染+不上报）。
（可能由服务端统一改成 `audio_to_thai`，或该题型在 study 侧由 `audio_to_tone` 覆盖 —— 未找到客户端映射代码，需抓包。）

---

## 3. 判分规则（mod 8731 纯函数 + 各组件 handleCheck/handleSubmit）

### 3.1 判分纯函数（mod 8731，L1939027–1939148）

```js
// L1939031  arraysMatchExact(a, b)
function arraysMatchExact(a, b) {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);        // 逐项严格相等（option id 字符串比较）
}

// L1939064  checkSelectionAnswer(selectedId, options)
function checkSelectionAnswer(selectedId, options) {
  return {
    isCorrect: options.find(o => o.id === selectedId)?.isCorrect ?? false,   // ★ 信服务端 isCorrect
    correctOption: options.find(o => o.isCorrect),
  };
}

// L1939104  checkWriteAnswer(input, expected)
function checkWriteAnswer(input, expected) {
  return normalizeThaiText(input) === normalizeThaiText(expected);           // ★ 归一化后文本比对
}

// L1939120 checkSyllableOrder = arraysMatchExact   (L1939128 checkWordBoundary 同)
```

`normalizeThaiText`（mod 8732，L1939160–L1939180）：
```js
s.normalize('NFC')
 .replace(/\u0E4D\u0E32/g, 'ำ')          // 把 ◌ํ+า 规范成 SARA AM
 .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')   // 去零宽
 .replace(/\s+/g, ' ')
 .trim()
```

### 3.2 预期答案派生（mod 8730 `deriveExpectedAnswer`，L1938199–L1938551）

用于**反馈展示/朗读**的正确答案文本（不直接决定 isCorrect，isCorrect 来自组件）：

| type | 预期答案来源（分支 case 偏移） |
|---|---|
| 7 个 choice 类（`thai_to_meaning`/`meaning_to_thai`/`audio_to_thai`/`audio_to_tone`/`concept_choice`/`sentence_to_meaning`/`dialogue_reply`） | case 993：`options.find(o=>o.isCorrect)` → `option.text[locale]` 或 `option.thai（译文）`；若只有 `slug` → 词汇池 `vocab.thai（translations[locale]）`；缺失则 `contractViolation('choice 题无正确选项' / 'choice 正确选项 slug 未命中词汇池')` |
| `matching` | case 965：`chromeV3(locale).allMatchedCorrectly` |
| `assemble_thai` / `assemble_audio` | case 873：句子池按 `question.sentenceId` → `sentence.thai`；缺失 `contractViolation('assemble 题 sentenceId 未命中句子池')` |
| `assemble_word` | case 851：`question.pieces.join('')` |
| `sentence_cloze` | case 786：`resolveSentenceClozeBlank(question, unit)` → `thai（translation）` |
| `word_boundary` | case 756：`question.boundary.correctSplit.join(' / ')` |
| `writing_check` | case 742：`question.character.letter` |
| `speech_repeat` | case 427：`question.trainerParagraph` → `resolveTrainerParagraph(parts, …).thai`；否则 `targetSlug`/`phraseId`/`sentenceId` 命中词汇池/短语池/句子池；缺失 `contractViolation('speech_repeat xxx 未命中…池')` |
| `audio_to_number` | case 420：`question.expected` |
| `meaning_to_writing` | case 413：`question.expected` |
| `tone_decision` | case 275：词汇池 `vocab.thai` + `' → '` + `toneDecisionStrings(locale).toneLabels[question.decision.tone]` |
| 未列出 | `throw Error('deriveExpectedAnswer: unsupported question type ' + type)` |

配套反馈派生（同模块）：`deriveFeedbackWord`(L1938552)、`deriveFeedbackDisplay`(L1938732)、`deriveSenseBack`(L1938795)、
`isSpeechTextMatch`(L1938914)、`speechFeedbackText`(L1938927)、`normalizeForSpeech`(L1938156)、`resolveSentenceClozeBlank`(L1938105)。

### 3.3 声调判定（mod 8733，L1939190–L1939330）

`expectedToneV3({mark, liveDead, initialClass, vowelLength})`：
带调号 → 查表 `B:{mai-ek:'low',mai-tho:'falling',mai-tri:'high',mai-chattawa:'rising'}`、`A:{mai-ek:'low',mai-tho:'falling'}`、`C:{mai-ek:'falling',mai-tho:'high'}`；
无调号 → live: `B:'mid', A:'rising', C:'mid'`；dead: `C` + short→`high`、long→`falling`，其它 → `low`；不可判 → `null`。
`toneDecisionStrings(locale)`（zh / zh-Hant / en / ko / ja）为 4 步引导文案（步骤①调号 ②辅音类 ③死活音节 ④元音长短 → 目标调）。

---

## 4. 各题型组件（判分 / UI / 特殊逻辑）

（详见 `snippets/` 中每型 1 个关键函数原文）

| 组件 | 判分入口 | 判分规则一句话 |
|---|---|---|
| `ChoiceQuestion`（6 型共用） | `handleSelect` → `handleCheck`（mod 8740，`handleSelect` L1946290+，`handleCheck` 同名函数见 `modq.py names 8740`） | 点选项 → 本地 `checkSelectionAnswer(selectedId, question.options)`，直接取**服务端 `option.isCorrect`**（不在端上比文本）→ 正确/错误反馈 → `onAttempt(isCorrect)` |
| `DialogueReplyQuestion` | `handleCheck`（mod 8741） | 同 choice：选一条 reply 选项，按 `option.isCorrect` 判 |
| `MatchingQuestionV3` | `handleSelect`（mod 8742） | 左右列两两配对，全部配对完成后与 `item.correct` 比对；属于 `SINGLE_ATTEMPT_TYPES`；正确判定依赖 `chromeV3().allMatchedCorrectly` |
| `AssembleQuestion`（assemble_word 音节/拼词） | `handleAddChip`/`handleRemoveChip`/`handleSubmit`（mod 8738，L1944743+） | 从 bank 选 chip 拼成序列 → `handleSubmit` 用 `arraysMatchExact`/`checkSyllableOrder`（顺序数组严格相等）判分 |
| `WordBoundaryQuestionV3` | `toggleSlice` / `handleSubmit` / `handleRetry`（mod 8746，L1953397+） | 在字符簇间点出分割点 → `checkWordBoundary(userSplits, boundary.correctSplit)` = `arraysMatchExact` |
| `WritingCheckQuestion` | 画布手势（`onPanResponderGrant/Move` → `finishStroke` → 校验；mod 8752–8754 提供 `validateWritingStroke` / `sampleStrokes` / `dtwDistance` / `scoreStroke`） | 手写笔迹 vs `character.letter` 的模板笔画做 DTW/角度/曲率相似度打分，`isWritingCharacterComplete`/`scoreStroke` 超阈值即判对；`SINGLE_ATTEMPT_TYPES` |
| `MeaningToWritingQuestion` | `onChange` / `handleSubmit`（mod 8755，L1959978+） | 打字输入（`ThaiTypingInput` mod 8756 提供虚拟键盘）→ `checkWriteAnswer(input, question.expected)`（NFC + 去零宽 + SARA AM 归一后严格相等） |
| `SpeechRepeatQuestion` | 录音（`RecordingMai`/`PulseText`，mod 8745，L1951051+；`useRecorder` mod 8223） | 录完把 ASR 文本交给 `onSpeechResult`，`isSpeechTextMatch`（`normalizeForSpeech` 后比对 `deriveExpectedAnswer` 的泰文）决定 isCorrect；`SINGLE_ATTEMPT_TYPES`；study 侧另有 `LearnShadowCard`(mod 8858 `learn-shadowing-record` L2036957) 做跟读 |
| `NumberInputQuestion` | `onChangeText` / `handleSubmit`（mod 8743，L1950098+） | 数字键盘输入与 `question.expected` 比对 |
| `ToneDecisionQuestion` | `pick`（mod 8750，L1955154+） | 4 步选择（调号→辅音类→死活→长短）→ 与 `expectedToneV3(...)` 一致判对；`SINGLE_ATTEMPT_TYPES` |
| `SentenceClozeQuestion` | `handleCheck`（mod 8744，L1950513+） | 选词填 `ClozeSentence` 的空 → 与 `resolveSentenceClozeBlank` 结果比对 |
| `PictureChoiceQuestion`（studies-basics 侧，非本注册表） | mod 8893 | 图片选项，仅出现在 basics 训练，不在 study/session 注册表 |

> 说明：上表中「判分一句话」的**纯函数层**（`checkSelectionAnswer` / `checkWriteAnswer` / `checkSyllableOrder` / `checkWordBoundary` / `arraysMatchExact` / `expectedToneV3` / `isSpeechTextMatch` / `scoreStroke`）已逐行读到原文；
> 各组件 `handleCheck/handleSubmit` 的**逐 case 行号**见 `snippets/` 与 `python3 modq.py names <mod>` 输出（本轮时间窗内未能逐组件读完 `handleCheck` 全部 case）。

### 4.1 音频 / 计时 / 特殊 UI

- 计时：`handleAnswer` 入口 `responseTime = Date.now() - _closure2_slot86.current`（每题起始时间戳由 `applyLoaded`/`handleNext` 写入），
  上报字段 `responseTimeMs`。
- 音频：study/session 自带 `playAudio`(L2025986) / `playTts`(L2026035) / `stopTts`(L2026049)；
  QuestionCardV3 侧由各组件内部调用（`play`(L1937445 区域)、`getAudioTextForQuestion`(mod 8748，L1954896–1955054)、`collectQuestionAudioAssetPaths`(mod 8483，L1851304 含 `speech_repeat`)）。
- 录音：`onBeforeRecord`(L2026098) / `onRecorded`(L2026125) 由 study/session 传给会话；`useHoldToRecord`(mod 8714，L1927789)。
- 跳过：`study-skip-link`（L2030444）→ `reason = question.type === 'meaning_to_writing' ? 'typing_skip' : 'generic'` → `_closure2_slot132(reason)`。
- 提示/解析：`revealAnswer` prop（`t('learn.reveal')`，L2030170 附近）+ `AiExplainCard`(mod 8736，L1943768) + `FeedbackDrawerBody`(mod 8734)。

---

## 5. learn（背单词）模式特殊处理

| 函数 | 行号 | 关系 |
|---|---|---|
| `handleAnswer(isCorrect)` | 2026188 | 通用判分回调入口；`if (_closure2_slot23) → +820 → _closure2_slot115(isCorrect, ms)`（learn/drill 专用分支） |
| `handleLearnAnswer` | 2027082 | learn 答案处理（`_fun73512` 区）：POST 走 `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}`（生成器 `_fun73393` case 205–323 已逐行确证，L2026669–L2026712），成功后回调 `_closure2_slot15({sessionId, wordId})` + `invalidateDailyWordCache()` |
| `advanceLearn` | 2027200 | learn 前进/结算（拉下一词、判断毕业） |
| `withoutSuspended` | 2027252 | 排除已 suspend 词 |
| `markWordKnown` | 2027417 | 「认识」→ 标记 |
| `undoMarkWordKnown` | 2027522 | 「认识」可撤销 |
| `handleLearnKnown` | 2027625 | 「认识/不认识」处理（`learnKind`） |
| `handleLearnTestDone` | 2027752 | learn 的 test 步完成（`onComplete` → 2026xxx 区 → 结算/进 test） |
| `handleLearnStudyDone` | 2030795 | learn 学习步完成 |
| `handleNext` | 2027879 | 下一题/下一词（写 `_closure2_slot86.current` 计时起点） |
| `continueDrill` / `trackAbandoned` | 2028237 / 2028491 | drill 续做 / 放弃统计 |

**`learnKind` 传播链（已确证）**：
- study/session L2028732 `r45 = r43.learnKind;`（从 session 响应/状态取）
- study/session L2030221-2030222 `r9 = r9.learnKind; r1['learnKind'] = r9;` → **作为 prop 传给 `QuestionCardV3`**
- `QuestionCardV3` L1936903 `r10 = r6.learnKind;`（仅读取保存，未并入上报体）

**上报**：
- learn 分支的 `POST /api/study/session` body（L2026416 的同步版 + L2026704 的 learn 生成器版）**均不含 `learnKind`**，也不含 `questionType` / `appearanceCount` / `isRetryRound`：
  ```js
  { sessionId, globalWordId, isCorrect, timeSpent, isNewWord, ...(senseKey ? {senseKey} : {}) }
  ```
  证据：`L2026416`（`'.../api/study/session'` 字面量所在行）区域 `case 634–736` 逐字段赋值；
  learn 版在 `case 205–299`：`r14=isCorrect, r3=timeSpent, r9['sessionId'], r9['globalWordId'], r9['isCorrect'], r9['timeSpent'], senseKey?`。
- 复习/日常（review/daily）分支的上报体（`_closure2_slot10` → `syncProgress`）才带
  `{sessionId, wordId, questionType: question.type, isCorrect, isNewWord, responseTimeMs, mode, appearanceCount, isRetryRound}`。
- **结论：`learnKind`（认识/不认识）在客户端不上报**；服务端只能从其它接口（`PUT /api/study/current-word-list` / 词表 known 状态）推断。
  （未找到任何把 `learnKind` 放进请求体的代码。）

---

## 6. 未解 / 待验证

1. **`audio_to_chinese`（听音辨意）在注册表中无对应 key** —— 需抓 `GET /api/study/session/v3` 看 `questions[].type` 实际取值；若是 `audio_to_chinese` 则该题型会 `contractViolation`（渲染失败、不上报）。
2. `_closure2_slot23` 的确切语义（learn？drill？）需回读 2023751–2026188 之间的赋值点确认；本轮只能确定它决定「走 `_closure2_slot115`(learn 分支) 还是走 syncProgress」。
3. `handleLearnAnswer`(2027082) 与 `handleAnswer` 内 `_closure2_slot115` 是否同一函数（slot115 赋值点未读到）——**高度可能**（learn 生成器在 2026669–2026712，正是 handleAnswer 范围内），但未 100% 闭合。
4. 各组件 `handleCheck/handleSubmit` 的逐 case 行号（ChoiceQuestion 选 id → isCorrect 已证；Assemble/WordBoundary/Speech 的 `onAttempt(true/false)` 调用点行号待补）。
5. `SpeechRepeatQuestion` 的 ASR 结果判定阈值（`isSpeechTextMatch` 内部是否仅归一化相等，还是带相似度）——函数体仅 13 行（L1938914–1938927），疑为委托，待读。
6. 服务端 SRS 与题型分配（每词给哪种题型、是否下发书写/口语）仍全在服务端，客户端无决定逻辑。

---

## 7. 补充确证（第二轮读码，全部带行号）

### 7.1 `onAttempt → onAnswer` 桥（闭合「判分回调」到 study/session）

`QuestionCardV3`（mod 8729）内部 `_fun71398`（≈L1937090–L1937160）：
```js
if (!_closure2_slot10.current) {            // 一次作答守卫（hasAttempted）
  _closure2_slot10.current = true;
  _closure2_slot8(isCorrect);               // setFirstCorrect / setSolved
  _closure2_slot1(isCorrect);               // ★ = props.onAnswer  → handleAnswer(isCorrect)
  if (_closure2_slot2 /* skipCorrectFeedback */ && isCorrect) _closure2_slot0(); // = props.onComplete()
}
```
- `_closure2_slot1` 就是 L1936880-1936881 的 `r1 = r6.onAnswer`。
- 因此链路为：**组件 `onAttempt(isCorrect, feedback?, payload?)` → QuestionCardV3 一次性守卫 → `onAnswer(isCorrect)` → study/session `handleAnswer(isCorrect)` → 上报**。
- `skipCorrectFeedback`（study/session 传入 `_closure2_slot55`/learn 时 `_closure2_slot23 ? false : ...`，L2030205 附近）决定答对时是否顺带调 `onComplete`。

### 7.2 `ChoiceQuestion` 内部还有一层按 type 的渲染分派（mod 8740）

`L1946845`–`L1946852`（`_fun71573`）：
| type | 渲染分支（case 偏移） |
|---|---|
| `thai_to_meaning` | +2264（泰文 HeroThai 作题干） |
| `meaning_to_thai` | +1827 |
| `audio_to_thai`、`audio_to_tone` | +1436（共用音频题干） |
| `concept_choice`（`r13`，L1946609） | +1154 |
| `sentence_to_meaning`（`r2`，L1946746） | +887（`HeroThai size:'sentence'` + `HeroIpa`） |
| 其它 | `contractViolation('mobile ChoiceQuestion 未覆盖的 choice type', {questionId, questionType})`（L1946848–1946851） |

`handleSelect(optionId)`（L1946796）：`if (_closure2_slot4 /* solved */) return;` 否则 `_closure2_slot7(optionId)` 只记录选中。
`handleCheck`（L1947486）：`if (solved) return; if (selectedId == null) { onReveal?.(); return; }`
→ `opt = options.find(o => o.id === selectedId)` → `isCorrect = opt.isCorrect`（**服务端下发，不在端上比文本**）
→ `_closure2_slot3(isCorrect, deriveFeedbackX(opt, type, …), opt.id)` → `onAttempt`。
另外按钮文案策略：未揭晓且未答时 `checkLabel = revealAnswer.label`（`learn.reveal`）、`checkTestID = 'study-learn-reveal'`（L1947545–1947552）——**learn 模式先「看答案」再提交**。

### 7.3 `AssembleQuestion`（= syllableAssembly / 音节拼装 / 拼句）判分

- 模块自带 `arraysEqual` 实现（mod 8738 局部 `_closure1_slot22`，L1944796–L1944820）：`a.length === b.length && a.every((v,i)=> v === b[i])`，**与 mod 8731 的 `arraysMatchExact` 等价**（没有复用 8731，因为 8738 不依赖 8731）。
- `handleSubmit`（L1946037）：
```js
if (solved) return;
if (selectedChips.length === 0) { onReveal?.(); return; }
texts = selectedChips.map(c => c.text);
if (arraysEqual(texts, question.pieces /* slot6 */)) { setStatus('idle'); onAttempt(true, undefined, texts); }
else                                                  { setStatus('wrong'); onAttempt(false, texts.join(' '), texts); }
```
→ **按 chip 文本数组严格顺序相等判分**（不是 id 比较）；`assemble_word` 的 expected 即 `pieces.join('')`（见 §3.2）。

### 7.4 `SentenceClozeQuestion`（mod 8744）判分

`handleCheck`（L1950943）：`if (solved) return; if (selected == null) return;`
```js
isCorrect = (selectedText === blank.thai)     // _closure2_slot4 === _closure2_slot3.thai
onAttempt(isCorrect, thaiDisplayForm(selectedText), selectedText)
```
→ **选项文本 === 空位泰文原文** 的严格字符串比较。

### 7.5 `DialogueReplyQuestion`（mod 8741）判分

`handleCheck`（L1948129）：`r3 = r1.isCorrect` → 与 ChoiceQuestion 同源：**直接取服务端 `option.isCorrect`**。

### 7.6 `NumberInputQuestion`（mod 8743）判分

`handleSubmit`（L1950212）：`r0 = question.expected; r2 = (typed === expected)` → **严格相等**（字符串/数字，无容差逻辑）→ `onAttempt(bool, …)`。

### 7.7 `MatchingQuestionV3`（mod 8742）判分

`handleSelect(side, itemId)`（L1949034）：维护配对 Map（`_closure2_slot21`，`get(itemId)`）；已解/已锁定/已在集合中则早退；
配对完成后统一判定，正确性由 `deriveExpectedAnswer` 的 `case 965`（`chromeV3(locale).allMatchedCorrectly`）表达，即**所有配对都命中才算对**；属于 `SINGLE_ATTEMPT_TYPES`。

### 7.8 `SpeechRepeatQuestion`（mod 8745）+ 口语判分链

- `isSpeechTextMatch(spoken, expected)`（mod 8730，L1938914–L1938924）：
```js
checkWriteAnswer(normalizeForSpeech(a), normalizeForSpeech(b))   // _closure1_slot3 = mod 8731
```
→ **ASR 文本归一化后与 expected 泰文严格相等**（无相似度阈值在客户端；`scoreStroke` 那套相似度只用于手写）。
- `speechFeedbackText(strings, {passed, textMatched, scoreBasis, feedback})`（L1938927）：
  `passed` → 通过文案；`textMatched && scoreBasis !== 'accuracy'` → `speechTextRightScoreLow`；`scoreBasis === 'accuracy'` → `speechTextRightAccuracyLow`。
  说明**「文本对但发音分数低」也算对（只是提示）**，`scoreBasis` ∈ `{'accuracy', …}` 由打分侧传入（`onSpeechResult`）。
- 组件侧录音入口：`RecordingMai` / `PulseText`（mod 8745，L1951051+），hook `useRecorder`(mod 8223，L1747549) / `useHoldToRecord`(mod 8714，L1927789)。
- study learn 侧另有 `LearnShadowCard`（mod 8858，`learn-shadowing-record` L2036957、`learn-shadowing-recording-start` L2036218、`...-stop` L2036550），跟读独立于 `speech_repeat`。
- 权限：`requestPermission`（mod 8858 L2035955 附近）。

### 7.9 `ToneDecisionQuestion`（mod 8750）判分

`pick(...)`（L1955540）：4 步（`buildSteps` 构造：①调号 ②辅音类 ③死活音节 ④元音长短）→ 结果与 `expectedToneV3(...)`（mod 8733）比对；
题干目标为 `vocab.thai + ' → ' + toneLabels[question.decision.tone]`（§3.2）。属于 `SINGLE_ATTEMPT_TYPES`。

### 7.10 `WritingCheckQuestion`（mod 8751）手写判分

画布手势 `onPanResponderGrant/Move` → `finishStroke`（L1955959+ 内），笔画集交给：
`mod 8752`（`validateWritingStroke`、`isWritingCharacterComplete`、`sampleWritingCharacter`，L1957706–1957818）、
`mod 8753`（`sampleStrokes`、`strokeMatch`，L1957819–1958947）、
`mod 8754`（`resample`、`dtwDistance`、`angleProfileSimilarity`、`curvatureProfileSimilarity`、`coverage`、`scoreStroke`，L1958948–1959977）。
→ **笔迹重采样 + DTW + 角度/曲率剖面 + 覆盖率 打分**，是唯一「非离散答案比较」的本地判分。属于 `SINGLE_ATTEMPT_TYPES`。

### 7.11 `WordBoundaryQuestionV3`（mod 8746）判分

`toggleSlice`(L1953863) 记录用户在泰文字符簇之间的切分点 → `handleSubmit`(L1954424) 与 `question.boundary.correctSplit` 比对
（`checkWordBoundary` = `arraysMatchExact`）→ `handleRetry`(L1954539) 允许重试。

### 7.12 `MeaningToWritingQuestion`（mod 8755）判分

`handleSubmit`(L1960281)：输入框值 vs `question.expected` → `checkWriteAnswer`（NFC + 去零宽 + `\u0E4D\u0E32`→`ำ` + 空白折叠 + trim 后**严格相等**）；
输入法由 `ThaiTypingInput`（mod 8756，虚拟键盘 `ToolPill`/`pressSpace`/`onKey`/`onBackspace`）+ `KeyboardFitProbe`(L1959978) 提供。

---

## 8. snippets/ 索引（每题型 1 个关键函数原文）

| 文件 | 内容 | 源行 |
|---|---|---|
| `00_dispatch_registry.txt` | `COURSE_V3_QUESTION_REGISTRY[question.type]` 查表 + `contractViolation('mobile question.type 未注册题型组件')` | 1937228–1937287 |
| `00_registry_build.txt` | 注册表构建：18 个 type → 组件映射 + `SINGLE_ATTEMPT_TYPES` Set | 1938043–1938102 |
| `01_grading_pure.txt` | `arraysMatchExact` / `checkSelectionAnswer` / `checkWriteAnswer` / `checkSyllableOrder` / `checkWordBoundary` + `normalizeThaiText` | 1939027–1939156 |
| `02_deriveExpectedAnswer.txt` | `deriveExpectedAnswer` 前段（type 分支表） | 1938199–1938298 |
| `02b_deriveExpectedAnswer_tail.txt` | `deriveExpectedAnswer` 尾段（choice/matching/assemble 等 case 实现） | 1938395–1938554 |
| `choice_handleCheck.txt` | ChoiceQuestion 判分（6 个 choice type 共用） | 1947486–1947560 |
| `choice_handleSelect.txt` | ChoiceQuestion 选中回调（solved 守卫） | 1946796–1946825 |
| `assemble_handleSubmit.txt` | AssembleQuestion（assemble_word/音节拼装）提交判分 | 1946037–1946126 |
| `assemble_local_arraysEqual.txt` | AssembleQuestion 自带 `arraysEqual` | 1944790–1944824 |
| `wordboundary_handleSubmit.txt` | WordBoundaryQuestionV3 提交判分 | 1954424–1954513 |
| `meaning_to_writing_handleSubmit.txt` | MeaningToWritingQuestion 提交判分 | 1960281–1960370 |
| `speech_isSpeechTextMatch.txt` | 口语判分入口 `isSpeechTextMatch` + `speechFeedbackText` | 1938914–1938963 |
| `dialogue_handleCheck.txt` | DialogueReplyQuestion 判分（`option.isCorrect`） | 1948129–1948198 |
| `matching_handleSelect.txt` | MatchingQuestionV3 配对状态机 | 1949034–1949103 |
| `number_handleSubmit.txt` | NumberInputQuestion 与 `question.expected` 严格比 | 1950212–1950281 |
| `cloze_handleCheck.txt` | SentenceClozeQuestion 文本相等判分 | 1950943–1951012 |
| `tone_pick.txt` | ToneDecisionQuestion 4 步选择 | 1955540–1955609 |

工具脚本（可复核）：`modq.py`（修正后的 line→module 解析 / 模块名 / 依赖）、`extract.py`（按行号抽原文）、`_modq.json`（索引缓存）。

---

## 9. 一句话总结（给上层）

- **渲染**：study/session（mod 8854）把 `question` 整体塞进 `QuestionCardV3.card.question`，由 **mod 8729 的 `COURSE_V3_QUESTION_REGISTRY[question.type]`** 选组件，共 **18 个 snake_case type → 11 个组件**；未注册 type 走 `contractViolation`（不渲染、不上报）。
- **判分**：全部在客户端完成，四类判法 ——(a) 选项 `isCorrect` 布尔（choice/dialogue）；(b) 字符串归一化相等（write/cloze/speech）；(c) 数组顺序严格相等（assemble/word_boundary）；(d) 笔迹 DTW 打分（writing_check）。声调用 `expectedToneV3` 查表。
- **上报**：`onAttempt` → `QuestionCardV3` 一次性守卫 → `onAnswer(isCorrect)` → `handleAnswer(isCorrect)` → ① 复习/日常：`POST /api/study/session` 带 `{sessionId,wordId,questionType,isCorrect,isNewWord,responseTimeMs,mode,appearanceCount,isRetryRound}`；② learn：`{sessionId,globalWordId,isCorrect,timeSpent,isNewWord,senseKey?}`。**`learnKind`（认识/不认识）不上报**（只作为 prop 传到 QuestionCardV3 后未被使用）。
- **修正**：之前几轮把「6 个 study 题型」当作 `question.type` 值 / 把 `registerQuestionScreen` 当作题型注册表 —— 两者都不成立；前者只是 focus 路由参数与标题文案，后者是 **SessionFooter 底部按钮注册**。

---

## 10. 上报字段逐字段核对（含与新发现的差异）

mod 8854 内 `'/api/study/session'` 字面量只有 2 处（rg 全文件确认）：

| 行 | 上下文 | 线上 body |
|---|---|---|
| **2026416** | 非 learn 路径（`_closure2_slot10` 的回调体，Environment r4） | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, ...(senseKey?{senseKey}:{})}` |
| **2026704** | learn 生成器（`_fun73393` case 205–323，`SaveGenerator`/`ResumeGenerator` 异步） | `{sessionId, globalWordId, isCorrect, timeSpent, ...(senseKey?{senseKey}:{})}`；成功后 `_closure2_slot15({sessionId, wordId})` + `invalidateDailyWordCache()` |

**本地 payload（L2026330–L2026360）比线上 body 多 5 个字段**：
```js
r5['sessionId']       = sessionId
r5['wordId']          = questionMeta[qid].wordId
r5['questionType']    = question.type        // L2026348 ★
r5['isCorrect']       = isCorrect
r5['isNewWord']       = questionMeta[qid].isNewWord
r5['responseTimeMs']  = elapsed              // L2026352
r5['mode']            = mode ('learn'|'review'|'daily'|'focus')
r5['appearanceCount'] = questionMeta[qid].appearanceCount
r5['isRetryRound']    = retryRound > 0       // L2026359
→ _closure2_slot10(payload)
```
⚠️ 在 L2026416 的线上 body 里**只看到** `sessionId / globalWordId / isCorrect / timeSpent / isNewWord / senseKey?`：
`questionType / responseTimeMs / mode / appearanceCount / isRetryRound` **未出现在该 POST 的 body 对象**中（可能是被 `_closure2_slot10` 内部二次映射，或走了另一条埋点通道 `studyLogger`）。
→ **待抓包确认**（`POST /api/study/session` 实际 JSON）。R2_REVIEW §297 记录的 body 与本处一致，R2 的「review 带 questionType」说法应视为本地 payload 而非 wire body。

**learn vs 非 learn 分流确证**：
- `_closure2_slot23 = (mode === 'learn')`（L2023953–2023954：`r0='learn'; r55 = r28 === r0;`）。
- `handleAnswer` L2026188 case 0：`if (_closure2_slot23) → case 820 → _closure2_slot115(isCorrect, elapsed)`。
- `_closure2_slot115` 赋值点 L2027114，其函数体起始即 **`handleLearnAnswer` L2027082**：
  ```js
  if (learnState.kind === 'test') { learnResult.current = { correct: isCorrect, timeSpentMs: elapsed }; }   // L2027095–2027108
  ```
  → learn 模式把每次作答存进 `learnResult.current`，由 `handleLearnTestDone`(L2027752) / `handleLearnStudyDone`(L2030795) / `advanceLearn`(L2027200) 汇总后再走 L2026704 的 POST（**learn 是批量/逐题异步、review 是逐题即时**）。
- `learnKind`（认识/不认识）：`handleLearnKnown`(L2027625) + `markWordKnown`(L2027417) / `undoMarkWordKnown`(L2027522)；
  它作为 prop 传给 `QuestionCardV3`（L2030221-2030222）后在 `QuestionCardV3` L1936903 被读入 `r10` 便不再使用；
  **两处 POST body 均无 learnKind** → **客户端不上报「认识/不认识」**（如需服务端知晓，只能靠词表接口 `PUT /api/study/current-word-list` L1443141）。

### 8.1 追加摘录（口语 / 手写主组件）

| 文件 | 内容 | 源行 |
|---|---|---|
| `speech_repeat_component.txt` | `SpeechRepeatQuestion` 素材解析段（含 `speech_repeat 引用未命中素材池` contractViolation） | 1952000–1952089 |
| `writing_check_component.txt` | `WritingCheckQuestion` 组件入口（画布 / 笔画 / 手势接线） | 1956243–1956302 |
