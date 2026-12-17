# StudyThai.ai「学新词 & 复习」克隆 — 部署说明（DEPLOYMENT）

> 面向：接手部署的人。本文把**代码在哪里、怎么跑起来、怎么部署、缺什么**一次写清。
> 生成日期：2026-12-17 · 仓库：`CaoXiaoMann/iOS-APP` 分支 `main` · 目录 `decompile/Study thail/reconstructed/`

---

## 1. 链接汇总（GitHub）

> 目录名含空格，链接里是 `Study%20thail`。

| 内容 | 链接 |
|---|---|
| 仓库根 | https://github.com/CaoXiaoMann/iOS-APP |
| 克隆总目录 `reconstructed/` | https://github.com/CaoXiaoMann/iOS-APP/tree/main/decompile/Study%20thail/reconstructed |
| **HTML 原型** `prototype/` | https://github.com/CaoXiaoMann/iOS-APP/tree/main/decompile/Study%20thail/reconstructed/prototype |
| **单文件成品** `StudyThai-clone.html` | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/prototype/StudyThai-clone.html |
| └ 单文件 raw（可直接当静态页面托管） | https://raw.githubusercontent.com/CaoXiaoMann/iOS-APP/main/decompile/Study%20thail/reconstructed/prototype/StudyThai-clone.html |
| **React Native 重建源码** `rn/` | https://github.com/CaoXiaoMann/iOS-APP/tree/main/decompile/Study%20thail/reconstructed/rn |
| 界面/按钮/参数/题型**规格书** | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/UI_SPEC.md |
| **独立验收报告** | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/CLONE_VERIFICATION.md |
| 原型 README（功能/测试/mock 开关） | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/prototype/README.md |
| RN README（文件树/接入/行号对照） | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/rn/README.md |
| 克隆总目录说明 | https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/reconstructed/README.md |
| 验收截图 `verify_shots/`（23 张） | https://github.com/CaoXiaoMann/iOS-APP/tree/main/decompile/Study%20thail/reconstructed/verify_shots |

**背景资料（根目录 `decompile/Study thail/`）**
- 终版技术报告：https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/FINAL_REPORT.md
- 证据链闭合校验：https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/EVIDENCE_CLOSURE.md
- 终版解密包 zip（476 条目 / 12.77MB / sha256 `ff658c07…`）：https://github.com/CaoXiaoMann/iOS-APP/blob/main/decompile/Study%20thail/decrypted/StudyThai.ai_1.0.16_decrypted.zip
- 反编译源码（gzip）：`artifacts/decompiled.js.gz`、`artifacts/disasm.hasm.gz`
- 轮次总账：`ROUNDS.md`；勘误：`ERRATA.md`；校验清单：`SHA256SUMS.txt`

### 克隆命令

```bash
git clone https://github.com/CaoXiaoMann/iOS-APP.git
cd "iOS-APP/decompile/Study thail/reconstructed"
```

---

## 2. 交付物是什么

两个东西，二选一或都看：

| 交付物 | 是什么 | 适合 |
|---|---|---|
| `prototype/StudyThai-clone.html`（或 `prototype/index.html` + 同目录 4 个 js/css） | **零依赖 HTML 交互克隆**：手机界面，真能点——学新词（学卡→测验→反馈→完成）、复习（设置→答题→错题重练→结算）、18 种题型、空态/阻断/额度耗尽/退出确认/挂起、mock 后端 + 请求日志面板 | 演示、验收、交互参考 |
| `rn/` | **React Native (Expo Router) TSX 重建源码**：36 文件 / ~7.7 千行，app/study/{index,session}.tsx + 18 题型注册表 + 11 个题型组件 + learnFlow/reviewQueue/grading | 真正做成 App 去部署 |

说明：原 App 的 TSX 源码拿不到（Hermes 字节码 → 寄存器级伪 JS）；这是**等价重写**（行为等价），不是原码。

---

## 3. 部署 A：静态网页（最快，1 分钟）

### 方式 A1：直接发文件
把 `StudyThai-clone.html` 这一个文件发给对方，双击（或手机浏览器 / iOS 文件预览）即可打开——它把全部 JS+CSS 内联了，不需要网络。

### 方式 A2：任意静态托管
```bash
# 方式 1：用整目录（index.html 需要同目录的 core.js/mock-api.js/questions.js/app.js/styles.css）
npx serve prototype         # 或 python3 -m http.server 8080 --directory prototype

# 方式 2：只放单文件
cp prototype/StudyThai-clone.html public/index.html    # 然后扔到 Vercel / Netlify / Cloudflare Pages
```
- **GitHub Pages**：仓库 Settings → Pages → source 选 `main` 分支某个目录（例如把 `prototype/` 或单文件放到一个 `docs/` 下），或用 Actions 部署；打开 `https://<user>.github.io/<repo>/...`
- **Vercel / Netlify**：拖入 `prototype/` 文件夹即可；入口 `index.html`。
- 无后端、无依赖、无构建步骤；数据全部是本地 mock（`mock-api.js`）。

### 方式 A3：本地预览（Node 环境）
```bash
cd reconstructed/prototype
node test.js          # 逻辑测试：89 通过 / 0 失败（零依赖）
python3 -m http.server 8080
# 浏览器开 http://localhost:8080/
```

### 修改后重新生成单文件
```bash
cd reconstructed/prototype
python3 build_single.py     # 生成 StudyThai-clone.html（把 core/mock-api/questions/app/styles 内联）
```

---

## 4. 部署 B：React Native / Expo App

**依赖**：Node.js 18+（建议 20/22）、npm；Expo 账号（仅打包/上架需要）。
`rn/` 的外部 import 只有 3 个：`react`、`react-native`、`expo-router`（无其他第三方库）。

### B1. 建一个 Expo (expo-router) 工程并拷入源码
```bash
npx create-expo-app@latest studythai-clone --template tabs   # 自带 expo-router（SDK 52+ 均可，原 App 是 SDK 55）
cd studythai-clone
# 把重建源码拷进来（覆盖 app/，新增 src/）
cp -R ../iOS-APP/decompile/Study\ thail/reconstructed/rn/app/. app/
cp -R ../iOS-APP/decompile/Study\ thail/reconstructed/rn/src ./src
# 可选：把 rn/README.md、rn/tools/check_consistency.mjs 也拷进去
```
- `app/study/index.tsx` → 路由 `/study`（StudyLandingScreen，学新词/复习 双卡片）
- `app/study/session.tsx` → 路由 `/study/session?mode=learn|review&…`（会话：学卡 / 题卡 / 结算 / 空态）
- 如需首页入口：把 `app/(tabs)/index.tsx` 改成跳转/重导出 `study/index`（或加个按钮 `router.push('/study')`）

### B2. 跑起来
```bash
npx expo start          # 扫码用 Expo Go 打开；或按 i 起 iOS 模拟器 / a 起 Android
npx expo-doctor         # 体检
```
数据默认走内置 mock：`src/study/api.ts` 里 `USE_MOCK = true`（`mockSession('learn'|'review')` 生成与真实 `/api/study/session/v3` 同形的响应），**不需要后端即可点通全流程**。

### B3. 打包发布
```bash
npx eas-cli build -p ios      # 或 -p android；首次会要求 expo login + 配置 app.json
npx eas-cli submit -p ios
```
（或 `npx expo run:ios` / `npx expo run:android` 做本地原生构建，需要 Xcode / Android Studio。）

### B4. 自检（可选）
```bash
node tools/check_consistency.mjs     # 0 错误：import 解析 / 18 题型注册表 / SINGLE_ATTEMPT / 文案 key
```

### B5. 接真实服务端（可选，当前未接）
当前 `USE_MOCK=true`，**没有实现请求签名**（真实接口会 403）。要接真实 `https://studythai.ai`：
1. `api.ts` 的 `buildSessionUrl()` 已按真实 query 拼好（`mode`/`wordListId`/`questionType`/`locale`/`currentWordListId`/`reviewWriting=0`/`reviewSize`/`reviewMode`/`learnOrder`）；
2. 补 11 段 canonical 串签名（`X-App-Signature` 等头）——算法与常量见 `decomp/Study thail/rounds/R5_sig/SIGNATURE_NATIVE.md` 和 `rounds/R2_contract/SPEC_CONTRACT.md`；
3. 需登录态（better-auth Bearer token）才能拿数据；
4. 其余接口：`GET /api/study/due-count`、`/api/study/daily-usage`、`/api/study/learned`、`/api/study/suspended-words`、`/api/study/word-lists`、`/api/study/current-word-list`（见 `UI_SPEC.md` §5）。

---

## 5. 覆盖范围（做了什么）

- **学新词 Learn**：`GET /api/study/session/v3?mode=learn` → 学卡（泰语大字、IPA、声调小卡、释义、例句、发音、认识/不认识、下一词、词表、洗脑、跟读、收藏、详情）→ 每学 2–3 张弹 1–2 题测验 → 答对毕业（`POST /api/study/session` 上报，`isCorrect=(wrongCount??0)===0`）→ 答错回炉、错满 3 次放弃 → 完成页（再学一组 / 去复习 / 回首页 / 待重试）。
- **复习 Review**：到期数 → 设置面板（书写题开关 reviewWriting / 普通·刷题 reviewMode / 10·15·20 reviewSize / learnOrder）→ 答题（本地判分，四道上报闸门）→ 本轮错题弹窗 → 本地重练轮（≤3 轮，不上报）→ 结算（session-round-complete / session-complete）→ 刷题模式 drill 分片续拉（`meta.hasDueReview`，carry 队列，重试上限 3）。
- **18 种题型**：`thai_to_meaning / meaning_to_thai / audio_to_thai / audio_to_tone / concept_choice / sentence_to_meaning / dialogue_reply / matching / assemble_thai / assemble_audio / assemble_word / word_boundary / writing_check / meaning_to_writing / speech_repeat / audio_to_number / tone_decision / sentence_cloze`。`SINGLE_ATTEMPT_TYPES = {matching, speech_repeat, tone_decision, writing_check}`。
- **界面**：按 11 张真实 App 截图对齐（顶栏三件套、学卡、看泰文选中文 quiz、粉色「再看一眼」/绿色「答对了」反馈 sheet、连线匹配、结算页）。
- **状态**：加载 / 4 种学习空态 / 复习空态 / 专项空态 / 词书阻断 / 加载失败 / 额度耗尽 403 / 退出确认 / 挂起（已掌握）+ Undo。

**测试**：`prototype/node test.js` → **89 通过 / 0 失败**；RN `check_consistency.mjs` → **0 错误**（18/18 题型、152 testID、122 文案 key）。
**独立验收**：`CLONE_VERIFICATION.md`（51 项 checklist；C3 验收时 15✅/31⚠️/5❌，之后 A4 已修复 8 项 P1；P0 = 0）。注意 51 项是按**真实契约**逐字衡量，部分 ⚠️ 是「原型 mock 不接真机」的差异。

---

## 6. 已知限制 / 未实现（如实）

| 项 | 状态 |
|---|---|
| `writing_check` 手写笔迹打分 | 占位（真实为笔画 DTW + 角度/曲率/覆盖率） |
| `speech_repeat` 语音 | 无真实录音 / ASR（用文本判分模拟） |
| TTS / 音频播放 | 占位（无真实音频） |
| 请求签名 `X-App-*` | 未实现（`USE_MOCK=true` 本地 mock；接了真机会 403） |
| `learn.pending` 落盘重试 / AI 解析卡片 / 跟读 sheet | 未实现或占位 |
| RN 编译运行 | 未在本机编译（无 RN 工具链）；`tsc --noEmit` 仅剩 shim 假错，`check_consistency` 0 错 |
| 服务端 SRS | 客户端本就没有（间隔重复算法在服务端）——不是缺，是事实 |

---

## 7. 目录速查

```
decompile/Study thail/
├── reconstructed/                      ← 克隆交付（本文重点）
│   ├── DEPLOYMENT.md                   ← 本文件
│   ├── README.md                       克隆总览
│   ├── UI_SPEC.md                      911 行规格（44 按钮/18 题型/51 验收项）
│   ├── CLONE_VERIFICATION.md           独立验收报告
│   ├── prototype/                      HTML 原型
│   │   ├── StudyThai-clone.html        ★ 单文件成品
│   │   ├── index.html / app.js / core.js / mock-api.js / questions.js / styles.css
│   │   ├── test.js                     node test.js → 89/89
│   │   ├── build_single.py             重建单文件
│   │   └── README.md
│   ├── rn/                             React Native (Expo Router) 源码
│   │   ├── app/_layout.tsx · app/study/{index,session}.tsx
│   │   ├── src/{learn,review,study}/…  learnFlow / reviewQueue / grading / questionRegistry / types / api / strings / components(22)
│   │   ├── tools/check_consistency.mjs
│   │   └── README.md
│   └── verify_shots/                   验收截图 23 张
├── FINAL_REPORT.md / EVIDENCE_CLOSURE.md / FINAL_DELIVERY.md
├── decrypted/StudyThai.ai_1.0.16_decrypted.zip   终版解密包
├── artifacts/ (decompiled.js.gz / disasm.hasm.gz / strings.tsv.gz …)
└── rounds/ (R2…R6 逐轮产物) · reports/ · native/
```

---

## 8. 常见问题

- **打开原型是空白/很慢？** 用 `StudyThai-clone.html` 单文件版；或把 `prototype/` 用 http 服务起（`python3 -m http.server`），别直接双击 `index.html` 在部分桌面浏览器下相对路径受限。
- **数据是真的吗？** 不是。全部 `mock-api.js` 本地模拟；请求日志面板能看到每次 `GET /api/study/session/v3`、`POST /api/study/session` 的 query/body，结构与真实一致。
- **能不能直接上架？** 需要补签名/登录/真接口，且请注意这是对第三方 App 的逆向研究产物，仅供学习研究。
