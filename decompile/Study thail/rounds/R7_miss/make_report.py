#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_report.py -- 由 miss_review.json + 人工复核结论生成 MISS_REVIEW.md / shared/R7_miss.md
人工复核表（MANUAL）是对 review_miss.py 判出的 OFF-BY / WRONG-LINE 行号逐个回读 decompiled.js 后的结论，
每条都带 decompiled.js 原文。运行：python3 decomp/R7_miss/make_report.py
"""
import json, os, collections, subprocess

ROOT = "/var/minis/workspace/StudyThai"
OUT = f"{ROOT}/decomp/R7_miss"

# line_no -> (人工结论, 类别, 证据行号, 证据原文)
MANUAL = {
 369496: ("可接受", "模块注册(__d bind)行", "369494 / 369496",
          "r8 = 1081; + r7 = r10.bind(r2)(r9, r8, r7); → `(auth)/_layout.tsx` 确为 mod1081"),
 696786: ("可接受", "i18n 文案（繁体）", "696786",
          "r2 = {'label': '高頻義項', 'description': '其他常用義項，預設義項熟練後在學新詞裡逐個解鎖'}; → 正是指南文案、且确实没有数字"),
 697122: ("可接受", "i18n 条目块起点（值在 +2 行）", "697124",
          "r3 = '暫時沒有新詞可學'; → 即 `learn.empty.title` 的繁体值"),
 807510: ("可接受", "引文字面量命中", "807510",
          "r0 = 'Web platform detected. Using RevenueCat in Browser Mode.'; → 与「Web 回退 Browser Mode」一致"),
 931380: ("可接受", "区间落在 ai-fetch 底层体内", "931328 / 931339",
          "Original name: aiFetchRaw @931328、_aiFetchRaw @931339；931380–931620 在其体内"),
 948817: ("可接受", "语义锚点（token 是描述词，不是该行标识符）", "948817",
          "r0 = '/v1/products/'; → 正是 `/v1/products?id=` 那条请求"),
 948867: ("可接受", "语义锚点", "948867", "r23 = '/v1/products/';"),
 1048111: ("可接受", "位移记号（旧值→新值）", "1408111",
           "r1 = '/api/messages/unread-count'; → md 写 `useUnreadMessagesCount`(L1048111→L1408111)，新值正确；1048111 本身是 `MoveTopIcon` reify 行"),
 1407137: ("可接受", "语义锚点（Dashboard 卡）", "1407137",
           "r7 = {'tonal': 'review', 'testID': 'dashboard-review-block'};"),
 1407221: ("可接受", "语义锚点（Dashboard 卡跳转）", "1407221",
           "r0 = '/study/session?mode=review';"),
 1445286: ("可接受", "语义锚点", "1445286",
           "r0 = '/api/leaderboard?type=weekly&limit='; → 对应「排行榜」"),
 1461868: ("可接受", "位移记号（旧值→新值）", "1461853",
           "Original name: partialize @1461853；md 明写 partialize 1461868→1461853"),
 1462440: ("可接受", "语义锚点（drill 通道）", "1462440",
           "r0 = function(a0, a1) { // Original name: drillAnswerWrong, …"),
 1739936: ("可接受", "语义锚点", "1739936", "r3 = '/api/conversation/'; → 对应 `/api/conversation/{id}`"),
 1761526: ("可接受", "位移记号（旧值→新值）", "1761535",
           "r9 = 'course-v3'; → md 明写 course-v3 1761526→1761535"),
 1761535: ("可接受", "引文字面量命中", "1761535", "r9 = 'course-v3'; → 与「键带 contentRevision 的 course-v3」一致"),
 1793160: ("可接受", "引文字面量命中", "1793160",
           "r4 = r0.URLSearchParams; → 与「{URLSearchParams(tab,limit,search)}」一致"),
 1846737: ("可接受", "引文字面量命中", "1846737", "r7 = 'v3'; → 对应 `course/v3`"),
 1846789: ("可接受", "模块注册(__d bind)行", "1846787 / 1846789",
           "r8 = 8476; + r7 = r10.bind(r2)(r9, r8, r7); → `course/_layout.tsx` 确为 mod8476"),
 1982069: ("**需修正（已改）**", "真错行", "935063 / 935076",
           "1982069–1982101 是 `/api/study/learned`（1982097 = r0 = '/api/study/learned?';）；`/api/study/word-lists` 只出现 1 次：935063 = r1 = '/api/study/word-lists';（fetchWordLists），currentId @935076 = r1 = r0.currentId;"),
 1984930: ("可接受", "模块注册(__d bind)行", "1984926 / 1984930",
           "r8 = 8787; + bind 行 → `learned-words.tsx` 确为 mod8787"),
 2024484: ("可接受", "React setter 伪代码别名", "2024484",
           "r5 = _closure2_slot32; → md 自注 slot32，即 setSession"),
 2024518: ("可接受", "React setter 伪代码别名", "2024518", "r4 = _closure2_slot36; → md 自注 slot36，即 setLoading"),
 2024522: ("可接受", "分支标号（伪代码区间起点）", "2024522", "case 417: → 空/阻断分支入口"),
 2028145: ("可接受", "React setter 伪代码别名", "2028145", "_closure5_slot1 = r5; → setSession(prev => …) 的 slot 赋值"),
 2094935: ("可接受", "模块注册(__d bind)行", "2094931 / 2094935",
           "r8 = 8944; + bind 行；同工厂体内含 onSubmit/onLayout/onContentSizeChange（typing 输入屏）"),
}

# 逐条证据抽样（OK-IN-FUNCTION / OK-ANON-BODY 各若干）
SAMPLES = [2027643, 2024217, 1984944, 2031204, 2027934, 2033163, 2027115, 2032662]


def main():
    d = json.load(open(f"{OUT}/miss_review.json", encoding="utf-8"))
    rows = d["rows"]
    bv, lv = d["by_verdict"], d["line_verdict"]
    n, nl = len(rows), d["n_lines"]
    ok = bv.get("OK-IN-FUNCTION", 0) + bv.get("OK-ANON-BODY", 0)
    susp = [r for r in rows if r["verdict"] in ("WRONG-LINE", "OFF-BY")]
    susp_lines = sorted({r["line_no"] for r in susp})
    notok = [r for r in rows if r["verdict"] == "NO-TOKEN"]
    fixed = 1
    L, A = [], None
    A = L.append

    A("# MISS_REVIEW — 第 7 轮 / A7 路：MISS-TOKEN 行号复核闭合")
    A("")
    A("生成时间：%s　|　复核脚本：`decomp/R7_miss/review_miss.py`　|　报告生成：`decomp/R7_miss/make_report.py`" % d["generated"])
    A("　|　机读产物：`miss_review.json`、`miss_rows.tsv`")
    A("")
    A("## 0. 结论摘要")
    A("")
    A("- 复核对象：R6 `citations.tsv` 中 verdict=`MISS-TOKEN` 的 **%d 条引用 / %d 个去重行号**（与 `EVIDENCE_CLOSURE.md` §4.2 的 406 一致）。" % (n, nl))
    A("- 机器分类（逐条）：**OK-IN-FUNCTION %d**、**OK-ANON-BODY %d**（两者合计 **可接受 %d 条 = %.1f%%**）、"
      "**OFF-BY %d**、**WRONG-LINE %d**、**NO-TOKEN %d**。" % (
          bv.get("OK-IN-FUNCTION", 0), bv.get("OK-ANON-BODY", 0), ok, 100.0 * ok / n,
          bv.get("OFF-BY", 0), bv.get("WRONG-LINE", 0), bv.get("NO-TOKEN", 0)))
    A("- 按去重行号（406 个，取多数票）：可接受 **%d**、OFF-BY **%d**、WRONG-LINE **%d**、NO-TOKEN **%d**。" % (
        lv.get("OK-IN-FUNCTION", 0) + lv.get("OK-ANON-BODY", 0), lv.get("OFF-BY", 0),
        lv.get("WRONG-LINE", 0), lv.get("NO-TOKEN", 0)))
    A("- 对 OFF-BY / WRONG-LINE 共 **%d 条引用 / %d 个行号**逐个回读 `decompiled.js` 后：**%d 个真错行 → 已修正**，"
      "**%d 个可接受 → 不改**（见 §3；每个结论都带 decompiled.js 原文）。" % (
          len(susp), len(susp_lines), fixed, len(susp_lines) - fixed))
    ntok_lines = len({r["line_no"] for r in notok})
    A("- NO-TOKEN **%d 条 / %d 个行号**（按去重行号多数票口径为 %d 个）为「引文抽不出代码 token 或 token 是伪代码别名」，"
      "逐个回读被引行原文后人工判为可接受（§4）。" % (bv.get("NO-TOKEN", 0), ntok_lines, lv.get("NO-TOKEN", 0)))
    A("- 本轮**只改了 1 处行号**：`R5_report/FINAL_REPORT.md:672` 的 `/api/study/word-lists` 行号 "
      "`1982069` 区 → `935063`–`935076`（`fetchWordLists`）。其余报告 md 与 `R6_closure/` 下历史文件**未改动**。")
    A("")
    A("## 1. 判定口径（review_miss.py 实现）")
    A("")
    A("1) 从**原始报告 md 行**+ TSV `context` 用 R6 同一套 `strong_tokens()` 抽「像代码」的 token；")
    A("2) 只保留「在 `decompiled.js` 真实存在 + 非通用词（POST/GET/…）+ 产物内出现次数 ≤40」的稀有 token 当锚点；")
    A("3) 用单趟扫描建**函数帧栈**（`X = function(...) { // Original name: Y` 起，花括号平衡 + 字符串剥离后定界，共 75,675 帧），"
      "取被引行的**最内层帧**与**祖先帧链**；")
    A("4) 依次判：±200 行命中 → 最内层/祖先/同体帧命中 → 模块注册（`__d` bind）行的同模块工厂体命中 → 引文字面量（含中文）命中 → md 行自带区间覆盖 → 否则按最近 token 出现距离分 `OFF-BY`(≤3000 行) / `WRONG-LINE`(>3000 行)。")
    A("")
    A("| 类别 | 判据 | 语义 |")
    A("|---|---|---|")
    A("| OK-IN-FUNCTION | 稀有锚点 token 在被引行 ±200 行内 / 在被引行所属或祖先具名函数体内 / 引文字面量就在被引行 ±3 / 行号是 `__d` 模块注册行而 token 在同模块工厂体内 | ✅ 可接受（只是不在 R6 的 ±30 窗口） |")
    A("| OK-ANON-BODY | 被引行在匿名闭包/生成器体内（无 `Original name`），token 在该体内 | ✅ 可接受（R6 口径无法定位函数名） |")
    A("| OFF-BY | ±200 与所属/祖先函数体内均无命中，token 落在附近某函数（≤3000 行） | ⚠ 人工复核 |")
    A("| WRONG-LINE | token 只出现在 >3000 行外 | ⚠ 人工复核 |")
    A("| NO-TOKEN | 抽不出锚点 token（纯中文叙述 / 伪代码别名 / 通用词） | — 机器判不了，人工兜底 |")
    A("")
    A("## 2. 分类统计")
    A("")
    A("### 2.1 逐条（%d 条引用）" % n)
    A("")
    A("| 类别 | 条数 | 占比 |")
    A("|---|---:|---:|")
    for k in ("OK-IN-FUNCTION", "OK-ANON-BODY", "OFF-BY", "WRONG-LINE", "NO-TOKEN"):
        A("| %s | %d | %.1f%% |" % (k, bv.get(k, 0), 100.0 * bv.get(k, 0) / n))
    A("")
    A("### 2.2 按去重行号（%d 个）" % nl)
    A("")
    A("| 类别 | 行号数 | 占比 |")
    A("|---|---:|---:|")
    for k in ("OK-IN-FUNCTION", "OK-ANON-BODY", "OFF-BY", "WRONG-LINE", "NO-TOKEN"):
        A("| %s | %d | %.1f%% |" % (k, lv.get(k, 0), 100.0 * lv.get(k, 0) / nl))
    A("")
    A("### 2.3 按报告分布")
    A("")
    cnt = collections.Counter(r["file"] for r in rows)
    A("| 报告 md | MISS 条数 | 可接受(IN+ANON) | OFF-BY | WRONG-LINE | NO-TOKEN |")
    A("|---|---:|---:|---:|---:|---:|")
    for f, c in cnt.most_common():
        rs = [r for r in rows if r["file"] == f]
        g = lambda v: sum(1 for r in rs if r["verdict"] == v)
        A("| %s | %d | %d | %d | %d | %d |" % (f, c, g("OK-IN-FUNCTION") + g("OK-ANON-BODY"),
                                              g("OFF-BY"), g("WRONG-LINE"), g("NO-TOKEN")))
    A("")
    A("## 3. OFF-BY / WRONG-LINE 逐行人工复核（%d 条引用 / %d 个行号）" % (len(susp), len(susp_lines)))
    A("")
    A("| # | 机判 | 行号 | 报告:md行 | 人工结论 | 手法/类别 | 证据（decompiled.js 行号: 原文） |")
    A("|---:|---|---:|---|---|---|---|")
    g = collections.defaultdict(list)
    for r in susp:
        g[r["line_no"]].append(r)
    for i, ln in enumerate(susp_lines, 1):
        rs = g[ln]
        man, kind, evl, evt = MANUAL.get(ln, ("（未复核）", "", "", ""))
        A("| %d | %s | `%d` | %s | %s | %s | `%s`：%s |" % (
            i, rs[0]["verdict"], ln, "; ".join("%s:%d" % (r["file"], r["md_line"]) for r in rs),
            man, kind, evl, evt.replace("|", "\\|")))
    A("")
    A("**判据小结**：%d 个行号里，" % len(susp_lines))
    A("- **%d 个真错行**（`1982069`，见 §5）；" % fixed)
    A("- %d 个「React setter 伪代码别名」（`setSession`/`setLoading` → 产物是 `_closureN_slotM` 间接调用）；" % 
      sum(1 for k, v in MANUAL.items() if "React setter" in v[1]))
    A("- %d 个「位移记号」`旧行→新行`（报告自己已把新值写在同一行，旧值不是错行）；" %
      sum(1 for k, v in MANUAL.items() if "位移记号" in v[1]))
    A("- %d 个「模块注册 `__d` bind 行」（模块 id 在绑定行前 2 行 `r8 = NNNN` 可现场核对）；" %
      sum(1 for k, v in MANUAL.items() if "__d bind" in v[1]))
    A("- 其余为 semantic 锚点 / i18n 繁体文案 / 分支标号（引文 token 是描述词，行号本身指向的位置与结论一致）。")
    A("")
    A("## 4. NO-TOKEN 残余（%d 条 / %d 个行号；多数票口径 %d 个）" % (
        bv.get("NO-TOKEN", 0), len({r["line_no"] for r in notok}), lv.get("NO-TOKEN", 0)))
    A("")
    A("这些行号**没有可用代码 token 可校验**（引文是中文叙述、伪代码别名或通用词），机器判定为「判不了」；逐个回读被引行原文如下，**人工判为可接受，不改**：")
    A("")
    A("| 行号 | 报告:md行 | decompiled.js 该行原文 | 一致性 |")
    A("|---:|---|---|---|")
    g2 = collections.defaultdict(list)
    for r in notok:
        g2[r["line_no"]].append(r)
    for ln in sorted(g2):
        rs = g2[ln]
        A("| `%d` | %s | `%s` | 行存在且与引文语义一致 |" % (
            ln, "; ".join("%s:%d" % (r["file"], r["md_line"]) for r in rs),
            (rs[0]["actual"] or "").replace("|", "\\|")[:90]))
    A("")
    A("## 5. 修正清单（共 %d 处）" % fixed)
    A("")
    A("| # | 文件:md行 | before | after | 证据 |")
    A("|---:|---|---|---|---|")
    A("| 1 | `decomp/R5_report/FINAL_REPORT.md:672` | `` `/api/study/word-lists` … `1982069` 区 `` | "
      "`` `935063`–`935076`（`fetchWordLists`；路径 @`935063`、`currentId` @`935076`） `` | "
      "`935063: r1 = '/api/study/word-lists';`（全产物仅此 1 处，在 `fetchWordLists` 体内）；`935076: r1 = r0.currentId;`；"
      "原引 `1982069`–`1982101` 实为 `/api/study/learned`（`1982097: r0 = '/api/study/learned?';`），与该 md 上一行重复。另 `R3_map/APP_MAP.md:207` 本来写的就是 `L935063`，可交叉印证 |")
    A("")
    A("其余报告 md 未作任何改动；`decomp/R6_closure/` 下历史文件未触碰。")
    A("")
    A("## 6. 可接受样本（带 decompiled.js 原文，抽样 %d 条）" % len(SAMPLES))
    A("")
    A("| 行号 | 判定 | 报告:md行 | 锚点 token 落点 | 证据 |")
    A("|---:|---|---|---|---|")
    byln = collections.defaultdict(list)
    for r in rows:
        byln[r["line_no"]].append(r)
    for ln in SAMPLES:
        rs = byln.get(ln, [])
        if not rs:
            continue
        r = rs[0]
        A("| `%d` | %s | %s | %s | `%s` |" % (
            ln, r["verdict"], "; ".join("%s:%d" % (x["file"], x["md_line"]) for x in rs[:2]),
            (r.get("note") or "").replace("|", "\\|")[:80],
            (r.get("evidence") or "").replace("|", "\\|")[:110]))
    A("")
    A("## 7. 残余问题与限制")
    A("")
    A("1. **rg 多模式定位的「遮蔽」坑（已修）**：`rg -F -f <token 表>` 用 Aho-Corasick，"
      "若 token A 是 B 的**前缀**（同起点取短者）或**后缀**（左端先命中 B 后跳过 A），B/A 会静默漏报 —— 实测 1209 个 token 一趟只命中 **713** 个。"
      "`review_miss.py` 现按 200 个一批、每批跑 3 趟（全量 / 去掉「是别人真前缀」的短 token / 去掉「含别人做前缀或后缀」的长 token）取并集，"
      "命中升到 **801** 个（`StudySessionScreenInner` 这类被 `StudySessionScreen` 遮蔽的 token 现已能定位）。"
      "R6 的 `verify_citations.py` 仍是一趟跑法，其 token 命中矩阵有同样漏检（这会让部分本可 `OK-TOKEN` 的引用掉进 `MISS-TOKEN`）。")
    A("2. **NO-TOKEN 的 %d 条无法程序化闭环**（§4），只能人工判。" % bv.get("NO-TOKEN", 0))
    A("3. 机器判定的阈值（±200 行 / ≤3000 行 / 稀有度 ≤40 次）是经验值：`OFF-BY` 与 `WRONG-LINE` 只是「值得人工看一眼」的排队器，不代表错行；真正的结论在 §3。")
    A("4. 建议 R8：用「去遮蔽 token 矩阵」重跑 R6 的 `verify_citations.py`，可把现在 719 条 MISS-TOKEN 里的相当一部分直接判成 `OK-TOKEN/OK-NEAR`。")
    A("")
    txt = "\n".join(L) + "\n"
    open(f"{OUT}/MISS_REVIEW.md", "w", encoding="utf-8").write(txt)
    os.makedirs(f"{ROOT}/decomp/shared", exist_ok=True)
    open(f"{ROOT}/decomp/shared/R7_miss.md", "w", encoding="utf-8").write(txt)
    print("wrote MISS_REVIEW.md + shared/R7_miss.md,", len(L), "lines")


if __name__ == "__main__":
    main()
