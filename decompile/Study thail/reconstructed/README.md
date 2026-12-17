# reconstructed — 「学新词 / 复习」完整克隆（可运行原型 + RN 源码 + 规格 + 验收）

把 StudyThai.ai 1.0.16 的 **学新词（Learn）** 与 **复习（Review）** 两个功能按反编译证据重写出来的产物集合。
原始 TSX 源码无法恢复（Hermes 字节码只剩寄存器级伪 JS），但**逻辑 / 题型 / 按钮 / 布局 / 参数** 已还原为可运行代码。

## 怎么打开（推荐）

| 入口 | 说明 |
|---|---|
| `prototype/index.html` | 可运行 HTML 原型（零依赖、mock 数据），用 Minis 打开：`minis://workspace/StudyThai/reconstructed/prototype/index.html` |
| `prototype/StudyThai-clone.html` | **单文件成品**（全部 JS/CSS 内联，可单独分享/打开）：`minis://workspace/StudyThai/reconstructed/prototype/StudyThai-clone.html` |
| `prototype/README.md` | 原型说明（18 题型、按钮、mock 开关、P1 修复记录、已知限制） |
| `rn/` | React Native (Expo Router) TSX 重建源码（36 文件 / ~7.7 千行 TS），见 `rn/README.md` |
| `UI_SPEC.md` | 界面/按钮/参数/题型规格书（911 行：44 条按钮清单、18 题型、9 接口参数、51 项验收 checklist） |
| `CLONE_VERIFICATION.md` | 独立验收报告（C3：51 项 checklist、缺陷清单 P0/P1/P2、结论） |

## 覆盖范围

- **首页**：`背单词` 标题、复习块（到期数 + caption）、学新词块（今日已学 + 来自词书 + 额度耗尽提示）、当前词书下拉、浏览词书弹层。
- **学新词 Learn**：学卡（泰语/IPA/声调小卡/释义/例句/发音/认识/不认识/下一词/词表/洗脑/跟读/收藏/详情）→ 学 2–3 张 → 1–2 题测验 → 答对毕业上报 `POST /api/study/session` / 答错 relearn / 错满 3 次 removed → 完成页（learnedCount/pendingCount/再学一组/去复习/回首页）。
- **复习 Review**：到期数 → 设置（reviewWriting / reviewMode 普通·drill / reviewSize 10·15·20 / learnOrder）→ 答题（本地判分 → 逐题上报，四道闸门）→ 结算（session-round-complete 重练错题/结束学习；session-complete 继续练习/返回首页）；普通模式本地重练轮（retryRound<3 不上报）；drill 分片续拉（meta.hasDueReview，carry 队列重试上限 3）。
- **18 种题型**：thai_to_meaning、meaning_to_thai、audio_to_thai、audio_to_tone、concept_choice、sentence_to_meaning、dialogue_reply、matching、assemble_thai、assemble_audio、assemble_word、word_boundary、writing_check、meaning_to_writing、speech_repeat、audio_to_number、tone_decision、sentence_cloze（`SINGLE_ATTEMPT_TYPES` 4 类生效）。
- **空态 / 阻断 / 加载失败 / 额度耗尽 / 退出确认 / 挂起（已掌握）+ Undo / 蒙层 / 日志面板（每次 GET/POST 的 query/body 可见）**。
- **参数**：`mode`、`wordListId`、`questionType`、`locale`、`currentWordListId`、`reviewWriting=0`、`reviewSize`、`reviewMode`、`learnOrder`；响应字段 `session/questions/questionMeta/wordEntries/vocabulary/audioIndex/meta`。

## 自测

```bash
cd prototype && node test.js            # 89 通过 / 0 失败
cd rn && node tools/check_consistency.mjs   # 0 错误（18/18 题型、152 testID、文案 key）
```

## 已知限制（真实还原不了 / 未做）

- `writing_check` 手写判分：原型/RN 为占位（真实 App 用笔画 DTW + 角度/曲率/覆盖率打分）。
- `speech_repeat` 语音：无真实录音/ASR（用文本判分模拟）。
- TTS 发音：原型用占位/浏览器 speech；无真实音频。
- 请求签名（`X-App-*` 11 段 canonical + HMAC-SHA256）：未接入，当前 `USE_MOCK=true` 本地 mock。
- `learn.pending` 落盘重试、AI 解析（AiExplainCard）、跟读 sheet：未实现或占位。

## 来源证据（本仓库 `decompile/Study thail/`）
- `FINAL_REPORT.md` §4 §5 §6（逻辑、数据模型、API）
- `rounds/R6_types/QUESTION_TYPES.md`（18 题型、判分）
- `rounds/R4_logic/*`（LEARN_REVIEW_LOGIC / PSEUDOCODE_LEARN / PSEUDOCODE_REVIEW / API_SEQUENCE）
- `rounds/R7_refimpl/*`（可运行参考实现，node 90/90）
- `UI_SPEC.md` `CLONE_VERIFICATION.md`（本目录）
