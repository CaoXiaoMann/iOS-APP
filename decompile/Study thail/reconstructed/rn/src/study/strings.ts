/**
 * strings.ts — 会话屏/落地页/学卡/结算用到的文案（zh-Hans）
 *
 * ⚠ 说明：原 App 用 i18next，文案 key 在 decompiled.js 的 i18n 字典里（zh-Hans 主表约 L697088–L702600，
 *   en L699476+、zh-Hant L701865+）。这里**只收录反编译证据里被明确引用过的 key 与中文原文**，
 *   每条注释标了行号。凡原文未给出的中文措辞，标「推测」；拿不到 key 的一律标「未确认」。
 *
 * 命名空间前缀：`study:` = i18n namespace `study`，`dashboard:` = `dashboard`，`common:` = `common`。
 */

type Params = Record<string, string | number>;

/** 文案字典：key（含命名空间前缀）→ 原文 */
export const STRINGS: Record<string, string> = {
  /* —— 落地页 · 学新词卡（R2_learn §S0；i18n 697115 / 699503 / 701892） —— */
  'study:landing.title': '背单词', // i18n 701890 区
  'study:landing.learn.title': '学新词',
  'study:landing.learn.progress': '今日已学 {learned} 项',
  'study:landing.learn.cta': '开始学习',
  'study:landing.learn.fromWordList': '来自「{name}」', // UI_SPEC §2.1
  'study:landing.learn.booksExhausted': '当前词书的新词都学完了',
  'study:landing.learn.quotaReached': '今日新词额度已用完，明天再来',
  // 下列三条只在证据里出现 key 名（noSubscription / scopeUweOnly / goSettings），中文措辞未确证
  'study:landing.learn.noSubscription': '订阅后可学新词', // 推测
  'study:landing.learn.scopeUweOnly': '你只开了「自建释义」', // 原文片段「你只开了「自建释义」…」，后半未确认
  'study:landing.learn.goSettings': '去设置', // 推测
  'study:landing.browseWordLists': '浏览词书', // UI_SPEC §2.1（landing.browseWordLists）

  /* —— 落地页 · 复习卡（R2_review §1/§2；i18n 701894 附近 / 701971） —— */
  'study:landing.review.title': '复习', // key 确证（landing.review.title）；中文措辞推测
  'study:landing.review.none': '暂时没有到期的词',
  'study:landing.review.cta': '开始复习',
  'dashboard:today.review.dueCaption': '{count} 个词到期待复习',
  'dashboard:today.valueUnavailable': '—', // key 确证（2023136）；文案推测
  'dashboard:focusPractice.viewAll': '全部题型', // 推测（UI_SPEC §7.5 #43）
  'dashboard:progress.newWordsLabel': '今日新词', // UI_SPEC §2.2（caption）

  /* —— 词书 —— */
  'study:wordbook.switchAnother': '换一本词书', // 推测（key 确证，§2.4）
  'study:wordbook.switchWordbook': '切换词书', // 推测（key 确证，§3.6.1）
  'wordbook.noLearnedInCurrent': '当前词书还没有已学的词', // 推测（key 确证，2029686 区）
  'wordbook.noLearnedInCurrentHint': '', // 未确认

  /* —— 每日额度（697112；LearnQuotaLines 1405325–1405382） —— */
  'study:dailyUsage.label': '今日新词',
  'study:dailyUsage.compact': '今日 {used}/{limit}',
  'study:dailyUsage.limitReachedToast': '今日已学 {limit} 个单词',

  /* —— 学卡（S3） —— */
  'study:learn.reveal': '看答案', // key 确证（R6 §7.2）；中文措辞推测
  'study:learn.next': '下一词', // key 确证（R2_learn §S3）；中文措辞推测
  'study:learn.know': '认识', // 未确认 key 名（handleLearnKnown 的按钮）
  'study:learn.unknown': '不认识', // 未确认 key 名
  'study:learn.quotaReachedToast': '今日新词额度已用完，本组到此结束',
  'study:learn.empty.title': '暂时没有新词可学',
  'study:learn.sessionWords': '本轮词表', // 697120 区（learn.sessionWords）
  'study:learn.sessionWordsShort': '词表', // UI_SPEC §3.4
  'study:learn.sessionWordsDescription': '本组要学的词，未学的会先遮住', // 未确认原文
  'study:learn.revisitHint': '只读 · 不计入学习',
  'study:learn.backToCurrent': '返回当前词', // UI_SPEC §7.4 #26
  'study:learn.brainwash': '洗脑', // 697120 区
  'study:learn.brainwashProgress': '洗脑 {current}/{total}', // UI_SPEC §3.4
  'study:learn.brainwashStop': '停止洗脑', // 推测
  'study:learn.shadowing': '跟读', // 697120 区
  'study:learn.shadowingHint': '按住麦克风跟读，松手后打分', // UI_SPEC §3.4
  'study:learn.tapToRevealSenses': '点击查看释义', // learn.tapToRevealSenses
  'study:learn.favorite': '收藏到生词本',
  'study:learn.unfavorite': '取消收藏',
  'study:learn.playWord': '播放发音',
  'study:learn.slow': '慢速',
  'study:learn.allSenses': '全部义项',

  /* —— Learn 完成页（2031446；697121 / 701898 / 699509） —— */
  'study:learn.complete.title': '本组完成！',
  'study:learn.complete.learnedItemCount': '本组学了 {count} 项',
  'study:learn.complete.learnedStat': '本组学了',
  'study:learn.complete.todayStat': '今日已学',
  'study:learn.complete.todayProgress': '今日已学 {learned} 项',
  'study:learn.complete.itemUnit': '项',
  'study:learn.complete.learnMore': '再学一组',
  'study:learn.complete.goReview': '去复习',

  /* —— Learn 待重试（697124） —— */
  'study:learn.pending.title': '{count} 项没储存成功',
  'study:learn.pending.description': '网络或服务异常，还没记进学习进度，可以重试。',
  'study:learn.pending.retry': '重试储存',
  'study:learn.pending.retrying': '储存中…',
  'study:learn.pending.stillFailed': '还有 {count} 项没储存成功',
  'study:learn.pending.exitWarning': '还有 {count} 项没储存，退出后不会记进学习进度',

  /* —— 组末 / 结算（701875；UI_SPEC §3.6.2） —— */
  'study:roundComplete.title': '第一轮完成！',
  'study:roundComplete.correct': '正确',
  'study:roundComplete.wrong': '错误',
  'study:roundComplete.wrongCount': '有 {count} 道题答错了，是否重新练习？',
  'study:roundComplete.allCorrect': '全部答对，继续保持！',
  'study:roundComplete.endStudy': '结束学习',
  'study:roundComplete.retryWrong': '重练错题',
  'study:complete.title': '太棒了！',
  'study:complete.subtitle': '本次学习已完成',
  'study:complete.questionUnit': '题',
  'study:complete.baseReward': '基础奖励',
  'study:complete.congratulations': '恭喜完成 {title}',
  'study:complete.tryAgain': '继续练习',
  'study:complete.backToHome': '返回首页',

  /* —— 会话壳（701881 / 701869） —— */
  'study:session.exitTitle': '退出复习',
  'study:session.exitConfirm': '已答的题都已保存：复习答过的会记入进度，学新词答对过的词已算学会。',
  'study:session.exit': '退出',
  'study:session.dailyReview': '每日复习',
  'study:session.backToHome': '返回首页',
  'study:session.startStudy': '开始学习', // loading.startStudy（未确认 key 全名）
  'study:session.loadingQuestions': '加载题目中...',
  'study:session.skipQuestion': '这题先跳过',
  'study:session.answeredCount': '已答 {count} 题',
  'study:session.itemProgress': '第 {current} / {total} 项', // UI_SPEC §3.3（learn.itemProgress）
  'study:exitModal.title': '确认退出？',
  'study:exitModal.description': '退出后将结束本次学习并显示结算',
  'study:exitModal.progressSaved': '当前学习进度将被保存为本次成绩',
  'study:exitModal.continue': '继续学习',
  'study:exitModal.exit': '退出并结算',

  /* —— 加载 / 开始卡 —— */
  'study:loading.newWords': '学 {count} 个新词',
  'study:loading.reviewWords': '复习 {count} 个已学词',
  'study:loading.autoPlayHint': '准备好后点开始',

  /* —— 反馈（701873 区） —— */
  'study:feedback.correct': '答对了',
  'study:feedback.incorrect': '再看一眼',
  'study:feedback.check': '检查',
  'study:feedback.correctAnswer': '正确答案',
  'study:feedback.yourAnswer': '你的答案',
  'study:feedback.explain': '解析',

  /* —— 挂起（suspend） —— */
  'study:suspend.markKnown': '已掌握，跳过', // 697134 区
  'study:suspend.undo': '撤销', // 推测
  'study:suspend.done': '已标为已掌握', // 推测（key 确证）
  'study:suspend.failed': '操作失败', // 推测（key 确证）

  /* —— 设置面板（UI_SPEC §6.2） —— */
  'study:settings.openButtonLabel': '打开学习设置',

  /* —— 空态 / 阻断 / 失败 —— */
  'study:review.emptyTitle': '暂时没有到期的词',
  'study:review.goLearn': '去学新词',
  'study:review.sourceCourse': '来源：{course}', // UI_SPEC §10 #12（未确认）
  'study:learn.blocked.title': '当前词书不可用', // 推测（title 由 reason 文案给，未确认 key）
  'study:learn.blocked.proRequired': '需要 Pro 订阅后才能学这本词书', // 推测
  'study:learn.blocked.wordListRequired': '需要先选择词书', // 推测
  'study:learn.blocked.accessDenied': '没有这本词书的访问权限', // 推测
  'study:learn.blocked.notSubscribed': '还没有订阅当前词书', // 推测
  'study:empty.noQuestions': '暂时没有题目',

  /* —— drill —— */
  'study:drill.retrying': '正在取下一组题…', // 推测
  'study:drill.loadError': '取下一组题失败，请重试', // 推测

  /* —— 错误 —— */
  'study:errors.loadFailed': '加载学习会话失败，请稍后重试', // UI_SPEC §2.4（errors.loadFailed）
  'study:errors.noVocabulary': '没有可用的词汇数据', // 推测（key 确证）

  /* —— 通用按钮 —— */
  'common:check': '检查', // 未确认 key（ChoiceQuestion 的 checkLabel 在 learn 下取 learn.reveal）
  'common:submit': '提交', // strings.submit（UI_SPEC §3.4）
  'common:continue': '继续',
  'common:retry': '重试',
  'common:close': '关闭',
};

/**
 * t(key, params) —— 极简插值：把 `{name}` 替换成 params[name]。
 * 找不到 key 时返回 key 本身（与 i18next 默认行为一致，方便发现漏词）。
 */
export function t(key: string, params?: Params): string {
  const raw = STRINGS[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_m, name: string) =>
    params[name] === undefined ? `{${name}}` : String(params[name]),
  );
}

/** 是否有该 key（静态一致性脚本用来查漏词） */
export function hasKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(STRINGS, key);
}
