#!/usr/bin/env python3
# verify_zip.py — 终版解密包 zip 完整性校验（R5 C5）
#
#   1. zipfile.testzip() 必须为 None
#   2. 条目数 / 压缩后总字节 / 解压后总字节 / 重复条目
#   3. 解压到临时目录，按 MANIFEST.sha256 逐条 sha256 校验（0 mismatch）
#   4. MANIFEST 覆盖性：zip 内除 MANIFEST.sha256 外的每个文件都在 MANIFEST 中且无多余条目
#   5. 打印 zip 的 sha256 与大小
#
# 用法: python3 verify_zip.py [zip路径] [--keep]
import hashlib
import os
import shutil
import sys
import tempfile
import zipfile

DEFAULT_ZIP = "/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip"
PKGDIR = "StudyThai.ai_1.0.16_decrypted"


def sha256_path(p, chunk=1 << 20):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while True:
            b = f.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    keep = "--keep" in sys.argv
    zp = args[0] if args else DEFAULT_ZIP
    if not os.path.isfile(zp):
        print("ERROR: zip not found:", zp)
        return 2

    print("zip      :", zp)
    print("zip size : {:,} bytes ({:.2f} MiB)".format(os.path.getsize(zp), os.path.getsize(zp) / 1048576))
    print("zip sha256:", sha256_path(zp))

    with zipfile.ZipFile(zp) as z:
        bad = z.testzip()
        print("testzip():", "None (OK)" if bad is None else "BAD -> " + str(bad))
        names = z.namelist()
        dups = sorted({n for n in names if names.count(n) > 1})
        comp = sum(i.compress_size for i in z.infolist())
        uncomp = sum(i.file_size for i in z.infolist())
        print("entries  : {}".format(len(names)))
        print("  compressed   : {:,} bytes ({:.2f} MiB)".format(comp, comp / 1048576))
        print("  uncompressed : {:,} bytes ({:.2f} MiB)".format(uncomp, uncomp / 1048576))
        print("  ratio        : {:.2f}%".format(100.0 * comp / uncomp if uncomp else 0))
        print("duplicates   : {}".format(len(dups)))
        for d in dups[:10]:
            print("   DUP", d)
        # 目录条目（zip 内以 / 结尾）
        dirs = [n for n in names if n.endswith("/")]
        print("dir entries  : {}".format(len(dirs)))
        missing_top = sorted({n.split("/")[0] for n in names} - {PKGDIR})
        print("top-level names outside package dir:", missing_top or "none")

    tmp = tempfile.mkdtemp(prefix="verify_zip_")
    try:
        with zipfile.ZipFile(zp) as z:
            z.extractall(tmp)
        root = os.path.join(tmp, PKGDIR)
        mf = os.path.join(root, "MANIFEST.sha256")
        if not os.path.isfile(mf):
            print("ERROR: MANIFEST.sha256 not in zip")
            return 3
        listed = {}
        for line in open(mf, encoding="utf-8"):
            line = line.rstrip("\n")
            if not line:
                continue
            digest, rel = line.split("  ", 1)
            listed[rel] = digest
        ok = bad = 0
        mismatched = []
        for rel, digest in sorted(listed.items()):
            p = os.path.join(root, rel)
            if not os.path.isfile(p):
                bad += 1
                mismatched.append((rel, "MISSING"))
                continue
            if sha256_path(p) == digest:
                ok += 1
            else:
                bad += 1
                mismatched.append((rel, "SHA-MISMATCH"))
        print("MANIFEST lines: {}  (OK {} / BAD {})".format(len(listed), ok, bad))
        for rel, why in mismatched[:20]:
            print("   ", why, rel)

        # MANIFEST 覆盖性
        actual = set()
        for dp, dn, fn in os.walk(root):
            for f in fn:
                rel = os.path.relpath(os.path.join(dp, f), root)
                if rel == "MANIFEST.sha256":
                    continue
                actual.add(rel)
        not_listed = sorted(actual - set(listed))
        ghost = sorted(set(listed) - actual)
        print("files in zip (excl. MANIFEST): {}".format(len(actual)))
        print("not in MANIFEST: {}".format(not_listed or "none"))
        print("in MANIFEST but absent: {}".format(ghost or "none"))

        # 抽样抽检（前/中/后各 3 条再单独打印）
        sample = sorted(listed)[:: max(1, len(listed) // 9)][:9]
        print("sample spot-check:")
        for rel in sample:
            p = os.path.join(root, rel)
            got = sha256_path(p)
            print("   {} {}  {}".format("OK " if got == listed[rel] else "BAD", got[:16], rel))

        ok_all = (bad == 0 and not dups and not not_listed and not ghost)
        print("VERDICT:", "PASS" if ok_all else "FAIL")
        if keep:
            print("kept extraction at:", tmp)
        return 0 if ok_all else 1
    finally:
        if not keep:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
