#!/bin/sh
# assemble_v3.sh — R5 C5 路：终版解密包 v3 装配（幂等）
#
#   把 decomp/ 下最新成果同步进交付包 decompiled/：
#     reports/   A/B/C 报告 + FINAL_REPORT.md(R5 A5) + shared_*.md(全部) + EVIDENCE + APP_MAP/MODULES
#     logic/     LEARN_REVIEW_LOGIC / PSEUDOCODE_* / API_SEQUENCE / SPEC_* / AUDIT.md(R4 审计, 已产出) + snippets/
#     artifacts/ 小体积索引与清单 + probes/ + audit/(R4 审计数据) + scripts/(全部复现脚本)
#     slices/    全 App 函数索引（索引 + 说明；modules/*.txt 144MB 不入包）
#
#   保留手写说明：decompiled/README.md、artifacts/README.md、slices/NOTE.md
#   只写：decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/
set -u
ROOT=/var/minis/workspace/StudyThai
D="$ROOT/decomp"
PKG="$ROOT/decrypted/StudyThai.ai_1.0.16_decrypted"
OUT="$PKG/decompiled"

# ---------- 幂等清理：只清机器生成的目录/文件 ----------
rm -rf "$OUT/reports" "$OUT/logic/snippets" "$OUT/artifacts/scripts" "$OUT/artifacts/probes" "$OUT/artifacts/audit"
rm -f  "$OUT/slices/"*.tsv "$OUT/slices/"*.json
mkdir -p "$OUT/reports" "$OUT/logic" "$OUT/artifacts/scripts" "$OUT/artifacts/probes" "$OUT/artifacts/audit" "$OUT/slices"

cp1() { if [ -f "$1" ]; then cp -f "$1" "$2" && echo "OK   $(basename "$1") -> ${2#$PKG/}"; else echo "MISS $1"; fi; }
cpd() { if [ -d "$1" ]; then mkdir -p "$2" && cp -Rf "$1"/. "$2"/ && echo "OK   $1/ -> ${2#$PKG/}"; else echo "MISS $1/"; fi; }
pend(){ echo "PENDING $1 (尚未产出)"; }

# ---------- reports/ ----------
cp1 "$D/A/REPORT.md" "$OUT/reports/A_REPORT.md"
cp1 "$D/B/REPORT.md" "$OUT/reports/B_REPORT.md"
cp1 "$D/C/REPORT.md" "$OUT/reports/C_REPORT.md"

if [ -f "$D/R5_report/FINAL_REPORT.md" ]; then
  cp1 "$D/R5_report/FINAL_REPORT.md" "$OUT/reports/FINAL_REPORT.md"
else
  pend "decomp/R5_report/FINAL_REPORT.md"
fi

for f in "$D"/shared/*.md; do
  [ -f "$f" ] || continue
  cp1 "$f" "$OUT/reports/shared_$(basename "$f")"
done

cp1 "$D/R2_learn/EVIDENCE.md"    "$OUT/reports/EVIDENCE_R2_learn.md"
cp1 "$D/R2_review/EVIDENCE.md"   "$OUT/reports/EVIDENCE_R2_review.md"
cp1 "$D/R2_contract/EVIDENCE.md" "$OUT/reports/EVIDENCE_R2_contract.md"
cp1 "$D/R3_map/APP_MAP.md"       "$OUT/reports/R3_APP_MAP.md"
cp1 "$D/R3_map/EVIDENCE.md"      "$OUT/reports/EVIDENCE_R3_map.md"
cp1 "$D/R3_modules/MODULES.md"   "$OUT/reports/R3_MODULES.md"
cp1 "$D/R3_modules/EVIDENCE.md"  "$OUT/reports/EVIDENCE_R3_modules.md"

# ---------- logic/ ----------
for f in LEARN_REVIEW_LOGIC.md PSEUDOCODE_LEARN.md PSEUDOCODE_REVIEW.md API_SEQUENCE.md; do
  cp1 "$D/R4_logic/$f" "$OUT/logic/$f"
done
cp1 "$D/R2_learn/SPEC_LEARN.md"     "$OUT/logic/SPEC_LEARN.md"
cp1 "$D/R2_review/SPEC_REVIEW.md"   "$OUT/logic/SPEC_REVIEW.md"
cp1 "$D/R2_contract/SPEC_CONTRACT.md" "$OUT/logic/SPEC_CONTRACT.md"

if [ -f "$D/R4_audit/AUDIT.md" ]; then
  cp1 "$D/R4_audit/AUDIT.md" "$OUT/logic/AUDIT.md"
else
  pend "decomp/R4_audit/AUDIT.md"
fi
for f in "$D"/R4_audit/*.md; do
  [ -f "$f" ] || continue
  b=$(basename "$f"); [ "$b" = "AUDIT.md" ] && continue
  cp1 "$f" "$OUT/logic/AUDIT_$b"
done

cpd "$D/R2_learn/snippets"   "$OUT/logic/snippets/R2_learn"
cpd "$D/R2_review/snippets"  "$OUT/logic/snippets/R2_review"
cpd "$D/R3_modules/snippets" "$OUT/logic/snippets/R3_modules"
cpd "$D/R2_contract/probes"  "$OUT/artifacts/probes"

# ---------- artifacts/ ----------
cp1 "$D/A/fnames.txt"            "$OUT/artifacts/fnames.txt"
cp1 "$D/A/api_endpoints.txt"     "$OUT/artifacts/api_endpoints.txt"
cp1 "$D/A/keyword_map.json"      "$OUT/artifacts/keyword_map.json"
cp1 "$D/A/locate_keywords.txt"   "$OUT/artifacts/locate_keywords.txt"
cp1 "$D/A/keyword_analysis.log"  "$OUT/artifacts/keyword_analysis.log"
cp1 "$D/A/decompile.log"         "$OUT/artifacts/decompile.log"
cp1 "$D/A/disasm.log"            "$OUT/artifacts/disasm.log"
cp1 "$D/C/meta/api-endpoints.txt" "$OUT/artifacts/api_endpoints_trackC.txt"
cp1 "$D/R3_map/_route_table.txt"  "$OUT/artifacts/route_table.txt"
cp1 "$D/R3_map/_nav_groups.txt"   "$OUT/artifacts/nav_groups.txt"
cp1 "$D/R3_split/STATS.json"      "$OUT/artifacts/R3_split_STATS.json"

if [ -f "$D/A/strings.tsv" ]; then
  gzip -9 -c "$D/A/strings.tsv" > "$OUT/artifacts/strings.tsv.gz" && \
    echo "OK   strings.tsv.gz ($(wc -c < "$OUT/artifacts/strings.tsv.gz") bytes)"
fi

# R4 审计数据（复核记录）
cp1 "$D/R4_audit/checks.tsv"  "$OUT/artifacts/audit/checks.tsv"
cp1 "$D/R4_audit/results.tsv" "$OUT/artifacts/audit/results.tsv"

# 脚本（复现用，前缀标来源）
for f in "$D"/A/*.py;   do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/A_$(basename "$f")"; done
for f in "$D"/B/*.py;   do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/B_$(basename "$f")"; done
for f in "$D"/C/tools/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/C_$(basename "$f")"; done
for f in "$D"/R2_learn/*.py;   do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2learn_$(basename "$f")"; done
for f in "$D"/R2_review/*.py;  do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2review_$(basename "$f")"; done
for f in "$D"/R2_contract/tools/*; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R2contract_$(basename "$f")"; done
for f in "$D"/R3_map/*.py;     do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R3map_$(basename "$f")"; done
for f in "$D"/R3_modules/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R3modules_$(basename "$f")"; done
for f in "$D"/R3_split/*.py;   do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R3split_$(basename "$f")"; done
for f in "$D"/R4_audit/*.sh;   do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R4audit_$(basename "$f")"; done
cp1 "$D/R4_package/assemble.sh" "$OUT/artifacts/scripts/R4pkg_assemble.sh"
cp1 "$D/R5_pkg/assemble_v3.sh"  "$OUT/artifacts/scripts/R5pkg_assemble_v3.sh"
cp1 "$D/R5_pkg/verify_zip.py"   "$OUT/artifacts/scripts/R5pkg_verify_zip.py"
cp1 "$ROOT/decrypted/build_zip.sh" "$OUT/artifacts/scripts/R5pkg_build_zip.sh"
for f in "$D"/R5_sig/tools/*.py; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R5sig_$(basename "$f")"; done
for f in "$D"/R5_sig/*.py;       do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/scripts/R5sig_$(basename "$f")"; done
for f in "$D"/R5_sig/probes/*.txt; do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/probes/$(basename "$f")"; done
for f in "$D"/R5_sig/*.json;     do [ -f "$f" ] && cp1 "$f" "$OUT/artifacts/audit/$(basename "$f")"; done
for f in "$D"/R5_sig/*.md;       do [ -f "$f" ] && cp1 "$f" "$OUT/reports/R5_SIG_$(basename "$f")"; done
[ -f "$D/R5_sig/EVIDENCE.md" ] && cp1 "$D/R5_sig/EVIDENCE.md" "$OUT/reports/EVIDENCE_R5_sig.md"

# ---------- slices/ ----------
cp1 "$D/R3_split/README.md"            "$OUT/slices/README.md"
cp1 "$D/R3_split/INDEX.tsv"            "$OUT/slices/INDEX.tsv"
cp1 "$D/R3_split/FUN_ID.tsv"           "$OUT/slices/FUN_ID.tsv"
[ -f "$D/R3_split/DUPES.tsv" ] && cp1 "$D/R3_split/DUPES.tsv" "$OUT/slices/DUPES.tsv"
cp1 "$D/R3_split/disasm_funs.tsv"      "$OUT/slices/disasm_funs.tsv"
cp1 "$D/R3_split/modules/_INDEX.tsv"   "$OUT/slices/modules_INDEX.tsv"
[ -f "$D/R3_map/_index.json" ] && cp1 "$D/R3_map/_index.json" "$OUT/slices/modules_registry.json"

echo "--- decompiled/ 现状 ---"
du -sh "$OUT"/* 2>/dev/null
echo "文件数: $(find "$OUT" -type f | wc -l)"
