#!/usr/bin/env python3
"""R3 B3 helper.  Read-only access to decomp/A/decompiled.js.
Usage:
  python3 ctx.py --at 1786423 [-n 30]        # print n lines around, + nearest enclosing '// Original name'
  python3 ctx.py --fn DictionaryEntryCard [-n 40]   # show named functions (substring) and first n body lines
  python3 ctx.py --fnlist dict                # list name<TAB>line for names containing substring
  python3 ctx.py --grep 'api/cap/' [-C 3]     # grep with context + enclosing function name
"""
import sys, re, json, os

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
_CACHE = '/var/minis/workspace/StudyThai/decomp/R3_modules/_lines.json'

def load():
    return open(JS, encoding='utf-8', errors='replace').read().split('\n')

def names_index(lines):
    idx = []
    for i, l in enumerate(lines):
        if '// Original name:' in l:
            m = re.search(r'// Original name: ([^,]+)', l)
            idx.append((i + 1, m.group(1).strip() if m else '?'))
    return idx

def enclosing(idx, ln):
    lo, hi = 0, len(idx) - 1
    best = None
    for lineno, name in idx:
        if lineno <= ln:
            best = (lineno, name)
        else:
            break
    return best

def main():
    a = sys.argv[1:]
    lines = load()
    idx = names_index(lines)
    n = 30
    k = 0
    mode = None
    while k < len(a):
        if a[k] == '-n' or a[k] == '-C':
            n = int(a[k + 1]); k += 2
        elif a[k] in ('--at', '--fn', '--fnlist', '--grep'):
            mode = a[k][2:]; arg = a[k + 1]; k += 2
        else:
            k += 1
    if mode == 'at':
        ln = int(arg)
        e = enclosing(idx, ln)
        st = max(1, ln - n); en = min(len(lines), ln + n)
        print('# nearest enclosing // Original name: %s @ L%d' % (e[1], e[0]) if e else '# none')
        for j in range(st, en + 1):
            print('%d: %s' % (j, lines[j - 1]))
    elif mode == 'fnlist':
        for lineno, name in idx:
            if arg.lower() in name.lower():
                print('%s\t%d' % (name, lineno))
    elif mode == 'grep':
        pat = re.compile(arg)
        for lineno, name in enumerate(lines, 1):
            if pat.search(name):
                e = enclosing(idx, lineno)
                print('%d [%s@%d]: %s' % (lineno, e[1] if e else '?', e[0] if e else 0, name.strip()[:200]))
    elif mode == 'fn':
        for lineno, name in idx:
            if arg.lower() in name.lower():
                print('\n===== %s @ L%d =====' % (name, lineno))
                for j in range(lineno, min(len(lines), lineno + n)):
                    print('%d: %s' % (j + 1, lines[j]))

main()
