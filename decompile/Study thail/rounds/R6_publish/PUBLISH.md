# PUBLISH — 第 6 轮 C6 路：仓库最终一致性 & 发布

> 目标：让 GitHub 仓库 `CaoXiaoMann/iOS-APP` 的 `decompile/Study thail/` 与本地 `/var/minis/workspace/StudyThai/` **全量一致、内容齐全、README/ROUNDS 最新**，并把终版解密包 zip 与最终报告推上去。
> 发布时刻：2026-12-17 16:00 LCL（UTC 08:00）　|　分支 `main`　|　仓库 `https://github.com/CaoXiaoMann/iOS-APP`
> 目录（含空格）：`decompile/Study thail/` → URL `https://github.com/CaoXiaoMann/iOS-APP/tree/main/decompile/Study%20thail`

---

## 1. 本次发布 commit 列表

| 顺序 | commit | 说明 |
|---|---|---|
| 前序（同轮其它路） | `0f9ae48` | 第5轮(终版包)：重封版 zip 12.77 MB / 476 条目 + R5_sig 摘要 + 闭合校验修正 |
| 前序（同轮其它路） | `31cb394` | 第6轮：证据链闭合校验 `EVIDENCE_CLOSURE` + 行号修正 + `rounds/R6_types/` |
| **本次（C6 产物批）** | **`ef20624`** | 第6轮(C6) 仓库一致性发布：README/ROUNDS/ERRATA 重写 + 全量产物重同步 + 终版 zip 复核（402 文件 / 65.9 MB；收尾后 404 文件） |
| 本次（PUBLISH 批 1） | `404fa65` | 追加 `PUBLISH.md` + `reports/R6_publish.md` + `SHA256SUMS.txt` 去注释表头 |
| 本次（PUBLISH 批 2） | `512c39e` | `rounds/R6_publish/` 去重（只留 `PUBLISH.md`）+ `SHA256SUMS.txt` 重算 |
| 本次（收尾批 1） | `d7e19a1` | 统计数字收尾（B6 `R6_types/snippets/` 11 个片段入库） |
| 本次（收尾批 2） | `08b7922` | 最终快照数字：415 文件 / `SHA256SUMS.txt` 409 行 |
| 本次（本文件批，**`main` HEAD**） | 见 `git log` 顶部 | 只更新 `PUBLISH.md` 内的 commit 列表与 README/ROUNDS 校验值 |

> 每个 commit 的完整 hash：`git log --format='%H %s' -6`。推送方式：`sync_to_repo.sh` 的 credential helper（`x-access-token` + `$GITHUB_TOKEN`），HTTP/1.1 + `postBuffer=512MB`，失败最多重试 5 次；本次 1 次成功，**token 未出现在任何输出中**。

---

## 2. 文件统计（`decompile/Study thail/` @ `ef20624`）

| 项 | 值 |
|---|---|
| 文件总数 | **415**（2026-12-17 16:08 快照；`SHA256SUMS.txt` 409 行 = 除 README/ROUNDS/PUBLISH/SHA256SUMS* 外的全部文件）<br>⚠ B6 的 `rounds/R6_types/snippets/`（11 个片段）在本轮收尾时仍在落盘，数字会随下一轮 `sync_to_repo.sh` 增长 —— **以目录内 `wc -l SHA256SUMS.txt` 与 `find . -type f | wc -l` 为准** |
| 目录总体积 | **66.0 MB** |
| gzip 产物 | 14 个 `.gz`（>512 KB 自动压缩） |
| 顶层文档 | 7 个 md + `SHA256SUMS.txt` 409 行（无 `#` 表头，busybox/GNU `sha256sum -c` 均可直接校验；行数 = 目录内除 README/ROUNDS/PUBLISH/SHA256SUMS* 外的全部文件，现场生成） |

| 子目录 | 文件数 | 体积 | 内容 |
|---|---:|---:|---|
| `reports/` | 20 | 240 KB | A/B/C 报告 + A/B/C 摘要 + R2×3 + R3×3 + R4×3 + R5×3 + R6×2 |
| `artifacts/` | 13 | 33.5 MB | `disasm.hasm.gz`(20.6 MB) `decompiled.js.gz`(10.9 MB) `strings.tsv.gz`(2.8 MB) + 函数名/端点/关键词 + `scripts/` |
| `native/` | 144 | 12.0 MB | `plists/` 34、`strings/`、`ota/`、jsbundle 命中/扫描 + 脚本 |
| `decrypted/` | 50 | 12.6 MB | 终版 zip（12.18 MB）+ `MANIFEST.sha256` + `PACKAGE_README.md` + `verify.sh` + `build_zip.sh` + `meta/` |
| `rounds/` | 180 | 7.4 MB | 15 个字目录：R2_learn / R2_review / R2_contract / R3_map / R3_modules / R3_split / R4_logic / R4_audit / R4_package / R5_report / R5_sig / R5_pkg / R6_closure / R6_types / R6_publish |

**不变量**：`rounds/*/modules`（144 MB 切片原文）与未压缩的 `decompiled.js`(84 MB) / `disasm.hasm`(169 MB) / `decrypted/…_decrypted/`(26 MB) 有意不入库，见 `README.md` §2.1。

---

## 3. 校验值（2026-12-17 15:59 LCL 实测）

| 文件（仓库内路径） | sha256 | 字节 |
|---|---|---:|
| `decrypted/StudyThai.ai_1.0.16_decrypted.zip` | `ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80` | 12,766,721 |
| `FINAL_REPORT.md`（= `rounds/R5_report/FINAL_REPORT.md`） | `2a96363b188bec988ce31782ac4fd47519d5407e15ae7fc171cddf9de7d7845b` | 81,801 |
| `EVIDENCE_CLOSURE.md`（= `rounds/R6_closure/EVIDENCE_CLOSURE.md`） | `81d9dbfd65d0a0ccd312d0eefa3c478539ce84c87ac9b09203c502207b468f1f` | 43,959 |
| `FINAL_DELIVERY.md`（= `rounds/R5_pkg/FINAL_DELIVERY.md`） | `2f1a07013df3bd9cf2ce3b6e074dd7a20a7b7140361d9490b68e3569a7fdcdcf` | 13,989 |
| `README.md` | `d3f353de1217412ce7ab9abb3ecd6dd856bc667a0ba4c446dbc3c59340957df5` | 12,340 |
| `ROUNDS.md` | `acf02b7d127895dd63842a6ff576aed18cd1856a6551b77f757144b86bb6f541` | 14,178 |
| `ERRATA.md` | `9c21347716ab5c0d20f4a71ec284ab127c022770ff10b3853092a80fb281c357` | 5,428 |
| `artifacts/decompiled.js.gz` | `0ab67e98d6639f799e4a32fe102403e172c934c675315adfc3d6ab353e762399` | 10,932,937 |
| `artifacts/disasm.hasm.gz` | `844029cb6fcc105296a66761ff24f44d068fdce94906a243b9c6b464d0ca93f4` | 20,604,177 |
| `artifacts/strings.tsv.gz` | `a7f17a4e8ddae37a747d705a99350731c97b6441fb575a65ee2fffd74fe19389` | 2,763,386 |

> `SHA256SUMS.txt` 覆盖本目录除 `README.md`/`ROUNDS.md`/`PUBLISH.md`/`SHA256SUMS*` 外的全部文件（排除 `README.md`/`ROUNDS.md`/`PUBLISH.md`/`SHA256SUMS*` 自身）。`PUBLISH.md` 与 `SHA256SUMS.txt` 是自指的，故意不入清单 → 用 `git hash-object` 或 `git ls-tree` 取它们的绑定值。

**终版 zip 独立复核（本轮重跑）**
```
entries        476
testzip()      None            （无损坏条目、无重复条目）
MANIFEST.sha256 475 行  → 逐条 sha256 比对：0 mismatch / 0 missing
sha256         ff658c07…5f80  == FINAL_DELIVERY.md §2 / SHA256SUMS.txt 一致
```
（复核脚本逻辑：读 zip → 取包内 `MANIFEST.sha256` → 对每个条目重算 sha256 比对；只读，不写 zip。）

---

## 4. 本轮补齐 / 修复的缺失项

| # | 之前的问题 | 现状 |
|---|---|---|
| 1 | `rounds/R6_closure/` 只有 `verify_citations.py`（22 KB 旧版），缺 `EVIDENCE_CLOSURE.md`/`citations.tsv`/`verify_report.json` | 4 个文件齐全；`citations.tsv` 1.6 MB → `citations.tsv.gz` 272 KB |
| 2 | `rounds/R6_types/`（B6 题型判分闭环）未入库 | `modq.py` + `_modq.json.gz`(342 KB) 已入库 |
| 3 | `rounds/R5_pkg/` 缺 `FINAL_DELIVERY.md`，`gen_delivery.py`/`fix_readme_counts.py` 为旧版 | 5 个文件最新版 |
| 4 | `decrypted/…_decrypted.zip` 是旧代（12,751,159 B） | 终版 **12,766,721 B / 476 条目**；同时补入 `MANIFEST.sha256`、`verify.sh`、`PACKAGE_README.md` |
| 5 | `FINAL_REPORT.md` / `EVIDENCE_CLOSURE.md` 埋在 `rounds/R5_report/`、`rounds/R6_closure/` 里 | **提到顶层**（`README.md` §0 阅读路线直指） |
| 6 | 仓库里 `rounds/R3_split/` 同时存在 `INDEX.tsv`(7.3 MB) 与 `INDEX.tsv.gz`、`_funcs.json` 与 `.gz` 等**双份** | 清空重建，只留 `.gz`；`rounds/` 从 18.9 MB 降到 7.4 MB |
| 7 | `reports/` 缺 R5_sig（签名逆核报告）与 R6 摘要 | 新增 `reports/R5_sig.md`、`reports/R6_closure.md`、`reports/R6_publish.md` |
| 8 | `ROUNDS.md` 只到 Round 04；同轮其它路追加的 Round 05/06 记的是旧计数（23/2、MISS 406） | 重写 Round 05–06，改成本轮实测口径（22 PASS / 3 FAIL；MISS-TOKEN 719 次 / 406 去重行号），并加「证据链最终进度」清单 |
| 9 | `README.md` 是第 1 轮版本（zip 写 6.4 MB、无 rounds/、无阅读路线） | 全面重写（见 `README.md`） |
| 10 | 同一事实多处口径不一（zip 四代值、行号 F1–F3、摘要计数） | 新增 `ERRATA.md` 登记并指定权威口径 |
| 11 | `sync_to_repo.sh` v1：增量复制会留旧文件、无差别 gz 导致双份、R3_split 特例与主循环冲突 | **升级 v2**：每轮目录清空重建、统一 >512 KB gzip、顶层自动铺交付文档、`--with-publish`、`SYNC_NO_COMMIT=1` 干跑、push 重试 5 次 |
| 12 | `decrypted/build_zip.sh` 文件模式被改（755→644） | 脚本内 `chmod +x`，恢复可执行位 |

---

## 5. 仓库路径清单（本地来源 → 仓库路径）

| 类别 | 本地来源 | 仓库路径（`decompile/Study thail/` 下） |
|---|---|---|
| 终版报告 | `decomp/R5_report/FINAL_REPORT.md` | `FINAL_REPORT.md` + `rounds/R5_report/FINAL_REPORT.md` |
| 闭环校验 | `decomp/R6_closure/{EVIDENCE_CLOSURE.md,verify_citations.py,citations.tsv,verify_report.json}` | `EVIDENCE_CLOSURE.md` + `rounds/R6_closure/`（`citations.tsv.gz`） |
| 交付清单 | `decomp/R5_pkg/FINAL_DELIVERY.md` | `FINAL_DELIVERY.md` + `rounds/R5_pkg/FINAL_DELIVERY.md` |
| 终版解密包 | `decrypted/StudyThai.ai_1.0.16_decrypted.zip` | `decrypted/StudyThai.ai_1.0.16_decrypted.zip` |
| 包元数据 | `decrypted/StudyThai.ai_1.0.16_decrypted/{MANIFEST.sha256,verify.sh,README.md}` | `decrypted/{MANIFEST.sha256,verify.sh,PACKAGE_README.md}` |
| 包装配/校验脚本 | `decrypted/build_zip.sh`、`decomp/R5_pkg/{assemble_v3.sh,verify_zip.py,gen_delivery.py,fix_readme_counts.py}` | `decrypted/build_zip.sh`、`rounds/R5_pkg/` |
| A 路产物 | `decomp/A/*` + `sync_tmp/{disasm.hasm.gz,decompiled.js.gz}` | `artifacts/`（+ `artifacts/scripts/`） |
| B 路产物 | `decomp/B/{plists,strings,ota}/…` | `native/` |
| R2 | `decomp/R2_{learn,review,contract}/` | `rounds/R2_learn/`、`rounds/R2_review/`、`rounds/R2_contract/` |
| R3 | `decomp/R3_{map,modules,split}/` | `rounds/R3_map/`、`rounds/R3_modules/`、`rounds/R3_split/`（索引 + 脚本，`modules/` 不入库） |
| R4 | `decomp/R4_{logic,audit,package}/` | `rounds/R4_logic/`、`rounds/R4_audit/`、`rounds/R4_package/` |
| R5 | `decomp/R5_{report,sig,pkg}/` | `rounds/R5_report/`、`rounds/R5_sig/`、`rounds/R5_pkg/` |
| R6 | `decomp/R6_{closure,types,publish}/` | `rounds/R6_closure/`、`rounds/R6_types/`、`rounds/R6_publish/PUBLISH.md` |
| 共享摘要 | `decomp/shared/*.md` | `reports/`（`R6_publish.md` = 本轮摘要、`R5_sig.md` = 签名报告、`R6_closure.md`） |
| 索引/勘误 | `decomp/R6_publish/{README.md,ROUNDS.md,ERRATA.md,PUBLISH.md}` | `README.md`、`ROUNDS.md`、`ERRATA.md`、`PUBLISH.md` |
| 校验清单 | 由同步脚本现场生成 | `SHA256SUMS.txt` |

---

## 6. 一致性检查清单（本轮逐项核对）

- [x] 6 轮产物都在仓库（含 B6 `rounds/R6_types/{modq.py,_modq.json.gz,snippets/}`）：R1(`reports/`+`artifacts/`+`native/`+`decrypted/`) / R2 / R3 / R4 / R5 / R6
- [x] `rounds/` 15 个子目录，与本地 `decomp/R*` 一一对应（`R6_publish` 只带 `PUBLISH.md`）
- [x] 顶层交付文档齐全：`README.md` `ROUNDS.md` `ERRATA.md` `PUBLISH.md` `FINAL_REPORT.md` `EVIDENCE_CLOSURE.md` `FINAL_DELIVERY.md` `SHA256SUMS.txt`
- [x] `reports/` 20 个 md = 3 路报告 + 17 份逐轮摘要（A/B/C + R2×3 + R3×3 + R4×3 + R5×3 + R6×2）
- [x] 终版 zip 为第 4 代（476 条目 / 12,766,721 B / `ff658c07…5f80`），与 `FINAL_DELIVERY.md`、`SHA256SUMS.txt` 三处一致
- [x] zip 完好：`testzip()=None`，包内 `MANIFEST.sha256` 475 行逐条 0 mismatch
- [x] 原始 IPA 未改动：sha256 `66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192`（27,678,533 B），A6 与本轮均复核
- [x] 大文件策略生效：14 个 `.gz`，无 raw/gz 双份，`modules/` 与未压缩大文件不入库（README §2.1 有表）
- [x] 数字口径统一：zip 四代、行号 F1–F3、摘要计数差异全部登记在 `ERRATA.md` 并指定权威来源
- [x] `ROUNDS.md` 覆盖 Round 01–06，含各轮 commit 与遗留项
- [x] 校验可复现：`sha256sum -c SHA256SUMS.txt`（在 `decompile/Study thail/` 下执行）全部 OK、无 FAILED（已去掉 `#` 表头，避免 busybox 把注释当文件）
- [x] 本地工作区与仓库一致：`sync_to_repo.sh` v2 为唯一同步入口（幂等、清空重建）

**如何复查这份发布**
```bash
git clone https://github.com/CaoXiaoMann/iOS-APP.git
cd "iOS-APP/decompile/Study thail"
sha256sum -c SHA256SUMS.txt | rg -v ': OK$'        # 期望：无输出
sha256sum decrypted/StudyThai.ai_1.0.16_decrypted.zip
# -> ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80
python3 -c "import zipfile;z=zipfile.ZipFile('decrypted/StudyThai.ai_1.0.16_decrypted.zip');print(len(z.namelist()),z.testzip())"
# -> 476 None
wc -l ROUNDS.md ERRATA.md README.md FINAL_REPORT.md EVIDENCE_CLOSURE.md
git log --oneline -6
```

---

## 7. 已知遗留（交接下一轮）

1. **服务端 SRS 参数不可由客户端闭环** —— 需带登录态真机抓包（`EVIDENCE_CLOSURE.md` §5 列出 5 项缺口）。这是唯一实质性的未解问题，客户端侧证据链已闭合。
2. **F3 `REQUEST_SIGNATURE_HEADERS @799166`** 仍是 FAIL（导出名，无 canonical 命中）；不影响结论（`R5_sig` 已实机 200 验证签名）。`ERRATA.md` §2 有处方。
3. **B6 题型判分闭环摘要**（`reports/R6_types.md`）尚未产出：`rounds/R6_types/` 已入库，摘要落地后重跑 `sync_to_repo.sh` 即可（会自动进 `reports/`）。
4. **zip 每次重打包 sha256 必变**：下一轮如再重打包，须同步更新 `FINAL_DELIVERY.md`（R5_pkg 的 `gen_delivery.py` 会做）与本仓库 `SHA256SUMS.txt`（同步脚本会自动做），并在 `ERRATA.md` §1 追加新代次行。

---

## 8. 复现本次发布的命令

```bash
# 干跑（只铺文件不提交）
SYNC_NO_COMMIT=1 bash /var/minis/workspace/StudyThai/sync_to_repo.sh "dry"
# 产物批（README/ROUNDS/ERRATA + 全量产物）
bash  /var/minis/workspace/StudyThai/sync_to_repo.sh "decompile StudyThai 第6轮(C6): 仓库一致性发布 …"
# PUBLISH 批（追加 PUBLISH.md + reports/R6_publish.md + 重算 SHA256SUMS）
bash  /var/minis/workspace/StudyThai/sync_to_repo.sh "decompile StudyThai 第6轮(C6): 发布记录 PUBLISH.md" --with-publish
```
