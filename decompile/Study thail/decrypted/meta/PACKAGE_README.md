# StudyThai.ai 1.0.16 — 解密分析交付包 (decrypted package)

> iOS App 逆向交付包 · 由 Minis 反编译流水线 **C 路（解密包组装与资源资产）** 组装
> 生成时间：2026-12-17 · 只读原始 IPA，未修改任何原始文件

---

## 1. App 基本信息

| 项 | 值 |
|---|---|
| 显示名 / 名称 | StudyThai / StudyThai.ai（泰语学习 App：课程、词典、发音、SRS 复习、AI 对话） |
| Bundle ID | `ai.studythai.mobile` |
| 版本 | **1.0.16** (CFBundleShortVersionString) / Build **258** (CFBundleVersion) |
| 最低系统 | iOS 15.1（`MinimumOSVersion`），SDK 编译 `iphoneos27.2`（DTXcode 27B52） |
| 设备族 | iPhone + iPad（`UIDeviceFamily 1,2`，`UISupportedInterfaceOrientations~ipad` 四向） |
| Apple Team ID | `C3NL524YS6` |
| 技术栈 | React Native 0.83.x（New Arch 开）+ Expo SDK 55 + expo-router + Hermes v96；Frameworks: React / ReactNativeDependencies(boost,folly,glog) / hermesvm |
| 状态管理依赖 | react-native-reanimated、react-native-worklets、react-native-svg、expo-audio、expo-image、expo-secure-store、@react-native-async-storage/async-storage、RevenueCat(purchases) 、posthog、GoogleSignIn、@react-navigation |
| 服务端 | `https://studythai.ai`（baseUrl/apiUrl/webUrl 同域）；EAS projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`；release channel `production`；region `global` |
| 加密状态 | **主二进制与全部 Framework 未加密**（`cryptid=0`，仅 App Store FairPlay 占位）；`main.jsbundle` 为明文 Hermes 字节码 v96 → 可直接反编译 |
| 原始 IPA | `shared-3CBE74CB_StudyThai.ai_1.0.16.ipa`（27,678,533 字节 / 26.4 MiB，只读保留） |
| 解包后 App | `Payload/StudyThai.app`，70,987,522 字节（67.7 MiB），249 个文件 |

## 2. 包内目录结构

```
StudyThai.ai_1.0.16_decrypted/
├── README.md                     ← 本文件
├── MANIFEST.sha256               ← 包内所有文件的 sha256 清单（build_zip.sh 生成）
├── metadata/                     ← 可读元数据与清单
│   ├── Info.plist.xml            ← Info.plist（plistlib 转 XML，可读）
│   ├── Expo.plist.xml            ← Expo.plist（EXUpdates 配置）
│   ├── plists/                   ← 全部 34 个 plist 的 XML 版本（路径→文件名扁平化）
│   ├── plist-index.json          ← 原路径 ↔ XML 输出映射表
│   ├── app.config.json           ← EXConstants.bundle/app.config（Expo 构建期配置，格式化）
│   ├── app.manifest.json         ← EXUpdates.bundle/app.manifest（EAS 更新清单，格式化）
│   ├── expo-update-fingerprint.txt
│   ├── inventory.csv             ← 全量文件清单（249 行：路径/类别/大小/类型/sha256）
│   ├── inventory.md              ← 同一份清单的可读版（按类别汇总 + 表格）
│   ├── resources.sha256.json     ← resources/ 下 232 个文件的 sha256 + 字节数
│   ├── api-endpoints.txt         ← 从 main.jsbundle 恢复的 98 条 /api/ 端点
│   └── data-asset-analysis.md    ← ★ 数据资产/词库/加密数据 专项结论
├── resources/                    ← 从 App 原位拷出的非二进制资源（目录结构完全一致）
│   ├── assets/                   ← 80 文件：audio(4 静音 mp3) / fonts(35 ttf) / images(3) / tab-icons(15) / __node_modules(23)
│   ├── Assets.car                ← 主资源目录（BOMStore，1.59 MiB，未拆解，见 §5）
│   ├── SplashScreen.storyboardc/ ← 启动屏（2 nib + Info.plist）
│   ├── EXConstants.bundle/       ← app.config + Info.plist
│   ├── EXUpdates.bundle/         ← app.manifest + fingerprint + Info.plist
│   ├── GoogleSignIn.bundle/      ← Google 登录 SDK 资源（40 语言 strings、logo、Roboto）
│   ├── RevenueCat_RevenueCatUI.bundle/ ← 订阅 UI 资源（43 语言 Localizable.strings、Assets.car、background.jpg）
│   ├── *(_privacy|_Privacy|_resources).bundle/ ← Expo/React/Google/RevenueCat 隐私清单与 Info.plist（19 个）
│   ├── RNSVGFilters.bundle/      ← 2 个 Metallib
│   ├── RNCAsyncStorage_resources.bundle/, ReachabilitySwift.bundle/, SDWebImage.bundle/,
│   │   PurchasesHybridCommon.bundle/, RevenueCat.bundle/ ← 仅 Info.plist / PrivacyInfo.xcprivacy
│   ├── AppIcon60x60@2x.png, AppIcon76x76@2x~ipad.png
│   ├── Info.plist, Expo.plist, PrivacyInfo.xcprivacy, PkgInfo（原始二进制/文本，保真）
│   └── _CodeSignature/CodeResources ← 代码签名封条（含各文件 hash，可用于校验）
├── decompiled/                   ← 【占位】A 路 JS 反编译 + B 路原生报告同步位（见其 README.md）
├── native/                       ← Mach-O 轻量画像（非反汇编）
│   ├── binary-profile.md         ← 4 个二进制：sha256/UUID/cryptid/平台/段/79+ 个链接库
│   └── strings-summary.txt       ← strings 过滤摘要（816 条 URL/端点/密钥类字符串）
└── tools? (否)                   ← 生成脚本在仓库外：decomp/C/tools/（见 §6）
```

**刻意排除在 `resources/` 之外的三项**（二进制载荷，体积 56.7 MiB，避免重复打包；原文件仍在
`ipa/Payload/StudyThai.app/`，反编译产物在 `decomp/A|B/`）：

| 排除项 | 大小 | 原因 / 去处 |
|---|---|---|
| `StudyThai`（主 Mach-O） | 18.9 MiB | 反汇编/字符串归 B 路（`decomp/B/strings`），画像在 `native/` |
| `main.jsbundle`（Hermes v96） | 21.1 MiB | 反编译归 A 路（`decomp/A/decompiled.js` 83 MB、`disasm.hasm` 169 MB） |
| `Frameworks/`（React, ReactNativeDependencies, hermesvm） | 17.9 MiB | 三方框架，仅画像 `native/binary-profile.md` |

## 3. 加密状态（关键结论）

| 二进制 | LC_ENCRYPTION_INFO_64 cryptid | 结论 |
|---|---|---|
| `StudyThai` | 0 (cryptoff 16384, cryptsize 15859712) | 未加密 |
| `Frameworks/React.framework/React` | 0 | 未加密 |
| `Frameworks/hermesvm.framework/hermesvm` | 0 | 未加密 |
| `Frameworks/ReactNativeDependencies.framework/ReactNativeDependencies` | 0 | 未加密 |
| `main.jsbundle` | — | 明文 Hermes 字节码 v96，`hbc-disassembler` 已成功反编译（A 路） |

无需再解密；`_CodeSignature` 未校验（侧载/重打包需重签，不在本包范围）。

## 4. 有没有词库 / 离线数据？（一句话版）

**没有。** 全包没有任何 sqlite/db/csv/词表 json；泰文只出现在 i18n 文案（UTF-16LE 存储）里，
词典查询、词书、SRS 队列、课程单元、音频、TTS 全部在线走 `https://studythai.ai/api/*`
（98 条端点见 `metadata/api-endpoints.txt`）。App 本地只有 AsyncStorage/Expo SecureStore 缓存
（键名归 A 路 `keyword_map.json`）。4 个 mp3 是静音占位文件（`silence-600/800/1500/3000.mp3`）。
完整论证与关键词命中数据见 **`metadata/data-asset-analysis.md`**。

## 5. 已知限制

1. `Assets.car` 未逐张拆解：容器内无 Apple `assetutil`，aarch64 musl 也没有可用 CAR 解析器；
   文件为 BOMStore 格式，名字表 LZFSE 压缩。已原样保留，macOS 上可用 `xcrun assetutil --info` 处理。
2. `SplashScreen.storyboardc` 的 nib 为编译态（3 KB），仅启动图引用。
3. `.strings` 文件保留 UTF-16 原样，未转码（`GoogleSignIn.bundle`、`RevenueCat_RevenueCatUI.bundle`）。
4. 端点列表来自 Hermes 字符串表，个别条目尾部黏连了相邻字面量（Hermes 字符串表不留分隔符），
   权威清理版以 A/B 路输出为准。
5. `Info.plist` 内嵌 `StudyThaiSignatureSecretIOSV1`（64 hex，`withRequestSigningSecrets` 插件注入）
   —— 请求签名密钥硬编码在包内，属设计弱点，已记录（不复制其值到本 README）。

## 6. 复现 / 重新打包

生成脚本（不在包内，位于 `decomp/C/tools/`）：

```sh
python3 decomp/C/tools/copy_resources.py       # 拷 resources/ + resources.sha256.json
python3 decomp/C/tools/make_metadata.py        # plist→XML、JSON 格式化、inventory.csv/md
python3 decomp/C/tools/make_native_profile.py  # native/binary-profile.md + strings 摘要
sh      decrypted/build_zip.sh                 # 重打 zip（自动生成 MANIFEST.sha256）
```

`build_zip.sh` 每次执行会：重算 `MANIFEST.sha256` → 用 `zip`（缺失时用 Python zipfile）打包
`StudyThai.ai_1.0.16_decrypted/` → 输出 `StudyThai.ai_1.0.16_decrypted.zip` 并打印大小。
`decompiled/` 内容为后期同步项，可先运行 `decompiled/sync_decompiled.sh` 再打 zip。

## 7. 路线分工与索引

| 路 | 负责 | 位置 |
|---|---|---|
| A | `main.jsbundle`(Hermes v96) 反编译 ↔ JS | `decomp/A/`（`decompiled.js` 83 MB、`disasm.hasm` 169 MB、`strings.tsv`、`keyword_map.json`） |
| B | 原生二进制 strings / plist / OTA 元数据 | `decomp/B/`（`strings/`、`plists/`、`ota/`） |
| C | 资源资产盘点 + 解密包组装（本包） | `decomp/C/`（`REPORT.md`、`meta/`、`tools/`） |

共享摘要：`decomp/shared/C_summary.md`。
