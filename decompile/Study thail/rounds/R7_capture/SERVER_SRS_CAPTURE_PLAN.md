# SERVER_SRS_CAPTURE_PLAN — 服务端 SRS 闭环抓包 / 黑盒测量手册

> 第 7 轮 · **B7 路**（抓包手册）。生成时间：2026-12-17 16:44 (+08:00)。
> 上游依据（全部只读引用，未改动）：`decomp/R5_report/FINAL_REPORT.md` §5 / §7 / §8、`decomp/R4_logic/{LEARN_REVIEW_LOGIC.md,API_SEQUENCE.md,PSEUDOCODE_REVIEW.md}`、`decomp/R2_contract/SPEC_CONTRACT.md` §4（签名）、`decomp/R5_sig/{SIGNATURE_NATIVE.md,sign_probe.py,probe_results.json}`、`decomp/R6_closure/EVIDENCE_CLOSURE.md` §5、`decomp/R6_types/QUESTION_TYPES.md`。
> 行号均指 `decomp/A/decompiled.js`（1-based，2,123,259 行）。本手册**不改原 IPA、不改 Surge 配置、不发写请求**；方案里所有脚本化探测都是**只读 GET**。

---

## 0. 一页速览（先看这一节就够了）

**现状**：客户端证据链已闭合（IPA→jsbundle→decompiled.js→行号→结论），唯一缺口是**服务端 SRS 调度参数**（`EVIDENCE_CLOSURE.md` §5 表）。客户端**没有**任何 SRS：`easeFactor/interval*/repetitions/srsStage/boxLevel/nextReviewAt/fsrs/sm2` 全量 0 命中（`FINAL_REPORT` §7.2）。所以必须让**网络或行为**把服务端的值吐出来。

**三条路径，按性价比排序**：

| 路径 | 做什么 | 拿到什么 | 耗时 | 是否需要用户 |
|---|---|---|---|---|
| **A. Surge iOS MITM** | 解密 `studythai.ai` HTTPS，在 App 里做 1 次 Learn 会话 + ≥3 次 Review 会话，导出 HAR/响应体 | `session/v3`、`POST session`、`due-count`、`learned`、`DELETE undo` 的**完整原始 JSON**（含客户端不读的字段） | 10–15 min | 需要在手机上装证书 + 操作 App |
| **B. 离线签名 + 只读 GET** | 用 `R5_sig/sign_probe.py` 的 variant B 签名器自己发 GET（无凭据 200/401 已实测） | 不登录时：`due-count → {"count":0}`；登录后（需会话令牌）：`session/v3`、`learned`、`daily-usage` 完整响应，可**脚本化、可重复** | 3 min 起 | 需要用户提供一次会话令牌（或从 A 的抓包头里直接取） |
| **C. 纯黑盒测量** | 不抓包：在 App 里同一词「连对 N 次 / 中间答错 1 次」，每次之后读 `due-count`、`learned`，**并利用 `DELETE .../undo=1` 响应里唯一外露的 `nextReview`** 反推间隔 | 间隔阶梯（第 n 次答对 → 下次到期时刻）、答错回退、上限、探针干扰检验 | 每点 1–2 min，跨天更准 | 需要用户在 App 里按表操作 |

**最短路径（推荐给用户的最小操作，6 步；逐条版见 §6，勾选版见 `capture_checklist.md`）**：

1. Surge 打开 HTTPS 解密（MITM）+ 主机名加 `studythai.ai`，装 CA 并在「证书信任设置」里**完全信任**。
2. 打开 Surge「抓包/Capture」，只筛 `studythai.ai`。
3. StudyThai App 里进「复习」做 1 组（10 题，9 对 + **故意错 1 题**）→ 结束学习（别点「重练错题」）。
4. 再进「学新词」做 1 组（学到 1–2 个词毕业）。
5. 「已学单词」页对刚学的词：**标为已掌握 → 立刻 Undo**（做 2 次）——这一步的响应带 `nextReview`，是唯一直接外露的 SRS 值。
6. 把抓包导出（HAR 或逐条复制响应体）放到 `decomp/R7_capture/raw/`，命名见 §3.4（原始 HAR 只留 `/tmp`）。

**拿到抓包后**：按 §7 的判定表逐行打勾，即可把 5 个缺口标为「闭合 / 部分闭合 / 仍未闭合」。

---

## 1. 目标：5 个缺口（G1–G5）与「闭合」的客观判据

| ID | 缺口 | 为什么客户端闭不了（既有证据） | 本手册的闭合判据（客观、可判定） |
|---|---|---|---|
| **G1** | 服务端 **SRS 间隔参数表**（首次间隔、乘数/ease、答错 lapse、上限） | `decompiled.js` 无任何间隔计算常量；`86400000/86400` 6 处全无关（`FINAL_REPORT` §7.2 表） | 见 §7.1：抓到任一处**具体间隔数值**（ISO 日期差 / `interval*`·`scheduledDays`·`stability` 字段）**或**黑盒得到 ≥4 个连续「答对」点的 `nextReview` 差值与 ≥1 个「答错」点 |
| **G2** | `GET /api/study/session/v3` 响应里 **SRS 字段的真实取值** | 客户端只透传/展示：`session/v3` 只读 `session/questions/questionMeta/wordEntries/vocabulary/audioIndex/meta/message`（`LEARN_REVIEW_LOGIC` §11，`API_SEQUENCE` §2），且全文件无 `nextReviewAt` 等字段 | 见 §7.2：拿到**完整原始 JSON**（不是客户端渲染后的字段子集），逐 key 枚举 `session{}`/`questions[]`/`questionMeta{}`/`wordEntries{}`/`meta{}` 的**全部键**，并对任何日期/数字字段给出取值 |
| **G3** | **签名密钥与服务端是否同一把** | 客户端常量在包内（`Info.plist: StudyThaiSignatureSecretIOSV1`），但"服务端是否同密钥"本地不可判 | 见 §7.3：**离线判据**——从抓包取任一条已签名请求的 11 段 canonical 输入（method/path/query/ts/nonce/bodyHash/platform/version/build/keyId），用包内密钥按 variant B 复算 HMAC-SHA256 小写 hex，与抓到的 `X-App-Signature` **逐字节相等** ⇒ 同一把密钥 + 同一算法（已由 R5 的 200/401 侧证） |
| **G4** | `questionType=focus` 的**服务端权重** | 客户端只把路由参数拼进 query（`2024015–2024020`、`2024026–2030`）；`mode==='focus'` 只用于标题文案（`2023964–2024003`）；6 个 `questionTypes.*` 只是 focus 入口的营销分类（`R6_types` §2.1） | 见 §7.4：同一账号、同一词书、**同一天内**做 A/B 两臂（带 `questionType` vs 不带）各 ≥3 次 `session/v3`，统计 `questions[].type` 分布差异；若带参数时目标题型占比显著升高（或 100%）→ 权重存在；若与不带参数统计一致 → 无权重（仅过滤/排序） |
| **G5** | 汇总页 **`weakWords`** 是否服务端覆写 | 客户端 `wrongList` 是**本地**错题队列（`2028280–2028418` 跳过压入、`2027256–2027284` 过滤、`2027774–2027863` 本地重练轮）；bundle 内 **没有** `weakWords` 字段，只有 AI 工具名 `tool-getWeakWords`（`1510886`，AI 对话 `/api/ai/conversation/chat` `1507972`） | 见 §7.5：① 抓包全部响应里搜 `weak`/`weakWords`/`weak_words` 键；② 若有 → 记录结构与取值（服务端覆写成立）；③ 若无 → 判定「客户端本地计算，无服务端覆写」；④ 附加：让 AI 助教答一次"我的薄弱词"，抓 `tool-getWeakWords` 的 `tool-result`，看服务端给的薄弱词口径（含不含 mastery/次数） |

> 备注：G5 的措辞在第 6 轮报告里被写成了「汇总页 `n`」（`EVIDENCE_CLOSURE.md` §5 / `R6_publish/ROUNDS.md` 同处的字符已被替换），本手册统一按**原始语义 `weakWords`** 处理。bundle 侧确证：客户端**没有**这个字段名（`rg -n "weakWords" decompiled.js` 仅命中 `'tool-getWeakWords'` 一处字符串）。

---

## 2. 已确证的前置事实（执行抓包时直接引用，不用再验）

### 2.1 服务端与传输面

| 事实 | 值 | 证据 |
|---|---|---|
| 域名 / 协议 | `https://studythai.ai`，Cloudflare + Next.js（App Router），响应头含 `cf-ray`、`vary: rsc, next-router-state-tree…` | `SPEC_CONTRACT` §5 判定；`R5_sig/SIGNATURE_NATIVE.md` §3 |
| 必须签名 | `/api/study/*` 全部强制签名 + 会话；未签名一律 `403 MISSING_SIGNATURE_HEADERS`（探测 04–08） | `SPEC_CONTRACT` §5 |
| 免签路由（可白抓） | `/api/health`、`/api/app/config`、`/api/auth/*`、`/api/auth/get-session` 等（完整清单 `799472`） | `SPEC_CONTRACT` §4.4 |
| 强制签名白名单 | `['/api/thai/transcribe','/api/tts','/api/leaderboard']`（`799467`） | `SPEC_CONTRACT` §4.4 |
| 时间窗 / nonce | `SIGNATURE_TIMESTAMP_WINDOW_MS=300000`、`SIGNATURE_NONCE_TTL_SEC=600`（`799457/799459`） | `SPEC_CONTRACT` §4.1 |
| 重试 | `403` 且 `code ∈ {TIMESTAMP_EXPIRED, INVALID_SIGNATURE, MISSING_SIGNATURE_HEADERS}` → 重签重放一次（`799465`、`931601–931800`） | `SPEC_CONTRACT` §4.5 |
| 限流 | `429` 有独立分支（`2024565–2024567`）→ **探测要限速**（≥1 s/请求） | `API_SEQUENCE` §2 异常分支表 |

### 2.2 签名（已实测确证：variant B）

```
secret  = Info.plist["StudyThaiSignatureSecretIOSV1"]  // 64 个 hex 字符本身，★不做 hex 解码，★不要抄到任何报告/提交里
canonical = '\n'.join([
  'v1', METHOD.toUpperCase(), pathname, canonicalQuery,
  str(ts_ms), nonce_24hex, bodyHashHex_lower,
  'ios', '1.0.16', '258', 'ios:v1' ])
sig = lower_hex( HMAC-SHA256( key = secret.encode('utf-8'), msg = canonical.encode('utf-8') ) )
```
- 实测：`GET /api/study/due-count?currentWordListId=test` → **200 `{"count":0}`**；`GET /api/study/word-lists` → **401 `{"error":"请先登录","code":"UNAUTHORIZED"}`**（签名过、卡在鉴权）；候选 A/C（hex 解码密钥 / base64）→ 403 `INVALID_SIGNATURE`。见 `R5_sig/SIGNATURE_NATIVE.md` §1/§3、`R5_sig/probe_results.json`。
- `canonicalQuery`：`URLSearchParams` 条目按 (key, value) 纯 `<` 升序后 `toString()`（`798983–799106`）。
- 头清单（抓包核对用）：`X-App-Signature`、`X-App-Signature-Version: v1`、`X-App-Timestamp`、`X-App-Nonce`、`X-App-Platform: ios`、`X-Platform: ios`、`X-App-Version: 1.0.16`、`X-App-Build: 258`、`X-Build-Number: 258`、`X-App-Key-Id: ios:v1`、`X-App-Request-Source: ai-fetch`、`X-App-Signer-State: signed`（`SPEC_CONTRACT` §4.3，`799989–800041`）。
- ★**签名覆盖面**：只覆盖 method / pathname / query / ts / nonce / bodyHash / platform / version / build / keyId，**不含 `Authorization`、`Cookie`、`User-Agent` 等头**。→ 用 MITM 只观察不改包 **不会破签**；反之改 body 必然破签（`FINAL_REPORT` §8.2 D）。
- 原生实现 = `CryptoKit.HMAC<SHA256>` + `String(format:"%02x")`（`SIGNATURE_NATIVE.md` §2.4/§2.5）；`sha256Hex` 在原生符号表未定位（标未确证，但不影响 GET 空 body 场景）。

### 2.3 要抓的端点（Learn / Review 全链路）

| # | 方法 + 路径 | query / body | 为什么值得抓 | 行号 |
|---|---|---|---|---|
| 1 | `GET /api/study/session/v3` | `questionType?`、`wordListId?`、`mode=learn\|review\|focus\|daily`、`locale`、`reviewWriting=0?`、`reviewSize=10\|15\|20`、`reviewMode=normal\|drill`（仅 review）、`learnOrder=sequential\|shuffle`（仅 learn）、`currentWordListId`（自动注入） | ★**G2 主战场**：响应里"客户端不读的字段"才是 SRS 可能藏身处 | 拼装 `2024006–2024040` / `2024137–2024179`；调用 `2024182–2024250` |
| 2 | `POST /api/study/session` | Learn 毕业：`{sessionId, globalWordId, isCorrect, timeSpent, senseKey?}`；Review/focus/daily：`{sessionId, globalWordId, isCorrect, timeSpent, isNewWord, senseKey?}` | ★**响应体客户端完全不读**（只 await）→ 只有抓包/curl 才看得到；很可能回传 `nextReview`/`mastery`/间隔 | 体/调用 `2026680–2026705`、`2026395–2026414`；不消费 `2026417–2026490` |
| 3 | `GET /api/study/due-count` | `currentWordListId`（自动注入） | G1 黑盒的**最便宜侧信道**：只回 `count` | 路径 `2022908`、字段 `2022924` |
| 4 | `GET /api/study/learned` | `filter`/`page`/`limit`（全部 `String()`） | 响应 `entries[]`/`stats{}`/`pagination.hasMore`；条目里已确认有 `id`、`mastery`、`suspendedAt` 类字段（`isMastered` 读 `suspendedAt`+`mastery>=80`，`1984887–1984893`） | 拼接 `1982097`；消费 `1982140–1982158` |
| 5 | `DELETE /api/study/suspended-words/{id}?undo=1` | `undo=1`（来自 `{undo:true}`） | ★★**全 bundle 唯一外露的 `nextReview`**（4 处读取 `1983114`/`1983392`/`2106604`/`2106871`，**全部**在 `unsuspendWord` 的响应上；调用 `1984956–1984986`） | 调用点 `1983106`、`1983384`、`2106596`、`2106863`（紧随其后的 4 处 `nextReview` 读取：`1983114`/`1983392`/`2106604`/`2106871`） | `1984956–1984986` |
| 6 | `PUT /api/study/suspended-words/{id}` | 无 body | 与 5 成对：suspend → Undo = **可逆探针**（不改变长期状态，见 §5.4 对照实验） | `1984944–1984954`、`1985113–1985124`；会话内调用 `2027287–2027420` |
| 7 | `GET /api/study/daily-usage` | —— | 配额/重置时刻（`U15`）；`used/limit/remaining/canStudy/isPro/learnedToday` | `949655`、`950060–950130` |
| 8 | `GET /api/study/word-lists` | —— | 拿 `currentId`（后续 `currentWordListId` 用它） | `935047–935100` |
| 9 | `POST /api/ai/conversation/chat` | 流式（AI 助教） | G5 附加：`tool-getWeakWords`（`1510886`）的服务端 `tool-result` = 服务端"薄弱词"口径 | `1507972` |
| 10 | `GET /api/word-lists/detail?...`（`fetchWordListDetail`） | `wordListId` | 另一条到期数来源 `dueReviewCount` | `2023026` |

> 客户端**从不调用**：`/api/study/progress`、`/api/srs/*`、`/api/review/*`、`GET /api/study/suspended-words`（实测 405）——抓包时**不要**把这些端点算进预期清单（`API_SEQUENCE` §8）。

### 2.4 会话默认参数（抓包时对照 query 是否与预期一致）

| 参数 | 默认 | 证据 |
|---|---|---|
| `reviewWriting` | `true` → **不传**该参数；置假才传 `reviewWriting=0` | `1461892–1461905` / `2024144–2024152` |
| `reviewSize` | `'10'`（选项 `10/15/20`） | `1462542` / `2024161` |
| `reviewMode` | `'normal'`（`normal\|drill`） | `1462549` / `2024163` |
| `learnOrder` | `'sequential'`（`sequential\|shuffle`） | `1462393` / `2024174` |
| `questionType` | 路由参数，非空才带；focus 用连字符名（`thai-to-chinese` 等 6 个） | `2024015–2024020`；映射 `2032008`；标题用途 `2023964–2024003` |
| `suppressPaymentRequired` | `mode==='learn' \|\| (mode==='review' && !!questionType)`（只关 402 弹窗，不改 query） | `2024217–2024233` |
| 响应里 `questions[].type` | **snake_case**（如 `meaning_to_writing`），与 focus 的连字符名**不是同一套字面量** | `2030459` 附近；`R6_types` §2.1 |

---

## 3. 方案 A — Surge iOS MITM 抓包（主路径）

> 本机已有 Surge iOS skill（`/var/minis/skills/surge-ios/SKILL.md`）。它管的是**External Controller**（`surge-cli`，默认 `127.0.0.1:6170`）与 Profile/MITM/Capture 的官方语义；本手册只**读**相关状态，**不**改任何 Surge 配置（`feature set`、`set ...` 之类的写命令一律不执行）。若用户界面与本手册措辞有版本差异，以 Surge 界面实际文字为准，能力名称是稳定的：`mitm`（HTTPS 解密）、`capture`（HTTP 抓包/请求记录）、`rewrite`、`scripting`。

### 3.1 需要解密的 Host / URL 清单

**MITM 主机名（只加这一条，最小暴露面）**：
```
studythai.ai
```
（若 App 里出现别的子域，再加 `*.studythai.ai`；抓包目标只有这一个域，不要加 `api.openai.com`、`posthog.com` 等第三方——那些只会让抓包列表噪音变大，且 PostHog 事件里没有任何 SRS 字段，见 `API_SEQUENCE` §7。）

**必抓 URL（按信息量从高到低，编号越前越重要）**：

| 序 | 请求 | 最少次数 | 关键要看（响应体里的这些键） |
|---|---|---|---|
| ① | `GET /api/study/session/v3?…&mode=review&…` | ≥2（两次不同的 `reviewSize` 更好：默认 10 / 改成 20） | 顶层：`session{}`（除 `id/newWordsCount/reviewWordsCount` 外的所有键）、`questions[]`（每项除 `id/type` 外的键）、`questionMeta{}`（除 `wordId/senseKey/isNewWord/appearanceCount/learnKind/type` 外的键）、`wordEntries{}`（每词除 `thai/ipa/senses/audioUrl` 外的键）、`meta{}`（除 `hasDueReview/learnEmptyReason` 外的键）、`message`、以及**任何 ISO 时间串/Unix 毫秒数/`interval*`/`ease*`/`stability`/`difficulty`/`reps`/`state`/`due*`/`schedule*`/`mastery*` 命名** |
| ② | `POST /api/study/session` | ≥3（含 1 次 `isCorrect:false`） | **响应体**（客户端根本不读，只有抓包可见）→ 是否回传 `nextReview` / `interval` / `mastery` / `ease` 等；同时记录**请求体字段顺序**（是否真只有 `sessionId/globalWordId/isCorrect/timeSpent/isNewWord/senseKey`） |
| ③ | `DELETE /api/study/suspended-words/{id}?undo=1` | ≥2 | **`nextReview`**（唯一外露的 SRS 值，`1983114/1983392/2106604/2106871`）；顺带看有无 `mastery`/`interval`/`dueAt` |
| ④ | `PUT /api/study/suspended-words/{id}` | ≥1 | 响应体（客户端不读）→ 有无 `nextReview`/`suspendedAt`/`mastery` |
| ⑤ | `GET /api/study/due-count?currentWordListId=<id>` | 每次实验前后各 1 | 只回 `{"count":n}`（`2022924`）；用于黑盒差分 |
| ⑥ | `GET /api/study/learned?filter=all&page=1&limit=20` | ≥2 | `entries[]` 每条的全部键（已知有 `id`，**很可能有 `mastery`/`suspendedAt`/`nextReview`**）、`stats{}` 全部键、`pagination{}` |
| ⑦ | `GET /api/study/session/v3?…&mode=learn&…` | ≥1 | `questions[]`/`questionMeta[].learnKind`/`meta.learnEmptyReason`/`session.newWordsCount`；Learn 链路的 SRS 入口（首次毕业后的间隔） |
| ⑧ | `GET /api/study/session/v3?…&mode=review&questionType=thai-to-chinese&…` | ≥3（G4） | 与不带 `questionType` 的臂对比 `questions[].type` 分布（注意 type 是 snake_case，见 §2.4） |
| ⑨ | `GET /api/study/daily-usage` | ≥1 | 是否含重置时刻字段（`U15`）；`used/limit/remaining/canStudy/isPro/learnedToday` |
| ⑩ | `POST /api/ai/conversation/chat`（AI 助教，可选） | 1 | 流里 `tool-getWeakWords` 的 `tool-result`（G5 附加证据；`1510886`/`1507972`） |

> ★抓包时**一定要看响应原始全文**（不是 App 渲染结果）。客户端只读哪些字段已在 `LEARN_REVIEW_LOGIC.md` §11 列全；**凡是那张表以外的键，都是本轮的新证据**。

### 3.2 Surge 侧准备（一次性，约 5 分钟；全部在 Surge App UI 内完成）

1. **打开 HTTPS 解密（MITM）**：Surge 首页/设置 → 「HTTPS 解密 / MITM」→ 打开开关。
   - 若希望先确认状态（只读，不改）：`surge-cli --raw status`、`surge-cli feature get mitm`（`feature get` 是读；**不要**执行 `feature set mitm on`——那会改配置，本手册要求用户自己在 UI 里点）。
2. **主机名列表**：在 MITM 设置里加 `studythai.ai`（仅此一条即可）。
3. **安装并信任 CA 证书**：
   - Surge → 「HTTPS 解密」→「安装 CA 证书 / 生成并导出 CA 证书」→ 允许下载描述文件；
   - iOS 设置 → 已下载描述文件 → 安装；
   - iOS 设置 → 通用 → 关于本机 → **证书信任设置** → 打开对 Surge CA 的「完全信任」（这一步不做，抓到的都是 TLS 握手失败/连接中断）。
4. **打开 HTTP 抓包（Capture）**：Surge 里开启「捕获 / Capture / 请求记录」开关（对应环境键 `Replica`，见 skill 的 `command-reference.md` §4）。抓包列表里按域名过滤 `studythai.ai`。
   - 会话参数默认：`sizeLimit 52428800`、`requestCountLimit 100`、`timeLimit 180s`（`ReplicaSessionParameters`）；**一次实验（一组 Review + 一次 suspend/undo）就能把需要的东西全抓完，不用延长时限**。
5. **可选（只读）核验 MITM 是否生效**：`surge-cli --raw logbook 50`（iOS 可用）看是否有 `studythai.ai` 的解密记录；或抓包列表里能看到 `GET /api/study/...` 明文路径即为生效。
6. **不要做**：不改 Rewrite/Scripting/模块，不加任何 Map Local（改写 body 会直接破签，`FINAL_REPORT` §8.2 D）；不切 Profile；不 `reload`/`restart-engine`（skill 明确：这些属于有副作用的操作）。

### 3.3 用户操作脚本（最短路径，全程 10–15 分钟）

> 前提：已登录、有订阅或至少有可学的词书；网络走 Surge 代理；抓包开关已开。

| 步 | 在 App 里做什么 | 会产生的请求（抓包应看到） | 说明 |
|---|---|---|---|
| 1 | 冷启动 App，进「学习/首页」 | `GET /api/study/word-lists`、`GET /api/study/daily-usage`、`GET /api/study/due-count?currentWordListId=<id>` | 记下 `<id>`（后面黑盒/curl 要用） |
| 2 | 进「已学单词」页（若有入口） | `GET /api/study/learned?filter=…&page=1&limit=…` | 抓 `entries[]` 全字段 |
| 3 | 进「复习」（`mode=review`，默认 `reviewSize=10`、`reviewMode=normal`、`reviewWriting` 保持默认 true） | `GET /api/study/session/v3?...&mode=review...` | ★① 这一次的响应体是头号证据 |
| 4 | 答完这一组 10 题：**前 9 题答对，故意错 1 题**（记住错的那道题的词） | 每题一次 `POST /api/study/session`（10 次） | ★② 抓 `POST` 响应体；记下 `globalWordId` |
| 5 | 组末若弹「重练错题」，选**结束学习**（不要点重练，避免多出 `session/v3` 重发） | 无 / 或一次 `GET session/v3?…&retryNonce=…`（若点了重练） | 若弹了也抓下来，`retryNonce` 语义是 `U7` |
| 6 | 回「复习」再开一组（同默认参数），答完 | 再来一次 ①+② | ≥2 组，用于对比 `questions[]` 顺序/题型是否稳定 |
| 7 | 进「学新词」做 1 组（`mode=learn`，`learnOrder` 默认 sequential），学到 1–2 个词毕业 | `GET session/v3?…&mode=learn…` + 毕业的 `POST /api/study/session`（`2026680–2026705`） | ★⑦ 抓 `learnKind`、`newWordsCount`、毕业后的 `nextReview`（若有） |
| 8 | 在「已学单词」页对**一个刚学过的词**做：标为已掌握 → 立刻撤销（Undo） | `PUT /api/study/suspended-words/{id}` + `DELETE /api/study/suspended-words/{id}?undo=1` | ★③ **本手册最有价值的一步**：`DELETE` 响应带 `nextReview`。做 2 次（同一个词），用于检验探针是否扰动状态（§5.4 E4） |
| 9 | （G4）把复习设置里的「专项/题型」入口用一次：进 focus 练习（`questionType=thai-to-chinese` 之类），做/不做题都可以，**重复进入 3 次** | 3 次 `GET session/v3?mode=focus&questionType=thai-to-chinese&…`（或 `mode=review&questionType=…`） | 3 个样本，看 `questions[].type` 分布是否被"钉"到目标题型 |
| 10 | （G5 可选）打开 AI 助教，问一句「我最近哪些词最薄弱？」 | `POST /api/ai/conversation/chat`（流式） | 看 `tool-getWeakWords` 的 `tool-result` |

**注意事项（照着做就不会踩坑）**
- **只在 App 里正常操作**：抓包阶段不需要任何 curl/脚本发写请求；所有 `POST/PUT/DELETE` 都来自 App 自己（这是用户正常使用，不是"改服务端数据"）。
- **脚本化探测一律只用 GET**（§4）：本手册不提供任何写端点脚本。
- **不要点「重练错题」以外的可疑入口**、不要连续快速刷「进入复习」——`429` 有限流分支（`2024565–2024567`）。
- **账号安全**：抓包会包含 `Authorization: Bearer …` 与 `Cookie`。导出文件**不要提交进仓库**；落盘前按 §3.4 脱敏；用完在 App 里正常退出登录即可（不要求主动吊销）。
- **不要在抓包期间切换网络/后台杀 App**：Surge 的 capture 会话有 `timeLimit`（默认 180 s），超时会停止记录；一次实验控制在 3 分钟内，或分批开。

### 3.4 导出与落盘（命名规范）

```
decomp/R7_capture/raw/
├── 2026-12-17T17-05_review_session_v3.json      ← ① 的完整响应体（美化后）
├── 2026-12-17T17-05_review_post_answer.json     ← ② 的响应体（或 HAR 里对应条目）
├── 2026-12-17T17-06_undo_nextreview.json        ← ③ 的响应体（含 nextReview）
├── 2026-12-17T17-08_learn_session_v3.json
├── 2026-12-17T17-10_focus_session_v3_r1..r3.json
├── 2026-12-17T17-12_learned.json
├── 2026-12-17T17-02_due_count.json
└── 2026-12-17T17-00_full.har                    ← 原始 HAR（★含凭据，见下）
```

**两种导出方式（按 Surge iOS 版本任选其一）**：
- **HAR / 抓包导出**：抓包列表 → 分享/导出 → HAR（若该版本提供）。HAR 里每个 entry 含 `request.headers`、`response.content.text`，可直接喂 §3.5 的脚本。
- **逐条复制**（更保险、更小）：在抓包列表里点开某条 `studythai.ai` 请求 → 复制「响应体 / Response Body」→ 存成上面命名的 `.json`；必要时再复制 URL 与请求头（用于 G3 复算签名）。

**脱敏（必做，落盘后 30 秒）**：
```bash
cd /var/minis/workspace/StudyThai/decomp/R7_capture/raw
# 1) 备份原始 HAR 到仓库外（凭据只留本地、永不入库）
mv 2026-12-17T17-00_full.har /tmp/r7_full.har
# 2) 从 HAR 生成脱敏副本：抹掉 Authorization / Cookie / Set-Cookie / 手机号 / 邮箱
python3 - <<'PY'
import json,re
h=json.load(open('/tmp/r7_full.har'))
SENS=re.compile(r'(authorization|cookie|set-cookie|x-api-key)',re.I)
for e in h['log']['entries']:
    for hd in e['request']['headers']+e['response']['headers']:
        if SENS.search(hd['name']): hd['value']='<REDACTED>'
    t=(e['response'].get('content') or {}).get('text') or ''
    t=re.sub(r'[\w.+-]+@[\w-]+\.[\w.]+','<REDACTED_EMAIL>',t)
    t=re.sub(r'\b1[3-9]\d{9}\b','<REDACTED_PHONE>',t)
    if 'content' in e['response']: e['response']['content']['text']=t
json.dump(h,open('redacted.har','w'),ensure_ascii=False,indent=1)
print('redacted.har written')
PY
```
> `.har` 里**必须**保留 `X-App-*` 头（G3 要用）与响应体；被抹掉的只有凭据类头。

### 3.5 抓包后处理（一段可跑的脚本，直接贴）

```bash
cd /var/minis/workspace/StudyThai/decomp/R7_capture
python3 - <<'PY'
import json,re,glob
API=re.compile(r'/api/(study|ai)/')
for f in ['redacted.har']:
    h=json.load(open('raw/'+f))
    for e in h['log']['entries']:
        u=e['request']['url']
        if not API.search(u): continue
        body=(e['response'].get('content') or {}).get('text') or ''
        print('='*100); print(e['request']['method'], u, '->', e['response']['status'], len(body),'B')
        try:
            j=json.loads(body)
        except Exception:
            print('  (非 JSON / 流式) head:', body[:300].replace('\n',' ')); continue
        def keys(o,p='',d=0):
            if d>3: return
            if isinstance(o,dict):
                for k,v in o.items():
                    t=type(v).__name__
                    print('   %-52s %-8s %s' % (p+'.'+k if p else k, t, (str(v)[:70] if not isinstance(v,(dict,list)) else '')))
                    keys(v,(p+'.'+k if p else k),d+1)
            elif isinstance(o,list) and o:
                keys(o[0],p+'[0]',d+1)
        keys(j)
PY
```
（输出 = 每个端点的**完整键树**。把 `nextReview|interval|ease|stability|difficulty|reps|state|due|schedule|mastery|weak` 这些关键词在键树里搜一遍，命中即为 G1/G2/G5 的直接证据。）

**G3 的离线复算（拿到 HAR 后 10 秒可判）**：
```bash
python3 - <<'PY'
# 用抓到的任一条 GET 的签名头 + 包内密钥复算，逐字节比对
import json,hmac,hashlib,plistlib
APP='/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/Info.plist'
secret=plistlib.load(open(APP,'rb'))['StudyThaiSignatureSecretIOSV1']   # 只在内存里用，不打印
EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
def canon(method,path,q,ts,nonce,bodyhash,ver='1.0.16',build='258',platform='ios',keyid='ios:v1'):
    return '\n'.join(['v1',method.upper(),path,q,str(ts),nonce,bodyhash or EMPTY,platform,ver,build,keyid])
h=json.load(open('raw/redacted.har'))     # 已在 decomp/R7_capture 下
for e in h['log']['entries']:
    hd={x['name'].lower():x['value'] for x in e['request']['headers']}
    if 'x-app-signature' not in hd: continue
    from urllib.parse import urlsplit,parse_qsl,urlencode
    u=urlsplit(e['request']['url'])
    q=urlencode(sorted(parse_qsl(u.query,keep_blank_values=True)))   # 等价于 URLSearchParams 排序后 toString()
    body=e['request'].get('postData',{}).get('text','')
    bh=hashlib.sha256(body.encode()).hexdigest() if body else EMPTY
    c=canon(e['request']['method'],u.path,q,hd['x-app-timestamp'],hd['x-app-nonce'],bh,
            hd.get('x-app-version','1.0.16'),hd.get('x-app-build','258'),hd.get('x-app-platform','ios'))
    mine=hmac.new(secret.encode(),c.encode(),hashlib.sha256).hexdigest()
    print(e['request']['method'],u.path,'MATCH' if mine==hd['x-app-signature'] else 'DIFF',
          hd['x-app-signature'][:12]+'…', mine[:12]+'…')
PY
```
→ 全部 `MATCH` ⇒ **G3 闭合**（服务端接受同一把包内密钥、同一算法）。若出现 `DIFF`，先查 query 排序/是否 URL 编码差异（`%20` vs `+`），再查是否有 body 被截断（`postData.text` 缺失）；`.http` 版 HAR 用 `postData.text`，若缺就按抓到的 body 字节重算。

### 3.6 方案 A 的陷阱与排错

| 症状 | 原因 | 处理 |
|---|---|---|
| App 里一直转圈 / 报网络错误，抓包列表只有 `CONNECT` 无明文 | CA 未在「证书信任设置」里完全信任，或 MITM 主机名没加 `studythai.ai` | 回 §3.2 第 3 步；确认主机名条目拼写无 `www.`、无返回车 |
| 抓到 `200` 但 body 为空 | 响应是流式（SSE，AI 对话）或已被 App 消费后不存 | 抓包列表里点开看 `response` 大小；流式就改用抓包列表的「原始数据」视图或走替代方案（§9 备选） |
| 抓到 `403 INVALID_SIGNATURE` | App 自己发的请求就一定不是这个原因；若出现，说明是由**非 App 客户端**（比如你自己 curl）发出的 | 检查 §4 的 canonical 拼装 |
| 抓到 `401 {"error":"请先登录"}` | App 掉登录态 | 在 App 里重新登录再抓 |
| 抓到 `429` | 触发限流 | 停下，等几分钟；降低操作密度 |
| 抓不到 `DELETE .../undo=1` | toast 的 Undo 有时效（`UNDO_TOAST_DURATION_MS`，`2027420` 区） | 标已掌握后**立刻**点 Undo；或在「已学单词」页取消掌握（走 `unsuspendWord`，`1983380–1983418`） |
| MITM 后 App 完全连不上（疑似证书固定） | 客户端 ATS/固定未见于静态证据，但可能 | 放弃 MITM，改走 §4（离线签名 GET）+ §5（黑盒）；或只在抓到一次后立刻关掉 MITM |

---

## 4. 方案 B — 用已逆出的签名器做「只读 GET」验证性探测

> 适用：**不想装证书**、或 MITM 被证书固定挡住、或只想把抓包里的响应**再独立复现一次**做交叉验证。
> 自限（沿用 R5 的约束并加严）：**只有 GET**、**不带 Authorization**（除非用户明确提供令牌，见 §4.3）、**不改任何服务端数据**、**≥1 s/请求**、总量 ≤10。

### 4.1 先把脚本复制到可写目录（R5_sig 是只读材料）

`sign_probe.py` 会把 `probe_results.json` 与 `probes/*.txt` 写回**自己所在目录**（`OUTDIR = dirname(__file__)`）。为了让 `decomp/R5_sig/` 保持原样：

```bash
mkdir -p /tmp/r7 && cp /var/minis/workspace/StudyThai/decomp/R5_sig/sign_probe.py /tmp/r7/sign_probe.py
```
（脚本里的 `PLIST` 是**绝对路径**，复制后仍指向 `ipa/Payload/StudyThai.app/Info.plist`，无需修改。）

### 4.2 无凭据只读探测（已知结果，用于**验证签名器仍然是当前线上算法**）

```bash
cd /tmp/r7
# ① 先 dry：只看 canonical 串与签名，不发请求（0 流量）
python3 sign_probe.py --dry --path /api/study/due-count --query 'currentWordListId=test'
# ② 只读 GET，variant B（ASCII 密钥 + 小写 hex）
python3 sign_probe.py --variant B --path /api/study/due-count --query 'currentWordListId=test'
python3 sign_probe.py --variant B --path /api/study/session/v3 --query 'mode=review&locale=zh&reviewSize=10'
python3 sign_probe.py --variant B --path /api/study/word-lists
```

**预期（与 `R5_sig/probe_results.json` 逐字一致才算"线上算法未变"）**：

| 请求 | 预期 HTTP | 预期 body | 判定 |
|---|---|---|---|
| `GET /api/study/due-count?currentWordListId=test` | **200** | `{"count":0}` | 签名通过；该端点**不强制会话**（R5 附带发现） |
| `GET /api/study/session/v3?mode=review&locale=zh&reviewSize=10` | **401** | `{"error":"请先登录"}` | 签名通过，轮子到鉴权层 |
| `GET /api/study/word-lists` | **401** | `{"error":"请先登录","code":"UNAUTHORIZED"}` | 同上 |
| 任一请求换成 `--variant A` | 403 | `{"error":"INVALID_SIGNATURE"}` | **反向对照**（证明只有 B 成立，不是"随便签都过"） |

> 若某一步返回 `403 TIMESTAMP_EXPIRED`：本机时钟偏移 > 300 s（`799457`），按 §4.4 校时重试。
> 这些探测**不能**闭合 G1/G2（无会话拿不到 `session/v3` 的数据），只能证明"签名器可用 + 线上算法未变"，为 §4.3 铺路。

### 4.3 带会话令牌的只读 GET（信息量最大，需用户授权一次）

**令牌从哪来**：方案 A 的 HAR 里任一条 `studythai.ai` 请求的 `Authorization: Bearer …` 头（或 `Cookie`）。它就是用户自己的登录态。

```bash
# 从未脱敏的 HAR 里取令牌到 shell 变量（不打印、不写进任何 md/csv）
export ST_TOKEN="$(python3 - <<'PY'
import json
h=json.load(open('/tmp/r7_full.har'))
for e in h['log']['entries']:
    for x in e['request']['headers']:
        if x['name'].lower()=='authorization' and 'Bearer' in x['value']:
            print(x['value'].split('Bearer ',1)[1].strip()); raise SystemExit
PY
)"
[ -n "$ST_TOKEN" ] && echo token-set || echo token-missing
```

```bash
python3 - <<'PY'
import importlib.util, json, os, time
spec = importlib.util.spec_from_file_location('sp', '/tmp/r7/sign_probe.py')
sp = importlib.util.module_from_spec(spec); spec.loader.exec_module(sp)
secret, ver, build = sp.load_app_meta()
WL = os.environ.get('ST_WL', 'test')            # 词书 id，从 GET /api/study/word-lists 的 currentId 取
TOKEN = os.environ['ST_TOKEN']
TARGETS = [
  ('/api/study/session/v3', [('mode','review'),('locale','zh'),('reviewSize','10'),
                             ('reviewMode','normal'),('currentWordListId',WL)]),
  ('/api/study/learned',    [('filter','all'),('page','1'),('limit','20')]),
  ('/api/study/daily-usage',[]),
  ('/api/study/word-lists', []),
  ('/api/study/due-count',  [('currentWordListId',WL)]),
]
for path, pairs in TARGETS:
    can, sig, hd, ts, nonce = sp.build_headers(secret, 'GET', path, pairs, ver, build, 'B')
    hd['Authorization'] = 'Bearer ' + TOKEN
    url, status, body = sp.do_get(path, pairs, hd, 'r7_get_' + path.strip('/').replace('/','_'))
    print(status, path, len(body), 'B')
    time.sleep(1)
PY
```
- **产物在 `/tmp/r7/probes/`（含令牌，别拷进仓库）**；需要入库的只有 `body` 里的 JSON，且先按 §3.4 的规则脱敏。
- **语义说明**：`GET /api/study/session/v3` 是**建会话**读取（App 本身就这么用），它：
  - 不写学习记录（写记录只发生在 `POST /api/study/session`）；
  - 但会在服务端产生一次会话/可能消耗随机抽取次数 → **每臂 ≤3 次、间隔 ≥10 s**，不要循环刷。
  - 若返回 `429` → 立刻停手，等 ≥5 分钟。
- 若用户**不愿提供**令牌：跳过 §4.3，只做 §4.2（验证签名）+ §5（黑盒）+ §3（抓包）。

### 4.4 时钟偏移与失败处理

| 现象 | 含义 | 处理 |
|---|---|---|
| `403 {"code":"TIMESTAMP_EXPIRED"}` | 本机与服务器时间差 > 300 s | 先 `curl -s https://studythai.ai/api/health` 取 `timestamp`（毫秒，免签）与 `date +%s%3N` 相减得 `offset`，在 canonical 里用 `ts + offset` |
| `403 {"code":"INVALID_SIGNATURE"}` | canonical 拼装/密钥形态错 | 先 `--dry` 对照 §2.2 的 11 行；确认 query 是 `URLSearchParams` 排序（key 升序，同 key 按 value 升序） |
| `403 {"code":"MISSING_SIGNATURE_HEADERS"}` | 头缺 | 确认 12 个头齐（§2.2） |
| `401 {"error":"请先登录"}` | 签名 OK，令牌缺/过期 | 重新登录 App 后再取令牌 |
| `429` | 限流 | 停止，等 ≥5 分钟；把频率降到 ≥10 s/请求 |

---

## 5. 方案 C — 黑盒测量法（不抓包）

### 5.1 可观测的 5 个「信号通道」（决定能测什么、不能测什么）

| 通道 | 无需令牌？ | 观测方式 | 能看到什么 | 证据 |
|---|---|---|---|---|
| **C1 `due-count.count`** | ✔（App UI 卡片 / 方案 B 200） | 落地页复习卡数字；或 `GET /api/study/due-count?currentWordListId=<id>` → `{count}` | 到期词**个数**的差分（±1） | `2022908` / `2022924` |
| **C2 `learned.entries[]` / `stats{}`** | ✘（要会话） | 抓包 ⑥ / 方案 B GET | 每词的 `id`、`mastery`（已确证被 `isMastered` 读，`1984887–1984893`）、`suspendedAt`（同）、以及**任何新字段**（尤其 `nextReview`/`dueAt`） | `1982140–1982158` |
| **C3 `DELETE .../undo=1` 响应的 `nextReview`** ★ | ✘（要抓包/令牌） | 抓包 ③ | **下次到期时刻的绝对值** → 直接算间隔 | `1983114`、`1983392`、`2106604`、`2106871`（4 处全在 unsuspend 响应） |
| **C4 `PUT .../suspended-words/{id}` 响应** | ✘ | 抓包 ④ | 客户端不读 → 未知结构，可能有 `nextReview`/`suspendedAt` | `1984944–1984954` |
| **C5 `session/v3` 的队列形态** | ✘ | 抓包 ① / 方案 B | `questions.length`、`questions[].type` 分布、`meta.hasDueReview`（`2028017`）、`session.reviewWordsCount/newWordsCount` | `2024387`–`2024435`、`2029151–2029170` |
| **C6 toast 文案的粗信号** | ✔（App UI） | 撤销后看 toast | `nextReview !== null` → 「已取消，会重新进入复习」；否则「已取消，这个词回到新词」（`1983415–1983418`、`2106871`） | 只判"有无下次到期"，**不给数值** |

> **诚实边界**：**只靠 App UI、零抓包零令牌**时，能拿到的只有 C1 的个数差分与 C6 的二值信号；`nextReview` 的**数值**必须走 C3（抓包或 §4.3）。所以：**G1 的最强证据 = C3 + C1 双路互证**；C2 是 G2 的字段枚举入口。

### 5.2 实验总表（E0–E6）

| 编号 | 目的（对哪个缺口） | 需要的能力 | 最少样本 | 预计耗时 |
|---|---|---|---|---|
| **E0** | 基线快照（G1/G2 的零点） | C1 + C2 | 1 | 2 min |
| **E1** | 一次答对后的 **Δ（间隔）**（G1） | C1（App only）+ C3（有抓包更佳） | 1 词 × 1 次 | 1 min + 轮询 |
| **E2** | **连对 N 次**的间隔阶梯（G1） | C1 + C3 | 1 词 × 5 次答对 | 5 min（若按天到期则需跨天） |
| **E3** | **中间答错一次**的 lapse 行为（G1） | C1 + C3 | 1 词，第 3 次答错 | 3 min |
| **E4** | **探针扰动对照**（方法学，必须做） | C3 | 1 词 × 2 次 suspend→undo | 1 min |
| **E5** | **focus 权重**（G4） | C5 | 2 臂 × 3 次 | 6 min |
| **E6** | `weakWords` 是否服务端（G5） | 抓包（AI 流）+ C2 | 1 次对话 + 全响应检索 | 3 min |

### 5.3 实验步骤（逐步照做）

**E0 基线（必做）**
1. 记 `t0`（本地时间 + epoch 毫秒）、`due-count` 值、`learned?filter=all&page=1&limit=50` 全量 JSON（或截图已学单词页）。
2. 从 `learned.entries[]` 里挑出**一个当前到期**的词 `W`（它出现在接下来 `session/v3?mode=review` 的 `questions[]` 里 → 用 `questionMeta[qid].wordId` 反查 `wordEntries[wordId].thai` 认词）。记 `word_id`、`mastery_before`、`suspended_at`。
3. 写入 CSV 第 1 行（`arm=baseline`）。

**E1 一次答对后的间隔（单点）**
1. 进复习，遇到 `W` 时**答对**。记录 `t1`（作答时刻）、`due_count_before/after`（前后各看一次落地页数字或 GET）。
2. 紧接着对 `W` 做「标为已掌握 → 立刻 Undo」（抓包 ③ / 或只看 toast 走 C6）→ 记录 `next_review_raw`。
3. 算 `interval_seconds = next_review_epoch − t1_epoch`（毫秒→秒）。写入 CSV（`arm=E1_correct1`）。
4. 若没有 C3：改为**轮询** `due-count`（每 15 min 一次，持续到 count 回升）；回升时刻 ≈ 下次到期时刻（分辨率 = 轮询周期，误差 ±15 min）。记 `note=polled`。

**E2 连对 N=5 阶梯（G1 的核心）**
1. 每次 `W` 到期进入复习 → 答对 → 立刻读 C3 / C1 → 记录。
2. 重复直到凑够 5 个「答对」点（`arm=E2_correct2..5`）。
3. **判读**：`interval_n` 序列若成倍数（如 1d→3d→7d…）→ 乘数型（SM-2 风格 `interval *= ease`）；若成等差 → 阶梯表；若出现"到顶后不再增长"→ 有 **cap**，记录该值。
4. ⚠️ 若服务端一天只让同一词到期一次（很可能：间隔 ≥1 天），**E2 天然跨天**：把这一列标成 `pending_cross_day`，每天同一时间点做一步；这不影响其余实验当天完成。

**E3 中间答错一次（lapse）**
1. 在 `W` 已连对 ≥2 次后，进入复习时**故意答错**（选错选项 / 跳过不算错，注意：`skip` 走的是另一条路径 `2028280–2028418`，**不能用跳过代替答错**）。
2. 立刻读 C3 / C1：`interval_after_wrong`。
3. 判读：若间隔回落到初始值（如回到 1 天或"今天再来一次"）→ lapse 重置；若减半 → ease 型衰减；若不变 → 答错只影响 mastery 不影响间隔。记录 `arm=E3_wrong`。

**E4 探针扰动对照（不做这一步，E1–E3 的数值就不可信）**
1. 选一个**到期词 `W2`**（不作答）。
2. 做 suspend → undo 两次（间隔 ≥30 s），读两次 C3 的 `nextReview`。
3. 判读：
   - **两次相等** ⇒ 探针不扰动调度 ⇒ E1–E3 的数值可信（把 `arm=E4_control` 记 "stable"）。
   - **两次不等 / 比预期更晚** ⇒ suspend→undo **会重置**调度 ⇒ E1–E3 必须改用 **C1 轮询法**（E1 步骤 4），并把 C3 的读数标 `note=probe_mutates`。

**E5 focus 权重（G4）**
1. 臂 A（对照）：连进 3 次普通复习（不带 `questionType`），每次记 `questions[].type` 计数（如 `thai_to_meaning:6, meaning_to_thai:3, meaning_to_writing:1`）。**每次进完立刻退出**（不答题），保持队列不变。
2. 臂 B（实验）：连进 3 次 focus 专项（`mode=focus&questionType=thai-to-chinese`，或 `mode=review&questionType=thai-to-chinese`，两臂都用同一种入口），同样记 `type` 计数 3 次。
3. 判读：
   - B 臂目标题型占比 ≈ 100%（或明显 ≥ A 臂 +30 pp）→ **权重/过滤存在**，记录占比；
   - B 臂分布与 A 臂无显著差 → **无权重**（`questionType` 仅影响标题/路由，符合客户端侧证据 `2023964–2024003`）。
4. 注意 `type` 字面量是 **snake_case**（`R6_types` §2.1；study 题型全表在 `1939015`，中文标签表在 `1763713`），别拿连字符的 `thai-to-chinese` 去统计。

**E6 weakWords（G5）**
1. 抓包全部响应（任何端点）里 `rg -i 'weak'`：找 `weakWords`/`weak_words`/`weakWordsCount` 这类键。
2. 若找到 → 记录结构（是不是带 `wordId/mastery/count`），判定"服务端覆写/服务端计算"。
3. 若找不到 → 判定"客户端本地 `wrongList`（`2028280–2028418`、`2027256–2027284`、`2027774–2027863`），无服务端覆写"。
4. 附加（唯一已知的服务端"薄弱词"口径）：AI 助教 → `POST /api/ai/conversation/chat` 的 `tool-getWeakWords`（`1510886`）`tool-result`。若返回里带 `mastery`/`wrongCount`/`lastSeen`，即使不是 `weakWords` 字段，也**说明服务端存有薄弱词指标**（可写进 G5 的"部分闭合"）。

### 5.4 记录模板（`record_template.csv` 的 25 列含义）

| 列 | 含义 | 取值示例 |
|---|---|---|
| `exp_id` | 实验编号 | `E1`、`E2`、`E3`、`E4`、`E5A`、`E5B`、`E6`、`E0` |
| `step_no` | 该实验内第几步（1 起） | `1` |
| `timestamp_local` | 本地时间（ISO） | `2026-12-17T17:05:12+08:00` |
| `timestamp_epoch_ms` | 毫秒时间戳（算间隔用） | `1797491712000` |
| `arm` | 实验臂/条件 | `baseline`/`E1_correct1`/`E2_correct2`/`E3_wrong`/`E4_control`/`E5A_plain`/`E5B_focus` |
| `word_id` | `globalWordId`（`questionMeta[qid].wordId`） | `w_9f3…` |
| `session_id` | `session.id`（有则填） | `s_…` |
| `action` | 做了什么 | `open_review`/`answer_correct`/`answer_wrong`/`suspend`/`undo`/`get_learned`/`get_due_count` |
| `endpoint` | 对应请求 | `GET /api/study/due-count` |
| `http_status` | HTTP 状态 | `200`/`401`/`403` |
| `is_correct` | 该次作答结果（仅 answer_*） | `true`/`false` |
| `time_spent_ms` | 作答耗时（`POST` body 的 `timeSpent`） | `2400` |
| `due_count_before` | 动作前 `count` | `12` |
| `due_count_after` | 动作后 `count` | `11` |
| `next_review_raw` | C3 响应里 `nextReview` 原值（字符串原样，`null` 也记） | `2026-12-18T17:00:00.000Z` |
| `next_review_local` | 换算成本地时间 | `2026-12-19 01:00:00+08:00` |
| `interval_seconds` | `next_review_epoch − timestamp_epoch`（秒） | `86400` |
| `mastery_before` / `mastery_after` | `mastery` 值（learned/wordEntry 里有则填） | `40` / `55` |
| `suspended_at` | `suspendedAt` 原值（无则空） | `null` |
| `questions_returned` | `session/v3` 的 `questions.length` | `10` |
| `question_type_dist` | `type` 计数（分号分隔） | `thai_to_meaning:6;meaning_to_thai:3` |
| `has_due_review` | `meta.hasDueReview` | `true` |
| `evidence_file` | 证据文件名（`raw/…` 或 `probes/…`） | `raw/…_undo_nextreview.json` |
| `note` | 备注（如 `polled`/`probe_mutates`/`429`） | `probe_mutates` |

> 表头已写在 `decomp/R7_capture/record_template.csv`（含 2 行示例，`exp_id` 以 `EX-` 开头，可整行删掉）。

---

## 6. 需要用户做的事（最短路径清单）

**只要 6 步（≈15 分钟），其余全是自动化后处理：**

| # | 做什么 | 注意 |
|---|---|---|
| 1 | Surge → 打开「HTTPS 解密(MITM)」→ 主机名加 `studythai.ai` → 安装 CA 描述文件 → **设置里开启完全信任** | 只加这一个主机名；不加第三方域 |
| 2 | Surge → 打开「抓包/Capture」，过滤 `studythai.ai` | capture 默认 180 s 超时，一次做完 |
| 3 | StudyThai App：进「复习」做 **1 组 10 题**（9 对 1 错）→ 结束时选「结束学习」 | 不要点「重练错题」（会多出一次 `session/v3`）；先别退出 App |
| 4 | 进「学新词」做 1 组（学到 1–2 个词毕业） | `learnOrder`/`reviewSize`/`reviewWriting`/`reviewMode` 全部保持默认 |
| 5 | 「已学单词」页对刚学的词：**标为已掌握 → 立刻 Undo**；做 2 次 | ★这一步产生全手册唯一直接外露的 `nextReview` |
| 6 | 导出抓包（HAR 或逐条复制响应体）→ 放到 `decomp/R7_capture/raw/`，按 §3.4 命名 | `.har` 含 token，**不要提交**；先按 §3.4 脱敏 |

**可选（各 1–3 分钟，能把 G4/G5 也一起闭掉）**：
- 7. 连进 3 次「专项练习（focus，选任意一个题型）」→ 每次进去就退，不用答题（G4）。
- 8. AI 助教问一句「我最近哪些词最薄弱？」（G5 附加）。

**红线（务必遵守）**：
- **脚本/探测只发只读 GET**；任何 `POST/PUT/DELETE` 都只由 App 自己产生（用户正常使用）。
- 不改服务端数据：不批删、不批量标记、不刷接口；所有探测 ≥1 s（§4.3 里 ≥10 s）。
- 不改 Surge 的配置/规则/模块，不 `reload`/`restart-engine`；只用 UI 开关 MITM 与 capture。
- **凭据不外传**：`Authorization`/`Cookie` 只留在 `/tmp` 的原始 HAR 里；入库文件必须是脱敏版；报告正文**不得**出现密钥与 token（本手册 §3.4/§4.3 的脚本都不打印它们）。
- 抓完后可把 Surge 的 MITM 关掉（回到原状），并把 `/tmp/r7_full.har` 删掉：`rm -f /tmp/r7_full.har`。

---

## 7. 「拿到抓包后怎么判」判据表（逐行打勾即出结论）

### 7.1 G1 — SRS 间隔参数表

| # | 判定条件（任一满足即算"有证据"） | 落到的证据位置 | 结论写法 |
|---|---|---|---|
| 1.1 | 任一端点响应里出现**间隔/难度类字段**：`interval`、`intervalDays`、`scheduledDays`、`ease`/`easeFactor`、`stability`、`difficulty`、`reps`/`repetitions`、`lapses`、`state`、`dueAt`/`nextReviewAt` | ① ② ③ ④ ⑥ 的完整键树（§3.5 输出） | 「服务端 SRS 参数**外露**：字段 X 取值 Y」→ **闭合** |
| 1.2 | 无字段外露，但 C3 给出 ≥2 个连续答对点的 `nextReview` → 算出 `interval_1, interval_2, …`（至少 2 点才能判"倍增/等差/常量"；≥4 点可给参数表） | `record_template.csv` 的 `interval_seconds` 列 | 「**黑盒测得**：第 n 次答对 → 间隔序列 …；无字段级证据」→ **部分闭合（可复刻）** |
| 1.3 | 只拿到 1 个点（E1） | 同上 | 「**单点**：首次间隔 ≈ X」→ **部分闭合** |
| 1.4 | 有 ≥1 个答错点（E3） | `arm=E3_wrong` | 追加 lapse 规则（重置/衰减/不变） |
| 1.5 | 出现"到顶不再增长"（同一间隔连续两次出现） | `interval_seconds` 重复 | 记录 **cap** |
| 1.6 | 一个点都没有 | — | **仍未闭合**（回 §5 做 E1） |

> **必须同时看 E4 的结论**：`E4_control=stable` 才允许把 1.2/1.3 的数字归因为"调度间隔"；否则必须用 C1 轮询法（`note=polled`）并注明"轮询分辨率 ±15 min"。

### 7.2 G2 — `session/v3` 响应里 SRS 字段的真实取值

| # | 判定条件 | 结论 |
|---|---|---|
| 2.1 | 拿到 `GET /api/study/session/v3?…mode=review…` 的**完整响应 JSON**，并用 §3.5 的键树脚本枚举出全部键 | 视为"响应结构已知" |
| 2.2 | `session{}` 出现 `id/newWordsCount/reviewWordsCount` 以外的键（尤其时间类） | 记录键 + 取值 → 新证据 |
| 2.3 | `questionMeta[].*` 出现 6 个已知键（`wordId/senseKey/isNewWord/appearanceCount/learnKind/type`）以外的键 | 记录 → 新证据（`learnKind` 值域也可在此闭合，`U4`） |
| 2.4 | `wordEntries[wordId].*` 出现 `thai/ipa/senses/audioUrl` 以外的键（**最可能藏 `mastery`/`nextReview`/`due`/`state`**） | 记录 → 新证据 |
| 2.5 | `meta{}` 出现 `hasDueReview/learnEmptyReason` 以外的键 | 记录 → 新证据 |
| 2.6 | 顶层出现未在 `LEARN_REVIEW_LOGIC` §11 表里的键 | 记录 → 新证据 |
| 2.7 | 以上"以外"全部为空 | 「服务端**未**在 v3 响应里外露任何 SRS 参数；客户端只消费派生值（与客户端侧结论一致）」→ **闭合（负结论）** |

> 判定要求：**必须给出取值**（"有哪些键 + 每键的真实值"），只写"字段很多"不算闭合。

### 7.3 G3 — 签名密钥与服务端一致性

| # | 判定条件 | 结论 |
|---|---|---|
| 3.1 | §3.5 的离线复算对**全部**抓到的已签名请求输出 `MATCH` | **闭合（强）**：客户端密钥 = 服务端接受的那把 + variant B 算法 + canonical 11 段全对 |
| 3.2 | 部分 `MATCH`（如 GET 全 MATCH、POST 有 DIFF） | 检查 body hash（`postData.text` 是否缺失/被改写）与 query 排序；把 DIFF 案例原样记下 |
| 3.3 | 全部 `DIFF` | 先核对 `X-App-Nonce`/`X-App-Timestamp` 是否被 MITM 场景下的重试替换过（同一请求重试会换 nonce/ts，需用**同一次**的头与 query 配对）；仍全 DIFF → 说明服务端接受的是别的密钥形态（回 R5 候选表复核） |
| 3.4 | 无抓包，但 §4.2 的 `--variant B` 仍 200/401、`--variant A/C` 仍 403 | **闭合（中）**：客户端算法 = 服务端接受的算法（旁证，不含密钥比对） |

### 7.4 G4 — focus 权重

| # | 判定条件 | 结论 |
|---|---|---|
| 4.1 | B 臂 `questions[].type` 全部是目标题型，A 臂是混合 | 「`questionType` **硬过滤**（只出该题型）」→ **闭合** |
| 4.2 | B 臂目标题型占比 ≥ A 臂 +30 pp，但不为 100% | 「**有权重**，占比 ≈ x%」→ **闭合** |
| 4.3 | 两臂分布无显著差（3+3 样本下差异 ≤1 题） | 「**无权重**：`questionType` 不影响出题构成」→ **闭合（负结论）** |
| 4.4 | 未抓到 focus 臂（步 9 没做） | 仍未闭合（但客户端侧已确证"只用于标题文案"`2023964–2024003`） |

### 7.5 G5 — `weakWords` 是否服务端覆写

| # | 判定条件 | 结论 |
|---|---|---|
| 5.1 | 任一响应出现 `weak*` 键（`weakWords`/`weak_words`/`weakCount`…）并带词列表 | 「**服务端下发**」→ 闭合，记录结构 |
| 5.2 | 全部响应无 `weak*` 键，但 `tool-getWeakWords` 的 `tool-result` 有内容 | 「服务端**有**薄弱词指标（AI 工具侧），但**不在** study API 里」→ **部分闭合**，记录该 tool-result 的字段 |
| 5.3 | 两者都无 | 「`weakWords` 由客户端 `wrongList` 本地计算（`2028280–2028418`/`2027256–2027284`/`2027774–2027863`），**无服务端覆写**」→ **闭合（负结论）** |

### 7.6 收尾：写回哪份报告

把本轮的判定结果写进下一轮（R8）的 `EVIDENCE_CLOSURE` §5 表：把 G1–G5 五行从「不可闭环」改成「已闭合 / 部分闭合（方式：A/B/C）/ 仍未闭合（原因）」，并在 `shared/R8_*.md` 里给出 `interval_seconds` 序列与响应键树摘要。**引用抓包时只引脱敏后的 `.json`，不引 `.har`。**

---

## 8. 风险、合规与边界

| 项 | 说明 |
|---|---|
| 只读优先 | 脚本化路径（§4）**只发 GET**。写请求只来自用户在 App 里的正常操作，不由本手册的代码发出 |
| 不批量 | 单次实验 ≤10 个业务请求；`session/v3` 每臂 ≤3 次且间隔 ≥10 s；遇 `429` 立即停 ≥5 min |
| 不破坏账号状态 | E1–E4 都是"作答 + 挂起/撤销（可逆）"；E4 专门检验挂起是否扰动调度。**不要**为了做实验去批量挂起 |
| 凭据 | 令牌/密钥不入库、不进报告、不进 CSV；原始 HAR 只留 `/tmp`；`rm -f /tmp/r7_full.har` |
| 不改 App / 不改 Surge 配置 | 不重打包、不改 `Info.plist`、不加 Rewrite/Map Local（改包即破签） |
| MITM 的法律/条款面 | 只解密**用户自己账号、自己设备**的流量；不要把 HAR 分享给第三方 |
| 时间窗 | 签名时间窗 300 s；跨时区操作时先按 §4.4 校时 |
| 失败即降级 | MITM 被挡 → 走 §4（签名 GET，需令牌）/ §5（黑盒）；不要用改包绕过 |

---

## 9. 备选与失败回退

| 若…… | 则…… |
|---|---|
| 装不了 CA / 不敢开 MITM | 只做 §4.2（无凭据 GET，验证签名器）+ §5 的 C1/C6 通道（App only）；G1 只能到"部分闭合（单点/轮询）" |
| 有令牌但不想抓包 | 全程 §4.3（签名 GET）→ 直接拿 `session/v3`/`learned` 完整 JSON（等价于 ①⑥⑦）；**C3 的 `nextReview` 需要一次 `DELETE undo`，属写端点——本手册要求这一步只用 App 做**，脚本不要做 |
| `session/v3` 只返回客户端读的字段（无新键） | G2 判"负结论闭合"；G1 继续走黑盒。**仍然有收获**：负结论也写进 R8，避免下一轮重复劳动 |
| 服务端一天只让同一词到期一次 | E2 转跨天（每天固定时刻 1 步）；当天先把 E1/E3/E4/E5/E6 做完 |
| App 版本被强制升级（`/api/app/config` 显示线上 1.0.17/277，包内 1.0.16/258） | 抓包前先 `GET /api/app/config` 记一次版本；若 App 已升级，签名 canonical 的 `appVersion/build` 会变（`1.0.17/277`），§3.5 复算时用**抓到的** `X-App-Version`/`X-App-Build` 头（脚本已这么做） |

---

## 10. 产物与引用对照

| 文件 | 内容 |
|---|---|
| `decomp/R7_capture/SERVER_SRS_CAPTURE_PLAN.md` | 本手册（§0 速览 → §7 判定表 → §9 回退） |
| `decomp/R7_capture/record_template.csv` | 黑盒实验记录表头（25 列）+ 2 行示例（`EX-` 前缀） |
| `decomp/R7_capture/capture_checklist.md` | 勾选清单（准备 / 抓包 / 导出 / 黑盒 / 收尾） |
| `decomp/shared/R7_capture.md` | 摘要（给汇总文档与下一轮引用） |
| `decomp/R7_capture/raw/`（用户产出，暂不存在） | 脱敏后的 HAR/响应体按 §3.4 命名放入 |

**引用对照（本手册结论出自哪里）**

| 本手册的说法 | 证据 |
|---|---|
| 客户端无 SRS、`nextReview` 只 4 处 | `FINAL_REPORT` §7.2 表；`1983114`/`1983392`/`2106604`/`2106871` |
| 4 处 `nextReview` 都在 `unsuspendWord`（`DELETE …?undo=1`）响应上 | `1983106`/`1983384`/`2106596`/`2106863` + 紧随其后的 `nextReview` 读取 |
| `isMastered = suspendedAt != null \|\| mastery >= 80` | `1984883–1984898` |
| `masteryLevelOf` 80/50/20 分档 | `2077208–2077241` |
| `due-count` 字段 = `count` | `2022908` / `2022924` |
| `learned` 响应 = `entries/stats/pagination.hasMore` | `1982097` / `1982140–1982158` |
| `session/v3` 参数与顺序 | `2024006–2024040`、`2024137–2024179`、调用 `2024182–2024250` |
| `POST /api/study/session` 两种 body、响应不被消费 | `2026680–2026705`、`2026395–2026414`、`2026417–2026490` |
| `meta.hasDueReview` 仅 drill 续片用 | `2028017` |
| focus 只影响标题 | `2023964–2024003`、映射 `2032008` |
| `tool-getWeakWords` / AI 对话端点 | `1510886` / `1507972` |
| 签名 variant B（ASCII 密钥 + 小写 hex）+ 实测 200/401/403 | `R5_sig/SIGNATURE_NATIVE.md` §1/§3；`R5_sig/probe_results.json` |
| 签名头 12 项 | `SPEC_CONTRACT` §4.3（`799989–800041`） |
| 免签路由清单 | `SPEC_CONTRACT` §4.4（`799472`） |
| `429` 分支 / `suppressPaymentRequired` | `2024565–2024567` / `2024217–2024233` |
| uiStore 默认（`reviewSize='10'`、`reviewMode='normal'`、`reviewWriting=true`、`learnOrder='sequential'`） | `1462542` / `1462549` / `1461892–1461905` / `1462393` |
| 服务端 Cloudflare+Next.js、免签端点实测 | `SPEC_CONTRACT` §5（探测 01b–14） |
| 5 个不可闭环缺口原文 | `R6_closure/EVIDENCE_CLOSURE.md` §5 |

**本手册未做的事（保持只读边界）**：未改 IPA/`Info.plist`；未改 Surge 任何配置（未执行 `feature set`/`set`/`reload`/`restart-engine`）；未向 `studythai.ai` 发任何请求（本轮的探测结果全部引用 R5 的既有记录）；未写任何实验数据（`record_template.csv` 只有表头 + 示例行）。
