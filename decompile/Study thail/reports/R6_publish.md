# R6_publish — 第 6 轮 C6 路：仓库最终一致性 & 发布

目标：GitHub 仓库 `CaoXiaoMann/iOS-APP` 的 `decompile/Study thail/` 与本地 `/var/minis/workspace/StudyThai/` 全量一致、内容齐全、README/ROUNDS 最新，并把终版解密包 zip 与最终报告推上去。

## 结论

- **发布成功**：产物批 commit `ef20624`（402 文件 / 65.9 MB）已推到 `main`；本次 1 次 push 成功（最多允许 5 次重试，token 未出现在任何输出）。
- **仓库内容完整**：R1（`reports/`+`artifacts/`+`native/`+`decrypted/`）、R2、R3、R4、R5、R6 六轮产物全在；`rounds/` 15 个子目录。
- **顶层交付文档齐全**：`README.md`（重写）、`ROUNDS.md`（补到 Round 06）、`ERRATA.md`（新增）、`PUBLISH.md`（新增）、`FINAL_REPORT.md`、`EVIDENCE_CLOSURE.md`、`FINAL_DELIVERY.md`、`SHA256SUMS.txt`。
- **终版解密包**：`decrypted/StudyThai.ai_1.0.16_decrypted.zip` = **476 条目 / 12,766,721 B / sha256 `ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80`**；本轮独立复核 `testzip()=None`、包内 `MANIFEST.sha256` 475 行逐条 0 mismatch。

## 本轮补齐/修复（12 项）

1. `rounds/R6_closure/` 由只有旧 `verify_citations.py` → 4 文件齐全（`EVIDENCE_CLOSURE.md` / `verify_citations.py` / `citations.tsv.gz` 272 KB / `verify_report.json`）。
2. `rounds/R6_types/`（B6 题型判分闭环）入库：`modq.py` + `_modq.json.gz`。
3. `rounds/R5_pkg/` 补 `FINAL_DELIVERY.md`，脚本更新到最新版。
4. `decrypted/` 终版 zip 替换旧代；补 `MANIFEST.sha256`、`verify.sh`、`PACKAGE_README.md`；恢复 `build_zip.sh` 可执行位。
5. `FINAL_REPORT.md` / `EVIDENCE_CLOSURE.md` **提到顶层**（原来埋在 `rounds/` 里）。
6. 消除 `rounds/R3_split/` 的 raw+gz 双份（`INDEX.tsv` 7.3 MB 等）→ `rounds/` 18.9 MB → 7.4 MB。
7. `reports/` 增 `R5_sig.md`（签名逆核报告）、`R6_closure.md`、`R6_publish.md` → 20 个 md。
8. `ROUNDS.md` 补 Round 05–06，且把同轮其它路写的旧计数（23 PASS/2 FAIL、MISS 406）改为实测口径（**22 PASS / 3 FAIL**；MISS-TOKEN 719 次 / 406 去重行号），并加「证据链最终进度」。
9. `README.md` 从第 1 轮版本全面重写：3 步阅读路线、目录总览、回查命令、30 秒校验、校验值权威顺序、不入库大文件表、同步状态。
10. 新增 `ERRATA.md`：zip 四代校验值对照、行号偏差 F1–F3、摘要计数差异、留白补记、四条不变式。
11. `sync_to_repo.sh` 升级 **v2**：每轮目录清空重建（幂等，无旧文件残留）、统一 >512 KB gzip、顶层自动铺交付文档、`--with-publish`、`SYNC_NO_COMMIT=1` 干跑、push 重试 5 次；并去掉 `SHA256SUMS.txt` 的 `#` 表头（busybox `sha256sum -c` 不忽略注释，会报 3 条假 FAILED）。
12. 新增 `PUBLISH.md`（发布记录：commit 列表、文件统计、10 项校验值、仓库路径清单、一致性 checklist、遗留项、复现命令）。

## 校验（2026-12-17 15:59 LCL 实测）

| 文件（仓库内） | sha256 |
|---|---|
| `decrypted/StudyThai.ai_1.0.16_decrypted.zip` | `ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80` |
| `FINAL_REPORT.md` | `2a96363b188bec988ce31782ac4fd47519d5407e15ae7fc171cddf9de7d7845b` |
| `EVIDENCE_CLOSURE.md` | `81d9dbfd65d0a0ccd312d0eefa3c478539ce84c87ac9b09203c502207b468f1f` |
| `FINAL_DELIVERY.md` | `2f1a07013df3bd9cf2ce3b6e074dd7a20a7b7140361d9490b68e3569a7fdcdcf` |
| `artifacts/decompiled.js.gz` | `0ab67e98d6639f799e4a32fe102403e172c934c675315adfc3d6ab353e762399` |
| `artifacts/disasm.hasm.gz` | `844029cb6fcc105296a66761ff24f44d068fdce94906a243b9c6b464d0ca93f4` |

不变式复核：原始 IPA sha256 `66bebaa1…c24a192`（27,678,533 B，未改动）；`decompiled.js` md5 `a1d76d84…` / 2,123,259 行；`disasm.hasm` md5 `a4a21c6a…` / 2,595,303 行。

## 遗留（交接）

- 服务端 SRS 参数（间隔表/ease/lapse/上限）**不可由客户端闭环** → 需带登录态真机抓包（`EVIDENCE_CLOSURE.md` §5）。
- F3 `REQUEST_SIGNATURE_HEADERS @799166` 仍 FAIL（导出名，不影响结论）。
- B6 `reports/R6_types.md` 摘要未产出；`rounds/R6_types/` 已入库。
- zip 再重打包须同步更新 `FINAL_DELIVERY.md` + `SHA256SUMS.txt` + `ERRATA.md` §1（加新代次行）。

## 产物

- `decomp/R6_publish/PUBLISH.md`（同步到 `decompile/Study thail/PUBLISH.md` 与 `rounds/R6_publish/PUBLISH.md`）
- `decomp/R6_publish/{README.md,ROUNDS.md,ERRATA.md}`（同步到仓库顶层同名文件）
- `sync_to_repo.sh` v2
