#!/usr/bin/env python3
"""navscan.py — scan decompiled.js for navigation target literals and API paths,
reporting line + metro module id + enclosing original function name."""
import re, json, bisect, sys

BASE = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
idx = json.load(open('/var/minis/workspace/StudyThai/decomp/R3_map/_index.json'))
mods = idx['mods']; names = idx['names']
mod_lines = [m[0] for m in mods]
name_lines = [n[0] for n in names]

litre = re.compile(r"'([^'\n]{1,200})'")
NAV = re.compile(r'^/(study|training|course|dictionary|settings|tutor|word-lists|cap|webview|listen|messages|subscription|learned-words|conversation|dev|personal-info|question-showcase|thai-debug|login|register|forgot-password|verify-email-otp|login-otp|reset-password-otp|phone-otp|auth)(/|\?|$)')
API = re.compile(r'^/api/')
WEB = re.compile(r'^/v1/|^/zh/|^/branding$|^/learn/|^/vocabulary|^/reading/|^/webview/')

out = []
with open(BASE, 'r', errors='replace') as f:
    for i, line in enumerate(f, 1):
        if "'/" not in line and '"/' not in line:
            continue
        for m in litre.finditer(line):
            s = m.group(1)
            if NAV.match(s) or API.match(s) or WEB.match(s):
                mi = bisect.bisect_right(mod_lines, i) - 1
                mid = mods[mi][1] if mi >= 0 else None
                ni = bisect.bisect_right(name_lines, i) - 1
                fn = names[ni][1] if ni >= 0 else '?'
                out.append({'line': i, 'mod': mid, 'fn': fn, 's': s,
                            'kind': 'nav' if NAV.match(s) else ('api' if API.match(s) else 'web')})
json.dump(out, open('/var/minis/workspace/StudyThai/decomp/R3_map/_navscan.json', 'w'))
print('records:', len(out))
from collections import Counter
c = Counter(r['kind'] for r in out)
print(c)
uniq = {}
for r in out:
    uniq.setdefault(r['s'], []).append(r['line'])
print('unique targets:', len(uniq))
