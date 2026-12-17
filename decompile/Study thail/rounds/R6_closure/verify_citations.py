#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_citations.py  --  StudyThai.ai 反编译 第 6 轮 / A6 路：证据链闭合程序化校验

做什么：
  1) 扫描所有轮次报告 md 里的 6-7 位数字（行号形），逐条回读 decompiled.js 对应行；
  2) 用「上下文代码 token 是否出现在被引行 ±3 行内」做程序化支撑性判定；
  3) 对 14 个关键锚点 + 4 个 API 路径锚点做存在性/行号一致性断言；
  4) 现场重算整条证据链的校验值（IPA sha256 → jsbundle md5 → decompiled.js md5 → zip sha256 …）；
  5) 输出 verify_report.json / citations.tsv / EVIDENCE_CLOSURE.md。

用法：  python3 verify_citations.py            # 全量（约 1–3 分钟）
        python3 verify_citations.py --no-md    # 只算不写 EVIDENCE_CLOSURE.md
只读 decompiled.js 与报告，只在 R6_closure/ 写产物。
"""
import os, re, sys, io, json, glob, hashlib, zipfile, binascii, collections, time

ROOT = "/var/minis/workspace/StudyThai"
DECOMP_JS = f"{ROOT}/decomp/A/decompiled.js"
DISASM = f"{ROOT}/decomp/A/disasm.hasm"
JSBUNDLE = f"{ROOT}/ipa/Payload/StudyThai.app/main.jsbundle"
IPA = "/var/minis/attachments/uploads/shared-3CBE74CB_StudyThai.ai_1.0.16.ipa"
ZIP = f"{ROOT}/decrypted/StudyThai.ai_1.0.16_decrypted.zip"
OUTDIR = f"{ROOT}/decomp/R6_closure"
MAXLINE = 2123259          # decompiled.js 行数（下面会现场重算并断言）
RNG_MAX = 2123259
NUM_RX = re.compile(r'\b(1?\d{6,7})\b')
LPREFIX_RX = re.compile(r'(?<![A-Za-z0-9_])L(\d{6,7})\b')   # L369155 风格（规格正则抓不到，补扫）

def log(*a):
    print(*a, flush=True)

# ---------------------------------------------------------------- md 清单
MD_EXPLICIT = [
    "A/REPORT.md", "B/REPORT.md", "C/REPORT.md",
    "R2_learn/SPEC_LEARN.md", "R2_learn/EVIDENCE.md",
    "R2_review/SPEC_REVIEW.md", "R2_review/EVIDENCE.md",
    "R2_contract/SPEC_CONTRACT.md", "R2_contract/EVIDENCE.md",
    "R3_map/APP_MAP.md", "R3_map/EVIDENCE.md",
    "R3_modules/MODULES.md", "R3_modules/EVIDENCE.md",
    "R3_split/README.md", "R4_audit/AUDIT.md", "R4_package/PACKAGING.md",
    "R5_report/FINAL_REPORT.md",
]
def md_files():
    out = [f"{ROOT}/decomp/{p}" for p in MD_EXPLICIT]
    out += sorted(glob.glob(f"{ROOT}/decomp/R4_logic/*.md"))
    out += sorted(glob.glob(f"{ROOT}/decomp/shared/*.md"))
    out += sorted(glob.glob(f"{ROOT}/decrypted/StudyThai.ai_1.0.16_decrypted/**/README.md"))
    out = [f for f in out if os.path.exists(f) and "R6_closure" not in f]
    return out

# ---------------------------------------------------------------- 工具
def sha256_file(path, bufsize=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while True:
            b = fh.read(bufsize)
            if not b:
                break
            h.update(b)
    return h.hexdigest()

def md5_file(path, bufsize=1 << 20):
    h = hashlib.md5()
    with open(path, "rb") as fh:
        while True:
            b = fh.read(bufsize)
            if not b:
                break
            h.update(b)
    return h.hexdigest()

def count_lines(path):
    n = 0
    with open(path, "rb") as fh:
        while True:
            b = fh.read(1 << 20)
            if not b:
                break
            n += b.count(b"\n")
    return n

# ================================================================ 1. 证据链校验值（现场计算）
def compute_chain():
    ch = {}
    ch["ipa"] = {"path": IPA, "bytes": os.path.getsize(IPA), "sha256": sha256_file(IPA)}
    app = f"{ROOT}/ipa/Payload/StudyThai.app"
    nf = nb = 0
    for r, d, fs in os.walk(app):
        for f in fs:
            p = os.path.join(r, f)
            nf += 1
            nb += os.path.getsize(p)
    ch["app_unpacked"] = {"path": app, "files": nf, "bytes": nb}
    ch["jsbundle"] = {"path": JSBUNDLE, "bytes": os.path.getsize(JSBUNDLE),
                      "md5": md5_file(JSBUNDLE), "sha256": sha256_file(JSBUNDLE)}
    # Hermes 头（magic + version）
    with open(JSBUNDLE, "rb") as fh:
        head = fh.read(16)
    ch["jsbundle"]["header_hex"] = binascii.hexlify(head).decode()
    ch["jsbundle"]["magic_hex"] = binascii.hexlify(head[0:8]).decode()
    ch["jsbundle"]["hbc_version"] = int.from_bytes(head[8:12], "little")
    ch["disasm"] = {"path": DISASM, "bytes": os.path.getsize(DISASM),
                    "md5": md5_file(DISASM), "lines": count_lines(DISASM)}
    ch["decompiled"] = {"path": DECOMP_JS, "bytes": os.path.getsize(DECOMP_JS),
                        "md5": md5_file(DECOMP_JS), "lines": count_lines(DECOMP_JS)}
    ch["zip"] = {"path": ZIP, "bytes": os.path.getsize(ZIP), "sha256": sha256_file(ZIP)}
    try:
        z = zipfile.ZipFile(ZIP)
        ch["zip"]["entries"] = len(z.namelist())
        ch["zip"]["testzip"] = z.testzip()
    except Exception as e:                                     # pragma: no cover
        ch["zip"]["error"] = repr(e)
    # MANIFEST 自校验
    man = f"{ROOT}/decrypted/StudyThai.ai_1.0.16_decrypted/MANIFEST.sha256"
    if os.path.exists(man):
        ch["manifest"] = {"lines": sum(1 for _ in open(man)), "path": man}
    # hermes-dec 版本（来自 A 路安装日志）
    plog = f"{ROOT}/decomp/A/pip_hermes.log"
    ver = None
    if os.path.exists(plog):
        m = re.search(r'hermes_dec-([0-9.]+)-py3', open(plog, errors="replace").read())
        if m:
            ver = m.group(1)
    ch["hermes_dec"] = {"version": ver, "log": plog}
    # 仓库 commit
    ch["repo"] = {}
    try:
        import subprocess
        repo = "/var/minis/workspace/iOS-APP"
        ch["repo"]["path"] = repo
        ch["repo"]["head"] = subprocess.check_output(["git", "-C", repo, "rev-parse", "HEAD"],
                                                     text=True).strip()
        ch["repo"]["subject"] = subprocess.check_output(
            ["git", "-C", repo, "log", "-1", "--format=%ci %s"], text=True).strip()
        ch["repo"]["remote"] = subprocess.check_output(
            ["git", "-C", repo, "remote", "get-url", "origin"], text=True).strip()
        ch["repo"]["dirty"] = bool(subprocess.check_output(
            ["git", "-C", repo, "status", "--porcelain"], text=True).strip())
    except Exception as e:
        ch["repo"]["error"] = repr(e)
    return ch

# ================================================================ 2. 引文扫描 + 分类
# 强引文信号
CIT_KW = re.compile(r'(行号|行|line|Line|decompiled|disasm|Function\s*#|Original name|导出|@)')
# 强非引文信号（体积 / 计数 / 时间 等）
NONCIT_KW = re.compile(r'(字节|bytes|bytesize|KiB|MiB|KB|MB|条目|文件数|个文件|文件\b|秒|毫秒|\bms\b|'
                       r'时间戳|timestamp|epoch|commitTime|占比|版本|version|Version|build|'
                       r'大小|体积|长度|数量|计数|个 key|次\b|条）|条\b|占比|%)')
STOP = set("""the and for with that this from line lines code true false null undefined POST GET PUT
http https json string number object array function const return value value2 note notes see also
file files path paths true1 loop""".split())
TOKEN_RX = re.compile(r"[A-Za-z_$/][A-Za-z0-9_$]*[A-Za-z0-9_]/?")

def strong_tokens(ctx):
    """从引文上下文抽出「像代码」的 token：camelCase / snake_case / ALLCAPS_ / 以 / 开头的路径。"""
    out = set()
    for m in TOKEN_RX.finditer(ctx):
        t = m.group(0).strip("/")
        if len(t) < 4 or t.lower() in STOP:
            continue
        codey = ("_" in t or "/" in t or re.match(r"^[A-Z][A-Z0-9_]{3,}$", t)
                 or re.match(r"^[a-z]+[A-Z][A-Za-z0-9]*$", t)
                 or re.match(r"^[a-z][a-z0-9]*$", t) and False)
        if codey:
            out.add(t)
    # 引号内的字面量（字符串常量、i18n key、路径）也算强 token
    for m in re.finditer(r"[`'\"]([A-Za-z0-9_./:%{}\[\]\- ]{4,40})[`'\"]", ctx):
        s = m.group(1).strip()
        if re.search(r"[/.:_]", s):
            out.add(s if "/" in s else s.strip("'`"))
    return out

def classify(line, start, end, num):
    """返回 (kind, why)。kind ∈ CIT / NONCIT"""
    pre = line[max(0, start - 16):start]
    post = line[end:end + 16]
    score, why = 0, []
    if CIT_KW.search(line):
        score += 2; why.append("ctx-kw")
    if pre.endswith("`") and post.startswith("`"):
        score += 2; why.append("backtick")
    if re.search(r"[LＬ]$", pre):
        score += 3; why.append("L-prefix")
    if post[:1] in "–—-~→":
        score += 2; why.append("range")
    if re.search(r"(decompiled\.js|disasm\.hasm)[^0-9]{0,4}$", pre):
        score += 3; why.append("file-prefix")
    if re.search(r"\|[\s`]*$", pre) and re.match(r"^[\s`]*\|", post):
        score += 2; why.append("table-cell")
    if NONCIT_KW.search(line) and not re.search(r"(行号|decompiled|disasm|line\s*[:@]?)", line):
        score -= 4; why.append("noncit-kw")
    return ("CIT" if score >= 2 else "NONCIT"), why

def scan_md():
    occ = []
    for f in md_files():
        rel = os.path.relpath(f, f"{ROOT}/decomp") if f.startswith(f"{ROOT}/decomp") \
            else os.path.relpath(f, ROOT)
        with open(f, encoding="utf-8", errors="replace") as fh:
            for i, line in enumerate(fh, 1):
                seen = set()
                for m in NUM_RX.finditer(line):
                    n = int(m.group(1))
                    seen.add((m.start(), n))
                    occ.append(dict(file=rel, md_line=i, num=n, start=m.start(),
                                    ctx=line[max(0, m.start() - 110):m.end() + 110].strip(),
                                    style="plain"))
                for m in LPREFIX_RX.finditer(line):
                    n = int(m.group(1))
                    if any(abs(s - m.start()) <= 1 for s, _ in seen):
                        continue
                    occ.append(dict(file=rel, md_line=i, num=n, start=m.start(),
                                    ctx=line[max(0, m.start() - 110):m.end() + 110].strip(),
                                    style="L-prefix"))
    return occ

# ================================================================ 3. 关键锚点断言表
# claims: (报告宣称行号, 出处)  probe: 该行 ±5 必须匹配的正则（内容级断言）
ANCHORS = [
    dict(id="A1",  sym="createLearnFlow", kind="func",
         claims=[(2032580, "R2_learn/SPEC_LEARN.md §E3.2、R2_learn/EVIDENCE.md E3.2、R4_logic/LEARN_REVIEW_LOGIC.md、shared/R4_logic.md")],
         probe=r"createLearnFlow"),
    dict(id="A2",  sym="LEARN_STUDY_BEFORE_TEST", kind="const", probe=r"'min': 2, 'max': 3",
         claims=[(2032996, "R5_report/FINAL_REPORT.md §290、R4_logic/LEARN_REVIEW_LOGIC.md:185、R4_audit/AUDIT.md(2032995–2033000)")],
         extra="disasm.hasm Function #73523 @0x11d `NewObjectWithBufferLong … Object: {'min': 2, 'max': 3}`"),
    dict(id="A3",  sym="LEARN_MAX_WRONG", kind="const", probe=r"r0 = 3",
         claims=[(2032995, "R4_logic/LEARN_REVIEW_LOGIC.md、shared/R4_logic.md（2032995–2033000）、FINAL_REPORT")]),
    dict(id="A4",  sym="handleLearnTestDone", kind="func", probe=r"handleLearnTestDone|StartGenerator",
         claims=[(2027752, "R4_audit/AUDIT.md #38（修正值）、FINAL_REPORT §341/§432、shared/R4_audit.md"),
                 (2027643, "R2_learn/SPEC_LEARN.md:265、R2_learn/EVIDENCE.md E5.3、shared/R2_learn.md（匿名生成器体）")]),
    dict(id="A5",  sym="createDrillQueue", kind="func", probe=r"createDrillQueue",
         claims=[(1462414, "R4_logic/LEARN_REVIEW_LOGIC.md:406、shared/R4_logic.md:23"),
                 (1462431, "任务书随附宣称『1462431 附近』")]),
    dict(id="A6",  sym="DRILL_MAX_RETRIES", kind="const", probe=r"r0 = 3",
         claims=[(1462554, "R4_audit/AUDIT.md #25、FINAL_REPORT:559/596、shared/R4_audit.md:66"),
                 (1462543, "R2_review/SPEC_REVIEW.md:294、R4_logic/PSEUDOCODE_REVIEW.md:262"),
                 (1462542, "R4_audit/AUDIT.md #25（三常量合并列）、R2_review/EVIDENCE.md E7.1 区间起点")]),
    dict(id="A7",  sym="drillAnswerWrong", kind="func", probe=r"drillAnswerWrong",
         claims=[(1462440, "R2_review/EVIDENCE.md E7.4、R4_logic/LEARN_REVIEW_LOGIC.md:406"),
                 (1462464, "任务书随附宣称『1462464 附近』（函数体）")]),
    dict(id="A8",  sym="drillNextChunk", kind="func", probe=r"drillNextChunk",
         claims=[(1462489, "R4_logic/LEARN_REVIEW_LOGIC.md:406、shared/R4_logic.md"),
                 (1462521, "任务书随附宣称『1462521 附近』（函数体）")]),
    dict(id="A9",  sym="canonicalizeSignatureQuery", kind="func", probe=r"canonicalizeSignatureQuery",
         claims=[(798983, "R2_contract/EVIDENCE.md、R2_contract/SPEC_CONTRACT.md、R5_report/FINAL_REPORT.md")]),
    dict(id="A10", sym="buildCanonicalSignaturePayload", kind="func", probe=r"buildCanonicalSignaturePayload",
         claims=[(799267, "R2_contract/EVIDENCE.md、R2_contract/SPEC_CONTRACT.md")]),
    dict(id="A11", sym="REQUEST_SIGNATURE_HEADERS", kind="const", probe=r"X-App-Signature",
         claims=[(799453, "R2_contract/EVIDENCE.md:13、R2_contract/SPEC_CONTRACT.md:194（头表字面量）"),
                 (799166, "R4_audit/AUDIT.md / R2_contract：导出名 r10='REQUEST_SIGNATURE_HEADERS'")]),
    dict(id="A12", sym="isMastered", kind="func", probe=r"isMastered",
         claims=[(1984883, "R2_learn/EVIDENCE.md E6.5、R5_report/FINAL_REPORT.md")]),
    dict(id="A13", sym="masteryLevelOf", kind="func", probe=r"masteryLevelOf",
         claims=[(2077208, "R2_learn/EVIDENCE.md E6.5、R5_report/FINAL_REPORT.md")]),
    dict(id="A14", sym="gradeAnswer", kind="func", probe=r"gradeAnswer",
         claims=[(2050151, "R2_learn/EVIDENCE.md:429、R2_review/EVIDENCE.md")]),
    # API 路径锚点（字符串）
    dict(id="S1", sym="/api/study/session", kind="str", probe=r"/api/study/session'",
         claims=[(2026416, "R2_learn/EVIDENCE.md E5.3、R4_audit/AUDIT.md #36（POST 毕业上报）")]),
    dict(id="S2", sym="/api/study/session/v3?", kind="str", probe=r"/api/study/session/v3\?",
         claims=[(2024039, "R2_learn/SPEC_LEARN.md:75、R2_review/SPEC_REVIEW.md")]),
    dict(id="S3", sym="/api/study/session/v3", kind="str", probe=r"/api/study/session/v3'",
         claims=[(2024213, "R2_review/SPEC_REVIEW.md:94（路径常量）")]),
    dict(id="S4", sym="/api/study/due-count", kind="str", probe=r"/api/study/due-count",
         claims=[(2022908, "R2_contract/SPEC_CONTRACT.md、R4_audit/AUDIT.md #14、R2_learn/SPEC_LEARN.md")]),
]
SYMS = sorted({a["sym"] for a in ANCHORS}, key=len, reverse=True)
SYM_ANCHORS = collections.defaultdict(list)
for _a in ANCHORS:
    SYM_ANCHORS[_a["sym"]].append(_a)

# ================================================================ 4. 读 decompiled.js（单趟）
def read_decompiled(needed):
    """单趟读文件：取回 needed 行；命中锚点符号的行；锚点符号附近 1200 行窗口。"""
    got = {}
    hits = collections.defaultdict(list)      # sym -> [(lineno, text)]
    windows = collections.defaultdict(list)   # anchor id -> [(lineno, text)]
    win_left = {}
    rx = re.compile("|".join(re.escape(s) for s in SYMS))
    t0 = time.time()
    with open(DECOMP_JS, encoding="utf-8", errors="replace") as fh:
        for i, line in enumerate(fh, 1):
            if i in needed:
                got[i] = line.rstrip("\n")
            m = rx.search(line)
            if m:
                s = m.group(0)
                for a in SYM_ANCHORS[s]:
                    hits[s].append((i, line.rstrip()))
                    if a["id"] not in _opened:
                        _opened.add(a["id"])
                        win_left[a["id"]] = 1500
            if win_left:
                for aid in list(win_left):
                    windows[aid].append((i, line.rstrip()))
                    win_left[aid] -= 1
                    if win_left[aid] <= 0:
                        del win_left[aid]
    log(f"  [decompiled.js 单趟扫描] {i} 行, {time.time()-t0:.1f}s, 所需行 {len(got)}/{len(needed)}")
    return got, hits, windows

_opened = set()

# ================================================================ 5. 锚点断言求值
def window_lines(a, windows, got):
    """锚点窗口（含命中行前 8 行），按行号排序去重。"""
    w = list(windows.get(a["id"], []))
    return w

def resolve_anchor(a, hits, windows, got):
    hs = hits.get(a["sym"], [])
    win = windows.get(a["id"], [])
    winmap = {n: t for n, t in win}
    res = dict(id=a["id"], sym=a["sym"], kind=a["kind"], occurrences=len(hs),
               exists=len(hs) > 0, canonical=[], def_line=None, export_line=None,
               span=None, canonical_note="")
    if not hs:
        return res
    if a["kind"] == "func":
        dn = [n for n, t in hs if f"// Original name: {a['sym']}" in t]
        res["def_line"] = dn[0] if dn else hs[0][0]
        exp = [n for n, t in win if f"['{a['sym']}'] = " in t and n >= res["def_line"]]
        res["export_line"] = exp[0] if exp else None
        end = res["export_line"] if res["export_line"] else res["def_line"] + 60
        res["span"] = (res["def_line"], end)
        res["canonical"] = [res["def_line"]] + ([res["export_line"]] if res["export_line"] else [])
        res["canonical_note"] = f"定义 {res['def_line']} / 导出 {res['export_line']} / 体跨度 {res['span'][0]}–{res['span'][1]}"
    elif a["kind"] == "const":
        nn = [n for n, t in hs if f"'{a['sym']}'" in t]
        res["def_line"] = nn[0] if nn else hs[0][0]
        slot = None
        for n in range(res["def_line"] - 9, res["def_line"]):
            t = winmap.get(n, "")
            m = re.search(r"_closure\d+_slot(\d+)", t)
            if m:
                slot = m.group(1)
        slot_line = None
        if slot is not None:
            for n, t in win:
                if n > res["def_line"] and re.search(rf"var _closure\d+_slot{slot} = ", t):
                    slot_line = n
                    break
        res["slot"] = slot
        res["slot_line"] = slot_line
        res["value_line"] = (slot_line - 1) if slot_line else None
        res["canonical"] = [x for x in [res["def_line"], slot_line, res["value_line"],
                                        (slot_line - 2) if slot_line else None] if x]
        res["canonical_note"] = (f"名 {res['def_line']} / slot{slot} 赋值 {slot_line} / 值 {res['value_line']}")
    else:  # str
        res["canonical"] = [n for n, t in hs][:6]
        res["def_line"] = res["canonical"][0]
        res["canonical_note"] = "字面量出现行 " + ",".join(str(x) for x in res["canonical"][:4])
    return res

def judge_claim(a, res, claim, got):
    """返回 (verdict, 说明)"""
    probe = a.get("probe")
    # 1) ±5 命中某个 canonical 行
    near = [(abs(claim - c), c) for c in res["canonical"]]
    near.sort()
    if near and near[0][0] <= 5:
        return "PASS", f"±5 命中 canonical {near[0][1]}（偏差 {claim - near[0][1]:+d}）"
    # 2) 内容 probe 命中
    if probe:
        seg = {k: got.get(k, "") for k in range(claim - 5, claim + 6)}
        for k in sorted(seg):
            if re.search(probe, seg[k]):
                return "PASS(内容)", f"第 {k} 行匹配 /{probe}/（偏差 {claim - k:+d}）"
    # 3) 落在函数体跨度内
    if res["span"] and res["span"][0] - 2 <= claim <= res["span"][1] + 2:
        return "PASS(体)", f"落在锚点体跨度 {res['span'][0]}–{res['span'][1]} 内"
    if res["kind"] == "const" and res["value_line"] and abs(claim - res["value_line"]) <= 400:
        return "FAIL", f"既非名行也非值行；最近 canonical = {near[0][1] if near else '无'}（偏差 {claim - (near[0][1] if near else 0):+d}）"
    return "FAIL", f"最近 canonical = {near[0][1] if near else '无'}（偏差 {claim - (near[0][1] if near else 0):+d}），且 probe 未命中"

# ================================================================ 6. 主流程
def main():
    write_md = "--no-md" not in sys.argv
    os.makedirs(OUTDIR, exist_ok=True)
    log("[1/6] 证据链校验值（现场计算）…")
    chain = compute_chain()
    log("      IPA sha256   =", chain["ipa"]["sha256"])
    log("      jsbundle md5 =", chain["jsbundle"]["md5"], " hbc v", chain["jsbundle"]["hbc_version"])
    log("      decomp.js md5=", chain["decompiled"]["md5"], chain["decompiled"]["lines"], "行")
    log("      zip sha256   =", chain["zip"]["sha256"], chain["zip"]["entries"], "条目")

    log("[2/6] 扫描报告 md …")
    occ = scan_md()
    files = md_files()
    log(f"      {len(files)} 个 md，{len(occ)} 个 6–7 位数字")

    # needed: 全部 in-range 行号 ∪ 锚点 claim±6
    needed = set()
    for o in occ:
        if 1 <= o["num"] <= RNG_MAX:
            needed.add(o["num"])
            for k in range(-3, 4):
                if 1 <= o["num"] + k <= RNG_MAX:
                    needed.add(o["num"] + k)
    for a in ANCHORS:
        for c, _src in a["claims"]:
            for k in range(-6, 7):
                if 1 <= c + k <= RNG_MAX:
                    needed.add(c + k)

    log("[3/6] 回读 decompiled.js …")
    got, hits, windows = read_decompiled(needed)

    log("[4/6] 判定每条引文 …")
    for o in occ:
        if not (1 <= o["num"] <= RNG_MAX):
            o["cls"], o["verdict"] = "OUT_OF_RANGE", "OUT-OF-RANGE"
    # 分类需要 md 原行——按 (文件,行号) 重扫一次
    idx = collections.defaultdict(list)
    for o in occ:
        idx[(o["file"], o["md_line"])].append(o)
    for f in files:
        rel = os.path.relpath(f, f"{ROOT}/decomp") if f.startswith(f"{ROOT}/decomp") \
            else os.path.relpath(f, ROOT)
        for i, line in enumerate(open(f, encoding="utf-8", errors="replace"), 1):
            group = idx.get((rel, i))
            if not group:
                continue
            for o in group:
                n = o["num"]
                if not (1 <= n <= RNG_MAX):
                    continue
                pos = line.find(str(n), max(0, o["start"] - 2))
                pos = pos if pos >= 0 else o["start"]
                cls, why = classify(line, pos, pos + len(str(n)), n)
                o["cls"], o["why"] = cls, why
                if cls == "NONCIT":
                    o["verdict"] = "FILTERED-NONCIT"; continue
                txt = got.get(n, "")
                if not txt.strip():
                    o.update(verdict="MISS-EMPTY", actual=txt); continue
                toks = strong_tokens(o["ctx"])
                win = [got.get(k, "") for k in range(n - 3, n + 4)]
                ok = sorted(t for t in toks if any(t in w for w in win))
                o.update(verdict=("OK-TOKEN" if ok else ("MISS-TOKEN" if toks else "OK-NOANCHOR")),
                         actual=txt.rstrip()[:200], tokens=sorted(toks)[:8], tok_hits=ok[:6])
