# R5 共享摘要 — C5 路：终版解密包 v3 + 全量校验

**交付物**：`decrypted/StudyThai.ai_1.0.16_decrypted/`（包目录）+ `decrypted/StudyThai.ai_1.0.16_decrypted.zip`（成品包）
**本摘要**：`decomp/shared/R5_pkg.md` · **明细**：`decomp/R5_pkg/FINAL_DELIVERY.md`
**执行路**：C5 · 2026-12-17 · 只写 `decrypted/`、`decomp/R5_pkg/`、`decomp/shared/R5_pkg.md`

## 一、最终包数据（实测）

| 项 | 值 |
|---|---|
| zip | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip` |
| zip 大小 | **12,761,103 字节（12.17 MiB）**（v4 包为 12,487,741 B / 11.91 MiB） |
| zip 条目 | **474**（473 个数据文件 + `MANIFEST.sha256`）（v4 为 447） |
| zip sha256 | **`3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1`** |
| `testzip()` | **None** ✅ · 重复条目 0 · 无包外顶层目录 |
| 压缩/解压 | 压缩 12,637,961 B（12.05 MiB） / 解压 27,350,403 B（26.08 MiB），压缩比 46.2% |
| `MANIFEST.sha256` | **473 行**，相对路径 `LC_ALL=C sort`，排除自身；解压后**逐条校验 0 mismatch**，覆盖性一致（无未登记、无幽灵） |
| 包目录 | 474 文件 / 27,350,403 B：metadata 45 · resources 232 · native 2 · decompiled 192 · README.md 1 · verify.sh 1 · MANIFEST 1 |

## 二、包内结构（v5/封版）

`decompiled/`（192 文件 / 15.88 MiB）：
- `reports/` 26 —— **`FINAL_REPORT.md`（R5 A5 终版技术报告，81.6 KB）** + A/B/C 报告 + 14 份 `shared_*.md` + 5 份 `EVIDENCE_*` + `R3_APP_MAP.md` + `R3_MODULES.md` + **`R5_SIG_SIGNATURE_NATIVE.md`**（R5_sig 原生签名复核，202 行）
- `logic/` 8 + `snippets/` 72 —— `LEARN_REVIEW_LOGIC.md` `PSEUDOCODE_LEARN.md` `PSEUDOCODE_REVIEW.md` `API_SEQUENCE.md` `SPEC_LEARN.md` `SPEC_REVIEW.md` `SPEC_CONTRACT.md` **`AUDIT.md`（R4 审计实体 20.7 KB，不再是占位）**
- `artifacts/` 76 —— `strings.tsv.gz`(97,844 串) `fnames.txt` `api_endpoints{,trackC}.txt` `keyword_map.json` `locate_keywords.txt` `route_table.txt` `nav_groups.txt` `probes/`(22：R2 16 + **R5_sig 6**) `audit/`(3：`checks.tsv` `results.tsv` **`probe_results.json`**) `scripts/`(38：A_/B_/C_/R2*/R3*/R4*/**R5pkg_/R5sig_**)
- `slices/` 8 —— `INDEX.tsv`(75,675) `FUN_ID.tsv` `disasm_funs.tsv` **`DUPES.tsv`** `modules_INDEX.tsv` `modules_registry.json` `README.md` `NOTE.md`

包根：`README.md`（21.5 KB，重写：完整目录树 / 15 行核心结论 / 未解 17 条 / 校验 3 种姿势）、**`verify.sh`**（包内一键自校验）、`MANIFEST.sha256`。

## 三、本轮改动

1. 新脚本 `decomp/R5_pkg/assemble_v3.sh`（幂等）→ 重建 `decompiled/`；`verify_zip.py`（testzip + 解压后 MANIFEST 全量 + 覆盖性 + 抽样 → **PASS**）；`gen_delivery.py`（实测生成 FINAL_DELIVERY）；`fix_readme_counts.py`（README 数字回填，消除手写数字漂移）。
2. `AUDIT.md` 由待补 → 实体；新增 `artifacts/audit/`、`slices/DUPES.tsv`、3 份新共享摘要（`shared_R4_audit/R4_package/R5_report`）、R5_sig 报告/工具/探测。
3. 更新 `decompiled/README.md`（v3 口径 + 第 7 条坑：声明行 vs 函数体行）、`artifacts/README.md`、`slices/NOTE.md`、`sync_decompiled.sh`（改指向 `assemble_v3.sh`）。
4. 权限规整（目录 755 / 脚本 755 / 其余 644）；MANIFEST 与 zip 重算；`build_zip.sh` 走 Python zipfile DEFLATE level 6。
5. 未改动：原始 IPA、`metadata/` `resources/` `native/` 的内容（仅权限位）。

## 四、校验方式（对外一句话）

```sh
sha256sum StudyThai.ai_1.0.16_decrypted.zip    # 3cd6cb97…19de1
python3 decomp/R5_pkg/verify_zip.py            # testzip None + MANIFEST 473/473 OK + VERDICT: PASS
# 或解压后：cd StudyThai.ai_1.0.16_decrypted && sh verify.sh   → RESULT: PASS
```

## 五、待补（不阻塞交付）

| 项 | 状态 |
|---|---|
| `decomp/shared/R5_sig.md`（R5_sig 共享摘要） | **待补**；报告正文 `decomp/R5_sig/SIGNATURE_NATIVE.md` 已入包。补齐后 `sh decomp/R5_pkg/assemble_v3.sh && sh decrypted/build_zip.sh` 重封版（幂等） |
| 服务端 SRS 算法 / `POST /api/study/session` 响应体 / PostHog 服务端用途 | 需抓包，见包根 README §5 A 组 |
| `Assets.car` 逐张拆解 | 需 macOS `assetutil` |
