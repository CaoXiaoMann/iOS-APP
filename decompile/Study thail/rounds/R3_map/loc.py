#!/usr/bin/env python3
"""loc.py — locate a literal string in decompiled.js.
Reports: line, module id, enclosing function name (nearest preceding '// Original name:').
usage: loc.py <literal> [maxhits]
"""
import sys, re, json, bisect, os

BASE = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
IDX = '/var/minis/workspace/StudyThai/decomp/R3_map/_index.json'

if not os.path.exists(IDX):
    modre = re.compile(r'^\s+r(\d+) = (\d+);\s*$')
    depre = re.compile(r'^\s+r(\d+) = (\[[0-9, ]*\]|new Array\(\d+\));\s*$')
    bindre = re.compile(r'^\s+r\d+ = r\d+\.bind\(r\d+\)\(r\d+, r(\d+), r(\d+)\);\s*$')
    namere = re.compile(r'// Original name: ([A-Za-z0-9_$]+)')
    mods = []   # (bindline, id)
    names = []  # (line, name)
    pend = None
    with open(BASE, 'r', errors='replace') as f:
        for i, line in enumerate(f, 1):
            m = bindre.match(line)
            if m and pend and m.group(1) == pend[1] and m.group(2) == pend[2]:
                mods.append((i, pend[0]))
                pend = None
                continue
            m1 = modre.match(line)
            if m1:
                pend = (int(m1.group(2)), m1.group(1), None)
                continue
            m2 = depre.match(line)
            if m2 and pend:
                pend = (pend[0], pend[1], m2.group(1))
                continue
            if pend:
                pend = None
            m = namere.search(line)
            if m:
                names.append((i, m.group(1)))
    json.dump({'mods': mods, 'names': names}, open(IDX, 'w'))
    print(f'index built: {len(mods)} modules, {len(names)} names', file=sys.stderr)

idx = json.load(open(IDX))
mods = idx['mods']; names = idx['names']
mod_lines = [m[0] for m in mods]
name_lines = [n[0] for n in names]

q = sys.argv[1]
maxhits = int(sys.argv[2]) if len(sys.argv) > 2 else 400
hits = 0
with open(BASE, 'r', errors='replace') as f:
    for i, line in enumerate(f, 1):
        if q in line:
            mi = bisect.bisect_right(mod_lines, i) - 1
            mid = mods[mi][1] if mi >= 0 else None
            ni = bisect.bisect_right(name_lines, i) - 1
            fn = names[ni][1] if ni >= 0 else '?'
            dist = i - (name_lines[ni] if ni >= 0 else 0)
            print(f"{i}\tmod={mid}\tfn={fn}(+{dist})\t{line.strip()[:240]}")
            hits += 1
            if hits >= maxhits:
                print(f'... truncated at {maxhits} hits')
                break
print(f'# hits={hits}', file=sys.stderr)
