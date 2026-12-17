# reconstructed — 「学新词 / 复习」功能重建（代码 + 规格）

这是把 StudyThai.ai 1.0.16 的 **学新词（Learn）** 与 **复习（Review）** 两个功能按反编译证据重写出来的产物集合。
原始 TSX 源码无法恢复（Hermes 字节码只剩寄存器级伪 JS），但**逻辑 / 题型 / 按钮 / 布局 / 参数** 已全部从证据链还原，可以照着写成可运行代码。

## 三个产物

| 目录/文件 | 是什么 | 怎么看 |
|---|---|---|
| `prototype/index.html` | **可运行的 HTML 交互原型**（零依赖、mock 数据）：学新词 / 复习 全流程、10 种题型界面、参数设置、请求日志面板 | 用 Minis 打开：`minis://workspace/StudyThai/reconstructed/prototype/index.html` |
| `rn/` | **React Native (Expo Router) TSX 重建源码**：app/study/index.tsx、session.tsx、18 题型注册表与组件、learnFlow/reviewQueue/grading（TS 版） | 见 `rn/README.md` |
| `UI_SPEC.md` | **界面/按钮/参数/题型规格书**（911 行）：44 条按钮清单（含 testID/文案/条件/行号）、18 种题型实现清单、9 个接口参数表、51 项验收 checklist | 直接读 |

## 原型里的覆盖范围

- **首页**：当前词书下拉（PUT /api/study/current-word-list）、今日新词、到期待复习、学新词卡、复习卡。
- **学新词**：WordCard（泰语/音标/释义/发音/认识/不认识）→ 学 2–3 张 → 1–2 题测验 → 答对毕业 / 答错 relearn / 错满 3 次 removed → 学习完成页（learnedCount/pendingCount 等）。每次 `POST /api/study/session` 走上报（日志面板可见请求体）。
- **复习**：到期数 → 设置（复习包含书写题 / 复习模式 普通·刷题 / 每组 10·15·20）→ 答题（本地判分 → 逐题上报，四道闸门）→ 结算页（正确/错误/正确率/XP；重练错题 / 结束学习）→ 普通模式本地重练轮（retryRound<3 不上报）/ 刷题模式 drill 分片续拉（hasDueReview）。
- **题型**：thai_to_meaning、meaning_to_thai、audio_to_thai、meaning_to_writing、assemble_word、sentence_cloze、tone_decision、matching、word_boundary、speech_repeat。
- **参数**：`mode`、`wordListId`、`questionType`、`locale`、`currentWordListId`、`reviewWriting=0`、`reviewSize`、`reviewMode`、`learnOrder`；响应字段 `session/questions/questionMeta/wordEntries/vocabulary/audioIndex/meta`。

## 自测

```bash
cd prototype && node test.js     # 55 通过 / 0 失败（逻辑层：Learn 状态机 / Review 重练轮 / drill / 判分）
```

## 来源证据（均在本仓库 `decompile/Study thail/`）
- `FINAL_REPORT.md` §4 §5 §6（逻辑、数据模型、API）
- `rounds/R6_types/QUESTION_TYPES.md`（18 题型、判分）
- `rounds/R4_logic/*`（LEARN_REVIEW_LOGIC / PSEUDOCODE_LEARN / PSEUDOCODE_REVIEW / API_SEQUENCE）
- `rounds/R7_refimpl/*`（可运行参考实现，node 90/90）
- `UI_SPEC.md`（本目录）
