#!/usr/bin/env python3
"""Precise keyword occurrence scan of main.jsbundle (Hermes v96).
Hermes stores CJK literals as UTF-16LE and ASCII literals as raw bytes inside the
string storage. We just search byte patterns and print a decoded window around each
hit with its exact file offset.  No decompilation."""
import re, os

BUNDLE = "/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle"
OUT = "/var/minis/workspace/StudyThai/decomp/B/jsbundle_strings_hits.txt"
data = open(BUNDLE, "rb").read()

CN_KWS = ["背单词", "背單詞", "复习", "复习进度", "待复习", "间隔重复", "间隔", "熟练度", "掌握",
          "错词", "错题", "生词本", "生词", "词书", "词库", "单词", "遗忘", "艾宾浩斯", "记忆",
          "卡片", "拼写", "听写", "认识", "不记得", "模糊", "忘了", "每日上限", "打卡", "连续",
          "新词", "已学", "熟练", "正确率", "学习报告", "提醒", "复习提醒"]
EN_KWS = ["nextReview", "reviewDue", "intervalDays", "interval", "easeFactor", "repetition",
          "mastery", "mastered", "srs", "SRS", "wordbook", "word_book", "vocab", "reviewQueue",
          "dueAt", "lastReviewedAt", "correctCount", "wrongCount", "streak", "flashcard",
          "spaced", "leitner", "sm2", "fsrs", "stability", "difficulty", "learningStep",
          "CURRENT_INTERVAL", "longTerm", "shortTerm", "AS_LONG_TERM", "vocabProgress"]

def win16(off, back=90, fwd=110):
    s = max(0, off - back * 2)
    e = min(len(data), off + fwd * 2)
    if s % 2:
        s -= 1
    b = data[s:e]
    try:
        t = b.decode('utf-16-le', errors='replace')
    except Exception:
        t = ''
    return t.replace('\x00', '').replace('\n', ' ').replace('\r', ' ')

def win8(off, back=70, fwd=110):
    s = max(0, off - back); e = min(len(data), off + fwd)
    b = data[s:e]
    t = b.decode('utf-8', errors='replace')
    return re.sub(r'[^\x20-\x7e\u00c0-\u2fff\u4e00-\u9fff\u0e00-\u0e7f\u2000-\u206f\uff00-\uffef]', '.', t).replace('\n', ' ')

seen_region = {}
with open(OUT, 'w') as f:
    f.write("# main.jsbundle raw literal scan (Hermes bytecode v96, 22,088,219 bytes)\n")
    f.write("# No decompilation. Each entry = file byte offset + decoded window around the literal.\n")
    f.write("# Hermes stores non-ASCII literals as UTF-16LE and ASCII literals as raw bytes in the\n")
    f.write("# string-storage section (starts around 0x00580xxx); neighbouring literals are packed\n")
    f.write("# back-to-back with no separator, hence the run-on windows.\n\n")
    for kw in CN_KWS:
        pat = kw.encode('utf-16-le')
        offs = [m.start() for m in re.finditer(re.escape(pat), data)]
        f.write("\n" + "=" * 78 + "\n## %s  -- %d occurrence(s)\n" % (kw, len(offs)) + "=" * 78 + "\n")
        last = -10**9
        for o in offs:
            if o - last < 12:
                continue
            last = o
            f.write("0x%08x | %s\n" % (o, win16(o)))
    for kw in EN_KWS:
        pat = kw.encode('ascii')
        offs = [m.start() for m in re.finditer(re.escape(pat), data)]
        f.write("\n" + "=" * 78 + "\n## [EN] %s  -- %d occurrence(s)\n" % (kw, len(offs)) + "=" * 78 + "\n")
        last = -10**9
        for o in offs[:80]:
            if o - last < 8:
                continue
            last = o
            f.write("0x%08x | %s\n" % (o, win8(o)))
print("wrote", OUT, os.path.getsize(OUT))
