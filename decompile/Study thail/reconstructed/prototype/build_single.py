#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_single.py — 把 prototype/ 下的多文件原型打包成单文件 HTML。

输入（同目录）：
    index.html   骨架（<link rel=stylesheet> + <script src>）
    styles.css
    core.js
    mock-api.js
    questions.js
    app.js
输出：
    StudyThai-clone.html   —— 零外部依赖，可 file:// / minis:// / 直接双击打开

用法：
    python3 build_single.py            # 默认读当前目录，写 StudyThai-clone.html
    python3 build_single.py --out X.html
"""
import os
import re
import sys
import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DEFAULT = os.path.join(HERE, "StudyThai-clone.html")
SCRIPTS = ["core.js", "mock-api.js", "questions.js", "app.js"]


def read(name):
    with open(os.path.join(HERE, name), "r", encoding="utf-8") as f:
        return f.read()


def main():
    out = OUT_DEFAULT
    for i, a in enumerate(sys.argv):
        if a == "--out" and i + 1 < len(sys.argv):
            out = sys.argv[i + 1]

    html = read("index.html")
    css = read("styles.css")
    js_parts = [(name, read(name)) for name in SCRIPTS]

    # 1) 内联 CSS：替换 <link rel="stylesheet" href="styles.css">
    css_tag = re.compile(r'\s*<link[^>]+href="styles\.css(?:\?[^"]*)?"[^>]*>', re.I)
    if not css_tag.search(html):
        raise SystemExit("index.html 里找不到 styles.css 的 <link>，无法内联")
    html = css_tag.sub("\n  <!-- styles.css 已内联 -->\n  <style>\n" + css + "\n  </style>", html, count=1)

    # 2) 内联 JS：把 <script src="x.js"></script> 逐个换成内联块（保持原加载顺序）
    for name, src in js_parts:
        pat = re.compile(r'<script\s+src="' + re.escape(name) + r'(?:\?[^"]*)?"\s*>\s*</script>', re.I)
        if not pat.search(html):
            raise SystemExit("index.html 里找不到 <script src=\"%s\">" % name)
        # 防止内容里出现 </script> 提前截断（原型内没有，防御性处理）
        safe = src.replace("</script>", "<\\/script>")
        block = ('<!-- %s 已内联 -->\n  <script>\n/* ==== %s ==== */\n%s\n  </script>'
                 % (name, name, safe))
        html = pat.sub(lambda m: block, html, count=1)

    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    banner = ("<!--\n  StudyThai.ai 克隆原型 · 单文件成品（由 build_single.py 生成于 %s）\n"
              "  内容 = index.html + styles.css + %s\n"
              "  零外部依赖：无 CDN、无网络请求，所有接口均为本地 mock。\n-->\n" % (stamp, " + ".join(SCRIPTS)))
    html = html.replace("<!doctype html>", "<!doctype html>\n" + banner, 1)

    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    kb = os.path.getsize(out) / 1024.0
    print("生成 %s（%.1f KB）" % (out, kb))
    for name, src in js_parts:
        print("  - %-14s %6.1f KB" % (name, len(src.encode("utf-8")) / 1024.0))
    print("  - %-14s %6.1f KB" % ("styles.css", len(css.encode("utf-8")) / 1024.0))


if __name__ == "__main__":
    main()
