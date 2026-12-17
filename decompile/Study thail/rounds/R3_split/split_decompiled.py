#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
split_decompiled.py — R3 C3: turn the 80 MB register-level hermes-dec output
(A/decompiled.js, 2,123,259 lines, 75,676 functions) into per-module readable
slices + a complete function index.

READ-ONLY on A/decompiled.js.  Everything is streamed line by line; nothing
large is ever held in memory except compact integer records.

Outputs (all under decomp/R3_split/):
  INDEX.tsv         one row per function occurrence (75,675 rows)
  DUPES.tsv         names occurring >1 time, all their locations (capped)
  FUN_ID.tsv        _funN (Hermes function index) -> decompiled function
  disasm_funs.tsv   Function #N <-> original name <-> disasm.hasm line
  STATS.json        machine-readable statistics
  modules/<m>.txt   function slices grouped by functional module
  modules/_INDEX.tsv per-module/per-part summary
  _funcs.json       cache of pass-1 records (internal)

Stages:  --pass1  (boundaries)   --strings (body strings)   --slices (files)
         --all    (default)

How function boundaries are found
---------------------------------
Header comment forms (verified 75,675/75,675 lines match, 0 misses):
    r6 = function() { // Original name: clear, environment: r2      (50,356)
    r1 = function(a0) { // Environment: r3                        (25,319 anon)
The 75,676th function is the top-level `_fun0` dispatch block (no comment).
A function's body = every following line indented deeper than the header,
ending at the first line whose indentation equals the header's and whose first
non-space character is '}'.  Braces appear inside string literals, so naive
brace counting is unsafe; indentation is used instead (validated: 75,675/75,675
functions closed, indentation stack empty at EOF, 0 unclosed).
`_funN: for(var _funN_ip = 0; ; ) switch(_funN_ip) {` as first body statement
gives N == Hermes function index == `Function #N` in disasm.hasm.
"""

import os
import re
import sys
import json
import bisect
import collections

BASE = os.path.dirname(os.path.abspath(__file__))
DECOMP = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
HASM = '/var/minis/workspace/StudyThai/decomp/A/disasm.hasm'
R3MAP = '/var/minis/workspace/StudyThai/decomp/R3_map/_all_modules.json'

RE_NAMED = re.compile(r'// Original name: (?P<name>.+?), environment: r\d+\s*$')
RE_HDR = re.compile(r'// (?:Original name: .+?, environment: r\d+|Environment: r\d+)\s*$')
RE_FUN = re.compile(r'_fun(\d+): for\(var _fun\1_ip')
RE_STR = re.compile(r"'((?:[^'\\]|\\.){2,80})'|\"((?:[^\"\\]|\\.){2,80})\"")
RE_API = re.compile(r"/api/[A-Za-z0-9_\-/{}.]+")

MAX_FULL = 400          # functions up to this many lines are written in full
HEAD_ELIDE = 200        # else: first 200 + last 60 lines
TAIL_ELIDE = 60
MAX_BYTES_PER_PART = 1200000
MAX_TOKENS = 20
MAX_APIS = 24
MAX_DUP_ROWS = 40

META_FUNCS = 1          # the top-level _fun0 block is entry #0 (synthetic)

# --------------------------------------------------------------------------
# classification vocabulary: (module, priority, name-keywords, string-keywords)
# --------------------------------------------------------------------------
CATS = [
    ('study_session', 1,
     ['study', 'studyscreen', 'studysession', 'review', 'reviewflow', 'learn', 'learnflow',
      'word', 'words', 'worddetail',
      'learned', 'grade', 'gradeanswer', 'answer', 'answers', 'quiz', 'question',
      'srs', 'ebbinghaus', 'mastery', 'prompt', 'graduat', 'dailyusage', 'suspend',
      'wordlist', 'wordlists', 'sessionv3', 'advance', 'resolvesessionkind',
      'resolve*', 'studyflow'],
     ['/api/study/', 'study.session', 'study.review', 'study.learn', 'study.',
      'DAILY_NEW_WORD_LIMIT', 'LEARN_SESSION_EXPIRED', 'SENSE_CARD_UNAVAILABLE',
      'WORD_LIST_REQUIRED', 'WORD_LIST_PRO_REQUIRED', 'globalWordId', 'senseKey',
      'ebbinghaus', 'masteryLevel', 'isDueReview', 'suspended-words', '/api/word-lists',
      'learnOrder', 'study-learn', 'learnedToday']),
    ('dictionary', 2,
     ['dict', 'dictionary', 'lookup', 'definition', 'definitions', 'sense', 'senses',
      'translate', 'translation*', 'headword', 'gloss', 'lexeme', 'cambridge',
      'reverseLookup', 'reverselookup', 'wordDetail'],
     ['/api/dictionary/', 'lookup-v2', 'reverse-lookup', 'dictionary.analysis',
      'dictionary.suggest', 'dictionary.translate', 'dictionary.save', 'dictionary.',
      'dictionary/batch', 'dictionary/lookup']),
    ('course', 3,
     ['course', 'courses', 'coursev3', 'syllabus', 'lesson', 'lessons', 'curriculum',
      'vocabulary', 'subOrder', 'suborder', 'courseunit', 'unitid', 'unitbundle'],
     ['/api/course/', 'course/v3', 'course.v3', 'subOrder', 'talk-time',
      'coursev3', 'course_v3']),
    ('listen', 4,
     ['listen', 'listenscreen', 'listening', 'audioplayer', 'audio', 'tts', 'asr',
      'speech', 'record', 'recorder', 'playback', 'pronounce', 'pronunciation',
      'shadow', 'shadowing', 'replay', 'playaudio', 'playsound', 'voice'],
     ['/api/listen', 'recordAsync', 'expo-av', 'AVPlayer', 'setAudioModeAsync',
      'audioMode', 'TextToSpeech', 'SpeechRecognition', 'listen.', 'tts-', 'asr-']),
    ('training', 5,
     ['training', 'drill', 'drills', 'letter', 'letters', 'vowel', 'vowels',
      'consonant', 'consonants', 'syllable', 'syllables', 'typing', 'alphabet',
      'tone', 'tones', 'stroke', 'strokes', 'initials', 'finals', 'basics',
      'basicsdrill', 'fillkindsfor', 'gradeanswer', 'createdrillscore'],
     ['training.', 'basicsDrill', 'fill-consonant', 'fill-vowel', 'syllable',
      '/api/training', 'drill']),
    ('cap', 6,
     ['cap', 'capscreen', 'capcamera', 'scanner', 'scan', 'capture', 'captures',
      'captions', 'ocr', 'gallery', 'snap', 'enrich', 'camera', 'photo', 'photos',
      'imagepicker', 'thumbnail', 'capprovider', 'usecap'],
     ['/api/cap/', 'captureId', 'entryId', '/cap/', 'cap.collect', 'cap.enrich',
      'cap.snap', 'cap.usage', 'cap.entries', 'recognizeText', 'cap.']),
    ('auth', 7,
     ['auth', 'authscreen', 'login', 'logout', 'register', 'otp', 'password',
      'signin', 'signup', 'verify', 'verification', 'account', 'email', 'captcha',
      'sessiontoken', 'refreshtoken', 'resetpassword', 'forgotpassword',
      'phoneotp', 'loginotp'],
     ['/api/auth', 'get-session', 'update-user', 'captcha', 'verify-email',
      'reset-password', 'auth.', 'signIn', 'signUp', 'auth/login', 'auth/register',
      'auth/']),
    ('iap', 8,
     ['iap', 'purchase', 'purchases', 'subscription', 'subscriptions', 'paywall',
      'billing', 'receipt', 'entitlement', 'entitlements', 'alipay', 'stripe',
      'sku', 'restorepurchase*', 'pricing', 'offerings', 'requirepro', 'ispro',
      'paymentrequired', 'checkout', 'paywallsheet', 'subscriptionsheet'],
     ['/api/subscription', 'alipay', 'receipt', 'ENTITLEMENT', 'requiresPro',
      'PAYMENT_REQUIRED', 'purchaseHistory', '=offerings', '=ispro', 'stripe',
      'stripe-', 'PRO_REQUIRED', 'subscription.', 'purchases-']),
    ('statistics', 9,
     ['stats', 'stat', 'statistics', 'dashboard', 'streak', 'chart', 'charts',
      'graph', 'metric', 'metrics', 'insight', 'insights', 'heatmap', 'calendar',
      'profilestats', 'studystats', 'masterygrid', 'masterygrid', 'analytics'],
     ['/api/statistics', '/api/stats', '/api/dashboard', '/api/progress',
      'statistics.', 'streak', 'profilestats', 'studystats']),
    ('settings', 10,
     ['setting', 'settings', 'prefer', 'preference', 'preferences', 'compliance',
      'legal', 'privacy', 'help', 'support', 'about', 'config', 'fontscale',
      'fontsize', 'theme', 'themes', 'studysettings', 'learningsettings',
      'usersettings'],
     ['settings.', 'fontScale', 'compliance', 'settings/general',
      'settings/learning', 'studySettings']),
    ('navigation', 11,
     ['navigat*', 'router', 'route', 'routes', 'layout', 'tabs', 'tab', 'stack',
      'screen', 'screens', 'href', 'deeplink', 'redirect', 'param', 'params',
      'segments', 'pathname'],
     ['expo-router', '/_layout', 'useRouter', 'router.push', 'router.replace',
      'Stack.Screen', 'useLocalSearchParams', 'Screen', 'Tabs.Screen']),
    ('conversation_tutor', 12,
     ['conversation', 'conversations', 'tutor', 'chat', 'message', 'messages',
      'dialog', 'scenario', 'scenarios', 'explain', 'explainer', 'completion',
      'aichat', 'conversationtheme'],
     ['/api/ai/', '/api/conversation', '/api/chat', '/api/completion',
      'conversation.', 'conversation/scenarios', 'scenarioId']),
    ('api_network', 13,
     ['api', 'api*', 'fetch', 'fetcher', 'request', 'requests', 'http', 'client',
      'endpoint', 'endpoints', 'query', 'retry', 'mutate', 'problem', 'baseurl',
      'network', 'apiclient', 'swr'],
     ['/api/', 'AbortController', 'Content-Type', 'statusText', 'problem+json',
      'x-request-id', 'response.status']),
    ('storage', 14,
     ['storage', 'cache', 'cached', 'persist', 'mmkv', 'sqlite', 'database',
      'migrate', 'migration', 'db', 'kvstore', 'asyncstorage'],
     ['AsyncStorage', 'SecureStore', 'FileSystem', 'CREATE TABLE', 'INSERT INTO',
      'sqlite', 'mmkv', 'async-storage']),
    ('i18n', 15,
     ['i18n', 'locale', 'locales', 'intl', 'plural', 'translation', 'translations',
      'translator', 'lang', 'language', 'languages'],
     ['zh-Hans', 'th-TH', 'en-US', 'i18next', 'i18n', '=plural', '=ltr', '=rtl']),
    ('native_bridge', 16,
     ['native', 'bridge', 'permission', 'permissions', 'haptic', 'haptics',
      'clipboard', 'device', 'emitter', 'notification', 'notifications',
      'appstate', 'share', 'deviceinfo', 'nativemodule'],
     ['NativeModules', 'TurboModule', 'Permissions', 'Haptics',
      'NativeEventEmitter', 'Platform.OS', 'AppState', 'Linking', 'Dimensions']),
    ('ui_components', 17,
     ['component', 'components', 'button', 'modal', 'toast', 'icon', 'icons',
      'sheet', 'header', 'render', 'style', 'styles', 'stylesheet', 'color',
      'colors', 'shadow', 'border', 'radius', 'spacing', 'press', 'pressable',
      'touchable', 'view', 'text', 'input', 'row', 'cell', 'badge', 'avatar',
      'divider', 'spinner', 'skeleton', 'animated', 'animation', 'layout',
      'children', 'ref', 'props'],
     ['StyleSheet', 'react-native', 'Pressable', 'TouchableOpacity', 'Animated',
      'flexDirection', 'backgroundColor', 'createAnimatedComponent']),
    ('react_core', 18,
     ['react', 'hook', 'hooks', 'fiber', 'context', 'provider', 'scheduler',
      'memo', 'refs', 'element', 'reconciler', 'usestate', 'useeffect',
      'usememo', 'usecallback', 'useref'],
     ['ReactCurrentDispatcher', '__SECRET_INTERNALS', 'useState', 'useEffect',
      '__self', '__source', 'react.element']),
    ('metro_runtime', 19,
     ['metro', 'require', 'define', 'register', 'segment', 'bundle', 'polyfill',
      'global', 'console', 'inspect', 'stylize', 'module', 'modules',
      'metroruntime'],
     ['__d(', 'metroRequire', '__BUNDLE_START_TIME__', 'registerSegment',
      'sourceMappingURL', 'requireContext', '__r(']),
]
CAT_ORDER = {c[0]: c[1] for c in CATS}
CATS_BY_NAME = {c[0]: c for c in CATS}
CATCH_ALL = 'misc_other'
CAT_ORDER[CATCH_ALL] = 99

W_NAME = 6
W_NAME_STRONG = 12        # name hit on a multi-word/distinctive keyword
W_STR_CAP = 6
W_MOD = 1
W_MOD_CAP = 4

RE_CAMEL = re.compile(r'[A-Z]+(?![a-z])|[A-Z][a-z0-9]*|[a-z0-9]+|\$+')


def name_tokens(name):
    """camelCase / snake_case -> lower-case token set."""
    if not name:
        return set()
    toks = set()
    for part in re.split(r'[^A-Za-z0-9$]+', name):
        for t in RE_CAMEL.findall(part):
            if t:
                toks.add(t.lower())
    return toks


def classify(name, votes, modvotes=None):
    """Name matches are authoritative; body strings are the fallback signal;
    enclosing Metro-module context is the last resort before inheritance."""
    if name:
        toks = name_tokens(name)
        low = name.lower()
        ns = collections.Counter()
        for cat, prio, nkw, skw in CATS:
            for kw in nkw:
                if kw.endswith('*'):
                    if any(t.startswith(kw[:-1]) for t in toks):
                        ns[cat] += W_NAME
                        break
                elif kw in toks or kw == low:
                    ns[cat] += W_NAME
                    break
        if ns:
            best = max(ns.items(), key=lambda kv: (kv[1], -CAT_ORDER.get(kv[0], 99)))
            return best[0], best[1], 'n'
    s = collections.Counter(votes)
    if modvotes:
        for k, v in modvotes.items():
            if s[k] < W_MOD_CAP:
                s[k] += min(v, W_MOD_CAP - s[k])
    if s:
        best = max(s.items(), key=lambda kv: (kv[1], -CAT_ORDER.get(kv[0], 99)))
        return best[0], best[1], 's'
    return CATCH_ALL, 0, '-'


# --------------------------------------------------------------------------
# pass 1
# --------------------------------------------------------------------------
def scan_headers():
    funcs = []
    stack = []
    meta = {'total_lines': 0, 'named': 0, 'anon': 0, 'single_line': 0}
    with open(DECOMP, 'r', encoding='utf-8', errors='replace') as f:
        for lineno, line in enumerate(f, 1):
            meta['total_lines'] = lineno
            stripped = line.lstrip()
            if stripped.startswith('//') is False and RE_HDR.search(line):
                code = line.split('//')[0]
                m = RE_NAMED.search(line)
                if m:
                    nm, kind = m.group('name'), 'named'
                    meta['named'] += 1
                else:
                    nm, kind = '', 'anon'
                    meta['anon'] += 1
                ind = len(line) - len(stripped)
                idx = len(funcs)
                rec = {'i': idx, 'n': nm, 'k': kind, 's': lineno, 'e': None,
                       'd': len(stack), 'p': stack[-1][1] if stack else -1,
                       'f': '', 'm': -1}
                funcs.append(rec)
                rest = code.split('{', 1)[1] if '{' in code else ''
                if '}' in rest:
                    rec['e'] = lineno
                    meta['single_line'] += 1
                else:
                    stack.append((ind, idx))
                continue
            if stack and stripped[:1] == '}' and (len(line) - len(stripped)) == stack[-1][0]:
                funcs[stack.pop()[1]]['e'] = lineno
    meta['unclosed'] = len(stack)
    meta['stack_left'] = [s[1] for s in stack][:20]
    return funcs, meta


def scan_fun_ids(funcs):
    want = {}
    for f in funcs:
        if f['e'] and f['e'] > f['s']:
            want.setdefault(f['s'] + 1, []).append(f['i'])
    with open(DECOMP, 'r', encoding='utf-8', errors='replace') as fh:
        for lineno, line in enumerate(fh, 1):
            ids = want.get(lineno)
            if ids:
                m = RE_FUN.search(line)
                if m:
                    for fi in ids:
                        funcs[fi]['f'] = m.group(1)
    return funcs


def load_modmap():
    """Metro module table from R3_map (id -> bind line, names).  Best effort."""
    if not os.path.exists(R3MAP):
        return None
    try:
        d = json.load(open(R3MAP))
    except Exception:
        return None
    mods = []
    for k, v in d.items():
        try:
            mods.append((v['line'], int(k), v.get('names', [])))
        except Exception:
            pass
    mods.sort()
    return mods


def module_index(mods):
    lines = [m[0] for m in mods]
    return lines


def module_for(line, mods, ml = None):
    """module registration lines are AFTER their factory body, so a line belongs
    to the first module whose bind line >= line (inclusive of that line)."""
    if not mods:
        return -1
    i = bisect.bisect_left(ml, line)
    if i >= len(mods):
        return -1
    return mods[i][1]


# --------------------------------------------------------------------------
# pass 2 — body strings, api paths, tokens
# --------------------------------------------------------------------------
def scan_bodies(funcs):
    starts = {}
    ends = {}
    for f in funcs:
        starts.setdefault(f['s'], []).append(f['i'])
        ends[f['e']] = f['i']
    votes = {}
    apis = {}
    toks = {}
    stack = []
    cat_kw = [(c[0], [k.lower() for k in c[3]]) for c in CATS]
    with open(DECOMP, 'r', encoding='utf-8', errors='replace') as fh:
        for lineno, line in enumerate(fh, 1):
            st = starts.get(lineno)
            if st:
                stack.extend(st)
            if stack and ("'" in line or '"' in line):
                cur = stack[-1]
                if lineno != funcs[cur]['s']:
                    for m in RE_STR.finditer(line.split('//')[0]):
                        s = m.group(1) or m.group(2)
                        if not s:
                            continue
                        sl = s.lower()
                        v = votes.get(cur)
                        if v is None:
                            v = votes[cur] = collections.Counter()
                        for cat, kws in cat_kw:
                            if v[cat] >= W_STR_CAP:
                                continue
                            for kw in kws:
                                if kw[0] == '=':
                                    if sl == kw[1:]:
                                        v[cat] += 1
                                        break
                                elif kw in sl:
                                    v[cat] += 1
                                    break
                        if '/api/' in s:
                            d = apis.get(cur)
                            if d is None:
                                d = apis[cur] = []
                            for a in RE_API.findall(s):
                                if a not in d and len(d) < MAX_APIS:
                                    d.append(a)
                        t = toks.get(cur)
                        if t is None:
                            t = toks[cur] = []
                        if len(t) < MAX_TOKENS and 3 <= len(s) <= 48 and s not in t \
                                and '   ' not in s:
                            t.append(s)
            e = ends.get(lineno)
            if e is not None and stack:
                if stack[-1] == e:
                    stack.pop()
                elif e in stack:          # defensive; should not happen
                    stack.remove(e)
    return votes, apis, toks


# --------------------------------------------------------------------------
# disasm cross-reference
# --------------------------------------------------------------------------
def scan_disasm():
    out = {}
    rx = re.compile(r'^=> \[Function #(\d+) "([^"]*)" of (\d+) bytes\]: (\d+) params')
    with open(HASM, 'r', encoding='utf-8', errors='replace') as fh:
        for lineno, line in enumerate(fh, 1):
            if line.startswith('=> [Function #'):
                m = rx.match(line)
                if m:
                    out[int(m.group(1))] = (m.group(2), lineno,
                                            int(m.group(3)), int(m.group(4)))
    return out


# --------------------------------------------------------------------------
# writers
# --------------------------------------------------------------------------
def write_index(funcs, rows_extra):
    path = os.path.join(BASE, 'INDEX.tsv')
    with open(path, 'w', encoding='utf-8') as out:
        out.write('# R3 C3 full function index — from A/decompiled.js (read-only)\n')
        out.write('# cols: idx\tname\tkind\tstart_line\tend_line\tlines\tdepth\tparent_idx\t'
                  'fun_id\tdisasm_fun\tdisasm_params\tapi_paths\tmodule\tcat\tscore\tcat_src\tslice\n')
        namecount = collections.Counter(f['n'] for f in funcs if f['n'])
        seen = collections.Counter()
        for f in funcs:
            n = f['n']
            dup = ''
            if n:
                seen[n] += 1
                if namecount[n] > 1:
                    dup = '%d/%d' % (seen[n], namecount[n])
            x = rows_extra[f['i']]
            out.write('\t'.join(str(v) for v in [
                f['i'], n or '?anon@%d' % f['s'], f['k'], f['s'], f['e'],
                (f['e'] - f['s'] + 1), f['d'], f['p'], f['f'] or '-',
                x['df'], x['dp'], ';'.join(x['api']) if x['api'] else '-',
                x['mod'], x['cat'], x['score'], x['csrc'], x['slice'],
            ]) + '\n')
    return path


def write_dupes(funcs, rows_extra):
    byname = collections.defaultdict(list)
    for f in funcs:
        if f['n']:
            byname[f['n']].append(f)
    dups = {k: v for k, v in byname.items() if len(v) > 1}
    path = os.path.join(BASE, 'DUPES.tsv')
    with open(path, 'w', encoding='utf-8') as out:
        out.write('# Names occurring more than once (name collisions in the bundle).\n')
        out.write('# rows are capped at %d per name; full list is always in INDEX.tsv\n'
                  % MAX_DUP_ROWS)
        out.write('# name\tname_count\tseq\tidx\tstart_line\tend_line\tlines\t'
                  'disasm_fun\tcat\tslice\n')
        for n in sorted(dups, key=lambda k: (-len(dups[k]), k)):
            lst = dups[n]
            for seq, f in enumerate(lst[:MAX_DUP_ROWS], 1):
                x = rows_extra[f['i']]
                out.write('\t'.join(str(v) for v in [
                    n, len(lst), seq, f['i'], f['s'], f['e'], f['e'] - f['s'] + 1,
                    x['df'], x['cat'], x['slice']]) + '\n')
            if len(lst) > MAX_DUP_ROWS:
                out.write('%s\t%d\t+%d more\t-\t-\t-\t-\t-\t-\tsee INDEX.tsv\n'
                          % (n, len(lst), len(lst) - MAX_DUP_ROWS))
    return path, len(dups)


def write_fun_ids(funcs, hasm):
    path = os.path.join(BASE, 'FUN_ID.tsv')
    n = 0
    with open(path, 'w', encoding='utf-8') as out:
        out.write('# `_funN` dispatch id -> decompiled function (N == Hermes function index,\n')
        out.write('# i.e. `Function #N` in disasm.hasm). Only functions that contain a\n')
        out.write('# control-flow dispatch switch carry this id (19,448 of 75,675).\n')
        out.write('# fun_id\tname\tstart\tend\tlines\tdisasm_name\tdisasm_line\n')
        for f in funcs:
            if f['f']:
                n += 1
                d = hasm.get(int(f['f']))
                out.write('\t'.join(str(v) for v in [
                    f['f'], f['n'] or '?anon@%d' % f['s'], f['s'], f['e'],
                    f['e'] - f['s'] + 1, d[0] if d else '-', d[1] if d else '-']) + '\n')
    return path, n


def write_disasm_table(hasm):
    path = os.path.join(BASE, 'disasm_funs.tsv')
    with open(path, 'w', encoding='utf-8') as out:
        out.write('# Function #N table extracted from A/disasm.hasm (read-only)\n')
        out.write('# fun#\tname\thasm_line\tnbytes\tnparams\n')
        for k in sorted(hasm):
            v = hasm[k]
            out.write('%d\t%s\t%d\t%d\t%d\n' % (k, v[0] or '?anon', v[1], v[2], v[3]))
    return path


ENTRY_SEP = '=' * 78


def entry_header(f, x):
    nm = f['n'] or '?anon@%d' % f['s']
    parts = ['[%d] %s' % (f['i'], nm),
             'lines %d-%d (%d)' % (f['s'], f['e'], f['e'] - f['s'] + 1)]
    parts.append('cat=%s' % x['cat'])
    if x['mod'] != -1:
        parts.append('mod=%s' % x['mod'])
    if f['f']:
        parts.append('fun=#%s' % f['f'])
    parts.append('depth=%d' % f['d'])
    if f['p'] >= 0:
        pn = ''
        parts.append('parent=[%d]' % f['p'])
    h = ENTRY_SEP + '\n### ' + '  '.join(parts) + '\n'
    if x['api']:
        h += '# api: ' + ' '.join(x['api'][:12]) + '\n'
    if x['tok']:
        h += '# strings: ' + ' | '.join(x['tok'][:12]) + '\n'
    return h


def write_slices(funcs, rows_extra, tokmap):
    """Single forward pass over decompiled.js.  Every source line is appended to
    the buffer of *every* currently open function (innermost first), so a nested
    closure's body also appears inside its parent's slice.  A function is flushed
    to its module file when its closing brace is reached.  Functions longer than
    MAX_FULL are abbreviated (HEAD_ELIDE head lines + TAIL_ELIDE tail lines).
    """
    moddir = os.path.join(BASE, 'modules')
    os.makedirs(moddir, exist_ok=True)
    for old in os.listdir(moddir):
        os.unlink(os.path.join(moddir, old))
    bycat = collections.defaultdict(int)
    for f in funcs:
        bycat[rows_extra[f['i']]['cat']] += 1
    order = sorted(bycat, key=lambda c: (-bycat[c], c))
    rank = {c: k for k, c in enumerate(order)}

    starts = {}
    ends = {}
    for f in funcs:
        starts.setdefault(f['s'], []).append(f['i'])
        ends[f['e']] = f['i']

    fh = {}            # cat -> open file handle
    part_no = {}       # cat -> current part number
    part_path = {}     # cat -> current part path
    part_bytes = {}    # cat -> bytes written
    part_ents = collections.OrderedDict()   # path -> [(idx,name,s,e)]
    total_bytes = 0
    open_stack = []    # entries: [idx, buf, elided, s, e, cat]

    def open_part(cat, first):
        n = part_no.get(cat, 0) + 1
        part_no[cat] = n
        p = os.path.join(moddir, '%s.txt' % cat if n == 1
                         else '%s_part%d.txt' % (cat, n))
        h = open(p, 'w', encoding='utf-8')
        if n == 1:
            head = ('# MODULE %s — %d functions\n'
                    '# source: A/decompiled.js (read-only) · slicer: R3_split/split_decompiled.py\n'
                    '# order: entry is flushed when its closing brace is reached, so inner\n'
                    '#        functions appear before the function that contains them.\n'
                    '# entry header:  ### [idx] name  lines a-b (n)  cat= mod= fun=#N depth= parent=[i]\n'
                    '#                # api: ...   # strings: ...(nearby string literals)\n'
                    '#   grep an entry in this file with:  rg "^### \\[0-9+\\]"   (idx is column 1)\n'
                    '# body lines are VERBATIM decompiled.js source (line numbers = header range)\n'
                    '%s\n' % (cat, bycat[cat], ENTRY_SEP))
        else:
            head = ('# MODULE %s (part %d) — continuation of modules/%s.txt\n%s\n'
                    % (cat, n, cat, ENTRY_SEP))
        h.write(head)
        fh[cat] = h
        part_path[cat] = p
        part_bytes[cat] = len(head)
        part_ents[p] = []
        return p

    def flush(ent):
        nonlocal total_bytes
        idx, buf, elided, s, e, cat = ent
        f = funcs[idx]
        x = rows_extra[idx]
        hdr = entry_header(f, x)
        if elided:
            hdr = hdr.replace('### [%d]' % idx, '### [%d]' % idx, 1)
            hdr += '# NOTE: abbreviated slice (body %d lines; head %d + tail %d kept)\n' % (
                e - s + 1, HEAD_ELIDE, TAIL_ELIDE)
        blob = hdr + ''.join(buf) + '\n'
        b = len(blob.encode('utf-8'))
        if cat not in fh:
            open_part(cat, True)
        elif part_bytes[cat] + b > MAX_BYTES_PER_PART:
            fh[cat].close()
            open_part(cat, False)
        fh[cat].write(blob)
        part_bytes[cat] += b
        total_bytes += b
        rows_extra[idx]['slice'] = os.path.basename(part_path[cat])
        part_ents[part_path[cat]].append((idx, f['n'] or '?anon@%d' % s, s, e))

    with open(DECOMP, 'r', encoding='utf-8', errors='replace') as src:
        for lineno, line in enumerate(src, 1):
            for fi in starts.get(lineno, ()):
                f = funcs[fi]
                ent = [fi, [], 0, f['s'], f['e'], rows_extra[fi]['cat']]
                open_stack.append(ent)
            for ent in open_stack:
                span = ent[4] - ent[3] + 1
                if span <= MAX_FULL or lineno - ent[3] < HEAD_ELIDE \
                        or ent[4] - lineno < TAIL_ELIDE:
                    ent[1].append(line)
                else:
                    if ent[2] == 0:
                        ent[1].append('\n# ... %d lines elided (decompiled.js lines %d-%d) ...\n'
                                      % (span - HEAD_ELIDE - TAIL_ELIDE,
                                         ent[3] + HEAD_ELIDE, ent[4] - TAIL_ELIDE))
                    ent[2] += 1
            e = ends.get(lineno)
            if e is not None and open_stack and open_stack[-1][0] == e:
                flush(open_stack.pop())
    for cat in fh:
        fh[cat].close()
    with open(os.path.join(moddir, '_INDEX.tsv'), 'w', encoding='utf-8') as out:
        out.write('# module slice files.  order inside a file = brace-close order '
                  '(inner -> outer)\n')
        out.write('# module\tpart_file\tentries\tbytes\tfirst_line\tlast_line\t'
                  'first_entry\tfirst_names\n')
        # per module, parts in order
        for cat in order:
            for p, ents in part_ents.items():
                if os.path.basename(p).split('.txt')[0].split('_part')[0] != cat:
                    continue
                sample = ','.join(n for (_, n, _, _) in ents[:10])
                out.write('%s\t%s\t%d\t%d\t%d\t%d\t%d\t%s\n' % (
                    os.path.basename(p).split('.txt')[0], os.path.basename(p),
                    len(ents), os.path.getsize(p),
                    min(e[2] for e in ents), max(e[3] for e in ents),
                    ents[0][0], sample))
    return total_bytes, len(part_ents), moddir


def main():
    args = sys.argv[1:]
    do_all = (not args) or '--all' in args
    cache = os.path.join(BASE, '_funcs.json')
    strcache = os.path.join(BASE, '_strings.json')

    if do_all or '--pass1' in args or not os.path.exists(cache):
        funcs, meta = scan_headers()
        scan_fun_ids(funcs)
        meta['with_fun_id'] = sum(1 for f in funcs if f['f'])
        meta['n_functions'] = len(funcs)
        meta['body_lines_with_nesting'] = sum(f['e'] - f['s'] + 1 for f in funcs)
        json.dump({'funcs': funcs, 'meta': meta}, open(cache, 'w'))
        print('[pass1] %s' % json.dumps(meta), file=sys.stderr)
    else:
        d = json.load(open(cache))
        funcs, meta = d['funcs'], d['meta']

    if do_all or '--strings' in args or not os.path.exists(strcache):
        votes, apis, toks = scan_bodies(funcs)
        json.dump({'votes': {k: dict(v) for k, v in votes.items()},
                   'apis': apis, 'toks': toks}, open(strcache, 'w'))
        print('[pass2] functions with string votes=%d api=%d toks=%d'
              % (len(votes), len(apis), len(toks)), file=sys.stderr)
    else:
        d = json.load(open(strcache))
        votes = {int(k): collections.Counter(v) for k, v in d['votes'].items()}
        apis, toks = d['apis'], d['toks']
    # dict keys become strings after json round-trip
    votes = {int(k): v for k, v in votes.items()}
    apis = {int(k): v for k, v in apis.items()}
    toks = {int(k): v for k, v in toks.items()}

    hasm = scan_disasm()
    print('[disasm] functions=%d' % len(hasm), file=sys.stderr)

    # reverse name -> disasm fun # (only unambiguous names)
    byname = collections.defaultdict(list)
    for k, (nm, ln, nb, npar) in hasm.items():
        if nm:
            byname[nm].append(k)
    mods = load_modmap()
    ml = [m[0] for m in mods] if mods else []
    modnames = {m[1]: m[2] for m in mods} if mods else {}

    rows_extra = {}
    catcount = collections.Counter()
    for f in funcs:
        v = collections.Counter(votes.get(f['i'], {}))
        mid = module_for(f['s'], mods, ml) if mods else -1
        f['m'] = mid
        mv = collections.Counter()
        if mid != -1 and mid in modnames:
            for nm2 in modnames[mid][:12]:
                for cat, prio, nkw, skw in CATS:
                    if any(kw.rstrip('*') in nm2.lower() for kw in nkw):
                        if mv[cat] < W_MOD_CAP:
                            mv[cat] += W_MOD
                        break
        cat, score, csrc = classify(f['n'], v, mv)
        if cat == CATCH_ALL and f['p'] >= 0:
            xp = rows_extra[f['p']]
            if xp['cat'] != CATCH_ALL and (xp['csrc'] in ('n', 'ns', 'i') or xp['score'] >= 12):
                cat, csrc = xp['cat'], 'i'   # inherited from enclosing function
        catcount[cat] += 1
        df = ''
        cands = byname.get(f['n'], []) if f['n'] else []
        if f['f']:
            d = hasm.get(int(f['f']))
            if d and (not f['n'] or d[0] == f['n']):
                df = f['f']
        if not df and len(cands) == 1:
            df = str(cands[0])
        dp = hasm[int(df)][3] if df else ''
        rows_extra[f['i']] = {'cat': cat, 'score': score, 'csrc': csrc, 'mod': mid,
                             'api': apis.get(f['i'], []), 'df': df or '-',
                             'dp': dp, 'tok': toks.get(f['i'], []), 'slice': ''}

    p = write_index(funcs, rows_extra)
    print('[out] INDEX.tsv %d rows' % len(funcs), file=sys.stderr)
    pd, ndup = write_dupes(funcs, rows_extra)
    print('[out] DUPES.tsv  %d duplicated names' % ndup, file=sys.stderr)
    pf, nfun = write_fun_ids(funcs, hasm)
    print('[out] FUN_ID.tsv %d rows' % nfun, file=sys.stderr)
    write_disasm_table(hasm)
    print('[out] disasm_funs.tsv %d rows' % len(hasm), file=sys.stderr)

    if do_all or '--slices' in args:
        tb, nf, moddir = write_slices(funcs, rows_extra, toks)
        print('[out] modules/ %d files %.1f MB' % (nf, tb / 1e6), file=sys.stderr)
        # rewrite INDEX with slice column filled in
        write_index(funcs, rows_extra)

    stats = {
        'source': DECOMP,
        'source_lines': meta['total_lines'],
        'header_comments_total': meta['named'] + meta['anon'],
        'named_headers': meta['named'],
        'anon_headers': meta['anon'],
        'unique_named_functions': len(set(f['n'] for f in funcs if f['n'])),
        'top_level_fun0_blocks': META_FUNCS,
        'functions_total': len(funcs),
        'sliced_ok': sum(1 for f in funcs if f['e']),
        'slicing_failures': sum(1 for f in funcs if not f['e']),
        'with_fun_id': meta['with_fun_id'],
        'disasm_functions': len(hasm),
        'body_lines_with_nesting': meta['body_lines_with_nesting'],
        'category_counts': dict(catcount),
    }
    json.dump(stats, open(os.path.join(BASE, 'STATS.json'), 'w'), indent=1)
    print(json.dumps(stats, indent=1))


if __name__ == '__main__':
    main()
