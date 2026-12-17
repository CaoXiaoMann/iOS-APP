#!/usr/bin/env python3
"""extract.py <outfile> <startline> [endline_or_maxlines]
Extract a line range from decompiled.js into R6_types/snippets/<outfile>,
or if only startline given, auto-extend to the matching closing brace."""
import sys, os

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
OUT = '/var/minis/workspace/StudyThai/decomp/R6_types/snippets'
os.makedirs(OUT, exist_ok=True)

out = sys.argv[1]
start = int(sys.argv[2])
maxlines = int(sys.argv[3]) if len(sys.argv) > 3 else None

lines = open(JS, errors='replace').read().split('\n')
s = start - 1
end = None
if maxlines:
    end = min(len(lines), s + maxlines)
else:
    indent = len(lines[s]) - len(lines[s].lstrip())
    end = s + 1
    while end < len(lines):
        l = lines[end]
        if l.strip() and (len(l) - len(l.lstrip())) <= indent and l.lstrip().startswith('}'):
            break
        if end - s > 1500:
            break
        end += 1
    end += 1

body = lines[s:end]
hdr = f'// SOURCE: decomp/A/decompiled.js  lines {start}..{end}  ({len(body)} lines)\n'
with open(os.path.join(OUT, out), 'w') as f:
    f.write(hdr)
    f.write('\n'.join(body))
    f.write('\n')
print(f'{out}: {start}..{end} ({len(body)} lines)')
