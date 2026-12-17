#!/usr/bin/env python3
"""Raw string-table scan of main.jsbundle (Hermes bytecode v96).
No decompilation: only locate literal strings (UTF-8 and UTF-16LE) and dump those
matching study/review related keywords. Offsets are file offsets."""
import re, os

BUNDLE = "/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle"
OUT = "/var/minis/workspace/StudyThai/decomp/B/jsbundle_strings_hits.txt"
data = open(BUNDLE, "rb").read()
print("bundle size", len(data), "magic", data[:8].hex(), data[:8])

# --- UTF-16LE: CJK (hi byte 0x4E-0x9F) or ASCII (lo 0x20-0x7e, hi 0x00) runs
pat16 = re.compile(rb'(?:[\x00-\xff][\x4e-\x9f]|[\x20-\x7e]\x00|[\x00-\xff][\x30\x20\x0e\x0f\x21\x22\xff\xfe]|[\x00-\xff][\x30-\x33])+')
res16 = []
for m in pat16.finditer(data):
    b = m.group(0)
    if len(b) % 2:
        b = b[:-1]
    try:
        s = b.decode('utf-16-le')
    except Exception:
        continue
    s = s.strip('\x00')
    if len(s) >= 2 and any(0x4E00 <= ord(c) <= 0x9FFF for c in s):
        res16.append((m.start(), s))
print("utf16 runs", len(res16))

# --- UTF-8: runs of CJK (E4-E9 xx xx) and ascii
pat8 = re.compile(rb'(?:[\xe4-\xe9][\x80-\xbf]{2}|[\x20-\x7e])+')
res8 = []
for m in pat8.finditer(data):
    b = m.group(0)
    if len(b) < 6:
        continue
    try:
        s = b.decode('utf-8')
    except Exception:
        continue
    if any(0x4E00 <= ord(c) <= 0x9FFF for c in s):
        res8.append((m.start(), s))
print("utf8 runs", len(res8))

KW = ['背单词','背單詞','复习','復習','间隔','間隔','熟练','熟練','掌握','错词','錯詞','生词','生詞',
      '单词','單詞','记忆','記憶','遗忘','遺忘','艾宾浩斯','认识','不记得','模糊','忘了','词库','词汇',
      '新词','待复习','今日','连续打卡','打卡','学习计划','每日','进度','正确率','词卡','抽认']
KW_EN = ['vocab','vocabulary','review','srs','spaced','interval','ease','intervalDays','nextReview',
         'reviewQueue','mastered','mastery','streak','flashcard','wordbank','wordBank','memory',
         'repetition','dueDate','levenshtein','leitner','sm2','fsrs']

def hits(lst, enc):
    out = []
    for off, s in lst:
        kws = [k for k in KW if k in s]
        low = s.lower()
        kl = [k for k in KW_EN if k.lower() in low]
        if kws or kl:
            out.append((off, enc, s, kws + kl))
    return out

h16 = hits(res16, 'utf16le')
h8 = hits(res8, 'utf8')
print("hits16", len(h16), "hits8", len(h8))

seen = set()
with open(OUT, 'w') as f:
    f.write("# Raw string-table scan of main.jsbundle (Hermes bytecode v96)\n")
    f.write("# No decompilation performed - literal strings + file byte offsets only.\n")
    f.write("# File: %s (%d bytes)\n" % (BUNDLE, len(data)))
    f.write("# keywords CN: %s\n" % ','.join(KW))
    f.write("# keywords EN: %s\n" % ','.join(KW_EN))
    for label, hl in (("UTF-16LE", h16), ("UTF-8", h8)):
        f.write("\n" + "=" * 78 + "\n== %s hits (%d unique shown)\n" % (label, len(hl)) + "=" * 78 + "\n")
        for off, enc, s, kws in sorted(hl):
            key = (enc, s)
            if key in seen:
                continue
            seen.add(key)
            s2 = s.replace('\n', '\\n').replace('\r', '\\r')
            f.write("0x%08x  kws=%s  len=%d\n    %s\n" % (off, ','.join(kws[:6]), len(s), s2[:400]))
print("written", OUT, os.path.getsize(OUT))

with open("/var/minis/workspace/StudyThai/decomp/B/strings/jsbundle_utf16_cjk_all.txt", 'w') as f:
    for off, s in res16:
        if len(s) >= 3:
            f.write("0x%08x\t%s\n" % (off, s.replace('\n', '\\n')))
with open("/var/minis/workspace/StudyThai/decomp/B/strings/jsbundle_utf8_cjk_all.txt", 'w') as f:
    for off, s in res8:
        if len(s) >= 2:
            f.write("0x%08x\t%s\n" % (off, s.replace('\n', '\\n')))
print("all-cjk dumps written")
