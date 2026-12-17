#!/usr/bin/env python3
"""api_hits.py <regex>  -- for each /api string literal hit, show line no + nearby method hints."""
import re, sys
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')
pat = re.compile(sys.argv[1])
BACK = int(sys.argv[2]) if len(sys.argv) > 2 else 45
for i, l in enumerate(lines):
    m = re.search(r"'(/api/[^']*)'", l)
    if not m or not pat.search(m.group(1)):
        continue
    print('=== line %d : %s' % (i + 1, m.group(1)))
    seg = lines[max(0, i - BACK):i + 3]
    for k, s in enumerate(seg):
        if re.search(r"apiClient|\.post|\.delete|\.put|\.patch|r\d+ = 'get';|'get'\)|= 'post'|method|URLSearchParams|body", s):
            print('   %d: %s' % (max(0, i - BACK) + k + 1, s.strip()[:150]))
