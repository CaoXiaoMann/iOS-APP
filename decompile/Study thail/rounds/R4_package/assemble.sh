#!/bin/sh
# assemble.sh — R4 C4 路：把 R4_logic / R2 / R3 产出与 A/B/C 小体积产物装进交付包 decompiled/
# 幂等；只写 decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/ 与 decomp/R4_package/
set -u
ROOT=/var/minis/workspace/StudyThai
D="$ROOT/decomp"
PKG="$ROOT/decrypted/StudyThai.ai_1.0.16_decrypted"
OUT="$PKG/decompiled"

# 幂等：只清掉「机器生成」的子目录/文件，保留手写说明（artifacts/README.md、logic/AUDIT.md、slices/NOTE.md）
rm -rf "$OUT/reports" "$OUT/logic/snippets" "$OUT/artifacts/scripts" "$OUT/artifacts/probes"
rm -f  "$OUT/slices/"*.tsv "$OUT/slices/"*.json
mkdir -p "$OUT/reports" "$OUT/logic" "$OUT/artifacts/scripts" "$OUT/artifacts/probes" "$OUT/slices"

cp1() { # cp1 <src> <dst-abs-path>
  if [ -f "$1" ]; then cp -f "$1" "$2" && echo "OK   $(basename "$1") -> ${2#$PKG/}"; else echo "MISS $1"; fi
}
cpd() { # cpd <srcdir> <dstdir>
  if [ -d "$1" ]; then mkdir -p "$2"; cp -Rf "$1"/. "$2"/ && echo "OK   $1/ -> ${2#$PKG/}"; else echo "MISS $1"; fi
}

# ---------- reports/ : A/B/C + 共享摘要 + EVIDENCE + APP_MAP/MODULES ----------
cp1 "$D/A/REPORT.md"          "$OUT/reports/A_REPORT.md"
cp1 "$D/B/REPORT.md"          "$OUT/reports/B_REPORT.md"
cp1 "$D/C/REPORT.md"          "$OUT/reports/C_REPORT.md"
for f in A_summary B_summary C_summary R2_learn R2_review R2_contract R3_map R3_modules R3_split R4_logic; do
  cp1 "$D/shared/$f.md" "$OUT/reports/shared_$f.md"
done
cp1 "$D/R2_learn/EVIDENCE.md"    "$OUT/reports/EVIDENCE_R2_learn.md"
cp1 "$D/R2_review/EVIDENCE.md"   "$OUT/reports/EVIDENCE_R2_review.md"
cp1 "$D/R2_contract/EVIDENCE.md" "$OUT/reports/EVIDENCE_R2_contract.md"
cp1 "$D/R3_map/APP_MAP.md"       "$OUT/reports/R3_APP_MAP.md"
cp1 "$D/R3_map/EVIDENCE.md"      "$OUT/reports/EVIDENCE_R3_map.md"
cp1 "$D/R3_modules/MODULES.md"   "$OUT/reports/R3_MODULES.md"
cp1 "$D/R3_modules/EVIDENCE.md"  "$OUT/reports/EVIDENCE_R3_modules.md"

# ---------- logic/ : 逻辑规格 + 伪代码 + 时序 + 审计 ----------
for f in LEARN_REVIEW_LOGIC.md PSEUDOCODE_LEARN.md PSEUDOCODE_REVIEW.md API_SEQUENCE.md; do
  cp1 "$D/R4_logic/$f" "$OUT/logic/$f"
done
for f in SPEC_LEARN.md;  do cp1 "$D/R2_learn/$f"    "$OUT/logic/$f"; done
for f in SPEC_REVIEW.md; do cp1 "$D/R2_review/$f"   "$OUT/logic/$f"; done
for f in SPEC_CONTRACT.md; do cp1 "$D/R2_contract/$f" "$OUT/logic/$f"; done
# R4_audit：并行中的审计路，产出齐全后再补
if [ -f "$D/R4_audit/AUDIT.md" ]; then cp1 "$D/R4_audit/AUDIT.md" "$OUT/logic/AUDIT.md"; else
  echo "PENDING R4_audit/AUDIT.md (not produced yet)"; fi
for f in "$D"/R4_audit/*.md; do
  [ -f "$f" ] || continue
  b=$(basename "$f"); [ "$b" = "AUDIT.md" ] && continue
  cp1 "$f" "$OUT/logic/AUDIT_$b"
done
# 代码片段（可核对原文）+ 线上只读探测响应
cpd "$D/R2_learn/snippets"    "$OUT/logic/snippets/R2_learn"
cpd "$D/R2_review/snippets"   "$OUT/logic/snippets/R2_review"
cpd "$D/R3_modules/snippets"  "$OUT/logic/snippets/R3_modules"
cpd "$D/R2_contract/probes"   "$OUT/artifacts/probes"

# ---------- artifacts/ : 可放的小体积索引/清单/脚本 ----------
cp1 "$D/A/fnames.txt"           "$OUT/artifacts/fnames.txt"
cp1 "$D/A/api_endpoints.txt"    "$OUT/artifacts/api_endpoints.txt"
cp1 "$D/A/keyword_map.json"     "$OUT/artifacts/keyword_map.json"
cp1 "$D/A/locate_keywords.txt"  "$OUT/artifacts/locate_keywords.txt"
cp1 "$D/A/keyword_analysis.log" "$OUT/artifacts/keyword_analysis.log"
cp1 "$D/A/decompile.log"        "$OUT/artifacts/decompile.log"
cp1 "$D/A/disasm.log"           "$OUT/artifacts/disasm.log"
cp1 "$D/C/meta/api-endpoints.txt" "$OUT/artifacts/api_endpoints_trackC.txt"
cp1 "$D/R3_map/_route_table.txt"  "$OUT/artifacts/route_table.txt"
cp1 "$D/R3_map/_nav_groups.txt"   "$OUT/artifacts/nav_groups.txt"
cp1 "$D/R3_split/STATS.json"      "$OUT/artifacts/R3_split_STATS.json"

# strings.tsv -> gz（≤12MB 门槛）
if [ -f "$D/A/strings.tsv" ]; then
  gzip -9 -c "$D/A/strings.tsv" > "$OUT/artifacts/strings.tsv.gz" && \
    echo "OK   strings.tsv.gz ($(wc -c < "$OUT/artifacts/strings.tsv.gz") bytes)"
fi

# 脚本（复现用）
for f in "$D"/A/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/A_$(basename "$f")"; done
for f in "$D"/B/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/B_$(basename "$f")"; done
for f in "$D"/C/tools/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/C_$(basename "$f")"; done
for f in "$D"/R3_map/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R3map_$(basename "$f")"; done
cp1 "$D/R3_modules/ctx.py"             "$OUT/artifacts/scripts/R3modules_ctx.py"
cp1 "$D/R3_modules/make_evidence.py"   "$OUT/artifacts/scripts/R3modules_make_evidence.py"
cp1 "$D/R3_modules/make_snippets.py"   "$OUT/artifacts/scripts/R3modules_make_snippets.py"
cp1 "$D/R3_split/split_decompiled.py"  "$OUT/artifacts/scripts/R3split_split_decompiled.py"
for f in "$D"/R2_learn/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2learn_$(basename "$f")"; done
for f in "$D"/R2_review/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2review_$(basename "$f")"; done
for f in "$D"/R2_contract/tools/*; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2contract_$(basename "$f")"; done
[ -f "$D/R4_audit/at.sh" ] && cp1 "$D/R4_audit/at.sh" "$OUT/artifacts/scripts/R4audit_at.sh"

# ---------- slices/ : 全 App 函数索引（R3_split） ----------
cp1 "$D/R3_split/README.md"         "$OUT/slices/README.md"
cp1 "$D/R3_split/INDEX.tsv"         "$OUT/slices/INDEX.tsv"
cp1 "$D/R3_split/FUN_ID.tsv"        "$OUT/slices/FUN_ID.tsv"
cp1 "$D/R3_split/disasm_funs.tsv"   "$OUT/slices/disasm_funs.tsv"
cp1 "$D/R3_split/modules/_INDEX.tsv" "$OUT/slices/modules_INDEX.tsv"
cp1 "$D/R3_map/_index.json"         "$OUT/slices/modules_registry.json"

echo "--- tree sizes ---"
du -sh "$OUT"/* 2>/dev/null
