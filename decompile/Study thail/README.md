# Study thail decompile

StudyThai.ai iOS App（1.0.16 / build 258 / `ai.studythai.mobile`）反编译材料仓库目录。

## 结论速览

- **加密状态**：未加密。主二进制 `StudyThai`（Mach-O arm64）与 React/hermesvm framework 的 `LC_ENCRYPTION_INFO_64.cryptid = 0`；`main.jsbundle` 为明文 Hermes 字节码 v96，已成功反汇编 + 反编译出伪 JS。
- **技术栈**：React Native 0.83.10 + Expo SDK 55 + Hermes v96 + Expo Router（`expo-router@55.0.17`），业务逻辑全在 JS bundle；原生只负责音频（NativeAudio）/录音（NativeRecorder）/拍照识词（CapML）/请求签名（StudyThaiSignature）。
- **词库/数据**：包内**没有**离线词库、SQLite、Realm 或加密数据；词书、学习会话、复习调度全部走在线 API `https://studythai.ai`。本地只有 AsyncStorage + SecureStore 缓存。
- **背单词/复习**：核心接口 `/api/study/session/v3`、`/api/study/due-count`、`/api/study/learned`、`/api/study/daily-usage`、`/api/study/suspended-words`；客户端只保存派生字段 `dueCount / newCount / learnedCount / progressMap / masteryLevel / isMastered / nextReview`，**间隔重复算法参数在服务端**（客户端未见 SM-2/FSRS/easeFactor）。
- **关键配置泄露**：`Info.plist` 中硬编码请求签名密钥 `StudyThaiSignatureSecretIOSV1`（由 `withRequestSigningSecrets` 注入）。

## 目录结构

```
reports/                     三路分析报告与共享摘要
  A_REPORT.md                A 路：Hermes 反编译报告
  B_REPORT.md                B 路：原生/元数据/API/存储
  C_REPORT.md                C 路：资源资产与解密包
  A_summary.md B_summary.md C_summary.md
artifacts/                   A 路产出
  disasm.hasm.gz             Hermes 反汇编全文（解压 ~161MB）
  decompiled.js.gz           hermes-dec 反编译伪 JS（解压 ~96MB）
  fnames.txt                 函数名表
  api_endpoints.txt          从 JS 提取的 API 端点
  keyword_map.json           关键词定位映射
  locate_keywords.txt        关键词+函数定位
  strings.tsv.gz             Hermes 字符串表导出
  scripts/                   可复现脚本
native/                      B 路产出
  plists/                    34 个 plist 转 XML + 原 JSON
  strings/                   主二进制 strings、ObjC 类、Swift 反射串、i18n key
  ota/                       OTA manifest 实测抓取记录
  jsbundle_strings_hits.txt  jsbundle 关键词偏移
decrypted/                   C 路交付包
  StudyThai.ai_1.0.16_decrypted.zip   解密包（资源+元数据+可读 plist，~6.4MB）
  meta/                      可读 plist / inventory / api-endpoints
```

## 复现/校验

- 所有产物 sha256 见同目录 `SHA256SUMS.txt`。
- 压缩包解压：`gunzip -k disasm.hasm.gz`（约 161MB）/ `gunzip -k decompiled.js.gz`（约 96MB）。
- 轮次记录见 `ROUNDS.md`。
