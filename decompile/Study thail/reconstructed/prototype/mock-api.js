/* ============================================================================
 * mock-api.js — StudyThai.ai 学习/复习重建原型 · Mock 服务端（零依赖）
 *
 * 复刻 decomp/R5_report/FINAL_REPORT.md §6.2 的 `/api/study/session/v3` 响应字段：
 *   session{id,newWordsCount,reviewWordsCount}
 *   questions[{id,type,...}]           / questionMeta[qid]{wordId,senseKey?,isNewWord,
 *   wordEntries[wordId]{id,thai,ipa,        appearanceCount,type}
 *     senses[],audioUrl?}
 *   vocabulary[]  / audioIndex{}  /  meta{hasDueReview,learnEmptyReason?}
 *
 * 以及：
 *   GET  /api/study/due-count          → {count}                 （FINAL_REPORT §5.3）
 *   GET  /api/study/daily-usage        → {used,limit,remaining,canStudy,isPro,learnedToday}
 *   GET  /api/study/word-lists         → {currentId, wordLists[]}
 *   PUT  /api/study/current-word-list  → {ok:true}
 *   POST /api/study/session            → {ok:true}               （不消费响应体）
 *
 * ⚠ 所有数据都是 mock；SRS（谁到期、每题的题型）在真实 App 里由服务端决定，
 *   这里用一个固定的「到期池」+ 题型轮转来模拟服务端行为。
 * ========================================================================== */
(function (global) {
  'use strict';

  var Core = global.STCore;
  if (!Core && typeof require === 'function') Core = require('./core.js');

  var LATENCY_MS = 120;

  /* ------------------------------------------------------------------ *
   * 词库（mock）
   * ------------------------------------------------------------------ */
  var WORDS = [
    { id: 'gw_001', thai: 'กิน', ipa: 'kin', meaning: '吃', pos: 'v.', pieces: ['กิน'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'B', vowelLength: 'long' } },
    { id: 'gw_002', thai: 'ข้าว', ipa: 'khâao', meaning: '米饭', pos: 'n.', pieces: ['ข้าว'], senseKey: 'sense_rice',
      tone: { mark: 'mai-tho', liveDead: 'live', initialClass: 'A', vowelLength: 'long' } },
    { id: 'gw_003', thai: 'น้ำ', ipa: 'nám', meaning: '水', pos: 'n.', pieces: ['น้ำ'], senseKey: 'sense_water',
      tone: { mark: 'mai-tho', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_004', thai: 'ไป', ipa: 'pai', meaning: '去', pos: 'v.', pieces: ['ไป'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'B', vowelLength: 'long' } },
    { id: 'gw_005', thai: 'มา', ipa: 'maa', meaning: '来', pos: 'v.', pieces: ['มา'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_006', thai: 'บ้าน', ipa: 'bâan', meaning: '家', pos: 'n.', pieces: ['บ้าน'],
      tone: { mark: 'mai-tho', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_007', thai: 'มาก', ipa: 'mâak', meaning: '很 / 多', pos: 'adv.', pieces: ['มาก'],
      tone: { mark: 'mai-ek', liveDead: 'dead', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_008', thai: 'รัก', ipa: 'rák', meaning: '爱', pos: 'v.', pieces: ['รัก'],
      tone: { mark: 'none', liveDead: 'dead', initialClass: 'C', vowelLength: 'short' } },
    { id: 'gw_009', thai: 'เรียน', ipa: 'rian', meaning: '学习', pos: 'v.', pieces: ['เรียน'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_010', thai: 'ภาษาไทย', ipa: 'phaa-sǎa thai', meaning: '泰语', pos: 'n.', pieces: ['ภาษา', 'ไทย'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_011', thai: 'น้ำเปล่า', ipa: 'nám-plào', meaning: '白水 / 矿泉水', pos: 'n.', pieces: ['น้ำ', 'เปล่า'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_012', thai: 'ข้าวผัด', ipa: 'khâao-phàt', meaning: '炒饭', pos: 'n.', pieces: ['ข้าว', 'ผัด'],
      tone: { mark: 'mai-tho', liveDead: 'live', initialClass: 'A', vowelLength: 'long' } },
    { id: 'gw_013', thai: 'ตลาด', ipa: 'ta-làat', meaning: '市场', pos: 'n.', pieces: ['ตลาด'],
      tone: { mark: 'none', liveDead: 'dead', initialClass: 'B', vowelLength: 'long' } },
    { id: 'gw_014', thai: 'ขอบคุณ', ipa: 'khɔ̀ɔp-khun', meaning: '谢谢', pos: 'v.', pieces: ['ขอบ', 'คุณ'],
      tone: { mark: 'none', liveDead: 'dead', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_015', thai: 'หมู', ipa: 'mǔu', meaning: '猪 / 猪肉', pos: 'n.', pieces: ['หมู'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'A', vowelLength: 'long' } },
    { id: 'gw_016', thai: 'ไก่', ipa: 'kài', meaning: '鸡', pos: 'n.', pieces: ['ไก่'],
      tone: { mark: 'mai-ek', liveDead: 'live', initialClass: 'B', vowelLength: 'long' } },
    { id: 'gw_017', thai: 'ดี', ipa: 'dii', meaning: '好', pos: 'adj.', pieces: ['ดี'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'B', vowelLength: 'long' } },
    { id: 'gw_018', thai: 'คน', ipa: 'khon', meaning: '人', pos: 'n.', pieces: ['คน'],
      tone: { mark: 'none', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_019', thai: 'ห้องน้ำ', ipa: 'hɔ̂ŋ-nám', meaning: '洗手间', pos: 'n.', pieces: ['ห้อง', 'น้ำ'],
      tone: { mark: 'mai-tho', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
    { id: 'gw_020', thai: 'ผลไม้', ipa: 'phǒn-lá-mái', meaning: '水果', pos: 'n.', pieces: ['ผล', 'ไม้'],
      tone: { mark: 'mai-tri', liveDead: 'live', initialClass: 'C', vowelLength: 'long' } },
  ];

  var WORD_BY_ID = {};
  WORDS.forEach(function (w) { WORD_BY_ID[w.id] = w; });

  /** 额外素材池（句填空 / 词边界 / 跟读 / 连线） */
  var CLOZE_BANK = [
    { wordId: 'gw_001', sentence: 'ผม ___ ข้าว', translation: '我吃饭', blank: 'กิน', options: ['กิน', 'นอน', 'ไป'] },
    { wordId: 'gw_003', sentence: 'เขา ___ น้ำ', translation: '他喝水', blank: 'ดื่ม', options: ['ดื่ม', 'กิน', 'มา'] },
    { wordId: 'gw_004', sentence: 'ฉันจะ ___ ตลาด', translation: '我要去市场', blank: 'ไป', options: ['ไป', 'มา', 'นอน'] },
  ];

  var BOUNDARY_BANK = [
    { wordId: 'gw_011', text: 'น้ำเปล่าขวดใหญ่', clusters: ['น้ำ', 'เปล่า', 'ขวด', 'ใหญ่'], correctSplit: ['น้ำเปล่า', 'ขวด', 'ใหญ่'] },
    { wordId: 'gw_013', text: 'ไปตลาด', clusters: ['ไป', 'ต', 'ลาด'], correctSplit: ['ไป', 'ตลาด'] },
  ];

  var SPEECH_BANK = [
    { wordId: 'gw_014', expected: 'ขอบคุณครับ', meaning: '谢谢（男性说）' },
    { wordId: 'gw_002', expected: 'กินข้าว', meaning: '吃饭' },
    { wordId: 'gw_005', expected: 'สวัสดีครับ', meaning: '你好（男性说）' },
  ];

  /** 句子池（assemble_thai / assemble_audio / sentence_to_meaning） */
  var SENTENCE_BANK = [
    { wordId: 'gw_001', thai: 'ผมกินข้าว', ipa: 'phǒm kin khâao', translation: '我吃饭', pieces: ['ผม', 'กิน', 'ข้าว'] },
    { wordId: 'gw_004', thai: 'ฉันไปตลาด', ipa: 'chǎn pai ta-làat', translation: '我去市场', pieces: ['ฉัน', 'ไป', 'ตลาด'] },
    { wordId: 'gw_010', thai: 'ผมเรียนภาษาไทย', ipa: 'phǒm rian phaa-sǎa thai', translation: '我学泰语', pieces: ['ผม', 'เรียน', 'ภาษาไทย'] },
    { wordId: 'gw_014', thai: 'ขอบคุณมากครับ', ipa: 'khɔ̀ɔp-khun mâak khráp', translation: '非常感谢（男）', pieces: ['ขอบคุณ', 'มาก', 'ครับ'] },
    { wordId: 'gw_019', thai: 'ห้องน้ำอยู่ไหน', ipa: 'hɔ̂ŋ-nám yùu nǎi', translation: '洗手间在哪里？', pieces: ['ห้องน้ำ', 'อยู่', 'ไหน'] },
  ];

  /** 对话池（dialogue_reply：一段对话 + 选回复） */
  var DIALOGUE_BANK = [
    {
      wordId: 'gw_014',
      dialogue: [
        { speaker: 'A', thai: 'สวัสดีครับ', meaning: '你好（男）' },
        { speaker: 'B', thai: 'สวัสดีค่ะ', meaning: '你好（女）' },
      ],
      stimulus: { speaker: 'A', thai: 'สบายดีไหมครับ', meaning: '你还好吗？' },
      options: [
        { text: 'สบายดีครับ ขอบคุณ', note: '我很好，谢谢（男性回答）', isCorrect: true },
        { text: 'ขอบคุณมาก', note: '非常感谢（答非所问）', isCorrect: false },
        { text: 'ไม่เป็นไร', note: '没关系（用于回应道歉）', isCorrect: false },
        { text: 'ขอโทษครับ', note: '对不起', isCorrect: false },
      ],
    },
    {
      wordId: 'gw_001',
      dialogue: [
        { speaker: 'A', thai: 'คุณชื่ออะไร', meaning: '你叫什么名字？' },
        { speaker: 'B', thai: 'ผมชื่อสมชาย', meaning: '我叫宋猜' },
      ],
      stimulus: { speaker: 'A', thai: 'คุณกินข้าวหรือยัง', meaning: '你吃饭了吗？' },
      options: [
        { text: 'ยังเลยครับ', note: '还没呢（男性回答）', isCorrect: true },
        { text: 'ผมชื่อสมชาย', note: '我叫宋猜（重复介绍）', isCorrect: false },
        { text: 'สบายดีค่ะ', note: '我很好（女性回答，且答非所问）', isCorrect: false },
        { text: 'เท่าไหร่ครับ', note: '多少钱？（买东西时用）', isCorrect: false },
      ],
    },
    {
      wordId: 'gw_013',
      dialogue: [
        { speaker: 'A', thai: 'อันนี้เท่าไหร่ครับ', meaning: '这个多少钱？' },
        { speaker: 'B', thai: 'ห้าสิบบาทค่ะ', meaning: '五十泰铢' },
      ],
      stimulus: { speaker: 'A', thai: 'ขอบคุณครับ', meaning: '谢谢' },
      options: [
        { text: 'ไม่เป็นไรค่ะ', note: '不客气（女性回答）', isCorrect: true },
        { text: 'สบายดีไหมครับ', note: '你好吗？（打招呼）', isCorrect: false },
        { text: 'ผมชื่อสมชาย', note: '我叫宋猜', isCorrect: false },
        { text: 'กินข้าวหรือยัง', note: '吃饭了吗？', isCorrect: false },
      ],
    },
  ];

  /** 概念池（concept_choice：概念/语法题干 + 带说明的选项） */
  var CONCEPT_BANK = [
    {
      wordId: 'gw_014',
      concept: '句末的 ครับ / ค่ะ 是什么？',
      detail: '礼貌语气词（particle）',
      options: [
        { text: '句末的礼貌语气词', note: 'ครับ 男性说，ค่ะ 女性说，放句尾表礼貌', isCorrect: true },
        { text: '表示疑问的助词', note: '疑问用 ไหม / หรือ 等', isCorrect: false },
        { text: '表示过去时', note: '泰语没有时态屈折，用 แล้ว 等时间副词', isCorrect: false },
        { text: '名词复数标记', note: '泰语名词不标复数', isCorrect: false },
      ],
    },
    {
      wordId: 'gw_003',
      concept: '泰语的声调由什么决定？',
      detail: '拼写规则 → 声调',
      options: [
        { text: '辅音类别 + 调号 + 音节死活 + 元音长短', note: '四步定调，正是 tone_decision 的四个步骤', isCorrect: true },
        { text: '只由是否带调号决定', note: '无调号时还要看辅音类与死活音节', isCorrect: false },
        { text: '只由元音决定', note: '元音长短只影响部分情况（如低辅音死音节）', isCorrect: false },
        { text: '由词义决定', note: '词义与声调无关，同音不同调会变意思', isCorrect: false },
      ],
    },
    {
      wordId: 'gw_010',
      concept: '泰语句子的基本语序是？',
      detail: '相比中文',
      options: [
        { text: '主语 + 谓语 + 宾语（与中文相同）', note: 'ภาษาไทย 我学泰语 = ผม + เรียน + ภาษาไทย', isCorrect: true },
        { text: '主语 + 宾语 + 谓语', note: '这是日语/韩语语序', isCorrect: false },
        { text: '谓语 + 主语 + 宾语', note: '泰语不用倒装作基本语序', isCorrect: false },
        { text: '宾语在前、修饰语在前', note: '泰语修饰语在名词之后', isCorrect: false },
      ],
    },
  ];

  /** 数字池（audio_to_number：听音填数字） */
  var NUMBER_BANK = [
    { wordId: 'gw_001', thai: 'หนึ่ง', ipa: 'nɯ̀ŋ', digit: '1' },
    { wordId: 'gw_002', thai: 'สอง', ipa: 'sɔ̌ɔŋ', digit: '2' },
    { wordId: 'gw_003', thai: 'สาม', ipa: 'sǎam', digit: '3' },
    { wordId: 'gw_004', thai: 'สี่', ipa: 'sìi', digit: '4' },
    { wordId: 'gw_005', thai: 'ห้า', ipa: 'hâa', digit: '5' },
    { wordId: 'gw_006', thai: 'หก', ipa: 'hòk', digit: '6' },
    { wordId: 'gw_007', thai: 'เจ็ด', ipa: 'cèt', digit: '7' },
    { wordId: 'gw_008', thai: 'แปด', ipa: 'pɛ̀ɛt', digit: '8' },
    { wordId: 'gw_009', thai: 'เก้า', ipa: 'kâao', digit: '9' },
    { wordId: 'gw_010', thai: 'สิบ', ipa: 'sìp', digit: '10' },
  ];

  /** 手写池（writing_check：示范字母 = question.character.letter） */
  var WRITING_BANK = [
    { wordId: 'gw_016', letter: 'ก', name: 'ก ไก่（鸡）' },
    { wordId: 'gw_002', letter: 'ข', name: 'ข ไข่（蛋）' },
    { wordId: 'gw_001', letter: 'ค', name: 'ค ควาย（水牛）' },
    { wordId: 'gw_003', letter: 'น', name: 'น หนู（老鼠）' },
    { wordId: 'gw_005', letter: 'ม', name: 'ม ม้า（马）' },
    { wordId: 'gw_004', letter: 'ป', name: 'ป ปลา（鱼）' },
  ];

  /** mock 词书（2 本） */
  var LISTS = [
    { id: 'wl_travel', name: '旅行泰语 · 300 词', dueCount: 12,
      newWordIds: ['gw_001', 'gw_002', 'gw_003', 'gw_004', 'gw_010', 'gw_011'],
      dueWordIds: ['gw_001', 'gw_002', 'gw_003', 'gw_004', 'gw_005', 'gw_006', 'gw_007', 'gw_008', 'gw_009', 'gw_010', 'gw_011', 'gw_012'] },
    { id: 'wl_core', name: '泰语高频 · 1000 词', dueCount: 8,
      newWordIds: ['gw_005', 'gw_006', 'gw_007', 'gw_008', 'gw_012', 'gw_013'],
      dueWordIds: ['gw_005', 'gw_006', 'gw_007', 'gw_008', 'gw_009', 'gw_013', 'gw_015', 'gw_016'] },
  ];

  /** 学新词的测验题型（6 个新词各一种；真实 App 由服务端 question.type 决定） */
  var LEARN_TYPES = ['thai_to_meaning', 'meaning_to_thai', 'meaning_to_writing', 'assemble_word', 'audio_to_thai', 'tone_decision'];

  /**
   * 全部 18 种题型（COURSE_V3_QUESTION_REGISTRY，mod 8729 L1938056–1938085）。
   * 复习按 REVIEW_TYPES 轮转；每开一组新的 session 会换一个起点 → 「每次列表不同时轮转出现」。
   * LEARN_TYPES_ALL 只在 mock 开关「learn 用全部 18 题型」打开时使用。
   */
  var REVIEW_TYPES = [
    'thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'meaning_to_writing', 'assemble_word',
    'sentence_cloze', 'tone_decision', 'matching', 'word_boundary', 'speech_repeat',
    'audio_to_tone', 'concept_choice', 'sentence_to_meaning', 'dialogue_reply',
    'assemble_thai', 'assemble_audio', 'writing_check', 'audio_to_number',
  ];

  var LEARN_TYPES_ALL = [
    'thai_to_meaning', 'meaning_to_thai', 'meaning_to_writing', 'assemble_word', 'audio_to_thai', 'tone_decision',
    'audio_to_tone', 'concept_choice', 'sentence_to_meaning', 'dialogue_reply',
    'assemble_thai', 'assemble_audio', 'writing_check', 'audio_to_number',
    'sentence_cloze', 'word_boundary', 'speech_repeat', 'matching',
  ];

  /** ★ 18 型齐全性自检（测试与 README 用） */
  var ALL_18_TYPES = LEARN_TYPES_ALL.slice();

  var MULTISYLLABLES = WORDS.filter(function (w) { return w.pieces.length > 1; });

  /* ------------------------------------------------------------------ *
   * 小工具
   * ------------------------------------------------------------------ */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function shuffle(arr, rand) {
    rand = rand || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function makeOptions(correctText, wrongTexts) {
    var list = [{ text: correctText, isCorrect: true }];
    wrongTexts.forEach(function (t, i) { list.push({ text: t, isCorrect: false }); });
    // 选项 id 用 o1..o4（原文 option.id 由服务端下发，这里 mock 生成）
    return list.map(function (o, i) { return { id: 'o' + (i + 1), text: o.text, isCorrect: !!o.isCorrect }; });
  }

  function shuffleOptions(options, rand) {
    return shuffle(options, rand).map(function (o, i) {
      return { id: 'o' + (i + 1), text: o.text, isCorrect: o.isCorrect };
    });
  }

  /** 与 shuffleOptions 同，但保留选项上的额外字段（note：概念/对话题的说明文案） */
  function shuffleOptionsFull(options, rand) {
    return shuffle(options, rand).map(function (o, i) {
      var out = { id: 'o' + (i + 1), text: o.text, isCorrect: !!o.isCorrect };
      if (o.note) out.note = o.note;
      return out;
    });
  }

  function distractors(word, key, count) {
    var out = [];
    for (var i = 0; i < WORDS.length && out.length < count; i++) {
      var w = WORDS[(WORDS.indexOf(word) + 1 + i * 3) % WORDS.length];
      if (w.id !== word.id && out.indexOf(w[key]) === -1 && w[key] !== word[key]) out.push(w[key]);
    }
    return out;
  }

  function makeWordEntry(w) {
    return {
      id: w.id,
      thai: w.thai,
      ipa: w.ipa,
      senses: [{ key: 'default', meaning: w.meaning, partOfSpeech: w.pos }],
      audioUrl: 'mock://audio/' + w.id + '.mp3',
      // ★ 原型扩展（真实 wordEntries 里没有）：供学卡「声调小卡 + 说明行」使用
      tone: toneOf(w),
      example: { thai: '', translation: '' },
    };
  }

  function toneOf(w) {
    var tone = Core.expectedToneV3(w.tone) || 'mid';
    return {
      mark: w.tone.mark, liveDead: w.tone.liveDead, initialClass: w.tone.initialClass,
      vowelLength: w.tone.vowelLength, tone: tone,
    };
  }

  /* ------------------------------------------------------------------ *
   * 题目构造器（每种题型一个）
   * ------------------------------------------------------------------ */
  function baseQuestion(type, id, word, extra) {
    var q = { id: id, type: type, wordId: word.id };
    Object.assign(q, extra || {});
    return q;
  }

  function buildQuestion(type, word, idx, rand) {
    var id = 'q_' + word.id + '_' + type;
    switch (type) {
      case 'thai_to_meaning':
        return baseQuestion(type, id, word, {
          prompt: { thai: word.thai, ipa: word.ipa },
          options: shuffleOptions(makeOptions(word.meaning, distractors(word, 'meaning', 3)), rand),
        });
      case 'meaning_to_thai':
        return baseQuestion(type, id, word, {
          prompt: { meaning: word.meaning, pos: word.pos },
          options: shuffleOptions(makeOptions(word.thai, distractors(word, 'thai', 3)), rand),
        });
      case 'audio_to_thai':
        return baseQuestion(type, id, word, {
          prompt: { audioText: word.thai, autoPlay: true, meaningHidden: true },
          options: shuffleOptions(makeOptions(word.thai, distractors(word, 'thai', 3)), rand),
        });
      case 'meaning_to_writing':
        return baseQuestion(type, id, word, {
          prompt: { meaning: word.meaning, pos: word.pos, ipa: word.ipa },
          expected: word.thai,
          answerLength: word.thai.length,
        });
      case 'assemble_word': {
        var wrong = [];
        MULTISYLLABLES.forEach(function (m) {
          if (m.id !== word.id) m.pieces.forEach(function (p) { if (wrong.indexOf(p) === -1 && word.pieces.indexOf(p) === -1) wrong.push(p); });
        });
        var bank = shuffle(word.pieces.concat(shuffle(wrong, rand).slice(0, 2)), rand);
        return baseQuestion(type, id, word, {
          prompt: { meaning: word.meaning, hint: '点击音节块，按顺序拼出泰文单词' },
          pieces: word.pieces.slice(),
          bank: bank,
        });
      }
      case 'sentence_cloze': {
        var c = CLOZE_BANK[idx % CLOZE_BANK.length];
        var opts = shuffle(c.options, rand).map(function (t, i) { return { id: 'o' + (i + 1), text: t }; });
        return {
          id: 'q_cloze_' + idx, type: type, wordId: c.wordId,
          sentence: { thai: c.sentence, translation: c.translation },
          blank: { thai: c.blank },
          options: opts,
        };
      }
      case 'tone_decision':
        return baseQuestion(type, id, word, {
          prompt: { thai: word.thai, meaning: word.meaning },
          decision: toneOf(word),
        });
      case 'matching': {
        var pick = [];
        var start = idx % (WORDS.length - 4);
        for (var i = 0; i < 4; i++) pick.push(WORDS[(start + i) % WORDS.length]);
        return {
          id: 'q_match_' + idx, type: type, wordId: pick[0].id,
          pairs: pick.map(function (w, k) { return { id: 'p' + (k + 1), left: w.thai, right: w.meaning, ipa: w.ipa || '' }; }),
          leftOrder: shuffle(pick.map(function (w, k) { return 'p' + (k + 1); }), rand),
          rightOrder: shuffle(pick.map(function (w, k) { return 'p' + (k + 1); }), rand),
          solvedText: '全部配对正确',
          bookName: '泰语 A1 · 入门',
        };
      }
      case 'word_boundary': {
        var b = BOUNDARY_BANK[idx % BOUNDARY_BANK.length];
        return {
          id: 'q_boundary_' + idx, type: type, wordId: b.wordId,
          boundary: { text: b.text, clusters: b.clusters.slice(), correctSplit: b.correctSplit.slice() },
          hint: '在需要分词的位置点一下',
        };
      }
      case 'speech_repeat': {
        var s = SPEECH_BANK[idx % SPEECH_BANK.length];
        return {
          id: 'q_speech_' + idx, type: type, wordId: s.wordId,
          expected: s.expected,
          prompt: { meaning: s.meaning, thai: s.expected },
        };
      }

      /* ---- 8 个补充题型 ---- */
      case 'audio_to_tone': {
        var tn = toneOf(word);
        var toneKeys = ['mid', 'low', 'falling', 'high', 'rising'];
        var toneOpts = toneKeys.map(function (k) {
          return { text: Core.TONE_LABELS[k], isCorrect: k === tn.tone };
        });
        return baseQuestion(type, id, word, {
          prompt: { audioText: word.thai, autoPlay: true, meaningHidden: true },
          options: shuffleOptions(toneOpts, rand),
          tone: tn.tone,
        });
      }
      case 'concept_choice': {
        var cc = CONCEPT_BANK[idx % CONCEPT_BANK.length];
        return {
          id: 'q_concept_' + idx, type: type, wordId: cc.wordId,
          prompt: { concept: cc.concept, detail: cc.detail },
          options: shuffleOptionsFull(cc.options, rand),
        };
      }
      case 'sentence_to_meaning': {
        var sm = SENTENCE_BANK[idx % SENTENCE_BANK.length];
        var otherMeanings = SENTENCE_BANK.filter(function (x) { return x !== sm; })
          .map(function (x) { return x.translation; });
        return {
          id: 'q_sent2mean_' + idx, type: type, wordId: sm.wordId,
          prompt: { thai: sm.thai, ipa: sm.ipa },
          options: shuffleOptions(makeOptions(sm.translation, shuffle(otherMeanings, rand).slice(0, 3)), rand),
        };
      }
      case 'dialogue_reply': {
        var dl = DIALOGUE_BANK[idx % DIALOGUE_BANK.length];
        return {
          id: 'q_dialogue_' + idx, type: type, wordId: dl.wordId,
          dialogue: clone(dl.dialogue),
          stimulus: clone(dl.stimulus),
          options: shuffleOptionsFull(dl.options, rand),
        };
      }
      case 'assemble_thai': {
        var at = SENTENCE_BANK[idx % SENTENCE_BANK.length];
        var atExtra = [];
        SENTENCE_BANK.forEach(function (x) {
          if (x === at) return;
          x.pieces.forEach(function (p) { if (atExtra.indexOf(p) === -1 && at.pieces.indexOf(p) === -1) atExtra.push(p); });
        });
        return {
          id: 'q_asm_thai_' + idx, type: type, wordId: at.wordId,
          sentenceId: 'sent_' + (idx % SENTENCE_BANK.length),
          prompt: { meaning: at.translation, hint: '点击词块，按顺序拼出泰文句子' },
          pieces: at.pieces.slice(),
          bank: shuffle(at.pieces.concat(shuffle(atExtra, rand).slice(0, 2)), rand),
        };
      }
      case 'assemble_audio': {
        var aa = SENTENCE_BANK[idx % SENTENCE_BANK.length];
        var aaExtra = [];
        SENTENCE_BANK.forEach(function (x) {
          if (x === aa) return;
          x.pieces.forEach(function (p) { if (aaExtra.indexOf(p) === -1 && aa.pieces.indexOf(p) === -1) aaExtra.push(p); });
        });
        return {
          id: 'q_asm_audio_' + idx, type: type, wordId: aa.wordId,
          sentenceId: 'sent_' + (idx % SENTENCE_BANK.length),
          prompt: { audioText: aa.thai, autoPlay: true, hint: '听句子，按顺序拼出泰文句子' },
          pieces: aa.pieces.slice(),
          bank: shuffle(aa.pieces.concat(shuffle(aaExtra, rand).slice(0, 2)), rand),
        };
      }
      case 'writing_check': {
        var wb = WRITING_BANK[idx % WRITING_BANK.length];
        return {
          id: 'q_writing_' + idx, type: type, wordId: wb.wordId,
          character: { letter: wb.letter, name: wb.name },
          hint: '用手指在画布上写 ' + wb.letter + '（原型占位判分：有笔画 + 采样点够即算完成）',
        };
      }
      case 'audio_to_number': {
        var nb = NUMBER_BANK[idx % NUMBER_BANK.length];
        return {
          id: 'q_number_' + idx, type: type, wordId: nb.wordId,
          prompt: { audioText: nb.thai, autoPlay: true, ipa: nb.ipa },
          expected: nb.digit,
          hint: '严格相等，无容差',
        };
      }
      default:
        // 未注册题型（真实 App 里会 contractViolation）
        return { id: id, type: type, wordId: word.id, unsupported: true };
    }
  }

  function metaFor(q, isNewWord, appearanceCount) {
    var w = WORD_BY_ID[q.wordId];
    var meta = {
      wordId: q.wordId,
      isNewWord: !!isNewWord,
      appearanceCount: appearanceCount || 1,
      type: q.type,
    };
    if (w && w.senseKey) meta.senseKey = w.senseKey;
    return meta;
  }

  /* ------------------------------------------------------------------ *
   * 会话构造
   * ------------------------------------------------------------------ */
  function findList(id) {
    for (var i = 0; i < LISTS.length; i++) if (LISTS[i].id === id) return LISTS[i];
    return LISTS[0];
  }

  function pack(params, wl, questionList, metaObj, sessionCounts, metaExtra) {
    var wordEntries = {};
    var vocabulary = [];
    var audioIndex = {};
    questionList.forEach(function (q, i) {
      var w = WORD_BY_ID[q.wordId];
      if (!w) return;
      if (!wordEntries[w.id]) {
        wordEntries[w.id] = makeWordEntry(w);
        vocabulary.push({ globalWordId: w.id, thai: w.thai, ipa: w.ipa, meaning: w.meaning, wordListId: wl.id });
      }
      audioIndex[w.id] = i + 1;
    });
    return {
      session: {
        id: sessionCounts.id,
        newWordsCount: sessionCounts.newWordsCount,
        reviewWordsCount: sessionCounts.reviewWordsCount,
        wordListId: wl.id,
        mode: params.mode,
      },
      questions: questionList,
      questionMeta: metaObj,
      wordEntries: wordEntries,
      vocabulary: vocabulary,
      audioIndex: audioIndex,
      meta: Object.assign({ hasDueReview: false, learnEmptyReason: null }, metaExtra || {}),
    };
  }

  function buildLearnSession(params, wl, server) {
    var rand = params.__rand || Math.random;
    var ids = wl.newWordIds.slice();
    if (params.learnOrder === 'shuffle') ids = shuffle(ids, rand);
    var questions = [];
    var metaObj = {};
    if (server.mockLearnAllTypes) {
      server._learnSeq = (server._learnSeq || 0) + 1;
      server.learnTypeOffset = (server._learnSeq * 3) % LEARN_TYPES_ALL.length;
    }
    ids.forEach(function (id, i) {
      var w = WORD_BY_ID[id];
      var type = server.mockLearnAllTypes
        ? LEARN_TYPES_ALL[(i + (server.learnTypeOffset || 0)) % LEARN_TYPES_ALL.length]
        : LEARN_TYPES[i % LEARN_TYPES.length];
      // assemble_word 需要多音节词：按词库顺序挑一个带 pieces 的词替换（mock 的取巧处）
      if (type === 'assemble_word' && w.pieces.length < 2) w = MULTISYLLABLES[i % MULTISYLLABLES.length];
      var q = buildQuestion(type, w, i, rand);
      questions.push(q);
      metaObj[q.id] = metaFor(q, true, 1);
    });
    return pack(params, wl, questions, metaObj, {
      id: 'sess_learn_' + wl.id + '_' + Date.now(),
      newWordsCount: questions.length,
      reviewWordsCount: 0,
    }, { hasDueReview: false });
  }

  function buildReviewSession(params, wl, server) {
    var rand = params.__rand || Math.random;
    var size = Core.isReviewSizeOption(String(params.reviewSize)) ? Number(params.reviewSize) : Number(Core.DEFAULT_REVIEW_SIZE);
    var pool = wl.dueWordIds.slice();
    if (server.mockDueZero) pool = [];

    var slice, hasDueReview, cursor;
    if (params.reviewMode === 'drill') {
      var key = wl.id + '|' + (params.retryNonce || '0');
      if (!server.drillCursor || server.drillCursor.key !== key) server.drillCursor = { key: key, at: 0 };
      cursor = server.drillCursor.at;
      slice = pool.slice(cursor, cursor + size);
      server.drillCursor.at = cursor + slice.length;
      hasDueReview = server.drillCursor.at < pool.length;
    } else {
      cursor = 0;
      slice = pool.slice(0, size);
      hasDueReview = pool.length > slice.length;
    }

    var types = REVIEW_TYPES.filter(function (t) {
      return params.reviewWriting === '0' || params.reviewWriting === false ? t !== 'meaning_to_writing' : true;
    });
    // ★ 每组新 session 换一个题型轮转起点 → 每次列表不同时轮转出现（覆盖全部 18 型）
    var sessionKey = wl.id + '|' + size + '|' + params.reviewMode + '|' + (params.retryNonce || 'stream') + '|' + params.reviewWriting;
    if (server._lastReviewKey !== sessionKey) {
      server._lastReviewKey = sessionKey;
      server._reviewSeq = server._reviewSeq || 0;
      server.reviewTypeOffset = (server._reviewSeq * 7) % REVIEW_TYPES.length;
      server._reviewSeq++;
    }
    var typeOffset = server.reviewTypeOffset || 0;

    var questions = [];
    var metaObj = {};
    slice.forEach(function (wordId, i) {
      var type = types[(i + typeOffset) % types.length];
      var w = WORD_BY_ID[wordId];
      if (type === 'assemble_word' && (!w || w.pieces.length < 2)) {
        w = MULTISYLLABLES[(cursor + i) % MULTISYLLABLES.length];
      }
      var q = buildQuestion(type, w, cursor + i, rand);
      questions.push(q);
      metaObj[q.id] = metaFor(q, false, 1 + ((cursor + i) % 3));
    });

    return pack(params, wl, questions, metaObj, {
      id: 'sess_review_' + wl.id + '_' + (params.retryNonce || 'stream'),
      newWordsCount: 0,
      reviewWordsCount: questions.length,
    }, { hasDueReview: hasDueReview });
  }

  /* ------------------------------------------------------------------ *
   * query 构造（复刻 settingsQuery，FINAL_REPORT §4.4 / §5.4）
   * ------------------------------------------------------------------ */
  function buildSessionQuery(p) {
    var sp = new URLSearchParams();
    if (p.questionType) sp.set('questionType', p.questionType);
    if (p.wordListId) sp.set('wordListId', p.wordListId);
    if (p.mode) sp.set('mode', p.mode);
    sp.set('locale', p.locale || 'zh');
    var s = '';
    if (p.reviewWriting === false || p.reviewWriting === '0') s += '&reviewWriting=0';
    if (p.mode === 'review') {
      s += '&reviewSize=' + (p.reviewSize || Core.DEFAULT_REVIEW_SIZE);
      s += '&reviewMode=' + (p.reviewMode || Core.DEFAULT_REVIEW_MODE);
    }
    if (p.mode === 'learn') s += '&learnOrder=' + (p.learnOrder || Core.DEFAULT_LEARN_ORDER);
    // ★ retryNonce 不进 query：规格 §5.1 的 query 表没有它，它是路由参数 / remount key。
    //   mock 传输层仍拿 params.retryNonce 当「新会话实例」的标识（见 buildReviewSession）。
    if (!p.wordListId) s += '&currentWordListId=' + (p.currentWordListId || '');
    return sp.toString() + s;
  }

  /* ------------------------------------------------------------------ *
   * API 实例
   * ------------------------------------------------------------------ */
  function createApi(opts) {
    opts = opts || {};
    var server = {
      currentWordListId: (opts.wordListId || 'wl_travel'),
      dailyUsage: { used: 3, limit: 30, remaining: 27, canStudy: true, isPro: true, learnedToday: 3 },
      mockDueZero: false,
      mockQuotaReached: false,
      mockLearnEmptyReason: null, // 'books_exhausted' | 'no_subscription' | 'scope_uwe_only' | 'subscription_required' | 'no_permission'
      mockReviewEmptyReason: null, // 'no_due' | 'current_list_no_learned' | 'question_type_unavailable'
      mockGradFail: false, // 毕业上报 POST /api/study/session 返回 500（演示 study-learn-pending / -retry-pending）
      mockLoadError: false,
      mockLearnAllTypes: false,
      reviewTypeOffset: 0,
      learnTypeOffset: 0,
      drillCursor: null,
      rand: opts.rand || Math.random,
    };
    var onLog = opts.onLog || function () {};

    function log(entry) { try { onLog(entry); } catch (e) {} }

    function respond(method, path, query, body, status, data, delay) {
      var started = Date.now();
      return new Promise(function (resolve) {
        setTimeout(function () {
          log({
            method: method, path: path, query: query || null, body: body || null,
            status: status, data: data, at: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
            durationMs: Math.max(1, Date.now() - started + (delay || LATENCY_MS)),
          });
          resolve({ status: status, data: clone(data), body: body || null });
        }, delay == null ? LATENCY_MS : delay);
      });
    }

    var api = {
      server: server,
      setLogHandler: function (fn) { onLog = fn || function () {}; },
      /** 修改 mock 侧状态（用于演示空态 / 403 分支） */
      control: function (patch) {
        if (patch.mockDueZero != null) server.mockDueZero = !!patch.mockDueZero;
        if (patch.mockQuotaReached != null) server.mockQuotaReached = !!patch.mockQuotaReached;
        if (patch.mockLearnEmptyReason !== undefined) {
          var r = patch.mockLearnEmptyReason;
          server.mockLearnEmptyReason = r && r !== 'off' ? String(r) : null;
        }
        if (patch.mockReviewEmptyReason !== undefined) {
          var rr = patch.mockReviewEmptyReason;
          server.mockReviewEmptyReason = rr && rr !== 'off' ? String(rr) : null;
        }
        if (patch.mockLoadError != null) server.mockLoadError = !!patch.mockLoadError;
        if (patch.mockLearnAllTypes != null) server.mockLearnAllTypes = !!patch.mockLearnAllTypes;
        if (patch.mockGradFail != null) server.mockGradFail = !!patch.mockGradFail;
        if (patch.wordListId) server.currentWordListId = patch.wordListId;
        return server;
      },
      bumpUsage: function () {
        server.dailyUsage.used = Math.min(server.dailyUsage.limit, server.dailyUsage.used + 1);
        server.dailyUsage.remaining = server.dailyUsage.limit - server.dailyUsage.used;
        server.dailyUsage.learnedToday = server.dailyUsage.used;
      },
      getWordLists: function () {
        return {
          currentId: server.currentWordListId,
          wordLists: LISTS.map(function (l) {
            return {
              id: l.id, name: l.name,
              dueCount: server.mockDueZero ? 0 : l.dueCount,
              newWordsCount: l.newWordIds.length,
            };
          }),
        };
      },
      get: function (path, params) {
        params = params || {};
        if (path === '/api/study/due-count') {
          var wlId = params.currentWordListId || server.currentWordListId;
          var wl0 = findList(wlId);
          var count = server.mockDueZero ? 0 : wl0.dueCount;
          return respond('GET', path, params, null, 200, { count: count });
        }
        if (path === '/api/study/daily-usage') {
          return respond('GET', path, params, null, 200, clone(server.dailyUsage));
        }
        if (path === '/api/study/word-lists') {
          return respond('GET', path, params, null, 200, api.getWordLists());
        }
        if (path === '/api/study/session/v3') {
          if (server.mockLoadError) {
            return respond('GET', path, params, null, 500, { code: 'INTERNAL_ERROR', message: 'mock：加载会话失败' });
          }
          var wlId2 = params.wordListId || params.currentWordListId || server.currentWordListId;
          var wl = findList(wlId2);
          var rand = server.rand;
          var data;
          if (params.mode === 'learn') {
            if (server.mockLearnEmptyReason) {
              data = {
                session: { id: 'sess_learn_empty', newWordsCount: 0, reviewWordsCount: 0 },
                questions: [], questionMeta: {}, wordEntries: {}, vocabulary: [], audioIndex: {},
                meta: { hasDueReview: false, learnEmptyReason: server.mockLearnEmptyReason },
              };
            } else {
              data = buildLearnSession(Object.assign({}, params, { __rand: rand }), wl, server);
            }
          } else if (server.mockReviewEmptyReason) {
            // 复习空态（meta.reviewEmptyReason）→ 客户端按 reason 渲染 study-review-empty* 分支
            data = {
              session: { id: 'sess_review_empty', newWordsCount: 0, reviewWordsCount: 0 },
              questions: [], questionMeta: {}, wordEntries: {}, vocabulary: [], audioIndex: {},
              meta: { hasDueReview: false, reviewEmptyReason: server.mockReviewEmptyReason },
            };
          } else {
            data = buildReviewSession(Object.assign({}, params, { __rand: rand }), wl, server);
          }
          return respond('GET', path, params, null, 200, data);
        }
        return respond('GET', path, params, null, 404, { error: 'NOT_FOUND' });
      },
      post: function (path, body) {
        if (path === '/api/study/session') {
          if (server.mockQuotaReached) {
            return respond('POST', path, null, body, 403, { code: 'DAILY_NEW_WORD_LIMIT_REACHED', message: '今日新词额度已用完' });
          }
          if (server.mockGradFail) {
            return respond('POST', path, null, body, 500, { code: 'INTERNAL_ERROR', message: 'mock：毕业上报失败（进 pending）' });
          }
          return respond('POST', path, null, body, 200, { ok: true });
        }
        if (path === '/api/study/suspended-words') {
          return respond('POST', path, null, body, 200, { ok: true });
        }
        return respond('POST', path, null, body, 404, { error: 'NOT_FOUND' });
      },
      put: function (path, body) {
        if (path === '/api/study/current-word-list') {
          server.currentWordListId = body.wordListId;
          return respond('PUT', path, null, body, 200, { ok: true, currentWordListId: body.wordListId });
        }
        // 标为已掌握（挂起）：PUT /api/study/suspended-words/{wordId}（L2027287–L2027420）
        if (path.indexOf('/api/study/suspended-words/') === 0) {
          var wId = path.split('/').pop();
          server.suspended = server.suspended || {};
          if (body && body.suspended === false) delete server.suspended[wId];
          else server.suspended[wId] = true;
          return respond('PUT', path, null, body || null, 200, { ok: true, wordId: wId });
        }
        return respond('PUT', path, null, body, 404, { error: 'NOT_FOUND' });
      },
    };
    return api;
  }

  var MockApi = {
    WORDS: WORDS,
    WORD_BY_ID: WORD_BY_ID,
    LISTS: LISTS,
    LEARN_TYPES: LEARN_TYPES,
    LEARN_TYPES_ALL: LEARN_TYPES_ALL,
    ALL_18_TYPES: ALL_18_TYPES,
    REVIEW_TYPES: REVIEW_TYPES,
    CLOZE_BANK: CLOZE_BANK,
    BOUNDARY_BANK: BOUNDARY_BANK,
    SPEECH_BANK: SPEECH_BANK,
    SENTENCE_BANK: SENTENCE_BANK,
    DIALOGUE_BANK: DIALOGUE_BANK,
    CONCEPT_BANK: CONCEPT_BANK,
    NUMBER_BANK: NUMBER_BANK,
    WRITING_BANK: WRITING_BANK,
    buildSessionQuery: buildSessionQuery,
    buildQuestion: buildQuestion,
    create: createApi,
  };

  global.MockApi = MockApi;
  if (typeof module !== 'undefined' && module.exports) module.exports = MockApi;
})(typeof globalThis !== 'undefined' ? globalThis : this);
