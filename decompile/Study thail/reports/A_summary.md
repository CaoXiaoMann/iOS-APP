# A 路摘要 — Hermes 字节码反编译（StudyThai.ai 1.0.16）

**状态：完整成功，无需降级。**

## 工具链
- **hermes-dec 0.1.8**（`pip3 install hermes-dec`，PyPI wheel，45 秒装完）
  - `hbc-disassembler` / `hbc-decompiler` 均可用
  - **原生支持 HBC v96**（`hbc_bytecode_parser.py:211 -> 96: hbc95`，`LATEST_BYTECODE_VERSION=99`），无需任何兼容 hack
- 未装 hbctool / hermes_rs（首选方案一次成功）

## 产出（`/var/minis/workspace/StudyThai/decomp/A/`，共 264.7 MB）
| 文件 | 大小 | 说明 |
|---|---|---|
| `decompiled.js` | 80.0 MB / 2,123,259 行 | ⭐ 完整反编译，**5m25s，EXIT=0，0 报错，0 回退** |
| `disasm.hasm` | 161.2 MB / 2,595,303 行 | ⭐ 完整反汇编，2m21s |
| `strings.tsv` | 7.2 MB | 97,844 条字符串全表（含 kind） |
| `api_endpoints.txt` | 2.4 KB | 114 条 `/api/*` 端点 |
| `fnames.txt` | 234 KB | 13,729 个去重 `// Original name:` 函数名（导航索引） |
| `locate_keywords.txt` | 28 KB | 关键词 → decompiled.js 行号 + 所属函数 |
| `keyword_map.json` | 70 KB | 关键词 → disasm.hasm 函数号 |
| `REPORT.md` | 17 KB | 完整报告 |
| `show_named.py` 等 4 个脚本 | 8 KB | 可复现分析脚本 |

## 覆盖率：100%
bundle 共 **75,676** 函数；反编译输出 `// Original name:` 50,356 + `// Environment:` 25,319 = **75,675 + 1 global**。
**没有函数丢失、没有失败回退。** 单块函数直接内联，多块函数才生成 `_funN: for(...) switch(...)` 分派标签（19,449 个）。

## ⚠️ 关键坑：中文是 UTF-16LE
UTF-8 形式 grep 二进制 **全 0 命中**。必须走 `strings.tsv`（hermes-dec 解码后的 str）或 `disasm.hasm`/`decompiled.js`（注解已还原为 UTF-8）。

## 关键发现
1. **中文文案 = i18n 资源区，不是业务代码**：集中在 `decompiled.js` 第 696,173–703,755 行。
   `艾宾浩斯` 4 次命中**全在同一函数** `(fn@decompiled.js:702378)`（702382/702388/702404/702502），是营销/学习法文案，如"采用艾宾浩斯间隔重复算法"、"基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）"。
2. **SRS 算法在服务端，不在 bundle 里**：客户端无 SM-2/FSRS 实现。
   `ease`(622 命中)/`reps`(190584 等) 全部是 **react-native-reanimated 的动画 easing / repeat 帧计数**，假阳性。
   客户端只做：拉队列 → 判分 → 展示。
   - `GET /api/study/session/v3`（`mode: learn|review`）、`/api/study/session`、`/api/study/due-count`、`/api/study/daily-usage`、`/api/study/learned`、`/api/study/current-word-list`、`/api/study/word-lists`、`/api/study/suspended-words`
   - 判分函数：`gradeAnswer(a0,a1)` @ decompiled.js **2,050,151**，仅 `a0.answerId === a1`；`createDrillScore()` @ 2,050,155
   - 想还原算法参数 → **必须抓包/看服务端**
3. **可按名字导航**：`LearnedWordsScreen` 1,981,830、`MasteryGrid` 2,076,253、`LearnShadowCard` 2,037,062、`resolveStudySessionKind` 2,032,241、`fillKindsFor` 2,049,674（"认识/不认识"）。
4. 多语言字典项：`{'zh':'背单词','zh-Hant':'背單詞','en':'Study','ko':'Study','ja':'Study'}`（disasm.hasm 2,488,736）；错误串 `'未知的背单词会话 mode: '`（disasm.hasm 2,493,818）→ 存在 session `mode` 状态机。
5. **输出形态**：`decompiled.js` 是寄存器级还原（`r0..r71`、`a0..aN`、`_closureN_slotM`，顶层为 `_fun0: for(...) switch(_fun0_ip)` 分派循环），**不可直接运行**，需 LLM 二次 de-minify；但逻辑 100% 完整。

## 后续可行方案
- P0 按 `fnames.txt` + `show_named.py <name>` 定向提取（`python3 show_named.py gradeAnswer`，`-n 400` 控制行数）
- P1 分片喂 LLM 做寄存器重命名 + switch 折叠，产出近似源码 JS
- P1 抓包 `/api/study/session/v3` 拿 SRS 真实契约（算法细节唯一来源）
- P1 常量对象以 `disasm.hasm` 的 `NewObjectWithBuffer # Object: {...}` 更好读，可与 decompiled.js 交叉校验

## 复现
```bash
cd /var/minis/workspace/StudyThai/decomp/A
B=/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle
hbc-disassembler $B disasm.hasm          # 2m21s
hbc-decompiler   $B decompiled.js        # 5m25s
python3 dump_strings.py $B strings.tsv
python3 keyword_analysis.py && python3 locate_keywords.py
```
