#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
review_miss.py -- StudyThai.ai 反编译 第 7 轮 / A7 路：MISS-TOKEN 行号复核闭合

输入：decomp/R6_closure/citations.tsv（只读）中 verdict=MISS-TOKEN 的列（719 条引用 / 406 个去重行号）
      原始报告 md（只读，用于还原引文上下文）+ decomp/A/decompiled.js（只读）
输出：decomp/R7_miss/miss_review.json   逐条复核结果（机器可读）
      decomp/R7_miss/miss_rows.tsv      逐条复核结果（人工可读）

判定类别（5 类，严格按任务书）：
  OK-IN-FUNCTION  token 出现在被引行所属（具名）函数体内 —— ±200 行内命中 / 祖先函数体内命中 /
                  引文所引字面量（含中文 i18n 值）就在被引行 ±3 → 可接受
  OK-ANON-BODY    行号指向匿名闭包/生成器体，token 在体内 ±200（或同一匿名体）内 → 可接受
  OFF-BY          ±200 内与所属函数体内均无命中，但 token 落在「附近某个函数」（≤3000 行）→ 给建议行号
  WRONG-LINE      token 存在但只在 >3000 行外 / 与该行毫无关系 → 疑似错行
  NO-TOKEN        抽不出可用代码 token（纯中文/伪代码别名）→ 自动判不了

用法： python3 decomp/R7_miss/review_miss.py            # 全量复核，写 json/tsv
      python3 decomp/R7_miss/review_miss.py --stdout   # 只打印摘要
"""
import os, re, sys, json, time, collections, subprocess, tempfile

ROOT = "/var/minis/workspace/StudyThai"
DECOMP = f"{ROOT}/decomp/A/decompiled.js"
CIT = f"{ROOT}/decomp/R6_closure/citations.tsv"
OUTDIR = f"{ROOT}/decomp/R7_miss"
RNG_MAX = 2123259
WIN = 200            # 可接受窗口（±200 行，任务书口径）
NEAR_OFFBY = 3000    # OFF-BY 上限；超过即 WRONG-LINE
RARE_MAX = 40        # token 出现次数 ≤40 才当作「可判定的锚点 token」
GENERIC = set("POST GET PUT DELETE http https true false JSON API URL Text View Style Sheet".split())

# ------------------------------------------------------------------ token 抽取（与 R6 verify_citations.py 同一套 strong_tokens）
STOP = set("""the and for with that this from line lines code true false null undefined POST GET PUT
http https json string number object array function const return value value2 note notes see also
file files path paths true1 loop""".split())
TOKEN_RX = re.compile(r"[A-Za-z_$/][A-Za-z0-9_$]*[A-Za-z0-9_]/?")


def strong_tokens(ctx):
    out = set()
    for m in TOKEN_RX.finditer(ctx):
        t = m.group(0).strip("/")
        if len(t) < 4 or t.lower() in STOP:
            continue
        codey = ("_" in t or "/" in t or re.match(r"^[A-Z][A-Z0-9_]{3,}$", t)
                 or re.match(r"^[a-z]+[A-Z][A-Za-z0-9]*$", t)
                 or re.match(r"^[A-Z][a-z]+[A-Z][A-Za-z0-9]*$", t))
        if codey:
            out.add(t)
    for m in re.finditer(r"[`'\"]([A-Za-z0-9_./:%{}\[\]\- ]{4,40})[`'\"]", ctx):
        s = m.group(1).strip()
        if re.search(r"[/.:_]", s):
            out.add(s if "/" in s else s.strip("'`"))
    out = {t for t in out if not re.search(r"\.(md|js|tsv|json|py|hasm|txt|png|zip|ipa)$", t)
           and t not in ("decompiled.js", "disasm.hasm") and " " not in t}
    return out


CJK_RX = re.compile(r'[\u4e00-\u9fff][\u4e00-\u9fff0-9A-Za-z，。、·：]{3,}')
QUOTE_RX = re.compile(r"[`'\"]([^`'\"]{3,60})[`'\"]")


def literals(line):
    """从 md 行抽「可核对字面量」：中文片段 + 反引号/引号内的短串。"""
    out = {m.group(0) for m in CJK_RX.finditer(line)}
    out |= {m.group(1).strip() for m in QUOTE_RX.finditer(line) if len(m.group(1).strip()) >= 3}
    return {x for x in out if x.strip()}


RANGE_RX = re.compile(r'(\d{6,7})\s*(?:–|—|-|~|至|到|→|\.\.)\s*(?:L)?(\d{6,7})')


# ------------------------------------------------------------------ 1. 读 citations.tsv
def load_miss():
    rows = []
    with open(CIT, encoding="utf-8", errors="replace") as fh:
        hdr = fh.readline().rstrip("\n").split("\t")
        idx = {h: i for i, h in enumerate(hdr)}
        for ln in fh:
            p = ln.rstrip("\n").split("\t")
            if len(p) < len(hdr):
                p += [""] * (len(hdr) - len(p))
            if p[idx["verdict"]].strip() != "MISS-TOKEN":
                continue
            rows.append(dict(file=p[idx["file"]], md_line=int(p[idx["md_line"]]),
                             line_no=int(p[idx["line_no"]]), style=p[idx["style"]],
                             cls=p[idx["class"]], ts_actual=p[idx["actual_code_line"]],
                             ctx=p[idx["context"]]))
    return rows


MDCACHE = {}


def md_line_text(file_rel, md_line):
    if file_rel not in MDCACHE:
        for cand in (f"{ROOT}/decomp/{file_rel}", f"{ROOT}/{file_rel}"):
            if os.path.exists(cand):
                MDCACHE[file_rel] = open(cand, encoding="utf-8", errors="replace").read().split("\n")
                break
        else:
            MDCACHE[file_rel] = None
    lines = MDCACHE[file_rel]
    if not lines or md_line - 1 >= len(lines):
        return ""
    return lines[md_line - 1]


# ------------------------------------------------------------------ 2. 全局 token 出现位置（rg 一次）
def _rg_run(pats, pos):
    if not pats:
        return
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as tf:
        tf.write("\n".join(pats) + "\n")
        pat = tf.name
    try:
        out = subprocess.run(["rg", "-F", "-n", "-o", "--no-heading", "-f", pat, DECOMP],
                             capture_output=True, text=True).stdout
    finally:
        os.unlink(pat)
    for ln in out.splitlines():
        k, sep, tok = ln.partition(":")
        if not sep:
            continue
        try:
            pos[tok].append(int(k))
        except ValueError:
            continue


def token_positions(tokens, chunk=200):
    """token -> [line_no, ...]。

    注意：rg 多模式（Aho-Corasick）有「遮蔽」行为 —— 若 pattern A 是 B 的前缀（同起点取短者）
    或后缀（左端先命中 B 后跳过 A），B/A 会漏报。实测 1209 个 token 一次跑只命中 713 个，
    分块去冲突后升到 8xx。这里分块跑 3 趟：(a) 全量 (b) 去掉「是别人真前缀」的短 token
    (c) 去掉「含别人做前缀/后缀」的长 token，取并集。
    """
    pos = collections.defaultdict(list)
    toks = sorted(set(tokens))
    for i in range(0, len(toks), chunk):
        ch = toks[i:i + chunk]
        cset = set(ch)
        is_prefix_of_other = {t for t in ch if any(u != t and u.startswith(t) for u in cset)}
        has_other_prefix_or_suffix = {
            t for t in ch
            if any(u != t and (t.startswith(u) or t.endswith(u)) for u in cset)}
        _rg_run(ch, pos)
        _rg_run([t for t in ch if t not in is_prefix_of_other], pos)
        _rg_run([t for t in ch if t not in has_other_prefix_or_suffix], pos)
    for k in list(pos):
        pos[k] = sorted(set(pos[k]))
    return pos


# ------------------------------------------------------------------ 3. 单趟扫 decompiled.js：取回行 + 函数帧栈
FN_RX = re.compile(r'^\s*(?:var\s+)?[A-Za-z0-9_$.]+\s*=\s*function\s*\*?\s*\([^)]*\)\s*\{')
NAMED_RX = re.compile(r'//\s*Original name:\s*([^,]+),')
STR_RX = re.compile(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`")


def scan_decompiled(needed_lines):
    got, frames, stack, line_frame = {}, [], [], {}
    depth = 0
    with open(DECOMP, encoding="utf-8", errors="replace") as fh:
        for i, raw in enumerate(fh, 1):
            txt = raw.rstrip("\n")
            if i in needed_lines:
                got[i] = txt
                line_frame[i] = stack[-1] if stack else None
            if "{" not in txt and "}" not in txt and not FN_RX.match(txt):
                continue
            s = STR_RX.sub("''", txt)
            op, cl = s.count("{"), s.count("}")
            if FN_RX.match(txt) and op > 0:
                nm = NAMED_RX.search(txt)
                depth += op - cl
                frames.append(dict(start=i, end=RNG_MAX, open_depth=depth,
                                   name=(nm.group(1).strip() if nm else None),
                                   header=txt.strip()[:110]))
                stack.append(len(frames) - 1)
                continue
            if op or cl:
                depth += op - cl
                while stack and depth < frames[stack[-1]]["open_depth"]:
                    frames[stack.pop()]["end"] = i
    return got, frames, line_frame


# ------------------------------------------------------------------ 4. 复核
def main():
    only_stdout = "--stdout" in sys.argv
    rows = load_miss()
    print(f"MISS-TOKEN 引用 {len(rows)} 条 / 去重行号 {len({r['line_no'] for r in rows})} 个")

    for r in rows:
        line = md_line_text(r["file"], r["md_line"])
        r["md_text"] = line
        toks = strong_tokens(line) | strong_tokens(r["ctx"])
        r["tokens_raw"] = sorted(toks)
        r["lits"] = sorted(literals(line))
        r["ranges"] = [(int(a), int(b)) for a, b in RANGE_RX.findall(line)
                       if 0 < int(a) < int(b) <= RNG_MAX and int(b) - int(a) <= 30000]
        for n in re.findall(r'\b(1?\d{6,7})\b', line):
            r["ranges"].append((int(n), int(n)))

    all_toks = set()
    for r in rows:
        all_toks |= set(r["tokens_raw"])
    pos = token_positions(all_toks)
    cnt = {t: len(v) for t, v in pos.items()}
    print(f"候选 token {len(all_toks)} 个，产物中真实存在 {len(cnt)} 个")

    # 锚点 token：存在 + 非通用 + 稀有
    for r in rows:
        live = [t for t in r["tokens_raw"] if t in cnt and t not in GENERIC and len(t) >= 5]
        rare = [t for t in live if cnt[t] <= RARE_MAX]
        r["anchors"] = rare or [t for t in live if cnt[t] <= 300] or live
        r["anchor_rare"] = bool(rare)
        r["tok_counts"] = {t: cnt[t] for t in r["tokens_raw"] if t in cnt}

    needed = set()
    for r in rows:
        n = r["line_no"]
        for k in range(n - WIN, n + WIN + 1):
            if 1 <= k <= RNG_MAX:
                needed.add(k)
        needed.add(n)
        for k in range(n - 3, n + 4):
            if 1 <= k <= RNG_MAX:
                needed.add(k)
        for t in r["anchors"]:
            for x in pos[t]:
                if abs(x - n) <= NEAR_OFFBY:
                    for k in range(x - 3, x + 4):
                        if 1 <= k <= RNG_MAX:
                            needed.add(k)
                else:
                    for k in range(x, x + 1):
                        needed.add(k)
    print(f"需回读 {len(needed)} 行 …", flush=True)
    got, frames, line_frame = scan_decompiled(needed)
    print(f"  函数帧 {len(frames)} 个", flush=True)

    # 祖先链
    frame_by_start = {f["start"]: k for k, f in enumerate(frames)}
    parent = {}
    st = []
    for k, f in enumerate(frames):
        while st and frames[st[-1]]["end"] < f["start"]:
            st.pop()
        parent[k] = st[-1] if st else None
        st.append(k)

    def fn_of(ln):
        fi = line_frame.get(ln)
        if fi is not None:
            return fi
        best = None
        for k, f in enumerate(frames):
            if f["start"] <= ln <= f["end"]:
                if best is None or f["start"] > frames[best]["start"]:
                    best = k
        return best

    def ancestors(fi, limit=6):
        out, cur, n = [], fi, 0
        while cur is not None and n < limit:
            out.append(cur)
            cur = parent.get(cur)
            n += 1
        return out

    for r in rows:
        n = r["line_no"]
        anchors = r["anchors"]
        r["actual"] = (got.get(n) or r["ts_actual"] or "").strip()[:200]
        r["win3"] = " ⏎ ".join((got.get(k) or "").strip()[:90] for k in range(n - 3, n + 4) if (got.get(k) or "").strip())[:400]
        if not anchors:
            r["verdict"] = "NO-TOKEN"
            r["note"] = "抽不出可用代码 token（纯中文/伪代码别名/通用词）"
            continue
        fi = fn_of(n)
        f = frames[fi] if fi is not None else None
        named = bool(f and f["name"])

        # (A) ±WIN 命中
        hits = {}
        for t in anchors:
            hs = [x for x in pos[t] if abs(x - n) <= WIN]
            if hs:
                hits[t] = hs
        # (B) 祖先链函数体内命中
        body = {}
        for aidx in ancestors(fi):
            fa = frames[aidx]
            for t in anchors:
                hs = [x for x in pos[t] if fa["start"] <= x <= fa["end"]]
                if hs:
                    body.setdefault(t, (hs, aidx))
        if hits:
            t0 = sorted(hits, key=lambda t: min(abs(x - n) for x in hits[t]))[0]
            h0 = min(hits[t0], key=lambda x: abs(x - n))
            r["verdict"] = "OK-IN-FUNCTION" if named else "OK-ANON-BODY"
            r["note"] = "±%d 行内命中 token=`%s`@%d(Δ%+d)；所属=%s" % (
                WIN, t0, h0, h0 - n, (f["name"] if named else "匿名闭包/生成器"))
            r["hit_line"] = h0
            r["evidence"] = "%d: %s" % (h0, (got.get(h0) or "").strip()[:150])
            continue
        if body:
            t0, (hs, aidx) = sorted(body.items(),
                                    key=lambda kv: min(abs(x - n) for x in kv[1][0]))[0]
            h0 = min(hs, key=lambda x: abs(x - n))
            fa = frames[aidx]
            if aidx == fi:
                r["verdict"] = "OK-IN-FUNCTION" if named else "OK-ANON-BODY"
                r["note"] = "同一函数体内命中（超出 ±%d）token=`%s`@%d(Δ%+d)；所属=%s" % (
                    WIN, t0, h0, h0 - n, (fa["name"] if named else "匿名闭包/生成器"))
            else:
                r["verdict"] = "OK-IN-FUNCTION"
                r["note"] = "祖先函数体内命中 token=`%s`@%d(Δ%+d)；所属外层函数=%s@%d" % (
                    t0, h0, h0 - n, fa["name"] or "(匿名)", fa["start"])
            r["hit_line"] = h0
            r["evidence"] = "%d: %s" % (h0, (got.get(h0) or "").strip()[:150])
            continue
        # (B2) 模块注册行（__d bind）→ 归属「刚结束的同模块工厂体」（其次：紧随的工厂体）
        prevs = sorted(((n - fs["end"], k) for k, fs in enumerate(frames)
                        if fs["end"] < n and n - fs["end"] <= 60), key=lambda x: x[0])
        nexts = sorted(((fs["start"] - n, k) for k, fs in enumerate(frames)
                        if fs["start"] > n and fs["start"] - n <= 60), key=lambda x: x[0])
        for _tag, cand in (("prev", prevs[:2]), ("next", nexts[:2])):
            sib_hit = None
            fs = None
            for _d, k in cand:
                fs = frames[k]
                for t in anchors:
                    hs = [x for x in pos[t] if fs["start"] <= x <= fs["end"]]
                    if hs:
                        h0 = min(hs, key=lambda x: abs(x - n))
                        if sib_hit is None or abs(h0 - n) < abs(sib_hit[0] - n):
                            sib_hit = (h0, t)
            if sib_hit:
                h0, t0 = sib_hit
                r["verdict"] = "OK-IN-FUNCTION"
                r["note"] = ("行号=模块注册(__d bind)行，token=`%s`@%d(Δ%+d) 落在同模块工厂体内"
                             "（%s@%d–%d）→ 模块级锚点，可接受"
                             % (t0, h0, h0 - n, fs["name"] or "匿名工厂", fs["start"], fs["end"]))
                r["hit_line"] = h0
                r["evidence"] = "%d: %s" % (h0, (got.get(h0) or "").strip()[:150])
                break
        if r.get("verdict") == "OK-IN-FUNCTION" and "模块注册" in (r.get("note") or ""):
            continue

        # (C) 字面量命中（中文 i18n 值 / 反引号字面量就在被引行 ±3）
        lit_hit = None
        for lit in r["lits"]:
            for k in range(n - 3, n + 4):
                if lit and lit in (got.get(k) or ""):
                    lit_hit = (lit, k)
                    break
            if lit_hit:
                break
        if lit_hit:
            r["verdict"] = "OK-IN-FUNCTION"
            r["note"] = "引文字面量 `%s` 就在第 %d 行（Δ%+d）；行号指向该字面量本身，支撑成立" % (
                lit_hit[0][:40], lit_hit[1], lit_hit[1] - n)
            r["hit_line"] = lit_hit[1]
            r["evidence"] = "%d: %s" % (lit_hit[1], (got.get(lit_hit[1]) or "").strip()[:150])
            continue
        # (D) md 行自带区间覆盖
        rng_hit = None
        for t in anchors:
            for x in pos[t]:
                for a, b in r["ranges"]:
                    if a <= x <= b and a < b:
                        rng_hit = (t, x, a, b)
                        break
                if rng_hit:
                    break
            if rng_hit:
                break
        if rng_hit:
            r["verdict"] = "OFF-BY"
            t, x, a, b = rng_hit
            r["note"] = ("±%d 内无命中；token=`%s`@%d 落在 md 行自身区间 %d–%d 内（Δ%+d）→ 区间引用可接受"
                         % (WIN, t, x, a, b, x - n))
            r["hit_line"] = x
            r["range_ok"] = True
            r["evidence"] = "%d: %s" % (x, (got.get(x) or "").strip()[:150])
            fi2 = fn_of(x)
            f2 = frames[fi2] if fi2 is not None else None
            r["suggest_line"] = x
            r["suggest_fn"] = (f2["name"] if (f2 and f2["name"]) else
                               ("(匿名 %s)" % f2["header"][:50] if f2 else "?"))
            r["suggest_fn_start"] = f2["start"] if f2 else None
            continue
        # (E) OFF-BY / WRONG-LINE
        best = None
        for t in anchors:
            for x in pos[t]:
                d = abs(x - n)
                if best is None or d < best[0]:
                    best = (d, t, x)
        d, t0, x0 = best
        r["hit_line"] = x0
        r["delta"] = x0 - n
        r["suggest_line"] = x0
        fi2 = fn_of(x0)
        f2 = frames[fi2] if fi2 is not None else None
        r["suggest_fn"] = (f2["name"] if (f2 and f2["name"]) else
                           ("(匿名 %s)" % f2["header"][:50] if f2 else "?"))
        r["suggest_fn_start"] = f2["start"] if f2 else None
        r["evidence"] = "%d: %s" % (x0, (got.get(x0) or "").strip()[:150])
        if d <= NEAR_OFFBY:
            r["verdict"] = "OFF-BY"
            r["note"] = ("±%d/函数体内均无命中；token=`%s` 最近在 %d(Δ%+d)，属 %s@%s"
                         % (WIN, t0, x0, x0 - n, r["suggest_fn"], r["suggest_fn_start"]))
        else:
            r["verdict"] = "WRONG-LINE"
            r["note"] = ("±%d/函数体内/≤%d 外均无命中；token=`%s` 最近在 %d(Δ%+d)，属 %s@%s"
                         % (WIN, NEAR_OFFBY, t0, x0, x0 - n, r["suggest_fn"], r["suggest_fn_start"]))

    # ---------------- 汇总
    by_verdict = collections.Counter(r["verdict"] for r in rows)
    by_line = collections.defaultdict(list)
    for r in rows:
        by_line[r["line_no"]].append(r)
    line_verdict = {n: collections.Counter(x["verdict"] for x in rs).most_common(1)[0][0]
                    for n, rs in by_line.items()}
    print("\n== 逐条（%d 条引用） ==" % len(rows))
    for v, c in by_verdict.most_common():
        print(f"  {v:16s} {c:5d}")
    lv = collections.Counter(line_verdict.values())
    print("\n== 按去重行号（%d 个，取多数票） ==" % len(by_line))
    for v, c in lv.most_common():
        print(f"  {v:16s} {c:5d}")

    # token 计数分布（调试用）
    rare_n = sum(1 for r in rows if r["anchor_rare"])
    print(f"\n有稀有锚点 token 的引用: {rare_n}/{len(rows)}")

    if not only_stdout:
        os.makedirs(OUTDIR, exist_ok=True)
        keep = ["verdict", "line_no", "delta", "file", "md_line", "anchors", "tok_counts",
                "note", "actual", "evidence", "hit_line", "suggest_line", "suggest_fn",
                "suggest_fn_start", "range_ok", "lits", "ranges", "md_text", "win3", "tokens_raw"]
        with open(f"{OUTDIR}/miss_review.json", "w", encoding="utf-8") as fh:
            json.dump(dict(generated=time.strftime("%Y-%m-%d %H:%M:%S"),
                           n_rows=len(rows), n_lines=len(by_line),
                           by_verdict=dict(by_verdict), line_verdict=dict(lv),
                           rows=[{k: r.get(k) for k in keep} for r in rows]),
                      fh, ensure_ascii=False, indent=1)
        cols = ["verdict", "line_no", "delta", "file", "md_line", "anchors", "note",
                "actual", "evidence", "suggest_line", "suggest_fn", "suggest_fn_start",
                "md_text"]
        with open(f"{OUTDIR}/miss_rows.tsv", "w", encoding="utf-8") as fh:
            fh.write("\t".join(cols) + "\n")
            for r in sorted(rows, key=lambda x: (x["verdict"], x["line_no"], x["file"], x["md_line"])):
                fh.write("\t".join([
                    r["verdict"], str(r["line_no"]), str(r.get("delta", "")), r["file"],
                    str(r["md_line"]), ",".join(r["anchors"])[:100],
                    (r.get("note") or "").replace("\t", " ")[:220],
                    (r.get("actual") or "").replace("\t", " ")[:160],
                    (r.get("evidence") or "").replace("\t", " ")[:160],
                    str(r.get("suggest_line", "") or ""),
                    (r.get("suggest_fn") or "").replace("\t", " ")[:60],
                    str(r.get("suggest_fn_start", "") or ""),
                    (r.get("md_text") or "").replace("\t", " ")[:300]]) + "\n")
        print(f"\n→ {OUTDIR}/miss_review.json, miss_rows.tsv")
    return rows


if __name__ == "__main__":
    main()
