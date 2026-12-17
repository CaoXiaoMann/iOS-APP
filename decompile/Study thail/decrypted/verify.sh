#!/bin/sh
# verify.sh — 交付包自校验（离线、只读）
#
#   1. 逐条校验 MANIFEST.sha256（期望 0 mismatch）
#   2. MANIFEST 行数 == 包内实际文件数（排除 MANIFEST.sha256 自身）
#   3. 打印文件数 / 总体积 / 各顶级目录分布 / MANIFEST 首尾样例
#
# 用法:  sh verify.sh          （在包根目录下执行）
set -u
cd "$(dirname "$0")" || exit 1
PKG=$(pwd)
echo "== verify.sh =="
echo "package: $PKG"

if [ ! -f MANIFEST.sha256 ]; then
  echo "FAIL: MANIFEST.sha256 missing"; exit 1
fi

echo
echo "[1/3] sha256sum -c MANIFEST.sha256"
if command -v sha256sum >/dev/null 2>&1; then
  OUT=$(sha256sum -c MANIFEST.sha256 2>&1)
  OK=$(printf '%s\n' "$OUT" | grep -c ': OK$')
  BAD=$(printf '%s\n' "$OUT" | grep -vc ': OK$')
  echo "      OK=$OK  BAD=$BAD"
  if [ "$BAD" != "0" ]; then
    echo "--- 失败条目 ---"
    printf '%s\n' "$OUT" | grep -v ': OK$' | head -20
  fi
else
  echo "      sha256sum 不可用，改用 python3"
  OK=0; BAD=0
  while IFS= read -r line; do
    d=$(printf '%s' "$line" | cut -d' ' -f1)
    f=$(printf '%s' "$line" | cut -d' ' -f3-)
    if [ -f "$f" ] && [ "$(sha256sum "$f" 2>/dev/null | cut -d' ' -f1)" = "$d" ]; then OK=$((OK+1)); else BAD=$((BAD+1)); echo "      BAD $f"; fi
  done < MANIFEST.sha256
  echo "      OK=$OK  BAD=$BAD"
fi

echo
echo "[2/3] 覆盖性"
LINES=$(wc -l < MANIFEST.sha256 | tr -d ' ')
ACTUAL=$(find . -type f ! -name MANIFEST.sha256 | wc -l | tr -d ' ')
echo "      MANIFEST 行数 : $LINES"
echo "      实际文件数    : $ACTUAL"
if [ "$LINES" = "$ACTUAL" ]; then echo "      一致 ✓"; else echo "      不一致 ✗（有文件未登记或 MANIFEST 过期，请重跑 build_zip.sh）"; fi

echo
echo "[3/3] 概况"
echo "      文件总数（含 MANIFEST）: $(find . -type f | wc -l | tr -d ' ')"
echo "      总体积                  : $(du -sh . | cut -f1)"
echo "      分目录："
for d in metadata resources native decompiled; do
  [ -d "$d" ] && printf '        %-12s %4s 文件  %s\n' "$d" "$(find "$d" -type f | wc -l | tr -d ' ')" "$(du -sh "$d" | cut -f1)"
done
echo "      MANIFEST 前 3 行："
head -3 MANIFEST.sha256 | sed 's/^/        /'
echo "      MANIFEST 后 3 行："
tail -3 MANIFEST.sha256 | sed 's/^/        /'

echo
if [ "${BAD:-1}" = "0" ] && [ "$LINES" = "$ACTUAL" ]; then
  echo "RESULT: PASS（MANIFEST 全量校验通过）"
  exit 0
else
  echo "RESULT: FAIL"
  exit 1
fi
