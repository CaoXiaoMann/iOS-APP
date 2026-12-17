# Clone A 进度备忘（写到一半，勿删）

已完成：
- core.js：+checkNumberAnswer / scoreWritingStrokes（占位）/ WRITING_PLACEHOLDER
- questions.js：18 题型全（initAnswer/canSubmit/submitLabel/grade/RENDER/bind + bindCanvas + assembleParts + isSingleAttempt 导出）
- mock-api.js：8 个新题型 bank（SENTENCE/DIALOGUE/CONCEPT/NUMBER/WRITING）+ buildQuestion 全部 case
  + REVIEW_TYPES 18 型轮转（server.reviewTypeOffset，新 session key 换起点）
  + LEARN_TYPES_ALL + mock 开关（mockLearnEmptyReason / mockLoadError / mockLearnAllTypes）
  + PUT /api/study/suspended-words/{id}
- app.js（进行中）：TYPE_LABELS 18、CHOICE_TYPES 8、RETRYABLE_TYPES、顶栏 actions（learn-mark-known / study-settings-button）、
  headerHtml progress、startLearn 错误/阻断/空态/手动开始、studyCardHtml（认识/不认识/下一个/跳过/词表/洗脑/跟读/收藏/详情/回读）、
  questionCardHtml（SINGLE_ATTEMPT 提示 + AiExplain + feedback testID）、quizFooterHtml（skip/skip-link、再试一次）、
  learnHtml 空态/阻断/错误/开始卡、learnUnknown/learnSkip/learnRetryPending/suspendWord/设置面板/词表 sheets、
  reviewHeader、reviewHtml error、reviewEmptyHtml 换题型

待做（app.js 收尾）：
1. bindScreen：绑定 chkLoadErr / chkAllTypes / chkManualStart / chkAiFail / selLearnEmpty
2. render()：插入 settingsPanelHtml()
3. handleAction：补齐新 action（suspend-word / modal-confirm-suspend / undo-suspend / open-settings / close-settings /
   start-study / learn-unknown / learn-skip / learn-retry / review-retry / learn-reload / review-reload /
   learn-play-word-slow / learn-words-sheet / learn-detail-sheet / learn-shadow-sheet / learn-brainwash /
   learn-favorite / revisit-word / learn-back-to-current / empty-switch-wordbook / browse-wordlists / go-settings /
   review-change-type / ai-explain / shadow-record / learn-retry-pending）
4. styles.css：.topbar-progress / .learn-extra / .mini-chip / .write-canvas / .write-target / .dlg-line /
   .opt-note / .banner-single / .explain-bar / .word-row / .mini-select / .chk-row 等
5. test.js 扩展到 ≥80；build_single.py 生成 StudyThai-clone.html；README；截图
