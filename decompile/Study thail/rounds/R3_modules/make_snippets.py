#!/usr/bin/env python3
"""Extract verbatim function bodies (by '// Original name:') into snippets/."""
import os, re
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
OUT = '/var/minis/workspace/StudyThai/decomp/R3_modules/snippets'
os.makedirs(OUT, exist_ok=True)
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')

def func_end(start):
    i = start - 1
    depth = 0
    started = False
    j = i
    while j < len(lines) and j - i < 9000:
        l = lines[j]
        depth += l.count('{') - l.count('}')
        if '{' in l:
            started = True
        if started and depth <= 0:
            return j + 1
        j += 1
    return min(j + 1, len(lines))

def find_all(name):
    return [i + 1 for i, l in enumerate(lines)
            if '// Original name:' in l and re.search(r'// Original name: ([^,]+)', l)
            and re.search(r'// Original name: ([^,]+)', l).group(1).strip() == name]

TARGETS = [
    ('M1', 'detectSearchMode'), ('M1', 'lookupDictionaryWord'), ('M1', 'saveDictionaryWord'),
    ('M1', 'removeDictionaryWord'), ('M1', 'fetchDictionaryUsage'), ('M1', 'buildDictionarySaveRequest'),
    ('M2', 'fetchMyWordLists'), ('M2', 'fetchWordListDetail'), ('M2', 'createWordList'), ('M2', 'updateWordList'),
    ('M2', 'subscribeWordList'), ('M2', 'unsubscribeWordList'), ('M2', 'setCurrentWordList'),
    ('M2', 'fetchWordLists'), ('M2', 'withCurrentWordList'), ('M2', 'currentWordListPath'),
    ('M3', '_fetchCourseV3Bootstrap'), ('M3', '_openCourseV3Unit'), ('M3', '_saveCourseV3Progress'),
    ('M3', 'accessError'), ('M3', 'readCourseV3Unit'), ('M3', 'writeCourseV3Unit'),
    ('M4', 'fetchListenCounts'), ('M4', 'fetchListenQueue'), ('M4', 'fetchListenPreview'), ('M4', 'fetchListenUnits'),
    ('M4', 'postListenProgress'), ('M4', 'scopeQuery'), ('M4', 'defaultListenSource'), ('M4', 'applyFreeSeconds'),
    ('M5', 'fetchSyllableSession'), ('M5', 'isTypingV3Level'),
    ('M6', 'fetchCapEntries'), ('M6', 'fetchCapEntry'),
    ('M7', 'ConversationChat'), ('M7', 'preloadConversationChat'),
    ('M8', 'fetchDashboard'), ('M8', 'LeaderboardPreview'),
    ('M9', 'fetchUser'), ('M9', 'syncSubscription'), ('M9', 'updateUserPreferences'), ('M9', 'fetchUserPreferences'),
]
LIMIT = {'CourseV3CardRenderer': 400, 'ConversationChat': 400, 'LeaderboardPreview': 260, 'withCurrentWordList': 200}

idx = []
for mod, name in TARGETS:
    hits = find_all(name)
    if not hits:
        print('MISS', name); continue
    ln = hits[0]
    end = func_end(ln)
    cap = LIMIT.get(name, 400)
    body = ['%d: %s' % (j + 1, lines[j].rstrip()) for j in range(ln - 1, min(end, ln - 1 + cap))]
    fn = '%s_%s_L%d.txt' % (mod, name, ln)
    with open(os.path.join(OUT, fn), 'w', encoding='utf-8') as f:
        f.write('// %s — %s\n// decompiled.js L%d..L%d (shown %d lines)\n\n' % (mod, name, ln, end, len(body)))
        f.write('\n'.join(body) + '\n')
    open(os.path.join(OUT, '_INDEX.tsv'), 'a', encoding='utf-8').write('%s\t%s\t%d\t%d\t%s\n' % (mod, name, ln, end, fn))
    print('OK', fn, end - ln + 1)
