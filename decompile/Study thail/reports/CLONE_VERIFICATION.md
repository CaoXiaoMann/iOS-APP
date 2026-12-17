# StudyThai.ai Clone — 独立验收摘要（Clone C3）

**完整报告：`reconstructed/CLONE_VERIFICATION.md`（39 KB，含 51 项逐条判定 + 缺陷清单）**
**截图：`reconstructed/verify_shots/c3_01..c3_11.jpg`（11 张，MD5 互异）**
日期：2026-12-17 · 验收人：Clone C3（只读验收，未改 prototype/ 与 rn/ 源码）

## 一句话结论
**功能等价克隆成立（主链路全通），契约（testID/文案/body 字段）不一致 → 未达 1:1 完整克隆。**

## 数字
| 指标 | 结果 |
|---|---|
| `node prototype/test.js` | **83 通过 / 0 失败**（EXIT=0） |
| `node rn/tools/check_consistency.mjs` | **0 错误**（35 文件 / 18 题型 / 92 文案 key / 152 testID） |
| UI_SPEC §9 的 51 项 checklist | **✅ 15 通过 / ⚠️ 31 部分 / ❌ 5 不通过** |
| 题型（18 种） | **18/18** 可出题 + 可判分（浏览器实测直接看到 ≥16 型；writing_check 判分为占位） |
| 按钮（§7 去重 44 条） | **功能覆盖 42/44（95%）**；**严格 testID/文案一致 38/44（86%）** |
| 浏览器实测流程 | 首页 → 学新词（学卡/测验/错·对反馈/完成页）→ 复习（设置/答题/错反馈/轮末弹窗/本地重练 3 轮/结算）→ 连线匹配（4/4）→ drill（续片 + exhausted）→ 空态 due=0 → learn 空态 3 种 + 阻断态 2 种 → 加载失败态 → 手动开始卡 → 挂起/撤销 → 设置面板 → 退出弹窗 → 单文件版 `StudyThai-clone.html` 全部跑通 |

## 实测到的接口契约
- `GET /api/study/session/v3` learn：`?wordListId=wl_travel&mode=learn&locale=zh&learnOrder=sequential` ✅ 符合 §5.1
- review：`?wordListId&mode=review&locale&reviewSize=10&reviewMode=normal(|drill)`；关书写追加 `&reviewWriting=0` ✅；**但多带 `&retryNonce=<ts>`**（§5.1 无此参数）⚠️
- `POST /api/study/session` review：`{sessionId, globalWordId, isCorrect, timeSpent, isNewWord:false}` ✅
- `POST /api/study/session` **learn 毕业**：`{"…","isCorrect":true,"timeSpent":14775,"isNewWord":true}` ❌ **规格明确 Learn 分支无 `isNewWord`**
- 闸门实测：`GATE 四道闸门拦下上报：local-retry-round（retryRound=1）` ✅
- `PUT /api/study/suspended-words/gw_001 {suspended:true}` ✅ + toast/撤销 ✅

## P0（0 条）
无阻断性缺陷；主链路全部点通。

## P1（10 条，摘要）
1. Learn 毕业 body 多 `isNewWord:true`（§5.2 违反）
2. `retryNonce` 进了 GET query（应为路由参数）
3. testID 体系大面积不同名 / 缺 id：`learn-complete`(应 `study-learn-complete`)、`session-progress`(应 `progress-section-bar`)、`feedback-drawer`(应 `course-v3-feedback`)、`page-error`(应 `study-learn-load-failed`)；缺 `course-complete`、`course-complete-score`、`course-v3-question-<type>`、`study-learn-empty-state|-message`、`study-learn-blocked-state`、`study-review-empty-current-list`、`learn-main-card` 等
4. 结算页按钮标签分支缺：`session-complete`（普通/drill）仍显示「重练错题 / 结束学习」，规格要求 `complete.tryAgain` + `session.backToHome`
5. 首页未按 §2 落地：无 `study-landing-header`、无 `study-landing-review/-learn/-browse` testID、无「背单词」标题、无 `fromWordList`/`quotaNotice`、无「浏览词书」入口
6. 设置面板缺 `learnOrder (sequential|shuffle)`；drill 非 Pro disabled 未见
7. learn 也显示 `study-skip-link`（规格：learn 不显示）
8. 未注册题型渲染占位而非「不渲染 + 不上报」
9. `writing_check` 判分为占位（无 DTW）
10. 无请求签名 / `X-App-*` 头（接真实服务端会 403）

## P2（10 条，摘要）
裸 i18n key 泄漏（`roundComplete.wrongCount`、`study:exitModal`、`suspend.markKnown`、`reason = …`、`xpEarned = Math.round(...)`）；结算页残留开发诊断串；drill 结算统计 `0/0 题 · 0%`；退出并结算→learn 完成页（规格 router.back）；`learn.pending` 重试无入口；文档漂移（README 写 10 题型 / 55 通过，实际 18 / 83；`prototype/README.md` 不存在；`_PROGRESS.md` 仍写「待做」）；前序截图 10–13 号四张同为 166535 字节（wedge，不可作证据）；learnOrder 无 UI 开关；「认识」无 undo；设置入口不统一。

## 未验证（⚠️，非缺陷）
未连真实服务端（签名 / 真实 402 / 真实 403 三码 / 真实 ASR）；`rn/` 未编译运行（无 expo 工具链，仅静态自检 + 读 README：自述 36 完全对齐 / 6 部分 / 2 未实现）；未做视觉像素级对比。

## 建议
交付时标注「行为等价，非契约等价」；接真实服务端前先修 P1-1/2/10；要跑 testID 断言的 E2E 先做 P1-3（约 12 处改名 + 5 处补 id）；能力级缺口只有两处：`writing_check` DTW、`learn.pending` 落盘重试。
