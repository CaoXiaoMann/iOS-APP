#!/usr/bin/env python3
"""Map Hermes disassembly keyword hits to function context."""
import re, sys, json

HASM = '/var/minis/workspace/StudyThai/decomp/A/disasm.hasm'
KWS = ['背单词','复习','单词','记忆','遗忘','艾宾浩斯','学习','认识','不认识','掌握','熟练',
       '生词本','拼写','听写','测验','间隔重复','SRS','flashcard','review','mastered','ease',
       'interval','due','streak','熟词','义项','音节训练','声调','词典','词书','Grade','Switch',
       '新词','复习计划','正确率','熟练度','掌握度']

func_re = re.compile(r'^=> \[(?:Function|Async function|Generator function) #(\d+) "((?:[^"\\]|\\.)*)" of (\d+) bytes\]')

funcs = []   # (lineno, idx, name, size)
hits = {k: [] for k in KWS}

with open(HASM, 'r', encoding='utf-8', errors='replace') as f:
    for ln, line in enumerate(f, 1):
        if line.startswith('=> [Function') or line.startswith('=> [Async function') or line.startswith('=> [Generator function'):
            m = func_re.match(line)
            if m:
                funcs.append((ln, int(m.group(1)), m.group(2), int(m.group(3))))
            continue
        for k in KWS:
            if k in line:
                hits[k].append(ln)

print("total functions:", len(funcs))
funcs.sort()
import bisect
start_lines = [f[0] for f in funcs]

def func_at(ln):
    i = bisect.bisect_right(start_lines, ln) - 1
    if i < 0:
        return None
    return funcs[i]

out = {}
for k in KWS:
    lst = hits[k]
    if not lst:
        out[k] = {'count': 0}
        continue
    byf = {}
    sample = []
    for ln in lst:
        fo = func_at(ln)
        key = fo[1] if fo else -1
        byf.setdefault(key, []).append(ln)
    entries = []
    for fid, lns in sorted(byf.items(), key=lambda x: -len(x[1])):
        fo = func_at(lns[0])
        entries.append({'func': fid, 'func_name': fo[2] if fo else '?', 'func_size': fo[3] if fo else 0,
                        'func_line': fo[0] if fo else 0, 'hit_lines': len(lns), 'first_line': lns[0]})
    out[k] = {'count': len(lst), 'functions': entries[:40], 'total_funcs': len(byf)}

with open('/var/minis/workspace/StudyThai/decomp/A/keyword_map.json', 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)

print("\n%-12s %8s %8s" % ('keyword', 'hits', 'funcs'))
for k in KWS:
    print("%-12s %8d %8d" % (k, out[k]['count'], out[k].get('total_funcs', 0)))
