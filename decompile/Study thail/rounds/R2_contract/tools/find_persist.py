#!/usr/bin/env python3
"""find_persist.py -- locate zustand persist store names (= AsyncStorage keys)."""
import re
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')

# pattern 1: {'name': 'xxx' ...}
for i, l in enumerate(lines):
    m = re.search(r"\{'name': '([^']+)'", l)
    if m and ("'storage'" in l or "createJSONStorage" in "\n".join(lines[i:i+6])):
        print('line %d: object-literal name = %r' % (i + 1, m.group(1)))

# pattern 2: rN['name'] = rM  ; find rM = 'str' within previous 40 lines
for i, l in enumerate(lines):
    m = re.search(r"^\s*(r\d+)\['name'\] = (r\d+);", l)
    if not m:
        continue
    reg = m.group(2)
    val = None
    wher = None
    for j in range(i - 1, max(0, i - 60), -1):
        mm = re.search(r"^\s*%s = '([^']*)';" % reg, lines[j])
        if mm:
            val = mm.group(1); wher = j + 1; break
    print('line %d: name reg %s -> value=%r (from line %s)' % (i + 1, reg, val, wher))
