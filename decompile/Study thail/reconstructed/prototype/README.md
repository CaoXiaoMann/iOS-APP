# StudyThai.ai · 客户端原型（reconstructed/prototype）

一个**零依赖、纯前端**的 HTML 原型，把 StudyThai.ai 的「学新词 / 复习」客户端逻辑（状态机、题型渲染、
判分、上报闸门、空态/阻断态、结算页）按逆向出的规格（`../UI_SPEC.md` + `../CLONE_VERIFICATION.md`）
完整复刻出来，用**本地 mock 服务端**代替真实 API，方便在没有 RN 工具链的情况下验证交互与接口契约。

- 界面语言：中文（泰语词条/音标为教学内容）
- 运行时依赖：**无**（没有 npm 包、没有构建步骤、没有网络请求）
- 所有 `GET/POST /api/study/*` 都由 `mock-api.js` 在内存里应答，并在右下角「日志」面板里逐条显示
  真实会发出去的 **query 串**与 **POST body**。

---

## 1. 怎么打开

两种方式，功能完全一样（代码同源）：

| 文件 | 用途 | 说明 |
|---|---|---|
| `index.html` | 开发/调试入口 | 引同目录 `core.js`、`mock-api.js`、`questions.js`、`app.js`、`styles.css`；改完源码刷新即可 |
| `StudyThai-clone.html` | **单文件分发版** | 由 `python3 build_single.py` 把 4 个 js + 1 个 css 内联进一个 HTML（约 258 KB），可直接发给别人 |

打开方式（任选）：

- 在 Minis 里直接点：[index.html](minis://workspace/StudyThai/reconstructed/prototype/index.html) ·
  [StudyThai-clone.html](minis://workspace/StudyThai/reconstructed/prototype/StudyThai-clone.html)
- 或 `browser_use navigate minis://workspace/StudyThai/reconstructed/prototype/index.html`
- 或把文件拷到任意静态服务器 / 浏览器（`file://` 也能跑，没有 module、没有 fetch）

> 改了 `app.js` / `questions.js` / `mock-api.js` / `core.js` / `styles.css` 后，**必须**重跑
> `python3 build_single.py` 才会更新单文件版。

---

## 2. 目录与文件

| 文件 | 大小 | 作用 |
|---|---|---|
| `index.html` | 0.8 KB | 入口页（5 个 `<link>/<script>` 引用） |
| `app.js` | ~113 KB | 屏状态机（home / learn / learn-complete / review-setup / review / review-empty / review-result）、事件分发、日志面板、mock 开关 UI、设置面板 |
| `core.js` | ~21 KB | 纯逻辑：判分归一化（`normalizeThaiText` / `checkSelectionAnswer` / `checkWriteAnswer` / `checkSyllableOrder` / `checkWordBoundary` / `expectedToneV3` / `checkNumberAnswer`）、Learn 状态机（`createLearnFlow` / `advance` 六步决策 / `completeLearnStudy` / `completeLearnTest` / `markLearnStudyKnown` / `unmarkLearnStudyKnown`）、Review 决策（`reviewRoundDecision` / `localRetryState` / `endStudy` / `shouldSyncProgress` 四道闸门）、drill 队列（`createDrillQueue` / `drillNextChunk` / `drillAnswerWrong` / `isDrillRetry` / `countsTowardScore`）、`retryNonceNow` |
| `questions.js` | ~36 KB | 18 种题型注册表：`initAnswer / canSubmit / submitLabel / grade / render / bind`（含 canvas 手写、录音占位、chip 拼装、左右配对）+ `isRegistered` |
| `mock-api.js` | ~40 KB | mock 服务端：词书/到期数/每日用量/learn 与 review 会话构建（18 型轮转、drill 分片游标）、`buildSessionQuery`（query 拼装，顺序与规格一致）、`POST /api/study/session`、`PUT /api/study/current-word-list`、`PUT /api/study/suspended-words/{id}`、可切换的 mock 开关 |
| `styles.css` | ~46 KB | 全部样式（绿色系 hero 卡、底部 dock、反馈抽屉、结算页、日志面板、弹层） |
| `test.js` | ~50 KB | Node 冒烟测试（**不依赖 DOM**）：`node test.js` |
| `build_single.py` | 3 KB | 把 5 个文件内联成 `StudyThai-clone.html` |
| `README.md` | 本文件 | — |
| `screenshots/` | — | `01_learn_card.jpg`（学卡）、`03_feedback_correct.jpg`（答对反馈）；上一轮 Clone C3 的完整 11 张在 `../verify_shots/c3_*.jpg` |

---

## 3. 功能清单

### 3.1 落地页（`StudyLandingScreen`，§2.1）

- 顶栏 `study-landing-header` + 标题「背单词」+ 右上 ⚙（`study-landing-settings`，打开学习设置面板）
- 复习块 `study-review-block`：到期数（`due-count` 的 `count` 字段）+ caption 三分支
  （未知「正在读取到期数…」/ 有到期「12 个词到期待复习」/ 0「今天没有要复习的」）+ CTA
  `study-landing-review`「开始复习」→ 直接进复习会话
- 学新词块 `study-learn-block`：今日已学数 + `study-landing-from-wordlist`「来自「当前词书」」+
  `study-landing-quota-notice`（额度耗尽时）+ CTA `study-landing-learn`「开始学习」（额度耗尽时置灰不可点）
- 当前词书下拉（`PUT /api/study/current-word-list`）+ `study-landing-browse`「浏览词书」→ 词书弹层（mock 版 `/word-lists/public`）
- 「复习设置（原型面板）」入口 → 复习设置屏（可看 `GET /api/study/session/v3?...` 的 query 预览）

### 3.2 学新词（Learn）

- 学卡 `study-learn-detail`：`learn-main-card`、`learn-word-thai`、`learn-word-ipa`、声调小卡（调类/活死/长短/调号）、
  `learn-audio-bar`（`learn-play-word` 发音 / `learn-play-word-slow` 慢速，用 Web Speech `th-TH`；不支持时降级为静默）、
  `learn-senses`（未揭开显示「点击查看释义」骨架）、`learn-examples`、`learn-favorite` 收藏
- 底栏 `learn-bottom-bar`：`learn-session-words`（本轮词表 sheet）、`learn-brainwash`（洗脑 ↔ 停止）、
  `learn-shadowing-sheet`（跟读 sheet）、主按钮 `feedback-continue-button`「下一词」；
  另加「不认识（进测验）」`learn-no-known` / 「认识（本组不考）」`learn-known`
- 状态机（`core.js`，与规格一致）：`LEARN_STUDY_BEFORE_TEST={2,3}`、`LEARN_TEST_BLOCK={1,2}`、`LEARN_MAX_WRONG=3`；
  「认识」= `markLearnStudyKnown`（removed，不进测验、不推进 `studiedSinceTest`）+ **可撤销**
  （toast「撤销」与学卡下方常驻 `learn-undo-known-bar` 两处入口）
- 测验：答对**才**上报；同一 `cardKey` 只报一次；`isCorrect = (wrongCount ?? 0) === 0`；
  答错 → `wrongCount+1` → `relearn`，错满 3 次 → `removed`
- 毕业 POST body（**已按 P1-1 修**）：`{sessionId, globalWordId, isCorrect, timeSpent}`（+ 可选 `senseKey`），
  **不再带 `isNewWord`**
- 完成页 `study-learn-complete`：`study-learn-complete-result`「本组完成！」、`study-learn-complete-stats`（正确率% / N/M 题 / +XP）、
  `study-learn-pending` + `study-learn-retry-pending`（有没存成功的上报时才出现）、
  `study-learn-more` / `study-learn-go-review` / `study-learn-back-home`
- 空态 `study-learn-empty`（`-state` / `-message`）：`no_subscription`→浏览词书、`scope_uwe_only`→去设置、
  `books_exhausted`→切换词书、`quota_reached`→无 CTA
- 阻断态 `study-learn-blocked`（`-state`）：`subscription_required` / `no_permission` + 切换词书 / 返回首页
- 失败态 `study-learn-load-failed`（`-state`）+ `page-error-retry`
- 手动开始卡 `study-entry` + `study-start-button`（日志面板 mock 开关「加载完先显示开始卡」）
- 顶栏：`progress-section-bar`（进度条）+「学新词 第 N/M 项」+ `learn-mark-known`（挂起/标为已掌握，带确认弹窗与撤销）
  + `study-settings-button`

### 3.3 复习（Review）

- 设置屏：`reviewWriting` 开关、`reviewMode`（normal 普通 / drill 刷题）、`reviewSize`（10/15/20）、词书下拉、
  **query 预览**「下一次请求会是这样」
- 会话内设置面板 `study-settings-popover`：上述三项 + **`learnOrder`（sequential / shuffle）**（P1-6 新增，
  `study-settings-learn-order`），改过显示「已保存 · 下一组生效」
- 答题：`course-v3-question-<type>` 题卡、`course-v3-feedback` 反馈抽屉（基本 / 义项 / AI 解析 三个 tab）、
  `study-skip-link`「这题先跳过」（**只在非 learn 答题态出现**，P1-7）、`course-v3-check-inactive`（未选完＝禁用）、
  SINGLE_ATTEMPT 四型提示 `question-single-attempt`、`course-v3-boundary-retry`（仅 `word_boundary` 可再试一次）、
  `feedback-quick-drill`（review 答对后快速进刷题模式，已答统计会带到新 session）
- 上报四道闸门（`shouldSyncProgress`）：`local-retry-round` / `isDrillRetry` / `missing-meta` / `no-session` 之类条件
  命中就只在日志里记「四道闸门拦下上报」；review 的 POST body 带 `isNewWord:false`
- drill：`createDrillQueue` + 续片（`hasDueReview` 驱动）、carry、每题重试上限 3、重试题不计分不上报
- 组末（normal）：全对→结算；`retryRound===0`→「第一轮完成！有 N 道题答错了」→ 本地重练；
  `<3` 轮→自动本地重练轮；`>=3`→结算
- 结算页：
  - 普通 / drill → `session-complete`，主体 `course-complete`，成绩区 `course-complete-score`；
    主按钮 `course-complete-retry-primary-button` = **「继续练习」**（`complete.tryAgain`，带新 `retryNonce` 重拉 session）；
    次按钮 `course-complete-continue-button` = **「返回首页」**（`session.backToHome`）(P1-4)
  - 重练轮 → `session-round-complete`；主按钮 = **「重练错题」**（`roundComplete.retryWrong`，本地把本轮错题重排，不发 GET、不上报）；
    次按钮 = **「结束学习」**（`roundComplete.endStudy`）(P1-4)
- 空态：`study-review-empty` + `study-review-empty-state` / `-message`、`study-review-go-learn`、
  `study-review-empty-current-list`（`current_list_no_learned`）、`study-review-empty-switch-wordbook`、
  `study-review-empty-change-question-type`（`question_type_unavailable`）、`session-empty-back`

### 3.4 题型（18 种，全部可出题 + 可判分）

`thai_to_meaning` `meaning_to_thai` `audio_to_thai` `audio_to_tone` `concept_choice` `sentence_to_meaning`
`dialogue_reply` `meaning_to_writing` `assemble_word` `assemble_thai` `assemble_audio` `sentence_cloze`
`tone_decision` `matching` `word_boundary` `speech_repeat` `writing_check` `audio_to_number`

- 判分：choice 用服务端 `option.isCorrect`；write/cloze/speech 归一化后严格相等；assemble/word_boundary 数组顺序相等；
  tone 用 `expectedToneV3`；`writing_check` 为**占位**判分（见 §6 已知限制）
- `SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}`
- **未注册题型**：`Q.isRegistered(type)===false` → 规格要求 contractViolation。原型在 `applyLoaded` 阶段
  直接把它们从队列剔除（日志记 `contractViolation：未注册题型 … → 不渲染、不上报`），
  `Q.render()` 也返回空串（**不再渲染「未注册题型」占位**），因此既不画占位也不会上报 (P1-8)

### 3.5 mock 开关 & 日志面板（右下角「日志」）

| 开关 | 效果 |
|---|---|
| 模拟 due=0 | 首页到期 0、复习空队列（`no_due` 空态） |
| 模拟 403 DAILY_NEW_WORD_LIMIT_REACHED | 毕业 POST 返回 403 → 本组立即结束 + 完成页标注额度用完 |
| drill 闸门③改用作答前快照 | 对比「作答前 retries / 作答后 retries」两种闸门时机 |
| 模拟 GET session/v3 失败（500） | → `study-learn-load-failed` / `study-drill-load-error-state` + 重试 |
| Learn 也用全部 18 题型轮转 | learn 测验覆盖 18 型（默认只用 learn 常用几型） |
| 加载完先显示开始卡 | → `study-entry` + `study-start-button` |
| 模拟 AI 解析失败 | 反馈「AI 解析」tab → error + 重试 |
| 模拟毕业上报失败（POST 500） | → 完成页 `study-learn-pending` + `study-learn-retry-pending` |
| Learn 空态/阻断态 下拉 | `books_exhausted` / `no_subscription` / `scope_uwe_only` / `subscription_required` / `no_permission` |
| 复习空态（reviewEmptyReason）下拉 | `no_due` / `current_list_no_learned` / `question_type_unavailable` |

日志条目显示：method、路径 + **query 串**、状态码、耗时、**POST body**、响应摘要、可展开的完整响应 JSON。
`retryNonce` 不进 query，只在日志里以 `remount key：retryNonce=…（路由参数，不进 query）` 备注 (P1-2)。

---

## 4. 与验收报告（Clone C3）的对应状态

`../CLONE_VERIFICATION.md` §7 的 P1 清单，本文件所在版本的处理结果：

| # | 缺陷 | 状态 |
|---|---|---|
| P1-1 | Learn 毕业 POST body 多带 `isNewWord:true` | ✅ 已修（body 只剩 `sessionId/globalWordId/isCorrect/timeSpent(+senseKey)`；实测见 §5） |
| P1-2 | `retryNonce` 被拼进 `GET session/v3` query | ✅ 已修（`buildSessionQuery` 不再输出它；mock 内部仍用作会话实例标识，日志备注 remount key） |
| P1-3 | testID 与 §7/§9 不一致 | ✅ 已修：`study-learn-complete`(+`-result`/`-stats`)、`progress-section-bar`、`course-v3-feedback`、`study-learn-load-failed`、`course-complete`、`course-complete-score`、`course-v3-question-<type>`、`study-learn-empty-state`/`-message`、`study-learn-blocked-state`、`study-review-empty-current-list`、`learn-main-card`、`study-learn-detail`、`learn-word-ipa`、`learn-senses`、`learn-examples`、`learn-audio-bar`、`learn-revisit-banner`、`study-landing-*` 等 |
| P1-4 | 结算页按钮标签分支缺失 | ✅ 已修（`session-complete`→继续练习/返回首页；`session-round-complete`→重练错题/结束学习） |
| P1-5 | 首页未按 §2 落地 | ✅ 已修（`study-landing-header`+「背单词」、复习块/学新词块、`fromWordList`、`quotaNotice`、浏览词书入口、额度耗尽置灰） |
| P1-6 | 设置面板缺 `learnOrder` | ✅ 已修（分段控件 + 进 learn query + 日志） |
| P1-7 | learn 也显示「这题先跳过」 | ✅ 已修（学卡底栏与 learn 测验步都不再渲染 `study-skip-link`，review 仍保留） |
| P1-8 | 未注册题型渲染占位 | ✅ 已修（不渲染 + 不上报，见 §3.4） |
| P1-9 | `writing_check` 判分为占位（DTW） | ⚠️ 未修（能力级缺口，见 §6） |
| P1-10 | 无请求签名 / `X-App-*` 头 | ⚠️ 未做（本地 mock，不联真实服务端，见 §6） |

P2 小修（§7 P2）：裸 i18n key / 诊断串已全部换成人话（`roundComplete.wrongCount`、`study:exitModal`、
`suspend.markKnown`、`learnEmptyReason = …`、`review.emptyTitle`、`xpEarned = …`、结算页「模式：普通（normal）…」诊断行）；
「退出并结算」在 learn 改为 `trackAbandoned` → 回首页（不再伪造完成页），review 仍进结算页；
「快速刷题」重拉 session 时把已答统计带过去（不再出现 `0/0 题`）；
`study-learn-pending` / `-retry-pending` 可用 mock 开关「模拟毕业上报失败」现场触发；
「认识」补了常驻撤销条；首页加了 ⚙ 设置入口。

---

## 5. 测试与实测

### 5.1 自动化

```
cd reconstructed/prototype && node test.js
→ 89 通过 / 0 失败 ✅
```

83 → 89 的新增 6 条是 Clone A4 的回归断言：`retryNonce 不进 query`、`learnOrder 选项与 query`、
`isRegistered`（18 型全注册 / 未知不注册 / `render` 返回空串）、mock 复习空态三个 reason 可切换、
`mockGradFail` 毕业上报 500、以及「`app.js` 的 learn 毕业 body 不含 `isNewWord:true`」的静态断言。
另外顺手修掉一处**原本会偶发失败**的 flaky 测试（`assemble_word` 的错误作答构造在某些词上会等于正确答案），
现在连续 8 次运行都是 89/0。

### 5.2 浏览器冒烟（browser_use，本轮实测）

| 检查 | 结果 |
|---|---|
| `index.html` 首页 | `study-landing-header` / `study-landing-learn` / `study-landing-review` / `study-landing-browse` / `study-review-block` / `study-learn-block` / `study-landing-from-wordlist` 全部存在；标题「背单词」；到期 12 / 今日已学 3 |
| 点「开始学习」 | 进学卡 กิน；`study-learn-detail` / `learn-main-card` / `learn-word-ipa` / `learn-senses` / `learn-examples` / `learn-audio-bar` / `progress-section-bar` 全 true |
| learn 学卡 & learn 测验步 | `study-skip-link` **不存在**（P1-7 ✔） |
| 答对一题（meaning_to_writing）→ 继续 | 日志 POST body = `{"sessionId":…,"globalWordId":"gw_003","isCorrect":true,"timeSpent":22710,"senseKey":"sense_water"}` —— **无 `isNewWord`**（P1-1 ✔） |
| learn 的 GET query | `wordListId=wl_travel&mode=learn&locale=zh&learnOrder=sequential` |
| 首页点「开始复习」 | GET query = `wordListId=wl_travel&mode=review&locale=zh&reviewSize=10&reviewMode=normal` —— **无 `retryNonce`**（P1-2 ✔）；题卡 `course-v3-question-thai_to_meaning`；`study-skip-link` 存在（review 应有） |
| 设置面板 | `study-settings-popover` 出现，含 `study-settings-learn-order`；点「随机打乱」→ `S.settings.learnOrder === 'shuffle'`（P1-6 ✔） |
| `StudyThai-clone.html`（单文件，重建后） | 首页 → 学卡 → 「下一词」→ 设置面板 全部正常，与 `index.html` 行为一致 |
| 复习空态（mock `mockReviewEmptyReason=current_list_no_learned`） | 进 `review-empty`：`study-review-empty-current-list` + `study-review-empty-state` + `study-review-empty-message`（「复习只安排学过的词…」）+ `study-review-go-learn` + `study-review-empty-switch-wordbook` 全在 |
| 完成页（注入已完成 state：本组 2 项、2 项待重试） | `study-learn-complete` / `-result`「本组完成！」/ `-stats` / `study-learn-pending`「2 项没储存成功」/ `study-learn-retry-pending` 全在 |
| 结算页两个分支（注入 state 渲染） | 普通：`session-complete` + `course-complete` + `course-complete-score`，主按钮「继续练习」/ 次按钮「返回首页」；重练轮：`session-round-complete`，主按钮「↻ 重练错题」/ 次按钮「结束学习」；hint 只说人话（「普通模式 · 答了 4 题、答错 1 题」），无开发诊断串 |

> 截图：`screenshots/` 里的 `01_learn_card.jpg`、`03_feedback_correct.jpg` 是前几轮留下并仍然吻合当前界面
> （学卡布局、答对反馈抽屉）。本轮 browser_use 的截图只回传为会话内图片、没有落到 shell 文件系统
> （`/var/minis/browser/screenshot_*.jpg` 取不到），所以没有新增 jpg；本轮证据以上表的 DOM/testID + 日志原文为准，
> 另可看 `../verify_shots/c3_*.jpg`（Clone C3 的 11 张，界面结构与当前一致）。

---

## 6. 已知限制（与原 App 的差异）

1. **`writing_check` 判分是占位**：真实 App 用 DTW + 角度/曲率剖面 + 覆盖率给手写字母打分；
   原型只要「有笔画且采样点够」就算完成（`Core.scoreWritingStrokes`）。
2. **无请求签名 / `X-App-*` 头**：本地 mock 不校验 11 段 canonical 签名。若让原型直接打真实服务端，
   会先被鉴权挡住 —— 需要补签名层。
3. **没有 router / uiStore / 持久化**：没有 `resolveStudySessionKind`、没有 uiStore hydrate 时序、
   没有 AsyncStorage（刷新即丢，首页有文字提示）。`retryNonce` 由 `Core.retryNonceNow()` 生成，
   当「remount key」用，不落盘。
4. **402 requiresPro / 429 分支未实现**：只有 500 → 加载失败态、403 DAILY_NEW_WORD_LIMIT_REACHED → 额度用完。
   `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 只有 toast/日志处理，没有专门 mock 入口。
5. **非 Pro 时 `reviewMode=drill` 置灰未实现**（mock 的 `isPro` 恒为 true）。
6. **`learn.pending` 落盘重试**：真实 App 会把没上报成功的毕业 payload 存起来下次重发；
   原型只在内存里保留 `failedPayloads`，完成页可点「重试储存」。
7. **视觉未做像素级比对**：配色/间距/字号按原 App 截图（`../verify_shots/`、M3 绿色系）手工还原，
   没有做过 diff 验收。
8. **`learn-words`/`detail`/`shadow` 三个 sheet 是简化版**：词表/义项/跟读的内容结构齐，
   但不含真实录音、真实音频文件（发音用系统 TTS）。
9. **RN 端未编译**：`../rn/` 只是静态骨架（`node tools/check_consistency.mjs` 0 错误），
   本原型是它的行为参照，不是从 RN 端运行出来的。

---

## 7. 相关文件

| 路径 | 内容 |
|---|---|
| `../UI_SPEC.md` | 87 KB 逆向规格（§1 架构 / §2 落地页 / §3 会话生命周期 / §4 题型 / §5 接口契约 / §7 按钮表 / §9 验收 checklist） |
| `../CLONE_VERIFICATION.md` | Clone C3 独立验收报告（§4 checklist 51 项、§7 缺陷清单、附录 A 截图清单） |
| `../verify_shots/` | Clone C3 的 `c3_*.jpg` 截图（首页/学卡/测验/反馈/完成/复习/结算等 11 张） |
| `../rn/` | RN 端骨架（不参与原型运行，仅做一致性对照） |
| `../README.md` | 整个 reconstructed 目录的说明（**注意**：里面「10 种题型」「node test.js 55 通过」是早期数字，实际为 18 型 / 89 通过；该文件不在本任务允许改动的范围内，故在此标注） |
