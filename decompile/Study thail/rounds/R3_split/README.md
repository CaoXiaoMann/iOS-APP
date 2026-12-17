# R3 C3 — 反编译产物可读化切片 + 全 App 函数索引

**一句话结论**：`A/decompiled.js`（80.0 MB / 2,123,259 行 / 75,676 个函数）已 **100% 成功切片**——
**75,675 个带函数头注释的函数全部切出（0 失败、0 无法切分）**，另有 1 个无注释的顶层 `_fun0` 调度块（即第 75,676 个函数）单独记录；
产出 **INDEX.tsv（75,675 行全函数索引）+ 20 个功能模块共 129 个切片文件（144.3 MB 可读文本）+ 3 张交叉索引表**。
全部只读 `A/` 下原产物，未改动任何原始文件。

---

## 1. 产物清单（`/var/minis/workspace/StudyThai/decomp/R3_split/`）

| 文件 | 大小 | 说明 |
|---|---|---|
| **`INDEX.tsv`** | 7.4 MB / 75,675 行 | ⭐ 全函数索引（每行一个函数**出现**，含重名）：name、起止行、行数、深度、父函数、`_funN`、disasm 函数号、API 路径、Metro 模块号、功能模块、置信来源、所在切片文件 |
| **`modules/*.txt`** | 144.3 MB / 129 个文件 | ⭐ 按 20 个功能模块切片的函数原文（**verbatim**，不改一个字符），每个片段自带行号范围 / 元数据 / 邻近字符串线索 |
| **`modules/_INDEX.tsv`** | 26 KB | 切片文件级索引：文件 → 条目数、字节数、行号范围、首条目、代表函数名 |
| **`DUPES.tsv`** | 538 KB | 2,685 个重名函数名 → 其全部出现位置（每名最多列 40 条，其余指向 INDEX.tsv） |
| **`FUN_ID.tsv`** | 1.06 MB / 19,448 行 | `_funN` 调度号 → 反编译函数（N = Hermes 函数号 = `disasm.hasm` 的 `Function #N`），可与反汇编逐条对齐 |
| **`disasm_funs.tsv`** | 2.0 MB / 75,676 行 | 从 `disasm.hasm` 抽取的 `Function #N / 原名 / hasm 行号 / 字节数 / 参数个数` 全表 |
| **`STATS.json`** | 1 KB | 机器可读统计 |
| `split_decompiled.py` | 31 KB | 切片脚本（可重复运行，`--pass1 / --strings / --slices / --all`） |
| `_funcs.json` `_strings.json` | 8.1 MB / 2.8 MB | 脚本中间缓存（可删，重跑会重建） |
| `README.md` | 本文件 | 说明 + 统计 + Top-30 |

### 切片文件内格式

```
==============================================================================
### [73317] StudySessionScreenInner  lines 2023751-2031373 (7623)  cat=study_session  mod=8854  fun=#73319  depth=1  parent=[73316]
# api: /api/study/session/v3
# strings: study.session.v3 | ...
            r6 = function(a0, a1) { // Original name: StudySessionScreenInner, ...
                ...（原样 source，无行号前缀，方便复制/编译对照）
            };
```
* `[idx]` = INDEX.tsv 的 `idx` 列（函数在文件中的出现序号，0 起）。
* `lines a-b (n)` = 该函数在 `A/decompiled.js` 中的 **精确行范围**；切片正文与源文件逐行一致（偏移 = 行号 − a）。
* `# api:` / `# strings:` 为该函数体内（含嵌套闭包）抽到的 `/api/...` 端点与代表性字符串字面量，用于快速判断函数用途。
* 条目在文件内的顺序 = **右花括号闭合顺序**（内层函数在其宿主函数之前落盘），便于自底向上读。
* 单个函数体 > 400 行时缩写：保留**头 200 行 + 尾 60 行**，中间写 `# ... N lines elided (decompiled.js lines X-Y) ...`
  （**1,869 个函数被缩写**，占 2.5%；完整原文永远可用 INDEX 的行号区间回查 `A/decompiled.js`）。
* 单文件上限 ≈ 1.2 MB，超出即拆 `xxx_part2.txt / _part3.txt …`。

---

## 2. 统计（全部实测，脚本可复现）

| 指标 | 数值 |
|---|---|
| 源文件行数 | 2,123,259 |
| 函数头注释总数 | **75,675**（`// Original name: X, environment: rN` 50,356 + `// Environment: rN` 匿名闭包 25,319） |
| 无注释的顶层 `_fun0` 块 | 1 → 函数总数 **75,676**（与 A 路报告的 75,676 完全一致） |
| 去重后的函数原名 | **14,042**（`A/fnames.txt` 为 13,729 —— 差别：该文件丢弃了含空格的 getter/setter 名如 `get useWindowDimensions`、`./utils?198b` 这类 313 个名字，本索引全部保留） |
| **成功切出的函数** | **75,675 / 75,675 = 100%** |
| 切分失败 | **0**（失败原因分析见 §3 末尾） |
| 函数体总行数（含嵌套重复计数） | 4,953,019 |
| 含 `_funN` 调度器的函数 | 19,448（其余为直行代码，无控制流 switch） |
| 最大函数 | idx 31703，180,677 行（L954051-，Metro 模块 2452 的巨型工厂） |
| 嵌套深度分布 | 0:9,009 / 1:40,158 / 2:15,239 / 3:7,068 / 4:2,269 / ≥5:1,824（最深 14） |
| 重名函数名 | 2,685 个；最常见 `get` 25,734 次、`?anon_0_` 1,386、`_interopDefault` 736、`onPress` 447、`_interopNamespace` 412 |
| `disasm.hasm` 函数表 | 75,676 行（与反编译 1:1） |
| 模块切片 | **20 个功能模块 / 129 个 .txt / 144.3 MB** |

### 分类结果（函数数 / 占比）

| 模块 | 函数数 | 占比 | 切片文件 |
|---|---|---|---|
| misc_other（未命中任何关键词：以第三方框架/库内部代码为主） | 38,847 | 51.3% | 44 |
| ui_components | 10,145 | 13.4% | 23 |
| navigation（路由/布局/通用 Screen） | 2,939 | 3.9% | 6 |
| study_session（背单词/复习/答题/会话） | 2,678 | 3.5% | 7 |
| metro_runtime | 2,366 | 3.1% | 4 |
| auth | 2,160 | 2.9% | 5 |
| listen（听力/音频/ASR/TTS） | 2,129 | 2.8% | 5 |
| storage | 1,904 | 2.5% | 4 |
| api_network | 1,810 | 2.4% | 4 |
| i18n | 1,646 | 2.2% | 6 |
| iap（订阅/支付/付费墙） | 1,426 | 1.9% | 3 |
| settings | 1,237 | 1.6% | 3 |
| native_bridge | 1,083 | 1.4% | 2 |
| statistics（进度/统计/日历/曲线） | 1,032 | 1.4% | 2 |
| cap（拍照搜词/图库） | 968 | 1.3% | 3 |
| conversation_tutor（AI 对话/讲解） | 936 | 1.2% | 2 |
| training（字母/元音/音节/打字训练） | 766 | 1.0% | 2 |
| dictionary | 697 | 0.9% | 2 |
| course（课程 v3） | 458 | 0.6% | 1 |
| react_core | 448 | 0.6% | 1 |

判定来源（INDEX.tsv `cat_src` 列）：`n`=函数名命中 6,899；`s`=函数体内字符串/API 命中 29,667；`i`=继承宿主函数 262；`-`=无信号（= misc_other）38,847。

---

## 3. 方法：函数边界如何切（可验证）

1. **函数头**：`rN = function(a0, ...) { // Original name: X, environment: rK` 或 `// Environment: rK`。
   全文件 75,675 条注释行**正则 100% 命中，0 条异形**（`// Original name: (.+?), environment: r(\d+)$` / `// Environment: r(\d+)$`）。
2. **函数体边界用「缩进」而非花括号计数**：hermes-dec 输出里字符串常量中充满 `{`/`}`（如 `'function pnpm_initializersNativeTs1(){...}'`），
   纯括号配平会错位；改为「函数头缩进 = 收尾行缩进，且收尾行首非空字符为 `}`」。校验结果：**75,675 个函数全部闭合，
   缩进栈在 EOF 为空，0 个 unclosed，0 个单行函数体**。
3. **父/子关系**：同一缩进栈给出 `depth` 与 `parent_idx`，嵌套函数在切片里既出现在自己的模块文件中，也完整包含在宿主函数片段内。
4. **Hermes 函数号对齐**：函数体首句若是 `_funN: for(var _funN_ip = 0; ; ) switch(_funN_ip) {`，则 `N` 就是 Hermes 函数号（= `disasm.hasm` 的 `Function #N`）。
   19,448 个函数带该 id（有控制流者才有）；其余无控制流的函数通过「原名在 `disasm_funs.tsv` 中唯一」反查，共得 disasm 交叉引用（见 INDEX `disasm_fun` 列）。
5. **无法切分原因**：**不存在**。理论上会失败的三类情形均已排除——
   （a）注释行异形（0 条）；（b）函数体与头同行（0 条）；（c）花括号落在字符串内导致配平错（改用缩进后不适用）。
6. **切片保真自检**：随机抽 25 个切片文件共 358 个条目，与 `A/decompiled.js` 对应行区间**逐行比对，0 处不一致**（脚本内可复跑）。
   唯一「非函数」缺口：顶层 `_fun0` 全局调度块（无注释、不是 function 表达式，从第 1 行 `_fun0: for(var _fun0_ip = 0; ; ) switch(_fun0_ip) {` 开始一直包到文件末尾的 `}`），它不是普通函数，故不入 INDEX，已在 `STATS.json` 以 `top_level_fun0_blocks=1` 记明。

### 分类算法（关键词表见脚本 `CATS`）
1. **函数名优先**：原名按 camelCase/snake_case 切 token，与每模块关键词表做整 token 匹配（`word*` 前缀写法可做前缀匹配）→ 权重 6/命中。名字命中即定论（避免被字符串噪声带跑）。
2. **其次函数体内字符串**：把函数体（含嵌套闭包）里的字符串字面量与 `skw` 表匹配（`=xxx` 为整串精确匹配，用于 `isPro`/`offerings` 这类易误伤的短词），并抽 `/api/...` 端点；上限 6 分/模块。
3. **再次 Metro 模块上下文**：用 `R3_map/_all_modules.json` 把函数定位到 Metro module id，用该模块内的函数名再投 1 分/票（上限 4）。
4. **最后继承**：自身无信号时继承宿主函数模块（仅当宿主为名字命中或高分者），仅 262 个走此路径。
优先级（数字小者优先）用于并列消歧：study_session 1 > dictionary 2 > course 3 > listen 4 > training 5 > cap 6 > auth 7 > iap 8 > statistics 9 > settings 10 > navigation 11 > conversation_tutor 12 > api_network 13 > storage 14 > i18n 15 > native_bridge 16 > ui_components 17 > react_core 18 > metro_runtime 19 > misc_other 99。

**已知噪声（诚实标注，不影响原文检索）**：`misc_other` 占 51% 主要是 React Native / Expo / Reanimated / i18next / zod / sentry / yjs 等第三方库内部代码（本就无业务关键词）；
少数名字含通用词的函数会跨模块落错，例如 `CourseV3LearnScreen`（含 `learn`）落到 study_session、`SpeechRepeatQuestion`（含 `question`）落到 study_session、
`VirtualizedList`/`peg$parse`/`getDefaultConfig` 等库函数会因 `V*`、`parse`、`config` 类词落进业务模块。**函数不会丢**：都只落一个模块文件，INDEX.tsv 可按 name/行号/模块号反查。

---

## 4. 怎么用（常用命令）

```bash
cd /var/minis/workspace/StudyThai/decomp/R3_split

# 1) 按名字找函数（重名会全部列出）
rg -N '\t(StudySessionScreenInner|createLearnFlow)\t' INDEX.tsv
awk -F'\t' '$2=="fetcher"' INDEX.tsv

# 2) 按行号定位函数（例：2026704 处那行属于谁）
awk -F'\t' 'NR>2 && $4<=2026704 && $5>=2026704' INDEX.tsv

# 3) 按 API 端点找实现函数
rg '/api/study/session' INDEX.tsv

# 4) 按功能模块直接读原文（例：背单词/复习）
rg -n '^### \[' modules/study_session*.txt | head
sed -n '/^### \[73531\] createLearnFlow/,/^### /p' modules/study_session_part5.txt

# 5) 只看函数名清单
cut -f2 INDEX.tsv | tail -n +3 | sort -u > /tmp/all_names.txt

# 6) 与反汇编对齐（Hermes 函数号）
rg '^73523\t' FUN_ID.tsv ; rg '^73523\t' disasm_funs.tsv

# 7) 复跑全流程（约 3.5 分钟，4 GB 内存安全，峰值 < 400 MB）
python3 split_decompiled.py --all
```
内存策略：**全程流式逐行**读 80 MB 原文，仅保留紧凑整数记录（`_funcs.json` 8 MB）；切片写出用「逐行进多缓冲、遇到右花括号即落盘」的方式，从不把整文件读入内存。

---

## 5. 最重要的 30 个函数 / 模块切片（按业务重要性人工挑选，均可在切片里直接读全文）

> 行号 = `A/decompiled.js` 行；`idx` 用于 `rg '^### \[idx\] ' modules/*.txt` 精确定位。

| # | 函数 | idx | 行数 | 行范围 | 模块 | 切片文件 | 为什么重要 |
|---|---|---|---|---|---|---|---|
| 1 | `StudySessionScreenInner` | 73317 | 7,623 | 2023751-2031373 | study_session | study_session_part5.txt | ★ Study 会话总控：v3 取题 `/api/study/session/v3`、learn/review 分派、判分、上报 |
| 2 | `createLearnFlow` | 73531 | 47 | 2032580-2032626 | study_session | study_session_part5.txt | ★ 背单词状态机（纯函数模块 8857）；配套 `completeLearnStudy` 73533 / `markLearnStudyKnown` 73534 / `unmarkLearnStudyKnown` 73535 / `learnFlowIntroducedCount` 73532 |
| 3 | `completeLearnTest` | 73537 | 118 | 2032876-2032993 | study_session | study_session_part5.txt | ★ 测验块结算 + 唯一写操作 `POST /api/study/session` 的触发点 |
| 4 | `LearnWordDetail` | 73545 | 2,387 | 2033273-2035659 | study_session | study_session_part5.txt | 学新词卡片 UI/交互全量（含播放、释义、义项） |
| 5 | `useLearnShadowing` | 73599 | 1,034 | 2035852-2036885 | study_session | study_session_part5.txt | 跟读打分 hook |
| 6 | `LearnedWordsScreen` | 72263 | 2,882 | 1981830-1984711 | study_session | study_session_part5.txt | 已学词列表（`/api/study/learned`、挂起/取消挂起、掌握度） |
| 7 | `WordListDetailScreen` | 75258 | 7,448 | 2104662-2112109 | study_session | study_session_part6.txt | 词单详情（App 内最大业务 Screen 之一） |
| 8 | `DictionaryScreenContent` | 67354 | 1,671 | 1767589-1769259 | dictionary | dictionary.txt | 词典主界面逻辑 |
| 9 | `useDictionarySearch` | 67596 | 1,711 | 1783429-1785139 | dictionary | dictionary_part2.txt | 查词 hook（suggest/lookup-v2 串联） |
| 10 | `DictionaryPopupCard` | 67424 | 2,255 | 1772891-1775145 | dictionary | dictionary.txt | 点词弹窗（选义项/收藏/发音） |
| 11 | `TranslateScreenContent` | 67665 | 3,339 | 1785742-1789080 | dictionary | dictionary_part2.txt | 翻译页（`dictionary/translate`、`analysis-stream`） |
| 12 | `ReverseLookupList` | 67502 | 713 | 1777881-1778593 | dictionary | dictionary_part2.txt | 反向查词列表 |
| 13 | `CourseV3LearnScreen` | 69314 | 1,005 | 1856060-1857064 | study_session* | study_session_part3.txt | 课程 v3 学习页（`/api/course/v3/...`） |
| 14 | `CourseContent` | 67086 | 868 | 1758884-1759751 | course | course.txt | 课程目录/单元结构装配 |
| 15 | `ListenNowPlaying` | 72658 | 685 | 1995035-1995719 | listen | listen_part4.txt | 听力播放器（`listen/index.tsx` 链路） |
| 16 | `useAudio` | 58096 | 612 | 1466612-1467223 | listen | listen_part3.txt | 音频播放底层 hook（expo-av） |
| 17 | `useRecorder` | 66704 | 1,306 | 1747549-1748854 | listen | listen_part4.txt | 录音 hook（跟读/口语评测入口） |
| 18 | `SpeechRepeatQuestion` | 71667 | 1,465 | 1951755-1953219 | study_session* | study_session_part4.txt | 跟读题型组件（ASR 判分） |
| 19 | `SyllableSlicer` | 74786 | 3,011 | 2087109-2090119 | training | training_part2.txt | 音节切分（泰语拼读核心算法） |
| 20 | `TypingTrainingScreen` | 74902 | 2,353 | 2092396-2094748 | training | training_part2.txt | 打字训练 |
| 21 | `BasicsDrillScreen` | 73911 | 960 | 2047550-2048509 | training | training.txt | 基础操练（`gradeAnswer` 唯一调用者，字母填空） |
| 22 | `CapCameraView` | 57821 | 4,622 | 1455956-1460577 | cap | cap_part2.txt | ★ 拍照搜词相机视图（`/api/cap/collect|snap|enrich`） |
| 23 | `CapGalleryScreen` | 68838 | 1,958 | 1837606-1839563 | cap | cap_part2.txt | 拍词图库 |
| 24 | `LoginScreen` | 55122 | 3,220 | 1367375-1370594 | auth | auth_part3.txt | 登录（含第三方登录 `_signInWithWechat` 55278） |
| 25 | `RegisterScreen` | 56232 | 1,967 | 1400792-1402758 | auth | auth_part4.txt | 注册 + 验证码流程 |
| 26 | `useAliyunCaptchaFlow` | 55487 | 692 | 1380837-1381528 | auth | auth_part3.txt | 阿里云滑块验证（`/api/captcha/aliyun/h5`） |
| 27 | `PurchasePaywallSheet` | 68592 | 3,849 | 1818572-1822420 | iap | iap_part3.txt | ★ 付费墙（订阅套餐/购买/恢复购买） |
| 28 | `useIAP` / `useSubscription` / `createIapProvider` | 31421 / 57533 / 56438 | 2,113 / 827 / 585 | 945681 / 1446636 / 1411920 | iap | iap_part3.txt | IAP 抽象层（RevenueCat 包装 + 本地权限判断） |
| 29 | `DashboardContent` | 56320 | 2,312 | 1405403-1407714 | statistics | statistics_part2.txt | 首页看板（学习进度/统计卡片） |
| 30 | `ConversationChat` / `MessageList` / `AiExplainCard` | 59223 / 72874 / 71521 | 3,992 / 1,135 / 549 | 1507601 / 2004862 / 1943875 | conversation_tutor | conversation_tutor(.part2).txt | AI 对话/讲解核心（`/api/conversation`、`/api/ai/explain`） |

补充高价值入口（未挤进前 30）：`RootLayout` 68209（路由总布局）、`useSettingsController` 72976、`useStudySettingsSections` 67983、`useProfileStats` 68117、
`SubscriptionScreen` 73722、`LetterTrainingScreen` 74598、`SyllableQuizScreen` 74749、`resolveStudySessionKind` 73520、`fetcher` 31577（`/api/study/daily-usage` 的 fetcher，8 行）与 `fetcher` 31556（`/api/cap/usage`）。
（带 `*` 的模块列表示该函数因名字里的通用词落到了相邻模块；其 cat 以 INDEX.tsv 为准。）

---

## 6. 局限与注意

1. **切片是寄存器级伪 JS**（`r0/r1/_closure1_slotN` + `_funN_ip` switch 状态机），hermes-dec 不还原语法结构；本路只做「切分 + 索引 + 归类」，**不做美化/伪代码提升**。
2. `modules/*.txt` 中同名函数（如 25,734 个 `get`）会出现多次——这就是 bundle 的真实情况，`DUPES.tsv` 与 INDEX.tsv 的 `idx` 是唯一消歧键。
3. 缩写规则（>400 行只留头 200 + 尾 60）只影响 1,869 个函数；**全文始终可用**：用 INDEX 的 start/end 直接 `sed -n 'a,bp' A/decompiled.js`。
4. Metro 模块号来自 `R3_map/_all_modules.json`（另一路启发式解析）：极小模块（3~4 行）会让相邻函数落到相邻模块号，用于定位时以行号为准。
5. `disasm_fun` 列只在「`_funN` 直证」或「原名在反汇编里唯一」时给出，故很多函数为空（缺省 `-`），不代表反汇编缺失（`disasm_funs.tsv` 是完整 75,676 行）。
