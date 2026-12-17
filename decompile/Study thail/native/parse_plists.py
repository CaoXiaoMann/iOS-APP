#!/usr/bin/env python3
import os, plistlib, json, sys

APP = "/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app"
OUT = "/var/minis/workspace/StudyThai/decomp/B/plists"
os.makedirs(OUT, exist_ok=True)

found = []
for root, dirs, files in os.walk(APP):
    for f in files:
        p = os.path.join(root, f)
        if not (f.endswith(".plist") or f.endswith(".xcprivacy")):
            continue
        with open(p, "rb") as fh:
            head = fh.read(8)
        kind = "?"
        if head.startswith(b"bplist00"):
            kind = "bplist"
        elif head.startswith(b"bplist16"):
            kind = "bplist16"
        elif head.lstrip().startswith(b"<"):
            kind = "xml"
        else:
            kind = "other:" + head[:4].hex()
        rel = os.path.relpath(p, APP).replace("/", "__")
        entry = {"path": rel, "orig": p, "kind": kind, "size": os.path.getsize(p)}
        try:
            with open(p, "rb") as fh:
                obj = plistlib.load(fh)
            entry["ok"] = True
            entry["top_type"] = type(obj).__name__
            entry["keys"] = list(obj.keys()) if isinstance(obj, dict) else None
            outp = os.path.join(OUT, rel + ".xml")
            with open(outp, "wb") as fh:
                plistlib.dump(obj, fh, fmt=plistlib.FMT_XML, sort_keys=True)
            entry["xml"] = outp
            # also json
            def conv(o):
                if isinstance(o, bytes):
                    return "b64:" + o.hex()
                if isinstance(o, dict):
                    return {str(k): conv(v) for k, v in o.items()}
                if isinstance(o, (list, tuple)):
                    return [conv(v) for v in o]
                return o
            outp2 = os.path.join(OUT, rel + ".json")
            with open(outp2, "w") as fh:
                json.dump(conv(obj), fh, ensure_ascii=False, indent=2)
            entry["json"] = outp2
        except Exception as e:
            entry["ok"] = False
            entry["err"] = str(e)
        found.append(entry)

with open("/var/minis/workspace/StudyThai/decomp/B/plists/_index.json", "w") as fh:
    json.dump(found, fh, ensure_ascii=False, indent=2)

for e in found:
    print(f"{e['kind']:8s} {e['size']:7d} ok={e.get('ok')} {e['path']} keys={e.get('keys') if len(str(e.get('keys')))<300 else 'many'}")
print("total", len(found))
