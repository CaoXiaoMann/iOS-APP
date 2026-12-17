#!/usr/bin/env python3
"""modq.py — corrected module resolver for decompiled.js.

Metro layout observed in this bundle:
    r9 = function(a0..a6) { ...BODY... };   // factory
    r8 = <moduleId>;
    r7 = [depIds...];
    r7 = r10.bind(r2)(r9, r8, r7);          // __d(factory, id, deps)
=> a module's BODY precedes its registration line, so body(mod N) starts right
after the previous registration line.

usage:
  modq.py mod <line>            -> module id + body range for the module owning <line>
  modq.py name <substr>         -> all '// Original name:' matches with module ids
  modq.py names <moduleId>      -> named funcs inside that module body
  modq.py deps <moduleId>       -> dep array of a module id (slot -> module id)
"""
import sys, re, json, bisect, os

JS = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
CACHE = '/var/minis/workspace/StudyThai/decomp/R6_types/_modq.json'


def build():
    regre = re.compile(r'^\s+r8 = (\d+);\s*$')
    depre = re.compile(r'^\s+r7 = (\[[0-9, ]*\]);\s*$')
    bindre = re.compile(r'^\s+r7 = r10\.bind\(r2\)\(r9, r8, r7\);\s*$')
    namere = re.compile(r'// Original name: ([A-Za-z0-9_$]+)')
    regs = []   # (regline, id, deps)
    names = []  # (line, name)
    pend_id = None
    pend_deps = None
    with open(JS, 'r', errors='replace') as f:
        for i, line in enumerate(f, 1):
            m = regre.match(line)
            if m:
                pend_id = int(m.group(1)); continue
            m = depre.match(line)
            if m and pend_id is not None:
                pend_deps = json.loads(m.group(1)); continue
            if bindre.match(line) and pend_id is not None:
                regs.append((i, pend_id, pend_deps or []))
                pend_id = None; pend_deps = None
                continue
            m = namere.search(line)
            if m:
                names.append((i, m.group(1)))
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump({'regs': regs, 'names': names}, open(CACHE, 'w'))
    return regs, names


def load():
    if os.path.exists(CACHE):
        d = json.load(open(CACHE))
        return d['regs'], d['names']
    return build()


regs, names = load()
reg_lines = [r[0] for r in regs]
name_lines = [n[0] for n in names]


def body_range(idx):
    end = regs[idx][0]
    start = regs[idx - 1][0] + 1 if idx > 0 else 1
    return start, end


def mod_at(line):
    # body(mod idx) = (reg[idx-1], reg[idx]]  -> find first registration AFTER line
    i = bisect.bisect_left(reg_lines, line)
    if i >= len(regs):
        return None
    s, e = body_range(i)
    if not (s <= line <= e):
        return None
    return regs[i][1], s, e, i


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'mod':
        for arg in sys.argv[2:]:
            ln = int(arg)
            r = mod_at(ln)
            print(ln, '->', r[:3] if r else 'none')
    elif cmd == 'name':
        pat = sys.argv[2]
        for ln, nm in names:
            if pat in nm:
                r = mod_at(ln)
                print(f'{ln}\t{nm}\tmod={r[0] if r else None}\tbody={r[1]}-{r[2]}' if r else f'{ln}\t{nm}\t?')
    elif cmd == 'names':
        mid = int(sys.argv[2])
        for j, (rl, rid, deps) in enumerate(regs):
            if rid == mid:
                s, e = body_range(j)
                for ln, nm in names:
                    if s <= ln <= e:
                        print(ln, nm)
                break
    elif cmd == 'deps':
        mid = int(sys.argv[2])
        for j, (rl, rid, deps) in enumerate(regs):
            if rid == mid:
                for k, d in enumerate(deps):
                    print(f'slot{k} -> {d}')
                break
