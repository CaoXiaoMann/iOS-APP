# R4 C4 路共享摘要 — 终版「解密包」组装

**产物**
- 包目录：`/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted/`
- zip：`/var/minis/workspace/StudyThai/decrypted/StudyThai.ai_1.0.16_decrypted.zip`
  — **12,487,741 B（11.91 MiB）/ 447 条目 / `testzip()=None`**
  — sha256 `9a28513ec9bafd03e270e54b0a02281dfa97b6109c57c22f198b2a278098ffd1`
- 记录：`decomp/R4_package/PACKAGING.md` · 装配脚本：`decomp/R4_package/assemble.sh`（幂等）

对比上一版（283 条目 / 6,700,155 B）：条目 +164，体积 +5.79 MB，全部增量在 `decompiled/`。

---

## 1. 包里现在有什么（新增/升级部分）

`decompiled/` 由占位升级为 166 个文件的实打实交付目录：

| 子目录 | 文件数 | 关键内容 |
|---|---|---|
| `decompiled/README.md` | 1 | **怎么读 hermes-dec 产物**：函数头注释形态（`// Original name:` 50,356 / `// Environment:` 25,319）、`_funN` 分派 ↔ disasm `Function #N`、行号索引三姿势、关键文件速查表、大文件获取、6 条已知坑 |
| `reports/` | 20 | A/B/C 报告 + 10 份共享摘要 + 5 份 EVIDENCE + `R3_APP_MAP.md`(80 路由/8,999 模块) + `R3_MODULES.md`(9 模块) |
| `logic/` | 8 md + 72 | `LEARN_REVIEW_LOGIC.md`·`PSEUDOCODE_LEARN.md`·`PSEUDOCODE_REVIEW.md`·`API_SEQUENCE.md`（**R4 A4 路，最终逻辑结论**）+ `SPEC_LEARN/REVIEW/CONTRACT.md` + `AUDIT.md`（**待补**）+ `snippets/` 71 个带行号函数原文 |
| `artifacts/` | 57 | `fnames.txt`、`api_endpoints.txt`(114) / `api_endpoints_trackC.txt`(98 权威)、**`strings.tsv.gz`（2.63 MB / 97,844 串，解压 7.2 MiB）**、`keyword_map.json`、`locate_keywords.txt`、`route_table.txt`、`nav_groups.txt`、`probes/`(16 个线上只读 GET 响应)、`scripts/`(28 个复现脚本)、`README.md` |
| `slices/` | 7 | `INDEX.tsv`(75,675 函数全表)、`FUN_ID.tsv`、`disasm_funs.tsv`、`modules_INDEX.tsv`(129 切片文件)、`modules_registry.json`(8,999 Metro 模块)、R3 原文 README + `NOTE.md`(裁剪说明) |
| `sync_decompiled.sh` | 1 | 重写：默认只同步能进包的；`INCLUDE_BIG=1` / `--only-big` 才拷 84MB/169MB |

**不入 zip 的大文件（README 写了三种获取方式）**：`decompiled.js` 83.9 MB、`disasm.hasm` 168.9 MB
→ 仓库 `decompile/Study thail/artifacts/{decompiled.js.gz,disasm.hasm.gz}`，或本地 `decomp/A/`，
或用包内 `artifacts/scripts/` + 原始 `main.jsbundle` 约 8 分钟重生。
`R3_split/modules/*.txt`（144.3 MB / 129 文件）同样不入包，只放 `modules_INDEX.tsv` 索引。

---

## 2. 包根 README 新增的四块（写给未来读者的入口）

1. **§2 暗号/解密结论**：无壳无加密（`cryptid=0`，明文 Hermes v96）→ 不存在「解密」；
   JS 无自定义加密层；唯一密码学用途是**自家请求签名 v1**（11 段 canonical string +
   `Info.plist` 里硬编码的 `StudyThaiSignatureSecretIOSV1` 64 hex，**可离线复算**，README 不复制密钥值）；
   无离线词库（泰文只出现在 UTF-16LE i18n 文案）；OTA `app.manifest` 无 `launchAsset`。
2. **§3 交付物目录**：四个子目录逐项 + 体积实测（decompiled 166 文件 / 15.11 MiB）+ 排除载荷表 + 大文件三路径。
3. **§4 背单词与复习核心结论速览（10 行）**：服务端给题/客户端节奏；客户端无 SRS；Learn 状态机 module 8857
   （2–3 学 + 1–2 测、错满 3 次 `removed`）；Learn 唯一写操作 `POST /api/study/session` 仅测验答对时发；
   Review 上报**四道闸门**（含 `retryRound===0`、`!isDrillRetry`）；`due-count` 消费 `count`；
   提前复习仅存 i18n 死文案；纯本地重练轮（`retryRound<3`，不重发 GET 不上报）；drill（`DRILL_MAX_RETRIES=3`）；
   配额 `403 DAILY_NEW_WORD_LIMIT_REACHED`、掌握度阈值只 20/50/80/100。
4. **§5 限制与未解（13 条）+ §8 轮次路线表**：含 `AUDIT.md` 待补说明、Assets.car 未拆、Hermes 字符串黏连、
   服务端 SRS 算法与 session 响应体未知、`slot15/slot11/slot118/slot41/slot67` 语义未展开等。

---

## 3. 一致性 / 校验

- `MANIFEST.sha256` 重算：**446 行**，zip 内逐条重算 **0 mismatch**；zip 无重复条目；`testzip()=None`。
- 幂等：`sh decompiled/sync_decompiled.sh`（内部调 `assemble.sh`）重跑后手写说明全部保留，
  产物字节一致，zip 仍 447 条目 / 12,487,741 B。
- 未动原始 IPA、`metadata/`、`resources/`、`native/`。

## 4. 待补

**`decompiled/logic/AUDIT.md`（R4 审计路）待补** —— `decomp/R4_audit/` 与本次打包并行，打包时仅有 `at.sh`
（已收入 `artifacts/scripts/R4audit_at.sh`）。产出后执行
`sh decomp/R4_package/assemble.sh && sh decrypted/build_zip.sh` 即自动补齐（幂等）。
