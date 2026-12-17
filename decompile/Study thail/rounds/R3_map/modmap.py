#!/usr/bin/env python3
"""Map Metro module ids -> decompiled.js line ranges + original names (single pass, strict __d anchor)."""
import re, sys, json

PATH = '/var/minis/workspace/StudyThai/decomp/A/decompiled.js'
route_ids = [1081, 2447, 7592, 7597, 7708, 7709, 7710, 7711, 7712, 7714, 7977, 8279, 8280, 8295, 8340, 8341, 8356, 8367, 8456, 8463, 8470, 8471, 8474, 8475, 8476, 8477, 8495, 8770, 8772, 8775, 8776, 8778, 8779, 8780, 8782, 8783, 8784, 8785, 8786, 8787, 8790, 8804, 8817, 8818, 8819, 8827, 8829, 8832, 8833, 8835, 8839, 8840, 8844, 8848, 8851, 8852, 8853, 8854, 8864, 8870, 8872, 8873, 8900, 8921, 8927, 8928, 8935, 8937, 8943, 8944, 8946, 8947, 8948, 8978, 8982, 8983, 8984, 8995, 8996, 8997]
route_paths = ['./(auth)/_layout.tsx','./(auth)/forgot-password.tsx','./(auth)/login-otp.tsx','./(auth)/login.tsx','./(auth)/phone-otp.tsx','./(auth)/register.tsx','./(auth)/reset-password-otp.tsx','./(auth)/verify-email-otp.tsx','./(tabs)/(home)/_layout.tsx','./(tabs)/(home)/index.tsx','./(tabs)/_layout.tsx','./(tabs)/course/_layout.tsx','./(tabs)/course/index.tsx','./(tabs)/dictionary.tsx','./(tabs)/explore/_layout.tsx','./(tabs)/explore/index.tsx','./(tabs)/profile.tsx','./_layout.tsx','./cap/entry/[entryId].tsx','./cap/gallery.tsx','./cap/scan/[captureId].tsx','./conversation-custom-themes.tsx','./conversation-settings.tsx','./conversation.tsx','./course/_layout.tsx','./course/v3/[unitId]/index.tsx','./course/v3/[unitId]/learn/[subOrder].tsx','./course/v3/[unitId]/vocabulary.tsx','./course/v3/_layout.tsx','./course/v3/index.tsx','./course/v3/level/[levelId].tsx','./course/v3/level/[levelId]/vocabulary.tsx','./dev/asr-test.tsx','./dev/index.tsx','./dev/recorder-test.tsx','./dev/v3-showcase.tsx','./dev/wide-probe.tsx','./dictionary/_layout.tsx','./dictionary/lookup.tsx','./learned-words.tsx','./listen/index.tsx','./messages/index.tsx','./personal-info.tsx','./question-showcase.tsx','./settings/_layout.tsx','./settings/compliance.tsx','./settings/dictionary.tsx','./settings/font.tsx','./settings/general.tsx','./settings/help.tsx','./settings/index.tsx','./settings/learning.tsx','./settings/privacy.tsx','./settings/profile.tsx','./study/_layout.tsx','./study/focus-practice.tsx','./study/index.tsx','./study/session.tsx','./subscription.tsx','./thai-debug.tsx','./training/_layout.tsx','./training/basics-drill.tsx','./training/basics.tsx','./training/finals.tsx','./training/initials.tsx','./training/letter-training.tsx','./training/quiz.tsx','./training/syllable-quiz.tsx','./training/syllable.tsx','./training/typing.tsx','./training/vowels.tsx','./tutor/(chat)/_layout.tsx','./tutor/(chat)/index.tsx','./tutor/_layout.tsx','./webview/[...slug].tsx','./webview/_layout.tsx','./word-lists/[id].tsx','./word-lists/_layout.tsx','./word-lists/index.tsx','./word-lists/public.tsx']
assert len(route_ids) == len(route_paths)

want = dict(zip(route_ids, route_paths))
idre = re.compile(r'^\s+r8 = (\d+);\s*$')
depsre = re.compile(r'^\s+r7 = \[')
bindre = re.compile(r'^\s+r7 = r10\.bind\(r2\)\(r9, r8, r7\);')
namere = re.compile(r'// Original name: ([A-Za-z0-9_$]+)')

cur = None
out = {p: {'module': None, 'line': None, 'end': None, 'names': []} for p in route_paths}
allmods = []
with open(PATH, 'r', errors='replace') as f:
    buf = []
    for i, line in enumerate(f, 1):
        m = idre.match(line)
        if m:
            buf.append((i, int(m.group(1))))
            buf = buf[-3:]
            # check pattern: preceding? we need the NEXT two lines; defer by storing pending
            continue
        # confirm previous id line if current line matches depsre
        if buf and depsre.match(line) and i == buf[-1][0] + 1:
            # look ahead for bindre on next line -> handled next iteration
            pending = buf[-1]
            buf.append((i, -1))
            continue
        if bindre.match(line) and buf and len(buf) >= 2 and buf[-1][1] == -1:
            mid = buf[-3][1] if len(buf) >= 3 and buf[-3][1] != -1 else buf[-2][1]
            # locate the id: the entry before the deps line
            for k in range(len(buf) - 1, -1, -1):
                if buf[k][1] != -1:
                    mid = buf[k][1]
                    break
            if cur is not None:
                out[cur]['end'] = buf[0][0] - 1 if False else i
            allmods.append((i, mid))
            cur = want.get(mid)
            if cur:
                out[cur]['module'] = mid
                out[cur]['line'] = i
            buf = []
            continue
        if cur:
            m = namere.search(line)
            if m and m.group(1) not in out[cur]['names']:
                out[cur]['names'].append(m.group(1))
# fix ends
allmods.sort()
for idx, (ln, mid) in enumerate(allmods):
    if mid in want:
        p = want[mid]
        out[p]['end'] = allmods[idx + 1][0] - 1 if idx + 1 < len(allmods) else ln + 5000
json.dump(out, open('/var/minis/workspace/StudyThai/decomp/R3_map/_route_modules.json', 'w'), indent=1)
print('total modules:', len(allmods), file=sys.stderr)
for p in route_paths:
    d = out[p]
    print(f"{p}\tmod={d['module']}\tL{d['line']}-{d['end']}\t{', '.join(d['names'][:16])}")
