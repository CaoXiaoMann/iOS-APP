# StudyThai.ai Clone — 独立验收报告 (Clone C3)

**状态：已完成（重新启用版；全部结论为本轮实测）**

验收人：Clone C3（独立验收轮，前两轮超时只留截图）
日期：2026-12-17（21:14–22:10）
范围：`reconstructed/prototype/`（index.html + core.js + mock-api.js + questions.js + app.js + test.js + StudyThai-clone.html）与 `reconstructed/rn/`
对照基准：`reconstructed/UI_SPEC.md`（§9 的 51 项 checklist、§7 的 44 条按钮、§4.1 的 18 题型、§5 的接口契约）、`decomp/R6_types/QUESTION_TYPES.md`、`decomp/R5_report/FINAL_REPORT.md`

> 只读验收：未改动 `prototype/` 与 `rn/` 任何源码。测不到的写 ⚠️，不编造。
> 本轮新产出：本文件 + `reconstructed/verify_shots/c3_*.jpg`（11 张）+ `decomp/shared/CLONE_VERIFICATION.md`。

---

## 1. 验收方法与环境

| 项 | 值 |
|---|---|
| 环境 | iSH Alpine (aarch64) + Minis 内置浏览器（Viewport 390×844，与 iPhone 一致） |
| node | 已装（`node test.js` / `node tools/check_consistency.mjs` 均正常执行，EXIT=0） |
| 原型入口 | `minis://workspace/StudyThai/reconstructed/prototype/index.html`（零构建、零网络、纯 mock） |
| 交互手段 | `browser_use`（navigate / execute_js 点击与读 DOM / screenshot）+ `minis-browser-use` CLI 截图 |
| 截图 | `reconstructed/verify_shots/c3_01..c3_11`（11 张，MD5 互不相同，见附录 A） |
| 本轮未做 | ① 未连真实服务端（签名 / 真实 402 / 真实 403 三码 / 真实 ASR 无法验证）；② 未编译运行 `rn/`（无 expo/RN 工具链，只做静态扫描 + 读 README）；③ 未逐字核对 decomp 行号 |

---

## 2. 自动化测试结果

### 2.1 `cd reconstructed/prototype && node test.js` → **83 通过 / 0 失败 ✅**（EXIT=0）

| 分组 | 覆盖内容 | 结果 |
|---|---|---|
| 18 题型逐型 | 每型「正确答案判对 / 错答判错 / 渲染含 qcard」 | 18/18 ✓ |
| 题库自洽 | tone_decision 四步字段 === `expectedToneV3`；matching 4 对左右数组完整；word_boundary clusters 拼接 === text === correctSplit；meaning_to_writing 归一化容忍零宽字符；audio_to_thai 选项全泰文 + autoPlay | ✓ |
| 端到端（纯逻辑） | learn 6 词全对 → 6 次毕业上报；错一次再答对 → 上报 `isCorrect=false`；review 10 题错 2 → prompt → 本地重练轮（不上报）；全对 → complete；重练 3 轮 → complete；drill 片1(10)→片2(2)→无新片，错题 carry 穿插；drill 重试上限 3 | ✓ |
| 18 型覆盖 | `MockApi.ALL_18_TYPES` === `QUESTION_TYPES.md` 注册表（18 个 snake_case）；`buildQuestion` 18/18 可出题+可渲染+可 initAnswer；review 两组题型列表不同；`mockLearnAllTypes` 下 learn 也能拿新题型 | 18/18 ✓ |
| 判分规则 | `checkNumberAnswer` 严格相等；`scoreWritingStrokes` 占位判分；`SINGLE_ATTEMPT_TYPES`=4；audio_to_tone 恰 1 正确；concept_choice 带 note；sentence_to_meaning 泰文句+4 中文；dialogue_reply 刺激句+应答；assemble_thai/audio 顺序颠倒判错；writing_check 空笔画判错；word_boundary 可重试 vs matching 一次性 | ✓ |
| mock 服务端 | 4 种空态/阻断 reason → 0 题 + `meta.learnEmptyReason`；`mockLoadError` → GET 500；`PUT /api/study/suspended-words/{id}`；review 空态 `question_type_unavailable`；18 型反馈 detail/correctText 非空 | ✓ |

### 2.2 `cd reconstructed/rn && node tools/check_consistency.mjs` → **0 错误**（EXIT=0）

```
扫描 35 个文件（/var/minis/workspace/StudyThai/reconstructed/rn）
题型：18/18 在注册表 ✓
文案 key：用到 92 个，已定义 122 个
testID：152 个
✅ 无错误（import 解析 / 题型 / SINGLE_ATTEMPT / 文案 key）
```

RN 侧按其 README 自述：按钮 44 条中 **36 完全对齐 / 6 部分对齐 / 2 未实现**；题型 18/18；渲染分支 11/11；`tsc` 仅剩 4 条 shim 假错误。**本轮未编译验证**（无工具链）→ 记为 ⚠️ 自述值，非实测。

---

## 3. 浏览器实测（browser_use，每步 1 行结果）

| # | 步骤 | 实测结果 | 截图 |
|---|---|---|---|
| 1 | 打开 `index.html` | ✅ 正常渲染首页；自动发 `GET /api/study/due-count?currentWordListId=wl_travel → {"count":12}`、`GET /api/study/daily-usage → {used:3,limit:30,remaining:27,canStudy:true,isPro:true,learnedToday:3}`、`GET /api/study/word-lists` | c3_01 |
| 2 | 首页（当前词书下拉 / 今日新词 3/30 / 到期 12 / 学新词·复习两卡 / CTA） | ✅ 元素齐全；**但整页无任何 `data-testid`**（走查 DOM：`[data-testid]` 为 0 个），仅 `data-action="go-learn"/"go-review-setup"`；标题是「StudyThai.ai HTML 原型」而非 `landing.title='背单词'` | c3_01 |
| 3 | 学新词 · 学卡 | ✅ `GET /api/study/session/v3?wordListId=wl_travel&mode=learn&locale=zh&learnOrder=sequential`（query 顺序与取值完全符合 §5.1）；学卡呈现 Thai/IPA/声调四步/发音/慢速/收藏/释义/详情/词表/洗脑/跟读/下一词/认识/不认识；testID 有 learn-word-thai、learn-play-word(-slow)、learn-favorite、learn-detail-sheet、learn-session-words、learn-brainwash、learn-shadowing-sheet、learn-mark-known、study-settings-button、study-skip-link | c3_02 |
| 4 | 学新词 · 测验（3 张卡后弹出，学 2–3 张弹 1–2 题） | ✅ 出现 `thai_to_meaning`（看泰文选中文）→ 选错 → 反馈抽屉 `feedback-incorrect`「你的答案/正确答案/判分说明」→ 继续 → 换 `meaning_to_thai`（看中文选泰文）答对 → `feedback-correct`「选项命中服务端 isCorrect」 | c3_03 / c3_04 |
| 5 | 学新词 · 其它题型 | ✅ `assemble_word`（音节拼装 ขอบ+คุณ=ขอบคุณ，判分文案 `arraysEqual(chip 文本数组, question.pieces)`）、`meaning_to_writing`（打错 ก → 正确答案 น้ำ，判分文案 `checkWriteAnswer 归一化严格相等`）、`audio_to_thai`、`tone_decision`、`sentence_cloze`、`matching`、`word_boundary`、`speech_repeat` 均在日志/DOM 中被驱动到（日志：`test:q_gw_011_tone_decision`、`study:q_gw_014_assemble_word`、`test:q_gw_003_meaning_to_writing`、`study:q_gw_010_audio_to_thai`） | — |
| 6 | 学新词 · 上报语义 | ✅ 日志：答错只 `completeLearnTest(false) → wrongCount+1 → relearn，满 3 次 removed`，**不上报**；答对才 `POST /api/study/session`（实测 body 见 §3.9） | — |
| 7 | 学新词 · 完成页 | ✅ 到达（testID `learn-complete`）：恭喜完成「学新词」/ 正确率 14% 2/14 题 / +610 XP / 今日已学 5/30 / 本组学了 2 项 / 三个 CTA `study-learn-more`、`study-learn-go-review`、`study-learn-back-home`；**无 pending 区、无 `study-learn-pending`/可见的 `study-learn-retry-pending`** | c3_05 |
| 8 | 复习 · 设置屏 | ✅ 到期 12；三组设置（复习含书写 / 普通·刷题 / 10·15·20）；「下一次请求会是这样」实时预览：默认 `?wordListId=wl_travel&mode=review&locale=zh&reviewSize=10&reviewMode=normal`；关书写 → 追加 `reviewWriting=0` ✅；选 drill → `reviewMode=drill` ✅；选 20 → `reviewSize=20` ✅（恢复后回到 10/normal）；**无 `learnOrder` 选项**；**drill 未见非 Pro 置灰逻辑**（mock 恒 `isPro:true`） | c3_06 |
| 9 | 复习 · 答题 | ✅ 顶栏「已答 0 题」、进度 1/10、`learn-mark-known`、`study-settings-button`、`study-skip-link`；首题 `thai_to_meaning` 选错 → `feedback-incorrect` + 正确答案 + 判分说明；日志 `POST /api/study/session`（review body 见 §3.9） | c3_07 |
| 10 | 复习 · 逐题类型轮转（一组 10 题） | ✅ 依次出现 thai_to_meaning → meaning_to_thai → audio_to_thai → meaning_to_writing → assemble_word → sentence_cloze → tone_decision（本轮被「跳过」）→ matching → word_boundary → speech_repeat | c3_10 |
| 11 | 复习 · 跳过 | ✅ `study-skip-link` 在 learn 与 review 都显示；review 跳过被记入 wrongList 不上报（日志 `REVIEW skipQuestion：q_gw_001_tone_decision 压入 wrongList，不判分、不上报`），「已答」计数不增加 | — |
| 12 | 复习 · 轮末弹窗 | ✅ 「第一轮完成！有 7 道题答错了，是否重新练习？**roundComplete.wrongCount**」+ `modal-end-study`(结束学习) / `modal-retry-wrong`(重练错题)；⚠️ 弹窗里 `roundComplete.wrongCount` 作为裸 key 文案泄漏到界面 | c3_08 |
| 13 | 复习 · 本地重练轮 | ✅ 点「重练错题」→ 进度变 `复习 1/7`，题头标注「本地重练轮 1/3（不上报）」；日志 `GATE 四道闸门拦下上报：local-retry-round（retryRound=1）`；未发新 GET、未发 POST ✅；重练 3 轮后结算 `结算原因 retry-rounds-exhausted` | — |
| 14 | 复习 · 结算页 | ✅ 到达 `session-round-complete`（重练）+ `session-complete`（drill/普通亦复现）：「恭喜完成/重练」、`正确率 16% 4/25 题`、`+354 XP`、`course-complete-retry-primary-button`（重练错题）、`course-complete-continue-button`（结束学习）；⚠️ **缺 testID `course-complete-score`**；副文案含开发诊断串「模式：普通（normal）· 本地重练轮 3/3 · 答错 21 · 结算原因 retry-rounds-exhausted」 | c3_09 |
| 15 | 连线匹配（drill 首题） | ✅ `matching` 题：4 对（ข้าว/น้ำ/ไป/กิน ↔ 米饭/水/去/吃）；点左再点右 → 「已配对 4/4」→ 提交（仅一次机会）→ `feedback-correct`「正确答案 กิน = 吃；ข้าว = 米饭；น้ำ = 水；ไป = 去」，判分说明 `MatchingQuestionV3：全部配对命中才算对（SINGLE_ATTEMPT）`；反馈区出现 `feedback-quick-drill`「▷ 快速刷题」 | c3_10 |
| 16 | drill（刷题模式） | ✅ 题头「左右配对 · 刷题 · carry 0 · retries 0」；日志 `applyLoaded：questions=10 isDrill=true hasDueReview=true 题型轮转=matching,word_boundary,speech_repeat,audio_to_tone,concept_choice,sentence_to_meaning,dialogue_reply,assemble_thai,assemble_audio,wr…`（**18 型轮转在 review/drill 侧真实生效**）；片末 `DRILL drillNextChunk(nextIds=0) → append=0 exhausted=true carry 清空` + 一次带 `retryNonce` 的续片 GET；结算 `session-complete`（结算原因 drill-no-more）；⚠️ 该页统计显示 `正确率 0% 0/0 题`（本轮多题经「快速刷题」重拉 session，计数被重置） | — |
| 17 | 空态（due=0） | ✅ 勾 chkDueZero → 首页/设置屏显示「0 今天没有要复习的」；点开始复习 → `study-review-empty-state` + 「暂时没有到期的词」+ `study-review-go-learn`(去学新词) + `study-review-empty-switch-wordbook` + `session-empty-back`；⚠️ 缺 `study-review-empty-current-list` | — |
| 18 | Learn 空态 4 变体 | ✅ `books_exhausted` → `study-learn-empty` + `study-learn-empty-switch-wordbook`(切换词书)；`no_subscription` → `study-learn-empty-browse`(浏览词书)；`scope_uwe_only` → `study-learn-empty-settings`(去设置)；三态均另有「去复习/回首页」；⚠️ 无 `study-learn-empty-state` / `-message` | — |
| 19 | Learn 阻断态 | ✅ `subscription_required` / `no_permission` → `study-learn-blocked` + 「这本词书需要订阅 / 没有权限学习这本词书」（标注「阻断态，不是空态」）+ `study-learn-blocked-switch-wordbook` + `study-learn-blocked-back`；⚠️ 无 `study-learn-blocked-state` | — |
| 20 | 加载失败态 | ✅ 勾 chkLoadErr → `page-error` + 「GET /api/study/session/v3 返回 500（INTERNAL_ERROR）」+ `page-error-retry`(重试) + 返回首页；再点重试仍 500（保持失败态）；⚠️ 规格要求的 testID 是 `study-learn-load-failed` + `-state`（原型用 page-error） | — |
| 21 | 手动开始卡 | ✅ 勾 chkManualStart → `study-entry` + 「本次会话已加载 6 张卡」+ `study-start-button`（▶ 开始学习）→ 点击后进入第 1 张学卡 | — |
| 22 | 顶栏「已掌握」 | ✅ `learn-mark-known` → 确认弹窗 `mark-known-confirm-dialog`（「标为已掌握？กิน … PUT /api/study/suspended-words/gw_001 … 可以撤销」）→ 确认 → `PUT /api/study/suspended-words/gw_001 {suspended:true}` → toast「已把「กิน」标为已掌握，不再出现在复习里」+ 「撤销」按钮（`data-action="undo-suspend"`） | — |
| 23 | 会话内设置面板 | ✅ `study-settings-button` → `study-settings-popover`：复习包含书写题 / 复习模式（普通·刷题 Pro）/ 每组题数（10·15·20）+ `settings-next-round-notice`「已保存 · 下一组生效」；⚠️ **无 `learnOrder (sequential|shuffle)` 项** | c3_11 |
| 24 | 退出弹窗 | ✅ 标题「确认退出？」、描述（含裸 key `study:exitModal`）、`exitModal.continue`=继续学习、`exitModal.exit`=退出并结算、容器 `exit-confirm-modal`；点继续 → 留在会话 ✅；点退出并结算 → 进入 learn 完成页（⚠️ 规格为 `router.back()`）；⚠️ pending>0 的 `learn.pending.title` 行未实现 | — |
| 25 | 单文件版 `StudyThai-clone.html` | ✅ 可打开（244 KB，4 个内联 `<script>`，无外链），首页请求与渲染同上；点「开始学习」能完整进入学卡（`learn-word-thai` 等 testID 正常） | — |
| 26 | 日志面板（GET query / POST body 字段） | 见 §3.9 | — |

### 3.9 请求契约实测（日志面板原文）

**GET `session/v3`（learn）**
```
GET /api/study/session/v3?wordListId=wl_travel&mode=learn&locale=zh&learnOrder=sequential   200
→ session=sess_learn_wl_travel_… · questions=6 · newWordsCount=6 · reviewWordsCount=0
  meta={"hasDueReview":false,"learnEmptyReason":null}
```
**GET `session/v3`（review，普通）**
```
GET /api/study/session/v3?wordListId=wl_travel&mode=review&locale=zh&reviewSize=10&reviewMode=normal&retryNonce=1797514535477
```
**GET `session/v3`（review，关书写）** = 上句 + `&reviewWriting=0`（顺序：wordListId → mode → locale → reviewWriting → reviewSize → reviewMode）
**GET `session/v3`（drill）** = `…&reviewSize=10&reviewMode=drill(&retryNonce=…)`

| 项 | 规格 §5.1 | 原型 | 判定 |
|---|---|---|---|
| query 顺序/取值 | questionType? / wordListId? / mode / locale + learnOrder(仅 learn) + reviewWriting=0(仅关且 review) + reviewSize + reviewMode | 完全一致 | ✅ |
| `currentWordListId` 自动注入 | 未显式传 wordListId 时带 | `due-count?currentWordListId=wl_travel` ✅（session/v3 未构造「无 wordListId」场景） | ⚠️ 部分 |
| `retryNonce` | 是路由参数（remount key），不在 §5.1 query 表 | 原型把它拼进 query | ⚠️ 多带 1 个 query（服务端会忽略，但与规格不一致） |
| `questionType` | 仅 focus 带 | 原型未实现 focus 入口（仅 review 空态有 change-question-type 动作） | ⚠️ |

**POST `/api/study/session`**

| 场景 | 规格 body | 原型实测 body | 判定 |
|---|---|---|---|
| Learn 毕业（答对才发） | `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（**无 isNewWord**） | `{"sessionId":"…","globalWordId":"gw_014","isCorrect":true,"timeSpent":14775,"isNewWord":true}`（另有 `senseKey` 例：`{"…","senseKey":"sense_rice"}`） | ❌ **多出 `isNewWord:true`** |
| Review / 首次尝试 | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | `{"sessionId":"…","globalWordId":"gw_001","isCorrect":false,"timeSpent":13012,"isNewWord":false}` | ✅ |
| 闸门 | 无题 / 重练轮 / drill 重试 / 无 questionMeta 都不报 | 日志 `GATE 四道闸门拦下上报：local-retry-round（retryRound=1/3）`；跳过不上报 | ✅ |

其它接口实测：`PUT /api/study/suspended-words/gw_001 {suspended:true}` ✅；`GET /api/study/due-count` 读 `count` ✅；`daily-usage` 字段齐全；`GET /api/study/word-lists` ✅。

---

## 4. UI_SPEC §9 验收 Checklist（51 项）

统计：**✅ 15 项通过 / ⚠️ 31 项部分（功能在但 testID·文案·分支或未测）/ ❌ 5 项不通过**（合计 51）

### 9.1 落地页（8 项：✅0 / ⚠️6 / ❌2）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 1 | 顶栏 `landing.title`='背单词' + `study-landing-header` | ❌ | 首页无 `study-landing-header`，标题是原型开发头「StudyThai.ai · HTML 原型」 |
| 2 | 复习块 `study-review-block`（label/value/caption 三分支） | ⚠️ | 有「复习 / 12 个词到期待复习」卡，due=0 时另屏显示「今天没有要复习的」；无 testID、无三分支 caption |
| 3 | 学新词块 `study-learn-block`（含 fromWordList / quotaNotice） | ⚠️ | 有「学新词 / 今日已学 3 项」；无 testID，无 `fromWordList`、`quotaNotice` 行 |
| 4 | CTA `study-landing-review`='开始复习' | ⚠️ | 有「去复习 ›」(`go-review-setup`)，文案不同、无 testID；且先进设置屏而非直推 session |
| 5 | CTA `study-landing-learn`='开始学习'（额度耗尽置灰） | ⚠️ | 有「开始学习 ›」(`go-learn`)；额度耗尽（chkQuota）置灰本轮未验证 |
| 6 | `study-landing-browse`='浏览词书' | ❌ | 首页无浏览词书入口（`browse-wordlists` 仅存在于 learn 空态） |
| 7 | due count 读 `count`（无 wordListId）/ 读 `dueReviewCount`（有 wordListId） | ⚠️ | 实测走 `due-count?currentWordListId=…` 读 `count`；无词书详情接口 → `dueReviewCount` 分支未实现 |
| 8 | daily-usage 页面 focus 时刷新（切词书后重取） | ⚠️ | daily-usage 在 boot 与会话结束刷新；切词书后的重取未单独验证 |

### 9.2 会话生命周期与参数（7 项：✅2 / ⚠️5 / ❌0）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 9 | 路由参数 mode/questionType/wordListId/retryNonce；remount key 四者拼接 | ⚠️ | 原型无 router；用 `sessionParams/reviewParams` + `Core.retryNonceNow()`，retryNonce 进 query |
| 10 | `resolveStudySessionKind` 优先级 + 非法 mode 抛错 | ⚠️ | 原型无该函数（只有 learn/review 两屏状态机），非法 mode 分支不存在 |
| 11 | 先等 uiStore hydrate 再请求 | ⚠️ | 原型无 uiStore / 无异步持久化（同步 boot），该时序不存在 |
| 12 | query 顺序与取值 + 缺 wordListId 注入 currentWordListId | ✅ | 实测 4 种组合全部符合（见 §3.9） |
| 13 | `suppressPaymentRequired` | ⚠️ | 未实现（无 401/402 拦截点） |
| 14 | 加载态 → `study-entry` + `study-start-button` | ✅ | 实测 chkManualStart → study-entry + study-start-button 正常进入 |
| 15 | 402/requiresPro → 付费墙 `study_learn_pro`；429 分支；其它 → toast + back | ⚠️ | 只有 500 → `page-error` + `page-error-retry`（实测）；402/429 均未实现 mock 与分支 |

### 9.3 顶栏 / 底栏 / 按钮（7 项：✅2 / ⚠️5 / ❌0）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 16 | 进度条 `progress-section-bar`；learn「第 N/M 项」/ 其它「已答 N 题」 | ⚠️ | 文案实测一致（`学新词 第 1/6 项`、`已答 0 题`）；testID 是 `session-progress`（非 `progress-section-bar`） |
| 17 | `learn-mark-known` → 挂起 API + toast + undo | ✅ | 实测 `PUT /api/study/suspended-words/gw_001` + toast「已把「กิน」标为已掌握…」+「撤销」 |
| 18 | `study-settings-button` 面板含 reviewWriting / reviewMode / reviewSize / learnOrder；drill 非 Pro disabled | ⚠️ | 面板 4 项中前 3 项实测存在；**缺 learnOrder**；非 Pro 置灰逻辑未见（mock 恒 isPro） |
| 19 | 退出弹窗（title/description/continue/exit + pending>0 显示 `learn.pending.title`） | ⚠️ | 实测标题/两按钮/容器 ✅；`learn.pending.title` 未实现；描述含裸 key `study:exitModal` |
| 20 | 底栏 `session-footer/-host/-submit`；`study-skip-link`（learn 不显示） | ⚠️ | `study-skip-link` 存在且可点；但 **learn 也显示**（规格：learn 不显示）；无 `session-footer*` testID |
| 21 | SINGLE_ATTEMPT 四型显示 `course-v3-check-inactive` | ✅ | 实测 matching / speech_repeat 均显示「提交（仅一次机会）」并带 `course-v3-check-inactive` + `question-single-attempt` |
| 22 | 题卡容器 `course-v3-question-<type>`；反馈区 `course-v3-feedback`；未注册 type 不渲染且不上报 | ⚠️ | 反馈区实测为 `feedback-drawer`；题卡是 `.qcard[data-type]` + 各题型自有 testID；未注册 type 会渲染「未注册题型」占位（不是不渲染），判分返回 false 且 detail 注明 contractViolation |

### 9.4 Learn（11 项：✅3 / ⚠️7 / ❌1）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 23 | 学卡 13 个 testID（study-learn-detail / learn-main-card / learn-word-ipa / learn-senses / learn-examples / learn-parts / learn-audio-bar / learn-play-word(-slow) / learn-favorite / learn-detail-sheet / learn-shadowing-sheet / learn-session-words-sheet / learn-revisit-banner） | ⚠️ | 实测存在：learn-word-thai、learn-play-word、learn-play-word-slow、learn-favorite、learn-detail-sheet、learn-shadowing-sheet、learn-session-words(-sheet)、learn-back-to-current；**缺** study-learn-detail / learn-main-card / learn-word-ipa / learn-senses / learn-examples / learn-parts / learn-audio-bar / learn-revisit-banner |
| 24 | learn 底栏 `learn-bottom-bar`：词表 / 洗脑↔停止 / 跟读 / 主按钮「下一词」 | ✅ | 实测四者齐全（learn-session-words、learn-brainwash、learn-shadowing-sheet、feedback-continue-button=下一词） |
| 25 | 状态机常量 {min:2,max:3} / {min:1,max:2} / 错满 3 次放弃 | ✅ | test.js 通过；实测 3 张卡后弹测验、日志「wrongCount+1 → relearn，满 3 次 removed」 |
| 26 | `advance` 六步决策顺序 | ✅ | test.js 端到端 7 条全过；实测日志 `FLOW completeLearnStudy/completeLearnTest` 分支顺序吻合 |
| 27 | 「认识」= `markLearnStudyKnown` + undo | ⚠️ | 实测确认弹窗与「不进测验/removed」语义 + 日志 `handleLearnKnown(learnKind=unknown)`；**未见 undo 入口** |
| 28 | 测验只在答对时 POST；body 无 isNewWord；`isCorrect=(wrongCount??0)===0`；同 cardKey 只报一次 | ❌ | 答对才 POST ✅、isCorrect 语义 test.js ✅、单次 ✅；但 **实测 body 含 `"isNewWord":true`**（规格明确无） |
| 29 | 403 三码：DAILY_NEW_WORD_LIMIT_REACHED / LEARN_SESSION_EXPIRED / SENSE_CARD_UNAVAILABLE | ⚠️ | mock 有 chkQuota（DAILY_NEW_WORD_LIMIT_REACHED）但本轮未点；另两码无 mock 入口 |
| 30 | 完成页 `study-learn-complete` + `-result` + `-stats` + `study-learn-pending` + `study-learn-retry-pending` + 3 CTA | ⚠️ | 实测到 `learn-complete`（非 `study-learn-complete`）+ 3 CTA（study-learn-more/-go-review/-back-home）；页面无 pending 区（study-learn-retry-pending 在源码里存在但本轮未触发） |
| 31 | 空态 `study-learn-empty` + `-state` + `-message` + 四 reason 的 CTA | ⚠️ | 三空态 reason 的 CTA 全部实测正确；缺 `-state` / `-message` testID |
| 32 | 阻断态 `study-learn-blocked` + `-state` + switch-wordbook/back | ⚠️ | 两阻断态实测正确；缺 `-state` |
| 33 | 失败态 `study-learn-load-failed` + `-state` + `page-error-retry` | ⚠️ | 实测 `page-error` + `page-error-retry` 可用；testID 名不符 |

### 9.5 Review / 结算（9 项：✅3 / ⚠️5 / ❌1）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 34 | 空态四 testID + 专项两 testID | ⚠️ | 实测 `study-review-empty-state` / `study-review-go-learn` / `study-review-empty-switch-wordbook` / `session-empty-back`；**缺 `study-review-empty-current-list`**；`study-review-empty-change-question-type` 源码中存在但无 UI 入口实测 |
| 35 | 上报闸门 ①②③④ 顺序一致 | ✅ | 实测日志 `GATE 四道闸门拦下上报：local-retry-round`；test.js 覆盖 |
| 36 | body 含 isNewWord；isCorrect=本次结果；fire-and-forget + 在飞 Promise 集合 | ✅ | 实测 review POST body 正确（`isNewWord:false`） |
| 37 | 组末：全对→结算；`retryRound===0`→`session-round-complete`；`<3`→本地重练轮；否则→结算 | ✅ | 实测 prompt（7 错）→ 本地重练 1/2/3 → complete（retry-rounds-exhausted） |
| 38 | 结算 `session-complete`/`session-round-complete`；`course-complete`、`course-complete-score`（正确率% + correct/total + +xp）、两个按钮 | ⚠️ | 两个页面 testID 均实测到达；正确率/题数/+XP 展示齐全；**缺 `course-complete-score` 与 `course-complete` testID** |
| 39 | 标签切换：普通 `complete.tryAgain` + `session.backToHome`；重练轮 `roundComplete.retryWrong` + `roundComplete.endStudy` | ❌ | 重练轮文案正确（重练错题/结束学习）；**drill 结算（session-complete）仍显示「↻ 重练错题 / 结束学习」**，而非 `complete.tryAgain` + `session.backToHome`（返回首页） |
| 40 | 重练错题（普通路径）= `router.replace` 带新 `retryNonce`（不传错题 id） | ⚠️ | 源码 `startReview({retryNonce: Core.retryNonceNow()})` 存在；本轮实测的是轮末弹窗的「本地重练」（`applyLocalRetry`），普通×结算主按钮路径未单独点验 |
| 41 | drill：`study-drill-retrying` / `study-drill-load-error*`；hasDueReview 驱动续片；重试上限 3；重试题不上报 | ⚠️ | 实测续片 GET + `DRILL drillNextChunk(...) → exhausted=true` + carry 机制 + 重试上限 3（test.js）；`study-drill-retrying` 本轮未出现在 DOM；`study-drill-load-error-state(-retry)` 源码存在未触发 |
| 42 | 通用空态 `session-empty` + `-state` + `session-empty-back` | ⚠️ | 只有 `session-empty-back`（在 review 空态中实测到） |

### 9.6 题型（5 项：✅4 / ⚠️1 / ❌0）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 43 | 注册表 18 个 snake_case 全部可渲染 | ✅ | test.js 18/18；drill 轮转日志列出 18 型全表；浏览器直接看到 ≥16 型渲染 |
| 44 | 判分：choice 用 isCorrect；write/cloze/speech 归一化相等；assemble/word_boundary 数组顺序相等；tone 用 expectedToneV3；writing_check 用 DTW | ⚠️ | 前三类实测一致 + tone/expectedToneV3 test.js ✅；**writing_check 为「占位判分 scoreWritingStrokes」（非真实 DTW）** |
| 45 | `SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}` | ✅ | test.js 断言；实测 matching/speech 的「仅一次机会」 |
| 46 | `normalizeThaiText`：NFC + ◌ํา→ำ + 去零宽 + 空白折叠 + trim | ✅ | test.js + 实测 meaning_to_writing 判分说明与错/对判定 |
| 47 | 缺 meta/wordEntry 的 learn 题被过滤且 warn；未注册 type 走 contractViolation | ⚠️ | 未注册 type 有占位渲染 + false（非「不渲染」）；learn 过滤 warn 未实测 |

### 9.7 数据与边界（4 项：✅1 / ⚠️2 / ❌1）
| # | 条目 | 判定 | 依据 |
|---|---|---|---|
| 48 | `ui-store`(version 2) 默认值：reviewWriting=true / reviewSize='10' / reviewMode='normal' / learnOrder='sequential' | ⚠️ | 实测默认 query 恰好体现这四项默认值（无 reviewWriting、reviewSize=10、reviewMode=normal、learnOrder=sequential）；但原型无 store、无 version、无持久化 |
| 49 | 会话不写 AsyncStorage；刷新即丢（原型应显式提示「不可恢复」） | ⚠️ | 全文无 localStorage/AsyncStorage ✅；但**未见「刷新即丢失/不可恢复」提示文案** |
| 50 | 客户端无任何 SRS 计算（grep 无 date/interval/due 计算） | ✅ | `core.js` 仅 `String(Date.now())`（retryNonce）；无间隔/到期计算 |
| 51 | 请求签名（11 段 canonical + `X-App-*` 头，若连真实服务端） | ❌ | mock 无签名、无任何 `X-App-*` 头（本地 mock 不联真实服务端） |

---

## 5. 题型覆盖（18 种）

| 项 | 结果 |
|---|---|
| 注册表一致性 | ✅ 18/18（`MockApi.ALL_18_TYPES` === `QUESTION_TYPES.md` === `rn/src/study/questionRegistry.ts`） |
| 能否出题 | ✅ 18/18（`buildQuestion` 每型可出题 + 可渲染 + 可 initAnswer，test.js 断言） |
| 能否判分 | ✅ 18/18（每型「正确答案判对 / 错答判错」通过） |
| 浏览器实测出题 | ✅ 直接观察到 ≥16 型（thai_to_meaning、meaning_to_thai、audio_to_thai、meaning_to_writing、assemble_word、sentence_cloze、tone_decision、matching、word_boundary、speech_repeat、audio_to_tone、concept_choice、sentence_to_meaning、dialogue_reply、assemble_thai、assemble_audio）；`writing_check` 与 `audio_to_number` 本轮仅由 test.js 覆盖 ⚠️ |
| SINGLE_ATTEMPT 4 型 | matching / speech_repeat / tone_decision / writing_check（实测前两型；后两型 test.js） |
| 唯一实质缺口 | `writing_check` 打分是占位实现（真实为 DTW + 角度/曲率剖面） |

---

## 6. 按钮覆盖（§7 共 47 行，去重后 44 条）

统计方式：脚本解析 §7 表格 47 行 → 在 `app.js/questions.js/mock-api.js` 中检索 testID/标识；再结合浏览器实测。

| 口径 | 结果 |
|---|---|
| 47 行中能在原型源码里找到相应 testID/标识行 | **37 / 47** |
| 去重后的 **44 条**（排除 #4 CurrentWordbookRow、#5 #6 Dashboard 外部入口） | **功能覆盖 42/44（95%）**；**严格 testID/文案一致 38/44（86%）** |

**未覆盖（2 条，❌）**
1. #3 落地页「浏览词书」`study-landing-browse` —— 首页无该入口（`browse-wordlists` 仅 learn 空态有）。
2. #11 退出弹窗待重试提示 `learn.pending.title` —— 无 pending 概念、无该行文本。

**testID/文案不一致（4 条，⚠️）**
- #1/#2 `study-landing-review`/`study-landing-learn`：原型用「去复习 › / 开始学习 ›」+ `data-action=go-review-setup/go-learn`，无 testID。
- #17 `course-v3-match-progress`：有「已配对 N/4」文本框，但无该 testID。
- #19 口语录音 4 个 testID（`course-v3-speech-recording-start/-stop/-speech-record/-speech-skip`）：原型是 `#recordBtn` + `feedback-continue-button` 提交。

**已实测可点通的按钮（本轮亲手点过）**：go-learn / go-review-setup / start-review / start-study / learn-mark-known(+确认弹窗) / suspend-word(+确认弹窗+撤销) / study-settings-button / close-settings / toggle-review-writing / set-review-mode(drill) / set-review-size(20) / exit-learn / exitModal.continue / exitModal.exit / learn-unknown / learn-known / learn-next / learn-reveal / study-skip-link / review-submit / review-skip / feedback-continue-button / feedback-quick-drill / modal-retry-wrong / modal-end-study / course-complete-continue-button / study-learn-go-review / study-learn-more / study-learn-back-home / study-review-go-learn / session-empty-back / page-error-retry / study-learn-empty-browse / study-learn-empty-settings / study-learn-empty-switch-wordbook / study-learn-blocked-switch-wordbook / study-learn-blocked-back。

---

## 7. 缺陷清单（P0 / P1 / P2）

### P0（阻断「完整克隆」）— 0 条
主链路（首页 → 学新词 学卡/测验/反馈/完成页 → 复习 设置/答题/错误反馈/轮末弹窗/本地重练/结算 → 连线匹配 → drill 续片 → 空态/阻断/失败态 → 日志面板 GET query / POST body）本轮**全部跑通**，无阻断性缺陷。RN 侧因无工具链未编译，属「未验证」而非「缺陷」。

### P1（偏离规格，需修）
1. **Learn 毕业 POST body 多带 `isNewWord:true`**（§5.2 明确 Learn 分支无 `isNewWord`）。实测 body：`{"sessionId","globalWordId","isCorrect":true,"timeSpent":14775,"isNewWord":true}`。服务端若按字段分支可能把新词毕业计成「复习答题」。
2. **`retryNonce` 被拼进 `GET session/v3` query**（§5.1 query 表不含该参数；规格里它是路由参数/remount key）。原型 4 次实测都带（`&retryNonce=1797514535477`）。
3. **testID 体系与 §7/§9 大面积不一致**（虽 UI 与行为在）：`learn-complete`（应 `study-learn-complete`）、`session-progress`（应 `progress-section-bar`）、`feedback-drawer`（应 `course-v3-feedback`）、`page-error`（应 `study-learn-load-failed`）、缺 `course-complete` / `course-complete-score` / `course-v3-question-<type>` / `study-learn-empty-state|-message` / `study-learn-blocked-state` / `study-review-empty-current-list` / `learn-main-card` 等。**自动化回归（按 testID 断言）会全部失败**。
4. **结算页按钮标签分支缺失**：`session-complete`（普通/drill 结算）仍显示 `重练错题 / 结束学习`，规格要求 `complete.tryAgain`(重练错题) + `session.backToHome`(返回首页)。
5. **首页（landing）未按 §2 落地**：无 `study-landing-header`、无 `study-landing-review/-learn/-browse` testID、无「背单词」标题、无 `fromWordList` / `quotaNotice` 行、无「浏览词书」入口；首页实为「开发仪表盘」风格。
6. **设置面板缺 `learnOrder (sequential|shuffle)`**（§9.3 明确要求四项）；`reviewMode=drill` 非 Pro 时 disabled 逻辑未见（mock `isPro` 恒 true）。
7. **learn 也显示 `study-skip-link`（「这题先跳过」）**，规格为「非 learn 答题态才显示」。
8. **未注册题型渲染占位文本而非「不渲染 + 不上报」**（§4.1/§9.6 要求 contractViolation 不渲染）。
9. **`writing_check` 判分为占位**（`scoreWritingStrokes` 有笔画即完成），规格是 DTW + 角度/曲率剖面 + 覆盖率。
10. **无请求签名 / `X-App-*` 头**（11 段 canonical）→ 接真实服务端会 403（原型为 mock，可接受但必须标注）。

### P2（体验 / 一致性 / 文档）
1. **裸 i18n key 泄漏到界面**：`roundComplete.wrongCount`（轮末弹窗）、`study:exitModal`（退出弹窗）、`suspend.markKnown`（挂起弹窗）、`learnEmptyReason = xxx`、`reason = xxx`（阻断态）、`review.emptyTitle`、`xpEarned = Math.round(...)`（结算页）。
2. **结算页残留开发诊断串**：「模式：普通（normal）· 本地重练轮 3/3 · 答错 21 · 结算原因 retry-rounds-exhausted」。
3. **drill 结算统计显示 `正确率 0% · 0/0 题`**（本轮经 `feedback-quick-drill` 重拉 session 后计数未累计）→ 疑似快速刷题路径不累计统计，或 drill 结算未汇总。
4. **退出弹窗「退出并结算」→ learn 显示完成页**（本组学了 0 项），规格为 `trackAbandoned` + `router.back()`。
5. **`study-learn-pending` / `study-learn-retry-pending` 无可见入口**（进度永不出现 pending，无法演示 403 重试路径）。
6. **文档漂移**：`reconstructed/README.md` 写「10 种题型界面」「`node test.js` 55 通过 / 0 失败」，实际 18 型 / 83 通过；`prototype/README.md` **不存在**（原任务材料里列了它）；`prototype/_PROGRESS.md` 仍是「写到一半，待做」清单（实际已完成）。
7. **前序轮次截图疑似 wedge**：`verify_shots/10_learn_quiz.png` / `11_learn_quiz_feedback.png` / `12_learn_complete.png` / `13_review_setup.png` **四张同为 166535 字节**（同一张图），不可作为证据；本轮 c3_* 11 张 MD5 互异。
8. `reviewWriting=0` 只在 review 生效（正确），但 reviewWriting 的 `learnOrder` 类设置没有 UI 开关，用户无法改 `learnOrder`。
9. 「认识」无 undo 入口（规格 `unmarkLearnStudyKnown`）。
10. 会话内设置与首页设置两处入口不统一（首页没有设置入口）。

---

## 8. 结论：是否达到「完整克隆」

**结论：达到「可用的功能等价克隆（原型级）」，但未达到「1:1 契约一致克隆」。**

| 维度 | 结论 | 说明 |
|---|---|---|
| 逻辑/状态机（Learn 状态机、Review 队列、drill、四道闸门、重练轮） | ✅ 完整 | 83 条自动化断言全过 + 浏览器全程走通 |
| 题型（18 型） | ✅ 完整 | 18/18 出题+判分；仅 `writing_check` 判分为占位 |
| 交互流程（首页→学新词→复习→结算→重练→空态/阻断/失败） | ✅ 完整 | 本轮逐条点通，11 张截图存证 |
| 接口契约（query 顺序、body 字段） | ⚠️ 2 处偏差 | Learn body 多 `isNewWord`；query 多 `retryNonce`；无签名 |
| testID / 文案（回归自动化前提） | ❌ 不一致 | 38/44 严格对齐；多处 testID 命名不同、结算按钮标签分支缺失 |
| 视觉（对照原 App 截图的样式还原） | ⚠️ 未验收 | 本轮只做功能/DOM 验收，未与原 App 截图做像素对比 |
| RN 端（真实 App 骨架） | ⚠️ 未编译 | 静态自检 0 错误，README 自述 36/6/2；无 expo 工具链无法运行验证 |

**建议交付时明确写清**：① 原型是「行为等价」而非「契约（testID/文案/body）等价」；② 若要接真实服务端，先修 P1-1、P1-2、P1-10；③ 若要跑按 testID 断言的 E2E，先做 P1-3 的 testID 对齐（约 12 处改名 + 5 处补 id）；④ `writing_check` DTW 判分与 `learn.pending` 落盘重试是唯一两处「能力级」缺口。

**是否可用于「重启用」**：✅ 可以。本文档 + `c3_*.jpg` 11 张足以复现本轮全部结论；重跑时按 §4 表格逐项勾，按 §7 逐条修。

---

## 附录 A：截图清单（`reconstructed/verify_shots/`）

| 文件 | 内容 | 大小 | 来源 |
|---|---|---|---|
| c3_01_home.jpg | 首页（词书下拉 / 3/30 今日新词 / 到期 12 / 两卡两 CTA / 日志面板） | 248564 | 本轮 |
| c3_02_learn_wordcard.jpg | 学新词 · 第 1/6 张学卡（กิน，四步声调/发音/慢速/收藏/词表/洗脑/跟读/下一词/认识/不认识） | 221181 | 本轮 |
| c3_03_learn_quiz.jpg | 学新词 · 测验（看泰文选中文，4 选项） | 190558 | 本轮 |
| c3_04_learn_feedback_wrong.jpg | 学新词 · 答错反馈抽屉（你的答案/正确答案/判分说明/继续） | 202203 | 本轮 |
| c3_05_learn_complete.jpg | 学新词 · 完成页（正确率 14% 2/14 题 / +610 XP / 三个 CTA） | 239573 | 本轮 |
| c3_06_review_setup.jpg | 复习 · 设置屏 +「下一次请求会是这样」query 预览 | 187312 | 本轮 |
| c3_07_review_feedback_wrong.jpg | 复习 · 答错反馈（已答 1 题 / 正确答案 吃 / 判分说明） | 216696 | 本轮 |
| c3_08_round_complete_prompt.jpg | 复习 · 轮末弹窗「第一轮完成！有 7 道题答错了」+ 结束学习 / 重练错题 | 256992 | 本轮 |
| c3_09_review_complete.jpg | 复习 · 结算页（正确率 16% 4/25 题 / +354 XP / 重练错题 / 结束学习） | 250191 | 本轮 |
| c3_10_drill_matching.jpg | drill · 连线匹配（4/4 全配对，feedback-correct + 快速刷题） | 221844 | 本轮 |
| c3_11_settings_panel.jpg | 会话内学习设置面板（study-settings-popover） | 271056 | 本轮 |

前序 12 张（`01_*`–`13_*`）保留不动；其中 10–13 号四张同为 166535 字节（同一张图），疑为前轮截图 wedge，不计入证据。

---

*文档版本：2026-12-17 22:10 · 生成者：Clone C3（独立验收）· 只读验收，未修改 prototype/ 与 rn/ 源码*
