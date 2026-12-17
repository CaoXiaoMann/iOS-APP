#!/usr/bin/env python3
"""Full Metro module table: id -> (bind line, original names).
Hermes decompile pattern (factory precedes registration):
    <factory code with // Original name: ...>
    rA = <id>;
    rB = [dep ids];
    rX = rY.bind(rZ)(rW, rA, rB);
Names between the previous registration and this one belong to THIS id.
"""
import re, sys, json

PATH = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
idre = re.compile(r'^\s+r(\d+) = (\d+);\s*$')
depre = re.compile(r'^\s+r(\d+) = (\[[0-9, ]*\]|new Array\(\d+\));\s*$')
bindre = re.compile(r'^\s+r\d+ = r\d+\.bind\(r\d+\)\(r\d+, r(\d+), r(\d+)\);\s*$')
namere = re.compile(r'// Original name: ([A-Za-z0-9_$]+)')

mods = []          # (line, id, ndeps)
buf = []           # names pending
pend = None        # (line, regA, id, regB)
table = {}          # id -> dict(line=, names=[], ndeps=)

with open(PATH, 'r', errors='replace') as f:
    prev1 = prev2 = ''
    for i, line in enumerate(f, 1):
        m = bindre.match(line)
        if m and pend and m.group(1) == pend[1] and m.group(2) == pend[3]:
            mid = pend[2]
            table.setdefault(mid, {'line': i, 'names': [], 'ndeps': len(buf and [])})
            table[mid]['line'] = i
            table[mid]['names'] = buf
            table[mid]['ndeps'] = ndeps
            mods.append((i, mid))
            buf = []
            pend = None
            prev2, prev1 = prev1, line
            continue
        if pend is None and prev1 is not None:
            pass
        m1 = idre.match(line)
        if m1:
            pend = (i, m1.group(1), int(m1.group(2)), None)
            prev2, prev1 = prev1, line
            continue
        m2 = depre.match(line)
        if m2 and pend is not None:
            pend = (pend[0], pend[1], pend[2], m2.group(1))
            ndeps = 0 if m2.group(2).startswith('new Array') else len([x for x in m2.group(2).strip('[]').split(',') if x.strip()])
            prev2, prev1 = prev1, line
            continue
        if pend:
            pend = None
        m = namere.search(line)
        if m:
            nm = m.group(1)
            if nm not in buf:
                buf.append(nm)
        prev2, prev1 = prev1, line

print('modules:', len(mods), file=sys.stderr)
json.dump({str(k): v for k, v in table.items()}, open('/var/minis/workspace/StudyThai/decomp/R3_map/_all_modules.json', 'w'))
