# Study thail — StudyThai.ai iOS 1.0.16 反编译材料（仓库主入口）

> 本目录是 StudyThai.ai iOS App（`ai.studythai.mobile`，v1.0.16 / build 258）反编译项目的**全部交付物**。
> 原始 IPA **只读未改**；所有结论均可按本文件「校验方法」在本地重算。
> 目录名 `Study thail` 为历史保留（含空格），URL 写作 `decompile/Study%20thail/`。

---

## 0. 从哪开始看（3 步读法）

| 顺序 | 文件 | 是什么 | 看多久 |
|---|---|---|---|
| ① | **`FINAL_REPORT.md`** | 终版技术报告（第 5 轮整合，81 KB）。§0「三分钟结论」10 问 10 答，§4 背单词、§5 复习、§7 客户端/服务端边界 | 先读 §0（3 分钟），再按需读 §4/§5 |
| ② | **`EVIDENCE_CLOSURE.md`** | 证据链闭合校验（第 6 轮，程序化现场重算）：IPA→jsbundle→反编译→行号→结论 全链校验值、锚点断言 18/18、引文回读 3,407 条、**已知偏差清单 F1–F3**、不可闭环缺口 | 看 §0 摘要 + §4 缺口 |
| ③ | **`FINAL_DELIVERY.md`** | 终版解密包交付清单：476 条目 / 12.18 MiB、zip sha256、逐项校验命令、包内目录树 | 想用包时看 |
| ④ | `README.md`（本文件） | 目录总览 + 阅读路线 + 校验方法 + 最新同步状态 | 导航用 |
| ⑤ | `ROUNDS.md` | Round 01–06 逐轮记录（做了什么、产出在哪、commit） | 复核过程用 |
| ⑥ | `ERRATA.md` | **勘误/口径表**：zip 代次漂移、3 处行号偏差、文档间计数差异，以及「哪个数是权威」 | 发现数字打架时看 |

---

## 1. 结论速览（不变）

- **加密状态**：未加密。主二进制 `StudyThai`（Mach-O arm64）与 `React`/`hermesvm` framework 的 `LC_ENCRYPTION_INFO_64.cryptid = 0`；`main.jsbundle`（22,088,219 B）为明文 Hermes 字节码 **v96**（头 `c61fbc03c103191f`），已成功反汇编（`disasm.hasm` 2,595,303 行）+ 反编译出伪 JS（`decompiled.js` **2,123,259 行**）。
- **技术栈**：React Native 0.83.10 + Expo SDK 55 + Hermes v96 + Expo Router；业务逻辑全在 JS bundle；原生只负责音频/录音/拍照识词/请求签名。
- **词库/数据**：包内**没有**离线词库、SQLite、Realm 或加密数据；词书/学习/复习调度全部走在线 API `https://studythai.ai`。本地仅 AsyncStorage + SecureStore 缓存。
- **背单词（Learn）**：客户端纯函数状态机 `createLearnFlow`（每学 2–3 张卡 → 弹 1–2 题测验 → 错满 3 次放弃）；唯一写操作 `POST /api/study/session`（仅测验答对时逐题上报）。
- **复习（Review）**：客户端是纯消费型播放器（`GET /api/study/session/v3` 拉队列 → 本地判分 → 逐题上报 → 展示）+ 两个本地错题队列（drill carry 与 `retryRound` 本地重练轮）；**客户端不含任何 SM-2/FSRS/间隔计算，`nextReview` 只读服务端**。
- **间隔重复算法**：**只在服务端**（包内无 `easeFactor/intervalDays/srsStage/fsrs/sm2` 命中）；要拿到真实参数必须抓包或看服务端服务。
- **请求签名（已实测）**：`X-App-Signature = hex_lower( HMAC-SHA256( key = UTF-8 字节(Info.plist 里 64 字符 hex 明文，**不做 hex 解码**), msg = 11 段 canonical 串 ) )`；`GET /api/study/due-count` 实测 → **200 `{"count":0}`**。密钥硬编码在 `Info.plist["StudyThaiSignatureSecretIOSV1"]`（由 `withRequestSigningSecrets` 注入）。

---

## 2. 目录结构总览

```
decompile/Study thail/
├── README.md                  本文件：总览 / 阅读路线 / 校验方法 / 同步状态
├── ROUNDS.md                  Round 01–06 逐轮记录（含每轮 commit）
├── ERRATA.md                  勘误与口径权威表（数字打架时以此为准）
├── PUBLISH.md                 发布记录（R6 发布轮的 commit 列表、文件统计、校验值）
├── FINAL_REPORT.md            ★ 终版技术报告（= rounds/R5_report/FINAL_REPORT.md）
├── EVIDENCE_CLOSURE.md        ★ 证据链闭合校验（= rounds/R6_closure/EVIDENCE_CLOSURE.md）
├── FINAL_DELIVERY.md          ★ 终版解密包交付清单（= rounds/R5_pkg/FINAL_DELIVERY.md）
├── SHA256SUMS.txt             本目录全部文件的 sha256（README/ROUNDS/PUBLISH/SHA256SUMS 自身除外）
│
├── reports/                   各路报告与逐轮共享摘要（20 个 md）
│   ├── A_REPORT.md B_REPORT.md C_REPORT.md     第 1 轮三路报告
│   ├── A_summary.md B_summary.md C_summary.md  第 1 轮共享摘要
│   ├── R2_learn.md R2_review.md R2_contract.md 第 2 轮
│   ├── R3_map.md R3_modules.md R3_split.md     第 3 轮
│   ├── R4_logic.md R4_audit.md R4_package.md   第 4 轮
│   ├── R5_report.md R5_pkg.md R5_sig.md        第 5 轮（R5_sig.md = 原生签名逆核报告）
│   └── R6_closure.md R6_publish.md             第 6 轮
│
├── artifacts/                 A 路（Hermes 反编译）产出
│   ├── disasm.hasm.gz         Hermes 反汇编全文（解压 168,976,820 B / 2,595,303 行）
│   ├── decompiled.js.gz       hermes-dec 0.1.8 反编译伪 JS（解压 83,903,181 B / 2,123,259 行）
│   ├── strings.tsv.gz         Hermes 字符串表
│   ├── fnames.txt             函数名表（原始名 / 行号）
│   ├── api_endpoints.txt      从 JS 提取的 API 端点
│   ├── keyword_map.json       关键词定位映射
│   ├── locate_keywords.txt    关键词 + 函数定位
│   ├── decompile.log disasm.log
│   └── scripts/               可复现脚本（dump_strings.py 等 4 个）
│
├── native/                    B 路（原生 / 元数据）产出
│   ├── REPORT.md              B 路报告
│   ├── plists/                34 个 plist 转 XML + 原 JSON
│   ├── strings/               主二进制 strings、ObjC 类、Swift 反射串、i18n key
│   ├── ota/                   OTA manifest 实测抓取记录
│   ├── jsbundle_strings_hits.txt / jsbundle_strings_runs.txt
│   └── *.py                   扫描/解析脚本
│
├── decrypted/                 C 路 + R5_pkg 终版交付包
│   ├── StudyThai.ai_1.0.16_decrypted.zip    ★ 终版解密包（476 条目 / 12,766,721 B / sha256 见 ERRATA.md §1）
│   ├── MANIFEST.sha256        zip 内 475 个文件的 sha256 清单（与 zip 内容一致）
│   ├── PACKAGE_README.md      包内 README（怎么用这个包）
│   ├── verify.sh              包内一键自校验脚本
│   ├── build_zip.sh           重算 MANIFEST + 打包脚本
│   ├── C_REPORT.md            C 路报告副本
│   └── meta/                  可读 plist / inventory.csv|md / api-endpoints / app.config 等
│
└── rounds/                    逐轮原始产出（R2–R6），共 13 个子目录
    ├── R2_learn/              SPEC_LEARN.md + EVIDENCE.md + snippets/（背单词）
    ├── R2_review/             SPEC_REVIEW.md + EVIDENCE.md + snippets/（复习）
    ├── R2_contract/           SPEC_CONTRACT.md + EVIDENCE.md + probes/（API 契约/签名/存储）
    ├── R3_map/                APP_MAP.md + EVIDENCE.md + _route_table.txt + _index.json.gz
    ├── R3_modules/            MODULES.md（M1–M9 非学习模块）+ EVIDENCE.md + snippets/
    ├── R3_split/              切片索引：INDEX.tsv.gz / FUN_ID.tsv.gz / DUPES.tsv.gz / STATS.json
    ├── R4_logic/              LEARN_REVIEW_LOGIC.md + PSEUDOCODE_LEARN/REVIEW.md + API_SEQUENCE.md
    ├── R4_audit/              AUDIT.md + checks.tsv / results.tsv（82 条批校）
    ├── R4_package/            PACKAGING.md + assemble.sh（包内装配视图）
    ├── R5_report/             FINAL_REPORT.md（= 顶层 FINAL_REPORT.md）
    ├── R5_sig/                SIGNATURE_NATIVE.md + probes/ + probe_results.json + tools/
    ├── R5_pkg/                FINAL_DELIVERY.md + assemble_v3.sh + verify_zip.py + gen_delivery.py
    ├── R6_closure/            EVIDENCE_CLOSURE.md + verify_citations.py + citations.tsv.gz + verify_report.json
    └── R6_publish/            PUBLISH.md（本轮发布记录）
```

### 2.1 不入库的大文件（有意排除）

| 本地文件 | 大小 | 为什么不在仓库 | 怎么得到 |
|---|---|---|---|
| `decomp/R3_split/modules/*.txt` | 144 MB | 全 App 按模块切片原文（`INDEX.tsv` 已能定位，无需全文） | 本地跑 `decomp/R3_split/split_decompiled.py` 重生成 |
| `decrypted/StudyThai.ai_1.0.16_decrypted/`（未压缩目录） | 26 MB | 与 zip 内容等价 | 解压 `decrypted/…_decrypted.zip` 即可 |
| `decomp/A/decompiled.js`（未压缩） | 84 MB | 以 `artifacts/decompiled.js.gz` 入库（10.9 MB） | `gunzip -k artifacts/decompiled.js.gz` |
| `decomp/A/disasm.hasm`（未压缩） | 169 MB | 以 `artifacts/disasm.hasm.gz` 入库（20.6 MB） | `gunzip -k artifacts/disasm.hasm.gz` |

其余 >512 KB 的产物统一 gzip 后入库（`rounds/`、`artifacts/`），文件名后缀 `.gz`；`SHA256SUMS.txt` 里记的是**压缩后**文件的 sha256。

---

## 3. 如何回查任意结论

```bash
# 0) 先拿回两份大文件（只做一次）
gunzip -k artifacts/decompiled.js.gz        # -> decompiled.js（2,123,259 行）
gunzip -k artifacts/disasm.hasm.gz          # -> disasm.hasm（2,595,303 行）

# 1) 看某一行号附近是什么（报告里出现的所有行号都是 decompiled.js 的 1-based 行号）
sed -n '2032575,2032605p' decompiled.js

# 2) 按函数名查行号
rg -N '^2032580\t' rounds/R3_split/INDEX.tsv.gz          # 或 gunzip -c rounds/R3_split/INDEX.tsv.gz | rg
rg -N 'createLearnFlow' rounds/R3_split/INDEX.tsv.gz

# 3) 按 API 路径找引用点
rg -n "/api/study/session/v3" decompiled.js

# 4) 跑一遍证据链闭合校验（需要 decompiled.js / disasm.hasm 在位）
python3 rounds/R6_closure/verify_citations.py
```

`rounds/R6_closure/citations.tsv.gz` 是 3,407 条引文的逐条明细（文件 / md 行 / 行号 / 判定 / 实际代码行 / 上下文），`verify_report.json` 是机器可读全量结果。

---

## 4. 校验方法（30 秒跑完）

```bash
cd "decompile/Study thail"
sha256sum -c SHA256SUMS.txt | tail -3        # 期望：全部 OK、无 FAILED（不含自身/README/ROUNDS/PUBLISH；无 # 表头）

# 终版解密包（最终交付物）
sha256sum decrypted/StudyThai.ai_1.0.16_decrypted.zip
python3 -c "import zipfile;z=zipfile.ZipFile('decrypted/StudyThai.ai_1.0.16_decrypted.zip');print(len(z.namelist()), z.testzip())"
#   期望：476 条目，None；sha256 与 ERRATA.md §1 / FINAL_DELIVERY.md §2 一致
# 或在解压后的包目录里：./verify.sh
```

**校验值权威顺序（数字打架时按这个顺序取）**：

1. `SHA256SUMS.txt`（本仓库文件的 sha256，同步时现场生成）
2. `FINAL_DELIVERY.md`（zip 条目数 / 字节 / sha256）+ `EVIDENCE_CLOSURE.md`（链路各环节 sha256/md5）
3. `FINAL_REPORT.md`
4. 其余各轮报告

已发现的历史偏差（zip 三代校验值、F1–F3 行号、两份摘要的锚点计数差异）全部登记在 **`ERRATA.md`**，未在任何报告里偷偷改数。

---

## 5. 最新同步状态

| 项 | 值 |
|---|---|
| 仓库 | `https://github.com/CaoXiaoMann/iOS-APP`（分支 `main`） |
| 路径 | `decompile/Study thail/` |
| 最近一次发布 | 第 6 轮 C6「仓库最终一致性与发布」→ 见 `PUBLISH.md`（含 commit hash 列表） |
| 入库轮次 | R1（A/B/C）→ R2 → R3 → R4 → R5 → R6（共 6 轮，全量入库；`rounds/` 15 个子目录） |
| 同步脚本 | `/var/minis/workspace/StudyThai/sync_to_repo.sh`（幂等：每轮目录清空重建，>512 KB 自动 gzip，push 最多重试 5 次） |
| 本目录体积 | 66.0 MB / **415 文件**（2026-12-17 16:08 快照；同轮其它路仍在落盘时会继续增长）；`SHA256SUMS.txt` 409 行，`sha256sum -c` 全 OK |

> 更新产物后只需重跑：`bash /var/minis/workspace/StudyThai/sync_to_repo.sh "commit message"`。
> 顶层 `FINAL_REPORT.md` / `EVIDENCE_CLOSURE.md` / `FINAL_DELIVERY.md` 由脚本自动从 `decomp/R5_report` `decomp/R6_closure` `decomp/R5_pkg` 覆盖，勿手改副本。
