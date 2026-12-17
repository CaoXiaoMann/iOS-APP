#!/usr/bin/env python3
"""fnrange.py <name-exact-or-substr> : find named functions and print their line ranges in decompiled.js"""
import sys, json, re

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
IDX = '/var/minis/workspace/StudyThai/decomp/R2_review/fname_lines.json'

idx = json.load(open(IDX))

def body_end(lines, ln0):
    """ln0 0-based index of the '// Original name' line. Find closing brace line."""
    indent = len(lines[ln0]) - len(lines[ln0].lstrip())
    end = ln0 + 1
    while end < len(lines):
        l = lines[end]
        s = l.strip()
        if s.startswith('}') and (len(l) - len(l.lstrip())) <= indent:
            break
        end += 1
    return end

if __name__ == '__main__':
    pat = sys.argv[1]
    exact = len(sys.argv) > 2 and sys.argv[2] == '--exact'
    lines = open(JS, encoding='utf-8', errors='replace').read().split('\n')
    for ln, n in idx:
        if (exact and n.split(',')[0] == pat) or (not exact and pat in n):
            e = body_end(lines, ln - 1)
            print('%s\t%d\t%d\t%d' % (n.split(',')[0], ln, e, e - ln + 1))
