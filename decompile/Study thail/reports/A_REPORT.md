# A 路报告 — Hermes 字节码反编译（StudyThai.ai 1.0.16 iOS）

**结论先行：完整还原成功。** `main.jsbundle`（Hermes HBC **version 96**，22,088,219 字节）已 100% 反编译为可读 JavaScript —— 75,676 / 75,676 个函数全部输出，**0 个失败、0 个异常、0 个回退到反汇编**；同时产出完整反汇编（2,595,303 行）与完整字符串表（97,844 条）。

---

## 1. 目标文件

| 项 | 值 |
|---|---|
| 路径 | `/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle` |
| 大小 | 22,088,219 bytes（21.1 MB） |
| `file` 识别 | `Hermes JavaScript bytecode, version 96` |
| 头 4 字节 | `c6 1f bc 03 c1 03 19 1f`（Hermes magic），version 字段 = 0x60 = **96** |
| 函数总数 | **75,676** |
| 字符串表总数 | **97,844**（27,719 Identifier + 70,125 String；0 Predefined） |
| 中文编码 | **全部为 UTF-16LE**（UTF-8 形式在二进制中 0 次命中 —— 这是本次检索的关键坑，见 §5） |

---

## 2. 工具链

| 工具 | 版本 | 安装方式 | 状态 |
|---|---|---|---|
| **hermes-dec** (`P1sec/hermes-dec`) | **0.1.8** | `pip3 install hermes-dec`（PyPI wheel，纯 Python，无需编译） | ✅ 可用 |
| └ `hbc-disassembler` | 0.1.8 | `/usr/bin/hbc-disassembler` | ✅ |
| └ `hbc-decompiler` | 0.1.8 | `/usr/bin/hbc-decompiler` | ✅ |
| └ `hbc-file-parser` / `hermes-dec-regen-html` | 0.1.8 | 附带 | 未用 |
| Python | 3.12.15 | 系统自带 | — |
| ripgrep | 系统自带 | — | 用于全部文本检索 |

### HBC v96 兼容性确认
`hermes_dec/parsers/hbc_bytecode_parser.py:209-211`：
```python
# Bytecode version 96 has no opcode changes vs 95, only the ...
96: hbc95,
```
`LATEST_BYTECODE_VERSION = 99`（`hbc_file_parser.py:74`）。**v96 被原生支持**（复用 v95 opcode 表），无需任何版本兼容 hack。
正则字节码解析器亦已含 v96 变更（`regexp_bytecode_parser.py:74: INDICES = 1 << 6  # INDICES was added in bytecode version 96.`）。

> 未安装 `hbctool` / `hermes_rs` —— 首选方案一次成功，无需备选。

---

## 3. 执行的命令与耗时

```bash
# 0) 安装
pip3 install hermes-dec                    # 45 s  -> hermes-dec-0.1.8

# 1) 完整反汇编
hbc-disassembler \
  /var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle \
  /var/minis/workspace/StudyThai/decomp/A/disasm.hasm
#   实测：2m 21s wall / 133.09 s user / 96% CPU / 单进程 / 峰值内存很小（<400MB）
#   => Disassembly output wrote to "disasm.hasm"

# 2) 完整反编译
hbc-decompiler \
  /var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle \
  /var/minis/workspace/StudyThai/decomp/A/decompiled.js
#   实测：5m 25s wall（11:56:46 -> 12:02:11）/ EXIT=0 / 0 条 "Error while decompiling function"
#   => Decompiled output wrote to "decompiled.js"

# 3) 字符串表导出（自写脚本，绕过 UTF-16 检索问题）
python3 dump_strings.py main.jsbundle strings.tsv     # 10 s

# 4) 关键词 -> 函数定位（自写脚本）
python3 keyword_analysis.py      # 扫描 disasm.hasm 248 个关键词 -> keyword_map.json
python3 locate_keywords.py       # 扫描 decompiled.js -> locate_keywords.txt
```

**环境**：iSH / Alpine Linux aarch64，4 GB RAM，6 核，可用内存 4 GB。全程内存占用 < 400 MB，**没有 OOM，没有分片，没有降级**。

---

## 4. 产出文件清单（`/var/minis/workspace/StudyThai/decomp/A/`，合计 264.7 MB）

| 文件 | 大小 | 说明 |
|---|---|---|
| **`decompiled.js`** | **83,903,181 B (80.0 MB)** | ⭐ 完整反编译 JS，**2,123,259 行**，md5 `a1d76d8433daeadabe4090eb2214b82d` |
| **`disasm.hasm`** | **168,976,820 B (161.2 MB)** | ⭐ 完整反汇编，2,595,303 行，md5 `a4a21c6ab54725f522340100a274588e` |
| **`strings.tsv`** | 7,581,487 B (7.2 MB) | 全字符串表：`string_id \t kind \t charlen \t value`，97,844 行 |
| `api_endpoints.txt` | 2,421 B | 从字符串表提取的 **114 条** `/api/...` 业务端点清单 |
| `fnames.txt` | 233,857 B | **13,729** 个去重后的 `// Original name:` 函数名（导航索引用） |
| `locate_keywords.txt` | 28,009 B | 关键词 → decompiled.js 行号 + 所属函数名 |
| `keyword_map.json` | 69,687 B | 关键词 → disasm.hasm 函数号/函数名/命中行数（机器可读） |
| `keyword_analysis.py` / `locate_keywords.py` / `dump_strings.py` / `show_named.py` | ~8 KB | 自写分析脚本（可重复运行） |
| `disasm.log` / `decompile.log` / `pip_hermes.log` / `keyword_analysis.log` | ~3 KB | 运行日志（含 `/usr/bin/time -v` 计时） |
| `locate.log` | 0 B | （脚本日志为空，输出直接写入 txt） |

辅助脚本 `show_named.py` 用法（给后续分析用，按函数名直接打印反编译函数体）：
```bash
python3 /var/minis/workspace/StudyThai/decomp/A/show_named.py gradeAnswer
python3 /var/minis/workspace/StudyThai/decomp/A/show_named.py -n 400 LearnedWordsScreen
```

---

## 5. ⚠️ 关键坑：中文串在 HBC 里是 UTF-16LE

二进制里以 UTF-8 搜索中文关键词 **全部 0 命中**：

```
背单词   utf8: 0   utf16le: 5
复习     utf8: 0   utf16le: 71
学习     utf8: 0   utf16le: 168
艾宾浩斯 utf8: 0   utf16le: 4
```
因此**不要**对 `main.jsbundle` 或 `disasm.hasm` 直接做 UTF-8 grep 就下"没有中文"的结论。
本报告的中文检索基于两条正确路径：
1. `strings.tsv` —— 用 hermes-dec 的 `HBCReader.read_whole_file()` 解码后的**真·Python str**；
2. `disasm.hasm` / `decompiled.js` —— hermes-dec 在注解里已经把 UTF-16 串还原成 UTF-8 文本
   （形如 `# String: '背单词' (String)`），所以可以正常 `rg`。

---

## 6. 反编译覆盖率与质量

### 6.1 覆盖率 = 100%
`hbc-decompiler` 的主循环（`hbc_decompiler.py:114-121`）只对
`global` + `state.calldirect_function_ids` 里的函数逐个反编译。本 bundle 的实测结果：

| 指标 | 数值 |
|---|---|
| bundle 内函数总数 | 75,676 |
| `Error while decompiling function ...` 报错 | **0** |
| `==== Falling back to Disassembly ====` 回退块 | **0** |
| `// Original name: <name>` 闭包注释 | 50,356 |
| `// Environment: rN` 闭包注释 | 25,319 |
| 两者合计 | **75,675 = 75,676 - 1(global)** ✅ |
| 不同的 `_funN` switch 分派标签 | 19,449（仅多基本块函数才生成 `for+switch` 标签；单基本块函数直接内联展开） |
| `= function(` 表达式总数 | 72,869 |
| 输出行数 / 大小 | 2,123,259 行 / 80.0 MB |

**结论：Metro 打包结构下所有模块工厂函数都以 closure 形式内联展开在 global 函数体内，因此 `calldirect_function_ids` 机制恰好覆盖了全部函数，一个不落。**

### 6.2 输出形态（重要，影响后续怎么用）
- `decompiled.js` **不是可直接运行的 JS**，它是逐函数体的低级还原：
  - 顶层是一个 `_fun0: for(var _fun0_ip = 0; ; ) switch(_fun0_ip) { case 0: ... }` 的字节码分派循环，末尾第 2,123,258 行一个 `}` 收尾；
  - 寄存器形式 `r0..r71`、`a0..aN`（形参）、`_closure1_slot3`（闭包捕获槽）；
  - 没有 `const/let` 名称还原、没有类型/模块边界、条件以 `if(r1) { _funN_ip = 58; continue _funN }` 的跳转形式呈现（可读，但需要人工/LLM 做一遍结构重整）。
- 每个嵌套函数头部保留了 `// Original name: xxx, environment: rN` —— **这是最有价值的导航锚点**：13,729 个去重函数名（React 组件、hook、工具函数），已导出到 `fnames.txt`。
- 反汇编 `disasm.hasm` 更"朴素"但信息最全（每条指令 + 常量对象字面量完整展开）。

### 6.3 建议的阅读顺序
1. 用 `fnames.txt` / `rg -n '// Original name: Xxx' decompiled.js` 先定位要的函数；
2. 用 `show_named.py <name>` 打印函数体；
3. 拿不准的细节回 `disasm.hasm` 对应 `Function #N` 段核对（每个 `Function #N` 段头有 `@ offset 0x........`）。

---

## 7. 关键词定位结果

检索词 35 个，命中位置见 `locate_keywords.txt`（decompiled.js 行号 + 所属函数名）与 `keyword_map.json`（disasm.hasm 函数号）。

### 7.1 命中量汇总（decompiled.js）

| 关键词 | 命中行 | 涉及函数 | 关键词 | 命中行 | 涉及函数 |
|---|---|---|---|---|---|
| 背单词 | 10 | 8 | 艾宾浩斯 | 4 | 1 |
| 复习 | 71 | 21 | 遗忘 | 3 | 2 |
| 单词 | 52 | 21 | 间隔重复 | 10 | 3 |
| 记忆 | 20 | 11 | 生词本 | 13 | 6 |
| 学习 | 161 | 31 | 拼写 | 6 | 4 |
| 掌握 | 70 | 20 | 测验 | 4 | 2 |
| 认识 / 不认识 | 4 / 3 | 4 / 3 | 熟练度 | 4 | 3 |
| 词书 | 30 | 8 | 正确率 | 7 | 7 |
| 义项 | 24 | 10 | 声调 | 76 | 19 |
| 音节训练 | 5 | 5 | 词典 | 34 | 11 |
| 新词 | 26 | 10 | 听写 | **0** | — |
| 熟词 / 掌握度 | **0 / 0** | — | | | |

（英文 `review` 555 行 / 216 函数；`ease` 622 行大部分是 `release/please/increase` 假阳性；`mastered` 73 行 / 35 函数；`interval` 23 行；`due` 92 行；`streak` 40 行。）

### 7.2 ❗最重要的结构发现：**中文文案集中在 i18n 资源模块，不是业务代码**

`decompiled.js` 第 **696,173 – 703,755 行** 是一整片 i18n 文案表（泰语学习 App 的多语言字典），
`艾宾浩斯` 的 4 次命中 **全部** 落在这片区域，且只落在**同一个函数**里：

```
艾宾浩斯  x4  ->  (anon) (fn@decompiled.js:702378)  lines: 702382, 702388, 702404, 702502
  705, 721 行原文摘录：
  'StudyThai 是专为中文用户设计的AI泰语学习工具，…采用艾宾浩斯间隔重复算法，助你高效掌握泰语。'
  '基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）全方位巩固'
  '艾宾浩斯间隔重复算法'
```

i18n 模块的文件结构（`decompiled.js` 行区间 → 文案域）：
| decompiled.js 行 | 内容 |
|---|---|
| 696,173 – 698,990 | 泰语声调/拼读教学、训练相关文案（含大量"声调""掌握"） |
| 699,030 – 699,600 | Settings / Paywall / Account（en）文案（含 `mobilePaywall` 全部订阅文案） |
| 701,391 – 701,583 | `义项范围` / `已学单词` / `背单词` 主界面文案（zh） |
| 701,599 – 701,700 | 课程/学习流程文案（zh） |
| 701,805 – 701,922 | **"背单词 / 复习" 会话界面文案**（新词、复习、拼写、正确率） |
| 702,017 – 702,212 | 词典 AI / 音节训练文案 |
| 702,378 | **"科学记忆曲线 / 艾宾浩斯" 营销 + 学习法说明文案**（zh/en 双语对象） |
| 702,572 – 703,000 | 词书中心 / 读书 / 单词三消等游戏文案 |
| 702,297 | 词典 / 生词本文案 |
| 703,152 – 703,755 | 声调、辅音元音训练、统计文案 |
| 2,488,736（disasm）| 真正的多语言字典项：`{'zh': '背单词', 'zh-Hant': '背單詞', 'en': 'Study', 'ko': 'Study', 'ja': 'Study'}` |
| 2,493,818（disasm）| `'未知的背单词会话 mode: '`（错误提示，说明存在 session `mode` 状态机） |

### 7.3 业务代码侧的关键命中（非文案）

| decompiled.js 行 | 函数 / 内容 |
|---|---|
| 2,050,151 | `gradeAnswer(answer, answerId)` —— 答题判分（`return a0.answerId === a1`），属于 drill 计分，**不是** SRS 调度 |
| 2,050,155 | `createDrillScore()` → `{answers:{}, skipped:[]}` |
| 2,024,039 / 2,024,213 | `/api/study/session/v3` 请求封装（`mode === 'learn'|'review'` 决定 `suppressPaymentRequired`） |
| 2,022,908 | `/api/study/due-count`（"待复习数量"） |
| 2,026,416 / 2,026,704 | `/api/study/session`（老版会话） |
| 2,032,241 | `resolveStudySessionKind` |
| 1,981,830 | `LearnedWordsScreen`（已学单词页）；同区 `LearnedWordItem` 1,980,726 / `LearnedPaneRow` 1,981,137 / `LearnedWordDetail` 1,981,498 |
| 2,049,674 | `fillKindsFor`（义项填充，"认识/不认识" 出现在此） |
| 2,053,773 | 拼写（spelling）相关（`get` 内 2,053,841 / 2,053,851 出现"拼写"） |
| 2,076,253 | `MasteryGrid` 掌握度网格组件 |
| 2,037,062 | `LearnShadowCard`（同区还有 `LearnWordDetail` / `VocabBuilderCard` / `LearnQuotaLines` 等学习卡片组件） |

### 7.4 🔑 SRS 算法是**服务端**的（重要结论）
- 客户端**没有** SM-2 / FSRS 之类的调度实现：`ease` / `interval` / `stability` / `difficulty` / `easeFactor` 均**不是**调度状态字段；
  逐一核对了 `['ease']`、`.ease`（195263、207235、923176、917263 等）—— 全部是 **react-native-reanimated 的 easing 动画**，与 SRS 无关。
- `reps` 字段（190584、190647、190694）同样是 reanimated `repeat()` 的帧计数，**不是**复习次数。
- 客户端只做三件事：**拉队列**（`GET /api/study/session/v3`）、**得分/上报**、**展示**。
- 全部学习/SRS 相关端点（见 `api_endpoints.txt`）：
```
/api/study/session            /api/study/session/v3
/api/study/due-count          /api/study/daily-usage
/api/study/learned            /api/study/current-word-list
/api/study/word-lists         /api/study/suspended-words
/api/study/suspended-words/{id}
/api/dictionary/save          /api/dictionary/word-lists
/api/word-lists  /api/word-lists/public  /api/word-lists/search
/api/training/syllable/session  /api/training/typing/v3/session
/api/statistics  /api/dashboard  /api/leaderboard
/api/course/v3/progress  /api/course/v3/talk-time  /api/course/v3/units/{id}
/api/letter-training/result  /api/listen/progress  /api/listen/queue  /api/listen/units
/api/cap/collect  /api/cap/entries  /api/cap/snap  /api/cap/usage   (Cap = 自定义词/义项采集)
```
- **含义**：想还原"艾宾浩斯间隔重复"的**具体算法**（间隔序列、ease 更新、遗忘曲线参数），
  **必须在抓包/服务端侧做**，bundle 里只能拿到 UI 文案与调用契约。
  文案里唯一泄露的参数是"4种题型（听音辨意、看词选义、拼写练习、语境理解）"和"24 种卡片，5 个认知阶段（感知→知识→识别→产出→应用）"。

---

## 8. 后续可行方案

| 优先级 | 事项 | 说明 |
|---|---|---|
| P0 | **用 `strings.tsv` 做业务词表核对** | 已可直接 `rg` UTF-16 解码后的中文；比 grep 二进制可靠 |
| P0 | **按 `fnames.txt` 提取目标模块** | 13,729 个原名；建议优先看 `LearnedWordsScreen`、`gradeAnswer`、`createDrillScore`、`resolveStudySessionKind`、`MasteryGrid`、`LearnFlow*`、`ReviewSection` |
| P1 | **LLM 二次美化（de-minify）** | `decompiled.js` 是寄存器级代码。选一个函数的闭包树（几百~几千行）交给 LLM 做"`r0/r1` 重命名 + switch 分派折叠 + 对象字面量合并"，能产出接近源码的 JS。整文件 80 MB 不可一次喂，需按 `// Original name:` 切片 |
| P1 | **`disasm.hasm` 与 `decompiled.js` 交叉校验** | 常量对象（`NewObjectWithBuffer # Object: {...}`）在 hasm 里是完整的一行 JSON-ish 字面量，比 decompiled.js 更好读 |
| P1 | **抓包 + 服务端契约还原 SRS** | `POST /api/study/session/v3` 的请求/响应体（`due`、`interval`、`ease`、`grade`）是唯一能拿到算法细节的途径；可配合 mitmproxy / Surge（本机有 `surge-cli` 技能） |
| P2 | 提取 API 客户端基址/鉴权 | 搜 `apiClient`、`currentWordListPath`、`withCurrentWordList`、`/api/auth/get-session`（Better-Auth）可定位 baseURL、header 注入、token 存储（React Native AsyncStorage 见 `RNCAsyncStorage_resources.bundle`） |
| P2 | 拆分 `decompiled.js` 成按模块的文件 | 可在 `// Original name:` 上做缩进感知切分，但目前单文件 + `show_named.py` 已够用 |
| P3 | 若需真正可运行 JS | 仅靠 hermes-dec 不够（无变量名/无类型）。需要 Babel 级重整或人工重写；建议只重写关心的模块 |

---

## 9. 复现步骤（完整）

```bash
cd /var/minis/workspace/StudyThai/decomp/A
pip3 install hermes-dec                                   # 0.1.8
B=/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle
hbc-disassembler $B disasm.hasm                           # 2m21s -> 161 MB
hbc-decompiler   $B decompiled.js                         # 5m25s -> 80 MB, EXIT=0
python3 dump_strings.py $B strings.tsv                    # 10s    -> 7.2 MB
python3 keyword_analysis.py                               # ~40s   -> keyword_map.json
python3 locate_keywords.py                                # ~2m    -> locate_keywords.txt
rg -o '/api/[a-zA-Z0-9_/\-\.]+' strings.tsv | sort -u > api_endpoints.txt
rg -o '// Original name: [A-Za-z0-9_$]*' decompiled.js | sed 's/.*: //' | sort -u > fnames.txt
```

---

## 10. 一句话总结

Hermes HBC v96 → **完整、无错、无遗漏** 的 80 MB 反编译 JS（75,676/75,676 函数）已落盘；
中文文案全部位于 i18n 资源区（decompiled.js 696k–704k 行）且已定位；
**"艾宾浩斯间隔重复"的调度算法不在客户端**，客户端只调 `/api/study/session/v3` 等 9 个 `/api/study/*` 端点 —— 算法细节需走抓包/服务端路子。
