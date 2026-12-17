/* ============================================================================
 * app.js — StudyThai.ai 原型 · 屏状态机 / 事件 / 日志面板
 *
 * 只依赖 core.js（纯逻辑）、mock-api.js（mock 服务端）、questions.js（题型渲染）。
 * 普通 <script> 加载（无 ES module、无 fetch），可直接用 file:// 或 minis:// 打开。
 * ========================================================================== */
(function (global) {
  'use strict';

  var Core = global.STCore;
  var MockApi = global.MockApi;
  var Q = global.STQuestions;

  var TYPE_LABELS = {
    thai_to_meaning: '看词选义',
    meaning_to_thai: '看义选词',
    audio_to_thai: '听音选词',
    audio_to_tone: '听音辨调',
    concept_choice: '概念选择',
    sentence_to_meaning: '看句选义',
    dialogue_reply: '对话应答',
    meaning_to_writing: '看义打字',
    assemble_word: '音节拼装',
    assemble_thai: '拼句子块',
    assemble_audio: '听音拼句',
    sentence_cloze: '选词填空',
    tone_decision: '声调决策',
    matching: '左右配对',
    word_boundary: '切词',
    speech_repeat: '跟读',
    writing_check: '手写字母',
    audio_to_number: '听音填数字',
  };
  /** 7 个 choice 类（ChoiceQuestion 6 + DialogueReplyQuestion）——learn 模式下「看答案」高亮用 */
  var CHOICE_TYPES = [
    'thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'audio_to_tone',
    'concept_choice', 'sentence_to_meaning', 'dialogue_reply', 'sentence_cloze',
  ];
  /** 答错后允许「再试一次」的题型（非 SINGLE_ATTEMPT） */
  var RETRYABLE_TYPES = ['word_boundary'];

  /* ==================================================================== *
   * S：全局状态
   * ==================================================================== */
  var S = {
    screen: 'home',
    wordLists: [],
    currentWordListId: 'wl_travel',
    due: null,
    usage: { used: 0, limit: 30, remaining: 30, learnedToday: 0, isPro: true },
    settings: { reviewWriting: true, reviewSize: '10', reviewMode: 'normal', learnOrder: 'sequential' },
    settingsPanel: false, // 会话内学习设置面板（study-settings-popover）
    settingsDirty: false, // 改过设置 → 显示「下一组生效」
    log: [],
    logSeq: 0,
    logOpen: false,
    toast: null,
    modal: null,
    drillGateFixed: false, // 闸门③前置（修正版开关，默认 false = 严格照抄原文顺序）
    learn: null,
    review: null,
    /* 客户端 mock 开关（日志面板角落） */
    mock: {
      manualStart: false, // 会话加载完先显示「开始学习」卡（study-start-button）
      aiExplainFail: false, // AI 解析模拟失败 → 显示重试
      started: false,
    },
    aiExplain: { status: 'idle', text: '', key: '' },
    sheets: null, // learn 词表 / 详情 / 跟读 sheet
    revisit: null, // 回看态（词表里点某个词）
  };

  var api = null;

  /* ==================================================================== *
   * 日志
   * ==================================================================== */
  function pushLog(entry) {
    entry.id = ++S.logSeq;
    S.log.push(entry);
    if (S.log.length > 200) S.log.shift();
    renderLog();
  }

  function logLocal(kind, text) {
    pushLog({ local: true, kind: kind, text: text, at: nowTime() });
  }

  function nowTime() {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  /* ==================================================================== *
   * 小工具
   * ==================================================================== */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(text, opts) {
    S.toast = { text: text, action: opts && opts.action, label: opts && opts.label };
    render();
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      S.toast = null;
      render();
    }, opts && opts.duration ? opts.duration : 4200);
  }

  function questionById(data, qid) {
    for (var i = 0; i < data.questions.length; i++) if (data.questions[i].id === qid) return data.questions[i];
    return null;
  }

  function playAudio(text, slow) {
    try {
      if (global.speechSynthesis && global.SpeechSynthesisUtterance) {
        global.speechSynthesis.cancel();
        var u = new global.SpeechSynthesisUtterance(text);
        u.lang = 'th-TH';
        u.rate = slow ? 0.55 : 0.85;
        var voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
        var th = voices.filter(function (v) { return (v.lang || '').toLowerCase().indexOf('th') === 0; })[0];
        if (th) u.voice = th;
        global.speechSynthesis.speak(u);
        logLocal('audio', 'TTS(th-TH' + (slow ? ' 慢速' : '') + ') 播放：' + text + (th ? '' : '（系统无泰语语音，可能用默认语音或静音）'));
        return;
      }
    } catch (e) { /* ignore */ }
    logLocal('audio', '发音占位（当前环境无 speechSynthesis）：' + text);
    toast('🔊 发音占位：' + text);
  }

  /* ==================================================================== *
   * 首页（落地页）
   * ==================================================================== */
  function refreshHome() {
    return Promise.all([
      api.get('/api/study/due-count', { currentWordListId: S.currentWordListId }),
      api.get('/api/study/daily-usage', {}),
    ]).then(function (rs) {
      S.due = rs[0].data.count;
      S.usage = rs[1].data;
      render();
    });
  }

  function homeHtml() {
    var dueText = S.due == null ? '—' : S.due + ' 个词到期待复习';
    var dueCaption = S.due === 0 ? '今天没有要复习的' : dueText;
    var opts = S.wordLists.map(function (w) {
      return '<option value="' + esc(w.id) + '"' + (w.id === S.currentWordListId ? ' selected' : '') + '>' + esc(w.name) + '（到期 ' + w.dueCount + '）</option>';
    }).join('');
    return '' +
      '<header class="home-header">' +
      '  <div class="brand">StudyThai.ai <span class="badge-proto">HTML 原型</span></div>' +
      '  <div class="brand-sub">学新词 / 复习 · 客户端逻辑重建（mock 数据）</div>' +
      '</header>' +
      '<section class="card wordlist-card">' +
      '  <div class="field-label">当前词书</div>' +
      '  <select id="wordListSelect" class="select">' + opts + '</select>' +
      '  <div class="hint">切换词书 = PUT /api/study/current-word-list，之后请求自动带上 currentWordListId</div>' +
      '</section>' +
      '<section class="stat-row">' +
      '  <div class="stat"><div class="stat-value" data-stat="used">' + S.usage.used + '/' + S.usage.limit + '</div><div class="stat-label">今日新词</div></div>' +
      '  <div class="stat"><div class="stat-value" data-stat="due">' + (S.due == null ? '—' : S.due) + '</div><div class="stat-label">到期待复习</div></div>' +
      '</section>' +
      '<button class="entry-card entry-learn" data-action="go-learn">' +
      '  <span class="entry-icon">📚</span>' +
      '  <span class="entry-main"><span class="entry-title">学新词</span>' +
      '    <span class="entry-sub">今日已学 ' + S.usage.learnedToday + ' 项 · 每组 6 个新词</span></span>' +
      '  <span class="entry-cta">开始学习 ›</span>' +
      '</button>' +
      '<button class="entry-card entry-review" data-action="go-review-setup">' +
      '  <span class="entry-icon">🔁</span>' +
      '  <span class="entry-main"><span class="entry-title">复习</span>' +
      '    <span class="entry-sub">' + esc(dueCaption) + '</span></span>' +
      '  <span class="entry-cta">去复习 ›</span>' +
      '</button>' +
      '<div class="proto-note">' +
      '  <b>原型说明</b>：所有请求都是本地 mock（没有真实网络）；右下角「日志」可看每次 ' +
      '  <code>GET /api/study/session/v3</code> / <code>POST /api/study/session</code> 的参数与响应。' +
      '</div>';
  }

  /* ==================================================================== *
   * Learn（学新词）
   * ==================================================================== */
  function sessionParams(extra) {
    var p = {
      mode: 'learn',
      wordListId: S.currentWordListId,
      currentWordListId: S.currentWordListId,
      locale: 'zh',
      reviewWriting: S.settings.reviewWriting,
      reviewSize: S.settings.reviewSize,
      reviewMode: S.settings.reviewMode,
      learnOrder: S.settings.learnOrder,
    };
    Object.assign(p, extra || {});
    return p;
  }

  function startLearn() {
    S.screen = 'learn';
    S.learn = { loading: true };
    S.settingsPanel = false;
    render();
    var params = sessionParams({ mode: 'learn' });
    api.get('/api/study/session/v3', params).then(function (res) {
      if (res.status !== 200) {
        S.learn = { error: true, status: res.status, data: res.data };
        logLocal('warn', 'GET /api/study/session/v3 失败：' + res.status + ' ' + (res.data && res.data.code));
        render();
        return;
      }
      var data = res.data;
      // applyLoaded（mode==='learn'）：过滤缺 questionMeta / wordEntry 的题（L2024389–L2024416）
      var kept = data.questions.filter(function (q) {
        return data.questionMeta[q.id] !== undefined && data.wordEntries[data.questionMeta[q.id].wordId] !== undefined;
      });
      if (kept.length < data.questions.length) logLocal('warn', 'Learn items missing questionMeta / wordEntry, skipped');
      if (kept.length !== 0) data.questions = kept;
      if (!data.questions.length) {
        var reason = (data.meta && data.meta.learnEmptyReason) || 'no_items';
        if (reason === 'subscription_required' || reason === 'no_permission') {
          S.learn = { blocked: true, reason: reason, data: data };
          logLocal('learn', 'learn 阻断态：reason=' + reason + '（study-learn-blocked）');
        } else {
          S.learn = { empty: true, reason: reason, data: data };
          logLocal('learn', 'learn 空态：learnEmptyReason=' + reason);
        }
        render();
        return;
      }
      S.learn = {
        data: data,
        flow: Core.createLearnFlow(data.questions.map(function (q) { return q.id; })),
        reveal: false,
        revealed: false,
        submitted: false,
        result: null,
        answer: null,
        resultMap: {},
        settledKeys: {},
        inflight: [],
        failedPayloads: [],
        synced: 0,
        pending: 0,
        quotaReached: false,
        learnKind: null,
        favorites: {},
        brainwash: null,
        started: !S.mock.manualStart, // study-start-button 手动开始卡
        testStats: { total: 0, correct: 0 },
        startTs: Date.now(),
        questionStart: Date.now(),
      };
      logLocal('flow', 'createLearnFlow：items=' + S.learn.flow.items.length + '，studyGap=' + S.learn.flow.studyGap + '（学 2–3 张弹 1–2 题）');
      render();
    });
  }

  function learnCurrentQ() {
    var L = S.learn;
    if (!L || !L.flow || !L.flow.current) return null;
    return questionById(L.data, L.flow.current.itemId);
  }

  function ensureAnswer(ST, q) {
    if (!ST.answer || ST._answerFor !== q.id + '|' + (ST.answerEpoch || 0)) {
      ST.answer = Q.initAnswer(q);
      ST._answerFor = q.id + '|' + (ST.answerEpoch || 0);
    }
    return ST.answer;
  }

  function resetAnswer(ST) {
    ST.answer = null;
    ST._answerFor = null;
    ST.answerEpoch = (ST.answerEpoch || 0) + 1;
    ST.submitted = false;
    ST.result = null;
    ST.revealed = false;
  }

  function headerHtml(opts) {
    var pct = opts.progress == null ? null : Math.max(3, Math.min(100, Math.round(opts.progress)));
    return '<header class="topbar topbar-v2">' +
      (opts.back ? '<button class="round-btn" data-action="' + opts.back + '" aria-label="关闭 / 返回">✕</button>' : '<span class="round-btn ghost"></span>') +
      '<div class="topbar-pill" data-testid="session-progress">' +
      (pct == null ? '' : '<span class="pill-progress"><span class="pill-progress-bar" style="width:' + pct + '%"></span></span>') +
      '<span class="pill-title">' + esc(opts.title) + (opts.pillTitle ? ' ' + esc(opts.pillTitle) : '') + '</span>' +
      (opts.pillAction || '') +
      '</div>' +
      '<div class="topbar-actions">' + (opts.actions || '') + '</div>' +
      '</header>' +
      (opts.right ? '<div class="topbar-sub"><span class="sub-pill">' + esc(opts.right) + '</span></div>' : '');
  }

  /** 顶栏：在 pill 内的 ✓（标为已掌握 learn-mark-known）+ 右侧 ⚙（study-settings-button） */
  function topbarPillCheck(wordId) {
    return wordId
      ? '<button class="pill-check" data-action="suspend-word" data-testid="learn-mark-known" title="标为已掌握" aria-label="标为已掌握">✓</button>'
      : '';
  }
  function topbarGear() {
    return '<button class="round-btn" data-action="open-settings" data-testid="study-settings-button" title="学习设置" aria-label="学习设置">⚙</button>';
  }

  function learnHeader() {
    var L = S.learn;
    var right = '今日新词 ' + S.usage.used + '/' + S.usage.limit;
    var wordId = '';
    var pct = 0;
    if (L && L.flow && L.flow.current) {
      var meta = L.data.questionMeta[L.flow.current.itemId];
      wordId = meta ? meta.wordId : '';
      pct = Math.round((Core.learnFlowIntroducedCount(L.flow) / L.flow.items.length) * 100);
    }
    return headerHtml({
      title: '学新词',
      pillTitle: L && L.flow && L.flow.current ? '第 ' + Math.min(L.flow.items.length, Core.learnFlowIntroducedCount(L.flow)) + '/' + L.flow.items.length + ' 项' : '',
      right: right,
      back: 'exit-learn',
      pillAction: topbarPillCheck(wordId),
      actions: topbarGear(),
      progress: pct,
    });
  }

  var CLASS_LABEL = { A: '高辅音', B: '中辅音', C: '低辅音' };
  var LIVEDEAD_LABEL = { live: '活', dead: '死' };

  /** 学卡：浅绿 hero 卡 + 白卡（声调小卡 / 说明行 / 发音 chips / 释义骨架 / 例句） */
  function studyCardHtml() {
    var L = S.learn;
    var flow = L.flow;
    var revisit = !!S.revisit;
    var itemId = S.revisit || flow.current.itemId;
    var meta = L.data.questionMeta[itemId];
    var entry = L.data.wordEntries[meta.wordId];
    var sense = (entry.senses && entry.senses[0]) || { meaning: '', partOfSpeech: '' };
    var introduced = Core.learnFlowIntroducedCount(flow);
    var total = flow.items.length;
    var pct = Math.max(4, Math.round((introduced / total) * 100));
    var remaining = flow.items.length - flow.nextNewIndex;
    var fav = !!L.favorites[meta.wordId];
    var tone = entry.tone || null;
    var toneLabel = tone ? (Core.TONE_LABELS[tone.tone] || '—') : '—';
    var toneNote = tone
      ? esc(entry.thai) + ' · ' + (CLASS_LABEL[tone.initialClass] || '—') + ' · ' +
        (tone.liveDead === 'live' ? '活音节' : '死音节') +
        (tone.vowelLength === 'long' ? '（长元音）' : '（短元音）') + ' · 调号 ' +
        esc(({ none: '无', 'mai-ek': '่', 'mai-tho': '้', 'mai-tri': '๊', 'mai-chattawa': '๋' })[tone.mark] || '无') +
        ' → ' + toneLabel
      : '声调数据缺失（mock wordEntries 未带 tone）';
    var sensesHtml = (entry.senses || []).map(function (sn, i) {
      return '<div class="sense-row"><span class="sense-idx">' + (i + 1) + '</span>' +
        '<span class="sense-pos">' + esc(sn.partOfSpeech || '') + '</span>' +
        '<span class="sense-mean">' + esc(sn.meaning) + '</span></div>';
    }).join('') || '<div class="sense-row"><span class="sense-mean">' + esc(sense.meaning) + '</span></div>';
    var skeleton = '<div class="skeleton-row"></div><div class="skeleton-row short"></div><div class="skeleton-row"></div>';
    return '' +
      '<div class="hero-card' + (revisit ? ' is-revisit' : '') + '">' +
      '  <button class="hero-star' + (fav ? ' is-on' : '') + '" data-action="learn-favorite" data-testid="learn-favorite" aria-label="收藏">' + (fav ? '★' : '☆') + '</button>' +
      '  <div class="hero-thai" data-testid="learn-word-thai">' + esc(entry.thai) + '</div>' +
      '  <div class="hero-ipa">[' + esc(entry.ipa || '') + ']</div>' +
      '</div>' +
      '<div class="card study-card-v2">' +
      '  <div class="tone-chip">' +
      '    <div class="tone-chip-label">' + esc(toneLabel) + '</div>' +
      '    <div class="tone-chip-thai">' + esc(entry.thai) + '</div>' +
      '    <div class="tone-chip-ipa">' + esc(entry.ipa || '') + '</div>' +
      '    <div class="tone-chip-tags">' +
      (tone ? '<span class="tag tag-class">' + esc(tone.initialClass) + '</span><span class="tag tag-live">' + esc(LIVEDEAD_LABEL[tone.liveDead] || '活') + '</span>' : '') +
      '    </div>' +
      '  </div>' +
      '  <div class="tone-note">' + toneNote + '</div>' +
      '  <div class="audio-row">' +
      '    <button class="audio-btn" type="button" data-action="learn-play-word" data-testid="learn-play-word" data-audio="' + esc(entry.thai) + '">🔊 发音</button>' +
      '    <button class="audio-btn" type="button" data-action="learn-play-word-slow" data-testid="learn-play-word-slow">⏳ 慢速</button>' +
      '    <span class="audio-btn as-chip">👥 用户 2</span>' +
      '  </div>' +
      '  <div class="meaning-box-v2' + (L.reveal || revisit ? ' is-open' : '') + '">' +
      (L.reveal || revisit
        ? '<div class="meaning-list">' + sensesHtml + '</div>'
        : '<button class="reveal-box" data-action="learn-reveal">👁 点击查看释义</button>' + skeleton) +
      '  </div>' +
      '  <div class="example-block">' +
      '    <div class="example-label">例句</div>' +
      (entry.example && entry.example.thai
        ? '<div class="example-thai">' + esc(entry.example.thai) + '</div><div class="example-mean">' + esc(entry.example.translation || '') + '</div>'
        : '<div class="example-thai muted">（mock 未提供例句）</div>') +
      '  </div>' +
      '</div>' +
      (revisit ? '<div class="banner-hint">回看态：正在看本组词表里的词（learn-back-to-current）</div>' : '') +
      '<div class="quota-line">今日新词 ' + S.usage.used + '/' + S.usage.limit + ' · 本组还剩 ' + remaining + ' 张新卡' +
      (L.brainwash ? ' · 🔁 洗脑中…' : '') + '</div>' +
      '<div class="learn-extra">' +
      '  <button class="mini-chip" data-action="learn-words-sheet" data-testid="learn-session-words">☰ 词表</button>' +
      '  <button class="mini-chip' + (L.brainwash ? ' is-on' : '') + '" data-action="learn-brainwash" data-testid="learn-brainwash">🔁 ' + (L.brainwash ? '停止' : '洗脑') + '</button>' +
      '  <button class="mini-chip' + (L.reveal ? ' is-on' : '') + '" data-action="learn-reveal" data-testid="learn-reveal-chip">👁 释义</button>' +
      '  <button class="mini-chip" data-action="learn-shadow-sheet" data-testid="learn-shadowing-sheet">🎙 跟读</button>' +
      '  <button class="mini-chip" data-action="learn-detail-sheet" data-testid="learn-detail-sheet">ℹ 详情</button>' +
      '</div>' +
      (revisit
        ? '<div class="footer-buttons"><button class="btn-primary big" data-action="learn-back-to-current" data-testid="learn-back-to-current">返回当前词</button></div>'
        : '<div class="footer-buttons learn-footer">' +
          '  <button class="btn-ghost sm" data-action="learn-unknown" data-testid="learn-no-known">不认识</button>' +
          '  <button class="btn-outline sm" data-action="learn-known" data-testid="learn-known">认识</button>' +
          '  <button class="btn-primary big" data-action="learn-next" data-testid="feedback-continue-button">下一词</button>' +
          '</div>' +
          '<button class="btn-link skip-link" data-action="learn-skip" data-testid="study-skip-link">这题先跳过</button>') +
      '<div class="hint center">认识 → markLearnStudyKnown（removed，不进测验）；不认识 / 下一词 → completeLearnStudy（进测验池）</div>';
  }

  function questionCardHtml(ST, q, mode) {
    var ans = ST.answer;
    var card = Q.render(q, { answer: ans, submitted: ST.submitted, result: ST.result });
    var revealedBanner = '';
    if (!ST.submitted && ST.revealed && mode === 'learn' && CHOICE_TYPES.indexOf(q.type) !== -1) {
      // 看答案（learn.reveal）：只高亮正确选项，不判分
      card = card.replace('class="opt', 'class="opt').replace(/data-opt="([^"]+)"/g, function (m, id) {
        var o = q.options.filter(function (x) { return x.id === id; })[0];
        return m + (o && o.isCorrect ? ' data-hint="1"' : '');
      });
      revealedBanner = '<div class="banner-hint">已看答案（learn.reveal）：正确项已标出，仍需自己作答；答对仍按 option.isCorrect 计为正确</div>';
    }
    var single = Q.isSingleAttempt(q.type)
      ? '<div class="banner-single" data-testid="question-single-attempt">SINGLE_ATTEMPT 题型：只有一次作答机会（提交后不能改）</div>'
      : '';
    var fb = '';
    if (ST.submitted && ST.result) {
      fb = '<div class="feedback ' + (ST.result.isCorrect ? 'ok' : 'bad') + '" data-testid="feedback-drawer">' +
        '<div class="feedback-title" data-testid="' + (ST.result.isCorrect ? 'feedback-correct' : 'feedback-incorrect') + '">' +
        (ST.result.isCorrect ? '✓ 答对了' : '✗ 再看一眼') + '</div>' +
        (ST.result.correctText ? '<div class="feedback-correct">正确答案：<b>' + esc(ST.result.correctText) + '</b></div>' : '') +
        '<div class="feedback-detail">' + esc(ST.result.detail || '') + '</div>' +
        aiExplainHtml(ST, q, mode) +
        '</div>';
    }
    return revealedBanner + single + card + fb;
  }

  /** AiExplainCard（mod 8736）占位：点「解析」→ loading → result；mock 开关打开时走 error + 重试 */
  function aiExplainHtml(ST, q, mode) {
    var key = (mode || '') + '|' + q.id;
    var ex = S.aiExplain;
    var st = ex.key === key ? ex.status : 'idle';
    var body = '';
    if (st === 'idle') {
      body = '<button class="btn-link" data-action="ai-explain" data-testid="course-v3-ai-explain">解析（AiExplainCard）</button>';
    } else if (st === 'loading') {
      body = '<span class="hint" data-testid="course-v3-ai-explain-loading">AI 解析生成中…</span>';
    } else if (st === 'error') {
      body = '<span class="feedback-detail" data-testid="course-v3-ai-explain-error">解析失败（模拟）</span>' +
        '<button class="btn-link" data-action="ai-explain" data-testid="course-v3-ai-explain-retry">重试</button>';
    } else {
      body = '<div class="ai-explain" data-testid="course-v3-ai-explain-result">' + esc(ex.text) + '</div>';
    }
    return '<div class="explain-bar"><span class="explain-label">解析</span>' + body + '</div>';
  }

  function aiExplainText(q, res) {
    var head = '题型：' + (TYPE_LABELS[q.type] || q.type) + '（' + q.type + '）。';
    var body = res && res.correctText ? '正确答案：' + res.correctText + '。' : '';
    var extra = '';
    if (q.prompt && q.prompt.thai) extra = '题干泰文：' + q.prompt.thai + '。';
    else if (q.sentence) extra = '原句：' + q.sentence.thai + '。';
    else if (q.character) extra = '示范字母：' + q.character.letter + '。';
    else if (q.expected) extra = '预期答案：' + q.expected + '。';
    return head + extra + body + '判分规则：' + ((res && res.detail) || '') +
      '（原型占位解析；真实 App 走 AiExplainCard 接口，可重试）';
  }

  function quizFooterHtml(ST, q, mode) {
    var skip = '<button class="btn-link skip-link" data-action="' + (mode === 'learn' ? 'learn-skip' : 'review-skip') +
      '" data-testid="study-skip-link">这题先跳过</button>';
    if (ST.submitted) {
      var retry = '';
      if (ST.result && !ST.result.isCorrect && RETRYABLE_TYPES.indexOf(q.type) !== -1) {
        retry = '<button class="btn-ghost" data-action="' + (mode === 'learn' ? 'learn-retry' : 'review-retry') +
          '" data-testid="course-v3-boundary-retry">再试一次</button>';
      }
      return '<div class="footer-buttons">' + retry +
        '<button class="btn-primary" data-action="' + (mode === 'learn' ? 'learn-continue' : 'review-next') +
        '" data-testid="feedback-continue-button">' + (mode === 'learn' ? '继续' : '下一题') + '</button></div>';
    }
    var can = Q.canSubmit(q, ST.answer);
    var label = Q.submitLabel(q);
    if (!can && mode === 'learn' && CHOICE_TYPES.indexOf(q.type) !== -1 && !ST.revealed) {
      label = '看答案（learn.reveal）';
    }
    return '<div class="footer-buttons"><button class="btn-primary" data-action="' +
      (mode === 'learn' ? 'learn-submit' : 'review-submit') + '" data-testid="' +
      (mode === 'learn' ? 'study-learn-reveal' : 'course-v3-check-inactive') + '"' +
      (can ? '' : ' data-disabled="1"') + '>' + esc(label) + '</button></div>' + skip;
  }

  function learnHtml() {
    var L = S.learn;
    if (!L) return learnHeader() + '<div class="loading">…</div>';
    if (L.loading) {
      return learnHeader() + '<div class="loading"><div class="spinner"></div><div>加载题目中…<br><span class="hint mono">GET /api/study/session/v3?mode=learn</span></div></div>';
    }
    if (L.error) {
      return learnHeader() + '<div class="empty-state" data-testid="page-error">' +
        '<div class="empty-icon">⚠️</div><div class="empty-title">加载失败</div>' +
        '<div class="hint">GET /api/study/session/v3 返回 ' + L.status + '（' + esc((L.data && L.data.code) || '') + '）</div>' +
        '<button class="btn-primary" data-action="learn-reload" data-testid="page-error-retry">重试</button>' +
        '<button class="btn-link" data-action="home">返回首页</button></div>';
    }
    if (L.blocked) {
      return learnHeader() + '<div class="empty-state" data-testid="study-learn-blocked">' +
        '<div class="empty-icon">🔒</div>' +
        '<div class="empty-title">' + (L.reason === 'no_permission' ? '没有权限学习这本词书' : '这本词书需要订阅') + '</div>' +
        '<div class="hint">reason = ' + esc(L.reason) + '（阻断态，不是空态）</div>' +
        '<button class="btn-primary" data-action="empty-switch-wordbook" data-testid="study-learn-blocked-switch-wordbook">切换词书</button>' +
        '<button class="btn-link" data-action="home" data-testid="study-learn-blocked-back">返回首页</button></div>';
    }
    if (L.empty) {
      var r = L.reason;
      var extra = '';
      if (r === 'no_subscription') {
        extra = '<button class="btn-primary" data-action="browse-wordlists" data-testid="study-learn-empty-browse">浏览词书</button>';
      } else if (r === 'scope_uwe_only') {
        extra = '<button class="btn-primary" data-action="go-settings" data-testid="study-learn-empty-settings">去设置</button>';
      } else if (r === 'books_exhausted') {
        extra = '<button class="btn-primary" data-action="empty-switch-wordbook" data-testid="study-learn-empty-switch-wordbook">切换词书</button>';
      }
      return learnHeader() + '<div class="empty-state" data-testid="study-learn-empty">' +
        '<div class="empty-icon">📭</div><div class="empty-title">暂时没有新词可学</div>' +
        '<div class="hint">learnEmptyReason = ' + esc(r || '—') + '</div>' + extra +
        '<button class="btn-ghost" data-action="go-review-setup">去复习</button>' +
        '<button class="btn-link" data-action="home">回首页</button></div>';
    }
    if (!L.started) {
      return learnHeader() + '<div class="screen-body"><div class="card start-card" data-testid="study-entry">' +
        '<div class="card-title">本次会话已加载</div>' +
        '<div class="hint">' + L.data.questions.length + ' 张卡 · 学 2–3 张弹 1–2 题（随机会话）</div>' +
        '<button class="btn-primary big" data-action="start-study" data-testid="study-start-button">▶ 开始学习（study-start-button）</button>' +
        '<div class="hint">日志面板的 mock 开关「加载完先显示开始卡」打开时出现；默认直接进入第一张卡</div>' +
        '</div></div>';
    }
    var flow = L.flow;
    if (!flow.current) return learnCompleteHtml();
    // 回看态（词表里点了某个词）→ 无论当前是学卡还是测验，都渲染学卡
    if (S.revisit) return learnHeader() + '<div class="screen-body">' + studyCardHtml() + '</div>';
    var q = learnCurrentQ();
    if (flow.current.kind === 'study') {
      return learnHeader() + '<div class="screen-body">' + studyCardHtml() + '</div>';
    }
    ensureAnswer(L, q);
    var progressPct = Math.round((Core.learnFlowIntroducedCount(flow) / flow.items.length) * 100);
    return learnHeader() +
      '<div class="progress-row"><div class="progress"><div class="progress-bar" style="width:' + Math.max(4, progressPct) + '%"></div></div>' +
      '<div class="progress-text">' + Core.learnFlowIntroducedCount(flow) + '/' + flow.items.length + '</div></div>' +
      '<div class="quota-line">测验 · ' + (TYPE_LABELS[q.type] || q.type) + ' · 本词已错 ' + ((flow.wrongCount[q.id] || 0)) + '/3 次' +
      (flow.testQueue.length ? ' · 本块还有 ' + flow.testQueue.length + ' 题' : '') + '</div>' +
      '<div class="screen-body">' + questionCardHtml(L, q, 'learn') + quizFooterHtml(L, q, 'learn') + '</div>';
  }

  function handleLearnAnswer(isCorrect) {
    var L = S.learn;
    var spent = Date.now() - L.questionStart;
    if (L.flow.current && L.flow.current.kind === 'test') {
      // handleLearnAnswer（L2027082–L2027113）：只缓存结果，POST 发生在 handleLearnTestDone
      L.testResult = { correct: isCorrect, timeSpentMs: spent };
    }
    L.testStats.total++;
    if (isCorrect) L.testStats.correct++;
    logLocal('learn', 'handleLearnAnswer(isCorrect=' + isCorrect + ', timeSpent=' + spent + 'ms) → testResult 暂存（答错不上报）');
  }

  function handleLearnTestDone() {
    var L = S.learn;
    var st = L.flow;
    var step = st.current;
    var res = L.testResult || { correct: false, timeSpentMs: 0 };
    if (res.correct) {
      // ★ 只有答对才毕业上报（L2027659）
      var meta = L.data.questionMeta[step.itemId];
      var cardKey = Core.learnCardKey(meta);
      var payload = {
        wordId: meta.wordId,
        senseKey: meta.senseKey,
        isCorrect: (st.wrongCount[step.itemId] || 0) === 0, // ★ 一次都没错过才是 true（L2027674）
        timeSpentMs: res.timeSpentMs,
      };
      L.resultMap[cardKey] = payload;
      if (!L.settledKeys[cardKey]) {
        L.settledKeys[cardKey] = true;
        syncLearnGraduation(cardKey, payload);
      }
    } else {
      logLocal('learn', '测验答错 → 不上报；completeLearnTest(false) → wrongCount+1 → relearn，满 3 次 removed');
    }
    var next = Core.completeLearnTest(st, res.correct);
    logLocal('flow', 'completeLearnTest(correct=' + res.correct + ') → current=' + (next.current ? next.current.kind + ':' + next.current.itemId : 'null') +
      ' passed=' + next.passed.length + ' relearn=' + next.relearn.length + ' removed=' + next.removed.length);
    advanceLearn(next);
  }

  function syncLearnGraduation(cardKey, result) {
    var L = S.learn;
    var sessionId = L.data.session && L.data.session.id;
    if (!sessionId) return;
    var body = {
      sessionId: sessionId,
      globalWordId: result.wordId,
      isCorrect: result.isCorrect,
      timeSpent: result.timeSpentMs,
      isNewWord: true,
    };
    if (result.senseKey) body.senseKey = result.senseKey;
    var p = api.post('/api/study/session', body).then(function (res) {
      if (res.status === 200) {
        L.synced++;
        api.bumpUsage();
        S.usage = api.server.dailyUsage;
        logLocal('learn', '毕业成功：' + cardKey + ' → onSynced + invalidateDailyWordCache（今日已学 ' + S.usage.used + '）');
      } else if (res.status === 403 && res.data.code === 'DAILY_NEW_WORD_LIMIT_REACHED') {
        L.quotaReached = true;
        toast('今日新词额度已用完，本组到此结束', { duration: 6000 });
        finishLearn();
      } else if (res.status === 403 && res.data.code === 'LEARN_SESSION_EXPIRED') {
        toast('会话已过期，请重新开始', { duration: 5000 });
      } else if (res.status === 403 && res.data.code === 'SENSE_CARD_UNAVAILABLE') {
        logLocal('warn', 'SENSE_CARD_UNAVAILABLE：该义项卡不再可用，从待重试移除');
      } else {
        logLocal('warn', 'Learn graduation failed：' + cardKey + ' 进「待重试」');
        L.pending++;
        L.failedPayloads.push({ cardKey: cardKey, result: result });
      }
    });
    L.inflight.push(p);
    p.then(function () { L.inflight = L.inflight.filter(function (x) { return x !== p; }); render(); });
  }

  function advanceLearn(nextFlow) {
    var L = S.learn;
    if (nextFlow.current !== null) {
      L.flow = nextFlow;
      resetAnswer(L);
      L.reveal = false;
      L.testResult = null;
      L.questionStart = Date.now();
      render();
    } else {
      Promise.all(L.inflight).then(function () {
        finishLearn();
      });
    }
  }

  function finishLearn() {
    var L = S.learn;
    if (!L) return;
    L.completed = true;
    L.endTs = Date.now();
    S.screen = 'learn-complete';
    logLocal('learn', 'flow.current === null 且 inflight 全部落地 → trackSessionCompleted → 完成页');
    render();
  }

  function learnCompleteHtml() {
    var L = S.learn;
    var learned = L.synced;
    var total = L.testStats.total;
    var correct = L.testStats.correct;
    var acc = total ? Math.round((correct / total) * 100) : 0;
    var xp = Math.round(((L.endTs || Date.now()) - L.startTs) / 1000);
    return headerHtml({ title: '学新词', back: 'home', actions: topbarGear() }) +
      '<div class="screen-body">' +
      '<div class="result-card">' +
      '  <div class="result-emoji">🎉</div>' +
      '  <h2 class="result-title">本组完成！</h2>' +
      '  <div class="result-sub">本组学了 ' + learned + ' 项' + (L.quotaReached ? '（今日额度已用完）' : '') + '</div>' +
      '  <div class="result-grid">' +
      '    <div class="rg"><b>' + learned + '</b><span>本组学了</span></div>' +
      '    <div class="rg"><b>' + S.usage.used + '</b><span>今日已学</span></div>' +
      '    <div class="rg"><b>' + acc + '%</b><span>正确率（' + correct + '/' + total + '）</span></div>' +
      '    <div class="rg"><b>' + xp + '</b><span>XP（本地秒数）</span></div>' +
      '  </div>' +
      (L.failedPayloads && L.failedPayloads.length
        ? '<div class="banner-warn">' + L.failedPayloads.length + ' 项没储存成功（待重试）' +
          '<button class="btn-link" data-action="learn-retry-pending" data-testid="study-learn-retry-pending">重试储存</button></div>'
        : (L.pending ? '<div class="banner-warn">' + L.pending + ' 项没储存成功（待重试）</div>' : '')) +
      '  <div class="result-actions">' +
      '    <button class="btn-primary" data-action="learn-more" data-testid="study-learn-more">再学一组</button>' +
      '    <button class="btn-ghost" data-action="go-review-setup" data-testid="study-learn-go-review">去复习</button>' +
      '    <button class="btn-link" data-action="home" data-testid="study-learn-back-home">返回首页</button>' +
      '  </div>' +
      '  <div class="hint center">xpEarned = Math.round((now - startTs)/1000)，客户端本地算（L2031139）</div>' +
      '</div></div>';
  }

  /* ------------------------------------------------------------------ *
   * Learn 交互动作
   * ------------------------------------------------------------------ */
  function learnNextStep() {
    var L = S.learn;
    if (!L || !L.flow || L.flow.current.kind !== 'study') return;
    var next = Core.completeLearnStudy(L.flow);
    logLocal('flow', 'completeLearnStudy → studied=' + next.studied.length + ' awaitingTest=' + next.awaitingTest.length +
      ' studiedSinceTest=' + next.studiedSinceTest + '/' + next.studyGap + ' → ' + (next.current ? next.current.kind + ':' + next.current.itemId : 'null'));
    advanceLearn(next);
  }

  function learnKnown() {
    var L = S.learn;
    if (!L || !L.flow || L.flow.current.kind !== 'study') return;
    var meta = L.data.questionMeta[L.flow.current.itemId];
    var entry = L.data.wordEntries[meta.wordId];
    S.modal = { type: 'markKnown', thai: entry.thai, meaning: (entry.senses[0] || {}).meaning || '' };
    render();
  }

  function confirmLearnKnown() {
    var L = S.learn;
    S.modal = null;
    var itemId = L.flow.current.itemId;
    var next = Core.markLearnStudyKnown(L.flow);
    logLocal('flow', 'markLearnStudyKnown → removed 加入 ' + itemId + '（不进测验、不推进 studiedSinceTest）');
    advanceLearn(next);
    setTimeout(function () {
      if (!S.learn || S.screen !== 'learn') return;
      toast('已标记「认识」，本次不再测验这个词', {
        label: '撤销',
        action: 'learn-undo-known',
        duration: 6000,
      });
    }, 50);
    S._lastKnownItem = itemId;
  }

  function undoLearnKnown() {
    var L = S.learn;
    if (!L || !L.flow) return;
    var itemId = S._lastKnownItem;
    var next = Core.unmarkLearnStudyKnown(L.flow, itemId);
    if (next === L.flow) {
      logLocal('warn', 'unmarkLearnStudyKnown：current === null 或 removed 不含该 itemId → 原样返回');
      return;
    }
    logLocal('flow', 'unmarkLearnStudyKnown：从 removed 移除并压入 relearn');
    L.flow = next;
    resetAnswer(L);
    render();
  }

  /** 「不认识」（learnKind）→ 与「下一个」同路：进测验池 */
  function learnUnknown() {
    var L = S.learn;
    if (!L || !L.flow || L.flow.current.kind !== 'study') return;
    L.learnKind = 'unknown';
    logLocal('learn', 'handleLearnKnown(learnKind=unknown)：不认识 → completeLearnStudy（进测验池，learnKind 不上报）');
    learnNextStep();
  }

  /** 跳过（study-skip-link → slot132）：learn 学卡步 = 不认识；测验步 = 当作答错（不上报） */
  function learnSkip() {
    var L = S.learn;
    if (!L || !L.flow || !L.flow.current) return;
    if (L.flow.current.kind === 'study') {
      logLocal('learn', 'study-skip(reason=generic)：跳过这张学卡 → completeLearnStudy');
      learnNextStep();
      return;
    }
    var q = learnCurrentQ();
    var reason = q.type === 'meaning_to_writing' ? 'typing_skip' : 'generic';
    logLocal('learn', 'study-skip-link(reason=' + reason + ')：跳过 ' + q.id + ' → 当作答错（不上报）');
    L.testStats.total++;
    L.testResult = { correct: false, timeSpentMs: Date.now() - L.questionStart };
    handleLearnTestDone();
  }

  /** study-learn-retry-pending：重发未成功的 POST */
  function learnRetryPending() {
    var L = S.learn;
    if (!L || !L.failedPayloads || !L.failedPayloads.length) return;
    var list = L.failedPayloads.slice();
    L.failedPayloads = [];
    L.pending = 0;
    logLocal('learn', 'onRetryPending：重发 ' + list.length + ' 条未成功的毕业上报');
    list.forEach(function (item) { syncLearnGraduation(item.cardKey, item.result); });
    render();
  }

  /** 当前会话的词（顶栏「标为已掌握」用） */
  function currentSessionWord() {
    if (S.screen === 'learn' && S.learn && S.learn.flow && S.learn.flow.current) {
      var meta = S.learn.data.questionMeta[S.learn.flow.current.itemId];
      if (!meta) return null;
      var e = S.learn.data.wordEntries[meta.wordId] || { senses: [{}] };
      return { wordId: meta.wordId, thai: e.thai || '', meaning: (e.senses && e.senses[0] && e.senses[0].meaning) || '' };
    }
    if (S.screen === 'review' && S.review && S.review.questions && S.review.questions.length) {
      var q = reviewCurrentQ();
      if (!q) return null;
      var m2 = S.review.data.questionMeta[q.id];
      if (!m2) return null;
      var e2 = S.review.data.wordEntries[m2.wordId] || { senses: [{}] };
      return { wordId: m2.wordId, thai: e2.thai || '', meaning: (e2.senses && e2.senses[0] && e2.senses[0].meaning) || '' };
    }
    return null;
  }

  function suspendWord() {
    var w = currentSessionWord();
    if (!w) return;
    if (S.screen === 'learn') {
      // learn：先过 MarkKnownConfirmDialog（L2028966 → handleSuspend）
      S.modal = { type: 'suspend', word: w };
      render();
    } else {
      doSuspend(w);
    }
  }

  function doSuspend(w) {
    S.modal = null;
    api.put('/api/study/suspended-words/' + w.wordId, { suspended: true }).then(function () {
      logLocal('suspend', 'PUT /api/study/suspended-words/' + w.wordId + ' → handleSuspend：标为已掌握（挂起）');
      S._lastSuspend = w;
      toast('已把「' + w.thai + '」标为已掌握，不再出现在复习里', { label: '撤销', action: 'undo-suspend', duration: 6000 });
      render();
    });
  }

  function undoLastSuspend() {
    var w = S._lastSuspend;
    if (!w) return;
    api.put('/api/study/suspended-words/' + w.wordId, { suspended: false }).then(function () {
      logLocal('suspend', '撤销挂起：PUT /api/study/suspended-words/' + w.wordId + ' {suspended:false}');
      S._lastSuspend = null;
      toast('已撤销「已掌握」，这个词回到复习队列');
    });
  }

  /* ------------------------------------------------------------------ *
   * 学卡附加动作（词表 / 洗脑 / 跟读 / 收藏 / 详情）
   * ------------------------------------------------------------------ */
  function learnCurrentEntry() {
    var L = S.learn;
    if (!L || !L.flow || !L.flow.current) return null;
    var itemId = S.revisit || L.flow.current.itemId;
    var meta = L.data.questionMeta[itemId];
    if (!meta) return null;
    var e = L.data.wordEntries[meta.wordId];
    if (!e) return null;
    return { itemId: itemId, meta: meta, entry: e, sense: (e.senses && e.senses[0]) || {} };
  }

  function learnWordListHtml() {
    var L = S.learn;
    if (!L || !L.flow) return '';
    var rows = L.flow.items.map(function (qid, i) {
      var meta = L.data.questionMeta[qid];
      var e = L.data.wordEntries[meta.wordId] || { senses: [{}] };
      var state = L.flow.passed.indexOf(qid) !== -1 ? '已毕业'
        : L.flow.removed.indexOf(qid) !== -1 ? '已掌握/跳过'
          : L.flow.studied.indexOf(qid) !== -1 ? '已学待测' : '未学';
      return '<button class="word-row" data-action="revisit-word" data-qid="' + esc(qid) + '">' +
        '<span class="word-idx">' + (i + 1) + '</span>' +
        '<span class="word-thai">' + esc(e.thai) + '</span>' +
        '<span class="word-mean">' + esc((e.senses[0] || {}).meaning || '') + '</span>' +
        '<span class="word-state">' + esc(state) + '</span></button>';
    }).join('');
    return '<div class="modal-mask"><div class="modal sheet" data-testid="learn-session-words-sheet">' +
      '<div class="modal-title">本组词表（' + L.flow.items.length + '）</div>' +
      '<div class="word-list">' + rows + '</div>' +
      '<div class="hint">点任意词进入回看态（learn-back-to-current 返回当前词）</div>' +
      '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel">关闭</button></div></div></div>';
  }

  function learnDetailHtml() {
    var ctx = learnCurrentEntry();
    if (!ctx) return '';
    var e = ctx.entry;
    return '<div class="modal-mask"><div class="modal sheet" data-testid="learn-detail-sheet">' +
      '<div class="modal-title">义项详情</div>' +
      '<div class="thai-hero small">' + esc(e.thai) + '</div>' +
      '<div class="ipa">' + esc(e.ipa || '') + '</div>' +
      '<div class="zh-big">' + esc(ctx.sense.meaning || '') + '</div>' +
      '<div class="hint mono">wordId=' + esc(e.id) + ' · audioUrl=' + esc(e.audioUrl || '—') + '</div>' +
      '<div class="hint">senses 共 ' + ((e.senses && e.senses.length) || 0) + ' 个义项（原型只渲染第一个）</div>' +
      '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel">关闭</button></div></div></div>';
  }

  function learnShadowHtml() {
    var ctx = learnCurrentEntry();
    if (!ctx) return '';
    return '<div class="modal-mask"><div class="modal sheet" data-testid="learn-shadowing-sheet">' +
      '<div class="modal-title">跟读（LearnShadowCard）</div>' +
      '<div class="thai-big">' + esc(ctx.entry.thai) + '</div>' +
      '<div class="ipa">' + esc(ctx.sense.meaning || '') + '</div>' +
      '<button class="audio-btn" type="button" data-audio="' + esc(ctx.entry.thai) + '">🔊 听示范</button>' +
      '<button class="record-btn" type="button" data-action="shadow-record" data-testid="learn-shadowing-record">🎙 按住跟读（占位）</button>' +
      '<div class="hint">跟读打分在真实 App 走 LearnShadowHoldButton + 上传；原型只记录一次占位事件</div>' +
      '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel">关闭</button></div></div></div>';
  }

  /** 会话内学习设置面板（study-settings-popover / -sheet） */
  function settingsPanelHtml() {
    if (!S.settingsPanel) return '';
    var st = S.settings;
    var sizes = Core.REVIEW_SIZE_OPTIONS.map(function (v) {
      return '<button class="seg-btn' + (st.reviewSize === v ? ' is-on' : '') + '" data-action="set-review-size" data-value="' + v + '">' + v + ' 题</button>';
    }).join('');
    var modes = Core.REVIEW_MODE_OPTIONS.map(function (v) {
      return '<button class="seg-btn' + (st.reviewMode === v ? ' is-on' : '') + '" data-action="set-review-mode" data-value="' + v + '">' +
        (v === 'normal' ? '普通模式' : '刷题模式 · Pro') + '</button>';
    }).join('');
    return '<div class="modal-mask"><div class="modal settings-modal" data-testid="study-settings-popover">' +
      '<div class="modal-title">学习设置</div>' +
      '<div class="setting-row">' +
      '  <div class="setting-main"><div class="setting-label">复习包含书写题</div>' +
      '  <div class="hint">关闭后 query 追加 <code>reviewWriting=0</code></div></div>' +
      '  <button class="switch' + (st.reviewWriting ? ' is-on' : '') + '" data-action="toggle-review-writing" aria-label="reviewWriting"><span></span></button>' +
      '</div>' +
      '<div class="setting-row col"><div class="setting-main"><div class="setting-label">复习模式</div>' +
      '<div class="hint">normal：做完一组先练错题再结算；drill：到期的词一口气连完，错题穿插（重试上限 3）</div></div>' +
      '<div class="seg">' + modes + '</div></div>' +
      '<div class="setting-row col"><div class="setting-main"><div class="setting-label">每组题数</div>' +
      '<div class="hint">query 参数 reviewSize</div></div><div class="seg">' + sizes + '</div></div>' +
      (S.settingsDirty
        ? '<div class="banner-hint" data-testid="settings-next-round-notice">已保存 · 下一组生效</div>'
        : '<div class="hint">修改后只影响下一组题（会话内不改已拉取的队列）</div>') +
      '<div class="modal-actions"><button class="btn-primary" data-action="close-settings">完成</button></div>' +
      '</div></div>';
  }

  /* ==================================================================== *
   * Review（复习）
   * ==================================================================== */
  function reviewParams(extra) {
    var p = {
      mode: 'review',
      wordListId: S.currentWordListId,
      locale: 'zh',
      reviewWriting: S.settings.reviewWriting,
      reviewSize: S.settings.reviewSize,
      reviewMode: S.settings.reviewMode,
    };
    Object.assign(p, extra || {});
    return p;
  }

  function reviewSetupHtml() {
    var due = S.due == null ? 0 : S.due;
    var st = S.settings;
    var query = MockApi.buildSessionQuery(reviewParams({ retryNonce: null }));
    var sizes = Core.REVIEW_SIZE_OPTIONS.map(function (v) {
      return '<button class="seg-btn' + (st.reviewSize === v ? ' is-on' : '') + '" data-action="set-review-size" data-value="' + v + '">' + v + ' 题</button>';
    }).join('');
    var modes = Core.REVIEW_MODE_OPTIONS.map(function (v) {
      return '<button class="seg-btn' + (st.reviewMode === v ? ' is-on' : '') + '" data-action="set-review-mode" data-value="' + v + '">' +
        (v === 'normal' ? '普通模式' : '刷题模式 · Pro') + '</button>';
    }).join('');
    var wlOpts = S.wordLists.map(function (w) {
      return '<option value="' + esc(w.id) + '"' + (w.id === S.currentWordListId ? ' selected' : '') + '>' + esc(w.name) + '</option>';
    }).join('');

    return headerHtml({ title: '复习', back: 'home', actions: topbarGear() }) +
      '<div class="screen-body">' +
      '<div class="card due-card">' +
      '  <div class="due-count" data-stat="due">' + (S.due == null ? '—' : due) + '</div>' +
      '  <div class="due-caption">' + (due > 0 ? '个词到期待复习' : '今天没有要复习的') + '</div>' +
      '  <div class="hint">GET /api/study/due-count → 取响应 <code>count</code> 字段（不是 dueCount）</div>' +
      '</div>' +
      '<div class="card settings-card">' +
      '  <div class="card-title">复习设置（只进 query，不改本地算法）</div>' +
      '  <div class="setting-row">' +
      '    <div class="setting-main"><div class="setting-label">复习包含书写题</div>' +
      '    <div class="hint">复习时会出「看释义、用键盘打泰文」的题。关闭后 query 追加 <code>reviewWriting=0</code>，书写只在专项练习里练。修改从下一组题开始生效。</div></div>' +
      '    <button class="switch' + (st.reviewWriting ? ' is-on' : '') + '" data-action="toggle-review-writing" aria-label="reviewWriting"><span></span></button>' +
      '  </div>' +
      '  <div class="setting-row col">' +
      '    <div class="setting-main"><div class="setting-label">复习模式</div>' +
      '    <div class="hint">普通模式：每组做完先练错题、看结算。刷题模式（Pro）：到期的词一口气连完，中途不停，错题穿插在后面再出（重试上限 3）。</div></div>' +
      '    <div class="seg">' + modes + '</div>' +
      '  </div>' +
      '  <div class="setting-row col">' +
      '    <div class="setting-main"><div class="setting-label">每组题数</div>' +
      '    <div class="hint">对应 query 参数 <code>reviewSize</code>（服务端按它切题）。</div></div>' +
      '    <div class="seg">' + sizes + '</div>' +
      '  </div>' +
      '</div>' +
      '<div class="card query-card">' +
      '  <div class="field-label">下一次请求会是这样</div>' +
      '  <div class="mono query-preview">GET /api/study/session/v3?' + esc(query) + '</div>' +
      '  <div class="field-label">词书</div>' +
      '  <select id="wordListSelect" class="select">' + wlOpts + '</select>' +
      '</div>' +
      (due > 0
        ? '<button class="btn-primary big" data-action="start-review">开始复习（' + Math.min(due, Number(st.reviewSize)) + ' 题）</button>'
        : '<div class="empty-state small"><div class="empty-title">暂时没有到期的词</div>' +
          '<div class="hint">空到期态：study-review-empty-state · review.emptyTitle</div>' +
          '<button class="btn-primary" data-action="go-learn">去学新词</button>' +
          '<button class="btn-link" data-action="start-review">仍然开始（mock 会返回空队列 → 空态）</button></div>') +
      '</div>';
  }

  function startReview(extra) {
    S.screen = 'review';
    S.review = { loading: true };
    render();
    var nonce = (extra && extra.retryNonce) || Core.retryNonceNow();
    var params = reviewParams({ retryNonce: nonce });
    api.get('/api/study/session/v3', params).then(function (res) {
      if (res.status !== 200) {
        S.review = { error: true, status: res.status, data: res.data };
        logLocal('warn', 'GET /api/study/session/v3 失败：' + res.status + ' ' + (res.data && res.data.code));
        render();
        return;
      }
      var data = res.data;
      if (!data.questions.length) {
        S.review = { empty: true, data: data, reason: (data.meta && data.meta.reviewEmptyReason) || 'no_due' };
        S.screen = 'review-empty';
        render();
        return;
      }
      var isDrill = S.settings.reviewMode === 'drill';
      S.review = {
        data: data,
        questions: data.questions.slice(),
        index: 0,
        answer: null,
        submitted: false,
        result: null,
        score: { answered: 0, correct: 0 },
        wrongList: [],
        retryRound: 0,
        localRetryPrompt: false,
        pendingWrong: [],
        completed: false,
        drillQueue: isDrill ? Core.createDrillQueue() : null,
        isDrill: isDrill,
        chunks: 0,
        drillBusy: false,
        seenWordIds: new Set(),
        inflight: [],
        retryNonce: nonce,
        startTs: Date.now(),
        questionStart: Date.now(),
        exitAnswered: 0,
      };
      logLocal('review', 'applyLoaded：questions=' + data.questions.length + ' isDrill=' + isDrill +
        ' hasDueReview=' + !!(data.meta && data.meta.hasDueReview) + ' 题型轮转=' + data.questions.map(function (q) { return q.type; }).join(','));
      if (isDrill) logLocal('review', 'createDrillQueue() → {carry:[], retries:Map, exhausted:false}');
      render();
    });
  }

  function reviewCurrentQ() {
    var R = S.review;
    return R && R.questions ? R.questions[R.index] : null;
  }

  function reviewHeader(R) {
    var q = R && R.questions ? reviewCurrentQ() : null;
    var meta = q && R.data.questionMeta ? R.data.questionMeta[q.id] : null;
    var pct = R && R.questions && R.questions.length
      ? Math.round(((R.index + (R.submitted ? 1 : 0)) / R.questions.length) * 100) : 0;
    var rr = R && R.questions && R.questions.length ? (R.index + 1) + '/' + R.questions.length : '';
    return headerHtml({
      title: '复习',
      pillTitle: rr ? '第 ' + rr + ' 题' : '',
      right: '已答 ' + (R && R.score ? R.score.answered : 0) + ' 题',
      back: 'review-exit',
      pillAction: topbarPillCheck(meta ? meta.wordId : ''),
      actions: topbarGear(),
      progress: pct,
    });
  }

  function reviewHtml() {
    var R = S.review;
    if (!R) return headerHtml({ title: '复习', back: 'review-setup', actions: topbarGear() }) + '<div class="loading">…</div>';
    if (R.loading) {
      return headerHtml({ title: '复习', back: 'review-setup', actions: topbarGear() }) +
        '<div class="loading"><div class="spinner"></div><div>加载题目中…<br><span class="hint mono">GET /api/study/session/v3?mode=review</span></div></div>';
    }
    if (R.error) {
      return headerHtml({ title: '复习', back: 'review-setup', actions: topbarGear() }) +
        '<div class="empty-state" data-testid="study-drill-load-error-state">' +
        '<div class="empty-icon">⚠️</div><div class="empty-title">加载失败</div>' +
        '<div class="hint">GET /api/study/session/v3 返回 ' + R.status + '（' + esc((R.data && R.data.code) || '') + '）</div>' +
        '<button class="btn-primary" data-action="review-reload" data-testid="study-drill-load-error-state-retry">重试</button>' +
        '<button class="btn-link" data-action="home">返回首页</button></div>';
    }
    var q = reviewCurrentQ();
    if (!q) return reviewResultHtml();
    ensureAnswer(R, q);
    var total = R.questions.length;
    var pct = Math.round(((R.index + (R.submitted ? 1 : 0)) / total) * 100);
    var answeredLabel = '已答 ' + R.score.answered + ' 题';
    var roundLabel = R.retryRound > 0 ? '本地重练轮 ' + R.retryRound + '/3（不上报）' : '';
    var drillLabel = R.isDrill
      ? '刷题 · carry ' + R.drillQueue.carry.length + ' · retries ' + R.drillQueue.retries.size +
        (Core.isDrillRetry(R.drillQueue, q.id) ? ' · 本题是重试（不计分/不上报）' : '')
      : '';
    return reviewHeader(R) +
      '<div class="progress-row"><div class="progress"><div class="progress-bar" style="width:' + Math.max(3, pct) + '%"></div></div>' +
      '<div class="progress-text">' + (R.index + 1) + '/' + total + '</div></div>' +
      '<div class="quota-line">' + (TYPE_LABELS[q.type] || q.type) + (roundLabel ? ' · ' + roundLabel : '') + (drillLabel ? ' · ' + drillLabel : '') + '</div>' +
      '<div class="screen-body">' + questionCardHtml(R, q, 'review') + quizFooterHtml(R, q, 'review') + '</div>';
  }

  function reviewEmptyHtml() {
    var switchable = true;
    var wlOpts = S.wordLists.map(function (w) {
      return '<option value="' + esc(w.id) + '"' + (w.id === S.currentWordListId ? ' selected' : '') + '>' + esc(w.name) + '</option>';
    }).join('');
    var reason = (S.review && S.review.reason) || 'no_due';
    if (reason === 'question_type_unavailable') {
      // 专项空态（study-review-empty-change-question-type）
      return headerHtml({ title: '复习', back: 'home', actions: topbarGear() }) +
        '<div class="empty-state" data-testid="study-review-empty-state">' +
        '<div class="empty-icon">🎯</div>' +
        '<div class="empty-title">这个题型暂时没有可练的题</div>' +
        '<div class="hint">reviewEmptyReason = question_type_unavailable</div>' +
        '<button class="btn-primary" data-action="review-change-type" data-testid="study-review-empty-change-question-type">换题型</button>' +
        '<button class="btn-link" data-action="home">回首页</button></div>';
    }
    return headerHtml({ title: '复习', back: 'home', actions: topbarGear() }) +
      '<div class="empty-state" data-testid="study-review-empty-state">' +
      '<div class="empty-icon">📅</div>' +
      '<div class="empty-title">暂时没有到期的词</div>' +
      '<div class="hint">review.emptyTitle · 客户端没有「提前复习」（earlyReview 是死文案）</div>' +
      '<button class="btn-primary" data-action="go-learn" data-testid="study-review-go-learn">去学新词</button>' +
      (switchable ? '<select id="wordListSelect" class="select" data-testid="study-review-empty-switch-wordbook">' + wlOpts + '</select>' : '') +
      '<button class="btn-link" data-action="home" data-testid="session-empty-back">回首页</button>' +
      '</div>';
  }

  function handleReviewAnswer(isCorrect) {
    var R = S.review;
    var q = reviewCurrentQ();
    var timeSpent = Date.now() - R.questionStart;
    // 本地计分（drill 重试题不计分，L2026240）
    if (Core.countsTowardScore(R.drillQueue, q.id)) {
      R.score.answered++;
      if (isCorrect) R.score.correct++;
    }
    var prevQueue = R.drillQueue ? { carry: R.drillQueue.carry, exhausted: R.drillQueue.exhausted, retries: new Map(R.drillQueue.retries) } : null;
    if (S.drillGateFixed && R.drillQueue) {
      prevQueue.retries = new Map(R.drillQueue.retries); // 作答前快照
    } else if (R.drillQueue) {
      prevQueue = R.drillQueue; // 照抄原文：用已更新的队列判闸门
    }
    if (!isCorrect) {
      if (R.drillQueue) {
        R.drillQueue = Core.drillAnswerWrong(R.drillQueue, q.id);
        logLocal('drill', 'drillAnswerWrong(' + q.id + ') → retries=' + R.drillQueue.retries.get(q.id) + ' carry=' + R.drillQueue.carry.join(','));
      } else {
        R.wrongList = R.wrongList.concat([q]);
      }
    }
    // ⚠ 闸门③ 的判定时机：原文先 drillAnswerWrong 再判闸门（于是 drill 模式首次答错也会被拦）。
    //    drillGateFixed=true 时改用「作答前」的队列快照（修正版），便于对比两种行为。
    var gateQueue = prevQueue;
    var gate = Core.shouldSyncProgress({
      currentQuestion: q,
      retryRound: R.retryRound,
      drillQueue: gateQueue,
      questionMeta: R.data.questionMeta,
      sessionId: R.data.session.id,
      isCorrect: isCorrect,
      timeSpent: timeSpent,
    });
    if (gate.sync) {
      var p = api.post('/api/study/session', gate.payload).then(function (res) {
        if (res.status === 403 && res.data && res.data.code === 'SENSE_CARD_UNAVAILABLE') {
          toast(res.data.message || '义项不可用');
        }
      });
      R.inflight.push(p);
      p.then(function () { R.inflight = R.inflight.filter(function (x) { return x !== p; }); });
    } else {
      logLocal('gate', '四道闸门拦下上报：' + gate.gate + '（retryRound=' + R.retryRound +
        (R.drillQueue ? ', isDrillRetry=' + Core.isDrillRetry(R.drillQueue, q.id) : '') + '）');
    }
  }

  function reviewNext() {
    var R = S.review;
    resetAnswer(R);
    var next = R.index + 1;
    if (next < R.questions.length) {
      R.index = next;
      R.questionStart = Date.now();
      render();
      return;
    }
    // 片用完：drill → continueDrill（拉下一片）；normal → 组末决策
    if (R.drillQueue) { continueDrill(R.index); return; }
    handleRoundEnd();
  }

  function handleRoundEnd() {
    var R = S.review;
    var wrongQs = Core.filterWrongList(R.wrongList, R.data.questionMeta, R.seenWordIds);
    var decision = Core.reviewRoundDecision({ wrongCount: wrongQs.length, retryRound: R.retryRound });
    logLocal('review', 'handleRoundEnd(wrongQs=' + wrongQs.length + ', retryRound=' + R.retryRound + ') → ' + decision.action + '（' + decision.reason + '）');
    if (decision.action === 'complete') {
      finishReview(decision.reason);
      return;
    }
    if (decision.action === 'prompt') {
      R.localRetryPrompt = true;
      R.pendingWrong = wrongQs;
      S.modal = { type: 'roundEnd', wrongCount: wrongQs.length };
      render();
      return;
    }
    // action === 'retry'：自动进本地重练轮
    applyLocalRetry(wrongQs);
  }

  function applyLocalRetry(questions) {
    var R = S.review;
    var st = Core.localRetryState({ questions: questions, retryRound: R.retryRound });
    R.questions = st.questions;
    R.index = st.index;
    R.retryRound = st.retryRound;
    R.wrongList = [];
    R.localRetryPrompt = false;
    resetAnswer(R);
    R.questionStart = Date.now();
    S.modal = null;
    logLocal('review', 'localRetryState → 本地重练轮 retryRound=' + R.retryRound + '（不上报，不发 GET）');
    render();
  }

  function continueDrill(nextIndex) {
    var R = S.review;
    if (R.drillBusy) return;
    var q = R.drillQueue;
    if (!q || q.exhausted || S.settings.reviewMode !== 'drill') {
      finishReview('drill-exhausted');
      return;
    }
    R.drillBusy = true;
    render();
    Promise.all(R.inflight)
      .then(function () {
        return api.get('/api/study/session/v3', reviewParams({ retryNonce: R.retryNonce }));
      })
      .then(function (res) {
        var next = res.data;
        var hasMore = !!(next && next.meta && next.meta.hasDueReview && next.questions && next.questions.length > 0);
        var chunkQs = hasMore ? next.questions : [];
        var r = Core.drillNextChunk(R.drillQueue, chunkQs);
        R.drillQueue = r.state;
        logLocal('drill', 'drillNextChunk(nextIds=' + chunkQs.length + ') → append=' + r.append.length + ' exhausted=' + r.state.exhausted + ' carry 清空');
        if (hasMore) {
          Object.assign(R.data.questionMeta, next.questionMeta);
          Object.assign(R.data.wordEntries, next.wordEntries);
          Object.assign(R.data.audioIndex, next.audioIndex);
          R.data.vocabulary = (R.data.vocabulary || []).concat(next.vocabulary || []);
          R.data.session = next.session;
          R.chunks++;
        }
        var byId = {};
        R.questions.forEach(function (qq) { byId[qq.id] = qq; });
        var newQs = r.append.map(function (x) { return typeof x === 'string' ? byId[x] : x; }).filter(Boolean);
        newQs = Core.filterWrongList(newQs, R.data.questionMeta, R.seenWordIds);
        R.drillBusy = false;
        if (newQs.length) {
          R.questions = R.questions.concat(newQs);
          R.index = nextIndex + 1;
          resetAnswer(R);
          R.questionStart = Date.now();
          logLocal('drill', '续片成功：新题在前、错题穿插在后 → questions 现在 ' + R.questions.length + ' 题');
          render();
        } else {
          finishReview('drill-no-more');
        }
      })
      .catch(function (e) {
        R.drillBusy = false;
        logLocal('warn', 'continueDrill 失败：' + e);
        finishReview('drill-error');
      });
  }

  function finishReview(reason) {
    var R = S.review;
    R.completed = true;
    R.endTs = Date.now();
    R.completeReason = reason;
    S.screen = 'review-result';
    logLocal('review', 'trackSessionCompleted → 结算（' + reason + '）');
    render();
  }

  function reviewResultHtml() {
    var R = S.review;
    var answered = R.score.answered;
    var correct = R.score.correct;
    var wrong = answered - correct;
    var acc = answered ? Math.round((correct / answered) * 100) : 0;
    var xp = Math.round(((R.endTs || Date.now()) - R.startTs) / 1000);
    var title = R.retryRound > 0 ? '第一轮完成！' : (wrong === 0 ? '全部答对，继续保持！' : '第一轮完成！');
    return headerHtml({ title: '复习', back: 'home', actions: topbarGear() }) +
      '<div class="screen-body">' +
      '<div class="result-card" data-testid="session-round-complete">' +
      '  <div class="result-emoji">' + (wrong === 0 ? '🌟' : '🎯') + '</div>' +
      '  <h2 class="result-title">' + esc(title) + '</h2>' +
      '  <div class="result-grid">' +
      '    <div class="rg"><b>' + correct + '</b><span>正确</span></div>' +
      '    <div class="rg"><b>' + wrong + '</b><span>错误</span></div>' +
      '    <div class="rg"><b>' + acc + '%</b><span>正确率（' + correct + '/' + answered + '）</span></div>' +
      '    <div class="rg"><b>' + xp + '</b><span>XP（本地秒数）</span></div>' +
      '  </div>' +
      '  <div class="hint center">模式：' + (R.isDrill ? '刷题（drill）· 续片 ' + R.chunks + ' 次 · carry 剩余 ' + R.drillQueue.carry.length : '普通（normal）') +
      ' · 本地重练轮 ' + R.retryRound + '/3 · 结算原因 ' + esc(R.completeReason || '') + '</div>' +
      '  <div class="result-actions">' +
      '    <button class="btn-primary" data-action="review-retry-server">重练错题（新 retryNonce 重拉 session）</button>' +
      '    <button class="btn-ghost" data-action="review-end">结束学习</button>' +
      '  </div>' +
      '</div></div>';
  }

  /* ==================================================================== *
   * 弹窗 / toast
   * ==================================================================== */
  function modalHtml() {
    var m = S.modal;
    if (!m) return '';
    if (m.type === 'markKnown') {
      return '<div class="modal-mask"><div class="modal">' +
        '<div class="modal-title">标记为「认识」？</div>' +
        '<div class="modal-thai">' + esc(m.thai) + '</div>' +
        '<div class="modal-desc">标记后这个词本次会话不再测验（removed）。可以撤销，但撤销后会回到「重学」。<span class="hint">MarkKnownConfirmDialog</span></div>' +
        '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel">取消</button>' +
        '<button class="btn-primary" data-action="modal-confirm-known">确认认识</button></div>' +
        '</div></div>';
    }
    if (m.type === 'roundEnd') {
      return '<div class="modal-mask"><div class="modal">' +
        '<div class="modal-title">第一轮完成！</div>' +
        '<div class="modal-desc">有 <b>' + m.wrongCount + '</b> 道题答错了，是否重新练习？<span class="hint">roundComplete.wrongCount</span></div>' +
        '<div class="modal-actions"><button class="btn-ghost" data-action="modal-end-study">结束学习</button>' +
        '<button class="btn-primary" data-action="modal-retry-wrong">重练错题</button></div>' +
        '</div></div>';
    }
    if (m.type === 'exit') {
      var ctx = S.screen === 'learn' ? 'learn' : 'review';
      return '<div class="modal-mask"><div class="modal" data-testid="exit-confirm-modal">' +
        '<div class="modal-title">确认退出？</div>' +
        '<div class="modal-desc">退出后将结束本次学习并显示结算。当前学习进度将被保存为本次成绩。<span class="hint">study:exitModal</span></div>' +
        '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel" data-testid="exitModal.continue">继续学习</button>' +
        '<button class="btn-primary" data-action="modal-confirm-exit" data-testid="exitModal.exit" data-ctx="' + ctx + '">退出并结算</button></div>' +
        '</div></div>';
    }
    if (m.type === 'suspend') {
      return '<div class="modal-mask"><div class="modal" data-testid="mark-known-confirm-dialog">' +
        '<div class="modal-title">标为已掌握？</div>' +
        '<div class="modal-thai">' + esc(m.word.thai) + '</div>' +
        '<div class="modal-desc">“' + esc(m.word.meaning) + '” 会被挂起（PUT /api/study/suspended-words/' + esc(m.word.wordId) +
        '），之后不再出现在复习里。可以撤销。<span class="hint">suspend.markKnown / MarkKnownConfirmDialog</span></div>' +
        '<div class="modal-actions"><button class="btn-ghost" data-action="modal-cancel">取消</button>' +
        '<button class="btn-primary" data-action="modal-confirm-suspend">标为已掌握</button></div>' +
        '</div></div>';
    }
    if (m.type === 'words') return learnWordListHtml();
    if (m.type === 'detail') return learnDetailHtml();
    if (m.type === 'shadow') return learnShadowHtml();
    return '';
  }

  function toastHtml() {
    if (!S.toast) return '';
    return '<div class="toast">' + esc(S.toast.text) +
      (S.toast.action ? '<button class="toast-action" data-action="' + S.toast.action + '">' + esc(S.toast.label || '撤销') + '</button>' : '') +
      '</div>';
  }

  /* ==================================================================== *
   * 日志面板
   * ==================================================================== */
  function logEntryHtml(e) {
    if (e.local) {
      return '<div class="log-item local"><span class="log-badge log-' + esc(e.kind) + '">' + esc(e.kind) + '</span>' +
        '<span class="log-text">' + esc(e.text) + '</span><span class="log-time">' + esc(e.at) + '</span></div>';
    }
    var qs = '';
    if (e.path === '/api/study/session/v3' && e.query) qs = '?' + MockApi.buildSessionQuery(e.query);
    else if (e.query && Object.keys(e.query).length) {
      qs = '?' + Object.keys(e.query).map(function (k) { return k + '=' + e.query[k]; }).join('&');
    }
    var bodyHtml = e.body ? '<div class="log-body mono">body: ' + esc(JSON.stringify(e.body)) + '</div>' : '';
    var respSummary = '';
    if (e.data) {
      if (e.path === '/api/study/session/v3') {
        respSummary = 'session=' + (e.data.session && e.data.session.id) + ' · questions=' + (e.data.questions || []).length +
          ' · newWordsCount=' + (e.data.session && e.data.session.newWordsCount) + ' · reviewWordsCount=' + (e.data.session && e.data.session.reviewWordsCount) +
          ' · meta=' + JSON.stringify(e.data.meta);
      } else {
        respSummary = JSON.stringify(e.data).slice(0, 160);
      }
    }
    return '<div class="log-item">' +
      '<div class="log-line"><span class="log-badge ' + (e.method === 'GET' ? 'log-get' : 'log-post') + '">' + esc(e.method) + '</span>' +
      '<span class="log-path">' + esc(e.path + qs) + '</span>' +
      '<span class="log-status s' + e.status + '">' + e.status + '</span><span class="log-time">' + esc(e.at) + ' · ' + e.durationMs + 'ms</span></div>' +
      bodyHtml +
      (respSummary ? '<div class="log-resp mono">→ ' + esc(respSummary) + '</div>' : '') +
      '<details class="log-json"><summary>完整响应 JSON</summary><pre>' + esc(JSON.stringify(e.data, null, 2)) + '</pre></details>' +
      '</div>';
  }

  function logPanelHtml() {
    var entries = S.log.slice().reverse();
    var list = entries.length ? entries.map(logEntryHtml).join('')
      : '<div class="log-empty">还没有请求。点「学新词」或「复习」后这里会出现 GET /api/study/session/v3 与 POST /api/study/session 的记录。</div>';
    return '<div class="log-panel' + (S.logOpen ? ' is-open' : '') + '">' +
      '<div class="log-head"><b>网络 / 日志</b><span class="log-count" id="logBadge">' + S.log.length + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="mini-btn" data-action="clear-log">清空</button>' +
      '<button class="mini-btn" data-action="toggle-log">' + (S.logOpen ? '收起 ▾' : '展开 ▴') + '</button></div>' +
      '<div class="log-controls">' +
      '<label class="chk"><input type="checkbox" id="chkDueZero"' + (api.server.mockDueZero ? ' checked' : '') + '> 模拟 due=0（演示空到期态）</label>' +
      '<label class="chk"><input type="checkbox" id="chkQuota"' + (api.server.mockQuotaReached ? ' checked' : '') + '> 模拟 403 DAILY_NEW_WORD_LIMIT_REACHED（额度耗尽）</label>' +
      '<label class="chk"><input type="checkbox" id="chkGate"' + (S.drillGateFixed ? ' checked' : '') + '> drill 闸门③改用作答前的 retries 快照（修正版；默认关闭 = 照抄原文顺序）</label>' +
      '<label class="chk"><input type="checkbox" id="chkLoadErr"' + (api.server.mockLoadError ? ' checked' : '') + '> 模拟 GET session/v3 失败（500 → page-error-retry）</label>' +
      '<label class="chk"><input type="checkbox" id="chkAllTypes"' + (api.server.mockLearnAllTypes ? ' checked' : '') + '> Learn 也用全部 18 题型轮转</label>' +
      '<label class="chk"><input type="checkbox" id="chkManualStart"' + (S.mock.manualStart ? ' checked' : '') + '> 加载完先显示「开始学习」卡（study-start-button）</label>' +
      '<label class="chk"><input type="checkbox" id="chkAiFail"' + (S.mock.aiExplainFail ? ' checked' : '') + '> 模拟 AI 解析失败（AiExplainCard retry）</label>' +
      '<div class="chk-row"><span class="chk-label">Learn 空态/阻断态：</span>' +
      '<select id="selLearnEmpty" class="mini-select">' +
      ['off', 'books_exhausted', 'no_subscription', 'scope_uwe_only', 'subscription_required', 'no_permission'].map(function (v) {
        return '<option value="' + v + '"' + ((api.server.mockLearnEmptyReason || 'off') === v ? ' selected' : '') + '>' +
          ({ off: '关闭', books_exhausted: 'books_exhausted（切换词书）', no_subscription: 'no_subscription（浏览词书）', scope_uwe_only: 'scope_uwe_only（去设置）', subscription_required: '阻断：需要订阅', no_permission: '阻断：无权限' })[v] + '</option>';
      }).join('') +
      '</select></div>' +
      '</div>' +
      '<div class="log-list" id="logList">' + list + '</div>' +
      '</div>' +
      '<button class="log-fab" data-action="toggle-log">日志 <span class="fab-count">' + S.log.length + '</span></button>';
  }

  function renderLog() {
    var list = document.getElementById('logList');
    if (list) {
      var entries = S.log.slice().reverse();
      list.innerHTML = entries.length ? entries.map(logEntryHtml).join('')
        : '<div class="log-empty">还没有请求。</div>';
    }
    var badge = document.getElementById('logBadge');
    if (badge) badge.textContent = S.log.length;
    Array.prototype.forEach.call(document.querySelectorAll('.fab-count'), function (el) { el.textContent = S.log.length; });
  }

  /* ==================================================================== *
   * 渲染 + 绑定
   * ==================================================================== */
  function render() {
    var app = document.getElementById('app');
    if (!app) return;
    var inner = '';
    switch (S.screen) {
      case 'home': inner = homeHtml(); break;
      case 'learn': inner = learnHtml(); break;
      case 'learn-complete': inner = learnCompleteHtml(); break;
      case 'review-setup': inner = reviewSetupHtml(); break;
      case 'review': inner = reviewHtml(); break;
      case 'review-empty': inner = reviewEmptyHtml(); break;
      case 'review-result': inner = reviewResultHtml(); break;
      default: inner = homeHtml();
    }
    app.innerHTML = '<div class="phone"><div class="screen" id="screen">' + inner + '</div>' +
      modalHtml() + settingsPanelHtml() + toastHtml() + logPanelHtml() + '</div>';
    bindScreen();
    renderLog();
  }

  function bindScreen() {
    // 词书下拉
    var sel = document.getElementById('wordListSelect');
    if (sel) {
      sel.addEventListener('change', function () {
        var id = sel.value;
        api.put('/api/study/current-word-list', { wordListId: id }).then(function () {
          S.currentWordListId = id;
          api.control({ wordListId: id });
          if (S.screen === 'home') {
            refreshHome();
          } else {
            S.screen = 'review-setup';
            recomputeDue();
          }
        });
      });
    }
    // 发音按钮（.qcard 之外的，例如学卡上的）—— 卡内的由 STQuestions.bind 绑定
    Array.prototype.forEach.call(document.querySelectorAll('[data-audio]'), function (el) {
      if (el.closest && el.closest('.qcard')) return;
      el.addEventListener('click', function () { playAudio(el.getAttribute('data-audio')); });
    });
    // 题目卡绑定
    var card = document.querySelector('.qcard');
    if (card) {
      var ST = null, q = null, mode = null;
      if (S.screen === 'learn') { ST = S.learn; q = learnCurrentQ(); mode = 'learn'; }
      if (S.screen === 'review') { ST = S.review; q = reviewCurrentQ(); mode = 'review'; }
      if (ST && q) {
        var ans = ensureAnswer(ST, q);
        Q.bind(card, q, {
          answer: ans,
          submitted: ST.submitted,
          mode: mode,
          onUpdate: function () { render(); },
          onAudio: function (text) { playAudio(text); },
          onInput: function () { updatePrimaryButton(); },
          focusInput: false,
        });
        // 自动播放（audio_to_thai 的 prompt.autoPlay）
        if (!ST.submitted && q.type === 'audio_to_thai' && q.prompt && q.prompt.autoPlay && !ST._autoPlayed) {
          ST._autoPlayed = true;
          playAudio(q.prompt.audioText);
        }
      }
    }
    // 日志面板里的 mock 开关
    bindCheck('chkDueZero', function (v) { api.control({ mockDueZero: v }); refreshHome(); });
    bindCheck('chkQuota', function (v) { api.control({ mockQuotaReached: v }); render(); });
    bindCheck('chkGate', function (v) { S.drillGateFixed = v; render(); });
    bindCheck('chkLoadErr', function (v) { api.control({ mockLoadError: v }); render(); });
    bindCheck('chkAllTypes', function (v) { api.control({ mockLearnAllTypes: v }); render(); });
    bindCheck('chkManualStart', function (v) { S.mock.manualStart = v; render(); });
    bindCheck('chkAiFail', function (v) { S.mock.aiExplainFail = v; render(); });
    var selEmpty = document.getElementById('selLearnEmpty');
    if (selEmpty) {
      selEmpty.addEventListener('change', function () {
        api.control({ mockLearnEmptyReason: selEmpty.value });
        logLocal('mock', 'mockLearnEmptyReason = ' + selEmpty.value);
        render();
      });
    }

    // 已看答案的直接高亮（learn.reveal）
    if (S.screen === 'learn' && S.learn && S.learn.revealed) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-hint]'), function (el) { el.classList.add('is-correct'); });
    }
  }

  function bindCheck(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', function () { fn(el.checked); });
  }

  /** 写作/跟读输入时无需整屏重绘，只更新主按钮 disables 状态 */
  function updatePrimaryButton() {
    var btn = document.querySelector('.footer-buttons .btn-primary');
    var ST = S.screen === 'learn' ? S.learn : S.screen === 'review' ? S.review : null;
    var q = S.screen === 'learn' ? learnCurrentQ() : S.screen === 'review' ? reviewCurrentQ() : null;
    if (!btn || !ST || !q) return;
    if (Q.canSubmit(q, ST.answer)) btn.removeAttribute('data-disabled');
    else btn.setAttribute('data-disabled', '1');
  }

  function recomputeDue() {
    api.get('/api/study/due-count', { currentWordListId: S.currentWordListId }).then(function (r) {
      S.due = r.data.count;
      render();
    });
  }

  /* ==================================================================== *
   * 动作分发
   * ==================================================================== */
  function handleAction(a, el) {
    switch (a) {
      case 'home':
        S.screen = 'home';
        S.modal = null;
        refreshHome();
        break;
      case 'toggle-log':
        S.logOpen = !S.logOpen;
        render();
        break;
      case 'clear-log':
        S.log = [];
        render();
        break;
      case 'go-learn':
      case 'learn-more':
        startLearn();
        break;
      case 'go-review-setup':
        S.screen = 'review-setup';
        S.modal = null;
        render();
        refreshDueForSetup();
        break;
      case 'start-review':
        startReview();
        break;
      case 'exit-learn':
        S.modal = { type: 'exit' };
        render();
        break;
      case 'review-exit':
        if (S.review && S.review.score && S.review.score.answered > 0) {
          S.modal = { type: 'exit' };
          render();
        } else {
          S.screen = 'review-setup';
          render();
        }
        break;
      case 'modal-cancel':
        S.modal = null;
        render();
        break;
      case 'modal-confirm-known':
        confirmLearnKnown();
        break;
      case 'modal-confirm-suspend':
        if (S.modal && S.modal.word) doSuspend(S.modal.word); else S.modal = null;
        render();
        break;
      case 'suspend-word':
        suspendWord();
        break;
      case 'undo-suspend':
        S.toast = null;
        undoLastSuspend();
        break;
      case 'open-settings':
        S.settingsPanel = !S.settingsPanel;
        render();
        break;
      case 'close-settings':
        S.settingsPanel = false;
        render();
        break;
      case 'modal-retry-wrong':
        applyLocalRetry(S.review.pendingWrong || []);
        break;
      case 'modal-end-study':
        S.modal = null;
        if (S.review) { Core.endStudy(); finishReview('end-study'); }
        break;
      case 'modal-confirm-exit':
        S.modal = null;
        if (el.getAttribute('data-ctx') === 'learn') {
          if (S.learn) finishLearn();
        } else {
          if (S.review) finishReview('exit');
        }
        break;
      // ---- learn ----
      case 'start-study':
        S.mock.started = true;
        if (S.learn) { S.learn.started = true; S.learn.questionStart = Date.now(); }
        logLocal('learn', 'handleStart(study-start-button)：写计时起点、setStarted(true)、trackStudySessionStarted');
        render();
        break;
      case 'learn-reveal':
        S.learn.reveal = true;
        render();
        break;
      case 'learn-known':
        learnKnown();
        break;
      case 'learn-unknown':
        learnUnknown();
        break;
      case 'learn-skip':
        learnSkip();
        break;
      case 'learn-retry':
        if (S.learn) {
          logLocal('learn', 'handleRetry：清空本题作答，允许重答（' + (learnCurrentQ() || {}).type + ' 非 SINGLE_ATTEMPT）');
          resetAnswer(S.learn);
          render();
        }
        break;
      case 'learn-reload':
        startLearn();
        break;
      case 'learn-retry-pending':
        learnRetryPending();
        break;
      case 'learn-play-word':
        break; // data-audio 已由 bindScreen 的统一监听播放
      case 'learn-play-word-slow': {
        var ctxSlow = learnCurrentEntry();
        if (ctxSlow) playAudio(ctxSlow.entry.thai, true);
        break;
      }
      case 'learn-words-sheet':
        S.modal = { type: 'words' };
        render();
        break;
      case 'learn-detail-sheet':
        S.modal = { type: 'detail' };
        render();
        break;
      case 'learn-shadow-sheet':
        S.modal = { type: 'shadow' };
        render();
        break;
      case 'learn-brainwash':
        if (S.learn) {
          S.learn.brainwash = !S.learn.brainwash;
          logLocal('learn', S.learn.brainwash ? 'brainwash.start()：开始循环播放本组词（占位）' : 'brainwash.stop()：停止洗脑');
          toast(S.learn.brainwash ? '🔁 洗脑开始（原型只做状态切换）' : '已停止洗脑');
        }
        break;
      case 'learn-favorite': {
        var ctxFav = learnCurrentEntry();
        if (ctxFav && S.learn) {
          var wid = ctxFav.meta.wordId;
          S.learn.favorites[wid] = !S.learn.favorites[wid];
          logLocal('learn', (S.learn.favorites[wid] ? 'learn-favorite：收藏 ' : 'learn-unfavorite：取消收藏 ') + wid);
          toast(S.learn.favorites[wid] ? '已加入生词本' : '已从生词本移除');
        }
        break;
      }
      case 'revisit-word':
        S.modal = null;
        S.revisit = el.getAttribute('data-qid');
        logLocal('learn', 'learn-session-words-sheet → 回看 ' + S.revisit);
        render();
        break;
      case 'learn-back-to-current':
        S.revisit = null;
        logLocal('learn', 'learn-back-to-current：setRevisitEntry(null) → 回到当前词');
        render();
        break;
      case 'shadow-record':
        logLocal('learn', 'learn-shadowing-record：按住跟读（占位，不采集真实音频）');
        toast('🎙 跟读已记录（占位）');
        break;
      case 'ai-explain': {
        var qx = S.screen === 'learn' ? learnCurrentQ() : S.screen === 'review' ? reviewCurrentQ() : null;
        var STx = S.screen === 'learn' ? S.learn : S.screen === 'review' ? S.review : null;
        if (!qx || !STx) break;
        var exKey = (S.screen === 'learn' ? 'learn' : 'review') + '|' + qx.id;
        S.aiExplain = { key: exKey, status: 'loading', text: '' };
        render();
        setTimeout(function () {
          if (S.aiExplain.key !== exKey) return;
          if (S.mock.aiExplainFail) {
            S.aiExplain.status = 'error';
            logLocal('warn', 'AiExplainCard：解析失败（mock 开关）→ 显示重试');
          } else {
            S.aiExplain.status = 'result';
            S.aiExplain.text = aiExplainText(qx, STx.result);
            logLocal('ai', 'AiExplainCard：解析结果已生成（占位）');
          }
          render();
        }, 500);
        break;
      }
      case 'learn-undo-known':
        S.toast = null;
        undoLearnKnown();
        break;
      case 'learn-next':
        learnNextStep();
        break;
      case 'learn-submit':
        submitAnswer('learn');
        break;
      case 'learn-continue':
        handleLearnTestDone();
        break;
      // ---- review ----
      case 'review-submit':
        submitAnswer('review');
        break;
      case 'review-next':
        reviewNext();
        break;
      case 'review-skip':
        skipReviewQuestion();
        break;
      case 'review-retry':
        if (S.review) {
          logLocal('review', 'handleRetry：清空本题作答（' + (reviewCurrentQ() || {}).type + ' 非 SINGLE_ATTEMPT，可重答）');
          resetAnswer(S.review);
          render();
        }
        break;
      case 'review-reload':
        startReview({ retryNonce: (S.review && S.review.retryNonce) || null });
        break;
      case 'review-change-type':
        logLocal('review', 'study-review-empty-change-question-type → dismissTo /study/focus-practice（原型回首页）');
        S.screen = 'home';
        refreshHome();
        break;
      case 'review-retry-server':
        startReview({ retryNonce: Core.retryNonceNow() });
        break;
      case 'review-end':
        S.screen = 'home';
        refreshHome();
        break;
      // ---- settings ----
      case 'toggle-review-writing':
        S.settings.reviewWriting = !S.settings.reviewWriting;
        S.settingsDirty = true;
        logLocal('settings', 'reviewWriting = ' + S.settings.reviewWriting + '（下一组生效）');
        render();
        break;
      case 'set-review-size':
        if (Core.isReviewSizeOption(el.getAttribute('data-value'))) {
          S.settings.reviewSize = el.getAttribute('data-value');
          S.settingsDirty = true;
          logLocal('settings', 'reviewSize = ' + S.settings.reviewSize + '（下一组生效）');
          render();
        }
        break;
      case 'set-review-mode':
        if (Core.isReviewModeOption(el.getAttribute('data-value'))) {
          S.settings.reviewMode = el.getAttribute('data-value');
          S.settingsDirty = true;
          logLocal('settings', 'reviewMode = ' + S.settings.reviewMode + '（下一组生效）');
          render();
        }
        break;
      // ---- 空态 / 阻断态 ----
      case 'empty-switch-wordbook':
      case 'browse-wordlists': {
        var other = S.wordLists.filter(function (w) { return w.id !== S.currentWordListId; })[0];
        if (!other) {
          toast('没有可切换的词书');
          break;
        }
        S.currentWordListId = other.id;
        api.put('/api/study/current-word-list', { wordListId: other.id }).then(function () {
          api.control({ wordListId: other.id });
          logLocal('wordbook', '切换词书 → ' + other.id + '（WordbookSwitcher.open）');
          refreshHome().then(function () { startLearn(); });
        });
        break;
      }
      case 'go-settings':
        toast('📝 真实 App 会跳到 /settings/learning（原型占位）');
        logLocal('learn', 'study-learn-empty-settings → router.push(/settings/learning)');
        break;
      default:
        break;
    }
  }

  function refreshDueForSetup() {
    api.get('/api/study/due-count', { currentWordListId: S.currentWordListId }).then(function (r) {
      S.due = r.data.count;
      render();
    });
  }

  function submitAnswer(which) {
    var ST = which === 'learn' ? S.learn : S.review;
    var q = which === 'learn' ? learnCurrentQ() : reviewCurrentQ();
    if (!ST || !q || ST.submitted) return;
    if (!Q.canSubmit(q, ST.answer)) {
      // 选择题未选中 → learn 模式下等价于 onReveal（learn.reveal）
      if (which === 'learn' && CHOICE_TYPES.indexOf(q.type) !== -1) {
        ST.revealed = true;
        render();
      }
      return;
    }
    var res = Q.grade(q, ST.answer);
    ST.submitted = true;
    ST.result = res;
    if (which === 'learn') handleLearnAnswer(res.isCorrect);
    else handleReviewAnswer(res.isCorrect);
    render();
  }

  /** 跳过（slot132）：无 drill 队时把当前题压入 wrongList，然后与 handleNext 同一套轮次决策 */
  function skipReviewQuestion() {
    var R = S.review;
    var q = reviewCurrentQ();
    if (!R || !q) return;
    logLocal('review', 'skipQuestion：' + q.id + ' 压入 wrongList，不判分、不上报');
    if (!R.drillQueue) R.wrongList = R.wrongList.concat([q]);
    resetAnswer(R);
    var next = R.index + 1;
    if (R.drillQueue) { continueDrill(R.index); return; }
    if (next < R.questions.length) {
      R.index = next;
      R.questionStart = Date.now();
      render();
    } else {
      handleRoundEnd();
    }
  }

  /* ==================================================================== *
   * 启动
   * ==================================================================== */
  function boot() {
    api = MockApi.create({
      onLog: function (entry) { pushLog(entry); },
    });
    global.__api = api;
    global.__S = S;
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!t) return;
      if (t.getAttribute('data-disabled') === '1') {
        // 提交按钮禁用态：learn 选择题 → 看答案；其它 → 忽略
        var act = t.getAttribute('data-action');
        if (act === 'learn-submit' || act === 'review-submit') { submitAnswer(act === 'learn-submit' ? 'learn' : 'review'); }
        return;
      }
      handleAction(t.getAttribute('data-action'), t);
    });
    S.screen = 'home';
    render();
    api.get('/api/study/word-lists', {}).then(function (res) {
      S.wordLists = res.data.wordLists;
      S.currentWordListId = res.data.currentId;
      return refreshHome();
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  // Node 冒烟测试可拿到的内部对象（不触碰 DOM）
  global.STApp = { S: S, MockApi: MockApi, Core: Core, Q: Q, getApi: function () { return api; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
