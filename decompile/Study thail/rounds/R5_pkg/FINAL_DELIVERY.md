# 终版解密包 v3 — 交付清单（FINAL DELIVERY）

> 第 5 轮 · **C5 路：终版解密包 v3 + 全量校验** · 生成时间 2026-12-17 15:51 LCL
> 本文件在**包外**（`decomp/R5_pkg/`），因此可以安全记录 zip 自身的 sha256（写进包内会自指）。

---

## 1. 交付物一览

| 交付物 | 路径 | 说明 |
|---|---|---|
| 交付包目录 | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted/` | 476 个文件 / 27,359,002 B (26.09 MiB) |
| **交付 zip** | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip` | 476 条目 / 12,766,721 B (12.18 MiB) / sha256 `ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80` |
| 校验脚本 | `decomp/R5_pkg/verify_zip.py` | zip 本体校验（testzip + 解压后 MANIFEST 全量） |
| 装配脚本 | `decomp/R5_pkg/assemble_v3.sh` | 幂等重建 `decompiled/` |
| 打包脚本 | `decrypted/build_zip.sh` | 重算 MANIFEST + 打 zip |
| 本文件 | `decomp/R5_pkg/FINAL_DELIVERY.md` | 交付清单 + 文件树 + sha256 + 校验命令 + 使用说明 |
| 本轮脚本 | `decomp/R5_pkg/{assemble_v3.sh,verify_zip.py,gen_delivery.py,fix_readme_counts.py}` | 装配 / zip 校验 / 本文件生成 / README 计数回填（全幂等） |
| 共享摘要 | `decomp/shared/R5_pkg.md` | 本轮摘要（同步到仓库） |

---

## 2. 结果速览（实测）

| 项 | 值 |
|---|---|
| zip 路径 | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip` |
| zip 大小 | **12,766,721 B (12.18 MiB)** |
| zip sha256 | **`ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80`** |
| zip 条目数 | **476**（475 个数据文件 + `MANIFEST.sha256`）|
| 压缩后总字节 | 12,643,159 B (12.06 MiB) |
| 解压后总字节 | 27,359,002 B (26.09 MiB)（压缩比 46.2%）|
| `zipfile.testzip()` | **None ✅** |
| 重复条目 | 0 |
| `MANIFEST.sha256` 行数 | **475** |
| 包内文件数（含 MANIFEST） | **476** |
| 解压后 MANIFEST 全量校验 | **0 mismatch**（逐条 sha256 比对，见 §5） |

> 版本关系：**v5 包 = 第 5 轮 C5 路的终版包（v3 装配）**。文件数/大小相对 v4 包（446 文件 / 12,487,741 B）增加，增量全部来自新增报告与脚本（`FINAL_REPORT.md`、`AUDIT.md` 实体化、`artifacts/audit/`、`slices/DUPES.tsv`、R5_sig 脚本/探测、`verify.sh`）。

---

## 3. 文件树（含文件数与字节）

```
StudyThai.ai_1.0.16_decrypted/                    476 文件  27,359,002 B (26.09 MiB)
├── README.md                           21,607 B (0.02 MiB)   总入口：结论 / 完整目录树 / 15 行速览 / 未解 / 校验
├── verify.sh                           2,422 B (0.00 MiB)   包内一键自校验
├── MANIFEST.sha256                     61,212 B (0.06 MiB)   475 行
├── metadata/                            45 文件  238,300 B (0.23 MiB)
├── resources/                          232 文件  10,388,791 B (9.91 MiB)
├── native/                               2 文件  48,615 B (0.05 MiB)
├── decompiled/                         194 文件  16,598,055 B (15.83 MiB)
│     reports/                           28 文件  540,422 B (0.52 MiB)
│     logic/                             80 文件  567,597 B (0.54 MiB)
│     logic/snippets/                    72 文件  345,375 B (0.33 MiB)
│     artifacts/                         76 文件  3,198,050 B (3.05 MiB)
│     artifacts/probes/                  22 文件  23,184 B (0.02 MiB)
│     artifacts/audit/                    3 文件  11,515 B (0.01 MiB)
│     artifacts/scripts/                 38 文件  155,527 B (0.15 MiB)
│     slices/                             8 文件  12,277,169 B (11.71 MiB)
└── （大文件不入包：decompiled.js 83.9MB / disasm.hasm 168.9MB / R3_split/modules/*.txt 144.3MB）
```

完整逐文件清单 = 包内 `MANIFEST.sha256`（475 行，相对路径 + sha256，`LC_ALL=C sort`）。

**decompiled/ 内容地图**

| 子目录 | 文件数 | 内容 |
|---|---|---|
| `decompiled/reports/` | 28 | `FINAL_REPORT.md`（R5 终版报告）+ A/B/C 报告 + 14 份 `shared_*.md` + 5 份 `EVIDENCE_*` + `R3_APP_MAP.md` + `R3_MODULES.md` |
| `decompiled/logic/` | 8 | `LEARN_REVIEW_LOGIC.md` `PSEUDOCODE_LEARN.md` `PSEUDOCODE_REVIEW.md` `API_SEQUENCE.md` `SPEC_LEARN.md` `SPEC_REVIEW.md` `SPEC_CONTRACT.md` `AUDIT.md` + `snippets/`（72 个带行号原文） |
| `decompiled/artifacts/` | 76 | `strings.tsv.gz`(97,844 串) `fnames.txt` `api_endpoints*.txt` `keyword_map.json` `locate_keywords.txt` `route_table.txt` `nav_groups.txt` + `probes/`(22) + `audit/`(3) + `scripts/`(38) |
| `decompiled/slices/` | 8 | `INDEX.tsv`(75,675 函数) `FUN_ID.tsv` `disasm_funs.tsv` `DUPES.tsv` `modules_INDEX.tsv` `modules_registry.json` `README.md` `NOTE.md` |

---

## 4. 关键文件 sha256

| 文件（包内相对路径） | 大小 | sha256 | 说明 |
|---|---|---|---|
| `README.md` | 21,607 B | `46a7d1184c10b5b46cb357a118156cff392fb80a7c51b81f8dd64ffce3e44ac8` | 包根总入口（结论 + 目录 + 未解 + 校验） |
| `verify.sh` | 2,422 B | `e165ee080332319886652dcbe32cd38848e3541a747baf9eada38aad0fcea682` | 包内一键自校验脚本 |
| `MANIFEST.sha256` | 61,212 B | `6195a1d7f494dde10388603530466dde937d978c70c0a1753ae1bfb82c42461d` | 全部文件 sha256（475 行，排除自身） |
| `decompiled/README.md` | 11,971 B | `d88c614d0f2a055f017b3ea52d8c0686b3d2e2e04f292fd2c74b1b27f0d36105` | 反编译目录怎么读 |
| `decompiled/reports/FINAL_REPORT.md` | 81,801 B | `2a96363b188bec988ce31782ac4fd47519d5407e15ae7fc171cddf9de7d7845b` | R5 A5 终版技术报告 |
| `decompiled/reports/R3_APP_MAP.md` | 36,894 B | `8b4dbc820dcf7bb975c6d85adb0906ce8971f6c50dd0ee1a4076675cdec6d36a` | 全 App 路由/模块地图 |
| `decompiled/reports/R3_MODULES.md` | 47,841 B | `01e7592e1885f089765c3ec38f91c239d407881db22143c8c2ae187a1eb47016` | 9 个非学习模块 |
| `decompiled/reports/shared_R4_audit.md` | 9,988 B | `2bafeb0e82155edcf03b7f1703b19360d9b1d2dabdd098c7b86cdcbe5b3870df` | R4 审计共享摘要 |
| `decompiled/reports/R5_SIG_SIGNATURE_NATIVE.md` | 14,067 B | `cc0b4535470741af7e4435c4987493e085c5f9bd829822875ba51972cf7f67da` | R5_sig 原生侧签名复核（arm64 反汇编） |
| `decompiled/logic/LEARN_REVIEW_LOGIC.md` | 51,806 B | `39f5592baf1bcf410e0fa8769eeaa3e554fec33c896cf6ea8c0607cae9d91f30` | Learn+Review 主逻辑文档 |
| `decompiled/logic/PSEUDOCODE_LEARN.md` | 27,111 B | `f3c425bf9500002c8a29d6bcf7c59ab67f4c44ef18168da5628aa34b100a4811` | Learn 伪代码 |
| `decompiled/logic/PSEUDOCODE_REVIEW.md` | 21,916 B | `bb9407324e085ec91a6247716b27f6882cbd734d41b9463b418413bd1687f81b` | Review 伪代码 |
| `decompiled/logic/API_SEQUENCE.md` | 13,566 B | `0d4bd6e519f2598ce640ac680de789c11f7c51a3591a5a51286fd27027027437` | 12 个请求时序 |
| `decompiled/logic/SPEC_CONTRACT.md` | 22,672 B | `0cd72dc09a72bbe58881c7c20eb8580acf7e33fd7aef31c72cf85a640059d358` | 签名/契约/存储 |
| `decompiled/logic/SPEC_LEARN.md` | 32,450 B | `df29cb618c0a2f673ccff80e4420932b036dd8b03d518b241c86c0153a004315` | Learn 规格（R2） |
| `decompiled/logic/SPEC_REVIEW.md` | 31,907 B | `8887901f08a05d2e000e802c81e2f8b6368a64d451c9e90daec85b2f72a27d39` | Review 规格（R2） |
| `decompiled/logic/AUDIT.md` | 20,794 B | `75b21eacb95ff5750e6e020721d1d6e9f7476dc96aad15274235834e08698366` | R4 独立审计（实体，非占位） |
| `decompiled/slices/INDEX.tsv` | 7,366,297 B | `304a6b4aa09a35c019499bf03b4d849dc6310088975ccfbb3104e76a84780e06` | 75,675 行全函数索引 |
| `decompiled/artifacts/strings.tsv.gz` | 2,630,679 B | `1bc6fdceb936c64bcdc9448affef92fafd5cb5e0b6db4879595dc44f71f87cf7` | 97,844 条 Hermes 字符串 |
| `metadata/Info.plist.xml` | 5,310 B | `bf67abd7622126a854b19c53c24ab1625c549b44750094f5e4436517022fb233` | Info.plist 可读版（含签名密钥键名） |
| `metadata/data-asset-analysis.md` | 8,478 B | `19e5a349b50c38a5c5ea1809a12f26c7608eddd5254547c8cfdec9e7406e7725` | 无离线数据资产的论证 |
| `native/binary-profile.md` | 9,386 B | `3945173f3ea7f5cb4cb8804a4126ffccd340fbd73334ecf8a86eda0ad50d3c04` | Mach-O 画像（cryptid 全 0） |

> 其余文件的 sha256 见包内 `MANIFEST.sha256`。

---

## 5. 校验命令（可复现）

```sh
# 0) zip 本体
cd /var/minis/workspace/StudyThai/decrypted
ls -l StudyThai.ai_1.0.16_decrypted.zip        # 12766721 字节
sha256sum StudyThai.ai_1.0.16_decrypted.zip     # ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80

# 1) 一条命令全量校验（testzip + 条目统计 + 解压后 MANIFEST 逐条比对 + 抽样）
python3 /var/minis/workspace/StudyThai/decomp/R5_pkg/verify_zip.py /var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip

# 2) 纯手工路线
mkdir -p /tmp/r5v && cd /tmp/r5v && unzip -q /var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip
cd StudyThai.ai_1.0.16_decrypted && sh verify.sh          # MANIFEST 全量 + 覆盖性检查
sha256sum -c MANIFEST.sha256 | rg -vc ': OK$'   # 期望 0

# 3) 只看 zip 结构
python3 -c "import zipfile;z=zipfile.ZipFile('/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip');print('testzip:',z.testzip());print('entries:',len(z.namelist()))"
```

---

## 6. 使用说明（给读者）

**第一次打开，按这个顺序读：**

1. 包根 `README.md` → §2 解密结论（6 条，30 秒）、§4 核心结论（15 行）。
2. `decompiled/reports/FINAL_REPORT.md` → 9 章读完整个逆向结论（含 Learn/Review 全流程、客户端/服务端边界、未解 + 抓包方案）。
3. `decompiled/logic/AUDIT.md` → 独立审计逐条回读结果（哪条结论被复核过、哪条被修正）。
4. `decompiled/logic/LEARN_REVIEW_LOGIC.md` → 需要落到行号时看它（状态机图 + 边界表 + 逐触发行号）。

**要核对某条结论：** `decompiled/logic/snippets/`（72 个带绝对行号的原文片段）→ 或取 `decompiled.js` 后用 `artifacts/scripts/R3modules_ctx.py --at <行号> -n 20` / `R4audit_at.sh <行号> 12`。

**要查函数行号：** `rg -w 'handleAnswer' decompiled/slices/INDEX.tsv`（列：`idx name kind start_line end_line lines depth parent_idx fun_id …`）。

**要复算请求签名：** `decompiled/logic/SPEC_CONTRACT.md`（11 段 canonical + 常量；密钥在 `metadata/Info.plist.xml` 的 `StudyThaiSignatureSecretIOSV1`，本交付文档不复制其值）。

**要大文件：** `decompiled.js`(83.9MB) / `disasm.hasm`(168.9MB) / `R3_split/modules/*.txt`(144.3MB) 不入 zip，获取方式见 `decompiled/README.md` §5（仓库 gz 或 `hbc-decompiler` 重生）。

**要改包/重封版：**

```sh
sh /var/minis/workspace/StudyThai/decomp/R5_pkg/assemble_v3.sh      # 幂等重装 decompiled/（最新报告/脚本）
LEVEL=6 sh /var/minis/workspace/StudyThai/decrypted/build_zip.sh   # 重算 MANIFEST + 打 zip
python3 /var/minis/workspace/StudyThai/decomp/R5_pkg/verify_zip.py   # 重新校验
```

---

## 7. 本轮（R5 · C5 路）做了什么

1. 新增 `decomp/R5_pkg/assemble_v3.sh`（幂等装配）→ 重建 `decompiled/`：`reports/` 28 文件、`logic/` 8 文档 + 72 片段、`artifacts/`（含 `probes/` 22 + `audit/` 3 + `scripts/` 38）、`slices/` 8 文件。
2. `reports/` 收入 **`FINAL_REPORT.md`**（R5 A5 终版技术报告）与 4 份新共享摘要（`shared_R4_audit.md` `shared_R4_package.md` `shared_R5_report.md` `shared_R5_pkg.md`）。
3. `logic/AUDIT.md` 由「待补占位」换为 R4 审计**实体**（20.7 KB），并把审计数据放进 `artifacts/audit/`（`checks.tsv` `results.tsv` `probe_results.json`）。
4. `slices/` 增补 `DUPES.tsv`（重名函数消歧）；`slices/NOTE.md`、`artifacts/README.md`、`decompiled/README.md` 同步更新到 v3口径。
5. 包根 `README.md` **重写**（完整目录树 / 15 行核心结论 / 未解问题 17 条 / 校验方式 3 种），新增包根 **`verify.sh`**。
6. 权限规整（目录 755、脚本 755、其余 644），`MANIFEST.sha256` 重算（475 行），`build_zip.sh` 重新出包。
7. 新增 `decomp/R5_pkg/verify_zip.py`：`testzip()` + 条目/压缩比 + **解压后 MANIFEST 逐条校验** + 覆盖性比对 + 抽样，本次结果 **PASS**（见 §2）。

**未改动**：原始 IPA（只读）、`metadata/`、`resources/`、`native/` 的内容（仅统一了文件权限位）。

---

## 8. 待补 / 已知缺口

| 项 | 状态 | 说明 |
|---|---|---|
| `decomp/R5_sig/`（原生侧签名复核：符号学 + arm64 反汇编） | **报告已到，只差共享摘要** | `decomp/R5_sig/SIGNATURE_NATIVE.md`（202 行 / 14 KB）已收入 `decompiled/reports/R5_SIG_SIGNATURE_NATIVE.md`；同路 4 工具 + `sign_probe.py` + 6 个探测响应 + `probe_results.json` 也全部入包（`artifacts/scripts/R5sig_*.py`、`artifacts/probes/r5_probe_*.txt`、`artifacts/audit/probe_results.json`） |
| `decomp/shared/R5_sig.md`（R5_sig 共享摘要） | **待补** | 该路封版时尚未产出共享摘要（不影响包内内容完整性）。产出后重跑 `sh decomp/R5_pkg/assemble_v3.sh && sh decrypted/build_zip.sh` 即自动收入（`assemble_v3.sh` 会自动收 `R5_sig/*.py`、`probes/*.txt`、`*.json`、`*.md`、`EVIDENCE.md`） |
| 服务端 SRS 算法 / `POST /api/study/session` 响应体 / 6 个 PostHog 事件服务端用途 | 需抓包 | 见包根 `README.md` §5 A 组 1–8 条 |
| `Assets.car` 逐张拆解 | 需 macOS | iSH 无 `assetutil`；`.car` 已原样保留 |

---

## 9. 复核结论

- `zipfile.testzip()` → **None**
- 条目数 **476**，重复条目 **0**，压缩 **12,643,159 B (12.06 MiB)** / 解压 **27,359,002 B (26.09 MiB)**
- `MANIFEST.sha256` **475** 行 ↔ 包内 475 个数据文件，**逐条 sha256 校验 0 mismatch**，无未登记文件、无幽灵条目
- zip sha256 **`ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80`**

*生成：decomp/R5_pkg/gen_delivery.py（数据实测，可重跑）*
