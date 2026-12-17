# R3 C3 路共享摘要 —— 反编译产物可读化切片 + 全 App 函数索引

产物目录：`/var/minis/workspace/StudyThai/decomp/R3_split/`（README.md 内含完整统计与 Top-30 清单）

## 1. 一句话
`A/decompiled.js`（2,123,259 行 / 75,676 函数）已 **100% 切片成功**：75,675 个带注释函数全部切出（**0 失败**）+ 1 个无注释的顶层 `_fun0` 块；
产出 **INDEX.tsv（75,675 行）+ 20 个功能模块共 129 个切片文件（144.3 MB 可读文本）+ 3 张交叉索引表**。只读原产物，未改任何 A/ 文件。

## 2. 文件（R3_split/）
| 文件 | 大小/行数 | 用途 |
|---|---|---|
| `INDEX.tsv` | 7.4 MB / 75,675 行 | 全函数索引：`idx, name, kind, start_line, end_line, lines, depth, parent_idx, fun_id, disasm_fun, disasm_params, api_paths, module(Metro), cat, score, cat_src, slice` |
| `modules/*.txt` | 144.3 MB / 129 文件 / 20 模块 | 按功能模块切片的**原文**（verbatim，含 `### [idx] name lines a-b (n) cat= mod= fun=#N depth= parent=[i]` 头 + `# api:` + `# strings:`） |
| `modules/_INDEX.tsv` | 26 KB | 切片文件级索引（条目数/字节/行范围/代表函数名） |
| `DUPES.tsv` | 538 KB | 2,685 个重名函数的全部位置（每名≤40 条） |
| `FUN_ID.tsv` | 1.06 MB / 19,448 行 | `_funN`（= Hermes 函数号）→ 反编译函数，与 `disasm.hasm` 的 `Function #N` 直接对齐 |
| `disasm_funs.tsv` | 2.0 MB / 75,676 行 | disasm 全表：fun# / 原名 / hasm 行号 / 字节数 / 参数数 |
| `STATS.json` | 1 KB | 机器可读统计 |
| `split_decompiled.py` | 31 KB | 切片脚本（`--pass1/--strings/--slices/--all`，全流程 3.5 分钟，峰值内存 <400 MB） |

## 3. 关键数字
- 函数头注释 **75,675** 条 = 命名 50,356 + 匿名闭包 25,319（正则 100% 命中，0 异形）；+1 顶层 `_fun0` = **75,676 函数**（与 A 路报告一致）。
- 去重原名 **14,042**（`A/fnames.txt` 13,729：它丢了含空格的 `get xxx/ set xxx`、`./utils?198b` 等 313 个名字）。
- 切分成功 75,675 / 75,675 = **100%，失败 0**。失败原因不存在：唯一会失败的三类情形（注释异形 0、函数体与头同行 0、字符串内花括号）均已排除——边界改用**缩进栈**而非括号计数（hermes-dec 字符串里充满 `{`/`}`，括号配平会错位）。
- 函数体总行数（含嵌套重复计）4,953,019；最大函数 idx 31703（180,677 行，Metro 模块 2452）；嵌套最深 14。
- 19,448 个函数自带 `_funN` 调度器 → 与 `disasm.hasm` 的 `Function #N` 严格一一对应（`FUN_ID.tsv`）。
- 缩写策略：函数体 >400 行者只留头 200 + 尾 60（**1,869 个，2.5%**，带 `# ... N lines elided ...` 标记），原文永远可用 INDEX 行号区间回查。
- **保真自检**：随机抽 25 个切片文件 358 个条目与源文件逐行比对，**0 处不一致**（≤400 行者 100% 全量原文）。

## 4. 模块分类（20 个，关键词 = 函数名 token + 体内字符串/API + Metro 模块上下文 + 宿主继承）
`study_session` 2,678 / `dictionary` 697 / `course` 458 / `listen` 2,129 / `training` 766 / `cap` 968 / `auth` 2,160 / `iap` 1,426 /
`statistics` 1,032 / `settings` 1,237 / `navigation` 2,939 / `conversation_tutor` 936 / `api_network` 1,810 / `storage` 1,904 /
`i18n` 1,646 / `native_bridge` 1,083 / `ui_components` 10,145 / `react_core` 448 / `metro_runtime` 2,366 / `misc_other` 38,847（51.3%，主要是 RN/Expo/Reanimated/i18next/zod/sentry 等第三方库内部代码）。
判定来源：名字命中 6,899 / 字符串命中 29,667 / 继承 262 / 无信号 38,847。
**名字优先**（整 token 匹配、权重 6）避免被字符串噪声带跑；字符串用 `=xxx` 整串精确匹配挡掉 `isPro→isProduction` 这类误伤。
已知噪声：`CourseV3LearnScreen`、`SpeechRepeatQuestion` 因含 `learn`/`question` 落进 study_session；`VirtualizedList`/`peg$parse`/`getDefaultConfig` 等库函数落入业务模块。**函数不丢**，只是模块归属不完美。

## 5. 直接可用的定位方法（供其他路复用）
```bash
cd /var/minis/workspace/StudyThai/decomp/R3_split
rg -N '\tcreateLearnFlow\t' INDEX.tsv              # 名字 -> idx/行号/模块/切片文件
awk -F'\t' 'NR>2 && $4<=2026704 && $5>=2026704' INDEX.tsv   # 行号 -> 所属函数
rg '/api/study/session' INDEX.tsv                  # API 端点 -> 实现函数
sed -n '/^### \[73531\] createLearnFlow/,/^### /p' modules/study_session_part5.txt   # 读原文
rg '^73523\t' FUN_ID.tsv disasm_funs.tsv           # Hermes 函数号 <-> 反编译 <-> disasm
```

## 6. 最重要的 30 个函数（详见 README.md §5，含行号/idx/切片文件/用途）
StudySessionScreenInner 73317（★ 会话总控）、createLearnFlow 73531 + completeLearnTest 73537（★ 背单词状态机/上报）、LearnWordDetail 73545、useLearnShadowing 73599、
LearnedWordsScreen 72263、WordListDetailScreen 75258、DictionaryScreenContent 67354、useDictionarySearch 67596、DictionaryPopupCard 67424、TranslateScreenContent 67665、ReverseLookupList 67502、
CourseV3LearnScreen 69314、CourseContent 67086、ListenNowPlaying 72658、useAudio 58096、useRecorder 66704、SpeechRepeatQuestion 71667、
SyllableSlicer 74786、TypingTrainingScreen 74902、BasicsDrillScreen 73911、CapCameraView 57821（★ 拍照搜词）、CapGalleryScreen 68838、
LoginScreen 55122、RegisterScreen 56232、useAliyunCaptchaFlow 55487、PurchasePaywallSheet 68592（★ 付费墙）、useIAP 31421/useSubscription 57533/createIapProvider 56438、
DashboardContent 56320、ConversationChat 59223 / MessageList 72874 / AiExplainCard 71521。
另附高价值入口：RootLayout 68209、useSettingsController 72976、useStudySettingsSections 67983、useProfileStats 68117、SubscriptionScreen 73722、
LetterTrainingScreen 74598、SyllableQuizScreen 74749、resolveStudySessionKind 73520、fetcher 31577（`/api/study/daily-usage`）/ 31556（`/api/cap/usage`）。

## 7. 与其他路的衔接
- 行号与 `A/decompiled.js` 完全一致，可直接与 `R2_learn` / `R2_review` / `R2_contract` 的行号互校（抽查一致：createLearnFlow 2032580、completeLearnTest 2032876、createLearnFlow 所在模块 8857 ✓）。
- Metro 模块号复用 `R3_map/_all_modules.json`；路线文件映射见 `R3_map/_route_modules.json`（80 条路由，其模块内 1,867 个函数已全部归类，0 个 misc）。
- 未做的事：不做伪代码美化/变量重命名；不做 UI 渲染树还原；`_fun0` 顶层块不入索引。
