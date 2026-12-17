# R4 C4 路 — 终版解密包组装记录（PACKAGING）

**任务**：把 A/B/C + R2/R3/R4 全部成果装进一个自包含、结构清晰的交付包并打 zip，写清使用说明。
**时间**：2026-12-17 · **执行路**：C4 · **产物**：`decrypted/StudyThai.ai_1.0.16_decrypted/` + `.zip`

---

## 1. 结果速览

| 项 | 值 |
|---|---|
| 包目录 | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted/`（26.5 MiB on disk / 解压后 25.36 MiB） |
| **zip** | `/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip` |
| **zip 大小** | **12,487,741 字节（11.91 MiB）** — 上一版 6,700,155 字节（6.39 MiB） |
| **zip 条目** | **447**（446 个数据文件 + 包根 `MANIFEST.sha256`）— 上一版 283 |
| **完整性** | `zipfile.testzip()` → **None**；重复条目 0；`MANIFEST.sha256` 446 行**逐条校验 0 mismatch** |
| **zip sha256** | `9a28513ec9bafd03e270e54b0a02281dfa97b6109c57c22f198b2a278098ffd1` |
| 包内文件数 | 446（metadata 45 · resources 232 · native 2 · decompiled 166 · README.md 1） |
| 大文件 | `decompiled.js`(83.9MB) / `disasm.hasm`(168.9MB) / `R3_split/modules/*`(144.3MB) **不入 zip**，README 写清三种获取方式 |

**未改动**：原始 IPA、`metadata/`、`resources/`、`native/` 全部原样；只重写了 `README.md`、`decompiled/*`、
`decompiled/sync_decompiled.sh`，并新增本目录与 `decomp/shared/R4_package.md`。

---

## 2. 做了什么（按任务项）

### 2.1 `decompiled/` 从占位 → 实打实交付目录

| 子目录 | 内容 | 来源 | 文件数 |
|---|---|---|---|
| `decompiled/README.md` | **新写**：hermes-dec 输出形态（`// Original name:` 50,356 / `// Environment:` 25,319 / `_funN` 分派 19,449 / 覆盖率 100%）、行号索引三姿势（`INDEX.tsv` 查表 · 关键词查 `locate_keywords.txt`/`keyword_map.json` · `ctx.py`/`at.sh` 看上下文）、关键文件速查表、大文件获取与 6 条已知坑 | 本轮撰写 | 1 |
| `reports/` | A/B/C 三路报告 + 10 份共享摘要（`shared_*.md`）+ 5 份证据链 + `R3_APP_MAP.md`（80 路由 / 8,999 模块）+ `R3_MODULES.md`（9 模块） | `decomp/{A,B,C}/REPORT.md`、`decomp/shared/*.md`、`decomp/R2_*/EVIDENCE.md`、`decomp/R3_{map,modules}/` | 20 |
| `logic/` | `LEARN_REVIEW_LOGIC.md`、`PSEUDOCODE_LEARN.md`、`PSEUDOCODE_REVIEW.md`、`API_SEQUENCE.md`（R4 A4 路）＋ `SPEC_LEARN.md`、`SPEC_REVIEW.md`、`SPEC_CONTRACT.md`（R2）＋ `AUDIT.md`（**待补占位**）＋ `snippets/`（71 个带行号函数原文 + R3 `_INDEX.tsv`） | `decomp/R4_logic/`、`decomp/R2_{learn,review,contract}/`、`decomp/R3_modules/snippets/` | 8 + 72 |
| `artifacts/` | `fnames.txt`(233 KB) · `api_endpoints.txt`(114 条) · `api_endpoints_trackC.txt`(98 条清理版) · **`strings.tsv.gz`（2.63 MB，解压 7.2 MiB，97,844 串）** · `keyword_map.json` · `locate_keywords.txt` · `keyword_analysis.log` · `decompile.log`/`disasm.log` · `route_table.txt` · `nav_groups.txt` · `R3_split_STATS.json` · `probes/`（16 个线上只读 GET 响应）· `scripts/`（28 个复现脚本，前缀标来源）· `README.md`（**新写**：文件表 + 常用命令 + 不在这里的大文件） | `decomp/A`、`decomp/B`、`decomp/C/meta`、`decomp/R3_map`、`decomp/R3_split`、`decomp/R2_*`、`decomp/R4_audit/at.sh` | 57 |
| `slices/` | `INDEX.tsv`（75,675 函数全表，7.0 MiB）· `FUN_ID.tsv`（19,448 `_funN`↔函数）· `disasm_funs.tsv`（75,676 函数↔hasm 行）· `modules_INDEX.tsv`（129 切片文件索引）· `modules_registry.json`（8,999 Metro 模块）· `README.md`（R3 C3 原文）· `NOTE.md`（**新写**：本包只放索引、`modules/` 144MB 不入包 + 查法 + 重生命令） | `decomp/R3_split/`、`decomp/R3_map/_index.json` | 7 |
| `sync_decompiled.sh` | **重写**：旧版会把 84MB `decompiled.js` 直接拷进包；新版默认走 `assemble.sh` 只同步「能进包」的东西，`INCLUDE_BIG=1` / `--only-big` 才拷大文件 | 本轮重写 | 1 |

### 2.2 包根 `README.md` 更新

- 新增 **§2 暗号/解密结论**（6 条：无壳无加密 · JS 无自定义加密层 · 自家请求签名 v1 + `Info.plist` 硬编码
  `StudyThaiSignatureSecretIOSV1` 可复算 · 无离线词库 · OTA 无 `launchAsset` · 无解密必要）+ 一句话总结。
- 新增 **§3 交付物目录**（`decompiled/` 四个子目录逐项列出 + 体积实测 + 排除载荷表 + 大文件三种获取方式）。
- 新增 **§4 背单词与复习核心结论速览（恰好 10 行）**：职责切分 / 无 SRS / Learn 状态机 / 唯一写操作 /
  Review 四道闸门 / `due-count`=`count` / 提前复习不存在 / 本地重练轮 / drill / 配额与掌握度阈值。
- 新增 **§5 限制与未解**（13 条，分「反编译产物」「资源元数据」「分析未解·需抓包」三组；含 R4 审计**待补**说明）。
- 新增 **§8 路线分工与索引（含轮次）** 表；§7 复现命令加入 `assemble.sh`。
- 旧版「已知限制」保留在 §6 以便溯源。

### 2.3 MANIFEST 与打包

- `MANIFEST.sha256` 已由 `build_zip.sh` 重算：**446 行**，按相对路径 `LC_ALL=C sort`，排除自身。
- 打包走 `build_zip.sh`（容器内无 `zip` 命令，自动回退 Python `zipfile` DEFLATE level 6）。
- 幂等性已实测：`sh decompiled/sync_decompiled.sh` 重跑后手写说明（`decompiled/README.md`、
  `artifacts/README.md`、`logic/AUDIT.md`、`slices/NOTE.md`）保留、产物一致，zip 仍 447 条目 / 12,487,741 字节。

---

## 3. 文件清单（本轮新增 / 重写）

**新增（手写）**
```
decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/README.md              10,162 B
decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/artifacts/README.md     3,120 B
decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/slices/NOTE.md          2,162 B
decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/logic/AUDIT.md          1,112 B  ← 待补占位
decomp/R4_package/PACKAGING.md（本文件）
decomp/R4_package/assemble.sh                                              5,814 B  ← 可复现装配脚本
decomp/shared/R4_package.md
```
**重写**
```
decrypted/StudyThai.ai_1.0.16_decrypted/README.md                         15,062 B
decrypted/StudyThai.ai_1.0.16_decrypted/decompiled/sync_decompiled.sh      2,646 B
decrypted/StudyThai.ai_1.0.16_decrypted/MANIFEST.sha256                     446 行（重算）
```
**带入包的新增文件（由 `assemble.sh` 从仓库拷入，合计 162 个）**
```
decompiled/reports/   20 个  (A/B/C REPORT · shared_A..R4_logic · EVIDENCE_R2_learn/review/contract ·
                              EVIDENCE_R3_map/modules · R3_APP_MAP.md · R3_MODULES.md)
decompiled/logic/     7 md + snippets/{R2_learn 18, R2_review 11, R3_modules 43(含 _INDEX.tsv)}
decompiled/artifacts/ 14 个 + probes/ 16 + scripts/ 28
decompiled/slices/    6 个 (INDEX.tsv FUN_ID.tsv disasm_funs.tsv modules_INDEX.tsv README.md modules_registry.json)
```

**zip 条目分布（447）**：resources 232（19 个 `*.bundle` + `assets/` 80 + `Assets.car` 等）·
metadata 45（plists 34 + `inventory.*`/`app.*`/`api-endpoints.txt` 等 11）· decompiled 166
（logic 80 · artifacts 57 · reports 20 · slices 7 · `decompiled/README.md` · `sync_decompiled.sh`）·
native 2 · 包根 2（`README.md`、`MANIFEST.sha256`）= **447**。

**zip 内最大 6 个条目**：`artifacts/strings.tsv.gz` 2.51→2.51 MB（gz 已压）、`resources/Assets.car` 1.59→1.56、
`splash-background.png` 1.23→1.22、`slices/INDEX.tsv` 7.03→1.22、`slices/disasm_funs.tsv` 1.92→0.61、
`slices/FUN_ID.tsv` 1.02→0.35（总体 25.36 MiB → 11.91 MiB）。

---

## 4. 校验（可复现）

```sh
cd /var/minis/workspace/StudyThai/decrypted
python3 - <<'EOF'
import zipfile, hashlib, os
p='StudyThai.ai_1.0.16_decrypted.zip'; z=zipfile.ZipFile(p)
assert z.testzip() is None
man=z.read('StudyThai.ai_1.0.16_decrypted/MANIFEST.sha256').decode()
bad=[l for l in man.splitlines() if hashlib.sha256(z.read('StudyThai.ai_1.0.16_decrypted/'+l.split('  ',1)[1])).hexdigest()!=l.split('  ',1)[0]]
print(len(z.namelist()), os.path.getsize(p), 'mismatch', len(bad))
EOF
# -> 447 12487741 mismatch 0
```

实测输出：`testzip: None` / `entries: 447` / `bytes: 12487741` / `manifest lines: 446 mismatch: 0` /
`js|hasm in zip: []` / `dupes: 0`。

---

## 5. 待补与后续

1. **`decompiled/logic/AUDIT.md` = 待补**：R4 审计路（`decomp/R4_audit/`）与本次打包并行，打包时目录内
   只有 `at.sh`（已收入 `artifacts/scripts/R4audit_at.sh`）。产出后：
   `sh decomp/R4_package/assemble.sh && sh decrypted/build_zip.sh` 即自动补齐（幂等，不删手写说明）。
2. 大文件仍不入包：如需「一次拿走全部」，可另出 `StudyThai_artifacts_big.zip`
   （`decompiled.js.gz` 约 20MB + `disasm.hasm.gz` 约 40MB）——本轮按约束未做。
3. 后续若再出新轮次（R5+）：把报告丢进 `decomp/`，在 `assemble.sh` 里加一行 `cp1` 后重跑即可。

---

## 6. 复现命令

```sh
sh /var/minis/workspace/StudyThai/decomp/R4_package/assemble.sh   # 装配 decompiled/（幂等）
sh /var/minis/workspace/StudyThai/decrypted/build_zip.sh          # 重算 MANIFEST + 打 zip
python3 -c "import zipfile;z=zipfile.ZipFile('/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip');print(z.testzip(),len(z.namelist()))"
```
