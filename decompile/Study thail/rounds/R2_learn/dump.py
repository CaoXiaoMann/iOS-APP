#!/usr/bin/env python3
"""dump.py <startline> [endline] [-n N] [--grep PAT]
Print decompiled.js lines. If only startline given, find function extent by brace balance.
Helper for R2_learn evidence extraction."""
import sys, re
JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'

def load():
    with open(JS, encoding='utf-8', errors='replace') as f:
        return f.read().split('\n')

def func_end(lines, start):
    # start is 1-based line of a '// Original name:' header
    i = start - 1
    depth = 0
    started = False
    j = i
    while j < len(lines) and j - i < 8000:
        l = lines[j]
        depth += l.count('{') - l.count('}')
        if '{' in l:
            started = True
        if started and depth <= 0:
            return j + 1
        j += 1
    return min(j + 1, len(lines))

def main():
    args = sys.argv[1:]
    n = None
    grepp = None
    nums = []
    k = 0
    while k < len(args):
        if args[k] == '-n':
            n = int(args[k+1]); k += 2
        elif args[k] == '--grep':
            grepp = args[k+1]; k += 2
        elif args[k].startswith('-'):
            a = args[k][1:]
            if ':' in a:
                s, e = a.split(':'); nums = [int(s), int(e)]
            else:
                nums = [int(a)]
            k += 1
        else:
            nums.append(int(args[k])); k += 1
    lines = load()
    s = nums[0]
    e = nums[1] if len(nums) > 1 else func_end(lines, s)
    if n:
        e = (s + n - 1) if len(nums) < 2 else min(e, s + n - 1)
    if grepp:
        pat = re.compile(grepp)
        for i in range(s, min(e, len(lines)) + 1):
            if pat.search(lines[i-1]):
                print('%d: %s' % (i, lines[i-1]))
        return
    for i in range(s, min(e, len(lines)) + 1):
        print('%d: %s' % (i, lines[i-1]))

main()
