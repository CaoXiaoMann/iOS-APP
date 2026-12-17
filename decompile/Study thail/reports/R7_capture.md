# R7_capture — 第 7 轮 B7 路摘要：服务端 SRS 闭环抓包手册

> 产物：`decomp/R7_capture/SERVER_SRS_CAPTURE_PLAN.md`（手册）+ `record_template.csv`（25 列记录表）+ `capture_checklist.md`（勾选清单）+ 本摘要。
> 边界：只读上游；未改 IPA、未改 Surge 配置、**本轮未向 studythai.ai 发任何请求**（探测结果全部引用 R5 既有记录）。

## 一句话

客户端证据链已闭合，唯一缺口是**服务端 SRS 参数**；本手册给出三条可执行路径（A Surge MITM 抓包 / B 离线签名只读 GET / C 纯黑盒测量）+ 逐条判定表，用户**最少 6 步（≈15 分钟）**即可拿到闭合证据。

## 5 个缺口 → 闭合判据（一句话版）

| ID | 缺口 | 闭合判据（最强证据） |
|---|---|---|
| G1 | SRS 间隔参数表 | 响应里出现 `interval*/ease*/scheduledDays/stability/difficulty/reps/dueAt` **或** `DELETE .../undo=1` 响应里 `nextReview` 的 ≥2 个连对点（≥4 点可给参数表）+ ≥1 个答错点 |
| G2 | `session/v3` 里 SRS 字段真实取值 | 完整原始 JSON 的**全键枚举** + 每键取值（已知 6/8/4 个客户端读的键之外的都算新证据）；全空即「负结论闭合」 |
| G3 | 签名密钥与服务端一致 | **离线判据**：用包内 `Info.plist:StudyThaiSignatureSecretIOSV1` 按 variant B 复算抓到的 `X-App-Signature`，逐字节 `MATCH` |
| G4 | focus 权重 | 带/不带 `questionType` 两臂各 3 次 `session/v3`，比 `questions[].type`（**snake_case**）分布 |
| G5 | `weakWords` 是否服务端覆写 | 全部响应搜 `weak*` 键；无则负结论（客户端 `wrongList` 本地计算）；附加看 AI 工具 `tool-getWeakWords` 的 `tool-result` |

## 本轮新增的关键洞察（都是既有证据的重组，不是新抓包）

1. **`nextReview` 只在 `unsuspendWord` 的响应上**：4 处读取（`1983114`/`1983392`/`2106604`/`2106871`）全部紧跟 `DELETE /api/study/suspended-words/{id}?undo=1`（调用点 `1983106`/`1983384`/`2106596`/`2106863`）。→ **「标为已掌握 → Undo」= 一个可逆的 SRS 读数探针**，是本手册最有价值的一步。
2. **`POST /api/study/session` 的响应体客户端完全不读**（`2026417–2026490`）：只有抓包/签名 GET 才看得到 → 若服务端回传 `nextReview`/`mastery`/间隔，全在这一处。
3. **签名覆盖面不含 `Authorization`/`Cookie`**（`SPEC_CONTRACT` §4.3）→ MITM 只观察不改包**不会破签**；反过来改 body 必然破签（不要用 Map Local）。
4. **v3 响应里的 `questions[].type` 是 snake_case**（`2030459` 附近，`R6_types` §2.1），而 focus 的 `questionType` 参数是连字符名（`2032008`）→ 统计 G4 时别混两套字面量。
5. **`learned.entries[]` 极可能带 `mastery`/`suspendedAt`**：`isMastered = suspendedAt != null || mastery >= 80`（`1984883–1984898`）读的就是这两个字段 → 学习进度的量化观测点。
6. **bundle 里没有 `weakWords` 字段**，只有 AI 工具名 `tool-getWeakWords`（`1510886`，对话端点 `/api/ai/conversation/chat` `1507972`）→ G5 的"服务端口径"只可能出现在 AI 流里。
7. **纯 App UI 拿不到 `nextReview` 数值**：客户端只用 `!== null` 选 toast 文案（`1983415–1983418`/`2106871`）→ 真值必须靠抓包（A）或带令牌的只读 GET（B）；C1（`due-count` 差分）是零成本替代但分辨率受轮询周期限制（±15 min）。
8. **探针本身要检验**：suspend→undo 是否重置调度未知 → 手册 E4 对照实验（同一词连做两次、中间不作答，比 `nextReview` 是否稳定）必须先做，否则 E1–E3 的数值不可归因。

## 三条路径的执行要点（详见手册）

- **A. Surge iOS MITM**：主机名只加 `studythai.ai`；装 CA + **完全信任**（不做这步全是连接失败）；抓包 filter 该域；App 内做 1 组 Review（9 对 1 错）+ 1 组 Learn + 1 次 suspend→undo（×2）+ 3 次 focus 进出一臂；导出 HAR 或逐条复制响应体；**原始 HAR 只留 `/tmp`，入库用脱敏副本**（脱敏脚本已给，保留 `X-App-*` 头）。capture 默认 180 s 超时 → 一次实验控制在 3 分钟内。
- **B. 离线签名只读 GET**：`sign_probe.py` 会写回自身目录 → 先 `cp` 到 `/tmp/r7/`。`--variant B` 预期 `due-count → 200 {"count":0}`、`session/v3`/`word-lists → 401 请先登录`，`--variant A` → `403 INVALID_SIGNATURE`（反向对照）。带令牌版（`Authorization: Bearer`，从 HAR 取、**不打印不入库**）可拿到 `session/v3`/`learned`/`daily-usage` 完整 JSON；每臂 ≤3 次、间隔 ≥10 s，遇 `429` 停 ≥5 min。
- **C. 黑盒**：E0 基线 → E1 单位间隔 → E2 连对阶梯（5 点，可能跨天）→ E3 答错 1 次（**不能用跳过代替**）→ E4 探针扰动对照 → E5 focus 两臂 → E6 weakWords 检索。记录进 `record_template.csv`（25 列，含 `interval_seconds`/`next_review_raw`）。

## 用户最小操作（6 步，≈15 分钟）

1. Surge 开 MITM + 主机名 `studythai.ai` + 装 CA 并在「证书信任设置」里**完全信任**。
2. 开「抓包/Capture」，过滤 `studythai.ai`。
3. App 进「复习」做 1 组 10 题（9 对、**1 错**）→ 结束学习（别点重练错题）。
4. App 进「学新词」做 1 组（1–2 个词毕业）。
5. 「已学单词」页对一个词 **标为已掌握 → 立刻 Undo**，做 2 次（★拿到 `nextReview`）。
6. 导出 HAR / 逐条复制响应体 → 放 `decomp/R7_capture/raw/` 按 §3.4 命名 → 跑手册 §3.5 的键树与签名复算脚本。

可选：7）连进 3 次「专项练习」只进不退（G4）；8）问 AI 助教「我的薄弱词」（G5）。

## 红线（复述给用户的部分）

- 脚本化探测**只发只读 GET**；所有 `POST/PUT/DELETE` 都由 App 自己产生（用户正常使用）。
- 不改 Surge 配置/规则/模块；不 `reload`/`restart-engine`；只点 UI 开关。
- 凭据（`Authorization`/`Cookie`）、密钥（`Info.plist` 里的 64 hex）**不进报告、不进 CSV、不进仓库**；原始 HAR 删掉。
- 抓完把 MITM 关掉恢复原状。

## 时间与成本

| 阶段 | 耗时 |
|---|---|
| Surge 配置（含装证书） | 5 min |
| 抓包（步骤 3–5） | 6–8 min |
| 导出 + 脱敏 + 键树脚本 | 3 min |
| 黑盒 E0/E1/E4/E5/E6 | 当天可完成（~12 min）；E2/E3 视服务端间隔可能跨天 |

## 待补（下一轮可直接接）

- 若抓包后 G1 仍无字段级证据：把 `interval_seconds` 序列写成表，按"倍增/等差/常量/封顶"四选一给结论，标 `部分闭合（可复刻）`。
- 若 `nextReview` 是 ISO 串：注意时区（Z = UTC），算间隔用 epoch 毫秒，不要求本地时间解析。
- 若线上 App 已升到 1.0.17/277（`/api/app/config` 显示），G3 复算要用**抓到的** `X-App-Version`/`X-App-Build`（手册脚本已按抓包头取值）。
