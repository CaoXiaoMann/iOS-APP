# StudyThai.ai 1.0.16 — 终版解密分析交付包（decrypted package，**v5 / 第 5 轮 C5 路 · 封版**）

> iOS App 逆向交付包 · A/B/C 初轮 + R2 规格 + R3 地图/模块/切片 + R4 逻辑/审计 + R5 终版报告
> 生成时间：2026-12-17 · **原始 IPA 只读、未改动一字节**
> 本版（v5）相对 v4 的变化：`reports/` 新增 **`FINAL_REPORT.md`**（R5 A5 终版技术报告，921 行）；
> `logic/AUDIT.md` 由「待补占位」变 **实体**（R4 独立审计 20.7 KB）；新增 R5_sig 原生签名复核报告；新增 `artifacts/audit/`（审计复核记录）、
> `slices/DUPES.tsv`（重名函数消歧）、4 份新共享摘要（R4 审计/打包、R5 报告/打包）；脚本 28 → 38 个；新增**校验章节 §6** 与包根 `verify.sh`；
> `MANIFEST.sha256` 与 zip 全部重算。

---

## 1. App 基本信息

| 项 | 值 |
|---|---|
| 显示名 / 名称 | StudyThai / StudyThai.ai（泰语学习 App：课程、词典、发音、SRS 复习、AI 对话） |
| Bundle ID | `ai.studythai.mobile` |
| 版本 | **1.0.16**（CFBundleShortVersionString） / Build **258**（CFBundleVersion） |
| 最低系统 / SDK | iOS 15.1；编译 SDK `iphoneos27.2`（DTXcode 27B52） |
| 设备族 | iPhone + iPad（`UIDeviceFamily 1,2`） |
| Apple Team ID | `C3NL524YS6` |
| 技术栈 | React Native 0.83.x（New Arch）+ Expo SDK 55 + expo-router + **Hermes v96**；Frameworks: React / ReactNativeDependencies(boost,folly,glog) / hermesvm |
| 服务端 | `https://studythai.ai`（baseUrl/apiUrl/webUrl 同域）；EAS projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`；release channel `production` |
| 原始 IPA | `shared-3CBE74CB_StudyThai.ai_1.0.16.ipa`，27,678,533 字节（26.4 MiB），sha256 `66bebaa1…24a192`，**只读保留** |
| 解包后 App | `Payload/StudyThai.app`，70,987,522 字节（67.7 MiB）/ 249 个文件 |

---

## 2. 暗号 / 解密结论（一条一句，全部有行号或二进制证据）

1. **没有任何加密需要破**：主二进制 `StudyThai` 与 React / hermesvm / ReactNativeDependencies 三个 Framework 的
   `LC_ENCRYPTION_INFO_64.cryptid` **全为 0**（仅 App Store FairPlay 占位）；`main.jsbundle`（22,088,219 B）是
   **明文 Hermes v96**（magic `c61fbc03 c103191f`），`hermes-dec 0.1.8` 直接出 JS，0 报错。→ 这是「反编译 + 读逻辑」题，不是「解密」题。
2. **JS 侧没有自定义加密层**：无 AES/RSA/CryptoJS 业务内容，无 payload 解密壳；唯一密码学用途是**请求签名**（见 3）。
3. **自家请求签名 `v1`（密钥硬编码，设计弱点）**：`requireNativeModule('StudyThaiSignature').sign()`；
   canonical string = 11 段 `\n` 连接 `v1 ⏎ METHOD ⏎ pathname ⏎ canonicalQuery ⏎ timestampMs ⏎ nonce ⏎ sha256(body) ⏎ platform ⏎ appVersion ⏎ build ⏎ keyId`
   （`decompiled.js` 799267–799313）；密钥来自 `Info.plist` 的 **`StudyThaiSignatureSecretIOSV1`**（64 hex，构建期注入）
   → **可离线复算签名**。时间窗 300000 ms、nonce TTL 600 s、24 条免签路由（细节 `decompiled/logic/SPEC_CONTRACT.md`；本 README 不复制密钥值）。
4. **无离线词库 / 无数据文件**：全包 0 个 `.db/.sqlite/.csv/.pack`；泰文只出现在 **UTF-16LE 的 i18n 文案**（279 段）里；
   词典、词书、SRS、课程、音频、TTS、CapSnap 全部在线 `https://studythai.ai/api/*`（98 条清理版端点）。
5. **OTA 无载荷**：`EXUpdates.bundle/app.manifest` 只有 82 条资源元数据（png 42 / ttf 35 / mp3 4 / webp 1），**无 `launchAsset`**。
6. **4 个 mp3 是静音占位**（`silence-600/800/1500/3000.mp3`）；`_CodeSignature` 未校验，侧载需重签（不在本包范围）。

**一句话**：App 未加密、无壳、无离线数据；真正的「密」只有自家请求签名，而密钥就在包里，可复算。

---

## 3. 交付物目录（完整树）

```
StudyThai.ai_1.0.16_decrypted/                      474 文件 / 26.1 MiB（含 MANIFEST）
├── README.md                            本文件（结论 + 目录 + 未解 + 校验）
├── verify.sh                            一键自校验（MANIFEST sha256 + 文件数 + 体积）
├── MANIFEST.sha256                      包内全部文件 sha256（相对路径、LC_ALL=C 排序、排除自身）— 473 行
│
├── metadata/            (45 文件 / 0.2 MiB) 可读元数据
│   ├── Info.plist.xml  Expo.plist.xml  plist-index.json  app.config.json  app.manifest.json
│   ├── expo-update-fingerprint.txt  api-endpoints.txt
│   ├── data-asset-analysis.md  inventory.csv  inventory.md  resources.sha256.json
│   └── plists/          (34 个文件 / 17 组 xml+json 成对：各 bundle 的 Info.plist / PrivacyInfo.xcprivacy)
│
├── resources/          (232 文件 / 9.9 MiB) 从 App 原位拷出的非二进制资源（结构与 App 内一致）
│   ├── GoogleSignIn.bundle/(38 lproj)  RevenueCat_RevenueCatUI.bundle/(46 lproj)
│   ├── RevenueCat.bundle/  SDWebImage.bundle/  SplashScreen.storyboardc/  _CodeSignature/
│   ├── assets/          JS 侧图片/字体/音频（assets/assets 与 assets/__node_modules）
│   └── *Privacy.bundle / EXUpdates.bundle / EXConstants.bundle / RNCAsyncStorage_resources.bundle …
│
├── native/              (2 文件 / 47 KiB) 原生侧轻量画像
│   ├── binary-profile.md      主二进制 + 3 Framework 的 Mach-O 头部/段/加密/架构画像
│   └── strings-summary.txt    原生字符串摘要（与 JS 侧交叉验证）
│
└── decompiled/          (192 文件 / 15.8 MiB) ★ 反编译成果交付目录（详见其 README.md）
    ├── README.md               怎么读 hermes-dec 产物 / 行号三姿势 / 关键文件速查 / 大文件怎么拿 / 7 条坑
    ├── sync_decompiled.sh      补齐脚本（等价于 decomp/R5_pkg/assemble_v3.sh；INCLUDE_BIG=1 才拷 84MB/169MB）
    │
    ├── reports/         (26 文件 / 520 KiB)
    │   ├── FINAL_REPORT.md              ★ R5 A5 终版技术报告（9 章 + 2 附录，921 行）
    │   ├── A_REPORT.md B_REPORT.md C_REPORT.md        A/B/C 三路完整报告
    │   ├── R3_APP_MAP.md                80 路由 / 8,999 Metro 模块 全 App 地图
    │   ├── R3_MODULES.md                词典/词书/课程/听力/训练/CapSnap/AI 对话/个人中心 9 模块
    │   ├── EVIDENCE_R2_learn.md  EVIDENCE_R2_review.md  EVIDENCE_R2_contract.md
    │   ├── EVIDENCE_R3_map.md    EVIDENCE_R3_modules.md
    │   ├── R5_SIG_SIGNATURE_NATIVE.md   ★ R5_sig 原生侧签名复核（202 行，arm64 反汇编 + 符号绑定）
    │   └── shared_A_summary.md  shared_B_summary.md  shared_C_summary.md
    │       shared_R2_learn.md  shared_R2_review.md  shared_R2_contract.md
    │       shared_R3_map.md  shared_R3_modules.md  shared_R3_split.md
    │       shared_R4_logic.md  shared_R4_audit.md  shared_R4_package.md
    │       shared_R5_report.md  shared_R5_pkg.md
    │
    ├── logic/           (8 文件 + snippets 72 / 554 KiB)
    │   ├── LEARN_REVIEW_LOGIC.md        背单词 + 复习 全景（状态机图 / 边界表 / 判分 / 配额）
    │   ├── PSEUDOCODE_LEARN.md  PSEUDOCODE_REVIEW.md    逐步伪代码（带行号）
    │   ├── API_SEQUENCE.md              12 个请求的时序与字段
    │   ├── SPEC_LEARN.md  SPEC_REVIEW.md  SPEC_CONTRACT.md    R2 规格（含签名/存储/契约）
    │   ├── AUDIT.md                     ★ R4 独立审计（逐条回读 decompiled.js，20.7 KB）
    │   └── snippets/{R2_learn(18), R2_review(11), R3_modules(43: 42 片段 + _INDEX.tsv)}
    │
    ├── artifacts/       (76 文件 / 3.0 MiB) 小体积索引/清单/脚本/探测
    │   ├── fnames.txt  api_endpoints.txt  api_endpoints_trackC.txt
    │   ├── strings.tsv.gz              97,844 条 Hermes 字符串（2.5 MiB gz / 解压 7.2 MiB）
    │   ├── keyword_map.json  locate_keywords.txt  keyword_analysis.log
    │   ├── decompile.log  disasm.log
    │   ├── route_table.txt  nav_groups.txt  R3_split_STATS.json  README.md
    │   ├── probes/      (22) 线上只读 GET 原始响应（含状态码与头）
    │   ├── audit/       (3)  checks.tsv（核对清单） results.tsv（R4 回读结果） probe_results.json（R5_sig 探测汇总）
    │   └── scripts/     (38) 复现脚本：A_ B_ C_ R2learn_ R2review_ R2contract_
    │                          R3map_ R3modules_ R3split_ R4audit_ R4pkg_ R5pkg_ R5sig_
    │
    └── slices/          (8 文件 / 11.7 MiB) 全 App 函数索引
        ├── INDEX.tsv                 75,675 行全函数表（idx name kind start end lines depth parent fun_id …）
        ├── FUN_ID.tsv                19,448 个 _funN ↔ 反编译函数
        ├── disasm_funs.tsv           75,676 函数 ↔ disasm.hasm 行号/字节/参数数
        ├── DUPES.tsv                 重名函数消歧表（538 KiB）
        ├── modules_INDEX.tsv         129 个切片文件索引（modules/*.txt 144 MB 不入包）
        ├── modules_registry.json     8,999 个 Metro 模块 id → 注册行
        ├── README.md                 R3 C3 原文（切片方法/分类/口径）
        └── NOTE.md                   本包对 slices 的裁剪说明 + 查法 + 重生命令
```

**刻意排除在 `resources/` 之外的二进制载荷**（56.7 MiB，避免重复，原文件仍在 IPA 内）：
`StudyThai` 主 Mach-O（18.9 MiB → `native/binary-profile.md`）· `main.jsbundle`（21.1 MiB → `decompiled.js`）·
`Frameworks/`（17.9 MiB → 仅画像）。

**不入 zip 的大文件**（合计 ~400 MB，跑得起来随时可重生）：

| 文件 | 大小 | 获取方式 |
|---|---|---|
| `decompiled.js` | 83.9 MB / 2,123,259 行 | 仓库 `CaoXiaoMann/iOS-APP` → `decompile/Study thail/artifacts/decompiled.js.gz`；本地 `decomp/A/decompiled.js`；或 `hbc-decompiler` 重生（5m25s） |
| `disasm.hasm` | 168.9 MB / 2,595,303 行 | 同上 `…/disasm.hasm.gz`；本地 `decomp/A/disasm.hasm`；或 `hbc-disassembler`（2m21s） |
| `R3_split/modules/*.txt` | 144.3 MB / 129 文件 | 本地 `decomp/R3_split/modules/`；`python3 artifacts/scripts/R3split_split_decompiled.py --slices`（~3.5 min） |
| `R3_split/_funcs.json` `_strings.json` | 8.1 / 2.8 MB | 仓库 `rounds/R3_split/`；本地 `decomp/R3_split/` |
| `R2_review/fname_lines.json` | 2.0 MB | 仓库 `rounds/R2_review/`；本地 `decomp/R2_review/` |

---

## 4. 核心结论速览（15 行内）

1. **职责切分**：服务端给题 + 判到期（`GET /api/study/session/v3` 的 `questions[]/questionMeta/wordEntries`）；客户端只做**组内节奏 + 本地判分 + 逐题上报 + 展示**。
2. **客户端没有 SRS**：全 JS 无 interval / ease / FSRS / SM-2；`nextReview` 只有 4 处读服务端属性并判 null；本地通知 0 命中。
3. **Learn 状态机是纯函数 Metro module 8857**：学 2–3 卡 → 抽 1–2 题测验 → 错则 `relearn`，错满 3 次 `removed`；「认识」= `studied` + `removed`（不进测验）。
4. **Learn 唯一写操作**：`POST /api/study/session`，**只在测验答对时发**；body `{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`（**无 isNewWord**）；`isCorrect = (wrongCount[itemId]??0)===0`（一次没错过）。
5. **Review 上报四道闸门**（`2026288–2026296`）：当前题存在 && `retryRound===0` && `!isDrillRetry` && `questionMeta[qId]` 存在 → 任一不满足则**不 POST 也不埋点**（R4 修正 R2）。
6. **到期数**：`GET /api/study/due-count` → 读 **`count`**（不是 `dueCount`）；带 `wordListId` 时改用 `fetchWordListDetail().dueReviewCount`。
7. **「提前复习」不存在**：`study:earlyReview.*` 三语文案在 i18n 里定义但**代码 0 引用**；Review 空态只有「去学新词 / 换词书」。
8. **本地重练轮是纯客户端的**：`handleRoundEnd` 弹「有 N 道题答错，是否重新练习？」→ 复用 `wrongQs`、`retryRound+1`（上限 3），**不重发 GET、不上报**（R4 新发现）。
9. **drill（刷题，Pro 专属）**：纯函数 `createDrillQueue / isDrillRetry / drillAnswerWrong / drillNextChunk`，`DRILL_MAX_RETRIES=3`，新题在前错题穿插在后；`continueDrill` 续片条件 `meta.hasDueReview && questions.length>0`；非 Pro 走 `switchDrillToNormal`。
10. **配额 / 结算**：`daily-usage` 缺省 `limit/remaining=30`；耗尽 = `403 DAILY_NEW_WORD_LIMIT_REACHED` → toast + 立刻结算；`LEARN_SESSION_EXPIRED` → 回 `/study`；`xpEarned` 是**客户端本地秒数**。
11. **掌握度只做展示**：阈值 20 / 50 / 80 / 100，`isMastered = suspendedAt!=null || mastery>=80`，无本地计算、无提醒。
12. **持久化只有 3 层**：AsyncStorage（14 个 zustand persist key）+ Expo SecureStore（token）+ FileSystem（课程进度 `courseV3`），**无 SQL、无离线词库**。
13. **签名只影响「发得出去吗」**：输家是时间窗/nonce/`keyId`，与业务逻辑无关；密钥在 `Info.plist`，可离线复算。
14. **付费门禁在客户端是软限制**：`suppressPaymentRequired = mode==='learn' || (mode==='review' && !!questionType)`；硬限制仍由服务端 403 决定。
15. **结论可靠性**：R4 审计逐条回读 `decompiled.js` 复核（`logic/AUDIT.md` + `artifacts/audit/results.tsv`），R5 终版报告附录 A 再做 7 处「声明行 vs 函数体行」精化——**以 `reports/FINAL_REPORT.md` 与 `logic/AUDIT.md` 为准**。

> 明细（状态机图、每步行号、12 个请求时序、客户端/服务端边界表、反证清单）见
> `decompiled/reports/FINAL_REPORT.md` + `decompiled/logic/LEARN_REVIEW_LOGIC.md` + `PSEUDOCODE_*.md` + `API_SEQUENCE.md`。

---

## 5. 未解问题（诚实清单）

**A. 需要抓包 / 服务端证据（分析无法定论）**
1. 服务端 SRS 算法本身（间隔、ease、nextReview 计算规则）— 客户端零实现，只能黑盒测。
2. `POST /api/study/session` 的**响应体结构**（客户端不读）→ 未知；其是否回传 `nextReview/interval` 是判断「算法是否外露」的关键。
3. `questionMeta.learnKind` 值域；`learnOrder` 在无 `mode`（`daily`）下的服务端差异。
4. `LEARN_SESSION_EXPIRED` / `SENSE_CARD_UNAVAILABLE` 的确切触发条件。
5. `retryNonce`（`router.replace` 带 `Date.now()`）服务端如何决定重练哪些题 **[待验证]**。
6. 本地重练轮（`retryRound>=1`）不上报是否为服务端有意设计（服务端是否另有 `appearanceCount` 计轮次）。
7. 6 个 PostHog 事件在服务端侧的用途（埋点与会话一一对应，但不含任何 SRS 参数）。
8. MITM 抓包会因签名失败而被拒 → 需先复算签名（方案见 `reports/FINAL_REPORT.md` §8.2）。

**B. 反编译产物层面**
9. `decompiled.js`（83.9 MB）与 `disasm.hasm`（168.9 MB）不入 zip（体积策略），包内给索引与结论。
10. Hermes 字符串表无分隔符 → `api_endpoints.txt` 个别条目尾部黏连相邻字面量（以清理版 98 条为准）。
11. `fnames.txt` 丢 313 个含空格/异形的原名（权威表在 `slices/INDEX.tsv`，14,042 名）。
12. 行号基准固定为 2,123,259 行的 `decompiled.js`（hermes-dec 0.1.8）；换工具版本会漂。

**C. 资源 / 元数据层面**
13. `Assets.car` 未逐张拆解（iSH 无 `assetutil`，aarch64-musl 无 CAR 解析器）；已原样保留，macOS 上 `xcrun assetutil --info` 可解。
14. `SplashScreen.storyboardc` 的 nib 为编译态（3 KB）；`.strings` 保留 UTF-16 原样未转码（GoogleSignIn / RevenueCat）。
15. 侧载 / 重打包需重签，不在本包范围。

**D. 并行轮的收尾状态**
16. **R5_sig 路（原生侧签名复核）报告已到、共享摘要 `shared/R5_sig.md` 尚未产出 → 只差一份摘要**：
    `decomp/R5_sig/SIGNATURE_NATIVE.md`（202 行 / 14 KB）已随包收入 `decompiled/reports/R5_SIG_SIGNATURE_NATIVE.md`，
    连同 4 个工具（`macho_symtab.py` `xref.py` `armdis.py` `binds.py`）、`sign_probe.py`、`probes/` 6 个线上探测响应、
    `probe_results.json` 一起入包（`artifacts/scripts/R5sig_*.py`、`artifacts/probes/r5_probe_*.txt`、`artifacts/audit/probe_results.json`）。
    该路后续若再补文档，重跑 `sh decomp/R5_pkg/assemble_v3.sh && sh decrypted/build_zip.sh` 即自动收入（幂等）。
17. `R5_pkg/FINAL_DELIVERY.md`（交付清单 + sha256）在**包外** `decomp/R5_pkg/`；zip 自身的 sha256 **不写进本 README**
    （否则改了 README 又得改 sha256，循环）——请对照 `FINAL_DELIVERY.md` 或自己算。

---

## 6. 校验方式（三种姿势，任选）

**(a) 最快：包内脚本**

```sh
sh verify.sh            # 校验 MANIFEST 全部条目 + 列出文件数 / 总体积 / 目录分布
```

**(b) 手工：直接对 MANIFEST 校验**

```sh
cd StudyThai.ai_1.0.16_decrypted
sha256sum -c MANIFEST.sha256 | tail -5          # 期望：全部 OK，0 FAILED
wc -l MANIFEST.sha256                            # 期望：473
find . -type f ! -name MANIFEST.sha256 | wc -l   # 期望：473（与 MANIFEST 行数一致）
```

**(c) 对 zip 本体校验（推荐，含解压抽检）**

```sh
sha256sum StudyThai.ai_1.0.16_decrypted.zip                 # 与 FINAL_DELIVERY.md 对照
python3 - <<'PY'
import zipfile, hashlib
z = zipfile.ZipFile("StudyThai.ai_1.0.16_decrypted.zip")
print("testzip:", z.testzip())                              # 期望 None
print("entries:", len(z.namelist()))
PY
unzip -q StudyThai.ai_1.0.16_decrypted.zip -d /tmp/v && cd /tmp/v/StudyThai.ai_1.0.16_decrypted && \
  sha256sum -c MANIFEST.sha256 | rg -c ': OK$'              # 期望 473
```

**MANIFEST 口径**：相对路径（不含包名前缀）、`LC_ALL=C sort` 升序、**排除 `MANIFEST.sha256` 自身**、
`sha256sum` 标准两空格分隔格式（`<64hex>  <relpath>`），每行以 `\n` 结尾。**换行符/文件名大小写敏感**。

**改包之后**：`sh decrypted/build_zip.sh` 会先重算 MANIFEST 再打 zip（容器无 `zip` 时自动回退 Python `zipfile`，
DEFLATE level 6，`external_attr=0644`）；改完请再跑一次 §6(a)/(c)。

---

## 7. 复现 / 重新打包

```sh
# 1) 资源与元数据（C 路脚本，位于 decomp/C/tools/，不在包内）
python3 decomp/C/tools/copy_resources.py       # resources/ + resources.sha256.json
python3 decomp/C/tools/make_metadata.py        # plist→XML、JSON 格式化、inventory.csv/md
python3 decomp/C/tools/make_native_profile.py  # native/binary-profile.md + strings 摘要

# 2) 反编译交付目录（R5 C5 终版装配，幂等；脚本会复制一份到包内 artifacts/scripts/）
sh decomp/R5_pkg/assemble_v3.sh                # reports/ logic/ artifacts/ slices/
sh decompiled/sync_decompiled.sh               # 兼容入口；INCLUDE_BIG=1 才拷 84MB/169MB

# 3) 打包 + 校验（自动重算 MANIFEST → zip）
LEVEL=6 sh decrypted/build_zip.sh
python3 decomp/R5_pkg/verify_zip.py            # testzip + 解压后 MANIFEST 全量校验
```

`build_zip.sh` 行为：清空并重算 `MANIFEST.sha256`（除自身外全部文件，按相对路径排序）→ 打包整个
`StudyThai.ai_1.0.16_decrypted/` → 打印 zip 字节数 / 条目数 / 目录占用。

---

## 8. 路线分工与索引（含轮次）

| 轮 | 路 | 负责 | 产物 |
|---|---|---|---|
| 1 | A | `main.jsbundle`(Hermes v96) 反编译 ↔ JS | `decomp/A/`（decompiled.js 83.9MB、disasm.hasm 168.9MB、strings.tsv 7.6MB、fnames.txt、keyword_map.json） |
| 1 | B | 原生二进制 strings / plist / OTA 元数据 | `decomp/B/` |
| 1 | C | 资源盘点 + 解密包骨架 | `decomp/C/` |
| 2 | A2/B2/C2 | Learn 规格 · Review 规格 · 契约与签名 | `decomp/R2_learn/` `R2_review/` `R2_contract/` → `decompiled/logic/SPEC_*.md` |
| 3 | A3/B3/C3 | 路由地图 · 9 模块还原 · 全函数切片索引 | `decomp/R3_map/` `R3_split/` `R3_modules/` → `decompiled/reports/` + `slices/` |
| 4 | A4 | Learn/Review 逻辑可读化重写（含 5 条修正 R2） | `decomp/R4_logic/` → `decompiled/logic/` |
| 4 | B4 | 独立审计复核（逐条回读原文） | `decomp/R4_audit/AUDIT.md` → `decompiled/logic/AUDIT.md` + `artifacts/audit/` |
| 4 | C4 | 终版打包 v4 | `decomp/R4_package/PACKAGING.md` |
| 5 | A5 | 面向用户的终版技术报告（整合全部轮次） | `decomp/R5_report/FINAL_REPORT.md` → `decompiled/reports/FINAL_REPORT.md` |
| 5 | B5 | 原生侧签名复核（符号学 + arm64 反汇编） | `decomp/R5_sig/SIGNATURE_NATIVE.md` → `decompiled/reports/R5_SIG_SIGNATURE_NATIVE.md`（共享摘要待补） |
| 5 | **C5（本轮）** | 终版解密包 v3（v5 包）+ 全量校验 | `decomp/R5_pkg/`（`FINAL_DELIVERY.md`、`assemble_v3.sh`、`verify_zip.py`）、本包 + zip |

共享摘要一览（均在 `decompiled/reports/`）：`shared_A_summary.md` `shared_B_summary.md` `shared_C_summary.md`
`shared_R2_{learn,review,contract}.md` `shared_R3_{map,modules,split}.md` `shared_R4_{logic,audit,package}.md`
`shared_R5_report.md` `shared_R5_pkg.md`。

仓库：`CaoXiaoMann/iOS-APP`（分支 `main`，目录 `decompile/Study thail/`）；同步脚本在工作区外
`/var/minis/workspace/StudyThai/sync_to_repo.sh`。

---

*封版 · 第 5 轮 C5 路 · 2026-12-17 · 原始 IPA 与 `metadata/` `resources/` `native/` 均未改动*
