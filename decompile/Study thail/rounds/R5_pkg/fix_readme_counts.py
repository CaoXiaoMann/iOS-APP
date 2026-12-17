#!/usr/bin/env python3
# fix_readme_counts.py — 把包根 README.md 里的「文件数 / 行数 / 体积」改成实测值（幂等）
import os
import re

PKG = "/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted"
RD = os.path.join(PKG, "README.md")


def dirstat(rel):
    n = b = 0
    base = os.path.join(PKG, rel)
    for dp, dn, fn in os.walk(base):
        for f in fn:
            p = os.path.join(dp, f)
            n += 1
            b += os.path.getsize(p)
    return n, b


s = open(RD, encoding="utf-8").read()

pfiles, pbytes = dirstat("")
mlines = sum(1 for _ in open(os.path.join(PKG, "MANIFEST.sha256"), encoding="utf-8"))

s = re.sub(r"\d+ 文件 / [\d.]+ MiB（含 MANIFEST）",
           "%d 文件 / %.1f MiB（含 MANIFEST）" % (pfiles, pbytes / 1048576), s)
s = re.sub(r"排除自身）— \d+ 行", "排除自身）— %d 行" % mlines, s)
s = re.sub(r"(wc -l MANIFEST\.sha256\s+# 期望：)\d+", lambda m: m.group(1) + str(mlines), s)
s = re.sub(r"(find \. -type f ! -name MANIFEST\.sha256 \| wc -l\s+# 期望：)\d+", lambda m: m.group(1) + str(mlines), s)
s = re.sub(r"(rg -c ': OK\$'\s+# 期望 )\d+", lambda m: m.group(1) + str(mlines), s)


def sub_dir(pattern, rel, use_kib=False):
    global s
    n, b = dirstat(rel)
    sz = "%d KiB" % round(b / 1024) if use_kib else "%.1f MiB" % (b / 1048576)
    s = re.sub(pattern, lambda m: "%s(%d 文件 / %s)" % (m.group(1), n, sz), s, count=1)


sub_dir(r"(├── metadata/\s+)\(\d+ 文件 / [\d.]+ MiB\)", "metadata")
sub_dir(r"(├── resources/\s+)\(\d+ 文件 / [\d.]+ MiB\)", "resources")
sub_dir(r"(├── native/\s+)\(\d+ 文件 / [\d.]+ [KM]iB\)", "native", True)
sub_dir(r"(└── decompiled/\s+)\(\d+ 文件 / [\d.]+ MiB\)", "decompiled")
sub_dir(r"(├── reports/\s+)\(\d+ 文件 / [\d.]+ KiB\)", "decompiled/reports", True)
sub_dir(r"(└── slices/\s+)\(\d+ 文件 / [\d.]+ MiB\)", "decompiled/slices")

n, b = dirstat("decompiled/logic")
ns, _ = dirstat("decompiled/logic/snippets")
s = re.sub(r"(├── logic/\s+)\(\d+ 文件 \+ snippets \d+ / [\d.]+ KiB\)",
           lambda m: "%s(%d 文件 + snippets %d / %d KiB)" % (m.group(1), n - ns, ns, round(b / 1024)), s, count=1)
n, b = dirstat("decompiled/artifacts")
s = re.sub(r"(├── artifacts/\s+)\(\d+ 文件 / [\d.]+ MiB\)",
           lambda m: "%s(%d 文件 / %.1f MiB)" % (m.group(1), n, b / 1048576), s, count=1)
for rel, pat in [("decompiled/artifacts/probes", r"(├── probes/\s+)\(\d+\)"),
                 ("decompiled/artifacts/audit", r"(├── audit/\s+)\(\d+\)"),
                 ("decompiled/artifacts/scripts", r"(└── scripts/\s+)\(\d+\)")]:
    n2, _ = dirstat(rel)
    s = re.sub(pat, lambda m, n2=n2: "%s(%d)" % (m.group(1), n2), s, count=1)

ns, _ = dirstat("decompiled/artifacts/scripts")
s = re.sub(r"脚本 28 → \d+ 个", "脚本 28 → %d 个" % ns, s)
s = re.sub(r"包里 `artifacts/scripts/` 有全部 \d+ 个脚本", "包里 `artifacts/scripts/` 有全部 %d 个脚本" % ns, s)

open(RD, "w", encoding="utf-8").write(s)
print("patched README.md: pkgfiles=%d manifest_lines=%d bytes=%d" % (pfiles, mlines, os.path.getsize(RD)))
