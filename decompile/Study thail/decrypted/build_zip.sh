#!/bin/sh
# build_zip.sh — 打包 StudyThai.ai 1.0.16 解密包
#
#   1. 重算 MANIFEST.sha256（包内所有文件，相对路径排序）
#   2. 打 zip：优先用系统 zip，缺失则回退 Python zipfile（deflate, 保留目录结构）
#   3. 输出 StudyThai.ai_1.0.16_decrypted.zip 并打印大小/条目数
#
# 用法:
#   sh build_zip.sh              # 正常打包
#   LEVEL=9 sh build_zip.sh      # 指定压缩级别 (0-9, 默认 6)
#   NO_MANIFEST=1 sh build_zip.sh  # 跳过 MANIFEST 重算（调试用）
set -eu

BASE=/var/minis/workspace/StudyThai/decrypted
PKG="$BASE/StudyThai.ai_1.0.16_decrypted"
ZIP="$BASE/StudyThai.ai_1.0.16_decrypted.zip"
LEVEL=${LEVEL:-6}

if [ ! -d "$PKG" ]; then echo "ERROR: package dir missing: $PKG" >&2; exit 1; fi
if [ ! -f "$PKG/README.md" ]; then echo "ERROR: README.md missing, is this the package?" >&2; exit 1; fi

# ---------- 1. MANIFEST.sha256 ----------
if [ "${NO_MANIFEST:-0}" != "1" ]; then
  echo "[1/3] 生成 MANIFEST.sha256 ..."
  rm -f "$PKG/MANIFEST.sha256"
  ( cd "$PKG" && find . -type f ! -name MANIFEST.sha256 -print | sed 's|^\./||' \
      | LC_ALL=C sort | while IFS= read -r f; do sha256sum "$f"; done ) > "$PKG/MANIFEST.sha256"
  echo "      $(wc -l < "$PKG/MANIFEST.sha256") 个文件已登记"
else
  echo "[1/3] 跳过 MANIFEST"
fi

# ---------- 2. zip ----------
echo "[2/3] 打包 -> $ZIP (level $LEVEL)"
rm -f "$ZIP"
if command -v zip >/dev/null 2>&1; then
  ( cd "$BASE" && zip -q -r -"$LEVEL" -X "$ZIP" "StudyThai.ai_1.0.16_decrypted" )
  TOOL=zip
else
  BASE="$BASE" ZIP="$ZIP" LEVEL="$LEVEL" python3 - <<'PYEOF'
import os, zipfile
base = os.environ["BASE"]; zp = os.environ["ZIP"]; lvl = int(os.environ["LEVEL"])
root = os.path.join(base, "StudyThai.ai_1.0.16_decrypted")
files = []
for dp, dn, fn in os.walk(root):
    for f in fn:
        p = os.path.join(dp, f)
        files.append(os.path.relpath(p, base))
files.sort()
with zipfile.ZipFile(zp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=lvl) as z:
    for rel in files:
        src = os.path.join(base, rel)
        zi = zipfile.ZipInfo.from_file(src, rel)
        zi.compress_type = zipfile.ZIP_DEFLATED
        zi.external_attr = 0o644 << 16
        with open(src, "rb") as fh:
            z.writestr(zi, fh.read(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=lvl)
print("python zipfile: wrote %d entries" % len(files))
PYEOF
  TOOL=python-zipfile
fi

# ---------- 3. 报告 ----------
if [ ! -f "$ZIP" ]; then echo "ERROR: zip not created" >&2; exit 1; fi
SZ=$(wc -c < "$ZIP")
ENT=$(python3 -c "import zipfile,sys; print(len(zipfile.ZipFile(sys.argv[1]).namelist()))" "$ZIP")
echo "[3/3] 完成 ($TOOL)"
echo "      zip : $ZIP"
echo "      size: $SZ bytes ($(awk "BEGIN{printf \"%.2f MiB\", $SZ/1048576}"))"
echo "      entries: $ENT"
echo "      pkg : $(du -sk "$PKG" | cut -f1) KiB on disk"
