# StudyThai.ai for iOS 1.0.16 — 反编译技术报告（终版）

> **交付物**：面向用户/开发者的最终技术报告 · 第 5 轮 A5 路（整合）  
> **目标 App**：StudyThai.ai `ai.studythai.mobile` v1.0.16 (build 258)  
> **核心问题**：这个 App 的「背单词（学新词）」和「复习」到底是什么逻辑？  
> **证据口径**：除注明外，所有行号均为 `decomp/A/decompiled.js`（hermes-dec 0.1.8 反编译，2,123,259 行）的 1-based 行号；`disasm.hasm` 指 `decomp/A/disasm.hasm` 的字节码函数号/行号。  
> **只读原则**：全程未修改原始 IPA、未联网改动服务端数据；唯一联网行为是 R2 契约路的 16 个匿名只读 `GET` 探测。

---

## 目录

- [0. 三分钟结论（先看这里）](#0-三分钟结论先看这里)
- [1. App 概览](#1-app-概览)
- [2. 反编译过程与工具链](#2-反编译过程与工具链)
- [3. App 整体架构与模块地图](#3-app-整体架构与模块地图)
- [4. ★ 背单词（学新词 / Learn）完整逻辑](#4--背单词学新词--learn完整逻辑)
- [5. ★ 复习（Review）完整逻辑](#5--复习review完整逻辑)
- [6. 数据模型 / API 契约 / 请求签名 / 本地存储](#6-数据模型--api-契约--请求签名--本地存储)
- [7. ★ 客户端 vs 服务端边界：SRS 算法到底在谁手里](#7--客户端-vs-服务端边界srs-算法到底在谁手里)
- [8. 未解问题与后续抓包建议](#8-未解问题与后续抓包建议)
- [9. 产物索引（本地 + GitHub）](#9-产物索引本地--github)
- [附录 A. 与 R4_audit 的关系与本文自校验记录](#附录-a-与-r4_audit-的关系与本文自校验记录)
- [附录 B. 证据强度标记说明](#附录-b-证据强度标记说明)

---

## 0. 三分钟结论（先看这里）

| # | 问题 | 答案 | 一句话证据 |
|---|---|---|---|
| 1 | 背单词是谁在出题？ | **服务端**。客户端不选词、不排序、不抽题，只按 `questions[].type` 渲染 | `decompiled.js:2024387`、`2024492–2024505` |
| 2 | 「学新词」的节奏是谁控制的？ | **客户端**纯函数状态机（Metro 模块 8857）：**每学 2–3 张卡 → 弹 1–2 题测验 → 错则重学，错满 3 次放弃** | `2024377`、`2032580`、`2032995–2033000` |
| 3 | 一个词什么时候算「学会」？ | **只有 Learn 的测验答对** 才向后端写一次 `POST /api/study/session`（单题粒度） | `2027659–2027660`、`2026704` |
| 4 | 复习的间隔/下次到期时间在客户端算吗？ | **不在**。全 bundle 无 `easeFactor / intervalDays / srsStage / fsrs / sm2` 命中；`nextReview` 只被读来判空选文案 | 见 §7.2 反证表；`1983114`、`1983392` |
| 5 | 客户端有没有「提前复习」？ | **没有**。`study:earlyReview.*` 只是 i18n 文案，代码 0 引用 | `697101`、`699489`、`701878` |
| 6 | 复习模式的「刷题」是什么？ | Pro 专属的**本地错题穿插队列**：`createDrillQueue / drillAnswerWrong / drillNextChunk`，重试上限 `DRILL_MAX_RETRIES = 3`，续片时**同参数再拉一次** `session/v3` | `1462414–1462554`、`2027934–2028250` |
| 7 | 答错的题怎么处理？ | 三条通道：① 本地重练轮 `retryRound`（上限 3，**不上报**）② 「重练错题」服务端版（`router.replace` + `retryNonce`）③ drill 模式 carry 队列 | `2027771–2027860`、`2031204–2031262`、`1462440` |
| 8 | 每日新词额度谁说了算？ | **服务端**：`GET /api/study/daily-usage`（缺省 `limit=30`）+ `403 DAILY_NEW_WORD_LIMIT_REACHED` | `949655`、`950060–950130`、`2026794` |
| 9 | 艾宾浩斯 / 间隔重复算法在哪？ | **只在服务端**。包内只有宣传文案（`艾宾浩斯` 4 处命中全在同一函数，均为营销/说明文案）；要拿到真实算法 → 必须抓包或看服务端 | 见 §7.3 |
| 10 | 这次反编译有没有缺东西？ | **没有**。75,676 个函数 100% 反编译成功，0 失败 0 回退 | 见 §2.3 |

> **一句话总结**：客户端的「背单词」= 一套本地学习节奏状态机 + 逐题上报；客户端的「复习」= 一个纯消费型播放器（拉队列→本地判分→逐题上报→展示）+ 两个本地错题队列（drill carry 与重练轮）。**真正的间隔重复调度（谁今天到期、下次何时复习、熟练度怎么涨）全部在服务端，包内不存在。**

---

## 1. App 概览

### 1.1 基本信息

| 项 | 值 |
|---|---|
| 显示名 | StudyThai / StudyThai.ai（泰语学习：课程、词典、发音、背单词、AI 对话、拍照识词） |
| Bundle ID | `ai.studythai.mobile` |
| 版本 / Build | **1.0.16**（CFBundleShortVersionString）/ **258**（CFBundleVersion） |
| 最低系统 | iOS 15.1（`MinimumOSVersion`）；SDK 编译 `iphoneos27.2` |
| 设备族 | iPhone（仅竖屏）+ iPad（四向，`UIDeviceFamily 1,2`） |
| Apple Team ID | `C3NL524YS6` |
| 技术栈 | **React Native 0.83.10（New Arch 开，`RCTNewArchEnabled=true`）+ Expo SDK 55.0.0 + expo-router 55.0.17 + Hermes 字节码 v96** |
| 状态/动画依赖 | zustand(+persist)、react-native-reanimated、react-native-worklets、react-native-svg、expo-audio、expo-image、expo-secure-store、@react-native-async-storage/async-storage、posthog、Sentry、RevenueCat、GoogleSignIn、@react-navigation 7.x |
| 服务端 | `https://studythai.ai`（baseUrl / apiUrl / webUrl 同域；Cloudflare + Next.js App Router）；媒体 `https://media.studythai.ai` |
| EAS | projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`，releaseChannel `production`，update fingerprint `f2a5722aa10c515568abdda08a48bbc9b5862091` |
| URL schemes | `studythai`、`ai.studythai.mobile`、`exp+studythai`、Google 反向 client id |
| 权限 | 相机 / 相册 / 相册写入 / 麦克风 / Face ID；ATS `NSAllowsArbitraryLoads=false`；后台模式仅 `audio` |
| 数据来源 | **全在线**。包内无 SQLite、无 CSV/TSV、无离线词库、无加密数据载荷；只有 4 个静音占位 mp3（后台音频保活用）与字体/图标 |

### 1.2 加密与完整性结论

- **未加密**：`StudyThai` 主二进制、`React`、`hermesvm`、`ReactNativeDependencies` 的 `LC_ENCRYPTION_INFO_64.cryptid` **全部为 0**（仅 App Store FairPlay 占位）。
- **`main.jsbundle` 是明文 Hermes v96 字节码**（magic `c61fbc03 c103191f`，22,088,219 B / 21.1 MB），可直接反汇编、直接反编译。
- **OTA 无更新包**：`GET https://studythai.ai/api/updates/manifest`（带 `expo-runtime-version` 等头）返回 `{"type":"noUpdateAvailable"}`；内嵌 `app.manifest` 只有 82 个资源（png 42 / ttf 35 / mp3 4 / webp 1），**无 launchAsset / 无 JS 条目** → JS 只能来自包内。
- **无加密业务载荷**：无 AES 加密的题库/词库，无 `sqlite / openDatabase / CREATE TABLE` 命中。

### 1.3 包体积与哈希

| 对象 | 大小 | SHA-256 |
|---|---|---|
| 原始 IPA（只读保留） | 27,678,533 B（26.4 MiB） | `66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192` |
| 解包后 `StudyThai.app/` | 70,987,522 B（67.7 MiB）/ 249 文件 | 见 `metadata/inventory.csv`（逐文件 sha256） |
| `main.jsbundle` | 22,088,219 B | 见上述 inventory |
| 解密交付包 zip | 6,700,155 B（6.39 MiB）/ 283 条目 | `775d6eb5fdf27928ba95f0deb65471350f4d3218bf1447cb0728f6d37ee9d306` |

资产构成（249 文件）：二进制 36.7 MB（54%，含 `StudyThai` 18.9 MiB、`React` 11.8、`hermesvm` 4.7、`RNDeps` 1.2），`main.jsbundle` 21.1 MB（31%），字体 36 个（6.0 MB），图片 47 个（1.7 MB），`Assets.car` 1.59 MiB（BOMStore，容器内无 `assetutil`，**未拆解**，原样保留），22 个 `PrivacyInfo.xcprivacy`，4 个静音 mp3（合计 25 KB）。

---

## 2. 反编译过程与工具链

### 2.1 流程（可复现）

```bash
# 0) 只读解包
unzip shared-3CBE74CB_StudyThai.ai_1.0.16.ipa -d ipa/        # Payload/StudyThai.app，249 文件
# 1) 确认未加密（cryptid=0）+ 确认 main.jsbundle 为 Hermes v96
# 2) A 路：字节码 → 文本
B=ipa/Payload/StudyThai.app/main.jsbundle
hbc-disassembler "$B" decomp/A/disasm.hasm        # 2m21s
hbc-decompiler   "$B" decomp/A/decompiled.js      # 5m25s，EXIT=0
python3 decomp/A/dump_strings.py  "$B" decomp/A/strings.tsv
python3 decomp/A/keyword_analysis.py && python3 decomp/A/locate_keywords.py
# 3) B 路：plist / Mach-O strings / 二进制字符串扫描（不依赖反编译，做交叉验证）
# 4) C 路：交付包组装（metadata XML 化 + resources 镜像 + MANIFEST + zip）
# 5) R2/R3/R4：定向证据提取、路由地图、逻辑可读化重写
```

### 2.2 工具版本与耗时

| 工具 | 版本 | 用途 | 结果 |
|---|---|---|---|
| **hermes-dec**（`pip3 install hermes-dec`） | **0.1.8** | `hbc-disassembler` / `hbc-decompiler` | 原生支持 HBC **v96**（`hbc_bytecode_parser.py:211 → 96: hbc95`，`LATEST_BYTECODE_VERSION=99`），**无需任何兼容 hack**；未装 hbctool / hermes_rs |
| `hbc-decompiler` | 0.1.8 | 字节码 → 伪 JS | **5m25s，EXIT=0，0 报错，0 回退** |
| `hbc-disassembler` | 0.1.8 | 字节码 → hasm 汇编 | 2m21s，EXIT=0 |
| 自研脚本（`decomp/A/*.py`、`R3_split/split_decompiled.py`、`R3_modules/ctx.py` 等） | — | 字符串表、关键词定位、函数切片、函数索引 | 见 §2.4 |
| Python 3 + `plistlib` / `zipfile` | — | 34 个 plist → XML、交付包 zip | 成功（`zip` 缺失时走 Python fallback） |

### 2.3 覆盖率：100%

- bundle 共 **75,676** 个函数。
- 反编译输出 `// Original name:` **50,356** + `// Environment:` **25,319** = **75,675 + 1 个顶层 `_fun0`** 分派循环 = 75,676。
- **没有函数丢失、没有失败回退**；单块函数直接内联，多块函数生成 `_funN: for(...) switch(...)`（19,449 个，与 `disasm.hasm` 的 `Function #N` 一一对应）。
- 去重函数原名 **14,042**（`A/fnames.txt` 13,729，另 313 个含空格/特殊字符的名字由 R3_split 补齐）。
- R3_split 把 75,675 个带注释函数 **100% 切片成功**（0 失败），产出 20 个功能模块共 129 个切片文件（144.3 MB 原文）。
- **形态说明**：`decompiled.js` 是**寄存器级还原**（`r0..r71`、`a0..aN`、`_closureN_slotM`），**不可直接运行**，需人工/LLM 二次 de-minify；但逻辑百分百完整，且 `disasm.hasm` 的 `NewObjectWithBuffer # Object: {...}` 更适合读常量表，两路可交叉校验。

### 2.4 产物清单（按轮次）

| 轮/路 | 目录 | 关键文件 | 规模 |
|---|---|---|---|
| A | `decomp/A/` | `decompiled.js`、`disasm.hasm`、`strings.tsv`、`api_endpoints.txt`（114 条）、`fnames.txt`、`locate_keywords.txt`、`keyword_map.json`、`REPORT.md`、4 个脚本 | 264.7 MB；`decompiled.js` 80.0 MB / 2,123,259 行；`disasm.hasm` 161.2 MB / 2,595,303 行；字符串全表 97,844 条 |
| B | `decomp/B/` | `REPORT.md`、`plists/`、`strings/`（含 `objc_custom_classes.txt`、`swift5_reflstr.txt`、`jsbundle_study_field_names.txt`、`i18n_keys_study.txt`）、`ota/` | Mach-O 1308 ObjC 类；4 个自定义 Pod |
| C | `decrypted/StudyThai.ai_1.0.16_decrypted/` | `README.md`、`MANIFEST.sha256`、`metadata/`（34 plist XML + inventory）、`resources/`（232 文件）、`native/`、`decompiled/`（占位） | 11.0 MiB；zip 6.39 MiB |
| R2 | `decomp/R2_learn/` `R2_review/` `R2_contract/` | `SPEC_LEARN.md`、`SPEC_REVIEW.md`、`SPEC_CONTRACT.md` + 各自 `EVIDENCE.md` + 函数原文 `snippets/` + 线上只读探测 `probes/`（16 个响应） | Learn 18 个函数原文、Review 11 个 |
| R3 | `decomp/R3_map/` `R3_modules/` `R3_split/` | `APP_MAP.md`（80 条路由）、`MODULES.md`（96 条证据）、`INDEX.tsv`（75,675 行） | `R3_split/modules/` 144.3 MB |
| R4 | `decomp/R4_logic/` | `LEARN_REVIEW_LOGIC.md`、`PSEUDOCODE_LEARN.md`、`PSEUDOCODE_REVIEW.md`、`API_SEQUENCE.md` | 1,723 行 |
| R4 | `decomp/R4_package/` | `assemble.sh`（把上述小体积产物装配进交付包 `decompiled/`） | — |
| **R5** | `decomp/R5_report/` | **`FINAL_REPORT.md`（本文件）** | — |

### 2.5 过程中踩到的四个真实坑（对复现者有用）

1. **中文是 UTF-16LE**：直接 UTF-8 grep 二进制**全 0 命中**。必须走 `strings.tsv`（hermes-dec 解码后的 `str`）或 `decompiled.js` / `disasm.hasm`（注解里已还原为 UTF-8）。
2. **Metro 模块注册的 factory 在注册行之前**：模块归属区间必须取「上一注册行 → 本注册行」，否则整体错位一格；只匹配 `r8/r7/r10` 固定寄存器会漏 60%（形态有 `[…]` 与 `new Array(N)` 两种）。
3. **函数切片不能用括号配平**：hermes-dec 的字符串里充满 `{`/`}`，R3_split 改用**缩进栈**才做到 0 失败。
4. **`// Original name:` 不等于定义行**：`useCallback` 包装会让「导出变量名」与「函数体注释」错开几十行（例如 `handleLearnTestDone` 的 `// Original name:` 在 `2027752`，真实生成器体在 `2027643`）。本报告的行号一律给到「可回读原文的那一行」，并见附录 A。

---

## 3. App 整体架构与模块地图

### 3.1 分层

```
expo-router 文件路由（80 个路由文件 / 5 个 tab）
   └─ 页面（*Screen）  ── zustand stores（+persist → AsyncStorage）
        ├─ apiClient.{get,post,put,delete}  业务 HTTP（统一 ApiError{status,code,reason,requiredUnitId}）
        ├─ aiFetch                          AI 流式（/api/ai/*、/api/conversation/*）
        ├─ StudyThaiSignature（原生）→ 请求签名（v1 canonical）
        └─ NativeAudio / NativeRecorder / CapML（原生桥）
服务端 https://studythai.ai（Next.js App Router on Cloudflare）
```

### 3.2 路由表（80 个路由文件，节选可用清单）

| 分组 | 路由 → 组件（关键项） |
|---|---|
| tab（5） | `home`(DashboardScreen) · `course`(CourseScreen) · `dictionary`(DictionaryTab) · `explore`(ExploreScreen) · `profile`(ProfileTab) |
| 学习 | `study/index`(StudyLandingScreen) · **`study/session`(StudySessionScreenInner + StudySessionResult)** · `study/focus-practice`(FocusPracticeScreen) |
| 登录 | `login` · `register` · `forgot-password` · `login-otp` · `reset-password-otp` · `verify-email-otp` · `phone-otp` |
| 词典/词书 | `dictionary/lookup` · `learned-words`(LearnedWordsScreen) · `word-lists/[id]`(WordListDetailScreen) · `word-lists/public` |
| 课程 v3 | `course/v3/index` · `level/[levelId]` · `level/[levelId]/vocabulary` · `[unitId]/index` · `[unitId]/vocabulary` · `[unitId]/learn/[subOrder]` |
| 训练 | `training/{initials,vowels,finals,letter-training,quiz,syllable,syllable-quiz,typing,basics,basics-drill}` |
| 拍照识词 | `cap/scan/[captureId]` · `cap/entry/[entryId]` · `cap/gallery` |
| AI/会话 | `tutor/(chat)/index` · `conversation` · `conversation-settings` · `conversation-custom-themes` |
| 其它 | `listen/index` · `messages/index` · `webview/[...slug]` · `subscription` · `personal-info` · `settings/*`（index/general/learning/dictionary/font/privacy/compliance/profile/help）· `question-showcase` · `thai-debug` · `dev/*`（index、asr-test、recorder-test、v3-showcase、wide-probe） |

> 澄清（前轮误判）：`/v1/credits`、`/v1/generation?id=`、`/v1/report?` **不是 App 页面路由**，而是 Vercel AI Gateway 的内部端点（`1571082`/`1571523`/`1571911`）；`/course/learn/[subId]` 等是**Web 站路径 → 原生路由的翻译表**（`2001753+`、`1503507+`），不是路由文件。

### 3.3 学习主链路

```
tab home(DashboardScreen)
  ├─ /study ───────► StudyLandingScreen ──goSession('learn')──► /study/session?mode=learn
  │                        │  （useFocusEffect 拉 daily-usage + due-count）
  │                        └─goSession('review')─────────────► /study/session?mode=review
  └─ dashboard-review-block ─/study/session?mode=review──────►  同上
                                    │
                            resolveStudySessionKind → focus | learn | review | daily
                                    │   （remount key = questionType|wordListId|mode|retryNonce）
                    Learn ──► LearnCompleteView  /  Review ──► StudySessionResult
```

入口字面量：`1406036`（`?mode=learn`）、`1407221`（`?mode=review`）、`1407351`、`1413757/1413771`（`?questionType=`）、`1413920`（`/study/focus-practice`）。

### 3.4 模块 → 主 API（地图，详见 `R3_map/APP_MAP.md`）

| 模块 | 主 API |
|---|---|
| 背单词/复习 | `GET /api/study/session/v3`、`POST /api/study/session`、`GET /api/study/due-count`、`GET /api/study/daily-usage`、`GET /api/study/learned`、`PUT /api/study/current-word-list`、`PUT|DELETE|POST /api/study/suspended-words*`、`GET /api/study/word-lists` |
| 词典 | `/api/dictionary/{lookup-v2,lookup,batch,save,usage,suggest,reverse-lookup,analysis,analysis-stream,translate,translate-text,translate-explain,word-lists}` |
| 词书 | `/api/word-lists{,/public,/search}`、`/api/subscriptions{,/impact}` |
| 课程 v3 | `/api/course/v3/{progress,units,talk-time}`、`/api/course/evaluateSpeech` |
| 听力 | `/api/listen/{units,queue,progress}` |
| 发音/字母 | `/api/{initials,vowels,finals}`、`/api/letter-training/result`、`/api/thai/transcribe`、`/api/pronunciations` |
| 打字/音节 | `/api/training/typing/v3/session?level=`、`/api/training/syllable/session` |
| 拍照识词 | `/api/cap/{snap,entries,enrich,usage,collectAnalyticsEvents,gallery}`、`/api/lens/{captures,sentence_cloze}` |
| AI | `/api/ai/conversation/chat`、`/api/conversation/*`、`/api/chat`、`/api/completion` |
| 支付 | `/api/iap/apple/{verify,notifications,account-token}`、`/api/stripe/*`、`/api/alipay/webhook`、`/api/wechat/webhook`、`/api/revenuecat/webhook`、`/api/subscription/sync`、`/api/referral/*` |
| 系统 | `/api/app/config`、`/api/app/version?channel=`、`/api/health`、`/api/updates/manifest`、`/api/signature/bootstrap` |

**跨模块共性**：① 统一额度 feature 枚举（`1482720`，含 `DAILY_WORD_LIMIT`）；② `suppressPaymentRequired:true` = 「付费墙由页面自己弹」；③ 进度/额度一律服务端权威，本地只有 UI 乐观更新；④ 持久化极少（只有设置类 zustand persist + `expo-file-system` 课程缓存 `Directory(Paths.document,'course-v3')`，`1761526–1761537`）。

### 3.5 本地存储（速查，详表见 §6.6）

- **AsyncStorage**（主）：zustand persist 的每个 store 一个 key（`ui-store`、`locale-store`、`auth-store`、`theme-store`、`dictionary-ui-store`、`listen-settings-store`、`conversation-settings` 等 14 个）。
- **SecureStore/Keychain**：仅 better-auth 的会话令牌。
- **expo-file-system**：音频/图片/词典缓存 + 课程 v3 内容（键带 `contentRevision`）。
- **无 SQL、无离线词库、无 learnFlow 落盘**。

---

## 4. ★ 背单词（学新词 / Learn）完整逻辑

### 4.1 一句话

> **Learn = 「认识卡（学卡） + 客户端自建测验循环 + 逐题毕业上报」**。服务端决定"今天给你哪些词、什么顺序、每个词的哪些义项、每题什么题型"；客户端只负责组内教学节奏（学几张考一次、考错重学几次）。**它不涉及任何间隔重复算法**。

### 4.2 用户流程

| 步 | 用户可见 | 实现 | 证据 |
|---|---|---|---|
| L1 | 落地页「学新词」卡（今日已学 N / 配额行） | `StudyLandingScreen`：`useFocusEffect` 拉 `daily-usage`；卡片 `study-learn-*` | `2022752`、`2022856` |
| L2 | 点「开始学习」 | `goSession('learn')` → `router.push('/study/session', {mode:'learn', wordListId?})` | `2023082` |
| L3 | 加载骨架 | `StudySessionScreen`(2031375) 解析 params → `resolveStudySessionKind`；remount key 强制重挂 | `2031381–2031436`、`2032241` |
| L4 | 学卡（泰文 + 音标 + 释义 + 音频） | `loadSession()` → `fetchSession()` → `applyLoaded()` | `2024845`、`2024182`、`2024377` |
| L5 | 学 2–3 张卡后弹一道测验 | Learn 状态机 `advance` / `withTestBlock` | `2032426`、`2032377` |
| L6 | 答对 → 下一个；答错 → 该词回炉重学 | `completeLearnTest(state, correct)` | `2032876` |
| L7 | 组末 → 「本组完成！」 | `LearnCompleteView` | `2031446`、`2031328–2031370` |

### 4.3 会话类型状态机 `resolveStudySessionKind`（2032241）

```
params {questionType, mode, wordListId, retryNonce}
   questionType 有值 ─────────────► 'focus'（专项练习，Pro）
   否则 mode === 'learn' ────────► 'learn'
        mode === 'review' ───────► 'review'
        mode === undefined ──────► 'daily'（默认）
        其它 ────────────────────► throw Error('未知的背单词会话 mode: ' + mode)   // 2032261–2032272
```

- `studySessionTone(kind)`：learn→'learn' / review→'review' / focus→'neutral'（`2032286–2032310`）。
- `restartSession(mode, keepQuestionType?)`（`2024041–2024113`）：`router.replace('/study/session', {mode, questionType?, wordListId?, retryNonce:String(Date.now())})`。
- `switchDrillToNormal()`（`2024114–2024136`）：Pro 过期时 `reviewMode` 回退 `normal` + toast `settings.reviewMode.proExpired` + 重启会话。

### 4.4 请求参数（Learn）

`GET /api/study/session/v3?` 的 query 由两段拼成（`2024006–2024040` + `2024137–2024179`）：

| 参数 | 取值 | 何时带 | 证据 |
|---|---|---|---|
| `questionType` | 题型 | 仅 focus（专项） | `2024014–2024036` |
| `wordListId` | 词书 id | 有则带 | `2024014–2024036` |
| `mode` | `learn` / `review` / 无 | 总是 | `2024014–2036` |
| `locale` | 界面语言 | 总是 | `2024014–2036` |
| `learnOrder` | `sequential` / `shuffle` | **仅 `mode==='learn'`** | `2024174` |
| `currentWordListId` | 当前词书 | 未显式传 `wordListId` 时由 `withCurrentWordList` 自动注入（`currentWordListPath` `934928`） | `2024242` |
| `reviewWriting` / `reviewSize` / `reviewMode` | 见 §5.4 | 仅 `mode==='review'` | `2024148`、`2024161–2024163` |

- **`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`**（`2024217–2024233`，slot0 已确证为 `questionType`，`2023756`）→ Learn 自己处理付费墙：捕获 `requiresPro` → 弹 `'study_learn_pro'`（`2024573–2024590`）。
- 加载失败分支：402/`requiresPro` → 付费墙；429 → 单独分支；其它 → `warn('Study session load failed')` + toast `errors.loadFailed` + `router.back()`（`2024565–2024670`）。

### 4.5 `applyLoaded(data)`（2024377）——Learn 的本地预处理

```
if (mode === 'learn'):
    kept = questions.filter(q => questionMeta[q.id] !== undefined
                              && wordEntries[questionMeta[q.id].wordId] !== undefined)   // 2024389–2024416
    if (kept.length < questions.length) warn('Learn items missing questionMeta / wordEntry, skipped')  // 2024424–2024458
    if (kept.length !== 0) data = {...data, questions: kept}                                 // 2024459–2024469
isDrill = (mode === 'review') && uiStore.reviewMode === 'drill'                              // 2024470–2024483
setSession(data); setQuestions(data.questions)
if (mode === 'learn') setLearnFlow(createLearnFlow(data.questions.map(q => q.id)))  // ★ 2024492–2024505
drillQueueRef.current = isDrill ? createDrillQueue() : null                          // 2024506–2024515
```

### 4.6 三个关键常量 + Learn 状态机（Metro 模块 8857，纯函数）

**常量**（`disasm.hasm` Function #73523；`decompiled.js:2032995–2033000`）

| 常量 | 值 | 含义 | 证据 |
|---|---|---|---|
| `LEARN_STUDY_BEFORE_TEST` | `{min:2, max:3}` | 每学 2–3 张卡弹一个测验块（随机） | `2032996` |
| `LEARN_TEST_BLOCK` | `{min:1, max:2}` | 每块测验 1–2 题（随机抽） | `2032998` |
| `LEARN_MAX_WRONG` | `3` | 同一个词答错累计 3 次 → 放弃（`removed`） | `2032995` |

**state 形状**（`createLearnFlow(items, rand=Math.random)`，`2032580–2032626`）  
`items[] · nextNewIndex · current{kind:'study'|'test', itemId} · studied[] · awaitingTest[] · relearn[] · testQueue[] · passed[] · removed[] · wrongCount{} · studiedSinceTest · studyGap`

**`advance(state)`（私有，`2032426`）决策顺序**

```
1) testQueue 非空            → current = {test, testQueue[0]}，出队          // 2032517–2032535
2) studiedSinceTest >= studyGap
     └ awaitingTest 非空      → withTestBlock(state)                        // 2032466–2032470 / 2032377
3) relearn 非空               → current = {study, relearn[0]}，出队          // 2032491–2032510
4) nextNewIndex < items.length→ current = {study, items[nextNewIndex]}       // 2032471–2032490
5) awaitingTest 非空          → withTestBlock(state)                        // 2032511–2032515
6) 否则                       → current = null（本组结束）                    // 2032457–2032465
```

**6 个导出函数**

| 函数 | 触发（UI） | 行为 | 证据 |
|---|---|---|---|
| `createLearnFlow(items, rand)` | `applyLoaded` | 建初始 state 并 `advance` 归一化 | `2032580–2032626` |
| `learnFlowIntroducedCount(state)` | 进度展示 | `studied.length + (当前是未学过的 study 卡 ? 1 : 0)` | `2032628–2032660` |
| `completeLearnStudy(state)` | 学卡「下一词 / 看答案后继续」 | 断言 `kind==='study'`；`studied` 去重追加；`awaitingTest` **无条件追加**；`studiedSinceTest+1`；→ `advance` | `2032662–2032746` |
| `markLearnStudyKnown(state)` | 学卡「认识」 | 断言 `kind==='study'`；`studied` 追加 + `removed` 追加（**不进测验、不推进 `studiedSinceTest`**）；→ `advance` | `2032748–2032829` |
| `unmarkLearnStudyKnown(state,itemId)` | 「认识」的 Undo | 仅当 `current!==null && removed.includes(itemId)`：从 `removed` 移除并压入 `relearn` | `2032830–2032874` |
| `completeLearnTest(state, correct)` | 测验判分后 | 正确答案 → `passed.push()`；错 → `wrongCount[id]++`，`<3` → `relearn.push(id)`，`>=3` → `removed.push(id)`；→ `advance` | `2032876–2032993` |
| `withTestBlock(state, rand)`（私有） | 见上 | `block = sample(awaitingTest, randomInt(1..2))`；`current={test,block[0]}`；`testQueue=block.slice(1)`；`awaitingTest -= block`；`studiedSinceTest=0`；`studyGap=randomInt(2..3)` | `2032377–2032425` |

**循环语义一句话**：学 2–3 张 → 考 1–2 题 → 考的答对就毕业（`passed`）、答错回 `relearn` 重学（最多 3 次，第 3 次错直接 `removed`，本次会话不再出现）→ 新词耗尽后把 `awaitingTest` 考完 → `current === null` 结束。

### 4.7 判分规则（Learn）

| 项 | 规则 | 证据 |
|---|---|---|
| 判分位置 | **题型组件内本地判分**，回调 `onAnswer(isCorrect:boolean)` → `handleAnswer` | `2026188` |
| Learn 分支 | `handleAnswer` 先去 `if (mode==='learn') return handleLearnAnswer(isCorrect, timeSpent)` | `2026207–2026208`、`2026509–2026511` |
| 测验结果暂存 | `handleLearnAnswer`：`if (learnFlow.current?.kind === 'test') testResultRef.current = {correct, timeSpentMs}`（非 test 步直接丢弃） | `2027082–2027113` |
| 计时 | `timeSpent = Date.now() - questionStartRef.current`（学卡切换时重置） | `2026193–2026198`、`2027157–2027162` |
| **上报给服务端的 `isCorrect`** | **不是本题对错**，而是「**这个题此前一次都没错过**」：`(wrongCount[itemId] ?? 0) === 0` | ★ `2027674–2027684` |
| 题型枚举 | `audioToChinese` 听音辨意 · `thaiToChinese` 看词选义 · `chineseToThai` 看义选词 · `chineseToWrite` 书写 · `oralPractice` 口语 · `syllableAssembly` 音节拼装（i18n `study:questionTypes.*`） | `2031446–2032241` 区 |

> ⚠️ 常见误解澄清：`gradeAnswer(a,b) = a.answerId === b`（`2050151`）**与背单词无关**，它只被字母填空 `BasicsDrillScreen` 使用（唯一调用点 `2047726`）；`fillKindsFor`（`2049674`）同理。

### 4.8 上报时机与唯一写操作

**Learn 只有一次写操作**：`POST /api/study/session`，**只有当测验答对时才发**（`2027659–2027660`）。

```
handleLearnTestDone()                                      // 生成器体 2027643–2027746，导出包装 2027752
  st = learnFlow; step = st.current; res = testResultRef.current
  if (res.correct) {                                       // ★ 2027659–2027660：答错不上报
     meta    = session.questionMeta[step.itemId]
     cardKey = learnCardKey(meta)                          // wordId 或 wordId+':'+senseKey   2023728
     payload = { wordId: meta.wordId, senseKey: meta.senseKey,
                 isCorrect: (st.wrongCount[step.itemId] ?? 0) === 0,   // 2027674–2027684
                 timeSpentMs: res.timeSpentMs }
     setResultMap(prev => ({...prev, [cardKey]: payload}))
     if (!settledKeys.current.has(cardKey)) {              // 2027700–2027704 同一张卡只报一次
        settledKeys.current.add(cardKey)
        p = syncLearnGraduation(cardKey, payload)          // 2027710–2027712
        inflight.current.add(p); p.finally(delete)         // 2027713–2027726
     }
  }
  await advanceLearn(completeLearnTest(st, res.correct))    // 2027727–2030773
```

`syncLearnGraduation(cardKey, result)`（`2026573–2026996`）

| 步骤 | 行为 | 证据 |
|---|---|---|
| 1 | `sessionId = session?.session?.id`，缺失直接 return | `2026611–2026627` |
| 2 | **`POST /api/study/session`**，body `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（**Learn 不带 `isNewWord`**） | ★ `2026680–2026705` |
| 3 | 成功 → `onSynced({sessionId, wordId})`（`2026712–2026719`）+ **`invalidateDailyWordCache()`**（额度缓存失效，`2026720–2026722`）+ `markSynced(cardKey)` | `2026720–2026752` |
| 4 | 失败分支见下表 | — |

**403 三码分支**

| 错误码 | 客户端反应 | 证据 |
|---|---|---|
| `DAILY_NEW_WORD_LIMIT_REACHED` | `setQuotaReached(true)` + toast `learn.quotaReachedToast`（"今日新词额度已用完，本组到此结束"）+ **立刻结算** | `2026794`、`2026959–2026973` |
| `LEARN_SESSION_EXPIRED` | `finishedRef=true` + toast + `router.replace('/study')` | `2026816`、`2026934–2026952` |
| `SENSE_CARD_UNAVAILABLE` | 从重试队列移除 + toast（义项不可用） | `2026838`、`2026906–2026931` |
| 其它 | `warn('Learn graduation failed')` + `markFailed(cardKey)`（进完成页「待重试」） | `2026869–2026901` |

**完成条件**：`flow.current === null` **且** `await Promise.all(inflight.current)` 全部落地（`2027135`、`2027164–2027187`）。

### 4.9 每日配额

| 项 | 内容 | 证据 |
|---|---|---|
| 读取 | `useDailyWordUsage` → `GET /api/study/daily-usage`（失败只 warn） | `949655` |
| 归一化 | `{used ?? 0, limit ?? 30, remaining ?? 30, canStudy ?? true, isPro ?? false, learnedToday ?? 0}` | `950060–950130` |
| 失效 | 每次 Learn 毕业成功 → `invalidateDailyWordCache()`（`949635` 导出） | `2026720–2026722` |
| 耗尽信号 | 服务端 `403 DAILY_NEW_WORD_LIMIT_REACHED`（客户端不自己数） | `2026794` |
| 展示 | `LearnQuotaLines({usage,notice})`，`testID="dashboard-stat-new-words"`，文案 `dailyUsage.compact='今日 {used}/{limit}'` | `1405325–1405382` |

### 4.10 付费门禁与空态

| 场景 | 表现 | 证据 |
|---|---|---|
| `isLearnWordListBlocked`：`WORD_LIST_REQUIRED｜WORD_LIST_PRO_REQUIRED｜ACCESS_DENIED｜isCurrentWordListNotSubscribed` | 阻断页 `study-learn-blocked` | `2023640–2023726`、`2031059` |
| Learn 捕获 `requiresPro` | 付费墙 `'study_learn_pro'` | `2024573–2024590` |
| `meta.learnEmptyReason` | `no_subscription` → CTA「去订阅」；`scope_uwe_only`（只学自建释义）→ 「去设置」；`books_exhausted` → 「浏览词书」/切换词书；`question_type_unavailable` | `2029447–2029559`（字面量 `2029450`、`2029453`） |
| 空态主文案 | `study:learn.empty.title = '暂时没有新词可学'` | `697122` |

### 4.11 完成页（`LearnCompleteView`，2031446）

| prop | 来源 | 证据 |
|---|---|---|
| `learnedCount` | `syncedList.length` | `2031328–2031370` |
| `pendingCount` | `failedList.length`（可重试，文案 `study:learn.pending.*`） | `697124` |
| `quotaBlocked` | `quotaReached` | `2026959–2026973` |
| `onLearnMore` | `restartSession('learn', true)`（再学一组） | `2031341–2031348` |
| `onGoReview` | `restartSession('review')` | `2031350–2031357` |
| `onBackHome` | `router.dismissTo('/(tabs)/(home)')` | `2031358–2031366` |
| 文案 | `title:'本组完成！'`、`learnedItemCount:'本组学了 {count} 项'`、`todayProgress:'今日已学 {learned} 项'`、`learnMore:'再学一组'`、`goReview:'去复习'` | `701898` |

### 4.12 挂起（会话内「标为已掌握」）

- `handleSuspend` → `studyApi.suspendWord(wordId)` → toast `suspend.done` + Undo（`2027287–2027420`）。
- API：`PUT|DELETE /api/study/suspended-words/{encodeURIComponent(id)}`（DELETE 可带 `?undo=1`）、批量 `POST {action:'suspend'|'undo', globalWordIds[]}`（`1984944–1985124`）；404 `WORD_NOT_SUSPENDED` 特判（`1985016–1985044`）。
- 客户端「已掌握」定义：`isMastered(word) = suspendedAt != null || mastery >= 80`（`1984883`）——**都是服务端下发的派生值**。

### 4.13 Learn 证据行号表

| 内容 | 行号 |
|---|---|
| 常量 `LEARN_*` | `2032995–2033000`（`disasm.hasm` Function #73523） |
| `createLearnFlow` / `learnFlowIntroducedCount` | `2032580` / `2032628` |
| `advance` / `withTestBlock` | `2032426` / `2032377` |
| `completeLearnStudy` / `markLearnStudyKnown` / `unmarkLearnStudyKnown` / `completeLearnTest` | `2032662` / `2032748` / `2032830` / `2032876` |
| `resolveStudySessionKind` / `studySessionTone` | `2032241` / `2032286` |
| `settingsQuery` / `fetchSession` / URL 前缀 | `2024137` / `2024182` / `2024006–2039`、`2024213` |
| `suppressPaymentRequired` | `2024217–2024233` |
| `applyLoaded`（learn 过滤 + 建 flow） | `2024377–2024531`（★`2024492–2024505`） |
| `handleAnswer` → `handleLearnAnswer` | `2026188` → `2027082` |
| `handleLearnStudyDone` / `handleLearnKnown` | `2030795` / `2027625`（包装） |
| `handleLearnTestDone`（生成器体 / 包装） | `2027643–2027746` / `2027752` |
| `isCorrect = (wrongCount ?? 0) === 0` | `2027674–2027684` |
| `learnCardKey` | `2023728` |
| `syncLearnGraduation`（POST / 403 三码） | `2026573–2026996`（POST `2026704`；码 `2026794`/`2026816`/`2026838`） |
| `advanceLearn` | `2027200`（主体 `2027115–2027213`） |
| 每日额度（fetcher / 归一化 / invalidate） | `949655` / `950060–950130` / `949635` |
| 阻断页 / 空态原因 | `2031059` / `2029447–2029559` |
| 完成页接线 | `2031328–2031370`；组件 `2031446` |
| 挂起 API / `isMastered` | `1984944–1985124` / `1984883` |
| 判分（**非** Learn）`gradeAnswer` / `fillKindsFor` | `2050151` / `2049674` |

