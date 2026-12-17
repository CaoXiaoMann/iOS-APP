#!/usr/bin/env python3
"""Generate EVIDENCE.md: list of (line, title) -> verbatim lines from decompiled.js"""
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
OUT = '/var/minis/workspace/StudyThai/decomp/R3_modules/EVIDENCE.md'
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')

def at(ln, n=1):
    out = []
    for j in range(ln, min(len(lines), ln + n)):
        out.append('%d: %s' % (j + 1, lines[j].rstrip()))
    return '\n'.join(out)

def find(pat, start=1, end=None):
    end = end or len(lines)
    for i in range(start - 1, min(end, len(lines))):
        if pat in lines[i]:
            return i + 1
    return None

E = []  # (module, title, [(line, nlines)])
def add(mod, title, *specs):
    E.append((mod, title, list(specs)))

# ---- M1 Dictionary
add('M1', 'detectSearchMode：泰文正则 → thai，否则 chinese', (905155, 30))
add('M1', '泰文/中文正则常量 slot17/slot18', (905267, 6))
add('M1', 'lookupDictionaryWord = POST /api/dictionary/lookup-v2（全函数）', (908643, 10))
add('M1', 'saveDictionaryWord / removeDictionaryWord', (908653, 35))
add('M1', 'useDictionaryStore 初始 state（含 preferences 默认值）', (905736, 10))
add('M1', 'reset() 的 state 字面量', (907208, 3))
add('M1', 'setSearchQuery：同时写 searchMode', (905744, 10))
add('M1', 'smartSearch：thai→lookup，否则 reverseLookup', (905782, 12))
add('M1', 'lookup 调用 lookup-v2 的实参（word + aiFallback）', (905365, 14))
add('M1', 'outcome=suggestions / not_found 分支', (905393, 14))
add('M1', 'lookupResult 归一化（syllables/wordParts/globalWordId/isSaved）', (905478, 22))
add('M1', 'DICTIONARY_LOOKUP_LIMIT_REACHED → lookupLimitExceeded', (905685, 8))
add('M1', 'reverse-lookup 请求体 {word, locale, aiFallback}', (905926, 12))
add('M1', 'analysis-stream：headers X-Locale + body', (906206, 28))
add('M1', 'dictionary usage 端点', (908532, 12))
add('M1', 'suggest?q= 端点', (1783786, 8))
add('M1', 'translate-text / translate-explain 端点', (1786422, 4), (1786737, 4))
add('M1', 'buildDictionarySaveRequest', (934750, 12))

# ---- M2 Word lists
add('M2', '_subscribeWordList → POST /api/word-lists/public {listId}', (1443030, 14))
add('M2', '_unsubscribeWordList → DELETE /api/subscriptions?wordListId= + clearIfCurrent', (1443080, 20))
add('M2', '_setCurrentWordList → PUT /api/study/current-word-list {wordListId} + setCurrentId', (1443136, 22))
add('M2', 'fetchMyWordLists / fetchWordListDetail / createWordList / updateWordList', (1443184, 60))
add('M2', 'fetchWordLists(/api/study/word-lists) 读 currentId', (935060, 30))
add('M2', 'currentWordListPath / withCurrentWordList', (934928, 40))
add('M2', 'useWordListsStore setCurrentId / clearIfCurrent', (935014, 20))
add('M2', 'public 词书列表端点', (1790839, 2))
add('M2', 'public 列表 query 拼装', (1793170, 25))
add('M2', 'search 端点 + toHansQuery', (1793868, 20))
add('M2', '词书详情：DELETE /api/word-lists/{id}', (2107645, 12))
add('M2', '移除词条：DELETE /api/word-lists/{id}/entries/{entryId}', (2108535, 14))
add('M2', '导入：POST /api/word-lists/{id}/import + preview:false', (2118288, 40))
add('M2', 'dictionary word-lists 常量', (1780173, 3))

# ---- M3 Course
add('M3', '_fetchCourseV3Bootstrap → GET /api/course/v3/progress', (1760111, 16))
add('M3', 'bootstrap 归一化 {revision, access, progress, nextUnitId, devRevision}', (1760340, 20))
add('M3', '单元内容：GET /api/course/v3/units/{id}/content', (1760392, 16))
add('M3', '_saveCourseV3Progress → POST /api/course/v3/progress', (1760673, 10))
add('M3', '进度响应字段校验 success/passed/score/isUnitComplete/unitJustCompleted/xpAwarded', (1760681, 22))
add('M3', 'accessError / courseV3AccessErrorCode', (1760190, 20))
add('M3', '_openCourseV3Unit：canAccess → contentRevision → readCourseV3Unit', (1760244, 30))
add('M3', '课程单元文件缓存 Directory(document, "course-v3")', (1761526, 14))
add('M3', 'talk-time 端点 + 60s timeout + zod', (1856559, 14))
add('M3', '课程口语评测 /api/course/evaluate 请求体 + 响应映射', (1966808, 24), (1966845, 22))
add('M3', '/api/ai/explain 端点', (1966918, 6))
add('M3', 'CardRenderer 注册表（25 种卡片）', (1865396, 48))
add('M3', 'CardRenderer 之后的布尔/空值表', (1865444, 4))
add('M3', 'feature=speech_evaluate 标记', (1952277, 6))
add('M3', '契约违规文案', (1764983, 8))

# ---- M4 Listen
add('M4', 'scopeQuery：CURRENT_WORD_LIST_PARAM', (1443428, 22))
add('M4', 'fetchListenCounts → /api/listen/queue?countsOnly=1 → .counts', (1443540, 30))
add('M4', 'fetchListenQueue 参数集', (1443590, 44))
add('M4', 'fetchListenPreview → previewOnly=1', (1443660, 20))
add('M4', 'fetchListenUnits → POST /api/listen/units {items} → .units', (1443690, 18))
add('M4', 'postListenProgress → POST /api/listen/progress → .freeSecondsLeft', (1443720, 18))
add('M4', '错误码 LISTEN_CURSOR_NOT_FOUND / LISTEN_INVALID_WORD / isListenBadRequest', (1443486, 4), (1443516, 4))
add('M4', 'ListenQuotaExceededError + LISTEN_DAILY_LIMIT', (1443787, 14))
add('M4', 'LISTEN_SOURCES / defaultListenSource', (1443901, 30))
add('M4', 'useListenSessionStore 初始 state', (1994023, 3))
add('M4', 'applyFreeSeconds 定义', (1993284, 14))
add('M4', '上报 body {seconds, current{wordId}} + applyFreeSeconds', (1992844, 42))
add('M4', 'DEFAULT_LISTEN_SETTINGS', (1994553, 4))
add('M4', '静音资产 silence-600 等（gap 填充）', (1994572, 12))
add('M4', 'LISTEN_PROGRESS_SAMPLE_RATE 常量名', (793610, 4))

# ---- M5 Training
add('M5', 'TYPING_V3_LEVELS=[1,3,4,5,6,7] / isTypingV3Level', (2094951, 16))
add('M5', '打字 stats-only：limit=0 → .stats', (2092856, 12), (2092884, 10))
add('M5', '打字会话：?level=&limit= → .sentences', (2093010, 24))
add('M5', '打字提交 POST /api/training/typing/v3/session', (2093330, 8))
add('M5', '音节 GET /api/training/syllable/session (+currentWordListPath, unitId)', (2092036, 26))
add('M5', '音节 POST {wordId, isCorrect}（fire-and-forget）', (2085746, 16))
add('M5', '字母训练结果 POST /api/letter-training/result', (2078958, 22))
add('M5', '用户发音上传 POST /api/pronunciations', (2036716, 18))
add('M5', 'initials.ts 缺失报错（本地题库证据）', (2050548, 4))

# ---- M6 Cap
add('M6', 'cap/usage fetcher', (949246, 6))
add('M6', 'fetchCapEntries / fetchCapEntry', (1451975, 30))
add('M6', 'cap/collect：mlLabels + matchMethod + aspect', (1453450, 32))
add('M6', 'cap/enrich?globalWordId=', (1456224, 6))
add('M6', 'cap/snap：imageBase64 + imageFormat + timeout', (1457724, 16))
add('M6', 'lens/sentence 与 lens/captures', (1495688, 3), (1499928, 3), (1499971, 3))

# ---- M7 AI
add('M7', 'ConversationChat：DefaultChatTransport api=/api/ai/conversation/chat', (1507955, 22))
add('M7', 'chat 请求经 aiFetch 包装', (1507990, 12))
add('M7', 'ai-consent 读/写/撤销', (904802, 10), (904995, 6), (905100, 6))
add('M7', 'aiQuotaErrorMessage', (934676, 10))
add('M7', 'preloadConversationChat', (1506391, 12))

# ---- M8 Stats
add('M8', 'fetchDashboard → GET /api/dashboard', (1408025, 10))
add('M8', 'LeaderboardPreview → /api/leaderboard?type=weekly&limit=', (1445286, 10))
add('M8', 'unread-count → .unreadCount', (1408111, 16))
add('M8', '/api/statistics 响应字段', (1804820, 30))

# ---- M9 Account
add('M9', 'get-session / fetchUser / setUser / clear', (904412, 6), (904675, 26))
add('M9', 'user/preferences 读写', (908742, 14))
add('M9', 'iap/apple/account-token & verify', (935919, 6), (936056, 26))
add('M9', 'subscription/sync', (1408859, 8))
add('M9', 'promo/active / referral/code / validate', (1413494, 6), (1803441, 6), (1400188, 6))
add('M9', 'messages 列表/游标/read-all', (2005043, 14), (2005579, 6))
add('M9', 'delete-account', (2021016, 6))
add('M9', 'RevenueCat: isRevenueCatConfigured / shouldUseBrowserMode', (538958, 4), (807508, 22))
add('M9', 'feature 枚举表（额度 feature）', (1482718, 4))

add('M1', 'i18n 导航命名（modules 命名佐证）：dictionary/cap/statistics/leaderboard/wordLibrary…', (701986, 2))

add('M2', '词书「已知」= suspend：knownToggleFor 用 suspendedAt 判定', (2109706, 22), (2106468, 10), (2106587, 10))

def main():
    out = ['# EVIDENCE.md — B3 路非学习模块证据（逐条摘自 decomp/A/decompiled.js）\n',
           '格式：`行号: 原文`（原文为 hermes-dec 输出，未改写）。区块标题写明该段的结论。\n']
    cur = None
    for mod, title, specs in E:
        if mod != cur:
            out.append('\n---\n\n## %s\n' % mod)
            cur = mod
        out.append('\n### %s' % title)
        for ln, n in specs:
            out.append('\n```js\n%s\n```' % at(ln, n))
    open(OUT, 'w', encoding='utf-8').write('\n'.join(out))
    print('wrote', OUT, len('\n'.join(out)), 'bytes,', len(E), 'entries')

main()
