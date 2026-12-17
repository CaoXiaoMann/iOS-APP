# capture_checklist — 服务端 SRS 抓包/黑盒 勾选清单（第 7 轮 · B7 路）

> 配套手册：`decomp/R7_capture/SERVER_SRS_CAPTURE_PLAN.md`（§ 号对应手册章节）。
> 用法：从 §A 开始逐项打勾；任何一项打不了勾，就去手册对应节看「处理」。
> 红线复核：**脚本只发只读 GET**；写请求只来自 App 正常操作；不改 Surge 配置；凭据不入库。

---

## A. 准备（5 分钟）

- [ ] A1 设备已连 Surge 代理（同一台 iPhone）；App 已登录（能进「复习」）
- [ ] A2 Surge → HTTPS 解密(MITM) 开关已开（**只读**核验可用 `surge-cli --raw status` / `surge-cli feature get mitm`，**不要** `feature set`）
- [ ] A3 MITM 主机名列表**只**加 `studythai.ai`（无 `www.`、无多余第三方域）
- [ ] A4 CA 证书已安装（描述文件已装）
- [ ] A5 **证书完全信任已打开**（设置 → 通用 → 关于本机 → 证书信任设置）
- [ ] A6 Surge「抓包/Capture」已开，过滤 `studythai.ai`
- [ ] A7 已记下 `currentWordListId`（来自 `GET /api/study/word-lists → currentId`，或落地页 `due-count?currentWordListId=<id>` 的 URL）
- [ ] A8 已确认 App 版本（`GET /api/app/config` 或抓到的 `X-App-Version`/`X-App-Build`；包内 1.0.16/258，线上最新 1.0.17/277）
- [ ] A9 （可选）`python3 /tmp/r7/sign_probe.py --dry --path /api/study/due-count --query 'currentWordListId=test'` 能打印 canonical 11 行

## B. 抓包（一次实验 ≤3 分钟，避免 capture 超时）

- [ ] B0 起始时刻记一行 CSV：`arm=baseline`，`due_count_before` = 落地页复习卡数字
- [ ] B1 抓到 `GET /api/study/word-lists`（200，含 `currentId`）
- [ ] B2 抓到 `GET /api/study/daily-usage`（200，记录 `used/limit/remaining/canStudy/isPro/learnedToday`）
- [ ] B3 抓到 `GET /api/study/due-count?currentWordListId=<id>`（200，**`{"count":n}`**）
- [ ] B4 抓到 `GET /api/study/learned?...`（200，响应有 `entries[]`/`stats{}`/`pagination.hasMore`）
- [ ] B5 抓到 `GET /api/study/session/v3?...&mode=review...`（200）——★头号证据，响应体**完整保存**
- [ ] B6 Review 组内抓到 **≥9 条** `POST /api/study/session`（200），其中 **≥1 条 `isCorrect:false`**——★响应体（客户端不读）必须保存
- [ ] B7 抓到 `GET /api/study/session/v3?...&mode=learn...`（200）
- [ ] B8 抓到 ≥1 条 Learn 毕业的 `POST /api/study/session`（含 `senseKey` 或不含，按实际）
- [ ] B9 抓到 `PUT /api/study/suspended-words/{id}`（200）
- [ ] B10 抓到 `DELETE /api/study/suspended-words/{id}?undo=1`（200）——★★确认响应里有 **`nextReview`**
- [ ] B11 同上再做一次（同一个词）→ 用于 E4 探针扰动对照
- [ ] B12 （G4）抓到 3 次带 `questionType=...` 的 `session/v3`（`mode=focus` 或 `mode=review`，两臂统一入口）+ 3 次不带 `questionType` 的对照
- [ ] B13 （G5 可选）抓到 `POST /api/ai/conversation/chat`，流里出现 `tool-getWeakWords` 的 `tool-result`
- [ ] B14 全过程无 `403 INVALID_SIGNATURE`、无 `429`（若出现：停下来看手册 §4.4/§3.6）

## C. 导出与脱敏

- [ ] C1 导出 HAR **或** 逐条复制响应体到 `decomp/R7_capture/raw/`，按手册 §3.4 命名
- [ ] C2 原始 HAR 移出仓库：`mv *full.har /tmp/r7_full.har`
- [ ] C3 运行 §3.4 脱敏脚本 → `raw/redacted.har`（`Authorization`/`Cookie`/`Set-Cookie` → `<REDACTED>`；邮箱/手机号替换）
- [ ] C4 确认入库文件里**搜不到** `Bearer `、`studythai.ai` 之外的敏感串：`rg -n 'Bearer|eyJ' decomp/R7_capture/raw` 应为空
- [ ] C5 确认 `X-App-Signature`/`X-App-Nonce`/`X-App-Timestamp`/`X-App-Version`/`X-App-Build` **保留**（G3 要用）
- [ ] C6 抓完把 Surge MITM 关掉（恢复原状）；`rm -f /tmp/r7_full.har` 与 `/tmp/r7/probes/*`（含令牌）

## D. 后处理（脚本化，只读）

- [ ] D1 跑手册 §3.5 键树脚本 → 每个端点的**完整键树**落成 `raw/keys_<endpoint>.txt`
- [ ] D2 键树里搜索：`rg -n -i 'nextreview|interval|ease|stability|difficulty|reps|state|due|schedule|mastery|weak'`
- [ ] D3 跑手册 §3.5 的 G3 复算 → 全部 `MATCH`
- [ ] D4 填 CSV：`interval_seconds = next_review_epoch − timestamp_epoch`（毫秒 /1000，取整）
- [ ] D5 （若 MITM 不可用）跑手册 §4.2：`variant B → 200 / 401`，`variant A → 403`

## E. 黑盒实验（可与 B 并行，App 内操作；记录进 `record_template.csv`）

- [ ] E0 基线快照（`arm=baseline`：`due_count`、`learned` 全量、选定到期词 `W`）
- [ ] E1 同词答对 1 次 → 读 `nextReview`（或轮询 `due-count`，记 `note=polled`）→ 得 `interval_seconds`
- [ ] E2 连对阶梯：`arm=E2_correct2..5`（跨天就标 `pending_cross_day`，每天补 1 行）
- [ ] E3 第 k 次后故意答错 1 次（**不能用"跳过"代替答错**）→ 记 `arm=E3_wrong` 的间隔
- [ ] E4 探针扰动对照：未作答的词连续两次 suspend→undo → 两次 `nextReview` 是否相等 → `note=probe_mutates` / 无标注
- [ ] E5 两臂题型分布各 3 次 → 记 `question_type_dist`
- [ ] E6 `rg -i 'weak'` 搜全部响应；无则记负结论；有则记结构
- [ ] E7 **E4 不稳定时**：E1/E2/E3 的数值改用 `due-count` 轮询法并标 `polled`

## F. 判定与写入（手册 §7）

- [ ] F1 G1：按 §7.1 打勾（1.1/1.2/1.3/1.4/1.5）→ 结论：闭合 / 部分闭合 / 仍未闭合
- [ ] F2 G2：按 §7.2 逐键比对 6 个已知键 → 有"以外"的键就记录键+取值；全空 → 负结论闭合
- [ ] F3 G3：按 §7.3（3.1 全 MATCH 为强闭合；3.4 为中等闭合）
- [ ] F4 G4：按 §7.4（硬过滤 / 有权重 / 无权重）
- [ ] F5 G5：按 §7.5（服务端下发 / AI 工具侧部分 / 客户端本地计算负结论）
- [ ] F6 结果写进下一轮 `EVIDENCE_CLOSURE` §5 五行；引用只写脱敏 `.json`，不写 `.har`
- [ ] F7 `shared/R8_*.md` 里给出 `interval_seconds` 序列与键树摘要

---

### 一页速查：万一时间只够做 3 件事

1. **B5 + B6**（一组 review 的 `session/v3` 完整响应 + 每条 `POST /api/study/session` 的响应体）→ 决定 G1/G2。
2. **B10**（`DELETE ...?undo=1` 里的 `nextReview`）→ 直接给 SRS 一个绝对值。
3. **D3**（离线复算签名 MATCH）→ 闭掉 G3，且是最便宜的确定性证据。
