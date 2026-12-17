# StudyThai 反编译轮次记录

> 目标：20 轮内拿到「背单词 + 复习」完整证据链，每轮同步产物到本仓库；20 轮后派发新会话继续。

## Round 01 — 2026-12-17 12:25 (+08:00)

**三路子代理并行启动（30min + 延长 30min）**
- A 路（Hermes 反编译）：hermes-dec 0.1.8 反汇编 `main.jsbundle`（HBC v96）→ `disasm.hasm` 161MB；反编译 → `decompiled.js` 96MB（SSA 伪 JS，953,855 行）；提取函数名表 `fnames.txt`、API 端点 115 条、关键词定位表。
- B 路（原生/元数据）：**已完成**。产物 `native/`；核心发现见 `reports/B_summary.md`。
- C 路（资源/解密包）：基本完成，`decrypted/`；无离线词库、无加密数据；zip 6.4MB。
- 环境：JDK21 安装完成；原 IPA 未修改（sha256 `66bebaa18f2ceeb90f25666614e3b2c6…`）。

**本轮同步内容**
- reports/: B_REPORT.md, B_summary.md, C_REPORT.md, C_summary.md
- artifacts/: disasm.hasm.gz, decompiled.js.gz, fnames.txt, api_endpoints.txt, keyword_map.json, locate_keywords.txt, strings.tsv.gz, scripts/
- native/: B 路全部产物
- decrypted/: zip + meta + build_zip.sh

**证据链进度**
- [x] 包未加密 / Hermes v96 确认
- [x] 反汇编全文落盘
- [x] 反编译伪 JS 落盘
- [x] 原生模块 / API / 存储 盘点
- [ ] 背单词流程 JS 逻辑定位（进行中 A 路）
- [ ] 复习调度 JS 逻辑定位（进行中 A 路）
- [ ] 完整逻辑文档 + 终版解密包打包
