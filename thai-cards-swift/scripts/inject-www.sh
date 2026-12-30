#!/usr/bin/env bash
# 构建时注入 www 兜底：从线上拉现行内容（62 文件），逐文件校验 SHA-256，不进 Git 仓。
# 用法（macOS / GitHub Actions，工程根目录）：bash scripts/inject-www.sh
set -euo pipefail
BASE="https://taiyu-cards.pages.dev"
DEST="ThaiCards/Resources/www"
mkdir -p "$DEST"
curl -fsSL "$BASE/app-content/manifest.json" -o /tmp/taiyu-manifest.json
python3 - "$BASE" "$DEST" <<'PY'
import json, hashlib, pathlib, sys, urllib.request
base, dest = sys.argv[1], pathlib.Path(sys.argv[2])
m = json.load(open("/tmp/taiyu-manifest.json"))
ver = m["contentVersion"]; files = m["files"]
print(f"contentVersion={ver} files={len(files)}")
for f in files:
    p = dest / f["path"]; p.parent.mkdir(parents=True, exist_ok=True)
    url = f"{base}/app-content/{ver}/{f['path']}"
    data = urllib.request.urlopen(url, timeout=60).read()
    assert len(data) == f["size"], (f["path"], len(data), f["size"])
    assert hashlib.sha256(data).hexdigest() == f["sha256"], f["path"]
    p.write_bytes(data)
(dest / "content-version.txt").write_text(ver)
print("www injected OK", ver)
PY
# project.yml 须把 www 作为文件夹引用（folder reference）加入 resources，避免拍平丢目录结构；
# 并把 Assets.xcassets 加入 resources、ASSETCATALOG_COMPILER_APPICON_NAME=AppIcon。
