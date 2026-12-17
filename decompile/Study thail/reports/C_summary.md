# C 路共享摘要（解密包组装与资源资产）

> ⚠ 代次说明：本文件记录的是 C 路当时产物（zip 6,700,155 B / 283 条目 / sha256 775d6eb5…），已被后续重打包取代；终版交付包见 `decomp/R5_pkg/FINAL_DELIVERY.md`（zip 474 条目）。


- App: StudyThai.ai 1.0.16 / `ai.studythai.mobile` / build 258 / iOS 15.1+ / RN 0.83 + Expo SDK 55 + Hermes v96
- 报告: `/var/minis/workspace/StudyThai/decomp/C/REPORT.md`
- 交付包: `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted/`（282 文件 + MANIFEST，11.0 MiB）
- zip: `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip` — **6,700,155 B（6.39 MiB），283 条目，完整性已验证**
- 打包脚本: `/var/minis/workspace/StudyThai/decrypted/build_zip.sh`（MANIFEST 重算 → zip，`zip` 缺失时自动走 Python zipfile）

## 一、有没有词库/数据文件/加密数据？

| 问题 | 答案 |
|---|---|
| 离线词库 / 词典 / 词表 | **无**。249 文件中 0 个 `.db/.sqlite/.csv/.tsv/.pack/.bin`，0 个数据型 `.json`（仅 Expo `app.config`、`app.manifest`） |
| 加密数据 / 加密载荷 | **无**。`StudyThai`、React、hermesvm、ReactNativeDependencies 的 `LC_ENCRYPTION_INFO_64.cryptid` 全为 **0**；`main.jsbundle` 是明文 Hermes v96（magic `c61fbc03 c103191f`） |
| 内嵌词库线索（jsbundle） | 无。`sqlite/INSERT INTO/CREATE TABLE/openDatabase/lexicon` 0 命中；泰文是 **UTF-16LE i18n 文案**（279 段，如订阅条款、`สวัสดี/ขอบคุณ`），非词典条目；A 路 `decompiled.js` 交叉验证一致（泰文字符 12,625 个，最长串全是 RevenueCat 译文） |
| OTA 数据载荷 | 无。`app.manifest` 只有 82 条资源元数据（png 42 / ttf 35 / mp3 4 / webp 1），**无 launchAsset** → JS 走内嵌 |
| 数据从哪来 | 全在线：`https://studythai.ai` + 98 条 `/api/`（词典 `/api/dictionary/{lookup-v2,batch,save,usage,word-lists,…}`、词书 `/api/word-lists/*`、学习 `/api/study/{word-lists,session/v3,learned,due-count,suspended-words,daily-usage}`、`/api/cap/*`、`/api/course/v3/*`、`/api/ai/conversation/chat`、`/api/tts/invalidation`、`/api/thai/transcribe`、IAP/RevenueCat/Stripe/微信/支付宝 webhook）。本地仅 AsyncStorage + SecureStore 缓存 |

## 二、资产要点（249 文件 / 70,987,522 B / 67.7 MiB）

- 二进制 36.7 MB（54%）：`StudyThai` 18.9 MiB、React 11.8、hermesvm 4.7、RNDeps 1.2 + 12 个 framework plist
- `main.jsbundle` 21.1 MB（31%）—— A 路已产出 `decompiled.js` 83 MB / `disasm.hasm` 169 MB
- 字体 36 个（6.0 MB）：Kanit/Mitr/Niramit/NotoSansThai(Looped)/Pridi/Prompt/Sarabun/GentiumPlus + InterTight subset + Google Roboto
- 图片 47 个（1.7 MB）：app 图 3、tab 图标 15（5×3 倍图）、node_modules 依赖图 23（react-navigation drawer/elements、expo-router）、Google logo 3、RevenueCat 背景 1、AppIcon 2
- `Assets.car` 1.59 MiB（BOMStore，名字表 LZFSE 压缩，容器内无 `assetutil` → **未拆解**，原样保留）
- `RevenueCat_RevenueCatUI.bundle/Assets.car` 267 KiB + 43 语言 `Localizable.strings`；`GoogleSignIn.bundle` 40 语言 strings
- 音视频类：只有 4 个**静音占位** mp3（`silence-600/800/1500/3000.mp3`，25 KB 合计）；课程/听力/发音音频全部在线
- `SplashScreen.storyboardc`：2 nib（3 KB，仅启动图）+ Info.plist
- 22 个 `PrivacyInfo.xcprivacy`（Authorization/Expo 各模块/Google/RevenueCat）；`_CodeSignature/CodeResources` 保留

## 三、plist / 元数据（已可读化）

- **34/34 个 plist → XML**（`plistlib`），`metadata/plists/<路径扁平化>.xml` + `metadata/plist-index.json` 索引；顶层另有 `metadata/Info.plist.xml`、`Expo.plist.xml`；副本在 `decomp/C/meta/`
- `metadata/app.config.json`、`app.manifest.json` 格式化；`expo-update-fingerprint.txt` = `f2a5722aa10c515568abdda08a48bbc9b5862091`
- `EXUpdatesURL=https://studythai.ai/api/updates/manifest`、`EXUpdatesCheckOnLaunch=ALWAYS`、`EXUpdatesRuntimeVersion=file:fingerprint`
- `app.config.extra`: baseUrl/apiUrl/webUrl 均 `https://studythai.ai`、EAS projectId `3b535e14-50d1-4a4d-a631-50349a8452f4`、releaseChannel `production`、appRegion `global`；config plugins 含 `withRequestSigningSecrets`/`withStoreKitConfig`/`withIosSigningConfig`
- ⚠️ 敏感常量：`Info.plist` 有硬编码键 **`StudyThaiSignatureSecretIOSV1`**（64 hex，`452e039d…4e1b`），请求签名密钥随包下发 → 可离线伪造请求签名（交 B 路归档）
- `inventory.csv`（249 行：path/category/bytes/ext/file_type/sha256/note）、`inventory.md`、`resources.sha256.json`（232 文件）

## 四、交付结构

```
decrypted/
├── build_zip.sh
├── StudyThai.ai_1.0.16_decrypted.zip          6.39 MiB / 283 entries
└── StudyThai.ai_1.0.16_decrypted/             11.0 MiB
    ├── README.md           包结构/App 信息/限制/复现方式
    ├── MANIFEST.sha256     282 行（打包自动重算）
    ├── metadata/           45 文件（11 + 34 plist XML）
    ├── resources/          232 文件 / 9.91 MiB，与 App 目录结构逐文件一致（assets 结构 diff 为空 + md5 全一致）
    ├── decompiled/         【占位】README.md + sync_decompiled.sh
    └── native/             binary-profile.md（4 个 Mach-O：UUID/cryptid/段/链接库）、strings-summary.txt（816 条过滤项）
```

`resources/` **刻意排除** `StudyThai`(18.9 MiB)、`main.jsbundle`(21.1 MiB)、`Frameworks/`(17.9 MiB)：二进制载荷，原件在 `ipa/`，反编译产物在 `decomp/A|B/`。

## 五、后续（给父 agent）

1. A/B 定稿后：`sh decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/sync_decompiled.sh` → `sh decrypted/build_zip.sh`（终版约 60–70 MiB）。
2. 生成脚本可复现：`decomp/C/tools/{copy_resources.py,make_metadata.py,make_native_profile.py}`。
3. 建议顺手清理残留空目录 `/var/minis/workspace/StudyThai/{decomp`（BusyBox 花括号未展开所致，非本路写入范围）。
4. `Assets.car` 图片清单需 macOS `xcrun assetutil --info`，本环境不可行。
