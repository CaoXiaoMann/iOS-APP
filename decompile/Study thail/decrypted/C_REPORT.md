# C 路报告 — 解密包组装与资源资产（StudyThai.ai 1.0.16）

> ⚠ 代次说明：本文件记录的是 C 路当时产物（zip 6,700,155 B / 283 条目 / sha256 775d6eb5…），已被后续重打包取代；终版交付包见 `decomp/R5_pkg/FINAL_DELIVERY.md`（zip 474 条目）。


流水线第 3 路（C）：**资源/数据资产全量盘点 + 「解密包」交付目录与打包流程搭建**。
A 路（Hermes v96 → JS）与 B 路（原生二进制/元数据）产物未重复生产，仅做交叉引用。

## 0. 结论摘要

1. **无离线词库、无加密数据、无 OTA 数据载荷。** App 是纯表现层，词库/词书/SRS/课程/音频/TTS 全部在线走 `https://studythai.ai/api/*`。
2. 主二进制 + 3 个内嵌 Framework 全部 `cryptid = 0`（**未加密**）；`main.jsbundle` 为明文 Hermes 字节码 v96。
3. 全包 249 文件 / 70,987,522 字节（67.7 MiB）。最大两项：`StudyThai` 18.9 MiB、`main.jsbundle` 21.1 MiB（合计 57.7%）。
4. 唯一的"数据文件"是 Expo 的 3 个元数据文件：`EXConstants.bundle/app.config`（JSON 配置）、`EXUpdates.bundle/app.manifest`（82 条资源清单 JSON）、`EXUpdates.bundle/fingerprint`。**没有** `.db/.sqlite/.csv/.tsv/.pack` 之类。
5. 交付包已生成：`decrypted/StudyThai.ai_1.0.16_decrypted/`（11.0 MiB / 282 文件）+ **zip 6,700,155 字节（6.39 MiB，283 条目）**，`unzip -t` / `zipfile.testzip()` 均通过，MANIFEST.sha256 自校验通过。

---

## 1. 资产全量盘点

方法：`find` 枚举 + `file -b` 类型判定 + 逐文件 sha256 + 按路径规则分类；输出
`decrypted/.../metadata/inventory.csv`（249 行全字段）与 `inventory.md`（可读版），
副本在 `decomp/C/meta/`。

### 1.1 按类别（字节占比）

| 类别 | 文件数 | 字节 | 占比 | 代表 |
|---|---:|---:|---:|---|
| native_binary | 16 | 36.7 MB | 54.2% | `StudyThai`(18.9 MiB) / React(11.8) / hermesvm(4.7) / ReactNativeDependencies(1.2) + 12 个 framework/boost-folly-glog bundle plist |
| hermes_bytecode | 1 | 21.1 MB | 31.1% | `main.jsbundle` |
| font | 36 | 6.0 MB | 8.5% | 35 个 `assets/assets/fonts/*` + `GoogleSignIn.bundle/Roboto-Bold.ttf` |
| asset_catalog | 2 | 1.8 MB | 2.5% | `Assets.car`(1.59 MiB)、`RevenueCat_RevenueCatUI.bundle/Assets.car`(267 KiB) |
| image | 47 | 1.7 MB | 2.4% | app 图 3 / tab 图标 15 / node_modules 依赖图 23 / Google logo 3 / RevenueCat 背景 1 / AppIcon 2 |
| localization | 84 | 105 KB | 0.2% | GoogleSignIn 40 语言 + RevenueCatUI 43 语言 `.strings` |
| expo_metadata | 3 | 29 KB | 0.04% | `app.config` 3,674 B、`app.manifest` 26,162 B、`fingerprint` 40 B |
| plist | 28 | 26 KB | — | 全部 Apple 二进制 plist（另 6 个 plist 在 Frameworks 内，共 34 个，已全部转 XML） |
| privacy_manifest | 22 | 17 KB | — | `PrivacyInfo.xcprivacy` |
| audio | 4 | 25 KB | — | `silence-600/800/1500/3000.mp3` **静音占位** |
| metal_shader | 2 | 7 KB | — | RNSVGFilters（Arithmetic / CompositeXor） |
| ui_nib | 2 | 3 KB | — | `SplashScreen.storyboardc` 的 2 个 nib + Info.plist |
| signature | 1 | 107 KB | — | `_CodeSignature/CodeResources` |
| other | 1 | 8 B | — | `PkgInfo` |

### 1.2 `assets/` 目录明细（80 文件，7.9 MiB）

```
assets/
├── audio/       4   silence-{600,800,1500,3000}.mp3      (静音占位，非课程音频)
├── fonts/       33  Kanit(4) Mitr(4) Niramit(4) NotoSansThai(3) NotoSansThaiLooped(4)
│                    Pridi(4) Prompt(4) Sarabun(4) GentiumPlus(2)
│   └── subset/  2   InterTight_400Regular / _500Medium-subset.ttf
├── images/      3   paywall-illustration.webp, splash-background.png, splash-mark.png
├── tab-icons/   15  course / dictionary / explore / home / profile ×(@1x,@2x,@3x)
└── __node_modules/.pnpm/…   23   @react-navigation/drawer(3) elements(12-1) expo-router(7)
```
（`assets/__node_modules` 路径含 pnpm 哈希长目录名，逐文件清单见 inventory。）

### 1.3 bundle / storyboardc / 其它

- **SplashScreen.storyboardc**：`EXPO-VIEWCONTROLLER-1-view-EXPO-ContainerView.nib`、`SplashScreenViewController.nib`、`Info.plist`（共 3 文件 / 3.4 KB）。
- **EXUpdates.bundle**：`Info.plist`、`app.manifest`（26 KB，EAS 资源清单）、`fingerprint`（`f2a5722aa10c515568abdda08a48bbc9b5862091`）。
- **EXConstants.bundle**：`Info.plist`、`app.config`（3.7 KB Expo 配置 JSON）。
- **GoogleSignIn.bundle**（304 KB，40 lproj）、**RevenueCat_RevenueCatUI.bundle**（560 KB，43 lproj + Assets.car + background.jpg）。
- 19 个 `*_privacy.bundle` / `*_Privacy.bundle` / `*_resources.bundle`：只有 `Info.plist`（+ `PrivacyInfo.xcprivacy`），无数据。
- `RNSVGFilters.bundle`：2 个 metallib。`RNCAsyncStorage_resources.bundle`、`ReachabilitySwift.bundle`、`SDWebImage.bundle`、`PurchasesHybridCommon.bundle`、`RevenueCat.bundle`：仅 plist。
- **Assets.car**：1,666,120 B，BOMStore 归档（magic `BOMStore`），名字表 LZFSE 压缩；明文里只能搜到 `AppIcon`、`SplashScreen`，其余不可读 → 未拆解（原因见 §4）。

## 2. 数据文件 / 词库专项（核心问答）

在 `ipa/Payload/StudyThai.app` 全域做扩展名枚举（json/js/db/sqlite/csv/tsv/pack/bin/dat/zip/gz/yaml/txt/xml/plist）：

```
命中 34 个 plist（28 二进制 + Info.plist/Expo.plist/harmesvm Info.plist XML 等）
命中 2 个 JSON：EXConstants.bundle/app.config、EXUpdates.bundle/app.manifest
命中 0 个 .js / .db / .sqlite / .csv / .tsv / .pack / .map
```

→ **包内不存在词库/词典/词表数据文件，也不存在任何加密或压缩的数据载荷。**

`main.jsbundle`（22,088,219 B）轻量探查（未重跑 A 路反编译）：

| 探针 | 结果 |
|---|---|
| 头 8 字节 | `c6 1f bc 03 c1 03 19 1f` = Hermes magic + version **96 (0x60)** |
| `sqlite` / `INSERT INTO` / `CREATE TABLE` / `openDatabase` / `wordlist` 表结构 | 0 命中（`SQLite` 4 次命中均为 `RNC_AsyncSQLiteDBStorage` 模块名，是 AsyncStorage 内部实现名） |
| `lexicon` / `anki` / `cefr` | 0 / 10 / 1（均为文案与字段名） |
| 泰文文本 | UTF‑8 视图 0 命中；**UTF‑16LE** 对齐后 279 段合法泰文串，全部是 i18n 词条（如 `คุณสามารถยกเลิกได้ตลอดเวลาก่อนวันดังกล่าว`、`สวัสดี ภาษาไทย เสียง`、`ขอบคุณ / thank you`），**非词典条目** |
| 长 base64 样串 ≥500 字符 | 51 段 / 55 KB（内联图标/SVG/常量，无 gzip 词库块） |
| 交叉验证（A 路 `decompiled.js`） | 泰文字符 12,625 个、≥3 字串 1,513 段，最长串均为 RevenueCat 订阅/税务译文；`SQLite` 4 命中同上 |

**数据来自服务端**：`https://studythai.ai`（`extra.baseUrl/apiUrl/webUrl`），98 条 `/api/` 端点（`metadata/api-endpoints.txt`），
其中词库相关：`/api/dictionary/{lookup-v2,batch,save,suggest,usage,word-lists,analysis-stream,reverse-lookup,translate-text-xs,translate-explain}`、
`/api/word-lists/{search,public}`、`/api/study/{word-lists,current-word-list-detail,session/v3,learned,due-count,daily-usage,suspended-words}`、
`/api/cap/{snap,entries,enrich,usage,collect}`、`/api/course/v3/{progress,talk-time,units}`、`/api/ai/conversation/chat`、
`/api/tts/invalidation`、`/api/thai/transcribe`、`/api/iap/apple/*`、`/api/subscriptions*`、`/api/referral/*`、`/api/revenuecat/webhook`、`/api/stripe/*`、`/api/wechat/webhook`、`/api/alipay/webhook`。
（端点由 Hermes 字符串表恢复，字符串表不留分隔符，个别条目尾部黏连相邻字面量；权威清理版见 A/B 路输出。）

**Expo 更新面**（`app.manifest`）：`id d29d398c-5389-4130-9867-67c4908f3a27`，commitTime 2026-11-15T16:38:54Z，
82 条 asset 元数据（png 42 / ttf 35 / mp3 4 / webp 1，每条含 `packagerHash`、`nsBundleDir`），**无 `launchAsset`**
→ JS 走内嵌 bundle，不存在"下载新 JS/数据到本地"的二次逆向面。`Expo.plist`：`EXUpdatesURL=https://studythai.ai/api/updates/manifest`、
`EXUpdatesCheckOnLaunch=ALWAYS`、`EXUpdatesRuntimeVersion=file:fingerprint`。

**加密状态实测**（自解析 Mach‑O load commands，`LC_ENCRYPTION_INFO_64`）：

| 二进制 | cryptoff | cryptsize | cryptid | 结论 |
|---|---:|---:|---:|---|
| `StudyThai` | 16384 | 15859712 | **0** | 未加密 |
| `React.framework/React` | 16384 | 4636672 | **0** | 未加密 |
| `hermesvm.framework/hermesvm` | 16384 | 2064384 | **0** | 未加密 |
| `ReactNativeDependencies.framework/ReactNativeDependencies` | 32768 | 524288 | **0** | 未加密 |

## 3. plist → 可读 XML

用 `python3 plistlib` 转换：**34/34 个 plist 全部成功**（无失败项），输出到
`metadata/plists/<原路径扁平化>.xml`（如 `EXConstants.bundle__Info.plist.xml`），
并在 `metadata/Info.plist.xml`、`metadata/Expo.plist.xml` 放了两份顶层常用件；
`metadata/plist-index.json` 保存 原路径 ↔ 输出文件 ↔ 顶层键数 的映射。
副本：`decomp/C/meta/plists/`。
（B 路也转了 plist 并另存 JSON，二者互补：本路为"每个 plist 一份 XML + 索引"。）

`Info.plist` 关键项：Bundle `ai.studythai.mobile` / 1.0.16 (258) / minOS 15.1 / SDK 27.2 / iPhone+iPad /
`RCTNewArchEnabled=true` / `UIApplicationSceneManifest` 走 `StudyThai.SceneDelegate` / `UIBackgroundModes=[audio]` /
相机·麦克风·相册（中文+英文）用途说明 / ATS 配置 / `NSUserActivityTypes=ai.studythai.mobile.expo.index_route`。
⚠️ 含硬编码自定义键 **`StudyThaiSignatureSecretIOSV1`**（64 hex，`452e039d…4e1b`），与 config plugin `withRequestSigningSecrets` 对应 —— 请求签名密钥随包下发，可离线复现签名，属设计弱点（交 B 路归档，本包不复制其值到文档）。

`Expo.plist`：`EXUpdatesEnabled=true`、`EXUpdatesCheckOnLaunch=ALWAYS`、`EXUpdatesLaunchWaitMs=0`、
`EXUpdatesRuntimeVersion=file:fingerprint`、`EXUpdatesRequestHeaders={expo-channel-name: production}`、`EXUpdatesURL=https://studythai.ai/api/updates/manifest`。

## 4. 无法拆解项 / 限制

- **Assets.car**（1,666,120 B，BOMStore）：容器无 Apple `assetutil`，aarch64-musl 无可用的开源 CAR 解析器；名字表 LZFSE 压缩（明文仅 `AppIcon`、`SplashScreen`）。已原样保留；macOS 侧 `xcrun assetutil --info` 可解。RevenueCatUI 的 `Assets.car` 同理。
- nib 2 个为编译态，仅启动图引用，无逻辑。
- `.strings` 保留 UTF‑16 原样，未转码。
- 容器内 `apk add zip` 因数据库锁失败 → `build_zip.sh` 走 **Python zipfile 回退**（已验证可用，deflate level 6）；若环境有 `zip` 自动优先用 `zip`。
- 环境提示：BusyBox ash 下花括号展开不生效，本路早期一次 `mkdir -p "$B"/{a,b,c}` 生成了字面量目录。已清理 C 路范围内的 `decomp/C/{meta,tools}` 与包内 `{metadata`；**仍残留** `/var/minis/workspace/StudyThai/{decomp`（空目录树，非本路写权限范围，建议父 agent 清理）。

## 5. 交付目录与打包流程

### 5.1 目录

```
/var/minis/workspace/StudyThai/decrypted/
├── build_zip.sh                                  (2,859 B, 可执行)
├── StudyThai.ai_1.0.16_decrypted.zip             (6,700,155 B / 6.39 MiB, 283 条目)
└── StudyThai.ai_1.0.16_decrypted/                (11.0 MiB, 282 文件)
    ├── README.md                                 包结构说明 / App 信息 / 限制 / 复现
    ├── MANIFEST.sha256                           282 行 sha256（打包时自动重算）
    ├── metadata/                                 45 个文件（11 + 34 个 plist XML，356 KB）
    │   ├── Info.plist.xml, Expo.plist.xml
    │   ├── plists/ (34 个 XML) + plist-index.json
    │   ├── app.config.json, app.manifest.json, expo-update-fingerprint.txt
    │   ├── inventory.csv (55.9 KB, 249 行) / inventory.md (28.8 KB)
    │   ├── resources.sha256.json                 resources/ 232 文件的 sha256
    │   ├── api-endpoints.txt                     (98 条)
    │   └── data-asset-analysis.md                ★ 词库/加密数据 专项论证
    ├── resources/                                232 文件 / 9.91 MiB（目录结构与 App 完全一致）
    ├── decompiled/                               【占位】README.md + sync_decompiled.sh
    └── native/                                   binary-profile.md + strings-summary.txt
```

`resources/` 与 App 逐文件校验：`assets/` 目录结构 diff 为空、md5 全一致；
其余直接 `shutil.copytree/copy2`（含权限位）。**排除**：`StudyThai`(18.9 MiB)、`main.jsbundle`(21.1 MiB)、`Frameworks/`(17.9 MiB) —— 二进制载荷，原件仍在 `ipa/`，反编译产物在 `decomp/A|B/`。

### 5.2 构建脚本（可复现，均在 `decomp/C/tools/`）

| 脚本 | 作用 |
|---|---|
| `copy_resources.py` | 拷 `resources/`（保留结构）→ 写 `metadata/resources.sha256.json` |
| `make_metadata.py` | 34 个 plist→XML、app.config/app.manifest 格式化、生成 `inventory.csv/md`、`plist-index.json` |
| `make_native_profile.py` | 解析 4 个 Mach‑O 的 load commands → `native/binary-profile.md`；`strings` 过滤 → `native/strings-summary.txt`（816/64,529 条） |
| `decrypted/build_zip.sh` | 重算 MANIFEST → zip（zip 优先 / python 回退）→ 打印大小条目数 |
| `decrypted/.../decompiled/sync_decompiled.sh` | 后期同步 A/B 产物（`INCLUDE_HASM=1` 追加 169 MB hasm） |

### 5.3 打包验证

```
MANIFEST.sha256 : 282 行，无格式错误；抽查 5 条与 zip 内实际 sha256 全部 OK
zip 完整性      : zipfile.testzip() = None；283 条目与磁盘逐文件 sha256 比对 0 mismatch
unzip -l        : 顶层为 StudyThai.ai_1.0.16_decrypted/…（保留完整包名前缀）
体积            : 6,700,155 B（6.39 MiB）—— 文字/plist/端点压缩率高；字体与 ttf/png 占主要不可压部分
```

## 6. 给父 agent 的后续动作建议

1. A/B 路定稿后执行 `sh decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/sync_decompiled.sh`，再 `sh decrypted/build_zip.sh` → 终版 zip 约 60–70 MiB（含 83 MB `decompiled.js` + B 的 strings/plists）。
2. 若要给用户一份可直接阅读的中文分析，`README.md` + `metadata/data-asset-analysis.md` 已可独立成立（已含词库结论、加密结论、端点表、敏感常量提示）。
3. 若需要 Assets.car 内的图片清单，只能在 macOS 上跑 `xcrun assetutil --info resources/Assets.car`；本环境不可行。
4. 建议父 agent 顺手 `rm -rf /var/minis/workspace/StudyThai/'{decomp'`（空目录残留）。
