#!/usr/bin/env python3
"""dump.py A-B [A-B ...]  -- print decompiled.js line ranges (1-based, inclusive)."""
import sys
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')
for a in sys.argv[1:]:
    if '-' in a:
        s, e = a.split('-'); s = int(s); e = int(e)
    else:
        s = e = int(a)
    print('#### lines %d-%d' % (s, e))
    for i in range(s - 1, min(e, len(lines))):
        print(i + 1, lines[i])
