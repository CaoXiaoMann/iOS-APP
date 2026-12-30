#!/usr/bin/env bash
# 构建时注入 www 兜底：从线上拉现行内容（62 文件），逐文件校验 SHA-256，不进 Git 仓。
# 用法（macOS / GitHub Actions，工程根目录）：bash scripts/inject-www.sh
set -euo pipefail
BASE="https://taiyu-cards.pages.dev"
DEST="ThaiCards/Resources/www"
rm -rf "$DEST"
mkdir -p "$DEST"
curl -fsSL --retry 3 --retry-delay 2 "$BASE/app-content/manifest.json" -o /tmp/taiyu-manifest.json
python3 - "$BASE" "$DEST" <<'PY'
import json, hashlib, pathlib, sys, urllib.request
base, dest = sys.argv[1], pathlib.Path(sys.argv[2])
m = json.load(open("/tmp/taiyu-manifest.json"))
ver = m["contentVersion"]; files = m["files"]
print(f"contentVersion={ver} files={len(files)}")
def safe_rel(raw):
    assert raw and not raw.startswith("/") and "\\" not in raw and ":" not in raw, f"bad path: {raw}"
    parts = raw.split("/")
    assert all(part not in ("", ".", "..") for part in parts), f"unsafe path segment: {raw}"
    return raw
paths = [safe_rel(f["path"]) for f in files]
assert files and "index.html" in paths, "manifest missing index.html"
assert len(set(paths)) == len(paths), "manifest duplicate paths"
for f in files:
    assert int(f["size"]) >= 0, f"negative size: {f['path']}"
    p = dest / f["path"]; p.parent.mkdir(parents=True, exist_ok=True)
    url = f"{base}/app-content/{ver}/{f['path']}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"})
    data = None
    for attempt in range(3):
        try:
            data = urllib.request.urlopen(req, timeout=60).read(); break
        except Exception:
            if attempt == 2: raise
            import time; time.sleep(3)
    assert len(data) == f["size"], (f["path"], len(data), f["size"])
    assert hashlib.sha256(data).hexdigest() == f["sha256"], f["path"]
    p.write_bytes(data)
(dest / "content-version.txt").write_text(ver)
print("www injected OK", ver)
PY
# project.yml 须把 www 作为文件夹引用（folder reference）加入 resources，避免拍平丢目录结构；
# 并把 Assets.xcassets 加入 resources、ASSETCATALOG_COMPILER_APPICON_NAME=AppIcon。
