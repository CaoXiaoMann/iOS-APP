#!/usr/bin/env python3
"""Locate keyword hits in decompiled.js and attribute them to the enclosing function."""
import re, bisect, json, sys

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
KWS = ['背单词','复习','单词','记忆','遗忘','艾宾浩斯','学习','认识','不认识','掌握','熟练',
       '生词本','拼写','听写','测验','间隔重复','SRS','srs','ease','interval','mastered',
       '新词','词书','义项','音节训练','声调','词典','熟词','正确率','熟练度','reviewLog',
       'repetition','lapse','记忆曲线','遗忘曲线']

fun_re = re.compile(r'^(\s*)(\w+) = (?:async )?function')

lines = []
funcs = []  # (lineno, indent, name)
with open(JS, 'r', encoding='utf-8', errors='replace') as f:
    for ln, line in enumerate(f, 1):
        lines.append(line)
        m = fun_re.match(line)
        if m:
            nm = ''
            mo = re.search(r'// Original name: ([^,\n]+)', line)
            if mo:
                nm = mo.group(1).strip()
            funcs.append((ln, len(m.group(1)), nm))

print("decompiled.js lines:", len(lines), "function exprs:", len(funcs))

func_lines = [f[0] for f in funcs]
funcs_sorted = sorted(funcs, key=lambda x: x[0])
func_lines = [f[0] for f in funcs_sorted]

# nearest *enclosing* function: the last function decl before the hit that is still open.
# Approximation: last function decl line <= hit line.
def enclosing(ln):
    i = bisect.bisect_right(func_lines, ln) - 1
    if i < 0:
        return None
    return funcs_sorted[i]

res = {}
for k in KWS:
    hits = []
    for ln, line in enumerate(lines, 1):
        if k in line:
            e = enclosing(ln)
            hits.append((ln, e[2] if e else '(global)', e[0] if e else 0))
    res[k] = hits

with open('/var/minis/workspace/StudyThai/decomp/A/locate_keywords.txt', 'w', encoding='utf-8') as f:
    f.write("=== keyword hit locations in decompiled.js (line | enclosing fn name | fn decl line) ===\n\n")
    for k in KWS:
        h = res[k]
        f.write("\n########## %s : %d hits\n" % (k, len(h)))
        # group by function
        byf = {}
        for ln, nm, fl in h:
            byf.setdefault((fl, nm), []).append(ln)
        for (fl, nm), lns in sorted(byf.items(), key=lambda x: -len(x[1]))[:30]:
            f.write("  %-28s (fn@%d) x%d  lines: %s\n" % (nm or '(anon)', fl, len(lns),
                    ','.join(str(x) for x in lns[:12]) + (' ...' if len(lns) > 12 else '')))
        f.write("  total distinct enclosing functions: %d\n" % len(byf))

print("wrote locate_keywords.txt")
for k in KWS:
    print("%-10s %5d" % (k, len(res[k])))
