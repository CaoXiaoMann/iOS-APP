#!/usr/bin/env python3
"""Extract string literals from a line range of decompiled.js.
usage: strs.py <startLine> <endLine> [minlen]"""
import re, sys
PATH = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
a, b = int(sys.argv[1]), int(sys.argv[2])
minlen = int(sys.argv[3]) if len(sys.argv) > 3 else 1
seen = {}
strre = re.compile(r"'((?:[^'\\]|\\.)*)'")
with open(PATH, 'r', errors='replace') as f:
    for i, line in enumerate(f, 1):
        if i < a: continue
        if i > b: break
        for m in strre.finditer(line):
            s = m.group(1)
            if len(s) >= minlen and s not in seen:
                seen[s] = i
for s, ln in seen.items():
    print(f"{ln}\t{s}")
