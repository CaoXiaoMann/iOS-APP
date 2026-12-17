/* ============================================================================
 * questions.js — StudyThai.ai 原型 · 题型渲染 + 判分接线
 *
 * 对应 decomp/R6_types/QUESTION_TYPES.md 的 COURSE_V3_QUESTION_REGISTRY（18 型 → 11 组件）。
 * 本原型实现全部 18 型（大题卡渲染 + 交互 + 判分）：
 *   thai_to_meaning / meaning_to_thai / audio_to_thai / audio_to_tone /
 *   concept_choice / sentence_to_meaning            → ChoiceQuestion（6 个 choice 分支）
 *   dialogue_reply                                  → DialogueReplyQuestion（对话 + 选回复）
 *   meaning_to_writing                              → MeaningToWritingQuestion（看义打字）
 *   assemble_word / assemble_thai / assemble_audio  → AssembleQuestion（chip 拼装）
 *   sentence_cloze                                  → SentenceClozeQuestion
 *   tone_decision                                   → ToneDecisionQuestion（4 步定调）
 *   matching                                        → MatchingQuestionV3（SINGLE_ATTEMPT）
 *   word_boundary                                   → WordBoundaryQuestionV3（可重试）
 *   speech_repeat                                   → SpeechRepeatQuestion（录音占位，SINGLE_ATTEMPT）
 *   writing_check                                   → WritingCheckQuestion（Canvas 手写，占位判分，SINGLE_ATTEMPT）
 *   audio_to_number                                 → NumberInputQuestion（听音填数字）
 *
 * 判分一律走 STCore（grading.js 参考实现）：
 *   checkSelectionAnswer（信 option.isCorrect）/ checkWriteAnswer（归一化比较）/
 *   checkSyllableOrder / checkWordBoundary（数组严格相等）/ checkNumberAnswer /
 *   expectedToneV3 / isSpeechTextMatch / scoreWritingStrokes（原型占位）
 *
 * SINGLE_ATTEMPT_TYPES = ['matching','speech_repeat','tone_decision','writing_check']（mod 8729 L1938086）
 *   → 只允许提交一次，底栏按钮文案为「提交（仅一次机会）」，且没有「再试一次」。
 *   其它题型答错后（word_boundary / choice 类）可以「再试一次」。
 * ========================================================================== */
(function (global) {
  'use strict';

  var Core = global.STCore || (typeof require === 'function' ? require('./core.js') : null);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var TONE_STEPS = [
    { key: 'mark', title: '① 调号', options: [['none', '无调号'], ['mai-ek', '่ ไม้เอก'], ['mai-tho', '้ ไม้โท'], ['mai-tri', '๊ ไม้ตรี'], ['mai-chattawa', '๋ ไม้จัตวา']] },
    { key: 'initialClass', title: '② 辅音类', options: [['A', '高辅音类'], ['B', '中辅音类'], ['C', '低辅音类']] },
    { key: 'liveDead', title: '③ 音节死活', options: [['live', '活音节'], ['dead', '死音节']] },
    { key: 'vowelLength', title: '④ 元音长短', options: [['short', '短元音'], ['long', '长元音']] },
  ];

  /* ------------------------------------------------------------------ *
   * answer 初始状态 / 可提交判定 / 提交按钮文案
   * ------------------------------------------------------------------ */
  function initAnswer(q) {
    switch (q.type) {
      case 'thai_to_meaning':
      case 'meaning_to_thai':
      case 'audio_to_thai':
      case 'audio_to_tone':
      case 'concept_choice':
      case 'sentence_to_meaning':
      case 'dialogue_reply':
        return { selectedId: null };
      case 'meaning_to_writing':
        return { input: '' };
      case 'audio_to_number':
        return { input: '' };
      case 'assemble_word':
      case 'assemble_thai':
      case 'assemble_audio':
        return { chosen: [] }; // bank 下标数组
      case 'sentence_cloze':
        return { selectedId: null };
      case 'tone_decision':
        return { picks: {} };
      case 'matching':
        return { pairs: {}, activeLeft: null };
      case 'word_boundary':
        return { splits: [] }; // 切分点（gap 下标）
      case 'speech_repeat':
        return { spoken: '', simulated: true };
      case 'writing_check':
        return { strokes: [] }; // [{points:[{x,y}...]}]
      default:
        return {};
    }
  }

  /** mod 8729 L1938086–L1938090：只有一次作答机会的题型 */
  function isSingleAttempt(type) {
    return (Core.SINGLE_ATTEMPT_TYPES || []).indexOf(type) !== -1;
  }

  function canSubmit(q, ans) {
    switch (q.type) {
      case 'thai_to_meaning':
      case 'meaning_to_thai':
      case 'audio_to_thai':
      case 'audio_to_tone':
      case 'concept_choice':
      case 'sentence_to_meaning':
      case 'dialogue_reply':
      case 'sentence_cloze':
        return ans.selectedId != null;
      case 'meaning_to_writing':
      case 'audio_to_number':
        return String(ans.input || '').trim().length > 0;
      case 'assemble_word':
      case 'assemble_thai':
      case 'assemble_audio':
        return ans.chosen.length > 0;
      case 'tone_decision':
        return TONE_STEPS.every(function (s) { return !!ans.picks[s.key]; });
      case 'matching':
        return Object.keys(ans.pairs).length === q.pairs.length;
      case 'word_boundary':
        return ans.splits.length > 0;
      case 'speech_repeat':
        return String(ans.spoken || '').trim().length > 0;
      case 'writing_check':
        return Array.isArray(ans.strokes) && ans.strokes.length > 0;
      default:
        return true;
    }
  }

  function submitLabel(q) {
    if (isSingleAttempt(q.type)) return '提交（仅一次机会）';
    switch (q.type) {
      case 'meaning_to_writing':
      case 'audio_to_number':
      case 'assemble_word':
      case 'assemble_thai':
      case 'assemble_audio':
        return '提交';
      default:
        return '检查';
    }
  }

  /* ------------------------------------------------------------------ *
   * 判分（全部委托 STCore）
   * ------------------------------------------------------------------ */
  function splitSegments(clusters, splits) {
    // 用切分点把 clusters 拼成「词段」数组
    var segs = [];
    var cur = '';
    for (var i = 0; i < clusters.length; i++) {
      cur += clusters[i];
      if (splits.indexOf(i) !== -1 || i === clusters.length - 1) {
        segs.push(cur);
        cur = '';
      }
    }
    return segs;
  }

  function grade(q, ans) {
    switch (q.type) {
      case 'thai_to_meaning':
      case 'meaning_to_thai':
      case 'audio_to_thai':
      case 'audio_to_tone':
      case 'concept_choice':
      case 'sentence_to_meaning':
      case 'dialogue_reply': {
        var r = Core.checkSelectionAnswer(ans.selectedId, q.options); // ★ 信 option.isCorrect
        return {
          isCorrect: r.isCorrect,
          correctText: r.correctOption ? r.correctOption.text : '',
          detail: r.isCorrect ? '选项命中服务端 isCorrect' : '选项不是服务端的正确项',
        };
      }
      case 'meaning_to_writing': {
        var ok = Core.checkWriteAnswer(ans.input, q.expected);
        return {
          isCorrect: ok,
          correctText: q.expected,
          detail: 'checkWriteAnswer：归一化后严格相等（NFC + ◌ํา→ำ + 去零宽 + 空白折叠）',
        };
      }
      case 'audio_to_number': {
        var okN = Core.checkNumberAnswer(ans.input, q.expected);
        return {
          isCorrect: okN,
          correctText: String(q.expected),
          detail: 'NumberInputQuestion：typed === question.expected（严格相等，无容差）',
        };
      }
      case 'assemble_word':
      case 'assemble_thai':
      case 'assemble_audio': {
        var texts = ans.chosen.map(function (i) { return q.bank[i]; });
        var okS = Core.checkSyllableOrder(texts, q.pieces);
        return {
          isCorrect: okS,
          correctText: q.pieces.join(' · '),
          detail: 'handleSubmit → arraysEqual(chip 文本数组, question.pieces)（严格顺序相等）',
        };
      }
      case 'sentence_cloze': {
        var opt = q.options.filter(function (o) { return o.id === ans.selectedId; })[0];
        var okC = !!opt && opt.text === q.blank.thai; // §7.4：selectedText === blank.thai
        return {
          isCorrect: okC,
          correctText: q.blank.thai,
          detail: 'SentenceCloze：所选文本 === 空位泰文原文（严格字符串比较）',
        };
      }
      case 'tone_decision': {
        var derived = Core.expectedToneV3({
          mark: ans.picks.mark,
          liveDead: ans.picks.liveDead,
          initialClass: ans.picks.initialClass,
          vowelLength: ans.picks.vowelLength,
        });
        var okT = derived === q.decision.tone && TONE_STEPS.every(function (s) { return ans.picks[s.key] === q.decision[s.key]; });
        return {
          isCorrect: okT,
          correctText: Core.TONE_LABELS[q.decision.tone] + '（' + q.decision.tone + '）',
          detail: 'expectedToneV3(四步选择) → ' + (derived ? Core.TONE_LABELS[derived] : '不可判') +
            '；服务端目标调：' + Core.TONE_LABELS[q.decision.tone],
        };
      }
      case 'matching': {
        var allOk = q.pairs.every(function (p) { return ans.pairs[p.id] === p.id; });
        return {
          isCorrect: allOk,
          correctText: q.pairs.map(function (p) { return p.left + ' = ' + p.right; }).join('；'),
          detail: 'MatchingQuestionV3：全部配对命中才算对（SINGLE_ATTEMPT）',
        };
      }
      case 'word_boundary': {
        var segs = splitSegments(q.boundary.clusters, ans.splits);
        var okB = Core.checkWordBoundary(segs, q.boundary.correctSplit);
        return {
          isCorrect: okB,
          correctText: q.boundary.correctSplit.join(' / '),
          detail: 'checkWordBoundary：用户分词数组 vs boundary.correctSplit（严格相等）',
        };
      }
      case 'speech_repeat': {
        var okP = Core.isSpeechTextMatch(ans.spoken, q.expected);
        return {
          isCorrect: okP,
          correctText: q.expected,
          detail: 'isSpeechTextMatch：ASR 文本 normalizeForSpeech 后与 expected 严格相等（录音为占位）',
        };
      }
      case 'writing_check': {
        var sc = Core.scoreWritingStrokes(ans.strokes, q.character.letter);
        return {
          isCorrect: sc.isCorrect,
          correctText: q.character.letter + (q.character.name ? '（' + q.character.name + '）' : ''),
          detail: '原型用占位判分：笔画数 ' + sc.strokeCount + ' / 采样点 ' + sc.pointCount +
            ' → score ' + sc.score + '（真实 App 用 DTW + 角度/曲率剖面 scoreStroke）',
        };
      }
      default:
        return { isCorrect: false, correctText: '', detail: '未注册题型（真实 App 走 contractViolation）' };
    }
  }

  /* ------------------------------------------------------------------ *
   * 渲染
   * ------------------------------------------------------------------ */
  function audioBtn(text, label) {
    return '<button class="audio-btn" type="button" data-audio="' + esc(text) + '">🔊 ' + esc(label || '发音') + '</button>';
  }

  /** 绿色题干 hero 卡：类型标签 + 大标题 + 题干（对齐 photo_5F63402C） */
  function qhero(label, title, inner) {
    return '<div class="qhero">' +
      (label ? '<div class="qhero-label">' + esc(label) + '</div>' : '') +
      (title ? '<div class="qhero-title">' + esc(title) + '</div>' : '') +
      (inner || '') + '</div>';
  }

  function qheroAudioBtn(text, slow) {
    return '<div class="qhero-audio">' +
      '<button class="audio-btn" type="button" data-audio="' + esc(text) + '" aria-label="播放发音">▶</button>' +
      (slow ? '<span class="slow-chip">⏳ ' + esc(slow) + '</span>' : '') +
      '</div>';
  }

  function optionsHtml(q, ans, submitted, result, lang, showNote) {
    return '<div class="options">' + q.options.map(function (o) {
      var cls = 'opt' + (lang === 'th' ? ' opt-th' : '');
      if (submitted) {
        if (o.isCorrect) cls += ' is-correct';
        else if (o.id === ans.selectedId) cls += ' is-wrong';
      } else if (o.id === ans.selectedId) {
        cls += ' is-selected';
      }
      return '<button type="button" class="' + cls + '" data-opt="' + esc(o.id) + '"' + (submitted ? ' disabled' : '') + '>' +
        esc(o.text) + (o.note ? '<span class="opt-note">' + esc(o.note) + '</span>' : (showNote ? '' : '')) + '</button>';
    }).join('') + '</div>';
  }

  /** AssembleQuestion（assemble_word / assemble_thai / assemble_audio 共用）：已选区 + chip 池 */
  function assembleParts(q, ans, submitted) {
    var chosenHtml = ans.chosen.map(function (bi, pos) {
      return '<button type="button" class="chip chip-chosen" data-remove="' + pos + '"' + (submitted ? ' disabled' : '') + '>' +
        esc(q.bank[bi]) + '</button>';
    }).join('') || '<span class="placeholder">点击下方词块按顺序拼出来</span>';
    var bankHtml = q.bank.map(function (piece, i) {
      var used = ans.chosen.indexOf(i) !== -1;
      return '<button type="button" class="chip' + (used ? ' chip-used' : '') + '" data-bank="' + i + '"' +
        (used || submitted ? ' disabled' : '') + '>' + esc(piece) + '</button>';
    }).join('');
    return '<div class="answer-area" data-testid="course-v3-assemble-answer-box">' + chosenHtml + '</div>' +
      '<div class="bank" data-testid="course-v3-assemble-bank">' + bankHtml + '</div>';
  }

  var RENDER = {
    thai_to_meaning: function (q, ans, submitted) {
      return qhero('看泰文选中文', '这个词是什么意思？',
        '<div class="qhero-thai">' + esc(q.prompt.thai) + '</div>' +
        (q.prompt.ipa ? '<div class="hero-ipa">[' + esc(q.prompt.ipa) + ']</div>' : '') +
        qheroAudioBtn(q.prompt.thai, '0.65×')) +
        '<div class="qlabel">选择正确的中文释义</div>' +
        optionsHtml(q, ans, submitted);
    },

    meaning_to_thai: function (q, ans, submitted) {
      return qhero('看中文选泰文', '用泰文怎么说？',
        '<div class="qhero-thai" style="font-family:inherit;font-size:32px">' + esc(q.prompt.meaning) + '</div>' +
        (q.prompt.pos ? '<div class="hero-ipa">' + esc(q.prompt.pos) + '</div>' : '')) +
        '<div class="qlabel">选择对应的泰文单词</div>' +
        optionsHtml(q, ans, submitted, null, 'th');
    },

    audio_to_thai: function (q, ans, submitted) {
      return qhero('听音选词', '你听到的是哪个词？', qheroAudioBtn(q.prompt.audioText, '0.65×')) +
        optionsHtml(q, ans, submitted, null, 'th');
    },

    meaning_to_writing: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="zh-big">' + esc(q.prompt.meaning) + '</div>' +
        '<div class="pos">' + esc(q.prompt.pos || '') + (q.prompt.ipa ? ' · ' + esc(q.prompt.ipa) : '') + '</div>' +
        '</div>' +
        '<div class="qlabel">用键盘打出泰文（' + q.expected.length + ' 个字符）</div>' +
        '<input class="write-input" id="writeInput" lang="th" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
        'placeholder="在此输入泰文…" value="' + esc(ans.input) + '"' + (submitted ? ' disabled' : '') + '>' +
        '<div class="hint mono" id="normPreview">normalizeThaiText：等待输入…</div>' +
        (submitted ? '' : '<div class="hint">判分：NFC + ◌ํา→ำ + 去零宽 + 空白折叠 + trim 后严格相等</div>');
    },

    assemble_word: function (q, ans, submitted) {
      return '<div class="prompt"><div class="zh-big">' + esc(q.prompt.meaning) + '</div>' +
        '<div class="hint">' + esc(q.prompt.hint || '') + '</div></div>' +
        assembleParts(q, ans, submitted);
    },

    sentence_cloze: function (q, ans, submitted) {
      var sel = q.options.filter(function (o) { return o.id === ans.selectedId; })[0];
      var sentence = q.sentence.thai.split('___').map(function (part, i, arr) {
        return esc(part) + (i < arr.length - 1 ? '<span class="blank">' + (sel ? esc(sel.text) : '＿＿') + '</span>' : '');
      }).join('');
      return '<div class="prompt"><div class="thai-sentence">' + sentence + '</div>' +
        '<div class="ipa">' + esc(q.sentence.translation) + '</div></div>' +
        '<div class="qlabel">选词填空</div>' +
        '<div class="options options-row">' + q.options.map(function (o) {
        var cls = 'opt opt-th';
        if (submitted) {
          if (o.text === q.blank.thai) cls += ' is-correct';
          else if (o.id === ans.selectedId) cls += ' is-wrong';
        } else if (o.id === ans.selectedId) cls += ' is-selected';
        return '<button type="button" class="' + cls + '" data-opt="' + esc(o.id) + '"' + (submitted ? ' disabled' : '') + '>' + esc(o.text) + '</button>';
      }).join('') + '</div>';
    },

    tone_decision: function (q, ans, submitted) {
      var steps = TONE_STEPS.map(function (step, si) {
        var chips = step.options.map(function (pair) {
          var val = pair[0], label = pair[1];
          var cls = 'chip';
          if (submitted) {
            if (val === q.decision[step.key]) cls += ' is-correct';
            else if (ans.picks[step.key] === val) cls += ' is-wrong';
          } else if (ans.picks[step.key] === val) cls += ' is-selected';
          return '<button type="button" class="' + cls + '" data-tone-step="' + step.key + '" data-value="' + val + '"' + (submitted ? ' disabled' : '') + '>' + esc(label) + '</button>';
        }).join('');
        return '<div class="tone-step"><div class="tone-step-title">' + esc(step.title) + '</div><div class="chips">' + chips + '</div></div>';
      }).join('');
      return '<div class="prompt">' +
        '<div class="thai-big">' + esc(q.prompt.thai) + '</div>' +
        '<div class="ipa">' + esc(q.prompt.meaning) + '</div>' + audioBtn(q.prompt.thai) +
        '</div>' +
        '<div class="qlabel">四步定调：调号 → 辅音类 → 死活音节 → 元音长短</div>' + steps;
    },

    matching: function (q, ans, submitted) {
      var byId = {};
      q.pairs.forEach(function (p) { byId[p.id] = p; });
      var matchedCount = 0;
      q.pairs.forEach(function (p) { if (ans.pairs[p.id] === p.id) matchedCount++; });
      var left = q.leftOrder.map(function (pid) {
        var p = byId[pid];
        var matched = ans.pairs[pid] === pid;
        var active = q.leftOrder.filter(function (x) { return ans.activeLeft === x; })[0] === pid;
        var cls = 'pair-item pair-left' + (matched ? ' is-paired' : '') + (active ? ' is-active' : '');
        return '<button type="button" class="' + cls + '" data-left="' + esc(pid) + '"' + (submitted || matched ? ' disabled' : '') + '>' +
          '<span class="pair-thai">' + esc(p.left) + '</span>' +
          (p.ipa ? '<span class="pair-ipa">' + esc(p.ipa) + '</span>' : '') +
          (matched
            ? '<span class="pair-spk">✓</span>'
            : '<span class="pair-spk" data-audio="' + esc(p.left) + '" role="button" aria-label="播放发音">🔊</span>') +
          '</button>';
      }).join('');
      var right = q.rightOrder.map(function (pid) {
        var p = byId[pid];
        var matched = ans.pairs[pid] === pid;
        var cls = 'pair-item pair-right' + (matched ? ' is-paired' : '');
        return '<button type="button" class="' + cls + '" data-right="' + esc(pid) + '"' + (submitted || matched || !ans.activeLeft ? ' disabled' : '') + '>' +
          esc(p.right) + (matched ? '<span class="pair-ok">✓</span>' : '') + '</button>';
      }).join('');
      return '<div class="match-hero">' +
          '<div class="match-label">连线匹配</div>' +
          '<div class="match-count">已配对 ' + matchedCount + '/' + q.pairs.length + '</div>' +
          '<div class="match-title">连一连：泰文配意思</div>' +
        '</div>' +
        '<div class="match-grid"><div class="match-col">' + left + '</div><div class="match-col">' + right + '</div></div>' +
        '<div class="match-foot"><div class="match-book">📗 ' + esc(q.bookName || '泰语 A1 · 入门') + '</div></div>';
    },

    word_boundary: function (q, ans, submitted) {
      var b = q.boundary;
      var parts = '';
      for (var i = 0; i < b.clusters.length; i++) {
        parts += '<span class="cluster">' + esc(b.clusters[i]) + '</span>';
        if (i < b.clusters.length - 1) {
          var on = ans.splits.indexOf(i) !== -1;
          parts += '<button type="button" class="gap' + (on ? ' is-split' : '') + '" data-gap="' + i + '"' + (submitted ? ' disabled' : '') + ' aria-label="切分点">' + (on ? '／' : '·') + '</button>';
        }
      }
      var segs = splitSegments(b.clusters, ans.splits);
      return '<div class="prompt"><div class="zh-big">切词 / 分词</div><div class="hint">' + esc(q.hint || '') + '</div></div>' +
        '<div class="boundary-text">' + parts + '</div>' +
        '<div class="hint mono" id="segPreview">当前分词：' + esc(segs.join(' / ')) + '</div>';
    },

    speech_repeat: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="zh-big">跟读</div>' +
        '<div class="thai-big">' + esc(q.expected) + '</div>' +
        '<div class="ipa">' + esc(q.prompt.meaning) + '</div>' +
        audioBtn(q.expected, '听示范') +
        '</div>' +
        '<div class="qlabel">按下录音（占位，不采集真实音频）</div>' +
        '<button type="button" class="record-btn' + (ans.simulated ? ' is-done' : '') + '" id="recordBtn"' + (submitted ? ' disabled' : '') + '>' +
        (ans.simulated ? '🎙 点这里重新模拟一次识别' : '🎙 按住说话') + '</button>' +
        '<div class="qlabel">模拟 ASR 识别结果（可改成错读来演示判错）</div>' +
        '<input class="write-input" id="speechInput" lang="th" autocomplete="off" spellcheck="false" value="' + esc(ans.spoken) + '"' + (submitted ? ' disabled' : '') + '>' +
        '<div class="hint">判分：isSpeechTextMatch → normalizeForSpeech 后严格相等</div>';
    },

    /* ---- 8 个补充题型 ---- */
    audio_to_tone: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="audio-hero">' + audioBtn(q.prompt.audioText, '播放发音') + '</div>' +
        '<div class="hint">听发音，选出这个词的声调（中 / 低 / 降 / 高 / 升）</div>' +
        '</div>' +
        '<div class="qlabel">选择声调</div>' +
        '<div class="options options-row tone-options">' + q.options.map(function (o) {
        var cls = 'opt opt-tone';
        if (submitted) {
          if (o.isCorrect) cls += ' is-correct';
          else if (o.id === ans.selectedId) cls += ' is-wrong';
        } else if (o.id === ans.selectedId) cls += ' is-selected';
        return '<button type="button" class="' + cls + '" data-opt="' + esc(o.id) + '"' + (submitted ? ' disabled' : '') + '>' + esc(o.text) + '</button>';
      }).join('') + '</div>';
    },

    concept_choice: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="zh-big">' + esc(q.prompt.concept) + '</div>' +
        '<div class="hint">' + esc(q.prompt.detail || '') + '</div>' +
        '</div>' +
        '<div class="qlabel">选一个正确的说法（选项带说明）</div>' +
        optionsHtml(q, ans, submitted, null, 'zh', true);
    },

    sentence_to_meaning: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="thai-sentence">' + esc(q.prompt.thai) + '</div>' +
        '<div class="ipa">' + esc(q.prompt.ipa || '') + '</div>' +
        audioBtn(q.prompt.thai) +
        '</div>' +
        '<div class="qlabel">这句话是什么意思？</div>' +
        optionsHtml(q, ans, submitted);
    },

    dialogue_reply: function (q, ans, submitted) {
      var hist = (q.dialogue || []).map(function (line) {
        return '<div class="dlg-line dlg-' + esc(line.speaker) + '">' +
          '<span class="dlg-who">' + esc(line.speaker) + '</span>' +
          '<span class="dlg-thai">' + esc(line.thai) + '</span>' +
          '<span class="dlg-mean">' + esc(line.meaning || '') + '</span></div>';
      }).join('');
      var stim = '<div class="dlg-line dlg-stim">' +
        '<span class="dlg-who">' + esc(q.stimulus.speaker) + '</span>' +
        '<span class="dlg-thai">' + esc(q.stimulus.thai) + '</span>' +
        '<span class="dlg-mean">' + esc(q.stimulus.meaning || '') + '</span>' +
        audioBtn(q.stimulus.thai) + '</div>';
      return '<div class="prompt">' +
        '<div class="zh-big">该你回复了</div>' +
        hist + stim +
        '</div>' +
        '<div class="qlabel">选出最合适的应答</div>' +
        optionsHtml(q, ans, submitted, null, 'th', true);
    },

    assemble_thai: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="zh-big">' + esc(q.prompt.meaning) + '</div>' +
        '<div class="hint">' + esc(q.prompt.hint || '点击词块，按顺序拼出泰文句子') + '</div>' +
        '</div>' + assembleParts(q, ans, submitted);
    },

    assemble_audio: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="audio-hero">' + audioBtn(q.prompt.audioText, '播放整句') + '</div>' +
        '<div class="hint">' + esc(q.prompt.hint || '听句子，按顺序拼出泰文句子') + '</div>' +
        '</div>' + assembleParts(q, ans, submitted);
    },

    writing_check: function (q, ans, submitted) {
      var n = (ans.strokes || []).length;
      return '<div class="prompt">' +
        '<div class="zh-big">在画布上写出这个泰文字母</div>' +
        '<div class="write-target">' + esc(q.character.letter) + '</div>' +
        '<div class="pos">' + esc(q.character.name || '') + '</div>' +
        '<div class="hint">' + esc(q.hint || '用手指在下面画，抬笔算一笔') + '</div>' +
        '</div>' +
        '<canvas id="writeCanvas" class="write-canvas" width="600" height="360"></canvas>' +
        '<div class="hint mono" id="strokePreview">已画 ' + n + ' 笔 · 原型用占位判分（有笔画 + 采样点够即算完成）</div>' +
        '<div class="row-inline"><button type="button" class="btn-link" id="writeClear"' + (submitted ? ' disabled' : '') + '>清空重画</button></div>';
    },

    audio_to_number: function (q, ans, submitted) {
      return '<div class="prompt">' +
        '<div class="audio-hero">' + audioBtn(q.prompt.audioText, '播放发音') + '</div>' +
        '<div class="hint">听泰语数字，填阿拉伯数字（' + esc(q.prompt.hint || '严格相等，无容差') + '）</div>' +
        '</div>' +
        '<div class="qlabel">填入数字</div>' +
        '<input class="write-input" id="numberInput" inputmode="numeric" pattern="[0-9]*" autocomplete="off" ' +
        'placeholder="例如：5" value="' + esc(ans.input) + '"' + (submitted ? ' disabled' : '') + '>';
    },
  };

  /* ------------------------------------------------------------------ *
   * writing_check 手写画布（Canvas 笔画采集；判分走 Core.scoreWritingStrokes 占位）
   * ------------------------------------------------------------------ */
  function bindCanvas(card, q, ans, update) {
    var cv = card.querySelector('#writeCanvas');
    var clearBtn = card.querySelector('#writeClear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        ans.strokes = [];
        update();
      });
    }
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var cur = null;

    function drawStroke(points, color) {
      if (!points || !points.length) return;
      ctx.strokeStyle = color || '#0f766e';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      if (points.length === 1) ctx.lineTo(points[0].x + 0.1, points[0].y + 0.1);
      ctx.stroke();
    }

    function redraw() {
      ctx.clearRect(0, 0, W, H);
      // 淡淡的目标字母底稿（模拟 demo 字形）
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#0f172a';
      ctx.font = '220px "Noto Sans Thai", "Thonburi", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(q.character.letter, W / 2, H / 2);
      ctx.restore();
      (ans.strokes || []).forEach(function (s) { drawStroke(s.points, '#0f766e'); });
      if (cur) drawStroke(cur.points, '#f97316');
    }

    function pos(e) {
      var r = cv.getBoundingClientRect();
      var cx = (e.clientX - r.left) * (W / (r.width || W));
      var cy = (e.clientY - r.top) * (H / (r.height || H));
      return { x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10 };
    }

    function start(e) {
      cur = { points: [pos(e)] };
      if (cv.setPointerCapture && e.pointerId != null) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
      redraw();
    }
    function move(e) {
      if (!cur) return;
      cur.points.push(pos(e));
      redraw();
      if (e.cancelable) e.preventDefault();
    }
    function end() {
      if (!cur) return;
      if (cur.points.length) ans.strokes.push({ points: cur.points });
      cur = null;
      var prev = card.querySelector('#strokePreview');
      if (prev) prev.textContent = '已画 ' + ans.strokes.length + ' 笔 · 原型用占位判分（有笔画 + 采样点够即算完成）';
      update();
    }

    if (global.PointerEvent) {
      cv.addEventListener('pointerdown', function (e) { start(e); if (e.cancelable) e.preventDefault(); });
      cv.addEventListener('pointermove', move);
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('pointerleave', function () { if (cur) end(); });
    } else {
      // 老 WebView 兜底：touch + mouse
      cv.addEventListener('touchstart', function (e) { start(e.touches[0]); e.preventDefault(); }, { passive: false });
      cv.addEventListener('touchmove', function (e) { move(e.touches[0]); e.preventDefault(); }, { passive: false });
      cv.addEventListener('touchend', function (e) { end(); e.preventDefault(); }, { passive: false });
      cv.addEventListener('mousedown', start);
      cv.addEventListener('mousemove', move);
      cv.addEventListener('mouseup', end);
    }
    redraw();
  }

  /** 是否已注册题型组件。未注册 → 规格要求 contractViolation：不渲染、不上报 */
  function isRegistered(type) {
    return !!RENDER[type];
  }

  function render(q, opts) {
    var fn = RENDER[q.type];
    if (!fn) {
      // §4.1 / §9.6：未注册题型 contractViolation —— 不渲染占位，返回空串（调用方不上报）
      if (global.console && console.warn) console.warn('[contractViolation] 未注册题型：' + q.type);
      return '';
    }
    return '<div class="qcard" data-type="' + esc(q.type) + '" data-testid="course-v3-question-' + esc(q.type) + '">' + fn(q, opts.answer, !!opts.submitted) + '</div>';
  }

  /* ------------------------------------------------------------------ *
   * 事件绑定
   * ------------------------------------------------------------------ */
  function bind(card, q, opts) {
    var ans = opts.answer;
    var submitted = !!opts.submitted;
    var update = opts.onUpdate || function () {};
    var submit = opts.onSubmit || function () {};

    // 发音按钮（提交后也能听）
    Array.prototype.forEach.call(card.querySelectorAll('[data-audio]'), function (el) {
      el.addEventListener('click', function () { if (opts.onAudio) opts.onAudio(el.getAttribute('data-audio')); });
    });

    if (submitted) return;

    function optClick(sel) {
      Array.prototype.forEach.call(card.querySelectorAll(sel), function (el) {
        el.addEventListener('click', function () {
          var id = el.getAttribute('data-opt') || el.getAttribute('data-value');
          if (q.type === 'sentence_cloze' && el.hasAttribute('data-opt')) {
            ans.selectedId = id;
          } else {
            ans.selectedId = id;
          }
          update();
        });
      });
    }
    optClick('[data-opt]');

    if (q.type === 'meaning_to_writing') {
      var w = card.querySelector('#writeInput');
      var prev = card.querySelector('#normPreview');
      if (w) {
        w.addEventListener('input', function () {
          ans.input = w.value;
          if (prev) prev.textContent = 'normalizeThaiText → 「' + Core.normalizeThaiText(w.value) + '」';
          if (opts.onInput) opts.onInput(w.value);
        });
        if (opts.focusInput) { try { w.focus(); } catch (e) {} }
      }
    }

    if (q.type === 'audio_to_number') {
      var ni = card.querySelector('#numberInput');
      if (ni) {
        ni.addEventListener('input', function () {
          ans.input = ni.value.replace(/[^0-9]/g, '');
          if (ni.value !== ans.input) ni.value = ans.input;
          if (opts.onInput) opts.onInput(ni.value);
        });
        if (opts.focusInput) { try { ni.focus(); } catch (e) {} }
      }
    }

    if (q.type === 'writing_check') {
      bindCanvas(card, q, ans, update);
    }

    if (q.type === 'assemble_word' || q.type === 'assemble_thai' || q.type === 'assemble_audio') {
      Array.prototype.forEach.call(card.querySelectorAll('[data-bank]'), function (el) {
        el.addEventListener('click', function () {
          ans.chosen.push(Number(el.getAttribute('data-bank')));
          update();
        });
      });
      Array.prototype.forEach.call(card.querySelectorAll('[data-remove]'), function (el) {
        el.addEventListener('click', function () {
          ans.chosen.splice(Number(el.getAttribute('data-remove')), 1);
          update();
        });
      });
    }

    if (q.type === 'tone_decision') {
      Array.prototype.forEach.call(card.querySelectorAll('[data-tone-step]'), function (el) {
        el.addEventListener('click', function () {
          ans.picks[el.getAttribute('data-tone-step')] = el.getAttribute('data-value');
          update();
        });
      });
    }

    if (q.type === 'matching') {
      Array.prototype.forEach.call(card.querySelectorAll('[data-left]'), function (el) {
        el.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('.pair-spk')) return; // 只播发音，不选卡
          ans.activeLeft = el.getAttribute('data-left');
          update();
        });
      });
      Array.prototype.forEach.call(card.querySelectorAll('[data-right]'), function (el) {
        el.addEventListener('click', function () {
          if (!ans.activeLeft) return;
          var leftId = ans.activeLeft;
          // 选中右侧项 → 记录配对；右侧项 id 与左侧同源（同一 pair id）
          ans.pairs[leftId] = el.getAttribute('data-right');
          ans.activeLeft = null;
          update();
        });
      });
    }

    if (q.type === 'word_boundary') {
      Array.prototype.forEach.call(card.querySelectorAll('[data-gap]'), function (el) {
        el.addEventListener('click', function () {
          var gi = Number(el.getAttribute('data-gap'));
          var at = ans.splits.indexOf(gi);
          if (at === -1) ans.splits.push(gi); else ans.splits.splice(at, 1);
          ans.splits.sort(function (a, b) { return a - b; });
          update();
        });
      });
    }

    if (q.type === 'speech_repeat') {
      var sp = card.querySelector('#speechInput');
      var rb = card.querySelector('#recordBtn');
      if (sp) {
        sp.addEventListener('input', function () { ans.spoken = sp.value; if (opts.onInput) opts.onInput(sp.value); });
      }
      if (rb) {
        rb.addEventListener('click', function () {
          ans.simulated = false;
          var btn = rb;
          btn.classList.add('is-recording');
          btn.textContent = '● 录音中…（占位）';
          setTimeout(function () {
            // 占位 ASR：默认把"识别结果"填成正确文本，用户可以手动改成错读来演示判错
            ans.spoken = q.expected;
            ans.simulated = true;
            update();
          }, 900);
        });
      }
    }
    void submit;
  }

  var STQuestions = {
    TONE_STEPS: TONE_STEPS,
    isSingleAttempt: isSingleAttempt,
    isRegistered: isRegistered,
    initAnswer: initAnswer,
    canSubmit: canSubmit,
    submitLabel: submitLabel,
    grade: grade,
    render: render,
    bind: bind,
    splitSegments: splitSegments,
  };

  global.STQuestions = STQuestions;
  if (typeof module !== 'undefined' && module.exports) module.exports = STQuestions;
})(typeof globalThis !== 'undefined' ? globalThis : this);
