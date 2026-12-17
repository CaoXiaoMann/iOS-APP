# ERRATA — 勘误与口径权威表

> 本项目跨 6 轮、多路并行产出，同一事实在不同报告里可能存在**历史值**。本表登记所有已知偏差与该信哪个数，**不改动原报告中的历史记录**（除已回改项外），避免「数字被悄悄改掉」。
> 维护：第 6 轮 C6 路（仓库最终一致性 & 发布）。快照时间：2026-12-17 15:58 LCL。

---

## 1. 终版解密包 zip：三代校验值（必须带测量时间）

| 代次 | 生成方 | 字节 | 条目 | sha256 | 记录处 |
|---|---|---:|---:|---|---|
| 第 1 代 | C 路 `build_zip.sh` | 6,700,155 | 283 | `775d6eb5fdf27928ba95f0deb65471350f4d3218bf1447cb0728f6d37ee9d306` | `reports/C_REPORT.md`、`reports/C_summary.md`（历史事实）、`FINAL_REPORT.md` 旧版 §1.3（已改为「以 FINAL_DELIVERY 为准」） |
| 第 2 代 | R4 `assemble.sh` | 12,487,741 | 447 | `9a28513ec9bafd03e270e54b0a02281dfa97b6109c57c22f198b2a278098ffd1` | `rounds/R4_package/PACKAGING.md`、`reports/R4_package.md`、历史 commit 说明 |
| 第 3 代 | R5_pkg 首次装配 | 12,761,103 | 474 | `3cd6cb97038a3867ddf396c3862e16c6391a20b02379ddafc2b46f7d3c319de1` | `rounds/R6_closure/EVIDENCE_CLOSURE.md` §4.3（该时刻实测）、`reports/R6_closure.md` |
| **第 4 代（终版，当前交付）** | R5_pkg 重封版 | **12,766,721** | **476** | **`ff658c071f9e13a280e9bf96a76e67e37223711a84840065465738f70d585f80`** | **`FINAL_DELIVERY.md`（权威）**、`decrypted/MANIFEST.sha256`、本仓库 `SHA256SUMS.txt` |

**口径**：交付以**第 4 代**为准 —— `FINAL_DELIVERY.md` §2 与仓库根 `SHA256SUMS.txt` 里的 `decrypted/StudyThai.ai_1.0.16_decrypted.zip` 行。任何静态报告里的 zip 校验值都必须标注测量时刻；zip 每次重打包 sha256 必变（包内 `MANIFEST.sha256` 会被重算）。

**C6 独立复核（2026-12-17 15:57 LCL，仓库内文件）**：
`sha256sum decrypted/StudyThai.ai_1.0.16_decrypted.zip` → `ff658c07…5f80`；
`zipfile` 条目 **476**、`testzip()` → `None`；
包内 `MANIFEST.sha256` 475 行 → 逐条比对 **0 mismatch / 0 missing**。

---

## 2. 行号偏差 F1–F3（A6 证据链闭合校验发现）

| # | 对象 | 被写成 | 应为 / 实际 | 出处 | 状态 |
|---|---|---|---|---|---|
| F1 | `DRILL_MAX_RETRIES = 3` | `1462543` | **`1462554`**（`r0 = 3`；`1462555 = var _closure1_slot6 = r0`；1462543 是 `var _closure1_slot0 = r0;`） | `rounds/R2_review/SPEC_REVIEW.md:294`、`rounds/R4_logic/PSEUDOCODE_REVIEW.md:262` | 已回改（commit `0f9ae48` 带入修正版） |
| F2 | `1462542` 被挂到 `DRILL_MAX_RETRIES` | `1462542` | **`1462542 = REVIEW_SIZE_OPTIONS`（`r0 = ['10','15','20']`）**；三连值各自归属：1462542=REVIEW_SIZE_OPTIONS、1462546=REVIEW_MODE_OPTIONS、1462554=DRILL_MAX_RETRIES | `rounds/R4_audit/AUDIT.md #25`、`rounds/R2_review/EVIDENCE.md E7.1`（区间起点） | 已加注 |
| F3 | `REQUEST_SIGNATURE_HEADERS` @`799166` | `799166` | 该行无 canonical 命中；符号导出名在别处（`799453` 头表命中） | `rounds/R4_audit/AUDIT.md`、`rounds/R2_contract/*` | 已登记为已知偏差（A6 判定 FAIL，不影响结论：签名头表 `X-App-Signature` 经 `R5_sig` 实机 200 验证） |

补充：A6 报告自身的锚点计数为 **22 PASS / 3 FAIL**（最新版 `EVIDENCE_CLOSURE.md`，生成 15:48:23）。

---

## 3. 文档之间的计数差异（以谁为准）

| 项 | 一处写 | 另一处写 | 以谁为准 |
|---|---|---|---|
| 锚点行号断言 | `reports/R6_closure.md`：**23 PASS / 2 FAIL** | `EVIDENCE_CLOSURE.md`：**22 PASS / 3 FAIL** | **`EVIDENCE_CLOSURE.md`**（脚本 `verify_citations.py` 现场输出的最新版；差异来自 F3 的 `REQUEST_SIGNATURE_HEADERS@799166` 被升级为 FAIL） |
| MISS-TOKEN | `reports/R6_closure.md`：「MISS-TOKEN 406」 | `EVIDENCE_CLOSURE.md`：**MISS-TOKEN 719 次 / 去重 406 个行号** | 两者不矛盾：**719 是引用次数，406 是去重行号数**；以 `EVIDENCE_CLOSURE.md` §3/§4.2 表述为准 |
| zip 校验值 | 见 §1 四代 | — | 第 4 代（`ff658c07…`） |
| `FIXUPS.md`（工作区）「终版应为 12,487,741 B / 447 条目」 | 第 2 代 | — | 已过期；以 `FINAL_DELIVERY.md` 为准 |

---

## 4. 校验值留白（已由 A6 补记）

- `main.jsbundle`：md5 `3b60bd9e631f9be2cd1cc1e306481056`、sha256 `b2d8a4d78f0259f20c9ca5f02b042d27f8026f22ccc6ebc22589a2359c03ca3e`（A/B/C 三路报告只记了 22,088,219 B）。
- `disasm.hasm`：2,595,303 行（与 A 报告一致，A6 复核确认）。

---

## 5. 不变式（任何一轮都不许违反）

| 不变式 | 值 | 复核方式 |
|---|---|---|
| 原始 IPA 未被修改 | 27,678,533 B，sha256 `66bebaa18f2ceeb90f25666614e3b2c6c90c467bd571def806d821a76c24a192` | `sha256sum <原始 IPA>`（只读副本在 `/var/minis/attachments/uploads/`） |
| 反编译产物 | `decompiled.js` md5 `a1d76d8433daeadabe4090eb2214b82d` / 2,123,259 行；`disasm.hasm` md5 `a4a21c6ab54725f522340100a274588e` / 2,595,303 行 | `md5sum` + `wc -l`（先 `gunzip -k`） |
| 行号口径 | 所有报告行号 = `decompiled.js` 1-based 行号（除非注明 `disasm.hasm` 函数号/行号） | `sed -n 'Np' decompiled.js` |
| 结论口径 | 客户端**无**间隔重复算法；`isMastered = suspendedAt != null \|\| mastery >= 80`；签名 `hex_lower(HMAC-SHA256)`、密钥为 Info.plist 明文 UTF-8 字节 | 见 `EVIDENCE_CLOSURE.md` 锚点表 |
