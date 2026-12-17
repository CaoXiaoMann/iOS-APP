#!/usr/bin/env python3
"""show_named.py <name-substring>  -- print decompiled bodies of functions whose
'// Original name:' matches, plus the surrounding lines.  Usage:
    python3 show_named.py gradeAnswer
    python3 show_named.py -n 40  (context lines, default 60)
"""
import sys, re

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
args = [a for a in sys.argv[1:]]
n = 60
name_parts = []
i = 0
while i < len(args):
    if args[i] == '-n':
        n = int(args[i + 1]); i += 2
    else:
        name_parts.append(args[i]); i += 1
pat = name_parts[0]

re_hdr = re.compile(r'^(\s*)\w+ = (?:async )?function')
hits = []
with open(JS, 'r', encoding='utf-8', errors='replace') as f:
    lines = f.read().split('\n')

print('total lines:', len(lines))
for ln, line in enumerate(lines):
    if '// Original name:' in line and pat in line:
        hits.append(ln)

print('matches:', len(hits))
for ln in hits[:10]:
    # find the indentation of the declaring line -> find closing brace at same indent
    indent = len(lines[ln]) - len(lines[ln].lstrip())
    end = ln + 1
    while end < len(lines):
        l = lines[end]
        if l.strip() and (len(l) - len(l.lstrip())) <= indent and l.lstrip().startswith('}'):
            break
        if end - ln > 4000:
            break
        end += 1
    print('\n' + '=' * 78)
    print('// MATCH at line %d  ->  body lines %d..%d  (%d lines)' % (ln + 1, ln + 1, end + 1, end - ln + 1))
    print('=' * 78)
    for j in range(ln, min(end + 1, ln + n)):
        print(lines[j])
    if end - ln + 1 > n:
        print('   ... (%d more lines; re-run with -n %d for full body)' % (end - ln + 1 - n, end - ln + 1))
