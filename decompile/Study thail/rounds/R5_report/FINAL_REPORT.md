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
- [附录 A. 与 R4_audit 的对齐记录与本文自校验](#附录-a-与-r4_audit-的对齐记录与本文自校验)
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
| 解密交付包 zip（终版，包外 `decomp/R5_pkg/FINAL_DELIVERY.md` / 仓库 `SHA256SUMS.txt` 为准） | 474 条目 / 解压 27,350,403 B（zip 约 12.2 MiB） | zip 会随包内报告更新而重打包，**sha256 以包外 FINAL_DELIVERY.md 为准**（初版 6,700,155 B 的 `775d6eb5…` 已被取代） |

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

**跨模块共性**：① 统一额度 feature 枚举（`1482720`，含 `DAILY_WORD_LIMIT`）；② `suppressPaymentRequired:true` = 「付费墙由页面自己弹」；③ 进度/额度一律服务端权威，本地只有 UI 乐观更新；④ 持久化极少（只有设置类 zustand persist + `expo-file-system` 课程缓存 `Directory(Paths.document,'course-v3')`，`1761535`）。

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
| L5 | 学 2–3 张卡后弹一道测验 | Learn 状态机 `advance` / `withTestBlock` | `2032427`、`2032377` |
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

**`advance(state)`（私有，`2032427`）决策顺序**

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

### 4.12 挂起（suspend = 「已掌握，不再复习」，会话内也可操作）

- **语义**（i18n 中文原文 `697134`）：「已掌握，跳过」/「已掌握，不再复习」/「**这个词会跳过新词学习，也不再安排复习**」/「可以在『我的 → 已学单词』里取消」⇒ suspend = **永久退出新词与复习调度（等价「标为已掌握」），可撤销**，不是临时推迟。
- **三条入口**：① 已学单词页 `MarkKnownToggle`(`1836761`) / `toggleKnown`(`2106472`)；② 词书详情批量选词（`markKnown.select/selectAll/action/batchDone` `2109854–2110066`、`suspendWords` `2107350`、`undoSuspendWords` `2107158`）；③ **背单词/复习会话内**（`learn-mark-known` `2028980`、`handleSuspendReviewWord` `2027536`、`handleSuspend` `2027287–2027420`，成功 toast `suspend.done` + 加入本地已挂起 Set `_closure2_slot117` `2027326–2027331` 做本地隐藏）。
- API：`PUT|DELETE /api/study/suspended-words/{encodeURIComponent(id)}`（DELETE 可带 `?undo=1`）、批量 `POST {action:'suspend'|'undo', globalWordIds[]}`（`1984944–1985124`）；404 `WORD_NOT_SUSPENDED` 特判（`1985016–1985044`，`isWordNotSuspended`）。
- 客户端「已掌握」定义：`isMastered(word) = suspendedAt != null || mastery >= 80`（`1984883`）——**都是服务端下发的派生值**；词书详情的「已知」开关也只看 `suspendedAt`（`knownToggleFor` `2109706`）。
- 已学列表的「已掌握」筛选只是查询参数：`GET /api/study/learned?filter=&page=&limit=`（`1982097`）、词书详情 `&masteryFilter=`（`2105296`）。

### 4.13 Learn 证据行号表

| 内容 | 行号 |
|---|---|
| 常量 `LEARN_*` | `2032995–2033000`（`disasm.hasm` Function #73523） |
| `createLearnFlow` / `learnFlowIntroducedCount` | `2032580` / `2032628` |
| `advance` / `withTestBlock` | `2032427` / `2032377` |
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

---

## 5. ★ 复习（Review）完整逻辑

### 5.1 一句话

> **复习 = 纯服务端权威 SRS 的「播放器」**：客户端只做「拉队列 → 本地判分 → 逐题上报 → 展示结算」。**客户端里没有任何间隔/下次复习时间的计算**。客户端唯一的算法是两条本地错题队列：**普通模式的本地重练轮**（上限 3）与 **Pro 刷题模式的 carry 队列**（重试上限 3）。

### 5.2 入口（三处）

| 入口 | 路由 | 证据 |
|---|---|---|
| 学习落地页复习卡 `study-review-block` | CTA `study-landing-review` → `goSession('review')` → `router.push('/study/session', {mode:'review', wordListId?})` | `2023253`、`2023283`、`2023082` |
| Dashboard 今日卡 `dashboard-review-block` | `router.push('/study/session?mode=review')` | `1407137`、`1407221` |
| 词书详情页（带 wordListId 语境） | 同上，附 `wordListId` | `2023026` |

路由组件 `StudySessionScreen`（`2031375`）：params `{questionType, retryNonce, wordListId, mode}`；**remount key = `questionType|wordListId|mode|retryNonce`**（`2031437`）——这是「重练错题」能靠 `router.replace` 重新拉数据的机制基础。

### 5.3 到期数（due count）：两个来源

| 场景 | 请求 | 消费字段 | 证据 |
|---|---|---|---|
| 无 `wordListId` | `GET /api/study/due-count`（自动注入 `currentWordListId`） | **`response.count`** ⚠️ 不是 `dueCount` | ★ `2022908`、`2022924` |
| 有 `wordListId` | `fetchWordListDetail(wordListId)` | **`dueReviewCount`** | `2023026` |
| 展示 | 有值 → `{count} 个词到期待复习`（`dashboard:today.review.dueCaption`，`2023125`）；0 → `landing.review.none`（`2023118`）；未知 → `dashboard:today.valueUnavailable` | — | `2023118`、`2023125`、`2023136` |

> ⚠️ 命名澄清：`dueCount` / `newCount` 的其它三处命中（`2074155/2074170`、`2092234/2092239`、`2093782`）**属于字母/发音训练的 `progressStats`**，与词汇复习无关。

### 5.4 session 参数（复习）

`settingsQuery()`（`2024137–2024179`）在 `mode==='review'` 时追加：

| 参数 | 来源（`ui-store` 默认值） | 取值 | 证据 |
|---|---|---|---|
| `reviewWriting` | `reviewWriting: true` | 关 → 追加 `&reviewWriting=0`（开则不传） | `2024144`、`2024148` |
| `reviewSize` | `'10'`（`REVIEW_SIZE_OPTIONS=['10','15','20']`） | `&reviewSize=<n>` | `2024161`、`1462542` |
| `reviewMode` | `'normal'`（`['normal','drill']`） | `&reviewMode=<normal\|drill>` | `2024163`、`1462546` |
| （learn 才带）`learnOrder` | `'sequential'`（`['sequential','shuffle']`） | `&learnOrder=<…>` | `2024174`、`1462550` |

- 门禁：`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)` → 只有带 `questionType` 的「专项复习」才把付费墙交给页面自己弹（`2024217–2024233`）。
- 设置是**只进 query**、不改本地算法；UI 文案明写「修改从下一组题开始生效」（`701834/701836/701838`）。
- 面板与校验：`useReviewSessionSettings`（`1800865`，含 `requirePro`）、`isReviewSizeOption`（`1462357`）、`isReviewModeOption`（`1462365`）；修改器 `1462109/1462124/1462134/1462143`。

### 5.5 普通模式流程

```
进入 → loadSession() → fetchSession() → applyLoaded()
        └ isDrill=false → drillQueueRef = null
用户作答 → onAnswer(isCorrect) → handleAnswer → （四道闸门）→ POST /api/study/session
点「下一题」→ handleNext：index+1 < questions.length ? 下一题 : 组末
组末 → wrongQs 空 ? 结算 : （retryRound 决策）→ 本地重练轮 或 结算
```

- `handleNext`（`2027879`）：`next < questions.length` → `setIndex(i+1)`、`answeredRef=false`；否则组末（`2027882–2027925`）。
- `filterWrongList(wrongList, questionMeta)`（`2027256`）：保留「`questionMeta[q.id]?.wordId` 存在且不在去重 Set 里」的题（Set 语义未展开，推测=已计入/已挂起词）。

### 5.6 作答判分与上报：四道闸门（本轮最重要修正）

```
handleAnswer(isCorrect):                                             // 2026188
  timeSpent = Date.now() - questionStartRef.current                  // 2026190–2026197
  if (mode === 'learn') return handleLearnAnswer(isCorrect, timeSpent)   // 2026207
  // review / focus / daily：
  if (drillQueue && isDrillRetry(drillQueue, qId)) { /* 不计分 */ }   // 2026215–2026253
  else { score.answered++; if (isCorrect) score.correct++ }           // 2026240–2026253
  if (!isCorrect && currentQuestion) {
     drillQueue ? drillQueueRef = drillAnswerWrong(q, qId)             // 2026279–2026287
                : setWrongList(prev => [...prev, q])                   // 2026259–2026278
  }
  /* ——— 闸门 ——— */
  ① if (!currentQuestion) return                                      // 2026288–2026290
  ② if (retryRound !== 0) return        // 本地重练轮不上报、不埋点     // 2026291–2026294
  ③ if (isDrillRetry(drillQueue, qId)) return  // drill 重试题不上报   // 2026295–2026296
  ④ if (!questionMeta[qId]) { warn('questionMeta not found for progress sync'); return }  // 2026298–2026327
  trackStudyAnswerSubmitted({...})                                     // 2026328–2026360
  POST /api/study/session { sessionId, globalWordId, isCorrect,        // 2026380–2026416
                            timeSpent, isNewWord, senseKey? }          // body 2026395–2026410
    .catch(e => 403 SENSE_CARD_UNAVAILABLE ? toast(userMessage)
              : warn('Per-question progress sync failed'))             // 2026428–2026488
```

- **fire-and-forget**：不 await、不读响应体；在飞 Promise 由 `slot64`(Set) 托管，供 drill 续片与结算前 `await Promise.all`（`2028066–2028078`）。
- 上报的 `isCorrect` = **本次作答结果**（且只在首次尝试，即 `retryRound===0 && !isDrillRetry`）；这与 Learn 的「一次都没错过」语义**不同**。
- 本地计分 `useRef({answered, correct})`（`2024994`、`2026240–2026253`）；连对奖励计数自增 `2026361–2026374`（语义未展开）。

### 5.7 本地重练轮（客户端唯一「重练」算法，`retryRound` 上限 3）

```
handleRoundEnd(wrongQs):                                     // slot129，2027771–2027827
  if (wrongQs.length === 0) { trackSessionCompleted(); setCompleted(true); return }   // 2027775–2027777 → 2027789
  if (retryRound === 0)     { setLocalRetryPrompt(true); return }                     // 2027779–2027780 → 2027820
  if (retryRound < 3)       { setQuestions(wrongQs); setIndex(0);
                              answeredRef=false; setAnswered(false);
                              setRetryRound(r => r+1); setWrongList([]) }             // 2027785–2027818
  else                      { trackSessionCompleted(); setCompleted(true) }           // 2027783–2027795
```

- 上限常量：`slot46 = 3`（`2024910`）；`retryRound` = `slot44`。
- **完全本地**：不重发 `GET session/v3`，也**不上报**（闸门 ② 直接 return）→ 服务端只会看到第一轮的作答记录。
- 「重练错题」确认按钮（`2027833–2027860`）：关提示 → `setQuestions(wrongList)` → `setIndex(0)` → `retryRound+1` → 清空 `wrongList`。
- 「结束学习」按钮（`2027865–2027877`）：关提示 → `trackSessionCompleted()` → 结算。
- 文案 `roundComplete = {title:'第一轮完成！', wrongCount:'有 {count} 道题答错了，是否重新练习？', allCorrect:'全部答对，继续保持！', endStudy:'结束学习', retryWrong:'重练错题'}`（`701875`）。

### 5.8 「重练错题」服务端版（`retryNonce`）

结算页「重练错题」在**非本地轮次路径**下的实现是 `router.replace('/study/session', {questionType?, wordListId?, mode?, retryNonce: String(Date.now())})` → 依靠 remount key 强制重挂 → 重新 `GET /api/study/session/v3`（`2031204–2031262`）。  
**不传错题 id**：哪些题要重练完全由服务端决定（待抓包验证）。

### 5.9 刷题模式（drill，Pro 专属）——客户端第二个「算法」

**纯函数模块**（`1462405–1462561`，Metro 模块 7883）导出：

```js
REVIEW_SIZE_OPTIONS = ['10','15','20'];  DEFAULT_REVIEW_SIZE = '10';       // 1462542 / 1462544
REVIEW_MODE_OPTIONS = ['normal','drill']; DEFAULT_REVIEW_MODE = 'normal';  // 1462546 / 1462548
LEARN_ORDER_OPTIONS = ['sequential','shuffle']; DEFAULT_LEARN_ORDER='sequential'; // 1462550
DRILL_MAX_RETRIES = 3;                                                     // 1462554 ★

createDrillQueue()  → { carry: [], retries: new Map(), exhausted: false }   // 1462414
isDrillRetry(q,id)  → q.retries.has(id)                                     // 1462431
drillAnswerWrong(q,id) {                                                    // 1462440
   n = q.retries.get(id) ?? 0
   if (n >= 3) return q                                  // 已到上限，不再入 carry
   return { ...q, retries: Map.set(id, n+1), carry: [...carry, id] }
}
drillNextChunk(q, nextIds) {                                                // 1462489
   if (nextIds?.length) return { state:{...q, carry:[]}, append:[...nextIds, ...q.carry] }  // 新片在前，错题穿插在后
   return { state:{...q, carry:[], exhausted:true}, append:[...q.carry] }    // 无新题 → exhausted
}
```

**`continueDrill(nextIndex, isRetrying?)`**（`2028237`，主体 `2027934–2028250`）：

```
if (slot62.current === nextIndex) return                  // 2028040–2028050 幂等防重
q = drillQueueRef.current
if (!q.exhausted && uiStore.reviewMode === 'drill') {
   await Promise.all(slot64.current)                      // 2028066  等所有在飞上报落地
   next = await fetchSession()                            // 2028080  同参数再拉一次 session/v3
   if (next?.meta?.hasDueReview && next.questions?.length > 0) {    // ★ 2028017（全文件唯一 hasDueReview 消费点）
       {state, append} = drillNextChunk(q, next.questions)          // 2028101–2028116
       drillQueueRef.current = state
       newQs = filterWrongList(append, {...questionMeta, ...next.questionMeta})
       if (newQs.length) { setSession(合并 questionMeta/audioIndex/vocabulary/session)
                            setQuestions(prev => [...prev, ...newQs]); setIndex(i => i+1) }
       else { trackSessionCompleted(); setCompleted(true) }         // 2028218–2028224
   } else { trackSessionCompleted(); setCompleted(true) }
}
```

- `isDrill = mode==='review' && uiStore.reviewMode==='drill'`（`2024481`）；`drillQueueRef = isDrill ? createDrillQueue() : null`（`2024506–2024515`）。
- Pro 过期 → `switchDrillToNormal()`（`2024114`），回退 normal + toast `settings.reviewMode.proExpired`。
- drill 的「重试题」既不进本地计分、也不上报（`2026215–2026253`、`2026295–2026296`）。
- ⚠️ **`DRILL_MAX_RETRIES = 3`（模块 7883，`1462554`）与本地重练轮上限 `slot46 = 3`（`2024910`）是两个互不相关的常量**（不同模块、不同队列），别混用。

### 5.10 跳过（skip）

`_closure2_slot132`（`2028280–2028418`）：去重键 `` `${retryRound}:${index}:${questionId}` `` → 埋点 `study_question_skipped{question_type, skip_source, session_id, is_new_word, mode}` → `Keyboard.dismiss()` → 无 drill 队时把当前题压入 `wrongList` → 与 `handleNext` 走同一套轮次决策。

### 5.11 结算

| 场景 | 触发 | 组件 / testID | 证据 |
|---|---|---|---|
| 组末且无错题 / 重练轮达 3 | `handleRoundEnd` → `setCompleted(true)` | `StudySessionResult`，`session-round-complete`（轮次模式）/ `session-complete` | `2031165`、`2031168` |
| props | `{title, correctCount, totalCount, xpEarned, onContinue, continueLabel, onRetry, retryLabel}` | — | `2031190–2031310` |
| `xpEarned` | **客户端本地算**：`Math.round((Date.now() - startTs)/1000)`（秒数） | — | `2031139–2031150` |
| continueLabel | 轮次模式 `roundComplete.endStudy`；否则 `session.backToHome` | — | `2031218`、`2031245` |
| retryLabel | 轮次模式 `roundComplete.retryWrong`；否则 `complete.tryAgain` | — | `2031298`、`2031305` |
| 退出弹窗 | `study:exitModal = {title:'确认退出？', description:'退出后将结束本次学习并显示结算', progressSaved:'当前学习进度将被保存为本次成绩', continue:'继续学习', exit:'退出并结算'}` | — | `701869` |

### 5.12 到期字段 / 无提前复习 / `nextReview` 只读服务端

| 项 | 结论 | 证据 |
|---|---|---|
| 客户端可用的「到期」信号 | 只有 3 个：`due-count.count`、`wordListDetail.dueReviewCount`、`meta.hasDueReview`（后者仅在 drill 续片用，全文件 1 处） | `2022924`、`2023026`、`2028017` |
| 空到期态 | `study-review-empty-state`：标题 `review.emptyTitle`（"暂时没有到期的词"）+ 主按钮「去学新词」(`study-review-go-learn`)；当前词书无已学词时换成词书切换器 | `2029674`、`2029686`、`2029709`、`2029742` |
| **提前复习** | **不存在**。`study:earlyReview.*`（`title/nextReviewTime/startEarlyReview/timeMinutes/timeHours/timeDays`）只在 i18n 表定义（简 `701878`、繁 `697101`、英 `699489`），代码 0 引用；无任何 `early` 请求参数 | 死文案 |
| `nextReview` | 全文件 4 处命中（`1983114`、`1983392`、`2106604`、`2106871`）**全部是读服务端响应属性 + `=== null` 判空**，只用来选文案（`learnedWords.unsuspendDoneReview` / `unsuspendDoneNew`） | 只读 |
| 本地通知提醒复习 | **无**（`expo-notifications` / `scheduleNotificationAsync` 0 命中）；「SRS 会提醒你复习」只是保存生词本时的 toast 副标题 | — |

### 5.13 掌握度 / 熟练度（客户端只有展示）

| 函数 | 行为 | 证据 |
|---|---|---|
| `masteryLevelOf({mastery, skipTraining})` | `>=80 → 'high'`，`>=50 → 'mid'`，`>=20 → 'low'`，否则 `'none'`；`skipTraining → 'none'` | `2077208` |
| `isDueReview` | `isDue && !skipTraining && mastery < 100`（**字母/发音训练**用，不是词汇复习） | `2077244` |
| `isMastered(word)` | `suspendedAt != null || mastery >= 80` | `1984883` |
| `MasteryGrid` / `masteryCellColors` | 按上面分档上色 + 到期小红点 | `2076253`、`2076601` |

> ⚠️ **客户端没有「熟练度 60」阈值**：全文件检索比较式 `(>=|<=|>|<)\s*60` **0 命中**，`mastery` 的 34 处命中里客户端只做分档（80/50/20）与 `isMastered`（`>=80`）。B 路在 i18n 里看到的「默认义项熟练度到 60 后解锁义项」是**服务端规则**（`696786` 的说明文案甚至没有写数字）；客户端只通过响应里的 `senseKey` 或 `403 SENSE_CARD_UNAVAILABLE` 感知（`2026838`）。

### 5.14 Review 证据行号表

| 内容 | 行号 |
|---|---|
| 入口（落地页卡 / CTA / goSession / Dashboard 卡） | `2023253` / `2023283` / `2023082` / `1407137`、`1407221` |
| 路由组件 / remount key / `restartSession` / `switchDrillToNormal` | `2031375` / `2031437` / `2024041–2024113` / `2024114–2024136` |
| `resolveStudySessionKind` | `2032241`（throw `2032261–2032272`） |
| `settingsQuery`（`reviewWriting=0` / `reviewSize` / `reviewMode` / `learnOrder`） | `2024137`（`2024148` / `2024161` / `2024163` / `2024174`） |
| `fetchSession` / `session/v3` / `suppressPaymentRequired` / `withCurrentWordList` | `2024182` / `2024213` / `2024217–2024233` / `2024242` |
| `currentWordListPath` / 参数名 `currentWordListId` | `934928` / `935224` |
| `due-count` / `.count` / `dueReviewCount` | `2022908` / `2022924` / `2023026` |
| `applyLoaded`（`isDrill` / `createDrillQueue`） | `2024377`（`2024481` / `2024506–2024515`） |
| `handleAnswer` / 四道闸门 / review POST | `2026188` / `2026288–2026327` / `2026395–2026410` |
| `handleNext` | `2027879` |
| `filterWrongList` / `handleRoundEnd`（slot129）/ 确认重练 / 结束 | `2027256` / `2027771–2027827` / `2027833–2027860` / `2027865–2027877` |
| `retryRound` 上限 3（`slot46`） | `2024910` |
| `continueDrill` / `hasDueReview` | `2028237`（`2027934–2028250`）/ `2028017` |
| drill 纯函数模块（`DRILL_MAX_RETRIES=3`） | `1462405–1462561`（`1462554`） |
| `handleSkip`（slot132） | `2028280–2028418` |
| 结算 / 重练错题（服务端版 `retryNonce`） | `2031130–2031320` / `2031204–2031262` |
| 空到期态 | `2029674`、`2029686`、`2029709`、`2029742` |
| `nextReview` 4 处 / `earlyReview` 死文案 | `1983114`、`1983392`、`2106604`、`2106871` / `697101`、`699489`、`701878` |
| 掌握度阈值（`masteryLevelOf` / `isDueReview`） | `2077208` / `2077244` |
| uiStore 设置默认值 / persist / 面板 | `1461892–1461905` / `1461868` / `1800865` |

---

## 6. 数据模型 / API 契约 / 请求签名 / 本地存储

### 6.1 Study 域 API 契约表

| 端点 | 方法 | 入参 | 客户端消费的响应字段 | 证据 |
|---|---|---|---|---|
| `/api/study/session/v3` | GET | `mode`(learn\|review)、`wordListId?`、`questionType?`(focus)、`locale`、`reviewSize`、`reviewMode`、`reviewWriting=0`、`learnOrder`、`currentWordListId`(自动注入) | `session{id,newWordsCount,reviewWordsCount}`、`questions[{id,type}]`、`questionMeta[qid]`、`wordEntries[wordId]`、`vocabulary`、`audioIndex`、`meta{hasDueReview,learnEmptyReason}`、`message` | `2024006–2040`、`2024213`、`2024377–2024531`、`2029447–2029559` |
| `/api/study/session` | POST | `{sessionId, globalWordId, isCorrect, timeSpent(ms), isNewWord?, senseKey?}` | **不消费响应体**（只看成功/失败；403 `SENSE_CARD_UNAVAILABLE` 特判） | `2026395–2026410`（review）/ `2026680–2026705`（learn） |
| `/api/study/due-count` | GET | 自动 `currentWordListId` | **`count`** | `2022908`、`2022924` |
| `/api/study/daily-usage` | GET | — | `used / limit / remaining / canStudy / isPro / learnedToday` | `949655`、`950060–950130` |
| `/api/study/learned` | GET | `filter`、`page`、`limit` | `entries[]`、`stats{}`、`pagination.hasMore` | `1982069–1982101` |
| `/api/study/word-lists` | GET | — | `currentId` + 词书数组 | `935063`–`935076`（`fetchWordLists`；路径 @`935063`、`currentId` @`935076`） |
| `/api/study/current-word-list` | PUT | `{wordListId}` | —（本地 `setCurrentId`） | `1443141` |
| `/api/study/suspended-words/{id}` | PUT / DELETE | DELETE 可带 `?undo=1` | —（404 `WORD_NOT_SUSPENDED` 特判） | `1984944–1984986` |
| `/api/study/suspended-words` | POST | `{action:'suspend'\|'undo', globalWordIds[]}` | — | `1984988–1985014` |

### 6.2 `session/v3` 响应字段模型（客户端真正读到的）

| 字段 | 类型 | 用途 | 证据 |
|---|---|---|---|
| `session.id` | string | 上报/埋点 | `2026341` |
| `session.newWordsCount` / `reviewWordsCount` | number | 加载态统计（缺省 0） | `2029151–2029170` |
| `questions[]` | `{id, type}` | 逐题渲染；Learn 的 `items = questions.map(q=>q.id)` | `2024387`、`2024492–2024505` |
| `questionMeta[qid]` | `{wordId, senseKey?, isNewWord, appearanceCount, learnKind?, type?}` | 上报体、Learn 过滤、drill 重试判定 | `2024393`、`2026343–2026360` |
| `wordEntries[wordId]` | `{id?, thai, ipa?, senses[]?, audioUrl?}` | 学卡渲染 | `2024402`、`2025517`、`2025522` |
| `vocabulary` | object/array | 词书域（`vocabulary.name`）；drill 续片时**数组拼接** | `2025691`、`2028173–2028183` |
| `audioIndex` | number/object | 音频索引；drill 续片时对象合并 | `2025705`、`2028163–2028168` |
| `meta.hasDueReview` | boolean | 仅 drill 续片判断 | `2028017` |
| `meta.learnEmptyReason` | string | Learn 空态分支 | `2029447–2029559` |

**卡片/题目绑定关系**：题目与词的关联完全靠 `questionMeta[qid].wordId` → `wordEntries[wordId]` 两表交叉索引；`senseKey` 是把「义项卡」绑定到题目/上报的键（Learn 的 `cardKey = wordId` 或 `wordId:senseKey`，`2023728`）。

### 6.3 `POST /api/study/session` 两种 body

| 调用点 | body | 证据 |
|---|---|---|
| Learn 毕业（`syncLearnGraduation`） | `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（**无 `isNewWord`**） | `2026680–2026705` |
| Review / focus / daily（`handleAnswer`） | `{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | `2026395–2026410`（POST 调用 `2026416`） |

均为**单题对象**（非数组）；`timeSpent` 单位毫秒；客户端不读响应体。

### 6.4 埋点（PostHog，与会话一一对应，不含任何 SRS 参数）

| 事件 | 字段 | 行号 |
|---|---|---|
| `study_session_started` | `session_id, mode, focus_question_type, word_list_id, total_questions, new_words_count, review_words_count` | `792147–792177` |
| `study_answer_submitted` | `session_id, word_id, question_type, is_correct, is_new_word, response_time_ms, mode, appearance_count, is_retry_round, sample_rate` | `792187–792230` |
| `study_session_completed` | — | `792239–792260` |
| `study_session_abandoned` | 含 `pending_count` | `792281` |
| `study_question_skipped` | `question_type, skip_source, session_id, is_new_word, mode` | `792346` |
| `study_word_graduated` | — | `792406` |

### 6.5 请求签名方案（v1 canonical）

- **原生模块** `StudyThaiSignature`（`requireNativeModule('StudyThaiSignature')`，回退 `NativeModules.StudyThaiSignature`），需要 `sign()` + `sha256Hex()`；iOS 平台硬编码 `'ios'`（`799535–799718`）。
- **密钥**：`Info.plist` 键 **`StudyThaiSignatureSecretIOSV1`**（64 hex：`452e039d…4e1b`，由构建插件 `withRequestSigningSecrets` 注入）。⚠️ **密钥随包下发 → 可离线伪造合规签名**（安全发现，非本次利用）。
- **canonical string**（11 段以 `\n` 连接，`799267–799313`）：

```
v1 ⏎ METHOD(大写) ⏎ pathname ⏎ canonicalQuery ⏎ timestampMs ⏎ nonce
   ⏎ sha256(body).hex().lower() ⏎ platform ⏎ appVersion||'unknown' ⏎ build||'unknown' ⏎ keyId
```

  - `keyId = platform + ':v1'` ⇒ **`ios:v1`**（运行时拼接，`799964–799967`；⚠️ 字面量 `ios:v1` 在 bundle 中 **0 命中**，别去 grep 它）
  - `canonicalQuery`：`URLSearchParams.entries()` 按 (key,value) 字典升序排序后 `toString()`（`798983–799106`）
  - `nonce` = 12 随机字节 hex（`getRandomValues(16)` → hex → `slice(0,24)`，`799376–799438`）
  - `timestampMs = Date.now() + clockOffset`（`clockOffset` 由 403 `TIMESTAMP_EXPIRED` 修正，`799682`、`931691`）
  - 空 body 用常量 `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`（= sha256 of empty string）
- **请求头**（`799453`）：`X-App-Signature`、`X-App-Signature-Version: v1`、`X-App-Timestamp`、`X-App-Nonce`、`X-App-Platform: ios`、`X-Platform: ios`、`X-App-Version`、`X-App-Build`、`X-Build-Number`、`X-App-Key-Id: ios:v1`、`X-App-Request-Source: ai-fetch`、`X-App-Signer-State`；另有 `X-Locale`、`Authorization: Bearer`。
- **常量**：时间窗 300000 ms；nonce TTL 600 s；可重试码 `TIMESTAMP_EXPIRED / INVALID_SIGNATURE / MISSING_SIGNATURE_HEADERS`（`ai-fetch` 遇 403+retryable 会重签重放一次，`931601–931800`）；非 string body 跳过签名并标 `nonstring-body`。
- **免签路由 24 条**（`799472`：`/api/auth/[...all]`、各 webhook、`/api/signature/bootstrap`、`/api/health`、`/api/app/{version,config}`、`/api/updates/manifest`、`/api/feature-promos`、`/api/captcha/aliyun/h5`、`/api/stripe/*`、`/api/test/*`、`/api/feedback/{upload,export,triage}`、`/api/conversation/{upload,file}`、`/api/admin*`）；**强制签名** 3 条：`/api/thai/transcribe`、`/api/tts`、`/api/leaderboard`（`799467`）。
- **子域判定**：`pathname === '/api' || pathname.indexOf('/api/') === 0` → `isStudyThaiApiUrl`（只对本站 API 签名）。
- ⚠️ 唯一缺口：原生 `sign()` 的**输出编码/算法**（hex? base64? HMAC-SHA256?）在 JS 侧不可见 → 交 B 路 Mach-O 复核（未完成）。

### 6.6 本地存储键

**zustand persist（key 即 AsyncStorage key，`createJSONStorage(() => AsyncStorage)`）**

`ui-store`(v2，含 `reviewWriting`/`reviewSize`/`reviewMode`/`learnOrder`/`focusShowIpa`/`focusPracticeType`)、`locale-store`、`cn-privacy-consent`、`ai-consent-store`、`auth-store`(v1)、`theme-store`、`thai-font-store`、`dictionary-ui-store`、`edition-banner-dismissed-v1`、`announcement-store`、`conversation-settings`、`custom-theme-favorites`、`dev-store`、`listen-settings-store`(v1)。

**其它键**：`course-v3:trainer-artifacts:<id>`（课程训练器产物，损坏告警 `corrupt trainer artifacts in AsyncStorage`）；文件系统缓存目录 `Directory(Paths.document,'course-v3')`（键带 `contentRevision`，`1761535`）。

**SecureStore**：仅 `expo-secure-store`（key 只允许 `alnum . - _`），供 better-auth 存会话令牌；具体 token key 名未在 JS 字面出现。

**不在本地**：学习进度、词汇熟练度（`mastery`）、复习记录、每日额度。**已随审计升级为[确证]**：`StudySessionScreenInner` 全区间（`2023751–2031372`）内 `AsyncStorage` **0 命中**；待重试队列（`slot73/slot74`）与会话 state 都在内存，随组件卸载消失 → Learn/Review 会话**不可跨进程恢复**；两个会话列表是 `useState([])` 数组（FIFO，按 `cardKey` 去重），不是 Set。

---

## 7. ★ 客户端 vs 服务端边界：SRS 算法到底在谁手里

### 7.1 边界总表

| 能力 | 归属 | 依据 |
|---|---|---|
| 今天学哪些新词 / 学几个 / 排序（`learnOrder`） | **服务端**（客户端仅透传参数） | `2024174`、`2024492` |
| 每个词下发哪些义项（`senseKey`）与义项解锁 | **服务端**（客户端只消费 `senseKey` / 403 `SENSE_CARD_UNAVAILABLE`） | `2026402–2026410`、`2026838` |
| 每题的题型（`question.type`）、书写题是否下发 | **服务端**（客户端按 type 渲染；`reviewWriting=0` 只是请求偏好） | `2026346–2026348`、`2029852–2029858` |
| Learn 组内「学 2–3 张 → 考 1–2 题 → 错则重学 / 错满 3 次放弃」 | **客户端**（module 8857 纯函数） | `2032580–2033000`、`2032995–2033000` |
| 一个词「学会了」的落库 | 客户端触发（一次 POST），服务端落库（落库逻辑未见） | `2026704` |
| 到期队列、间隔、`nextReview`、`hasDueReview` | **服务端** | `2022924`、`2023026`、`2028017` |
| `mastery` / `isMastered` | **服务端派生值**（客户端只做阈值展示 80/50/20、100） | `1984883`、`2077208`、`2077244` |
| 每日新词配额（`limit/used/remaining`） | **服务端**（`daily-usage` + 403 码） | `949655`、`2026794` |
| drill 错题穿插 / 重试上限 3 | **客户端** | `1462440–1462541` |
| 本地重练轮（最多 3 轮，不上报） | **客户端** | `2027771–2027860`、`2026291–2026294` |
| 结算分数 / `xpEarned` | **客户端本地算** | `2031139–2031150` |
| 「重练错题」服务端版（哪些题重练） | **服务端**（客户端只是同参数重发 GET + `retryNonce`） | `2031204–2031262` |
| 挂起（标已掌握）后是否再出题 | 客户端调 API，**服务端**决定 | `1984944–1985124` |

### 7.2 反证清单：客户端没有 SRS（负向检索）

在 `decomp/A/decompiled.js`（2,123,259 行）上做逐字检索，命中数如下：

| 检索词 | 命中 | 说明 |
|---|---|---|
| `easeFactor` | **0** | SM-2 的难度因子不存在 |
| `intervalDays` / `intervalHours` | **0** | 间隔天数/小时不存在 |
| `repetitions` | **0** | |
| `srsStage` / `boxLevel` / `nextReviewAt` | **0** | 无 SRS 阶段/盒子/下次到期字段 |
| `fsrs` / `SM-2` / `sm2` | **0** | 无 FSRS / SM-2 实现 |
| `spacedRepetition` | 6（**全是 i18n 键与文案**） | `697628`、`697758`（"間隔重複演算法"）、`700016`、`700146`（"Spaced Repetition"）、`702405`、`702535`（"间隔重复算法"） |
| `nextReview` | 4（**全是读服务端属性 + 判 null**） | `1983114`、`1983392`、`2106604`、`2106871` |
| `earlyReview` | 3（**全是 i18n 定义**） | `697101`、`699489`、`701878` |
| `expo-notifications` / `scheduleNotificationAsync` | **0** | 没有本地复习提醒 |
| `86400000` / `86400` | **6**，全部无关（毫秒/timeago 常量 `592946`/`667831`、PostHog `716208`/`734049`、**音频缓存 TTL 24h** `1468816`、倒计时 `1818401`） | 无「一天间隔」计算 |
| `srs`（整词） | **0** | 无 SRS 概念 |
| `date-fns` / `dayjs` / `differenceInDays` / `startOfDay` / `subDays` / `isToday` / `daysBetween` / `.diff(` | **0** | 客户端**连日期运算库都没有** → 不可能做间隔调度 |
| `resetAt` / `resetsAt` / `nextReset` / `resetTime` / `dailyReset` | **0** | 每日额度重置时刻是纯服务端概念（客户端既不算也不显示） |
| 与 `60` 的大小比较表达式 | **0** | 「熟练度 60 解锁义项」无客户端实现 |
| `dueCount` / `newCount` | 3 处，全部属于**字母/发音训练** `progressStats` | `2074155/2074170`、`2092234/2092239`、`2093782` |
| `hasDueReview` | 1（仅 drill 续片） | `2028017` |

**结论（确证）**：SRS / 艾宾浩斯调度算法**不在客户端**。客户端对「调度」的全部输入是一个数字（`count`）与几个布尔（`hasDueReview`、`canStudy`），输出是一次「按题型渲染 + 逐题 boolean 上报」。**要拿到算法参数（间隔阶梯、难度因子、熟练度增长曲线、60 阈值解锁规则），只能抓包或取得服务端代码。**

### 7.3 「艾宾浩斯」在包里到底是什么

`艾宾浩斯` 在 `decompiled.js` 4 次命中，**全在同一函数（约 `702378`）**，是营销/学习法说明文案，例如：

- "采用艾宾浩斯间隔重复算法"
- "基于艾宾浩斯遗忘曲线的间隔重复算法，4种题型（听音辨意、看词选义、拼写练习、语境理解）"

以及 i18n 键 `spacedRepetition` 的三个语言条目（见 §7.2）。**这些文字不参与任何计算**：它们出现在「关于/订阅/学习法介绍」一类的静态文案区（整个 i18n 资源区集中在 `696173–703755`）。

### 7.4 客户端到底实现了什么（全部「算法」清单）

1. **Learn 学习节奏状态机**（module 8857）：`LEARN_STUDY_BEFORE_TEST{2,3}` / `LEARN_TEST_BLOCK{1,2}` / `LEARN_MAX_WRONG 3`。
2. **drill 错题穿插队列**（module 7883）：`createDrillQueue / isDrillRetry / drillAnswerWrong / drillNextChunk`，`DRILL_MAX_RETRIES=3`。
3. **本地重练轮**：`retryRound` 上限 3，把 `wrongList` 重排成新一轮（不上报）。
4. **本地计分**：`{answered, correct}` + `xpEarned`（秒数）。
5. 其它都是纯展示：`masteryLevelOf` 分档上色、`isDueReview` 小红点、音频/跟读/洗脑。

---

## 8. 未解问题与后续抓包建议

### 8.1 未解清单（按优先级）

| ID | 未解问题 | 影响 | 建议手段 |
|---|---|---|---|
| U1 | **服务端 SRS 算法**：间隔阶梯、难度因子、`mastery` 增长、熟练度 60 解锁义项规则 | 核心（想要"复刻算法"必须） | 抓 `session/v3?mode=review` + 行为黑盒测量 |
| U2 | `POST /api/study/session` 的**响应体结构** | 中（客户端不读） | 抓包 |
| U3 | 原生 `sign()` 的**输出编码/算法**（hex/base64？HMAC-SHA256？） | 高（自建抓包代理签名需要；但已有密钥+canonical 串可先用试错法确定） | Mach-O 反汇编 `StudyThaiSignatureModule`；或用服务端 403 响应当 oracle |
| U4 | `questionMeta.learnKind` 值域（"认识/不认识"） | 低 | 抓包看字段值 |
| U5 | `learnOrder=sequential|shuffle` 的服务端语义；`daily`（无 mode）与 `review` 的差异 | 中 | 同参数对比抓包 |
| U6 | `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 的服务端触发条件 | 低 | 长时间挂机 / 调整客户端请求复现 |
| U7 | 「重练错题」服务端版是否依赖服务端保存的错题（客户端不传 id） | 中 | 连抓两次 session/v3 对比 `questions[]` |
| U8 | 本地重练轮（round≥1）不上报，服务端是否用 `appearanceCount` 计轮次 | 中 | 抓 `appearanceCount` 变化 |
| U9 | `_closure2_slot15({sessionId,wordId})`、`slot11`、`slot118`(Set)、`slot41/slot67`（连对奖励）语义 | 低 | 继续读 `decompiled.js` 对应 `_funN` |
| U10 | `suppressPaymentRequired` 相关付费墙 UI（`study_learn_pro`）实际文案/价格档 | 低 | 真机 + 非 Pro 账号 |
| U11 | better-auth 的 SecureStore token key 名；`/api/app/version` 参数名 | 低 | 真机 Keychain dump / 试参 |
| U12 | `Assets.car` 内图片清单（容器无 `assetutil`） | 无（不影响逻辑） | macOS `xcrun assetutil --info` |
| U13 | ~~learnFlow 是否真的无持久化~~ → **已由审计关闭（确证）**：会话区间 `AsyncStorage` 0 命中，会话/待重试队列/learnFlow 全在内存 | — | 无需再查 |
| U15 | 每日额度**重置时刻与时区**（客户端 0 命中 `resetAt/resetsAt/nextReset`） | 中（涉及"每天几点刷新"的产品行为） | 抓 `daily-usage` 响应看有无时间字段；跨零点黑盒观察 |
| U16 | 会话内挂起后，服务端是否立即把该词从**本轮已下发队列**剔除（客户端只做本地隐藏） | 低 | 抓同 session 后续响应对比 |
| U17 | `meta.learnEmptyReason` 的 `quota_reached` 与 403 `DAILY_NEW_WORD_LIMIT_REACHED` 的优先级 | 低 | 额度用尽时重进落地页抓包 |
| U14 | `/api/study/current-word-list-detail` 的 JS 调用点（字面量未命中） | 低 | 字符串拆分拼装排查 |

### 8.2 抓包建议（可执行）

**A. 最省事的方案：用已知密钥离线复现签名，直接 `curl`**

签名方案已完全还原（§6.5），密钥也在包里（`Info.plist → StudyThaiSignatureSecretIOSV1`）。因此不需要中间人证书，只要确定 `sign()` 的算法即可自造请求。建议确定算法的方式：

1. 在 Mach-O 里定位 `StudyThaiSignatureModule.sign`（B 路已确认该 Swift 符号返回 `(signature, keyIdentifier, nonce, timestamp)`），`otool -tV` / `strings` 找 `CryptoKit`/`HMAC`/`SHA256` 引用；
2. 或者用服务端当 oracle：构造同一 canonical 串，分别用 `HMAC-SHA256(secret, canonical)` 的 hex、base64、以及 `SHA256(secret + canonical)` 等候选，看哪个能过 `INVALID_SIGNATURE`；
3. `X-App-Key-Id: ios:v1`、`X-App-Signature-Version: v1` 必须齐；时间戳偏差 > 300 s 会被拒（403 `TIMESTAMP_EXPIRED`，可据此校 `clockOffset`）。

**B. 必抓的 4 个请求（按信息量排序）**

```bash
# 1) 复习队列（拿 SRS 队列与字段：nextReview? mastery? 是否回传间隔）
GET /api/study/session/v3?mode=review&reviewSize=10&reviewMode=normal&locale=zh
# 2) 学新词队列（拿 learnOrder、newWordsCount、senseKey、learnKind）
GET /api/study/session/v3?mode=learn&learnOrder=sequential&locale=zh
# 3) 到期数与配额（最便宜的算法侧信道）
GET /api/study/due-count        GET /api/study/daily-usage
# 4) 作答写回（看服务端返回体是否回传 nextReview/interval —— 这是判断算法是否外露的关键）
POST /api/study/session  {"sessionId":"…","globalWordId":…,"isCorrect":true,"timeSpent":2400,"isNewWord":false}
```

**C. 黑盒测算法（不需要服务端代码）**

1. **到期阶梯**：对同一个词连续多天「答对」，记录每次响应里 `due-count` 的变化与 `learned` 列表的 `nextReview` 字段（若存在），即可反推第 n 次成功后的间隔序列；答错（`isCorrect:false`）再看间隔如何回退。
2. **熟练度曲线**：`learned.stats{}` / `entries[].mastery` 随正确次数/题型的变化；观察 60 阈值处 `senses` 是否多出义项。
3. **配额边界**：单日连续学满（默认 `limit=30`）→ 触发 `403 DAILY_NEW_WORD_LIMIT_REACHED`，验证客户端"立刻结算"分支（`2026794`/`2026959`）。
4. **书写题开关**：同一账号切 `reviewWriting=0/未传`，对比 `questions[].type` 是否出现 `chineseToWrite`。

**D. 抓包环境提示**

- ATS `NSAllowsArbitraryLoads=false`、且有请求签名 → 中间人代理会因签名覆盖包含 `X-App-*` 头而可能被拒（签名只覆盖 method/path/query/body/timestamp/nonce/platform/version/build/keyId，**不含续签头**，故常规 MITM 改写 body 会破签）。建议优先走 A 方案（离线签名重放）而不是改包。
- 免签端点可直接读：`GET /api/health`、`GET /api/app/config`（已探测：线上 iOS `latestVersion 1.0.17` / `latestBuildNumber 277`，包内是 1.0.16/258）、`GET /api/auth/get-session`。

---

## 9. 产物索引（本地 + GitHub）

**GitHub 仓库**：`https://github.com/CaoXiaoMann/iOS-APP`（分支 `main`），本 App 专属目录 **`decompile/Study thail/`**（注意目录名含空格；URL 写作 `decompile/Study%20thail/`）。

| 类别 | 本地路径 | GitHub 路径（`decompile/Study thail/…`） |
|---|---|---|
| 本报告 | `decomp/R5_report/FINAL_REPORT.md` | `rounds/R5_report/FINAL_REPORT.md`（由 `sync_to_repo.sh` 自动带入 `rounds/<R*>`） |
| 共享摘要（本文 `R5_report.md`） | `decomp/shared/R5_report.md` | `reports/R5_report.md` |
| 前序共享摘要 | `decomp/shared/{A,B,C,R2_learn,R2_review,R2_contract,R3_map,R3_modules,R3_split,R4_logic}.md` | `reports/<同名>.md` |
| A 路报告与产物 | `decomp/A/REPORT.md`、`decompiled.js`(80 MB)、`disasm.hasm`(161 MB)、`strings.tsv`、`api_endpoints.txt`、`fnames.txt`、`locate_keywords.txt`、`keyword_map.json`、`*.py` | `reports/A_REPORT.md`、`artifacts/decompiled.js.gz`、`artifacts/disasm.hasm.gz`、`artifacts/strings.tsv.gz`、`artifacts/{api_endpoints.txt,fnames.txt,locate_keywords.txt,keyword_map.json}`、`artifacts/scripts/` |
| B 路报告与产物 | `decomp/B/REPORT.md`、`decomp/B/{plists,strings,ota}/`、`jsbundle_strings_hits.txt` | `reports/B_REPORT.md`、`native/{plists,strings,ota}/` |
| C 路交付包 | `decrypted/StudyThai.ai_1.0.16_decrypted/`、`decrypted/StudyThai.ai_1.0.16_decrypted.zip`、`decrypted/build_zip.sh` | `decrypted/` |
| R2 Learn | `decomp/R2_learn/{SPEC_LEARN.md,EVIDENCE.md,snippets/}` | `rounds/R2_learn/…`（+ `logic/SPEC_LEARN.md`、`logic/snippets/R2_learn/` 走 R4_package） |
| R2 Review | `decomp/R2_review/{SPEC_REVIEW.md,EVIDENCE.md,snippets/}` | `rounds/R2_review/…` |
| R2 Contract | `decomp/R2_contract/{SPEC_CONTRACT.md,EVIDENCE.md,probes/,tools/}` | `rounds/R2_contract/…` |
| R3 路由/模块/切片 | `decomp/R3_map/APP_MAP.md`、`decomp/R3_modules/MODULES.md`、`decomp/R3_split/{INDEX.tsv,STATS.json,README.md}`（`modules/` 144 MB **不入库**） | `rounds/R3_map/…`、`rounds/R3_modules/…`、`rounds/R3_split/{INDEX.tsv,STATS.json,README.md}` |
| R4 逻辑重写 | `decomp/R4_logic/{LEARN_REVIEW_LOGIC.md,PSEUDOCODE_LEARN.md,PSEUDOCODE_REVIEW.md,API_SEQUENCE.md}` | `rounds/R4_logic/…` |
| R4 打包脚本 | `decomp/R4_package/assemble.sh` | `rounds/R4_package/assemble.sh` |
| R4 审计 | `decomp/R4_audit/AUDIT.md`（174 行；`checks.tsv`/`results.tsv` 82 条机器批校：59 PASS / 23 FAIL，其中 21 条仅行号位移）+ `at.sh`/`near.sh` | `rounds/R4_audit/` |
| 交付包内装配视图 | `decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/{reports,logic,artifacts}`（由 `R4_package/assemble.sh` 生成） | `decrypted/…`（zip 内） |
| 同步脚本 | `sync_to_repo.sh` | 仓库外（工作区脚本） |

**一键同步**：`bash /var/minis/workspace/StudyThai/sync_to_repo.sh "commit message"` → 自动把 `decomp/shared/*.md`（含本文摘要）、`reports/`、`artifacts/`、`native/`、`rounds/R*`、`decrypted/` 复制到仓库目录并提交。

**如何回查任意结论**：`python3 decomp/R3_modules/ctx.py --at <行号> -n 20`（打印上下文 + 最近函数名），或 `python3 decomp/A/show_named.py <函数名>`，或 `rg -N '\t<函数名>\t' decomp/R3_split/INDEX.tsv` 拿行号与切片文件。

---

## 附录 A. 与 R4_audit 的对齐记录与本文自校验

1. **审计已产出并已对齐**：`decomp/R4_audit/AUDIT.md`（174 行）在本文定稿前落盘。该路用机器批校（`checks.tsv` 82 条「行号 + 期望子串」断言，awk 单遍扫全文件）给出 **59 PASS / 23 FAIL**，其中 21 条仅需 ±1–12 行位移即命中（语义成立、行号需微调），2 条属表述需修正。**本报告已按审计结论逐条修正**（下表）。
2. **审计推翻/修正的结论 → 本文已采纳**：

| # | 审计结论 | 本文处置 |
|---|---|---|
| A1 | `ios:v1` 字面量在 bundle **0 命中**，是 `platform + ':v1'` 运行时拼接（`799964–799967`） | §6.5 已改为「运行时拼接」并加 ⚠️ 提示；附录抽样行号去掉 799960 |
| A2 | `study-learn-blocked` 的 testID 在 `2031059`；`2023678` 只是纯谓词 `isLearnWordListBlocked` | §4.10 同时给出两者，表述已区分「谓词 / 阻断页」 |
| A3 | `learnEmptyReason` 客户端白名单是 **4 值**且含 **`quota_reached`**（`2091972` 白名单 + `2032006` 映射）；`question_type_unavailable` 是另一分支（`2029559`） | §4.10 已重写该行；另补复习空态白名单 5 值（`2091974`） |
| A4 | `handleLearnTestDone` 命名行 `2027752`；`2027643` 是无名内层生成器（真正 POST 在其中） | §4.8/§4.13 已并列标注 |
| A5 | 行号位移清单：`currentWordListId` 935219→**935224**；`dueCaption` 2023118→**2023125**；`advance` 2032426→**2032427**；remount key 2031427→**2031437**；`isDrill` 2024464→**2024481**；`course-v3` 1761526→**1761535**；POST body 2026403→**2026343**（本文用 `2026395–2026410`）；`partialize` 1461868→**1461853** | 全文已批量替换并对齐 |
| A6 | R2/R4 漏报：会话内也有「已掌握，不再复习」入口 | §4.12 已扩写为「语义 + 三条入口」 |
| A7 | R4 的 C1–C5 五条修正经审计独立复核**全部成立** | 本报告直接采用（due-count→`count`、`slot0===questionType`、四道闸门、本地重练轮、skip） |
| A8 | `86400/86400000` 实为 **6** 处（非 5 处），结论不变 | §7.2 表格已改 6 |
| A9 | 反证更强：`srs` 0 命中、**日期库（date-fns/dayjs/differenceInDays/subDays/…）全 0**、`resetAt` 族 0、代码中无 `>=60` 比较 | §7.2 已新增 4 行反证；§5.13 已补「60 无客户端实现」 |
| A10 | 会话/待重试队列/learnFlow **不落盘**（会话区间 AsyncStorage 0 命中）；两个会话列表是 `useState([])`**数组**（FIFO），Set 只用于已挂起 id | §6.6 已把「推测」升级为「确证」；§8.1 U13 关闭；§4.12 提及 `slot117` Set |
| A11 | 本地重练轮上限 `slot46=3` 与 `DRILL_MAX_RETRIES=3` 是**两个独立常量** | §5.9 已加 ⚠️ 说明 |
| A12 | `onRetryPending` = `_fun73403`（`2027017–2027090`）：**逐张重发同一条 POST**，不批量、不换接口 | §4.11 完成页 `pendingCount` 重试语义已间接覆盖；本文补记此结论于本表 |

3. **本文独立回读**：在审计落盘前，本文已对每条引用行号做过 `rg -n "Original name: X"` + `awk` 取原文的自校验（抽样见下），与审计结论方向一致；文首 §2.5 第 4 条「`// Original name:` ≠ 定义行」也来自这次自校验。
   抽样行号：`2032995/2032996/2032998`（三常量）、`2032580`、`2032662`、`2032748`、`2032830`、`2032876`、`2032426→2032427`、`2032377`、`2024182`、`2024137`、`2024148`、`2024161`、`2024174`、`2024233`、`2026188`、`2026288–2026296`、`2026395–2026410`、`2026416`、`2026680–2026705`、`2026704`、`2026721`、`2026794`、`2026816`、`2026838`、`2027659–2027684`、`2027752`、`2027771–2027860`、`2027879`、`2028237`、`2028017`、`2022908`、`2022924`、`2023026`、`2023082`、`2023253`、`2023283`、`2024114`、`2024910`、`2029390`、`2029447–2029559`、`2029674`、`2029686`、`2029709`、`2029742`、`2031165`、`2031168`、`2031218`、`2031298`、`2031328`、`2031375`、`2031446`、`2032241`、`1462414–1462554`、`1462431`、`1462440`、`1462489`、`1800865`、`1983114`、`1983392`、`1984883`、`949655`、`950060–950130`、`2050151`、`2049674`、`2077208`、`2077244`、`1406036`、`1407137`、`1407221`、`1506361`、`1761535`、`799267`、`799453`、`799472`、`799964–799967`，以及 §7.2 的全部负向检索（含本次审计新增的日期库/`srs`/`resetAt`/`60` 探针）。
4. **冲突处理原则**：若后续任何轮次与本报告不一致，**以最新审计（机器批校）+ `decompiled.js` 原文为准**；本报告所有结论均可按「附录 B 证据标记 + 行号」两步复核。

## 附录 B. 证据强度标记说明

| 标记 | 含义 |
|---|---|
| **[确证]** | 回读过 `decompiled.js` 原文，行号+代码片段可复核 |
| **[待验证]** | 需抓包或服务端证据（多在 §8.1 列出） |
| **[推测]** | 由命名/文案/调用形态推断，尚未有直接证据（如 `slot118` Set 的语义、learnFlow 无持久化） |
| 无反证标注 | 已有正向证据，但推论跨度较大时正文会写明推理链 |

---

*报告结束 · 第 5 轮 A5 路 · 生成时间 2026-12-17 · 证据基线 `decomp/A/decompiled.js`（hermes-dec 0.1.8，Hermes v96，2,123,259 行）*
